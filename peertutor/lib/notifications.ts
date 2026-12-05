import { and, eq, gt, isNull, lte, sql } from "drizzle-orm";
import { getBookingDetails, type BookingDetails } from "@/lib/bookings";
import type { CalendarEvent } from "@/lib/calendar";
import { db } from "@/lib/db";
import { bookings, notificationsLog, slots } from "@/lib/db/schema";
import { sendEmail } from "@/lib/email";
import { env } from "@/lib/env";
import { createGoogleEvent, deleteGoogleEvent } from "@/lib/google";
import { formatEur, tutorNetCents } from "@/lib/money";
import { escapeHtml, sendTelegram } from "@/lib/telegram";
import { formatRelative, formatSlot } from "@/lib/time";

/**
 * Tutte le notifiche sono "best effort": ogni canale mancante o in errore
 * viene saltato e registrato in `notifications_log`, senza mai propagare
 * eccezioni al flusso di prenotazione/pagamento.
 */
type Channel = "telegram" | "email" | "google_calendar";
type Status = "sent" | "skipped" | "failed";

async function log(
  userId: string | null,
  bookingId: string,
  channel: Channel,
  kind: string,
  status: Status,
  detail?: string,
): Promise<void> {
  try {
    await db.insert(notificationsLog).values({ userId, bookingId, channel, kind, status, detail });
  } catch (err) {
    console.warn("[notify] log non scritto:", err instanceof Error ? err.message : err);
  }
}

type Recipient = { id: string; email: string; telegramChatId: string | null };

async function deliver(
  to: Recipient,
  bookingId: string,
  kind: string,
  message: { telegram: string; subject: string; html: string },
): Promise<void> {
  const [tg, mail] = await Promise.all([
    sendTelegram(to.telegramChatId, message.telegram),
    sendEmail({ to: to.email, subject: message.subject, html: message.html }),
  ]);
  await Promise.all([
    log(to.id, bookingId, "telegram", kind, tg),
    log(to.id, bookingId, "email", kind, mail),
  ]);
}

export function bookingUrl(bookingId: string): string {
  return `${env.appUrl}/bookings/${bookingId}`;
}

export function calendarEventFor(details: BookingDetails, audience: "student" | "tutor"): CalendarEvent {
  const { booking, slot, tutor, student } = details;
  const other = audience === "student" ? tutor.name : student.name;
  const subject = slot.subject ? `${slot.subject} ` : "";
  return {
    uid: booking.id,
    title: `Ripasso: ${subject}con ${other}`,
    description: [
      `Sessione di tutoring ${subject}— ${tutor.name} (tutor) e ${student.name} (studente).`,
      `Dettagli e annullamento: ${bookingUrl(booking.id)}`,
    ].join("\n"),
    startsAt: slot.startsAt,
    endsAt: slot.endsAt,
    url: bookingUrl(booking.id),
  };
}

const emailShell = (title: string, lines: string[], cta?: { label: string; url: string }) => `
<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#1b2140">
  <p style="font-weight:700;font-size:18px;margin:0 0 16px">Ripasso</p>
  <h1 style="font-size:20px;margin:0 0 12px">${escapeHtml(title)}</h1>
  ${lines.map((l) => `<p style="margin:0 0 8px;line-height:1.5">${l}</p>`).join("")}
  ${cta ? `<p style="margin:20px 0 0"><a href="${cta.url}" style="background:#1f2a6b;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;font-weight:600">${escapeHtml(cta.label)}</a></p>` : ""}
</div>`;

/** Conferma a studente e tutor + evento Google Calendar. Chiamata una sola volta per prenotazione. */
export async function notifyBookingConfirmed(bookingId: string): Promise<void> {
  const details = await getBookingDetails(bookingId);
  if (!details) return;
  const { booking, slot, tutor, student } = details;
  const when = formatSlot(slot.startsAt, slot.endsAt);
  const subject = slot.subject ? ` di ${escapeHtml(slot.subject)}` : "";
  const url = bookingUrl(booking.id);
  const net = tutorNetCents(booking.amountCents, booking.platformFeeCents);

  await Promise.all([
    deliver(student, booking.id, "booking_confirmed", {
      telegram:
        `✅ <b>Prenotazione confermata</b>\n` +
        `Sessione${subject} con <b>${escapeHtml(tutor.name)}</b>\n` +
        `🗓 ${escapeHtml(when)}\n💶 Pagato: ${formatEur(booking.amountCents)}\n\n` +
        `Ti ricordo io 24 ore e 1 ora prima.\n<a href="${url}">Apri la prenotazione</a>`,
      subject: `Prenotazione confermata con ${tutor.name}`,
      html: emailShell(
        "Prenotazione confermata",
        [
          `Ciao ${escapeHtml(student.name)}, la tua sessione${subject} con <b>${escapeHtml(tutor.name)}</b> è confermata.`,
          `<b>Quando:</b> ${escapeHtml(when)}`,
          `<b>Pagato:</b> ${formatEur(booking.amountCents)}`,
          "Annullamento gratuito fino a 24 ore prima.",
        ],
        { label: "Apri la prenotazione", url },
      ),
    }),
    deliver(tutor, booking.id, "booking_confirmed", {
      telegram:
        `🎉 <b>Nuova prenotazione</b>\n` +
        `<b>${escapeHtml(student.name)}</b> ha prenotato una sessione${subject}\n` +
        `🗓 ${escapeHtml(when)}\n💶 Incasso netto: ${formatEur(net)}\n\n` +
        `<a href="${env.appUrl}/dashboard">Apri la dashboard</a>`,
      subject: `Nuova prenotazione da ${student.name}`,
      html: emailShell(
        "Hai una nuova prenotazione",
        [
          `<b>${escapeHtml(student.name)}</b> ha prenotato e pagato una sessione${subject}.`,
          `<b>Quando:</b> ${escapeHtml(when)}`,
          `<b>Incasso netto:</b> ${formatEur(net)}`,
        ],
        { label: "Apri la dashboard", url: `${env.appUrl}/dashboard` },
      ),
    }),
    syncCalendarEvent(details),
  ]);
}

/**
 * Crea l'evento sul calendario del tutor (con lo studente invitato); se il tutor
 * non ha collegato Google prova con quello dello studente. Salva `google_event_id`
 * con prefisso "t:" / "s:" per sapere da quale calendario rimuoverlo.
 */
async function syncCalendarEvent(details: BookingDetails): Promise<void> {
  const { booking, tutor, student } = details;
  if (booking.googleEventId) return;

  let stored: string | null = null;
  if (tutor.googleRefreshToken) {
    const id = await createGoogleEvent(
      tutor.googleRefreshToken,
      calendarEventFor(details, "tutor"),
      [student.email],
    );
    if (id) stored = `t:${id}`;
  }
  if (!stored && student.googleRefreshToken) {
    const id = await createGoogleEvent(
      student.googleRefreshToken,
      calendarEventFor(details, "student"),
      [],
    );
    if (id) stored = `s:${id}`;
  }

  if (!tutor.googleRefreshToken && !student.googleRefreshToken) {
    await log(null, booking.id, "google_calendar", "event_created", "skipped", "nessun account collegato");
    return;
  }
  if (stored) {
    await db.update(bookings).set({ googleEventId: stored }).where(eq(bookings.id, booking.id));
  }
  await log(
    stored?.startsWith("s:") ? student.id : tutor.id,
    booking.id,
    "google_calendar",
    "event_created",
    stored ? "sent" : "failed",
  );
}

async function removeCalendarEvent(details: BookingDetails): Promise<void> {
  const { booking, tutor, student } = details;
  if (!booking.googleEventId) return;
  const [owner, ...rest] = booking.googleEventId.split(":");
  const eventId = rest.join(":");
  const token = owner === "s" ? student.googleRefreshToken : tutor.googleRefreshToken;
  const removed = await deleteGoogleEvent(token, eventId);
  if (removed) {
    await db.update(bookings).set({ googleEventId: null }).where(eq(bookings.id, booking.id));
  }
  await log(null, booking.id, "google_calendar", "event_deleted", removed ? "sent" : "failed");
}

export async function notifyBookingCancelled(
  bookingId: string,
  by: "student" | "tutor",
): Promise<void> {
  const details = await getBookingDetails(bookingId);
  if (!details) return;
  const { booking, slot, tutor, student } = details;
  const when = formatSlot(slot.startsAt, slot.endsAt);
  const refundLine =
    booking.status === "refunded"
      ? `Rimborso di ${formatEur(booking.amountCents)} avviato: arriva sulla carta in 5–10 giorni.`
      : "Stiamo elaborando il rimborso.";

  await Promise.all([
    deliver(student, booking.id, "booking_cancelled", {
      telegram:
        `❌ <b>Sessione annullata</b>\n` +
        (by === "tutor"
          ? `${escapeHtml(tutor.name)} ha dovuto annullare la sessione.\n`
          : `Hai annullato la sessione con ${escapeHtml(tutor.name)}.\n`) +
        `🗓 ${escapeHtml(when)}\n💶 ${refundLine}\n\n<a href="${env.appUrl}/tutors">Trova un altro orario</a>`,
      subject: "Sessione annullata",
      html: emailShell("Sessione annullata", [
        by === "tutor"
          ? `${escapeHtml(tutor.name)} ha dovuto annullare la sessione del ${escapeHtml(when)}.`
          : `Hai annullato la sessione del ${escapeHtml(when)} con ${escapeHtml(tutor.name)}.`,
        refundLine,
      ]),
    }),
    deliver(tutor, booking.id, "booking_cancelled", {
      telegram:
        `❌ <b>Sessione annullata</b>\n` +
        (by === "tutor"
          ? `Hai annullato la sessione con ${escapeHtml(student.name)}.`
          : `${escapeHtml(student.name)} ha annullato la sessione. Lo slot è di nuovo prenotabile.`) +
        `\n🗓 ${escapeHtml(when)}`,
      subject: "Sessione annullata",
      html: emailShell("Sessione annullata", [
        by === "tutor"
          ? `Hai annullato la sessione del ${escapeHtml(when)} con ${escapeHtml(student.name)}.`
          : `${escapeHtml(student.name)} ha annullato la sessione del ${escapeHtml(when)}. Lo slot è di nuovo prenotabile.`,
      ]),
    }),
    removeCalendarEvent(details),
  ]);
}

/** Caso limite: pagamento arrivato quando lo slot era ormai di qualcun altro. */
export async function notifyLatePaymentRefunded(bookingId: string): Promise<void> {
  const details = await getBookingDetails(bookingId);
  if (!details) return;
  const { booking, slot, tutor, student } = details;
  const text = `Il pagamento per la sessione con ${tutor.name} (${formatSlot(slot.startsAt, slot.endsAt)}) è arrivato dopo la scadenza della prenotazione e lo slot non era più disponibile.`;
  await deliver(student, booking.id, "late_payment_refunded", {
    telegram:
      `↩️ <b>Pagamento rimborsato</b>\n${escapeHtml(text)}\n` +
      `Ti abbiamo rimborsato ${formatEur(booking.amountCents)} per intero.\n\n` +
      `<a href="${env.appUrl}/tutors/${tutor.id}">Scegli un altro orario</a>`,
    subject: "Ti abbiamo rimborsato il pagamento",
    html: emailShell(
      "Pagamento rimborsato",
      [escapeHtml(text), `Ti abbiamo rimborsato <b>${formatEur(booking.amountCents)}</b> per intero.`],
      { label: "Scegli un altro orario", url: `${env.appUrl}/tutors/${tutor.id}` },
    ),
  });
}

type ReminderKind = "24h" | "1h";

async function sendReminder(bookingId: string, kind: ReminderKind): Promise<void> {
  const details = await getBookingDetails(bookingId);
  if (!details) return;
  const { booking, slot, tutor, student } = details;
  const when = formatSlot(slot.startsAt, slot.endsAt);
  const rel = formatRelative(slot.startsAt);
  const subject = slot.subject ? ` di ${escapeHtml(slot.subject)}` : "";
  const message = (other: string) => ({
    telegram:
      `⏰ <b>Promemoria</b>: la sessione${subject} con <b>${escapeHtml(other)}</b> inizia ${rel}.\n` +
      `🗓 ${escapeHtml(when)}\n<a href="${bookingUrl(booking.id)}">Dettagli</a>`,
    subject: `Promemoria: sessione con ${other} ${rel}`,
    html: emailShell(
      `La tua sessione inizia ${rel}`,
      [`Sessione${subject} con <b>${escapeHtml(other)}</b>.`, `<b>Quando:</b> ${escapeHtml(when)}`],
      { label: "Dettagli", url: bookingUrl(booking.id) },
    ),
  });
  await Promise.all([
    deliver(student, booking.id, `reminder_${kind}`, message(tutor.name)),
    deliver(tutor, booking.id, `reminder_${kind}`, message(student.name)),
  ]);
}

/**
 * Invia i promemoria dovuti. Idempotente: ogni prenotazione viene prima
 * "reclamata" con un UPDATE atomico su `reminder_*_sent_at IS NULL`, quindi
 * due esecuzioni concorrenti del cron non possono inviare lo stesso promemoria.
 */
export async function sendDueReminders(): Promise<{ sent24h: number; sent1h: number }> {
  const upcoming = (hours: number) =>
    sql`${bookings.slotId} in (
      select ${slots.id} from ${slots}
      where ${and(gt(slots.startsAt, sql`now()`), lte(slots.startsAt, sql`now() + make_interval(hours => ${hours})`))}
    )`;

  // 1 ora prima. Chi prenota all'ultimo riceve solo questo (segniamo anche il 24h).
  const due1h = await db
    .update(bookings)
    .set({
      reminder1hSentAt: sql`now()`,
      reminder24hSentAt: sql`coalesce(${bookings.reminder24hSentAt}, now())`,
    })
    .where(and(eq(bookings.status, "confirmed"), isNull(bookings.reminder1hSentAt), upcoming(1)))
    .returning({ id: bookings.id });

  const due24h = await db
    .update(bookings)
    .set({ reminder24hSentAt: sql`now()` })
    .where(and(eq(bookings.status, "confirmed"), isNull(bookings.reminder24hSentAt), upcoming(24)))
    .returning({ id: bookings.id });

  for (const { id } of due1h) await sendReminder(id, "1h").catch((e) => console.error("[reminder]", e));
  for (const { id } of due24h) await sendReminder(id, "24h").catch((e) => console.error("[reminder]", e));

  return { sent24h: due24h.length, sent1h: due1h.length };
}
