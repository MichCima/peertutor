"use client";

import { CreditCard, Loader2 } from "lucide-react";
import { useState } from "react";
import { api, hardNavigate } from "@/lib/api-client";

export function MockCheckout({ bookingId, amountLabel }: { bookingId: string; amountLabel: string }) {
  const [busy, setBusy] = useState<"success" | "declined" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function pay(outcome: "success" | "declined") {
    if (busy) return;
    setBusy(outcome);
    setError(null);
    const res = await api("/api/mock-pay", { body: { bookingId, outcome } });
    if (res.ok) {
      hardNavigate(`/bookings/${bookingId}/success`);
      return;
    }
    setBusy(null);
    setError(res.message);
  }

  return (
    <div className="space-y-3">
      {error && (
        <p role="alert" className="alert alert-danger">
          {error} Il tuo slot è ancora riservato: puoi riprovare.
        </p>
      )}
      <button type="button" className="btn btn-primary btn-lg w-full" onClick={() => pay("success")} disabled={busy !== null}>
        {busy === "success" ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <CreditCard size={18} aria-hidden="true" />}
        Paga {amountLabel} (simulato)
      </button>
      <button type="button" className="btn btn-secondary w-full" onClick={() => pay("declined")} disabled={busy !== null}>
        {busy === "declined" && <Loader2 size={17} className="animate-spin" aria-hidden="true" />}
        Simula carta rifiutata
      </button>
      <a href={`/bookings/${bookingId}?pagamento=annullato`} className="btn btn-ghost w-full">
        Torna indietro senza pagare
      </a>
    </div>
  );
}
