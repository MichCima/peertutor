import { CalendarPlus, ChevronRight, PartyPopper } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CreateSlotForm, DeleteSlotButton } from "@/components/dashboard-client";
import { BookingStatusBadge } from "@/components/status-badge";
import { WeekChart, type ChartDay } from "@/components/week-chart";
import { requireUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { formatEur, tutorNetCents } from "@/lib/money";
import { getTutorProfile, listTutorBookings, listTutorSlots } from "@/lib/queries";
import { addDaysToDateKey, dateKey, formatDay, formatDayShort, formatTimeRange } from "@/lib/time";

export const metadata: Metadata = { title: "Dashboard tutor" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="card p-4 sm:p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold sm:text-3xl">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}

async function Content({ searchParams }: Props) {
  const query = await searchParams;
  const user = await requireUser("/dashboard");
  const profile = await getTutorProfile(user.id);
  if (!profile) redirect("/profile?tutor=1");

  const [slotRows, bookingRows] = await Promise.all([
    listTutorSlots(user.id),
    listTutorBookings(user.id),
  ]);

  const now = new Date();
  const today = dateKey(now);
  const month = today.slice(0, 7);
  const net = (b: { amountCents: number; platformFeeCents: number }) =>
    tutorNetCents(b.amountCents, b.platformFeeCents);

  const confirmed = bookingRows.filter((r) => r.booking.status === "confirmed");
  const totalNet = confirmed.reduce((sum, r) => sum + net(r.booking), 0);
  const monthNet = confirmed
    .filter((r) => r.booking.confirmedAt && dateKey(r.booking.confirmedAt).startsWith(month))
    .reduce((sum, r) => sum + net(r.booking), 0);

  const upcoming = slotRows.filter((r) => r.slot.status === "booked" && r.booking);
  const pending = slotRows.filter((r) => r.slot.status === "held");
  const open = slotRows.filter((r) => r.slot.status === "open");

  const days: ChartDay[] = Array.from({ length: 14 }, (_, i) => {
    const key = addDaysToDateKey(today, i);
    const ofDay = slotRows.filter((r) => dateKey(r.slot.startsAt) === key);
    return {
      key,
      label: key.slice(8),
      booked: ofDay.filter((r) => r.slot.status !== "open").length,
      open: ofDay.filter((r) => r.slot.status === "open").length,
    };
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">Ciao {user.name.split(" ")[0]}</h1>
          <p className="mt-1 text-muted">I tuoi orari, le prenotazioni e quanto hai guadagnato.</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/tutors/${user.id}`} className="btn btn-secondary btn-sm">Profilo pubblico</Link>
          <Link href="/profile" className="btn btn-ghost btn-sm">Modifica profilo</Link>
        </div>
      </div>

      {query.benvenuto === "1" && (
        <p role="status" className="alert alert-success">
          <PartyPopper size={19} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>Profilo creato! Ultimo passo: pubblica il tuo primo orario qui sotto.</span>
        </p>
      )}

      <section aria-label="Riepilogo" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Guadagno netto del mese" value={formatEur(monthNet)} hint={`Dopo la commissione del ${env.platformFeePercent}%`} />
        <Stat label="Guadagno netto totale" value={formatEur(totalNet)} hint="Sessioni pagate e confermate" />
        <Stat label="Prenotazioni confermate" value={String(confirmed.length)} hint={pending.length > 0 ? `${pending.length} in pagamento ora` : `${upcoming.length} in programma`} />
        <Stat label="Slot ancora liberi" value={String(open.length)} hint="Visibili agli studenti" />
      </section>

      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        <section className="card p-5 sm:p-6" aria-labelledby="nuovo-slot">
          <h2 id="nuovo-slot" className="mb-4 flex items-center gap-2 text-xl font-bold">
            <CalendarPlus size={20} className="text-primary" aria-hidden="true" /> Pubblica un orario
          </h2>
          <CreateSlotForm
            defaultDate={addDaysToDateKey(today, 1)}
            minDate={today}
            hourlyRateCents={profile.hourlyRateCents}
            feePercent={env.platformFeePercent}
          />
        </section>

        <section className="card p-5 sm:p-6" aria-labelledby="andamento">
          <h2 id="andamento" className="text-xl font-bold">Prossimi 14 giorni</h2>
          <p className="mb-4 text-sm text-muted">Quanti dei tuoi slot sono già stati prenotati, giorno per giorno.</p>
          <WeekChart days={days} />
        </section>
      </div>

      <section aria-labelledby="in-programma">
        <h2 id="in-programma" className="mb-3 text-xl font-bold">Prossime sessioni</h2>
        {upcoming.length === 0 && pending.length === 0 ? (
          <p className="card p-5 text-muted">
            Ancora nessuna sessione prenotata. Più orari pubblichi, più è facile che uno studente trovi quello giusto.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {[...pending, ...upcoming]
              .sort((a, b) => a.slot.startsAt.getTime() - b.slot.startsAt.getTime())
              .map((r) =>
                r.booking ? (
                  <li key={r.slot.id}>
                    <Link href={`/bookings/${r.booking.id}`} className="card flex items-center gap-4 p-4 transition-shadow hover:shadow-(--shadow-pop)">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{formatDay(r.slot.startsAt)}, <span className="tabular-nums">{formatTimeRange(r.slot.startsAt, r.slot.endsAt)}</span></p>
                        <p className="text-sm text-muted">
                          {r.slot.subject ? `${r.slot.subject} · ` : ""}con {r.studentName} · incasso {formatEur(net(r.booking))}
                        </p>
                      </div>
                      <BookingStatusBadge status={r.booking.status} />
                      <ChevronRight size={18} className="shrink-0 text-muted" aria-hidden="true" />
                    </Link>
                  </li>
                ) : null,
              )}
          </ul>
        )}
      </section>

      <section aria-labelledby="slot-liberi">
        <h2 id="slot-liberi" className="mb-3 text-xl font-bold">Slot liberi ({open.length})</h2>
        {open.length === 0 ? (
          <p className="card p-5 text-muted">Non hai slot liberi: pubblicane uno dal modulo qui sopra.</p>
        ) : (
          <ul className="card divide-y divide-line">
            {open.map((r) => (
              <li key={r.slot.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <p className="text-[15px]">
                  <span className="font-semibold">{formatDayShort(r.slot.startsAt)}</span>{" "}
                  <span className="tabular-nums">{formatTimeRange(r.slot.startsAt, r.slot.endsAt)}</span>
                  <span className="text-muted"> · {formatEur(r.slot.priceCents)}</span>
                </p>
                <DeleteSlotButton slotId={r.slot.id} label={`${formatDayShort(r.slot.startsAt)} ${formatTimeRange(r.slot.startsAt, r.slot.endsAt)}`} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="storico">
        <h2 id="storico" className="mb-3 text-xl font-bold">Storico e pagamenti</h2>
        {bookingRows.length === 0 ? (
          <p className="card p-5 text-muted">Qui vedrai ogni prenotazione con lo stato del pagamento.</p>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[34rem] text-left text-[15px]">
              <thead className="border-b border-line text-sm text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Sessione</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Studente</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Pagamento</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Pagato</th>
                  <th scope="col" className="px-4 py-3 text-right font-semibold">Tuo netto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {bookingRows.map((r) => (
                  <tr key={r.booking.id}>
                    <td className="px-4 py-3">
                      <Link href={`/bookings/${r.booking.id}`} className="font-semibold text-primary hover:underline">
                        {formatDayShort(r.slot.startsAt)}, <span className="tabular-nums">{formatTimeRange(r.slot.startsAt, r.slot.endsAt)}</span>
                      </Link>
                    </td>
                    <td className="px-4 py-3">{r.studentName}</td>
                    <td className="px-4 py-3"><BookingStatusBadge status={r.booking.status} /></td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatEur(r.booking.amountCents)}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums">
                      {r.booking.status === "confirmed" ? formatEur(net(r.booking)) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default function DashboardPage(props: Props) {
  return (
    <div className="container-page py-8 sm:py-12">
      <Suspense
        fallback={
          <div className="space-y-4" aria-busy="true">
            <div className="skeleton h-12 w-64" />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-24" />)}
            </div>
            <div className="skeleton h-72 w-full" />
          </div>
        }
      >
        <Content {...props} />
      </Suspense>
    </div>
  );
}
