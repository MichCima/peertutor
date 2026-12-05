import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BookingView } from "@/components/booking-view";
import { loadBookingForPage } from "@/lib/booking-access";

export const metadata: Metadata = { title: "La tua prenotazione" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function Content({ params, searchParams }: Props) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const { user, details, now } = await loadBookingForPage(id, `/bookings/${id}`);
  return (
    <BookingView details={details} user={user} now={now} paymentCancelled={query.pagamento === "annullato"} />
  );
}

export default function BookingPage(props: Props) {
  return (
    <div className="container-page max-w-3xl py-6 sm:py-10">
      <Link href="/bookings" className="btn btn-ghost btn-sm mb-4 -ml-2">
        <ArrowLeft size={16} aria-hidden="true" /> Le mie prenotazioni
      </Link>
      <Suspense fallback={<div className="skeleton h-80 w-full" aria-busy="true" />}>
        <Content {...props} />
      </Suspense>
    </div>
  );
}
