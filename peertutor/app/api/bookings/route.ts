import { and, asc, eq, gt, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { createBooking, getBookingDetails } from "@/lib/bookings";
import { db } from "@/lib/db";
import { slots } from "@/lib/db/schema";
import { DEMO_STUDENT_EMAIL } from "@/lib/demo";
import { env } from "@/lib/env";
import { apiError, errors, handle, parseJson, uuidSchema } from "@/lib/http";
import { startCheckout } from "@/lib/payments";
import { rateLimit } from "@/lib/rate-limit";
import { findUserByEmail } from "@/lib/users";

// Accettiamo sia `slotId` sia `slot_id` per tollerare client diversi.
const schema = z.preprocess(
  (raw) =>
    raw && typeof raw === "object" && "slot_id" in raw && !("slotId" in raw)
      ? { ...raw, slotId: (raw as { slot_id: unknown }).slot_id }
      : raw,
  z.object({ slotId: uuidSchema }),
);

async function alternativeSlots(slotId: string) {
  const [taken] = await db
    .select({ tutorId: slots.tutorId })
    .from(slots)
    .where(eq(slots.id, slotId))
    .limit(1);
  if (!taken) return [];
  return db
    .select({
      id: slots.id,
      startsAt: slots.startsAt,
      endsAt: slots.endsAt,
      priceCents: slots.priceCents,
    })
    .from(slots)
    .where(
      and(
        eq(slots.tutorId, taken.tutorId),
        eq(slots.status, "open"),
        gt(slots.startsAt, sql`now()`),
        ne(slots.id, slotId),
      ),
    )
    .orderBy(asc(slots.startsAt))
    .limit(3);
}

/**
 * POST /api/bookings  { slotId }
 *  201 → prenotazione creata (slot trattenuto), con `checkoutUrl` per pagare
 *  409 → { error: "SLOT_ALREADY_TAKEN" } se lo slot non è più disponibile
 * La concorrenza è risolta in `createBooking` con una transazione Postgres.
 */
export const POST = handle("bookings.create", async (request: Request) => {
  const parsed = await parseJson(request, schema);
  if (!parsed.ok) return parsed.response;
  const { slotId } = parsed.data;

  let user: { id: string } | null = await getCurrentUser();
  if (!user && env.demoMode) {
    // Solo in DEMO_MODE: le richieste senza sessione (es. test di carico
    // automatici) vengono attribuite allo studente demo.
    user = await findUserByEmail(DEMO_STUDENT_EMAIL);
  }
  if (!user) return errors.unauthorized();

  // Limite largo: deve fermare gli abusi, non 20 richieste legittime in parallelo.
  const limit = rateLimit(`bookings:${user.id}`, 120, 60_000);
  if (!limit.ok) return errors.rateLimited(limit.retryAfterS);

  const result = await createBooking({ slotId, studentId: user.id });

  if (!result.ok) {
    switch (result.reason) {
      case "SLOT_NOT_FOUND":
        return errors.notFound("Questo slot non esiste più.");
      case "OWN_SLOT":
        return apiError(403, "OWN_SLOT", "Non puoi prenotare un tuo slot.");
      case "SLOT_IN_THE_PAST":
        return apiError(409, "SLOT_IN_THE_PAST", "Questo slot è già iniziato o passato.", {
          alternatives: await alternativeSlots(slotId),
        });
      case "SLOT_CANCELLED":
        return apiError(409, "SLOT_CANCELLED", "Il tutor ha ritirato questo slot.", {
          alternatives: await alternativeSlots(slotId),
        });
      case "SLOT_ALREADY_TAKEN":
        return apiError(
          409,
          "SLOT_ALREADY_TAKEN",
          result.existingBookingId
            ? "Hai già una prenotazione in corso per questo slot: completa il pagamento."
            : "Qualcuno ha appena prenotato questo slot. Scegli un altro orario.",
          {
            existingBookingId: result.existingBookingId,
            alternatives: result.existingBookingId ? [] : await alternativeSlots(slotId),
          },
        );
    }
  }

  // Lo slot è nostro per HOLD_MINUTES. Il pagamento si crea FUORI dalla transazione:
  // se Stripe non risponde la prenotazione resta valida e si può riprovare.
  const details = await getBookingDetails(result.booking.id);
  const checkout = details ? await startCheckout(details) : { url: null, mock: false };

  return Response.json(
    {
      booking: {
        id: result.booking.id,
        slotId: result.booking.slotId,
        status: result.booking.status,
        amountCents: result.booking.amountCents,
        heldUntil: result.slot.heldUntil,
      },
      checkoutUrl: checkout.url,
      mockPayment: checkout.mock,
    },
    { status: 201 },
  );
});
