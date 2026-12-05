import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { db } from "@/lib/db";
import { tutorProfiles, users } from "@/lib/db/schema";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_S,
  createSessionToken,
  verifySessionToken,
} from "@/lib/session";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  isTutor: boolean;
  telegramLinked: boolean;
  googleLinked: boolean;
};

async function loadUser(userId: string): Promise<SessionUser | null> {
  const [row] = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      telegramChatId: users.telegramChatId,
      googleRefreshToken: users.googleRefreshToken,
      tutorProfileId: tutorProfiles.id,
    })
    .from(users)
    .leftJoin(tutorProfiles, eq(tutorProfiles.userId, users.id))
    .where(eq(users.id, userId))
    .limit(1);
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    isTutor: Boolean(row.tutorProfileId),
    telegramLinked: Boolean(row.telegramChatId),
    googleLinked: Boolean(row.googleRefreshToken),
  };
}

/** Utente corrente (o null). Deduplicato per richiesta con React cache(). */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  // La verifica della scadenza legge l'ora corrente: con Cache Components va
  // esplicitamente rimandata al momento della richiesta (anche nei prefetch).
  await connection();
  const userId = verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!userId) return null;
  return loadUser(userId);
});

/** Per le pagine protette: rimanda al login e poi riporta esattamente qui. */
export async function requireUser(returnTo: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(returnTo)}`);
  return user;
}

export async function startSession(userId: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, createSessionToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_S,
  });
}

export async function endSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/** Accetta solo percorsi interni, per evitare open redirect dopo il login. */
export function safeNextPath(next: string | undefined | null, fallback = "/tutors"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) {
    return fallback;
  }
  return next;
}
