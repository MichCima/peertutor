import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getBookingDetails, releaseExpiredHolds } from "@/lib/bookings";
import { uuidSchema } from "@/lib/http";

/** Carica una prenotazione per una pagina: login obbligatorio, visibile solo ai due interessati. */
export async function loadBookingForPage(id: string, returnTo: string) {
  const user = await requireUser(returnTo);
  if (!uuidSchema.safeParse(id).success) notFound();
  // Lazy: se l'hold è scaduto mentre l'utente era via, lo stato è già aggiornato.
  await releaseExpiredHolds().catch(() => undefined);
  const details = await getBookingDetails(id);
  if (!details || (details.booking.studentId !== user.id && details.slot.tutorId !== user.id)) {
    notFound();
  }
  // L'ora corrente è un dato della richiesta: la leggiamo qui, non durante il render.
  return { user, details, now: Date.now() };
}
