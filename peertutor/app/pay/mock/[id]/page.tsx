import { FlaskConical } from "lucide-react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { MockCheckout } from "@/components/mock-checkout";
import { loadBookingForPage } from "@/lib/booking-access";
import { integrations } from "@/lib/env";
import { formatEur } from "@/lib/money";
import { formatSlot } from "@/lib/time";

export const metadata: Metadata = { title: "Checkout simulato", robots: { index: false } };

type Props = { params: Promise<{ id: string }> };

async function Content({ params }: Props) {
  const { id } = await params;
  // Esiste solo senza chiavi Stripe e con DEMO_MODE=true.
  if (!integrations.mockPayments) notFound();
  const { user, details } = await loadBookingForPage(id, `/pay/mock/${id}`);
  const { booking, slot, tutor } = details;
  if (booking.studentId !== user.id) notFound();
  if (booking.status !== "pending_payment") redirect(`/bookings/${id}`);

  return (
    <div className="card p-5 sm:p-7">
      <p className="alert alert-warning mb-5">
        <FlaskConical size={19} className="mt-0.5 shrink-0" aria-hidden="true" />
        <span>
          <strong>Checkout simulato.</strong> Stripe non è configurato in questo ambiente: nessun
          pagamento reale. Con le chiavi Stripe di test qui si apre Stripe Checkout.
        </span>
      </p>
      <h1 className="text-2xl font-extrabold">Sessione con {tutor.name}</h1>
      <p className="mt-1 text-muted">{formatSlot(slot.startsAt, slot.endsAt)}</p>
      <p className="my-5 flex items-baseline justify-between border-y border-line py-4">
        <span className="text-muted">Totale</span>
        <span className="font-display text-3xl font-bold">{formatEur(booking.amountCents)}</span>
      </p>
      <MockCheckout bookingId={booking.id} amountLabel={formatEur(booking.amountCents)} />
    </div>
  );
}

export default function MockPayPage(props: Props) {
  return (
    <div className="container-page max-w-md py-10">
      <Suspense fallback={<div className="skeleton h-96 w-full" aria-busy="true" />}>
        <Content {...props} />
      </Suspense>
    </div>
  );
}
