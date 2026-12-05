import type Stripe from "stripe";
import { expirePendingBooking, recordPaymentError, type PaymentOutcome } from "@/lib/bookings";
import { db } from "@/lib/db";
import { stripeEvents } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { apiError } from "@/lib/http";
import { afterPaymentSettled, settlePayment } from "@/lib/payments";
import { declineMessage } from "@/lib/payment-errors";
import { getStripe } from "@/lib/stripe";

const bookingIdOf = (session: Stripe.Checkout.Session) =>
  session.metadata?.bookingId ?? session.client_reference_id ?? null;

/**
 * Webhook Stripe.
 *  - firma verificata sul RAW body (400 se non valida);
 *  - idempotente: l'evento viene registrato in `stripe_events` nella STESSA
 *    transazione che applica l'effetto. Un duplicato trova la riga e non fa nulla;
 *    se l'elaborazione fallisce la riga non viene salvata e Stripe può ritentare.
 */
export async function POST(request: Request) {
  const stripe = getStripe();
  const secret = env.stripeWebhookSecret;
  if (!stripe || !secret) {
    return apiError(503, "STRIPE_NOT_CONFIGURED", "Webhook Stripe non configurato.");
  }

  const rawBody = await request.text();
  const signature = request.headers.get("stripe-signature");
  let event: Stripe.Event;
  try {
    if (!signature) throw new Error("missing signature");
    event = stripe.webhooks.constructEvent(rawBody, signature, secret);
  } catch {
    return apiError(400, "INVALID_SIGNATURE", "Firma del webhook non valida.");
  }

  let settled: { bookingId: string; outcome: PaymentOutcome } | null = null;
  let duplicate = false;

  try {
    await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(stripeEvents)
        .values({ eventId: event.id, type: event.type })
        .onConflictDoNothing()
        .returning({ eventId: stripeEvents.eventId });
      if (inserted.length === 0) {
        duplicate = true;
        return;
      }

      switch (event.type) {
        case "checkout.session.completed":
        case "checkout.session.async_payment_succeeded": {
          const session = event.data.object;
          const bookingId = bookingIdOf(session);
          // "no_payment_required": sessione coperta al 100% da un codice sconto.
          if (!bookingId || session.payment_status === "unpaid") break;
          const paymentIntentId =
            typeof session.payment_intent === "string"
              ? session.payment_intent
              : (session.payment_intent?.id ?? null);
          const outcome = await settlePayment({ bookingId, paymentIntentId }, tx);
          settled = { bookingId, outcome };
          break;
        }
        case "checkout.session.expired": {
          const bookingId = bookingIdOf(event.data.object);
          if (bookingId) await expirePendingBooking(bookingId, tx);
          break;
        }
        case "payment_intent.payment_failed": {
          const intent = event.data.object;
          const bookingId = intent.metadata?.bookingId;
          if (bookingId) {
            await recordPaymentError(
              bookingId,
              declineMessage(intent.last_payment_error?.decline_code ?? intent.last_payment_error?.code),
            );
          }
          break;
        }
        default:
          break;
      }
    });
  } catch (err) {
    console.error(`[stripe] elaborazione evento ${event.id} (${event.type}) fallita:`, err);
    // 500 → Stripe ritenta; l'evento non è stato registrato come elaborato.
    return apiError(500, "WEBHOOK_PROCESSING_FAILED", "Elaborazione fallita, riprovare.");
  }

  // Effetti collaterali solo dopo il commit e solo su una transizione reale.
  if (settled) {
    const { bookingId, outcome } = settled as { bookingId: string; outcome: PaymentOutcome };
    await afterPaymentSettled(bookingId, outcome);
  }

  return Response.json({ received: true, duplicate });
}
