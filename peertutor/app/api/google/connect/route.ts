import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { randomToken } from "@/lib/crypto";
import { env } from "@/lib/env";
import { googleAuthUrl } from "@/lib/google";


/** Avvia l'OAuth Google (scope calendar.events). */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.redirect(`${env.appUrl}/login?next=/profile`);

  const state = randomToken(24);
  const url = googleAuthUrl(state);
  if (!url) return NextResponse.redirect(`${env.appUrl}/profile?google=non-configurato`);

  const store = await cookies();
  store.set("ripasso_google_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/google",
    maxAge: 600,
  });
  return NextResponse.redirect(url);
}
