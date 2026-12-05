import { and, asc, eq, gt, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { safeEqual } from "@/lib/crypto";
import { db } from "@/lib/db";
import { bookings, slots, users } from "@/lib/db/schema";
import { env } from "@/lib/env";
import { escapeHtml, sendTelegram } from "@/lib/telegram";
import { formatSlot } from "@/lib/time";

const updateSchema = z.object({
  message: z
    .object({
      text: z.string().optional(),
      chat: z.object({ id: z.union([z.number(), z.string()]) }),
    })
    .optional(),
});

const tutorUser = alias(users, "tutor_user");
const studentUser = alias(users, "student_user");

async function upcomingSessions(userId: string): Promise<string> {
  const rows = await db
    .select({
      startsAt: slots.startsAt,
      endsAt: slots.endsAt,
      subject: slots.subject,
      tutorId: slots.tutorId,
      tutorName: tutorUser.name,
      studentName: studentUser.name,
    })
    .from(bookings)
    .innerJoin(slots, eq(slots.id, bookings.slotId))
    .innerJoin(tutorUser, eq(tutorUser.id, slots.tutorId))
    .innerJoin(studentUser, eq(studentUser.id, bookings.studentId))
    .where(
      and(
        eq(bookings.status, "confirmed"),
        gt(slots.endsAt, sql`now()`),
        or(eq(bookings.studentId, userId), eq(slots.tutorId, userId)),
      ),
    )
    .orderBy(asc(slots.startsAt))
    .limit(5);

  if (rows.length === 0) {
    return `Non hai sessioni in programma.\n<a href="${env.appUrl}/tutors">Trova un tutor</a>`;
  }
  return (
    "<b>Le tue prossime sessioni</b>\n\n" +
    rows
      .map((r) => {
        const other = r.tutorId === userId ? `${r.studentName} (studente)` : `${r.tutorName} (tutor)`;
        return `🗓 ${escapeHtml(formatSlot(r.startsAt, r.endsAt))}\n${escapeHtml(r.subject ?? "Sessione")} con ${escapeHtml(other)}`;
      })
      .join("\n\n")
  );
}

async function handleMessage(chatId: string, text: string): Promise<string> {
  const [command, arg] = text.trim().split(/\s+/, 2);
  const cmd = command.split("@")[0].toLowerCase();

  if (cmd === "/start" && arg) {
    // Collegamento atomico: il token è monouso.
    const [linked] = await db
      .update(users)
      .set({ telegramChatId: chatId, telegramLinkToken: null })
      .where(eq(users.telegramLinkToken, arg))
      .returning({ name: users.name });
    return linked
      ? `✅ Ciao ${escapeHtml(linked.name.split(" ")[0])}! Telegram è collegato a Ripasso.\n` +
          "Riceverai qui conferme, promemoria (24 ore e 1 ora prima) e annullamenti.\n\n" +
          "Comandi: /prossime · /stop"
      : "Questo link non è più valido. Torna su Ripasso → Profilo e premi di nuovo «Collega Telegram».";
  }

  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.telegramChatId, chatId))
    .limit(1);

  if (!user) {
    return (
      "👋 Sono il bot di <b>Ripasso</b>.\n" +
      `Per collegare il tuo account apri ${env.appUrl}/profile e premi «Collega Telegram».`
    );
  }
  if (cmd === "/prossime") return upcomingSessions(user.id);
  if (cmd === "/stop") {
    await db.update(users).set({ telegramChatId: null }).where(eq(users.id, user.id));
    return "Fatto: non riceverai più messaggi da Ripasso. Puoi ricollegarti dal tuo profilo.";
  }
  return "Comandi disponibili:\n/prossime — le tue prossime sessioni\n/stop — scollega Telegram";
}

/**
 * Webhook del bot. Risponde sempre 200 (anche su errori interni) per evitare
 * che Telegram ritenti all'infinito; l'autenticità è garantita dal secret token.
 */
export async function POST(request: Request) {
  if (!env.telegramBotToken) return Response.json({ ok: true, skipped: true });

  const expected = env.telegramWebhookSecret;
  const provided = request.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (expected && !safeEqual(provided, expected)) {
    return Response.json({ error: "UNAUTHORIZED", message: "Secret non valido." }, { status: 401 });
  }

  try {
    const update = updateSchema.safeParse(await request.json());
    const message = update.success ? update.data.message : undefined;
    if (message?.text) {
      const chatId = String(message.chat.id);
      await sendTelegram(chatId, await handleMessage(chatId, message.text));
    }
  } catch (err) {
    console.error("[telegram] webhook:", err instanceof Error ? err.message : err);
  }
  return Response.json({ ok: true });
}
