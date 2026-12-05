import { and, asc, eq, gt, gte, lte, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { PG_EXCLUSION_VIOLATION, db, pgErrorCode } from "@/lib/db";
import { slots } from "@/lib/db/schema";
import { apiError, errors, handle, parseJson, uuidSchema } from "@/lib/http";
import { priceForDuration } from "@/lib/money";
import { getTutorProfile } from "@/lib/queries";
import { rateLimit } from "@/lib/rate-limit";
import { addDaysToDateKey, durationMinutes, romeToUtc } from "@/lib/time";

const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Orario non valido (usa HH:MM).");

/**
 * Due formati accettati:
 *  - form dell'app: data + orari in Europe/Rome, con ripetizione settimanale opzionale;
 *  - API "pura": startsAt/endsAt ISO 8601.
 */
const createSchema = z.union([
  z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data non valida."),
    startTime: timeSchema,
    endTime: timeSchema,
    priceCents: z.number().int().min(100).max(50_000).optional(),
    subject: z.string().trim().max(60).optional(),
    repeatWeeks: z.number().int().min(1).max(12).default(1),
  }),
  z.object({
    startsAt: z.iso.datetime({ offset: true, message: "startsAt deve essere una data ISO 8601." }),
    endsAt: z.iso.datetime({ offset: true, message: "endsAt deve essere una data ISO 8601." }),
    priceCents: z.number().int().min(100).max(50_000).optional(),
    subject: z.string().trim().max(60).optional(),
  }),
]);

export const POST = handle("slots.create", async (request: Request) => {
  const user = await getCurrentUser();
  if (!user) return errors.unauthorized();
  const limit = rateLimit(`slots:${user.id}`, 60, 60_000);
  if (!limit.ok) return errors.rateLimited(limit.retryAfterS);

  const profile = await getTutorProfile(user.id);
  if (!profile) {
    return apiError(
      403,
      "TUTOR_PROFILE_REQUIRED",
      "Prima di pubblicare slot completa il tuo profilo tutor.",
    );
  }

  const parsed = await parseJson(request, createSchema);
  if (!parsed.ok) return parsed.response;
  const input = parsed.data;

  const ranges: Array<{ startsAt: Date; endsAt: Date }> = [];
  if ("date" in input) {
    for (let week = 0; week < input.repeatWeeks; week++) {
      const day = addDaysToDateKey(input.date, week * 7);
      ranges.push({
        startsAt: romeToUtc(day, input.startTime),
        endsAt: romeToUtc(day, input.endTime),
      });
    }
  } else {
    ranges.push({ startsAt: new Date(input.startsAt), endsAt: new Date(input.endsAt) });
  }

  const first = ranges[0];
  const minutes = durationMinutes(first.startsAt, first.endsAt);
  if (minutes < 15) {
    return apiError(400, "INVALID_RANGE", "L'orario di fine deve essere dopo l'inizio (minimo 15 minuti).");
  }
  if (minutes > 8 * 60) {
    return apiError(400, "INVALID_RANGE", "Uno slot può durare al massimo 8 ore.");
  }
  if (first.startsAt.getTime() <= Date.now()) {
    return apiError(400, "SLOT_IN_THE_PAST", "Lo slot deve iniziare nel futuro.");
  }

  const priceCents = input.priceCents ?? priceForDuration(profile.hourlyRateCents, minutes);
  const subject = input.subject || profile.subjects[0] || null;

  const created = [];
  let skipped = 0;
  for (const range of ranges) {
    try {
      const [slot] = await db
        .insert(slots)
        .values({ tutorId: user.id, subject, priceCents, ...range })
        .returning();
      created.push(slot);
    } catch (err) {
      // Il vincolo EXCLUDE del DB impedisce slot sovrapposti dello stesso tutor.
      if (pgErrorCode(err) !== PG_EXCLUSION_VIOLATION) throw err;
      skipped++;
    }
  }

  if (created.length === 0) {
    return apiError(
      409,
      "SLOT_OVERLAP",
      "Hai già uno slot in questo orario. Scegli un orario diverso.",
    );
  }
  return Response.json({ slots: created, slot: created[0], skipped }, { status: 201 });
});

const listSchema = z.object({
  tutorId: uuidSchema.optional(),
  from: z.iso.datetime({ offset: true }).optional(),
  to: z.iso.datetime({ offset: true }).optional(),
});

/** Elenco pubblico degli slot aperti (filtri: tutorId, from, to). */
export const GET = handle("slots.list", async (request: NextRequest) => {
  const parsed = listSchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Parametri di ricerca non validi.");
  }
  const { tutorId, from, to } = parsed.data;
  const rows = await db
    .select()
    .from(slots)
    .where(
      and(
        // Aperto, oppure hold scaduto (verrà rilasciato alla prima prenotazione).
        sql`(${slots.status} = 'open' or (${slots.status} = 'held' and ${slots.heldUntil} < now()))`,
        gt(slots.startsAt, sql`now()`),
        tutorId ? eq(slots.tutorId, tutorId) : undefined,
        from ? gte(slots.startsAt, new Date(from)) : undefined,
        to ? lte(slots.startsAt, new Date(to)) : undefined,
      ),
    )
    .orderBy(asc(slots.startsAt))
    .limit(200);
  return Response.json({
    slots: rows.map((s) => ({
      id: s.id,
      tutorId: s.tutorId,
      subject: s.subject,
      startsAt: s.startsAt,
      endsAt: s.endsAt,
      priceCents: s.priceCents,
      status: "open",
    })),
  });
});
