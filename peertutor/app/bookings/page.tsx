import { CalendarSearch, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { BookingStatusBadge } from "@/components/status-badge";
import { requireUser } from "@/lib/auth";
import { formatEur } from "@/lib/money";
import { listStudentBookings } from "@/lib/queries";
import { formatDay, formatTimeRange } from "@/lib/time";

export const metadata: Metadata = { title: "Le mie prenotazioni" };

type Row = Awaited<ReturnType<typeof listStudentBookings>>[number];

function BookingRow({ row }: { row: Row }) {
  return (
    <li>
      <Link
        href={`/bookings/${row.booking.id}`}
        className="card flex items-center gap-3.5 p-4 transition-shadow hover:shadow-(--shadow-pop)"
      >
        <Avatar name={row.tutorName} size={44} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">
            {row.slot.subject ? `${row.slot.subject} · ` : ""}
            {row.tutorName}
          </p>
          <p className="text-sm text-muted tabular-nums">
            {formatDay(row.slot.startsAt)}, {formatTimeRange(row.slot.startsAt, row.slot.endsAt)}
          </p>
          <p className="mt-1.5 flex flex-wrap items-center gap-2">
            <BookingStatusBadge status={row.booking.status} />
            <span className="text-sm text-muted">{formatEur(row.booking.amountCents)}</span>
          </p>
        </div>
        <ChevronRight size={20} className="shrink-0 text-muted" aria-hidden="true" />
      </Link>
    </li>
  );
}

async function Content() {
  const user = await requireUser("/bookings");
  const rows = await listStudentBookings(user.id);
  const now = Date.now();
  const upcoming = rows
    .filter((r) => r.slot.endsAt.getTime() >= now && ["pending_payment", "confirmed"].includes(r.booking.status))
    .reverse();
  const past = rows.filter((r) => !upcoming.includes(r));

  if (rows.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
        <CalendarSearch size={36} className="text-muted" aria-hidden="true" />
        <h2 className="text-xl font-bold">Ancora nessuna prenotazione</h2>
        <p className="max-w-sm text-muted">Scegli un tutor e un orario: ci vuole meno di un minuto.</p>
        <Link href="/tutors" className="btn btn-primary mt-2">Trova un tutor</Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <section aria-labelledby="prossime">
        <h2 id="prossime" className="mb-3 text-xl font-bold">In programma</h2>
        {upcoming.length > 0 ? (
          <ul className="space-y-3">{upcoming.map((r) => <BookingRow key={r.booking.id} row={r} />)}</ul>
        ) : (
          <p className="card p-4 text-muted">
            Nessuna sessione in programma. <Link href="/tutors" className="font-semibold text-primary underline">Prenotane una</Link>.
          </p>
        )}
      </section>
      {past.length > 0 && (
        <section aria-labelledby="storico">
          <h2 id="storico" className="mb-3 text-xl font-bold">Storico</h2>
          <ul className="space-y-3">{past.map((r) => <BookingRow key={r.booking.id} row={r} />)}</ul>
        </section>
      )}
    </div>
  );
}

export default function BookingsPage() {
  return (
    <div className="container-page max-w-3xl py-8 sm:py-12">
      <h1 className="mb-6 text-3xl font-extrabold">Le mie prenotazioni</h1>
      <Suspense
        fallback={
          <div className="space-y-3" aria-busy="true">
            {[0, 1, 2].map((i) => <div key={i} className="skeleton h-24 w-full" />)}
          </div>
        }
      >
        <Content />
      </Suspense>
    </div>
  );
}
