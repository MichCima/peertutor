"use client";

import { Loader2, Lock, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api-client";

/** Riprende il pagamento di una prenotazione ancora riservata. */
export function PayButton({ bookingId, label }: { bookingId: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = await api<{ checkoutUrl: string }>(`/api/bookings/${bookingId}/checkout`, {
      method: "POST",
    });
    if (res.ok) {
      window.location.assign(res.data.checkoutUrl);
      return;
    }
    setBusy(false);
    setError(res.message);
    if (res.error === "HOLD_EXPIRED" || res.error === "ALREADY_PAID") router.refresh();
  }

  return (
    <div>
      <button type="button" className="btn btn-primary btn-lg w-full" onClick={pay} disabled={busy}>
        {busy ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Lock size={17} aria-hidden="true" />}
        {busy ? "Un attimo…" : label}
      </button>
      {error && <p role="alert" className="alert alert-danger mt-3">{error}</p>}
    </div>
  );
}

export function CancelBookingButton({
  bookingId,
  confirmText,
  label = "Annulla prenotazione",
}: {
  bookingId: string;
  confirmText: string;
  label?: string;
}) {
  const router = useRouter();
  const [stage, setStage] = useState<"idle" | "confirm" | "busy">("idle");
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    setStage("busy");
    setError(null);
    const res = await api(`/api/bookings/${bookingId}/cancel`, { method: "POST" });
    if (!res.ok) setError(res.message);
    setStage("idle");
    router.refresh();
  }

  if (stage === "idle") {
    return (
      <div>
        <button type="button" className="btn btn-danger w-full" onClick={() => setStage("confirm")}>
          {label}
        </button>
        {error && <p role="alert" className="alert alert-danger mt-3">{error}</p>}
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-danger/30 bg-danger-soft p-3.5">
      <p className="text-sm font-medium text-danger">{confirmText}</p>
      <div className="mt-3 flex gap-2">
        <button type="button" className="btn btn-danger btn-sm flex-1" onClick={cancel} disabled={stage === "busy"}>
          {stage === "busy" && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
          Sì, annulla
        </button>
        <button type="button" className="btn btn-secondary btn-sm flex-1" onClick={() => setStage("idle")} disabled={stage === "busy"}>
          No, tienila
        </button>
      </div>
    </div>
  );
}

/** Conto alla rovescia dell'hold: quando scade ricarica lo stato dal server. */
export function HoldCountdown({ heldUntil }: { heldUntil: string }) {
  const router = useRouter();
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const deadline = new Date(heldUntil).getTime();
    const tick = () => {
      const seconds = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds === 0) {
        clearInterval(timer);
        router.refresh();
      }
    };
    const timer = setInterval(tick, 1000);
    tick();
    return () => clearInterval(timer);
  }, [heldUntil, router]);

  if (left === null) return <span className="tabular-nums">…</span>;
  const mm = String(Math.floor(left / 60)).padStart(2, "0");
  const ss = String(left % 60).padStart(2, "0");
  return (
    <span className="font-semibold tabular-nums" aria-label={`${Math.ceil(left / 60)} minuti rimasti`}>
      {mm}:{ss}
    </span>
  );
}

/** Dopo il ritorno da Stripe il webhook può metterci un istante: aspettiamo la conferma. */
export function BookingPoller({ bookingId }: { bookingId: string }) {
  const router = useRouter();
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    let attempts = 0;
    const timer = setInterval(async () => {
      attempts++;
      const res = await api<{ booking: { status: string } }>(`/api/bookings/${bookingId}`);
      if (res.ok && res.data.booking.status !== "pending_payment") {
        clearInterval(timer);
        router.refresh();
      } else if (attempts >= 8) {
        setSlow(true);
      }
      if (attempts >= 40) clearInterval(timer);
    }, 1500);
    return () => clearInterval(timer);
  }, [bookingId, router]);

  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center" role="status">
      <Loader2 size={34} className="animate-spin text-primary" aria-hidden="true" />
      <h1 className="text-2xl font-bold">Stiamo confermando il pagamento…</h1>
      <p className="max-w-sm text-muted">
        {slow
          ? "Ci sta mettendo più del solito. Non chiudere la pagina: se il pagamento è andato a buon fine la conferma arriva a momenti, e non ti verrà addebitato nulla due volte."
          : "Ci vogliono pochi secondi. Non serve ricaricare la pagina."}
      </p>
    </div>
  );
}

/** Genera il deep link del bot e lo apre in una nuova scheda. */
export function TelegramConnectButton({ className = "btn btn-secondary" }: { className?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [url, setUrl] = useState<string | null>(null);

  async function connect() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = await api<{ url: string }>("/api/telegram/link", { method: "POST" });
    setBusy(false);
    if (!res.ok) return setError(res.message);
    setUrl(res.data.url);
    window.open(res.data.url, "_blank", "noopener");
  }

  return (
    <div>
      <button type="button" className={className} onClick={connect} disabled={busy}>
        {busy ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <Send size={17} aria-hidden="true" />}
        Collega Telegram
      </button>
      {url && (
        <p className="hint">
          Si è aperto Telegram: premi <strong>Avvia</strong> nel bot. Se non si è aperto,{" "}
          <a className="font-semibold text-primary underline" href={url} target="_blank" rel="noopener noreferrer">
            apri il bot da qui
          </a>
          .
        </p>
      )}
      {error && <p role="alert" className="alert alert-danger mt-3">{error}</p>}
    </div>
  );
}
