import { env } from "@/lib/env";

/** Email transazionale via Resend. Opzionale: senza RESEND_API_KEY viene saltata. */
export async function sendEmail(input: {
  to: string;
  subject: string;
  html: string;
}): Promise<"sent" | "skipped" | "failed"> {
  const key = env.resendApiKey;
  if (!key) return "skipped";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ from: env.emailFrom, ...input }),
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok) {
      console.warn(`[email] Resend HTTP ${res.status}`);
      return "failed";
    }
    return "sent";
  } catch (err) {
    console.warn("[email] invio fallito:", err instanceof Error ? err.message : err);
    return "failed";
  }
}
