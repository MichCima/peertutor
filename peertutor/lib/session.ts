import { safeEqual, sign } from "@/lib/crypto";

/**
 * Sessione stateless in un cookie firmato (HMAC-SHA256 con AUTH_SECRET).
 * Formato: base64url(JSON {uid, exp}) + "." + firma.
 */
export const SESSION_COOKIE = "ripasso_session";
export const SESSION_MAX_AGE_S = 60 * 60 * 24 * 30;

export function createSessionToken(userId: string, now = Date.now()): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: now + SESSION_MAX_AGE_S * 1000 }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(
  token: string | undefined,
  now = Date.now(),
): string | null {
  if (!token) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  if (!safeEqual(token.slice(dot + 1), sign(payload))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      uid?: unknown;
      exp?: unknown;
    };
    if (typeof data.uid !== "string" || typeof data.exp !== "number") return null;
    return data.exp > now ? data.uid : null;
  } catch {
    return null;
  }
}
