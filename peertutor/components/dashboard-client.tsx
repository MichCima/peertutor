"use client";

import { CheckCircle2, Loader2, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/api-client";

type SlotsResponse = { slots: unknown[]; skipped: number };

export function CreateSlotForm({
  defaultDate,
  minDate,
  hourlyRateCents,
  feePercent,
}: {
  defaultDate: string;
  minDate: string;
  hourlyRateCents: number;
  feePercent: number;
}) {
  const router = useRouter();
  const [start, setStart] = useState("16:00");
  const [end, setEnd] = useState("17:00");
  const [customPrice, setCustomPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const toMinutes = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  };
  const minutes = toMinutes(end) - toMinutes(start);
  const autoPrice = minutes > 0 ? Math.round((hourlyRateCents * minutes) / 60) / 100 : 0;
  const price = customPrice ? Number(customPrice.replace(",", ".")) : autoPrice;
  const euro = (n: number) => n.toLocaleString("it-IT", { style: "currency", currency: "EUR" });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setError(null);
    setDone(null);
    if (minutes < 15) {
      setError("L'orario di fine deve essere dopo l'inizio (minimo 15 minuti).");
      return;
    }
    const form = new FormData(event.currentTarget);
    setBusy(true);
    const res = await api<SlotsResponse>("/api/slots", {
      body: {
        date: form.get("date"),
        startTime: start,
        endTime: end,
        priceCents: Math.round(price * 100),
        repeatWeeks: Number(form.get("repeatWeeks")),
      },
    });
    setBusy(false);
    if (!res.ok) return setError(res.message);
    const n = res.data.slots.length;
    setDone(
      `${n === 1 ? "Slot pubblicato" : `${n} slot pubblicati`}: gli studenti possono già prenotare.` +
        (res.data.skipped > 0
          ? ` ${res.data.skipped} saltat${res.data.skipped === 1 ? "o" : "i"} perché si sovrapponeva${res.data.skipped === 1 ? "" : "no"} a slot esistenti.`
          : ""),
    );
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="label" htmlFor="slot-date">Giorno</label>
          <input id="slot-date" name="date" type="date" className="input" required min={minDate} defaultValue={defaultDate} />
        </div>
        <div>
          <label className="label" htmlFor="slot-start">Dalle</label>
          <input id="slot-start" type="time" step={300} className="input" required value={start} onChange={(e) => setStart(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="slot-end">Alle</label>
          <input id="slot-end" type="time" step={300} className="input" required value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
        <div className="col-span-2 sm:col-span-1">
          <label className="label" htmlFor="slot-repeat">Ripeti</label>
          <select id="slot-repeat" name="repeatWeeks" className="input" defaultValue="1">
            <option value="1">Solo questo giorno</option>
            <option value="2">Ogni settimana, per 2 settimane</option>
            <option value="4">Ogni settimana, per 4 settimane</option>
            <option value="8">Ogni settimana, per 8 settimane</option>
          </select>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <label className="label" htmlFor="slot-price">Prezzo (€)</label>
          <input id="slot-price" type="number" inputMode="decimal" min={1} max={500} step={0.5} className="input"
            placeholder={autoPrice ? String(autoPrice) : "—"} value={customPrice}
            onChange={(e) => setCustomPrice(e.target.value)} aria-describedby="slot-price-hint" />
        </div>
      </div>
      <p id="slot-price-hint" className="text-sm text-muted">
        {minutes > 0 && price > 0 ? (
          <>
            Lo studente paga <strong className="text-ink">{euro(price)}</strong>, tu incassi{" "}
            <strong className="text-ink">{euro(price * (1 - feePercent / 100))}</strong>.
            {!customPrice && " Prezzo calcolato dalla tua tariffa oraria."}
          </>
        ) : (
          "Scegli un orario di fine successivo all'inizio."
        )}
      </p>
      {error && <p role="alert" className="alert alert-danger">{error}</p>}
      {done && (
        <p role="status" className="alert alert-success">
          <CheckCircle2 size={19} className="mt-0.5 shrink-0" aria-hidden="true" /> {done}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
        Pubblica slot
      </button>
    </form>
  );
}

export function DeleteSlotButton({ slotId, label }: { slotId: string; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const res = await api(`/api/slots/${slotId}`, { method: "DELETE" });
    setBusy(false);
    if (!res.ok) setError(res.message);
    router.refresh();
  }

  return (
    <span className="inline-flex flex-col items-end">
      <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={remove} disabled={busy} aria-label={`Elimina lo slot di ${label}`}>
        {busy ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Trash2 size={15} aria-hidden="true" />}
        Elimina
      </button>
      {error && <span role="alert" className="mt-1 max-w-56 text-right text-xs text-danger">{error}</span>}
    </span>
  );
}
