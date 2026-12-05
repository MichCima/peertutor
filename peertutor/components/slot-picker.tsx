"use client";

import { CalendarX, Loader2, Lock, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/api-client";

export type PickerSlot = {
  id: string;
  dayKey: string;
  dayLabel: string;
  timeLabel: string;
  durationLabel: string;
  priceLabel: string;
  subject: string | null;
};

type BookingResponse = {
  booking: { id: string };
  checkoutUrl: string | null;
};

type Props = {
  tutorId: string;
  tutorFirstName: string;
  slots: PickerSlot[];
  isLoggedIn: boolean;
  isOwnProfile: boolean;
  initialSlotId?: string;
  /** true quando si torna dal login con uno slot già scelto: la prenotazione riparte da sola. */
  autoBook?: boolean;
};

export function SlotPicker({
  tutorId,
  tutorFirstName,
  slots: initialSlots,
  isLoggedIn,
  isOwnProfile,
  initialSlotId,
  autoBook = false,
}: Props) {
  const router = useRouter();
  const [slots, setSlots] = useState(initialSlots);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSlots.some((s) => s.id === initialSlotId) ? (initialSlotId ?? null) : null,
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    initialSlotId && !initialSlots.some((s) => s.id === initialSlotId)
      ? "L'orario che avevi scelto non è più disponibile. Eccone altri liberi."
      : null,
  );
  const autoBooked = useRef(false);

  const selected = slots.find((s) => s.id === selectedId) ?? null;
  const days = useMemo(() => {
    const map = new Map<string, { label: string; slots: PickerSlot[] }>();
    for (const slot of slots) {
      const day = map.get(slot.dayKey) ?? { label: slot.dayLabel, slots: [] };
      day.slots.push(slot);
      map.set(slot.dayKey, day);
    }
    return [...map.entries()];
  }, [slots]);

  async function book(slotId: string) {
    if (busy) return;
    setError(null);

    const resumePath = `/tutors/${tutorId}?slot=${slotId}&prenota=1`;
    if (!isLoggedIn) {
      setBusy(true);
      router.push(`/login?next=${encodeURIComponent(resumePath)}`);
      return;
    }

    setBusy(true);
    const res = await api<BookingResponse>("/api/bookings", { body: { slotId } });

    if (res.ok) {
      // Pagamento: Stripe Checkout. Se Stripe non ha risposto, la pagina della
      // prenotazione permette di riprovare senza perdere lo slot.
      window.location.assign(res.data.checkoutUrl ?? `/bookings/${res.data.booking.id}`);
      return;
    }

    if (res.status === 401) {
      router.push(`/login?next=${encodeURIComponent(resumePath)}`);
      return;
    }
    if (typeof res.data.existingBookingId === "string") {
      router.push(`/bookings/${res.data.existingBookingId}`);
      return;
    }

    setBusy(false);
    if (res.status === 409 || res.status === 404) {
      // Lo slot non è più prenotabile: lo togliamo e proponiamo gli altri.
      const remaining = slots.filter((s) => s.id !== slotId);
      setSlots(remaining);
      setSelectedId(null);
      setError(
        remaining.length > 0
          ? `${res.message} Qui sotto trovi gli altri orari liberi di ${tutorFirstName}.`
          : res.message,
      );
      router.refresh();
      return;
    }
    setError(res.message);
  }

  useEffect(() => {
    if (!autoBook || autoBooked.current || !isLoggedIn || isOwnProfile || !selectedId) return;
    autoBooked.current = true;
    // Togliamo `prenota=1` dall'URL: tornando indietro non deve ripartire da solo.
    window.history.replaceState(null, "", `/tutors/${tutorId}?slot=${selectedId}`);
    void book(selectedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deve partire una sola volta al mount
  }, []);

  if (slots.length === 0) {
    return (
      <div className="space-y-4">
        {error && <p role="alert" className="alert alert-warning">{error}</p>}
        <div className="card flex flex-col items-center gap-2 px-6 py-12 text-center">
          <CalendarX size={32} className="text-muted" aria-hidden="true" />
          <p className="text-lg font-bold">Nessun orario libero al momento</p>
          <p className="max-w-xs text-sm text-muted">
            {tutorFirstName} non ha slot aperti nei prossimi giorni. Dai un&apos;occhiata agli altri tutor.
          </p>
          <Link href="/tutors" className="btn btn-primary mt-3">Vedi altri tutor</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
      {/* Su mobile il riepilogo è una barra fissa in basso: lasciamo spazio perché non copra gli orari. */}
      <div className={`space-y-5 ${selected ? "pb-44 lg:pb-0" : ""}`}>
        {error && <p role="alert" className="alert alert-warning">{error}</p>}
        {isOwnProfile && (
          <p className="alert alert-info">
            Questo è il tuo profilo pubblico: gli studenti vedono questi orari. Non puoi prenotare i tuoi slot.
          </p>
        )}
        <fieldset disabled={busy} className="space-y-5">
          <legend className="sr-only">Scegli un orario</legend>
          {days.map(([key, day]) => (
            <div key={key}>
              <p className="mb-2 text-sm font-semibold">{day.label}</p>
              <div className="flex flex-wrap gap-2">
                {day.slots.map((slot) => {
                  const active = slot.id === selectedId;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setSelectedId(active ? null : slot.id);
                        setError(null);
                      }}
                      className={`min-h-12 cursor-pointer rounded-xl border px-3.5 py-2 text-left text-[15px] transition-colors ${
                        active
                          ? "border-primary bg-primary text-white"
                          : "border-line-strong bg-surface hover:border-primary hover:bg-primary-soft"
                      }`}
                    >
                      <span className="block font-semibold tabular-nums">{slot.timeLabel}</span>
                      <span className={`block text-xs ${active ? "text-white/80" : "text-muted"}`}>
                        {slot.durationLabel} · {slot.priceLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </fieldset>
      </div>

      {/* Riepilogo: laterale su desktop, barra fissa in basso su mobile. */}
      <aside
        aria-label="Riepilogo prenotazione"
        className={`card fixed inset-x-3 bottom-3 z-20 p-3.5 shadow-(--shadow-pop) lg:sticky lg:inset-x-auto lg:top-24 lg:bottom-auto lg:block lg:p-5 ${
          selected ? "" : "hidden"
        }`}
      >
        {selected ? (
          <>
            <p className="hidden text-sm font-semibold text-muted lg:block">Hai scelto</p>
            <div className="flex items-start justify-between gap-3 lg:block">
              <div>
                <p className="font-display leading-tight font-bold lg:mt-1 lg:text-lg">{selected.dayLabel}</p>
                <p className="text-sm tabular-nums lg:text-[15px]">
                  {selected.timeLabel} · {selected.durationLabel}
                  <span className="hidden lg:inline">{selected.subject ? ` · ${selected.subject}` : ""}</span>
                </p>
              </div>
              <div className="text-right lg:mt-3 lg:flex lg:items-baseline lg:justify-between lg:border-t lg:border-line lg:pt-3">
                <span className="hidden text-sm text-muted lg:inline">Totale, tutto incluso</span>
                <span className="font-display text-2xl font-bold">{selected.priceLabel}</span>
                <span className="block text-xs text-muted lg:hidden">tutto incluso</span>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-lg mt-2.5 w-full lg:mt-3"
              disabled={busy || isOwnProfile}
              onClick={() => book(selected.id)}
            >
              {busy ? (
                <>
                  <Loader2 size={18} className="animate-spin" aria-hidden="true" /> Un attimo…
                </>
              ) : (
                <>
                  <Lock size={17} aria-hidden="true" /> Prenota e paga
                </>
              )}
            </button>
            <p className="mt-2 flex items-start gap-1.5 text-xs text-muted lg:mt-3">
              <ShieldCheck size={15} className="mt-px shrink-0 text-success" aria-hidden="true" />
              Pagamento sicuro con Stripe. Annulli gratis fino a 24 ore prima.
            </p>
          </>
        ) : (
          <>
            <p className="font-display text-lg font-bold">Scegli un orario</p>
            <p className="mt-1 text-sm text-muted">
              Tocca uno degli orari liberi per vedere il totale e prenotare.
            </p>
            <button type="button" className="btn btn-primary btn-lg mt-3 w-full" disabled>
              <Lock size={17} aria-hidden="true" /> Prenota e paga
            </button>
          </>
        )}
      </aside>
    </div>
  );
}
