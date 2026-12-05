import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { TutorCard, TutorCardSkeleton } from "@/components/tutor-card";
import { listSubjects, listTutors } from "@/lib/queries";
import { romeToUtc } from "@/lib/time";

export const metadata: Metadata = {
  title: "Trova un tutor",
  description: "Tutor universitari con orari liberi nei prossimi giorni. Filtra per materia, data e prezzo.",
};

type Search = Promise<Record<string, string | string[] | undefined>>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

function parseFilters(raw: Record<string, string | string[] | undefined>) {
  const materia = one(raw.materia)?.slice(0, 60);
  const data = one(raw.data);
  const prezzo = Number(one(raw.prezzo));
  const validDate = data && /^\d{4}-\d{2}-\d{2}$/.test(data) ? data : undefined;
  return {
    materia,
    data: validDate,
    prezzo: Number.isFinite(prezzo) && prezzo > 0 ? Math.min(prezzo, 500) : undefined,
  };
}

async function Filters({ searchParams }: { searchParams: Search }) {
  const filters = parseFilters(await searchParams);
  await connection();
  const subjects = await listSubjects();
  const active = Boolean(filters.materia || filters.data || filters.prezzo);
  return (
    <form action="/tutors" className="card grid gap-3 p-4 sm:grid-cols-[1.4fr_1fr_1fr_auto] sm:items-end">
      <div>
        <label className="label" htmlFor="materia">Materia</label>
        <input
          id="materia"
          name="materia"
          list="materie"
          className="input"
          placeholder="Es. Analisi 1"
          defaultValue={filters.materia}
          autoComplete="off"
        />
        <datalist id="materie">
          {subjects.map((s) => <option key={s} value={s} />)}
        </datalist>
      </div>
      <div>
        <label className="label" htmlFor="data">Giorno</label>
        <input id="data" name="data" type="date" className="input" defaultValue={filters.data} />
      </div>
      <div>
        <label className="label" htmlFor="prezzo">Prezzo max (€)</label>
        <input
          id="prezzo"
          name="prezzo"
          type="number"
          min={5}
          max={500}
          step={1}
          inputMode="numeric"
          className="input"
          placeholder="Es. 20"
          defaultValue={filters.prezzo}
        />
      </div>
      <div className="flex gap-2">
        <button type="submit" className="btn btn-primary flex-1">Cerca</button>
        {active && <Link href="/tutors" className="btn btn-secondary">Azzera</Link>}
      </div>
    </form>
  );
}

async function Results({ searchParams }: { searchParams: Search }) {
  const filters = parseFilters(await searchParams);
  await connection();
  const tutors = await listTutors({
    subject: filters.materia,
    from: filters.data ? romeToUtc(filters.data, "00:00") : undefined,
    to: filters.data ? romeToUtc(filters.data, "23:59") : undefined,
    maxPriceCents: filters.prezzo ? Math.round(filters.prezzo * 100) : undefined,
  });

  if (tutors.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-3 px-6 py-14 text-center">
        <SearchX size={36} className="text-muted" aria-hidden="true" />
        <h2 className="text-xl font-bold">Nessun tutor con questi filtri</h2>
        <p className="max-w-sm text-muted">
          Prova a togliere il giorno o ad alzare il prezzo massimo: ogni giorno si aggiungono nuovi orari.
        </p>
        <Link href="/tutors" className="btn btn-primary mt-2">Mostra tutti i tutor</Link>
      </div>
    );
  }

  return (
    <>
      <p className="mb-4 text-sm text-muted" aria-live="polite">
        {tutors.length === 1 ? "1 tutor disponibile" : `${tutors.length} tutor disponibili`}
        {filters.materia ? ` per «${filters.materia}»` : ""}
      </p>
      <ul className="grid gap-4 md:grid-cols-2">
        {tutors.map((t) => (
          <li key={t.userId} className="contents"><TutorCard tutor={t} /></li>
        ))}
      </ul>
    </>
  );
}

export default function TutorsPage({ searchParams }: { searchParams: Search }) {
  return (
    <div className="container-page py-8 sm:py-12">
      <h1 className="text-3xl font-extrabold sm:text-4xl">Trova il tuo tutor</h1>
      <p className="mt-2 max-w-xl text-muted">
        Studenti che hanno appena passato il tuo esame. Scegli un orario e prenota: nessuna
        registrazione finché non decidi di pagare.
      </p>
      <div className="mt-6">
        <Suspense fallback={<div className="skeleton h-24 w-full" />}>
          <Filters searchParams={searchParams} />
        </Suspense>
      </div>
      <div className="mt-8">
        <Suspense
          fallback={
            <div className="grid gap-4 md:grid-cols-2">
              {[0, 1, 2, 3].map((i) => <TutorCardSkeleton key={i} />)}
            </div>
          }
        >
          <Results searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
