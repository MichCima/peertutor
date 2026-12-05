import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { IntegrationsPanel, TutorProfileForm } from "@/components/profile-forms";
import { requireUser } from "@/lib/auth";
import { env, integrations } from "@/lib/env";
import { getTutorProfile } from "@/lib/queries";

export const metadata: Metadata = { title: "Profilo e notifiche" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const googleMessages: Record<string, { tone: string; text: string }> = {
  ok: { tone: "alert-success", text: "Google Calendar collegato: le prossime sessioni confermate verranno aggiunte in automatico." },
  annullato: { tone: "alert-warning", text: "Collegamento a Google annullato. Puoi riprovare quando vuoi." },
  errore: { tone: "alert-danger", text: "Non siamo riusciti a collegare Google Calendar. Riprova; nel frattempo puoi usare «Aggiungi al calendario» su ogni prenotazione." },
  "non-configurato": { tone: "alert-warning", text: "Google Calendar non è attivo in questo ambiente. Usa «Aggiungi al calendario» su ogni prenotazione." },
};

async function Content({ searchParams }: Props) {
  const query = await searchParams;
  const wantsTutor = query.tutor === "1";
  const user = await requireUser(wantsTutor ? "/profile?tutor=1" : "/profile");
  const profile = await getTutorProfile(user.id);
  const googleMessage = typeof query.google === "string" ? googleMessages[query.google] : undefined;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold">
          {!profile && wantsTutor ? "Diventa tutor su Ripasso" : "Profilo e notifiche"}
        </h1>
        <p className="mt-2 text-muted">
          {!profile && wantsTutor
            ? "Due minuti per il profilo, poi pubblichi i tuoi orari e gli studenti possono prenotarti."
            : `${user.name} · ${user.email}`}
        </p>
      </div>

      {googleMessage && <p role="status" className={`alert ${googleMessage.tone}`}>{googleMessage.text}</p>}

      <section className="card p-5 sm:p-7" aria-labelledby="tutor-profile">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <h2 id="tutor-profile" className="text-xl font-bold">Profilo tutor</h2>
          {profile && (
            <Link href={`/tutors/${user.id}`} className="btn btn-ghost btn-sm">Vedi il profilo pubblico</Link>
          )}
        </div>
        {!profile && !wantsTutor && (
          <p className="alert alert-info mb-5">
            Hai già dato un esame con un bel voto? Compila il profilo e inizia a offrire sessioni.
          </p>
        )}
        <TutorProfileForm
          initial={
            profile && {
              headline: profile.headline,
              bio: profile.bio,
              subjects: profile.subjects,
              university: profile.university,
              course: profile.course,
              hourlyRateCents: profile.hourlyRateCents,
            }
          }
          feePercent={env.platformFeePercent}
        />
      </section>

      <section className="card p-5 sm:p-7" aria-labelledby="notifiche">
        <h2 id="notifiche" className="mb-4 text-xl font-bold">Notifiche e calendario</h2>
        <IntegrationsPanel
          telegram={{ configured: integrations.telegram, linked: user.telegramLinked }}
          google={{ configured: integrations.google, linked: user.googleLinked }}
        />
      </section>
    </div>
  );
}

export default function ProfilePage(props: Props) {
  return (
    <div className="container-page max-w-3xl py-8 sm:py-12">
      <Suspense fallback={<div className="skeleton h-[32rem] w-full" aria-busy="true" />}>
        <Content {...props} />
      </Suspense>
    </div>
  );
}
