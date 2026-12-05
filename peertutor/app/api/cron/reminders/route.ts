import { connection } from "next/server";
import { releaseExpiredHolds } from "@/lib/bookings";
import { authorizeCron } from "@/lib/cron";
import { handle } from "@/lib/http";
import { sendDueReminders } from "@/lib/notifications";
import { expireCheckoutSession } from "@/lib/payments";

/** Promemoria 24h/1h (idempotenti) + rilascio degli hold scaduti. */
export const GET = handle("cron.reminders", async (request: Request) => {
  await connection();
  const denied = authorizeCron(request);
  if (denied) return denied;

  const released = await releaseExpiredHolds();
  await Promise.all(released.map((r) => expireCheckoutSession(r.stripeCheckoutSessionId)));
  const reminders = await sendDueReminders();

  return Response.json({ ok: true, releasedHolds: released.length, ...reminders });
});
