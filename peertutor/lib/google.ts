import { eq } from "drizzle-orm";
import { decrypt, encrypt } from "@/lib/crypto";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { env, integrations } from "@/lib/env";
import { APP_TZ } from "@/lib/time";
import type { CalendarEvent } from "@/lib/calendar";

const SCOPE = "https://www.googleapis.com/auth/calendar.events";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const EVENTS_URL = "https://www.googleapis.com/calendar/v3/calendars/primary/events";

export const googleRedirectUri = () => `${env.appUrl}/api/google/callback`;

export function googleAuthUrl(state: string): string | null {
  if (!integrations.google) return null;
  const params = new URLSearchParams({
    client_id: env.googleClientId!,
    redirect_uri: googleRedirectUri(),
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    // `consent` garantisce che Google restituisca sempre un refresh token.
    prompt: "consent",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

async function tokenRequest(body: Record<string, string>): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: env.googleClientId ?? "",
        client_secret: env.googleClientSecret ?? "",
        ...body,
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) {
      console.warn(`[google] token endpoint HTTP ${res.status}`);
      return null;
    }
    return (await res.json()) as Record<string, unknown>;
  } catch (err) {
    console.warn("[google] token endpoint non raggiungibile:", err instanceof Error ? err.message : err);
    return null;
  }
}

/** Scambia il `code` OAuth e salva il refresh token (cifrato) sull'utente. */
export async function connectGoogle(userId: string, code: string): Promise<boolean> {
  const tokens = await tokenRequest({
    code,
    grant_type: "authorization_code",
    redirect_uri: googleRedirectUri(),
  });
  const refresh = tokens?.refresh_token;
  if (typeof refresh !== "string") return false;
  await db
    .update(users)
    .set({ googleRefreshToken: encrypt(refresh) })
    .where(eq(users.id, userId));
  return true;
}

export async function disconnectGoogle(userId: string): Promise<void> {
  await db.update(users).set({ googleRefreshToken: null }).where(eq(users.id, userId));
}

async function accessTokenFor(encryptedRefreshToken: string | null): Promise<string | null> {
  if (!integrations.google || !encryptedRefreshToken) return null;
  const refresh = decrypt(encryptedRefreshToken);
  if (!refresh) return null;
  const tokens = await tokenRequest({ refresh_token: refresh, grant_type: "refresh_token" });
  return typeof tokens?.access_token === "string" ? tokens.access_token : null;
}

/**
 * Crea l'evento sul calendario "primary" dell'utente. Restituisce l'id evento
 * oppure null (token mancante/revocato, API giù): chi chiama degrada senza errori.
 */
export async function createGoogleEvent(
  encryptedRefreshToken: string | null,
  event: CalendarEvent,
  attendeeEmails: string[],
): Promise<string | null> {
  const accessToken = await accessTokenFor(encryptedRefreshToken);
  if (!accessToken) return null;
  try {
    const res = await fetch(`${EVENTS_URL}?sendUpdates=all`, {
      method: "POST",
      headers: { authorization: `Bearer ${accessToken}`, "content-type": "application/json" },
      body: JSON.stringify({
        summary: event.title,
        description: event.description,
        start: { dateTime: event.startsAt.toISOString(), timeZone: APP_TZ },
        end: { dateTime: event.endsAt.toISOString(), timeZone: APP_TZ },
        attendees: attendeeEmails.map((email) => ({ email })),
        source: event.url ? { title: "Ripasso", url: event.url } : undefined,
        reminders: {
          useDefault: false,
          overrides: [
            { method: "popup", minutes: 60 },
            { method: "popup", minutes: 24 * 60 },
          ],
        },
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) {
      console.warn(`[google] creazione evento HTTP ${res.status}`);
      return null;
    }
    const data = (await res.json()) as { id?: string };
    return data.id ?? null;
  } catch (err) {
    console.warn("[google] creazione evento fallita:", err instanceof Error ? err.message : err);
    return null;
  }
}

export async function deleteGoogleEvent(
  encryptedRefreshToken: string | null,
  eventId: string,
): Promise<boolean> {
  const accessToken = await accessTokenFor(encryptedRefreshToken);
  if (!accessToken) return false;
  try {
    const res = await fetch(`${EVENTS_URL}/${encodeURIComponent(eventId)}?sendUpdates=all`, {
      method: "DELETE",
      headers: { authorization: `Bearer ${accessToken}` },
      signal: AbortSignal.timeout(8_000),
    });
    // 404/410 = già rimosso: per noi è un successo.
    return res.ok || res.status === 404 || res.status === 410;
  } catch (err) {
    console.warn("[google] rimozione evento fallita:", err instanceof Error ? err.message : err);
    return false;
  }
}
