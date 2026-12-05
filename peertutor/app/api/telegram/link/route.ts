import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { randomToken } from "@/lib/crypto";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { apiError, errors, handle } from "@/lib/http";
import { telegramDeepLink } from "@/lib/telegram";

/** Genera il deep link `t.me/<bot>?start=<token>` per collegare l'account. */
export const POST = handle("telegram.link", async () => {
  const user = await getCurrentUser();
  if (!user) return errors.unauthorized();
  const token = randomToken(18);
  const url = telegramDeepLink(token);
  if (!url) {
    return apiError(503, "TELEGRAM_NOT_CONFIGURED", "Il bot Telegram non è ancora configurato.");
  }
  await db.update(users).set({ telegramLinkToken: token }).where(eq(users.id, user.id));
  return Response.json({ url });
});

/** Scollega Telegram. */
export const DELETE = handle("telegram.unlink", async () => {
  const user = await getCurrentUser();
  if (!user) return errors.unauthorized();
  await db
    .update(users)
    .set({ telegramChatId: null, telegramLinkToken: null })
    .where(eq(users.id, user.id));
  return Response.json({ ok: true });
});
