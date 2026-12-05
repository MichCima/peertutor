import { getCurrentUser } from "@/lib/auth";
import { FREE_CANCELLATION_HOURS, cancelBooking } from "@/lib/bookings";
import { apiError, errors, handle, uuidSchema } from "@/lib/http";
import { notifyBookingCancelled } from "@/lib/notifications";
import { expireCheckoutSession, refundBooking } from "@/lib/payments";

type Ctx = { params: Promise<{ id: string }> };

export const POST = handle("bookings.cancel", async (_request: Request, { params }: Ctx) => {
  const user = await getCurrentUser();
  if (!user) return errors.unauthorized();
  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) return errors.notFound("Prenotazione non trovata.");

  const result = await cancelBooking({ bookingId: id.data, actorId: user.id });
  if (!result.ok) {
    switch (result.reason) {
      case "NOT_FOUND":
      case "FORBIDDEN":
        return errors.notFound("Prenotazione non trovata.");
      case "NOT_CANCELLABLE":
        return apiError(409, "NOT_CANCELLABLE", "Questa prenotazione è già stata chiusa.");
      case "TOO_LATE":
        return apiError(
          409,
          "CANCELLATION_WINDOW_CLOSED",
          `L'annullamento gratuito è possibile fino a ${FREE_CANCELLATION_HOURS} ore prima della sessione.`,
        );
    }
  }

  let refunded = false;
  if (result.refundNeeded) {
    refunded = await refundBooking(result.booking.id, "cancelled");
  } else {
    await expireCheckoutSession(result.booking.stripeCheckoutSessionId);
  }
  try {
    if (result.refundNeeded) await notifyBookingCancelled(result.booking.id, result.by);
  } catch (err) {
    console.error("[bookings.cancel] notifica fallita:", err);
  }

  return Response.json({
    ok: true,
    status: refunded ? "refunded" : "cancelled",
    refunded,
  });
});
