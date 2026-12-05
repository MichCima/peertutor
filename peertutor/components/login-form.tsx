"use client";

import { GraduationCap, Loader2, PencilRuler } from "lucide-react";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api-client";

type Mode = "register" | "login";

export function LoginForm({
  next,
  demoMode,
  resuming,
}: {
  next: string;
  demoMode: boolean;
  /** true se l'utente arriva da "Prenota e paga": lo diciamo chiaramente. */
  resuming: boolean;
}) {
  const [mode, setMode] = useState<Mode>("register");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Navigazione completa: la pagina di destinazione parte con la sessione nuova.
  const done = () => window.location.assign(next);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy("form");
    setError(null);
    const res = await api(mode === "register" ? "/api/auth/register" : "/api/auth/login", {
      body: {
        name: form.get("name") ?? undefined,
        email: form.get("email"),
        password: form.get("password"),
      },
    });
    if (res.ok) return done();
    setBusy(null);
    if (res.error === "EMAIL_TAKEN") setMode("login");
    setError(res.message);
  }

  async function demo(role: "student" | "tutor") {
    if (busy) return;
    setBusy(role);
    setError(null);
    const res = await api("/api/auth/demo", { body: { role } });
    if (res.ok) return role === "tutor" && next === "/tutors" ? window.location.assign("/dashboard") : done();
    setBusy(null);
    setError(res.message);
  }

  return (
    <div className="card p-5 sm:p-7">
      {demoMode && (
        <div className="mb-6 rounded-xl border border-marker bg-marker-soft p-4">
          <p className="text-sm font-semibold">Accesso rapido demo</p>
          <p className="mt-0.5 text-sm text-muted">Entra con un account di prova, senza registrarti.</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <button type="button" className="btn btn-marker" onClick={() => demo("student")} disabled={busy !== null}>
              {busy === "student" ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <GraduationCap size={17} aria-hidden="true" />}
              Entra come studente
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => demo("tutor")} disabled={busy !== null}>
              {busy === "tutor" ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <PencilRuler size={17} aria-hidden="true" />}
              Entra come tutor
            </button>
          </div>
        </div>
      )}

      <div role="tablist" aria-label="Accedi o registrati" className="mb-5 grid grid-cols-2 rounded-xl bg-paper p-1">
        {(["register", "login"] as const).map((m) => (
          <button
            key={m}
            role="tab"
            type="button"
            aria-selected={mode === m}
            className={`min-h-10 cursor-pointer rounded-lg text-sm font-semibold transition-colors ${
              mode === m ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink"
            }`}
            onClick={() => {
              setMode(m);
              setError(null);
            }}
          >
            {m === "register" ? "Crea account" : "Ho già un account"}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="space-y-4" noValidate={false}>
        {mode === "register" && (
          <div>
            <label className="label" htmlFor="name">Nome e cognome</label>
            <input id="name" name="name" className="input" required minLength={2} maxLength={80} autoComplete="name" placeholder="Es. Luca Bianchi" />
          </div>
        )}
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" name="email" type="email" className="input" required autoComplete="email" placeholder="nome@studenti.uni.it" />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            className="input"
            required
            minLength={mode === "register" ? 8 : 1}
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            aria-describedby={mode === "register" ? "password-hint" : undefined}
          />
          {mode === "register" && <p id="password-hint" className="hint">Almeno 8 caratteri.</p>}
        </div>

        {error && <p role="alert" className="alert alert-danger">{error}</p>}

        <button type="submit" className="btn btn-primary btn-lg w-full" disabled={busy !== null}>
          {busy === "form" && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
          {mode === "register"
            ? resuming ? "Crea account e continua" : "Crea account"
            : resuming ? "Accedi e continua" : "Accedi"}
        </button>
      </form>
    </div>
  );
}
