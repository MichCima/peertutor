import {
  CHECKOUT_MINUTES,
  attachCheckoutSession,
  getBookingDetails,
  markBookingPaid,
  markBookingRefunded,
  type BookingDetails,
  type PaymentOutcome,
} from "@/lib/bookings";
import type { Db, Tx } from "@/lib/db";
import { env, integrations } from "@/lib/env";
import {
  notifyBookingConfirmed,
  notifyLatePaymentRefunded,
} from "@/lib/notifications";
import { getStripe } from "@/lib/stripe";
import { formatSlot } from "@/lib/time";

/**
 * Crea (o riusa) la sessione di pagamento per una prenotazione pendente.
 * Non lancia mai: se Stripe non risponde restituisce `url: null` e la pagina
 * della prenotazione offre "Riprova il pagamento" finché l'hold è valido.
 */
export async function startCheckout(
  details: BookingDetails,
): Promise<{ url: string | null; mock: boolean }> {
  const { booking, slot, tutor, student } = details;
  if (booking.status !== "pending_payment") return { url: null, mock: false };
  if (booking.stripeCheckoutUrl) return { url: booking.stripeCheckoutUrl, mock: false };

  const stripe = getStripe();
  if (!stripe) {
    // Nessuna chiave Stripe: checkout simulato, dichiarato come tale, solo in DEMO_MODE.
    return integrations.mockPayments
      // Percorso relativo: funziona anche se APP_URL non coincide con l'host in uso.
      ? { url: `/pay/mock/${booking.id}`, mock: true }
      : { url: null, mock: false };
  }

  try {
    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        locale: "it",
        // Codici sconto (es. BENVENUTO) creati dalla dashboard Stripe: lo sconto è a carico
        // della piattaforma, `amount_cents` e il netto del tutor restano sul prezzo pieno.
        allow_promotion_codes: true,
        customer_email: student.email,
        client_reference_id: booking.id,
        metadata: { bookingId: booking.id, slotId: slot.id },
        payment_intent_data: {
          metadata: { bookingId: booking.id, slotId: slot.id },
          description: `Ripasso — sessione con ${tutor.name}`,
        },
        line_items: [
          {
            quantity: 1,
            price_data: {
              currency: "eur",
              unit_amount: booking.amountCents,
              product_data: {
                name: `Sessione di tutoring con ${tutor.name}`,
                description: `${slot.subject ? `${slot.subject} · ` : ""}${formatSlot(slot.startsAt, slot.endsAt)}`,
              },
            },
          },
        ],
        // Stripe richiede almeno 30 minuti: la sessione scade prima dell'hold (35 min).
        expires_at: Math.floor(booking.createdAt.getTime() / 1000) + CHECKOUT_MINUTES * 60,
        success_url: `${env.appUrl}/bookings/${booking.id}/success?session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${env.appUrl}/bookings/${booking.id}?pagamento=annullato`,
      },
      // Doppio click o retry: Stripe restituisce la stessa sessione.
      { idempotencyKey: `checkout-${booking.id}` },
    );
    await attachCheckoutSession(booking.id, { id: session.id, url: session.url });
    return { url: session.url, mock: false };
  } catch (err) {
    console.error(
      `[stripe] creazione checkout fallita per booking ${booking.id}:`,
      err instanceof Error ? err.message : err,
    );
    return { url: null, mock: false };
  }
}

/**
 * Punto unico in cui un pagamento riuscito diventa una prenotazione confermata.
 * Usato da: webhook Stripe, pagina di successo (verifica diretta) e checkout simulato.
 * Gli effetti collaterali (notifiche, calendario, rimborso) partono SOLO sulla
 * transizione reale, quindi eventi duplicati non producono doppi messaggi.
 */
export async function settlePayment(
  input: { bookingId: string; paymentIntentId?: string | null },
  executor?: Db | Tx,
): Promise<PaymentOutcome> {
  const outcome = await markBookingPaid(input, executor);
  return outcome;
}

/** Effetti collaterali post-commit di `settlePayment`. Non lancia mai. */
export async function afterPaymentSettled(
  bookingId: string,
  outcome: PaymentOutcome,
): Promise<void> {
  try {
    if (outcome === "confirmed") {
      await notifyBookingConfirmed(bookingId);
    } else if (outcome === "refund_needed") {
      const refunded = await refundBooking(bookingId, "late_payment");
      if (refunded) await notifyLatePaymentRefunded(bookingId);
    }
  } catch (err) {
    console.error(`[payments] post-pagamento fallito per booking ${bookingId}:`, err);
  }
}

/**
 * Rimborso completo su Stripe (idempotente via idempotency key).
 * Restituisce true se la prenotazione risulta rimborsata.
 */
export async function refundBooking(
  bookingId: string,
  reason: "late_payment" | "cancelled",
): Promise<boolean> {
  const details = await getBookingDetails(bookingId);
  if (!details) return false;
  const { booking } = details;
  if (booking.status === "refunded") return true;

  const stripe = getStripe();
  if (stripe && booking.stripePaymentIntentId) {
    try {
      await stripe.refunds.create(
        {
          payment_intent: booking.stripePaymentIntentId,
          metadata: { bookingId, reason },
        },
        { idempotencyKey: `refund-${bookingId}` },
      );
    } catch (err) {
      console.error(
        `[stripe] rimborso fallito per booking ${bookingId}:`,
        err instanceof Error ? err.message : err,
      );
      return false;
    }
  } else if (!integrations.mockPayments) {
    console.warn(`[payments] booking ${bookingId}: nessun payment intent da rimborsare`);
  }
  await markBookingRefunded(bookingId);
  return true;
}

/** Fa scadere la sessione Stripe di una prenotazione chiusa (best effort). */
export async function expireCheckoutSession(sessionId: string | null): Promise<void> {
  const stripe = getStripe();
  if (!stripe || !sessionId) return;
  try {
    await stripe.checkout.sessions.expire(sessionId);
  } catch {
    // Già scaduta o completata: va bene così.
  }
}
