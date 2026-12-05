import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BookingPoller } from "@/components/booking-actions";
import { BookingView } from "@/components/booking-view";
import { loadBookingForPage } from "@/lib/booking-access";
import { getBookingDetails } from "@/lib/bookings";
import { afterPaymentSettled, settlePayment } from "@/lib/payments";
import { getStripe } from "@/lib/stripe";

export const metadata: Metadata = { title: "Prenotazione confermata" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

/**
 * Se il webhook non è ancora arrivato (o non è configurato), verifichiamo noi
 * la sessione direttamente con Stripe. Passa dallo stesso `settlePayment`
 * idempotente del webhook: chi arriva secondo non produce alcun effetto.
 */
async function verifyWithStripe(bookingId: string, expectedSessionId: string | null, sessionId: string) {
  const stripe = getStripe();
  if (!stripe || !expectedSessionId || sessionId !== expectedSessionId) return;
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.payment_status === "unpaid") return;
    const paymentIntentId =
      typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null);
    const outcome = await settlePayment({ bookingId, paymentIntentId });
    await afterPaymentSettled(bookingId, outcome);
  } catch (err) {
    console.warn("[success] verifica Stripe fallita:", err instanceof Error ? err.message : err);
  }
}

async function Content({ params, searchParams }: Props) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const loaded = await loadBookingForPage(id, `/bookings/${id}/success`);
  let details = loaded.details;

  const sessionId = typeof query.session_id === "string" ? query.session_id : null;
  if (details.booking.status !== "confirmed" && sessionId) {
    await verifyWithStripe(id, details.booking.stripeCheckoutSessionId, sessionId);
    details = (await getBookingDetails(id)) ?? details;
  }
  const user = loaded.user;

  if (details.booking.status === "pending_payment" && sessionId) {
    return <BookingPoller bookingId={id} />;
  }
  if (details.booking.status !== "confirmed") redirect(`/bookings/${id}`);

  return (
    <>
      <BookingView details={details} user={user} now={loaded.now} celebrate />
      <div className="mt-6 flex flex-wrap gap-2">
        <Link href="/bookings" className="btn btn-secondary">Le mie prenotazioni</Link>
        <Link href="/tutors" className="btn btn-ghost">Prenota un&apos;altra sessione</Link>
      </div>
    </>
  );
}

export default function SuccessPage(props: Props) {
  return (
    <div className="container-page max-w-3xl py-8 sm:py-12">
      <Suspense fallback={<div className="skeleton h-80 w-full" aria-busy="true" />}>
        <Content {...props} />
      </Suspense>
    </div>
  );
}
