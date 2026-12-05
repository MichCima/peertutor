import { ArrowLeft, BadgeCheck, GraduationCap } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { SlotPicker, type PickerSlot } from "@/components/slot-picker";
import { getCurrentUser } from "@/lib/auth";
import { uuidSchema } from "@/lib/http";
import { formatEurShort } from "@/lib/money";
import { getTutor, listOpenSlots } from "@/lib/queries";
import { dateKey, durationMinutes, formatDay, formatDuration, formatTimeRange } from "@/lib/time";

export const metadata: Metadata = { title: "Profilo tutor" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function TutorDetail({ params, searchParams }: Props) {
  const [{ id }, query, user] = await Promise.all([params, searchParams, getCurrentUser()]);
  if (!uuidSchema.safeParse(id).success) notFound();
  const tutor = await getTutor(id);
  if (!tutor) notFound();
  const slots = await listOpenSlots(id);

  const pickerSlots: PickerSlot[] = slots.map((s) => ({
    id: s.id,
    dayKey: dateKey(s.startsAt),
    dayLabel: formatDay(s.startsAt),
    timeLabel: formatTimeRange(s.startsAt, s.endsAt),
    durationLabel: formatDuration(durationMinutes(s.startsAt, s.endsAt)),
    priceLabel: formatEurShort(s.priceCents),
    subject: s.subject,
  }));
  const slotParam = typeof query.slot === "string" ? query.slot : undefined;

  return (
    <>
      <section className="card p-5 sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <Avatar name={tutor.name} size={84} />
          <div className="min-w-0 flex-1">
            <h1 className="text-3xl font-extrabold">{tutor.name}</h1>
            <p className="mt-1.5 flex items-start gap-1.5 text-muted">
              <GraduationCap size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>
                {tutor.course}
                {tutor.course && tutor.university ? " · " : ""}
                {tutor.university}
              </span>
            </p>
            <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Materie">
              {tutor.subjects.map((s) => <li key={s} className="chip">{s}</li>)}
            </ul>
          </div>
          <p className="shrink-0 sm:text-right">
            <span className="font-display text-3xl font-bold">{formatEurShort(tutor.hourlyRateCents)}</span>
            <span className="text-sm text-muted sm:block"> all&apos;ora</span>
          </p>
        </div>
        {tutor.headline && <p className="mt-5 text-lg leading-snug font-semibold">{tutor.headline}</p>}
        {tutor.bio && <p className="mt-2 max-w-2xl leading-relaxed text-muted">{tutor.bio}</p>}
        <p className="mt-4 flex items-center gap-1.5 text-sm text-success">
          <BadgeCheck size={17} aria-hidden="true" />
          Studente come te: ha già dato gli esami che insegna.
        </p>
      </section>

      <section className="mt-8" aria-labelledby="orari">
        <h2 id="orari" className="mb-4 text-2xl font-bold">Orari disponibili</h2>
        <SlotPicker
          key={slots.map((s) => s.id).join()}
          tutorId={tutor.userId}
          tutorFirstName={tutor.name.split(" ")[0]}
          slots={pickerSlots}
          isLoggedIn={Boolean(user)}
          isOwnProfile={user?.id === tutor.userId}
          initialSlotId={slotParam}
          autoBook={query.prenota === "1"}
        />
      </section>
    </>
  );
}

function DetailSkeleton() {
  return (
    <div aria-busy="true" aria-label="Caricamento del profilo">
      <div className="skeleton h-56 w-full" />
      <div className="skeleton mt-8 h-8 w-56" />
      <div className="mt-4 flex flex-wrap gap-2">
        {[0, 1, 2, 3, 4, 5].map((i) => <span key={i} className="skeleton h-12 w-32" />)}
      </div>
    </div>
  );
}

export default function TutorPage(props: Props) {
  return (
    <div className="container-page py-6 sm:py-10">
      <Link href="/tutors" className="btn btn-ghost btn-sm mb-4 -ml-2">
        <ArrowLeft size={16} aria-hidden="true" /> Tutti i tutor
      </Link>
      <Suspense fallback={<DetailSkeleton />}>
        <TutorDetail {...props} />
      </Suspense>
    </div>
  );
}
