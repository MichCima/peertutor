import { and, eq, gt, lt, ne, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  PG_UNIQUE_VIOLATION,
  db,
  pgErrorCode,
  type Db,
  type Tx,
} from "@/lib/db";
import {
  bookings,
  slots,
  tutorProfiles,
  users,
  type Booking,
  type Slot,
} from "@/lib/db/schema";
import { platformFeeCents } from "@/lib/money";

/**
 * Durata dell'hold sullo slot mentre lo studente paga.
 * Stripe impone almeno 30 minuti per `expires_at` della Checkout Session:
 * la sessione scade a 31 min, l'hold a 35, così la sessione Stripe muore
 * sempre PRIMA che lo slot torni prenotabile.
 */
export const HOLD_MINUTES = 35;
export const CHECKOUT_MINUTES = 31;
/** Annullamento gratuito fino a 24 ore prima. */
export const FREE_CANCELLATION_HOURS = 24;

export type CreateBookingResult =
  | { ok: true; booking: Booking; slot: Slot }
  | {
      ok: false;
      reason:
        | "SLOT_NOT_FOUND"
        | "SLOT_ALREADY_TAKEN"
        | "SLOT_IN_THE_PAST"
        | "SLOT_CANCELLED"
        | "OWN_SLOT";
      /** Se lo slot è già trattenuto dallo stesso studente: la sua prenotazione in corso. */
      existingBookingId?: string;
    };

/**
 * PRENOTAZIONE ATOMICA — cuore dell'anti double-booking.
 *
 * Tutto avviene in UNA transazione Postgres:
 *  1. `UPDATE slots ... WHERE status='open' OR (hold scaduto)` — l'UPDATE prende
 *     il lock di riga: di N richieste concorrenti una sola trova lo slot libero,
 *     le altre aspettano il commit, rivalutano il WHERE e ottengono 0 righe.
 *  2. Le eventuali prenotazioni pendenti di un hold scaduto vengono chiuse.
 *  3. INSERT della prenotazione `pending_payment`. L'indice unico parziale
 *     `bookings_one_active_per_slot` è la rete di sicurezza finale: se per
 *     qualsiasi motivo due transazioni arrivassero qui, la seconda fallisce
 *     con 23505 e viene mappata su SLOT_ALREADY_TAKEN (mai un 500).
 */
export async function createBooking(input: {
  slotId: string;
  studentId: string;
}): Promise<CreateBookingResult> {
  const { slotId, studentId } = input;
  try {
    const result = await db.transaction(async (tx) => {
      const [held] = await tx
        .update(slots)
        .set({
          status: "held",
          heldUntil: sql`now() + make_interval(mins => ${HOLD_MINUTES})`,
        })
        .where(
          and(
            eq(slots.id, slotId),
            ne(slots.tutorId, studentId),
            gt(slots.startsAt, sql`now()`),
            or(
              eq(slots.status, "open"),
              and(eq(slots.status, "held"), lt(slots.heldUntil, sql`now()`)),
            ),
          ),
        )
        .returning();

      if (!held) return null;

      // Hold precedente scaduto: la vecchia prenotazione pendente non è più attiva.
      await tx
        .update(bookings)
        .set({ status: "expired" })
        .where(and(eq(bookings.slotId, slotId), eq(bookings.status, "pending_payment")));

      const [booking] = await tx
        .insert(bookings)
        .values({
          slotId,
          studentId,
          status: "pending_payment",
          amountCents: held.priceCents,
          platformFeeCents: platformFeeCents(held.priceCents),
        })
        .returning();

      return { booking, slot: held };
    });

    if (result) return { ok: true, ...result };
  } catch (err) {
    if (pgErrorCode(err) !== PG_UNIQUE_VIOLATION) throw err;
    // Rete di sicurezza dell'indice unico: qualcun altro ha una prenotazione attiva.
    return { ok: false, reason: "SLOT_ALREADY_TAKEN" };
  }

  // 0 righe aggiornate: capiamo perché, per dare un messaggio utile.
  const [slot] = await db.select().from(slots).where(eq(slots.id, slotId)).limit(1);
  if (!slot) return { ok: false, reason: "SLOT_NOT_FOUND" };
  if (slot.tutorId === studentId) return { ok: false, reason: "OWN_SLOT" };
  if (slot.status === "cancelled") return { ok: false, reason: "SLOT_CANCELLED" };
  if (slot.startsAt.getTime() <= Date.now()) return { ok: false, reason: "SLOT_IN_THE_PAST" };

  const [mine] = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(
      and(
        eq(bookings.slotId, slotId),
        eq(bookings.studentId, studentId),
        eq(bookings.status, "pending_payment"),
      ),
    )
    .limit(1);
  return { ok: false, reason: "SLOT_ALREADY_TAKEN", existingBookingId: mine?.id };
}

/** Salva la Checkout Session sulla prenotazione ancora pendente. */
export async function attachCheckoutSession(
  bookingId: string,
  session: { id: string; url: string | null },
): Promise<void> {
  await db
    .update(bookings)
    .set({
      stripeCheckoutSessionId: session.id,
      stripeCheckoutUrl: session.url,
      lastPaymentError: null,
    })
    .where(and(eq(bookings.id, bookingId), eq(bookings.status, "pending_payment")));
}

/** Blocca slot e prenotazione sempre nello stesso ordine (slot → booking) per evitare deadlock. */
async function lockBookingAndSlot(
  tx: Tx,
  bookingId: string,
): Promise<{ booking: Booking; slot: Slot } | null> {
  const [peek] = await tx
    .select({ slotId: bookings.slotId })
    .from(bookings)
    .where(eq(bookings.id, bookingId))
    .limit(1);
  if (!peek) return null;
  const [slot] = await tx.select().from(slots).where(eq(slots.id, peek.slotId)).for("update");
  const [booking] = await tx.select().from(bookings).where(eq(bookings.id, bookingId)).for("update");
  if (!slot || !booking) return null;
  return { booking, slot };
}

export type PaymentOutcome =
  /** Transizione avvenuta ORA: è l'unico caso in cui partono le notifiche. */
  | "confirmed"
  /** Evento duplicato o già elaborato: nessun effetto. */
  | "already_confirmed"
  /** Pagamento arrivato tardi e slot ormai di qualcun altro (o prenotazione annullata): va rimborsato. */
  | "refund_needed"
  | "already_refunded"
  | "not_found";

/**
 * Registra un pagamento riuscito. Idempotente: chiamarla due volte
 * (webhook duplicato, webhook + pagina di successo) produce un solo effetto.
 * `tx` opzionale per eseguirla nella stessa transazione che registra l'evento Stripe.
 */
export async function markBookingPaid(
  input: { bookingId: string; paymentIntentId?: string | null },
  executor: Db | Tx = db,
): Promise<PaymentOutcome> {
  return executor.transaction(async (tx) => {
    const locked = await lockBookingAndSlot(tx, input.bookingId);
    if (!locked) return "not_found";
    const { booking, slot } = locked;
    const paymentIntentId = input.paymentIntentId ?? booking.stripePaymentIntentId;

    if (booking.status === "confirmed") return "already_confirmed";
    if (booking.status === "refunded") return "already_refunded";

    const holdExpired =
      slot.status === "held" && slot.heldUntil !== null && slot.heldUntil.getTime() < Date.now();
    const slotIsOurs = booking.status === "pending_payment" && slot.status === "held";
    // Prenotazione scaduta ma slot ancora libero: il pagamento è valido, lo riprendiamo.
    const slotStillFree =
      booking.status === "expired" && (slot.status === "open" || holdExpired);

    if (slotIsOurs || slotStillFree) {
      if (slotStillFree && holdExpired) {
        await tx
          .update(bookings)
          .set({ status: "expired" })
          .where(and(eq(bookings.slotId, slot.id), eq(bookings.status, "pending_payment")));
      }
      await tx
        .update(bookings)
        .set({
          status: "confirmed",
          confirmedAt: sql`now()`,
          stripePaymentIntentId: paymentIntentId,
          lastPaymentError: null,
        })
        .where(eq(bookings.id, booking.id));
      await tx
        .update(slots)
        .set({ status: "booked", heldUntil: null })
        .where(eq(slots.id, slot.id));
      return "confirmed";
    }

    // Slot perso (preso da altri, annullato dal tutor) o prenotazione annullata: soldi da restituire.
    await tx
      .update(bookings)
      .set({ stripePaymentIntentId: paymentIntentId })
      .where(eq(bookings.id, booking.id));
    return "refund_needed";
  });
}

/** Dopo un rimborso riuscito. */
export async function markBookingRefunded(bookingId: string): Promise<void> {
  await db
    .update(bookings)
    .set({ status: "refunded", cancelledAt: sql`now()` })
    .where(eq(bookings.id, bookingId));
}

/**
 * Chiude una prenotazione pendente (sessione Stripe scaduta o hold scaduto)
 * e libera lo slot. Restituisce true solo se ha davvero cambiato stato.
 */
export async function expirePendingBooking(
  bookingId: string,
  executor: Db | Tx = db,
): Promise<boolean> {
  return executor.transaction(async (tx) => {
    const locked = await lockBookingAndSlot(tx, bookingId);
    if (!locked || locked.booking.status !== "pending_payment") return false;
    await tx.update(bookings).set({ status: "expired" }).where(eq(bookings.id, bookingId));
    if (locked.slot.status === "held") {
      await tx
        .update(slots)
        .set({ status: "open", heldUntil: null })
        .where(eq(slots.id, locked.slot.id));
    }
    return true;
  });
}

/**
 * Rilascia tutti gli hold scaduti (slot → open, prenotazione → expired) in un
 * unico statement. Chiamata "lazy" prima delle letture pubbliche e dal cron.
 */
export async function releaseExpiredHolds(): Promise<
  Array<{ bookingId: string; stripeCheckoutSessionId: string | null }>
> {
  const result = await db.execute<{
    id: string;
    stripe_checkout_session_id: string | null;
  }>(sql`
    WITH released AS (
      UPDATE slots
         SET status = 'open', held_until = NULL
       WHERE status = 'held' AND held_until < now()
   RETURNING id
    )
    UPDATE bookings
       SET status = 'expired'
     WHERE status = 'pending_payment'
       AND slot_id IN (SELECT id FROM released)
 RETURNING id, stripe_checkout_session_id
  `);
  return result.rows.map((r) => ({
    bookingId: r.id,
    stripeCheckoutSessionId: r.stripe_checkout_session_id,
  }));
}

export async function recordPaymentError(bookingId: string, message: string): Promise<void> {
  await db
    .update(bookings)
    .set({ lastPaymentError: message.slice(0, 300) })
    .where(and(eq(bookings.id, bookingId), eq(bookings.status, "pending_payment")));
}

export type CancelResult =
  | {
      ok: true;
      /** true se la prenotazione era pagata: il chiamante deve rimborsare su Stripe. */
      refundNeeded: boolean;
      booking: Booking;
      by: "student" | "tutor";
    }
  | {
      ok: false;
      reason: "NOT_FOUND" | "FORBIDDEN" | "NOT_CANCELLABLE" | "TOO_LATE";
    };

/**
 * Annullamento da parte dello studente (gratis fino a 24h prima) o del tutor (sempre).
 * - studente: lo slot torna prenotabile;
 * - tutor: lo slot viene annullato.
 */
export async function cancelBooking(input: {
  bookingId: string;
  actorId: string;
}): Promise<CancelResult> {
  return db.transaction(async (tx): Promise<CancelResult> => {
    const locked = await lockBookingAndSlot(tx, input.bookingId);
    if (!locked) return { ok: false, reason: "NOT_FOUND" };
    const { booking, slot } = locked;

    const by =
      booking.studentId === input.actorId
        ? "student"
        : slot.tutorId === input.actorId
          ? "tutor"
          : null;
    if (!by) return { ok: false, reason: "FORBIDDEN" };
    if (booking.status !== "pending_payment" && booking.status !== "confirmed") {
      return { ok: false, reason: "NOT_CANCELLABLE" };
    }

    const wasPaid = booking.status === "confirmed";
    if (wasPaid && by === "student") {
      const hoursLeft = (slot.startsAt.getTime() - Date.now()) / 3_600_000;
      if (hoursLeft < FREE_CANCELLATION_HOURS) return { ok: false, reason: "TOO_LATE" };
    }

    const [updated] = await tx
      .update(bookings)
      .set({ status: "cancelled", cancelledAt: sql`now()` })
      .where(eq(bookings.id, booking.id))
      .returning();
    await tx
      .update(slots)
      .set({ status: by === "tutor" ? "cancelled" : "open", heldUntil: null })
      .where(eq(slots.id, slot.id));

    return { ok: true, refundNeeded: wasPaid, booking: updated, by };
  });
}

const tutorUser = alias(users, "tutor_user");
const studentUser = alias(users, "student_user");

/** Tutto ciò che serve per pagine, notifiche e calendario di una prenotazione. */
export async function getBookingDetails(bookingId: string) {
  const [row] = await db
    .select({
      booking: bookings,
      slot: slots,
      tutor: tutorUser,
      student: studentUser,
      tutorProfile: tutorProfiles,
    })
    .from(bookings)
    .innerJoin(slots, eq(slots.id, bookings.slotId))
    .innerJoin(tutorUser, eq(tutorUser.id, slots.tutorId))
    .innerJoin(studentUser, eq(studentUser.id, bookings.studentId))
    .leftJoin(tutorProfiles, eq(tutorProfiles.userId, slots.tutorId))
    .where(eq(bookings.id, bookingId))
    .limit(1);
  return row ?? null;
}

export type BookingDetails = NonNullable<Awaited<ReturnType<typeof getBookingDetails>>>;
