import { safeEqual } from "@/lib/crypto";
import { env } from "@/lib/env";
import { apiError } from "@/lib/http";

/** Vercel Cron invia `Authorization: Bearer $CRON_SECRET`. Senza segreto l'endpoint resta chiuso. */
export function authorizeCron(request: Request): Response | null {
  const secret = env.cronSecret;
  const header = request.headers.get("authorization") ?? "";
  if (!secret || !safeEqual(header, `Bearer ${secret}`)) {
    return apiError(401, "UNAUTHORIZED", "Cron secret mancante o non valido.");
  }
  return null;
}
