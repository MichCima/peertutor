"use client";

import { CalendarCheck, CheckCircle2, Loader2, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api, hardNavigate } from "@/lib/api-client";
import { TelegramConnectButton } from "./booking-actions";

export type TutorProfileValues = {
  headline: string;
  bio: string;
  subjects: string[];
  university: string;
  course: string;
  hourlyRateCents: number;
};

export function TutorProfileForm({
  initial,
  feePercent,
}: {
  initial: TutorProfileValues | null;
  feePercent: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [rate, setRate] = useState(initial ? String(initial.hourlyRateCents / 100) : "15");

  const rateNumber = Number(rate.replace(",", "."));
  const net = Number.isFinite(rateNumber) ? rateNumber * (1 - feePercent / 100) : 0;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    setSaved(false);
    const res = await api("/api/tutor-profile", {
      method: "PUT",
      body: {
        headline: form.get("headline"),
        bio: form.get("bio"),
        subjects: String(form.get("subjects") ?? "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        university: form.get("university"),
        course: form.get("course"),
        hourlyRateCents: Math.round(rateNumber * 100),
      },
    });
    setBusy(false);
    if (!res.ok) return setError(res.message);
    if (!initial) {
      // Primo salvataggio: si va dritti a pubblicare gli orari.
      hardNavigate("/dashboard?benvenuto=1");
      return;
    }
    setSaved(true);
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className="label" htmlFor="headline">Presentati in una frase</label>
        <input id="headline" name="headline" className="input" required minLength={10} maxLength={120}
          defaultValue={initial?.headline} placeholder="Es. Analisi 1 senza panico: 30 e lode l'anno scorso" />
      </div>
      <div>
        <label className="label" htmlFor="subjects">Materie</label>
        <input id="subjects" name="subjects" className="input" required aria-describedby="subjects-hint"
          defaultValue={initial?.subjects.join(", ")} placeholder="Analisi 1, Algebra lineare" />
        <p id="subjects-hint" className="hint">Separale con una virgola. Solo esami che hai già superato.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="university">Università</label>
          <input id="university" name="university" className="input" required minLength={2} maxLength={120}
            defaultValue={initial?.university} placeholder="Es. Sapienza Università di Roma" />
        </div>
        <div>
          <label className="label" htmlFor="course">Corso di studi</label>
          <input id="course" name="course" className="input" maxLength={120}
            defaultValue={initial?.course} placeholder="Es. Magistrale in Fisica" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="rate">Tariffa oraria (€)</label>
        <input id="rate" name="rate" type="number" inputMode="decimal" min={5} max={200} step={0.5} required
          className="input max-w-40" value={rate} onChange={(e) => setRate(e.target.value)} aria-describedby="rate-hint" />
        <p id="rate-hint" className="hint">
          Lo studente paga {rateNumber > 0 ? rateNumber.toLocaleString("it-IT") : "—"} € l&apos;ora. Tu incassi{" "}
          <strong className="text-ink">{net.toLocaleString("it-IT", { maximumFractionDigits: 2 })} €</strong>{" "}
          (commissione Ripasso {feePercent}%).
        </p>
      </div>
      <div>
        <label className="label" htmlFor="bio">Come lavori (facoltativo)</label>
        <textarea id="bio" name="bio" rows={4} maxLength={1200} className="input"
          defaultValue={initial?.bio} placeholder="Racconta come prepari una sessione e cosa porti: esercizi d'esame, schemi, simulazioni…" />
      </div>

      {error && <p role="alert" className="alert alert-danger">{error}</p>}
      {saved && (
        <p role="status" className="alert alert-success">
          <CheckCircle2 size={19} className="mt-0.5 shrink-0" aria-hidden="true" /> Profilo salvato.
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
        {busy && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
        {initial ? "Salva modifiche" : "Crea profilo e pubblica orari"}
      </button>
    </form>
  );
}

function DisconnectButton({ path, method }: { path: string; method: "POST" | "DELETE" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-secondary btn-sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await api(path, { method });
        setBusy(false);
        router.refresh();
      }}
    >
      {busy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />} Scollega
    </button>
  );
}

export function IntegrationsPanel({
  telegram,
  google,
}: {
  telegram: { configured: boolean; linked: boolean };
  google: { configured: boolean; linked: boolean };
}) {
  return (
    <ul className="divide-y divide-line">
      <li className="flex flex-col gap-3 py-4 first:pt-0 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <Send size={22} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <p className="font-semibold">Telegram</p>
            <p className="text-sm text-muted">
              Conferme, promemoria 24 ore e 1 ora prima, annullamenti. Comando <code>/prossime</code> per le prossime sessioni.
            </p>
          </div>
        </div>
        {telegram.linked ? (
          <div className="flex shrink-0 items-center gap-2">
            <span className="badge badge-success">Collegato</span>
            <DisconnectButton path="/api/telegram/link" method="DELETE" />
          </div>
        ) : telegram.configured ? (
          <div className="shrink-0"><TelegramConnectButton /></div>
        ) : (
          <span className="badge badge-neutral shrink-0">Non attivo in questo ambiente</span>
        )}
      </li>
      <li className="flex flex-col gap-3 py-4 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <CalendarCheck size={22} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <p className="font-semibold">Google Calendar</p>
            <p className="text-sm text-muted">
              Ogni sessione confermata finisce da sola nel tuo calendario; se viene annullata, sparisce.
            </p>
          </div>
        </div>
        {google.linked ? (
          <div className="flex shrink-0 items-center gap-2">
            <span className="badge badge-success">Collegato</span>
            <DisconnectButton path="/api/google/disconnect" method="POST" />
          </div>
        ) : google.configured ? (
          // Navigazione completa: è un redirect OAuth verso Google.
          <a href="/api/google/connect" className="btn btn-secondary shrink-0">Collega Google Calendar</a>
        ) : (
          <span className="badge badge-neutral shrink-0">Non attivo: usa «Aggiungi al calendario»</span>
        )}
      </li>
    </ul>
  );
}
