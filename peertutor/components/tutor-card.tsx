import { ArrowRight, GraduationCap } from "lucide-react";
import Link from "next/link";
import { formatEurShort } from "@/lib/money";
import type { TutorCard as TutorCardData } from "@/lib/queries";
import { formatDayShort, formatTime } from "@/lib/time";
import { Avatar } from "./avatar";

export function TutorCard({ tutor }: { tutor: TutorCardData }) {
  return (
    <Link
      href={`/tutors/${tutor.userId}`}
      className="card group flex flex-col gap-4 p-5 transition-shadow hover:shadow-(--shadow-pop)"
    >
      <div className="flex items-start gap-3.5">
        <Avatar name={tutor.name} size={52} />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg leading-tight font-bold">{tutor.name}</h3>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
            <GraduationCap size={15} className="shrink-0" aria-hidden="true" />
            <span className="truncate">{tutor.course || tutor.university}</span>
          </p>
        </div>
        <p className="shrink-0 text-right">
          <span className="font-display text-xl font-bold">{formatEurShort(tutor.hourlyRateCents)}</span>
          <span className="block text-xs text-muted">all&apos;ora</span>
        </p>
      </div>
      <p className="text-[15px] leading-snug">{tutor.headline}</p>
      <ul className="flex flex-wrap gap-1.5" aria-label="Materie">
        {tutor.subjects.map((s) => (
          <li key={s} className="chip">{s}</li>
        ))}
      </ul>
      <div className="mt-auto flex items-center justify-between border-t border-line pt-3.5 text-sm">
        <span className="text-muted">
          {tutor.nextSlotAt ? (
            <>
              Primo orario:{" "}
              <strong className="font-semibold text-ink">
                {formatDayShort(tutor.nextSlotAt)}, {formatTime(tutor.nextSlotAt)}
              </strong>
            </>
          ) : (
            "Nessun orario libero"
          )}
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-primary">
          Vedi orari
          <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

export function TutorCardSkeleton() {
  return (
    <div className="card flex flex-col gap-4 p-5" aria-hidden="true">
      <div className="flex gap-3.5">
        <span className="skeleton size-13 rounded-full" />
        <div className="flex-1 space-y-2">
          <span className="skeleton block h-5 w-2/3" />
          <span className="skeleton block h-4 w-1/2" />
        </div>
      </div>
      <span className="skeleton block h-10 w-full" />
      <span className="skeleton block h-6 w-3/4" />
    </div>
  );
}
