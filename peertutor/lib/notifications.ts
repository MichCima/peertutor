/** Segnaposto: implementazione completa (Telegram, email, calendario) nei commit successivi. */
export async function notifyBookingConfirmed(bookingId: string): Promise<void> {
  console.log(`[notify] prenotazione confermata ${bookingId}`);
}
export async function notifyLatePaymentRefunded(bookingId: string): Promise<void> {
  console.log(`[notify] pagamento tardivo rimborsato ${bookingId}`);
}
export async function notifyBookingCancelled(
  bookingId: string,
  by: "student" | "tutor",
): Promise<void> {
  console.log(`[notify] prenotazione annullata ${bookingId} da ${by}`);
}
