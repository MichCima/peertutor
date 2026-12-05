import { Compass } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page flex max-w-lg flex-col items-center py-20 text-center">
      <Compass size={44} className="text-muted" aria-hidden="true" />
      <h1 className="mt-4 text-3xl font-extrabold">Questa pagina non esiste</h1>
      <p className="mt-2 text-muted">
        Il link potrebbe essere vecchio, oppure la pagina non è tua da vedere. Nessun problema: riparti da qui.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link href="/tutors" className="btn btn-primary">Trova un tutor</Link>
        <Link href="/" className="btn btn-secondary">Torna alla home</Link>
      </div>
    </div>
  );
}
