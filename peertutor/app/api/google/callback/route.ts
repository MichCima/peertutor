import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { safeEqual } from "@/lib/crypto";
import { env } from "@/lib/env";
import { connectGoogle } from "@/lib/google";

const STATE_COOKIE = "ripasso_google_state";

/** Ritorno da Google: verifica `state` (anti-CSRF), salva il refresh token cifrato. */
export async function GET(request: NextRequest) {
  const back = (result: string) => NextResponse.redirect(`${env.appUrl}/profile?google=${result}`);
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.redirect(`${env.appUrl}/login?next=/profile`);

    const store = await cookies();
    const expected = store.get(STATE_COOKIE)?.value ?? "";
    store.delete({ name: STATE_COOKIE, path: "/api/google" });

    const params = request.nextUrl.searchParams;
    const code = params.get("code");
    const state = params.get("state") ?? "";
    if (params.get("error")) return back("annullato");
    if (!code || !expected || !safeEqual(state, expected)) return back("errore");

    return back((await connectGoogle(user.id, code)) ? "ok" : "errore");
  } catch (err) {
    unstable_rethrow(err);
    console.error("[google] callback:", err instanceof Error ? err.message : err);
    return back("errore");
  }
}
