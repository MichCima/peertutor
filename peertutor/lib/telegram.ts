import { env, integrations } from "@/lib/env";

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Invia un messaggio Telegram (HTML). Non lancia mai: restituisce l'esito,
 * così un problema del bot non può rompere prenotazioni o pagamenti.
 */
export async function sendTelegram(
  chatId: string | null | undefined,
  html: string,
): Promise<"sent" | "skipped" | "failed"> {
  const token = env.telegramBotToken;
  if (!token || !chatId) return "skipped";
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: html,
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
      }),
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok) {
      console.warn(`[telegram] sendMessage HTTP ${res.status}`);
      return "failed";
    }
    return "sent";
  } catch (err) {
    console.warn("[telegram] sendMessage fallito:", err instanceof Error ? err.message : err);
    return "failed";
  }
}

export function telegramDeepLink(token: string): string | null {
  if (!integrations.telegram) return null;
  return `https://t.me/${env.telegramBotUsername}?start=${token}`;
}
