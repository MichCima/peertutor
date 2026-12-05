import Link from "next/link";

export default function SuccessPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-gray-200">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-3xl">✓</div>
        <h1 className="mt-4 text-2xl font-bold text-gray-900">Prenotazione confermata!</h1>
        <p className="mt-2 text-gray-600">
          Il pagamento è andato a buon fine. Ti abbiamo inviato una conferma via email con tutti i dettagli della lezione.
        </p>
        <p className="mt-2 text-sm text-gray-500">Riceverai anche un promemoria prima dell&apos;inizio.</p>
        <Link href="/" className="mt-6 inline-block rounded-lg bg-indigo-600 px-5 py-2.5 font-medium text-white hover:bg-indigo-700">
          Torna agli slot
        </Link>
      </div>
    </main>
  );
}