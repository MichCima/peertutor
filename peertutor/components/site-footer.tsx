import Link from "next/link";
import { Logo } from "./logo";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line bg-surface">
      <div className="container-page grid gap-8 py-10 sm:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-xs text-sm text-muted">
            Prepara l&apos;esame con chi l&apos;ha appena passato. Tutoring tra studenti
            universitari, prenotabile in un minuto.
          </p>
        </div>
        <nav aria-label="Per gli studenti" className="text-sm">
          <p className="mb-2 font-semibold">Per gli studenti</p>
          <ul className="space-y-1.5 text-muted">
            <li><Link className="hover:text-ink" href="/tutors">Trova un tutor</Link></li>
            <li><Link className="hover:text-ink" href="/bookings">Le mie prenotazioni</Link></li>
            <li><Link className="hover:text-ink" href="/#faq">Domande frequenti</Link></li>
          </ul>
        </nav>
        <nav aria-label="Per i tutor" className="text-sm">
          <p className="mb-2 font-semibold">Per i tutor</p>
          <ul className="space-y-1.5 text-muted">
            <li><Link className="hover:text-ink" href="/profile?tutor=1">Diventa tutor</Link></li>
            <li><Link className="hover:text-ink" href="/dashboard">Dashboard</Link></li>
            <li><Link className="hover:text-ink" href="/#come-funziona">Come funziona</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-line">
        <p className="container-page py-4 text-xs text-muted">
          © 2026 Ripasso · Progetto studentesco realizzato per JESAP Hackathon 2026 · Pagamenti
          gestiti da Stripe in modalità test: nessun addebito reale.
        </p>
      </div>
    </footer>
  );
}
