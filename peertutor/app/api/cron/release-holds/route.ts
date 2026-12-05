import { connection } from "next/server";
import { releaseExpiredHolds } from "@/lib/bookings";
import { authorizeCron } from "@/lib/cron";
import { handle } from "@/lib/http";
import { expireCheckoutSession } from "@/lib/payments";

/** Libera gli slot il cui pagamento non è arrivato entro l'hold. */
export const GET = handle("cron.release-holds", async (request: Request) => {
  await connection();
  const denied = authorizeCron(request);
  if (denied) return denied;
  const released = await releaseExpiredHolds();
  await Promise.all(released.map((r) => expireCheckoutSession(r.stripeCheckoutSessionId)));
  return Response.json({ ok: true, releasedHolds: released.length });
});
