<<<<<<< HEAD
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

export default function Home() {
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
=======
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  Coins,
  CreditCard,
  GraduationCap,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { TutorCard, TutorCardSkeleton } from "@/components/tutor-card";
import { listTutors } from "@/lib/queries";

async function FeaturedTutors() {
  await connection();
  const tutors = (await listTutors()).slice(0, 4);
  if (tutors.length === 0) {
    return (
      <p className="card p-6 text-center text-muted">
        I primi tutor stanno pubblicando i loro orari.{" "}
        <Link href="/profile?tutor=1" className="font-semibold text-primary underline">Vuoi essere tra i primi?</Link>
      </p>
    );
  }
  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {tutors.map((t) => (
        <li key={t.userId} className="contents"><TutorCard tutor={t} /></li>
      ))}
    </ul>
  );
}

const steps = [
  {
    icon: Search,
    title: "Scegli chi ha già passato il tuo esame",
    text: "Filtra per materia e guarda subito gli orari liberi. Niente registrazione per curiosare.",
  },
  {
    icon: CreditCard,
    title: "Prenota e paga in un minuto",
    text: "Tocchi l'orario, paghi con carta su Stripe. Lo slot è tuo: nessuno può prenotarlo insieme a te.",
  },
  {
    icon: BellRing,
    title: "Conferma e promemoria automatici",
    text: "Ricevi subito la conferma, l'evento in calendario e un promemoria 24 ore e 1 ora prima.",
  },
];

const reasons = [
  {
    icon: GraduationCap,
    title: "Sa cosa chiede davvero il prof",
    text: "Il tuo tutor ha dato quell'esame uno o due anni fa: conosce le tracce, gli errori tipici e cosa conta all'orale.",
  },
  {
    icon: Coins,
    title: "Prezzi da studente",
    text: "Il prezzo lo decide il tutor e lo vedi subito, tutto incluso. Niente pacchetti, niente abbonamenti.",
  },
  {
    icon: CalendarClock,
    title: "Orari veri, prenotabili subito",
    text: "Niente scambi di messaggi per trovare un buco: vedi gli slot liberi e ne blocchi uno in due tocchi.",
  },
  {
    icon: ShieldCheck,
    title: "Pagamento protetto",
    text: "Paghi su Stripe solo quando prenoti. Annulli gratis fino a 24 ore prima e vieni rimborsato per intero.",
  },
];

const faqs = [
  {
    q: "Chi sono i tutor?",
    a: "Studenti universitari — magistrali, dottorandi o colleghi più avanti di te — che hanno già superato l'esame che insegnano. Nel profilo trovi corso di studi, università e materie.",
  },
  {
    q: "Quanto costa?",
    a: "Il prezzo di ogni sessione lo vedi prima di prenotare ed è tutto incluso. Ripasso trattiene una commissione del 12% dal compenso del tutor: per te non ci sono costi aggiuntivi.",
  },
  {
    q: "Cosa succede se devo annullare?",
    a: "Puoi annullare gratis fino a 24 ore prima dalla pagina della prenotazione: il rimborso completo parte in automatico. Se è il tutor ad annullare, vieni sempre rimborsato.",
  },
  {
    q: "E se due persone prenotano lo stesso orario?",
    a: "Non può succedere. Quando tocchi «Prenota e paga» lo slot viene riservato solo a te mentre completi il pagamento. Se non paghi, torna disponibile per gli altri.",
  },
  {
    q: "Come ricevo conferme e promemoria?",
    a: "Subito dopo il pagamento vedi la conferma e puoi aggiungere la sessione al calendario. Se colleghi Telegram ricevi lì conferma e promemoria 24 ore e 1 ora prima.",
  },
  {
    q: "Posso fare sia lo studente sia il tutor?",
    a: "Sì, con lo stesso account. Compili il profilo tutor, pubblichi i tuoi orari e nella dashboard segui prenotazioni e guadagni.",
  },
];

export default function LandingPage() {
  return (
    <>
      {/* Hero */}
      <section className="border-b border-line">
        <div className="container-page grid gap-10 py-14 sm:py-20 lg:grid-cols-[1.15fr_1fr] lg:items-center">
          <div>
            <p className="badge badge-neutral mb-5">
              <Sparkles size={14} aria-hidden="true" /> Tutoring tra studenti universitari
            </p>
            <h1 className="text-4xl leading-[1.05] font-extrabold sm:text-6xl">
              Prepara l&apos;esame con chi l&apos;ha <span className="marker">appena passato</span>.
            </h1>
            <p className="mt-5 max-w-lg text-lg text-muted">
              Su Ripasso trovi studenti che hanno già dato il tuo esame. Scegli un orario, paghi in
              un minuto, e conferma e promemoria arrivano da soli.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/tutors" className="btn btn-primary btn-lg">
                Trova un tutor <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link href="/profile?tutor=1" className="btn btn-secondary btn-lg">
                Diventa tutor
              </Link>
            </div>
            <p className="mt-4 flex items-center gap-1.5 text-sm text-muted">
              <ShieldCheck size={16} className="text-success" aria-hidden="true" />
              Pagamento sicuro con Stripe · Annullamento gratuito fino a 24 ore prima
            </p>
          </div>

          {/* Anteprima del prodotto: una prenotazione, così com'è nell'app. */}
          <div aria-hidden="true" className="relative mx-auto w-full max-w-sm lg:ml-auto">
            <div className="absolute -inset-3 -rotate-2 rounded-[1.75rem] bg-marker" />
            <div className="card relative p-5">
              <p className="text-sm font-semibold text-muted">Giovedì, Analisi 1</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="rounded-xl border border-line-strong px-3 py-2 text-sm font-semibold">10:00–11:00</span>
                <span className="rounded-xl border border-primary bg-primary px-3 py-2 text-sm font-semibold text-white">16:00–17:00</span>
                <span className="rounded-xl border border-line-strong px-3 py-2 text-sm font-semibold">17:30–18:30</span>
              </div>
              <div className="mt-4 flex items-baseline justify-between border-t border-line pt-3">
                <span className="text-sm text-muted">Totale, tutto incluso</span>
                <span className="font-display text-2xl font-bold">18 €</span>
              </div>
              <div className="btn btn-primary mt-3 w-full">Prenota e paga</div>
              <div className="mt-4 rounded-xl bg-success-soft p-3 text-sm text-success">
                <strong>✓ Prenotazione confermata</strong>
                <br />
                Ti ricordiamo la sessione 24 ore e 1 ora prima.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Come funziona */}
      <section id="come-funziona" className="container-page scroll-mt-20 py-14 sm:py-20">
        <h2 className="text-3xl font-extrabold sm:text-4xl">Come funziona</h2>
        <p className="mt-2 max-w-xl text-muted">Dalla ricerca alla conferma in tre passi. Senza scambiarsi dieci messaggi.</p>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {steps.map((step, i) => (
            <li key={step.title} className="card p-6">
              <div className="flex items-center gap-3">
                <span className="inline-flex size-9 items-center justify-center rounded-full bg-marker font-display font-bold">{i + 1}</span>
                <step.icon size={22} className="text-primary" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-lg leading-snug font-bold">{step.title}</h3>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Tutor in evidenza: dati reali dal database */}
      <section className="border-y border-line bg-surface">
        <div className="container-page py-14 sm:py-20">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-3xl font-extrabold sm:text-4xl">Tutor con orari liberi questa settimana</h2>
              <p className="mt-2 text-muted">Disponibilità aggiornate in tempo reale.</p>
            </div>
            <Link href="/tutors" className="btn btn-ghost">
              Vedi tutti <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-8">
            <Suspense
              fallback={
                <div className="grid gap-4 md:grid-cols-2">
                  {[0, 1, 2, 3].map((i) => <TutorCardSkeleton key={i} />)}
                </div>
              }
            >
              <FeaturedTutors />
            </Suspense>
          </div>
        </div>
      </section>

      {/* Perché peer-to-peer */}
      <section className="container-page py-14 sm:py-20">
        <h2 className="max-w-2xl text-3xl font-extrabold sm:text-4xl">
          Perché da uno studente e non da un prof privato
        </h2>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {reasons.map((r) => (
            <li key={r.title} className="card flex gap-4 p-6">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary">
                <r.icon size={22} aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-lg font-bold">{r.title}</h3>
                <p className="mt-1 text-[15px] leading-relaxed text-muted">{r.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Per i tutor */}
      <section className="container-page">
        <div className="rounded-3xl bg-primary px-6 py-10 text-white sm:px-12 sm:py-14">
          <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:items-center">
            <div>
              <p className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-marker">
                <Users size={16} aria-hidden="true" /> Per chi ha già dato l&apos;esame
              </p>
              <h2 className="text-3xl font-extrabold sm:text-4xl">
                Hai preso un bel voto? Trasformalo in un lavoretto serio.
              </h2>
              <p className="mt-3 max-w-lg text-white/85">
                Pubblichi i tuoi orari una volta, anche ricorrenti. Gli studenti prenotano e pagano
                in anticipo: tu ricevi la notifica e ti presenti. Niente «poi ti faccio un bonifico».
              </p>
              <Link href="/profile?tutor=1" className="btn btn-marker btn-lg mt-6">
                Diventa tutor <ArrowRight size={18} aria-hidden="true" />
              </Link>
            </div>
            <ul className="space-y-3 text-[15px]">
              {[
                "Decidi tu tariffa e disponibilità",
                "Pagamento anticipato: zero buche, zero crediti da rincorrere",
                "Dashboard con prenotazioni e guadagni netti",
                "Tieni l'88%: commissione unica del 12%, solo sulle sessioni svolte",
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5 rounded-xl bg-white/10 px-4 py-3">
                  <span className="mt-0.5 font-bold text-marker">✓</span> {line}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Garanzie (niente testimonianze inventate: siamo al lancio) */}
      <section className="container-page py-14 sm:py-20">
        <h2 className="text-3xl font-extrabold sm:text-4xl">Le nostre tre promesse</h2>
        <p className="mt-2 max-w-xl text-muted">
          Siamo appena partiti e non abbiamo ancora recensioni da mostrarti. Abbiamo però tre regole che valgono dal primo giorno.
        </p>
        <ul className="mt-8 grid gap-4 md:grid-cols-3">
          {[
            ["Mai due persone sullo stesso slot", "L'orario che prenoti è riservato a te dal primo tocco. È una garanzia tecnica, non una promessa."],
            ["Rimborso completo, senza domande", "Annulli fino a 24 ore prima o annulla il tutor: i soldi tornano sulla tua carta in automatico."],
            ["Prezzo chiaro prima di pagare", "Quello che vedi sull'orario è quello che paghi. Nessun costo aggiunto al checkout."],
          ].map(([title, text]) => (
            <li key={title} className="border-l-4 border-marker pl-5">
              <h3 className="text-lg font-bold">{title}</h3>
              <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* FAQ */}
      <section id="faq" className="container-page max-w-3xl scroll-mt-20 pb-6">
        <h2 className="text-3xl font-extrabold sm:text-4xl">Domande frequenti</h2>
        <div className="mt-6 space-y-2.5">
          {faqs.map((f) => (
            <details key={f.q} className="card group px-5 py-4">
              <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                {f.q}
                <span className="text-xl leading-none text-primary transition-transform group-open:rotate-45" aria-hidden="true">+</span>
              </summary>
              <p className="mt-2.5 leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
        <div className="mt-10 flex flex-col items-center gap-3 text-center">
          <p className="text-xl font-bold">Il prossimo appello non aspetta.</p>
          <Link href="/tutors" className="btn btn-primary btn-lg">
            Trova un tutor <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
      </section>
    </>
>>>>>>> 69cc7100f33e3ec775fa834611573dfa528273c3
  );
}