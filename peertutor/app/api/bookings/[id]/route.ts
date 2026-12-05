import { getCurrentUser } from "@/lib/auth";
import { getBookingDetails } from "@/lib/bookings";
import { errors, handle, uuidSchema } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

/** Stato di una prenotazione: visibile solo allo studente e al tutor coinvolti. */
export const GET = handle("bookings.get", async (_request: Request, { params }: Ctx) => {
  const user = await getCurrentUser();
  if (!user) return errors.unauthorized();
  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) return errors.notFound("Prenotazione non trovata.");

  const details = await getBookingDetails(id.data);
  // 404 anche se esiste ma non è tua: non riveliamo l'esistenza di prenotazioni altrui.
  if (!details || (details.booking.studentId !== user.id && details.slot.tutorId !== user.id)) {
    return errors.notFound("Prenotazione non trovata.");
  }
  const { booking, slot } = details;
  return Response.json({
    booking: {
      id: booking.id,
      status: booking.status,
      amountCents: booking.amountCents,
      slotId: slot.id,
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
      heldUntil: slot.heldUntil,
      lastPaymentError: booking.lastPaymentError,
    },
  });
});
