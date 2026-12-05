"use client";

import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";

export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="container-page flex max-w-lg flex-col items-center py-20 text-center">
      <TriangleAlert size={44} className="text-danger" aria-hidden="true" />
      <h1 className="mt-4 text-3xl font-extrabold">Qualcosa è andato storto</h1>
      <p className="mt-2 text-muted">
        Non è colpa tua. Riprova: se avevi una prenotazione in corso la ritrovi in «Le mie prenotazioni»,
        e nessun pagamento viene mai addebitato due volte.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <button type="button" className="btn btn-primary" onClick={() => retry()}>Riprova</button>
        <Link href="/bookings" className="btn btn-secondary">Le mie prenotazioni</Link>
      </div>
    </div>
  );
}
