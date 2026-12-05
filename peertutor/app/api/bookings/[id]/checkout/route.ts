import { getCurrentUser } from "@/lib/auth";
import { getBookingDetails } from "@/lib/bookings";
import { apiError, errors, handle, uuidSchema } from "@/lib/http";
import { startCheckout } from "@/lib/payments";
import { rateLimit } from "@/lib/rate-limit";

type Ctx = { params: Promise<{ id: string }> };

/** Riprende (o ritenta) il pagamento di una prenotazione ancora trattenuta. */
export const POST = handle("bookings.checkout", async (_request: Request, { params }: Ctx) => {
  const user = await getCurrentUser();
  if (!user) return errors.unauthorized();
  const limit = rateLimit(`checkout:${user.id}`, 30, 60_000);
  if (!limit.ok) return errors.rateLimited(limit.retryAfterS);

  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) return errors.notFound("Prenotazione non trovata.");
  const details = await getBookingDetails(id.data);
  if (!details || details.booking.studentId !== user.id) {
    return errors.notFound("Prenotazione non trovata.");
  }

  const { booking, slot } = details;
  if (booking.status === "confirmed") {
    return apiError(409, "ALREADY_PAID", "Questa prenotazione è già stata pagata.");
  }
  const holdValid =
    booking.status === "pending_payment" &&
    slot.status === "held" &&
    slot.heldUntil !== null &&
    slot.heldUntil.getTime() > Date.now();
  if (!holdValid) {
    return apiError(
      409,
      "HOLD_EXPIRED",
      "Il tempo per pagare è scaduto e lo slot è tornato disponibile. Puoi prenotarlo di nuovo.",
      { slotId: slot.id, tutorId: slot.tutorId },
    );
  }

  const checkout = await startCheckout(details);
  if (!checkout.url) {
    return apiError(
      502,
      "PAYMENT_UNAVAILABLE",
      "Il sistema di pagamento non risponde. Il tuo slot resta riservato: riprova tra qualche secondo.",
    );
  }
  return Response.json({ checkoutUrl: checkout.url, mockPayment: checkout.mock });
});
