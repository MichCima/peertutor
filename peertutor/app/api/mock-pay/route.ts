import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { getBookingDetails, recordPaymentError } from "@/lib/bookings";
import { integrations } from "@/lib/env";
import { apiError, errors, handle, parseJson, uuidSchema } from "@/lib/http";
import { declineMessage } from "@/lib/payment-errors";
import { afterPaymentSettled, settlePayment } from "@/lib/payments";

const schema = z.object({
  bookingId: uuidSchema,
  outcome: z.enum(["success", "declined"]),
});

/**
 * Pagamento SIMULATO. Esiste solo quando STRIPE_SECRET_KEY manca e DEMO_MODE=true,
 * per poter provare l'intero flusso senza chiavi. Passa dallo stesso
 * `settlePayment` usato dal webhook Stripe reale.
 */
export const POST = handle("mock-pay", async (request: Request) => {
  if (!integrations.mockPayments) return errors.notFound();
  const user = await getCurrentUser();
  if (!user) return errors.unauthorized();
  const parsed = await parseJson(request, schema);
  if (!parsed.ok) return parsed.response;

  const details = await getBookingDetails(parsed.data.bookingId);
  if (!details || details.booking.studentId !== user.id) {
    return errors.notFound("Prenotazione non trovata.");
  }

  if (parsed.data.outcome === "declined") {
    const message = declineMessage("card_declined");
    await recordPaymentError(details.booking.id, message);
    return apiError(402, "CARD_DECLINED", message);
  }

  const outcome = await settlePayment({
    bookingId: details.booking.id,
    paymentIntentId: `mock_pi_${details.booking.id}`,
  });
  await afterPaymentSettled(details.booking.id, outcome);
  return Response.json({ outcome });
});
