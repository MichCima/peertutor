import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  cancelBooking,
  createBooking,
  expirePendingBooking,
  markBookingPaid,
  releaseExpiredHolds,
} from "@/lib/bookings";
import { PG_EXCLUSION_VIOLATION, closeDb, db, pgErrorCode } from "@/lib/db";
import { bookings, slots } from "@/lib/db/schema";
import { sendDueReminders } from "@/lib/notifications";
import { createSlot, createTutor, createUser, hasDb, resetDb } from "./helpers";

const slotOf = async (id: string) => (await db.select().from(slots).where(eq(slots.id, id)))[0];
const bookingOf = async (id: string) => (await db.select().from(bookings).where(eq(bookings.id, id)))[0];
const expireHold = (slotId: string) =>
  db.update(slots).set({ heldUntil: sql`now() - interval '1 minute'` }).where(eq(slots.id, slotId));

describe.skipIf(!hasDb)("prenotazioni su Postgres reale", () => {
  beforeEach(resetDb);
  afterAll(closeDb);

  it("ANTI DOUBLE-BOOKING: 20 richieste parallele sullo stesso slot → ne passa UNA sola", async () => {
    const tutor = await createTutor();
    const slot = await createSlot(tutor.id);
    const students = await Promise.all(Array.from({ length: 20 }, () => createUser()));

    const results = await Promise.all(
      students.map((s) => createBooking({ slotId: slot.id, studentId: s.id })),
    );

    const winners = results.filter((r) => r.ok);
    const losers = results.filter((r) => !r.ok);
    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(19);
    expect(losers.every((r) => !r.ok && r.reason === "SLOT_ALREADY_TAKEN")).toBe(true);

    const rows = await db.select().from(bookings).where(eq(bookings.slotId, slot.id));
    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("pending_payment");
    expect(rows[0].platformFeeCents).toBe(240);
    expect((await slotOf(slot.id)).status).toBe("held");
  });

  it("regge anche 20 richieste parallele dello STESSO studente (doppio click estremo)", async () => {
    const tutor = await createTutor();
    const slot = await createSlot(tutor.id);
    const student = await createUser();
    const results = await Promise.all(
      Array.from({ length: 20 }, () => createBooking({ slotId: slot.id, studentId: student.id })),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
  });

  it("l'indice unico parziale è la rete di sicurezza: una seconda prenotazione attiva è impossibile", async () => {
    const tutor = await createTutor();
    const slot = await createSlot(tutor.id);
    const [a, b] = [await createUser(), await createUser()];
    const values = { slotId: slot.id, amountCents: 2000, platformFeeCents: 240 };
    await db.insert(bookings).values({ ...values, studentId: a.id });
    await expect(db.insert(bookings).values({ ...values, studentId: b.id })).rejects.toSatisfy(
      (err) => pgErrorCode(err) === "23505",
    );
  });

  it("vieta di prenotare un proprio slot, uno slot passato o inesistente", async () => {
    const tutor = await createTutor();
    const student = await createUser();
    const slot = await createSlot(tutor.id);
    const past = await createSlot(tutor.id, -5);

    expect(await createBooking({ slotId: slot.id, studentId: tutor.id })).toMatchObject({
      ok: false,
      reason: "OWN_SLOT",
    });
    expect(await createBooking({ slotId: past.id, studentId: student.id })).toMatchObject({
      ok: false,
      reason: "SLOT_IN_THE_PAST",
    });
    expect(
      await createBooking({ slotId: "00000000-0000-4000-8000-000000000000", studentId: student.id }),
    ).toMatchObject({ ok: false, reason: "SLOT_NOT_FOUND" });
  });

  it("chi ha già l'hold riceve il riferimento alla propria prenotazione", async () => {
    const tutor = await createTutor();
    const student = await createUser();
    const slot = await createSlot(tutor.id);
    const first = await createBooking({ slotId: slot.id, studentId: student.id });
    const second = await createBooking({ slotId: slot.id, studentId: student.id });
    expect(first.ok && second).toMatchObject({
      ok: false,
      reason: "SLOT_ALREADY_TAKEN",
      existingBookingId: first.ok ? first.booking.id : "",
    });
  });

  it("hold scaduto: lo slot torna prenotabile e la vecchia prenotazione scade", async () => {
    const tutor = await createTutor();
    const [a, b] = [await createUser(), await createUser()];
    const slot = await createSlot(tutor.id);
    const first = await createBooking({ slotId: slot.id, studentId: a.id });
    if (!first.ok) throw new Error("setup");

    expect((await createBooking({ slotId: slot.id, studentId: b.id })).ok).toBe(false);
    await expireHold(slot.id);
    const second = await createBooking({ slotId: slot.id, studentId: b.id });

    expect(second.ok).toBe(true);
    expect((await bookingOf(first.booking.id)).status).toBe("expired");
  });

  it("releaseExpiredHolds libera slot e chiude le prenotazioni non pagate", async () => {
    const tutor = await createTutor();
    const student = await createUser();
    const slot = await createSlot(tutor.id);
    const res = await createBooking({ slotId: slot.id, studentId: student.id });
    if (!res.ok) throw new Error("setup");

    expect(await releaseExpiredHolds()).toHaveLength(0);
    await expireHold(slot.id);
    const released = await releaseExpiredHolds();

    expect(released.map((r) => r.bookingId)).toEqual([res.booking.id]);
    expect((await slotOf(slot.id)).status).toBe("open");
    expect((await bookingOf(res.booking.id)).status).toBe("expired");
  });

  it("pagamento: conferma una volta sola (idempotente)", async () => {
    const tutor = await createTutor();
    const student = await createUser();
    const slot = await createSlot(tutor.id);
    const res = await createBooking({ slotId: slot.id, studentId: student.id });
    if (!res.ok) throw new Error("setup");

    const outcomes = await Promise.all(
      Array.from({ length: 5 }, () => markBookingPaid({ bookingId: res.booking.id, paymentIntentId: "pi_1" })),
    );
    expect(outcomes.filter((o) => o === "confirmed")).toHaveLength(1);
    expect(outcomes.filter((o) => o === "already_confirmed")).toHaveLength(4);
    expect((await slotOf(slot.id)).status).toBe("booked");
    expect((await bookingOf(res.booking.id)).status).toBe("confirmed");
  });

  it("pagamento tardivo con slot ancora libero: la prenotazione viene recuperata", async () => {
    const tutor = await createTutor();
    const student = await createUser();
    const slot = await createSlot(tutor.id);
    const res = await createBooking({ slotId: slot.id, studentId: student.id });
    if (!res.ok) throw new Error("setup");
    await expirePendingBooking(res.booking.id);

    expect(await markBookingPaid({ bookingId: res.booking.id, paymentIntentId: "pi_2" })).toBe("confirmed");
    expect((await slotOf(slot.id)).status).toBe("booked");
  });

  it("pagamento tardivo con slot ormai di un altro: va rimborsato, l'altro non viene toccato", async () => {
    const tutor = await createTutor();
    const [late, fast] = [await createUser(), await createUser()];
    const slot = await createSlot(tutor.id);
    const first = await createBooking({ slotId: slot.id, studentId: late.id });
    if (!first.ok) throw new Error("setup");
    await expireHold(slot.id);
    const second = await createBooking({ slotId: slot.id, studentId: fast.id });
    if (!second.ok) throw new Error("setup");
    await markBookingPaid({ bookingId: second.booking.id, paymentIntentId: "pi_fast" });

    expect(await markBookingPaid({ bookingId: first.booking.id, paymentIntentId: "pi_late" })).toBe("refund_needed");
    expect((await bookingOf(first.booking.id)).status).toBe("expired");
    expect((await bookingOf(first.booking.id)).stripePaymentIntentId).toBe("pi_late");
    expect((await bookingOf(second.booking.id)).status).toBe("confirmed");
  });

  it("annullamento: solo gli interessati, gratis fino a 24h, lo slot torna libero", async () => {
    const tutor = await createTutor();
    const [student, stranger] = [await createUser(), await createUser()];
    const far = await createSlot(tutor.id, 72);
    const near = await createSlot(tutor.id, 5);

    const a = await createBooking({ slotId: far.id, studentId: student.id });
    const b = await createBooking({ slotId: near.id, studentId: student.id });
    if (!a.ok || !b.ok) throw new Error("setup");
    await markBookingPaid({ bookingId: a.booking.id });
    await markBookingPaid({ bookingId: b.booking.id });

    expect(await cancelBooking({ bookingId: a.booking.id, actorId: stranger.id })).toMatchObject({ ok: false, reason: "FORBIDDEN" });
    expect(await cancelBooking({ bookingId: b.booking.id, actorId: student.id })).toMatchObject({ ok: false, reason: "TOO_LATE" });

    expect(await cancelBooking({ bookingId: a.booking.id, actorId: student.id })).toMatchObject({ ok: true, refundNeeded: true, by: "student" });
    expect((await slotOf(far.id)).status).toBe("open");
    expect(await cancelBooking({ bookingId: a.booking.id, actorId: student.id })).toMatchObject({ ok: false, reason: "NOT_CANCELLABLE" });

    // Il tutor può sempre annullare: lo slot viene ritirato.
    expect(await cancelBooking({ bookingId: b.booking.id, actorId: tutor.id })).toMatchObject({ ok: true, by: "tutor" });
    expect((await slotOf(near.id)).status).toBe("cancelled");
  });

  it("il DB rifiuta slot sovrapposti dello stesso tutor (vincolo EXCLUDE)", async () => {
    const tutor = await createTutor();
    const other = await createTutor();
    const slot = await createSlot(tutor.id, 48);
    const overlapping = {
      startsAt: new Date(slot.startsAt.getTime() + 30 * 60_000),
      endsAt: new Date(slot.endsAt.getTime() + 30 * 60_000),
      priceCents: 2000,
    };
    await expect(db.insert(slots).values({ tutorId: tutor.id, ...overlapping })).rejects.toSatisfy(
      (err) => pgErrorCode(err) === PG_EXCLUSION_VIOLATION,
    );
    // Un altro tutor nello stesso orario va benissimo, così come lo slot adiacente.
    await db.insert(slots).values({ tutorId: other.id, ...overlapping });
    await db.insert(slots).values({
      tutorId: tutor.id,
      startsAt: slot.endsAt,
      endsAt: new Date(slot.endsAt.getTime() + 3_600_000),
      priceCents: 2000,
    });
  });

  it("promemoria idempotenti: 24h e 1h partono una sola volta", async () => {
    const tutor = await createTutor();
    const student = await createUser();
    const tomorrow = await createSlot(tutor.id, 20);
    const soon = await createSlot(tutor.id, 0.5);
    const far = await createSlot(tutor.id, 100);
    for (const slot of [tomorrow, soon, far]) {
      const res = await createBooking({ slotId: slot.id, studentId: student.id });
      if (!res.ok) throw new Error("setup");
      await markBookingPaid({ bookingId: res.booking.id });
    }

    expect(await sendDueReminders()).toEqual({ sent24h: 1, sent1h: 1 });
    expect(await sendDueReminders()).toEqual({ sent24h: 0, sent1h: 0 });
    const [first, second] = await Promise.all([sendDueReminders(), sendDueReminders()]);
    expect(first.sent24h + second.sent24h + first.sent1h + second.sent1h).toBe(0);
  });
});
