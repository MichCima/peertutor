"use client";

import { useState } from "react";

type Slot = {
  id: string;
  tutorName: string;
  subject: string;
  startsAt: string;
  endsAt: string;
  priceCents: number;
};

const MOCK_SLOTS: Slot[] = [
  { id: "1", tutorName: "Marco Rossi", subject: "Analisi 1", startsAt: "2026-12-08T15:00:00", endsAt: "2026-12-08T16:00:00", priceCents: 1500 },
  { id: "2", tutorName: "Giulia Bianchi", subject: "Fisica 1", startsAt: "2026-12-09T10:00:00", endsAt: "2026-12-09T11:00:00", priceCents: 1800 },
  { id: "3", tutorName: "Marco Rossi", subject: "Ricerca Operativa", startsAt: "2026-12-10T17:00:00", endsAt: "2026-12-10T18:30:00", priceCents: 2000 },
];

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("it-IT", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
}

function formatPrice(cents: number) {
  return (cents / 100).toLocaleString("it-IT", { style: "currency", currency: "EUR" });
}

export default function SlotsPage() {
  const [selected, setSelected] = useState<Slot | null>(null);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slotId: selected.id, name, email }),
      });
      if (res.status === 409) {
        setError("Questo slot è appena stato prenotato da qualcun altro. Scegline un altro.");
        return;
      }
      if (!res.ok) {
        setError("Qualcosa è andato storto. Riprova tra qualche secondo.");
        return;
      }
      const data = await res.json();
      window.location.href = data.checkoutUrl;
    } catch {
      setError("Connessione non riuscita. Controlla internet e riprova.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-bold text-gray-900">Trova il tuo tutor</h1>
        <p className="mt-2 text-gray-600">Lezioni con studenti che hanno già superato l&apos;esame. Scegli uno slot e prenota in un minuto.</p>

        <div className="mt-8 grid gap-4">
          {MOCK_SLOTS.map((slot) => (
            <div key={slot.id} className="flex items-center justify-between rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-200">
              <div>
                <p className="text-lg font-semibold text-gray-900">{slot.subject}</p>
                <p className="text-sm text-gray-600">con {slot.tutorName}</p>
                <p className="mt-1 text-sm text-gray-500 first-letter:uppercase">{formatDate(slot.startsAt)}</p>
              </div>
              <div className="text-right">
                <p className="text-lg font-bold text-gray-900">{formatPrice(slot.priceCents)}</p>
                <button
                  onClick={() => { setSelected(slot); setError(""); }}
                  className="mt-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
                >
                  Prenota
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {selected && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40 px-4">
          <form onSubmit={handleBooking} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-xl font-bold text-gray-900">Prenota {selected.subject}</h2>
            <p className="mt-1 text-sm text-gray-600 first-letter:uppercase">{formatDate(selected.startsAt)} · {formatPrice(selected.priceCents)}</p>

            <label className="mt-5 block text-sm font-medium text-gray-700">Nome</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900" />

            <label className="mt-4 block text-sm font-medium text-gray-700">Email</label>
            <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900" />

            {error && <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

            <div className="mt-6 flex gap-3">
              <button type="button" onClick={() => setSelected(null)} className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-gray-700">
                Annulla
              </button>
              <button type="submit" disabled={loading} className="flex-1 rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white disabled:opacity-50">
                {loading ? "Attendi..." : "Vai al pagamento"}
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
}