import { eq, sql } from "drizzle-orm";
import Stripe from "stripe";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/stripe/webhook/route";
import { createBooking } from "@/lib/bookings";
import { closeDb, db } from "@/lib/db";
import { bookings, notificationsLog, slots, stripeEvents } from "@/lib/db/schema";
import { createSlot, createTutor, createUser, hasDb, resetDb } from "./helpers";

const secret = process.env.STRIPE_WEBHOOK_SECRET!;
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

function webhookRequest(event: Record<string, unknown>, signWith = secret): Request {
  const payload = JSON.stringify(event);
  return new Request("http://localhost/api/stripe/webhook", {
    method: "POST",
    headers: {
      "stripe-signature": stripe.webhooks.generateTestHeaderString({ payload, secret: signWith }),
    },
    body: payload,
  });
}

const completedEvent = (id: string, bookingId: string) => ({
  id,
  object: "event",
  type: "checkout.session.completed",
  data: {
    object: {
      id: "cs_test_1",
      object: "checkout.session",
      payment_status: "paid",
      payment_intent: "pi_test_1",
      client_reference_id: bookingId,
      metadata: { bookingId },
    },
  },
});

async function pendingBooking() {
  const tutor = await createTutor();
  const student = await createUser();
  const slot = await createSlot(tutor.id);
  const res = await createBooking({ slotId: slot.id, studentId: student.id });
  if (!res.ok) throw new Error("setup");
  return { slot, booking: res.booking };
}

describe.skipIf(!hasDb)("webhook Stripe", () => {
  beforeEach(resetDb);
  afterAll(closeDb);

  it("firma non valida → 400 e nessun effetto", async () => {
    const { booking } = await pendingBooking();
    const bad = await POST(webhookRequest(completedEvent("evt_bad", booking.id), "whsec_sbagliato"));
    expect(bad.status).toBe(400);
    expect(await bad.json()).toMatchObject({ error: "INVALID_SIGNATURE" });

    const unsigned = await POST(
      new Request("http://localhost/api/stripe/webhook", { method: "POST", body: "{}" }),
    );
    expect(unsigned.status).toBe(400);
    expect(await db.select().from(stripeEvents)).toHaveLength(0);
    const [row] = await db.select().from(bookings).where(eq(bookings.id, booking.id));
    expect(row.status).toBe("pending_payment");
  });

  it("checkout.session.completed conferma prenotazione e slot", async () => {
    const { slot, booking } = await pendingBooking();
    const res = await POST(webhookRequest(completedEvent("evt_1", booking.id)));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ received: true, duplicate: false });

    const [b] = await db.select().from(bookings).where(eq(bookings.id, booking.id));
    const [s] = await db.select().from(slots).where(eq(slots.id, slot.id));
    expect(b.status).toBe("confirmed");
    expect(b.stripePaymentIntentId).toBe("pi_test_1");
    expect(s.status).toBe("booked");
  });

  it("WEBHOOK DUPLICATO: lo stesso evento due volte (anche in parallelo) → un solo effetto, nessuna doppia notifica", async () => {
    const { booking } = await pendingBooking();
    const event = completedEvent("evt_dup", booking.id);

    const responses = await Promise.all([POST(webhookRequest(event)), POST(webhookRequest(event))]);
    const third = await POST(webhookRequest(event));
    const bodies = await Promise.all([...responses, third].map((r) => r.json()));

    expect([...responses, third].every((r) => r.status === 200)).toBe(true);
    expect(bodies.filter((b) => b.duplicate === false)).toHaveLength(1);
    expect(bodies.filter((b) => b.duplicate === true)).toHaveLength(2);
    expect(await db.select().from(stripeEvents)).toHaveLength(1);

    // Le notifiche di conferma partono una volta sola per destinatario e canale.
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(notificationsLog)
      .where(eq(notificationsLog.kind, "booking_confirmed"));
    expect(count).toBe(4); // (studente + tutor) × (telegram + email)
  });

  it("due eventi DIVERSI per lo stesso pagamento non confermano due volte", async () => {
    const { booking } = await pendingBooking();
    await POST(webhookRequest(completedEvent("evt_a", booking.id)));
    const second = await POST(webhookRequest(completedEvent("evt_b", booking.id)));
    expect(second.status).toBe(200);
    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(notificationsLog)
      .where(eq(notificationsLog.kind, "booking_confirmed"));
    expect(count).toBe(4);
  });

  it("checkout.session.expired libera lo slot", async () => {
    const { slot, booking } = await pendingBooking();
    const res = await POST(
      webhookRequest({
        id: "evt_exp",
        object: "event",
        type: "checkout.session.expired",
        data: { object: { id: "cs_test_1", object: "checkout.session", metadata: { bookingId: booking.id } } },
      }),
    );
    expect(res.status).toBe(200);
    const [b] = await db.select().from(bookings).where(eq(bookings.id, booking.id));
    const [s] = await db.select().from(slots).where(eq(slots.id, slot.id));
    expect(b.status).toBe("expired");
    expect(s.status).toBe("open");
  });

  it("payment_intent.payment_failed salva un messaggio chiaro e NON libera lo slot", async () => {
    const { slot, booking } = await pendingBooking();
    await POST(
      webhookRequest({
        id: "evt_fail",
        object: "event",
        type: "payment_intent.payment_failed",
        data: {
          object: {
            id: "pi_x",
            object: "payment_intent",
            metadata: { bookingId: booking.id },
            last_payment_error: { code: "card_declined", decline_code: "insufficient_funds" },
          },
        },
      }),
    );
    const [b] = await db.select().from(bookings).where(eq(bookings.id, booking.id));
    const [s] = await db.select().from(slots).where(eq(slots.id, slot.id));
    expect(b.status).toBe("pending_payment");
    expect(b.lastPaymentError).toContain("fondi insufficienti");
    expect(s.status).toBe("held");
  });
});
