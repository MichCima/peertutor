import { and, asc, desc, eq, gt, gte, inArray, lte, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { releaseExpiredHolds } from "@/lib/bookings";
import { db } from "@/lib/db";
import { bookings, slots, tutorProfiles, users } from "@/lib/db/schema";

/**
 * Rilascio "lazy" degli hold scaduti prima delle letture pubbliche:
 * così uno slot non pagato torna visibile anche se il cron non è ancora passato.
 */
async function freshen(): Promise<void> {
  try {
    await releaseExpiredHolds();
  } catch (err) {
    console.error("[queries] rilascio hold fallito:", err);
  }
}

export type TutorFilters = {
  subject?: string;
  /** "YYYY-MM-DD" già convertito in intervallo UTC dal chiamante. */
  from?: Date;
  to?: Date;
  maxPriceCents?: number;
};

export type TutorCard = {
  userId: string;
  name: string;
  headline: string;
  subjects: string[];
  university: string;
  course: string;
  hourlyRateCents: number;
  openSlots: number;
  nextSlotAt: Date | null;
  minPriceCents: number | null;
};

/** Tutor con almeno uno slot aperto che rispetta i filtri, ordinati per prima disponibilità. */
export async function listTutors(filters: TutorFilters = {}): Promise<TutorCard[]> {
  await freshen();
  const slotConditions = [
    eq(slots.status, "open"),
    gt(slots.startsAt, sql`now()`),
    filters.from ? gte(slots.startsAt, filters.from) : undefined,
    filters.to ? lte(slots.startsAt, filters.to) : undefined,
    filters.maxPriceCents ? lte(slots.priceCents, filters.maxPriceCents) : undefined,
  ];
  const rows = await db
    .select({
      userId: users.id,
      name: users.name,
      headline: tutorProfiles.headline,
      subjects: tutorProfiles.subjects,
      university: tutorProfiles.university,
      course: tutorProfiles.course,
      hourlyRateCents: tutorProfiles.hourlyRateCents,
      openSlots: sql<number>`count(${slots.id})::int`,
      nextSlotAt: sql<string | null>`min(${slots.startsAt})`,
      minPriceCents: sql<number | null>`min(${slots.priceCents})::int`,
    })
    .from(tutorProfiles)
    .innerJoin(users, eq(users.id, tutorProfiles.userId))
    .innerJoin(slots, and(eq(slots.tutorId, users.id), ...slotConditions))
    .where(
      filters.subject
        ? sql`exists (select 1 from unnest(${tutorProfiles.subjects}) s where s ilike ${`%${filters.subject}%`})`
        : undefined,
    )
    .groupBy(users.id, tutorProfiles.id)
    .orderBy(sql`min(${slots.startsAt}) asc`);

  return rows.map((r) => ({
    ...r,
    nextSlotAt: r.nextSlotAt ? new Date(r.nextSlotAt) : null,
  }));
}

/** Tutte le materie offerte, per i filtri rapidi. */
export async function listSubjects(): Promise<string[]> {
  const result = await db.execute<{ subject: string }>(sql`
    select distinct unnest(subjects) as subject from tutor_profiles order by 1
  `);
  return result.rows.map((r) => r.subject);
}

export async function getTutor(userId: string) {
  const [row] = await db
    .select({ user: users, profile: tutorProfiles })
    .from(tutorProfiles)
    .innerJoin(users, eq(users.id, tutorProfiles.userId))
    .where(eq(users.id, userId))
    .limit(1);
  if (!row) return null;
  return {
    ...row.profile,
    userId: row.user.id,
    name: row.user.name,
  };
}

export async function getTutorProfile(userId: string) {
  const [profile] = await db
    .select()
    .from(tutorProfiles)
    .where(eq(tutorProfiles.userId, userId))
    .limit(1);
  return profile ?? null;
}

export async function listOpenSlots(tutorId: string, limit = 60) {
  await freshen();
  return db
    .select()
    .from(slots)
    .where(
      and(eq(slots.tutorId, tutorId), eq(slots.status, "open"), gt(slots.startsAt, sql`now()`)),
    )
    .orderBy(asc(slots.startsAt))
    .limit(limit);
}

export async function getSlotWithTutor(slotId: string) {
  const [row] = await db
    .select({ slot: slots, tutorName: users.name })
    .from(slots)
    .innerJoin(users, eq(users.id, slots.tutorId))
    .where(eq(slots.id, slotId))
    .limit(1);
  return row ?? null;
}

const tutorUser = alias(users, "tutor_user");
const studentUser = alias(users, "student_user");

/** Prenotazioni dello studente (escluse quelle scadute senza pagamento). */
export async function listStudentBookings(studentId: string) {
  await freshen();
  const rows = await db
    .select({
      booking: bookings,
      slot: slots,
      tutorName: tutorUser.name,
    })
    .from(bookings)
    .innerJoin(slots, eq(slots.id, bookings.slotId))
    .innerJoin(tutorUser, eq(tutorUser.id, slots.tutorId))
    .where(
      and(
        eq(bookings.studentId, studentId),
        // Niente rumore: nascondiamo i tentativi mai pagati (scaduti o annullati prima del pagamento).
        sql`(${bookings.status} in ('pending_payment', 'confirmed', 'refunded') or (${bookings.status} = 'cancelled' and ${bookings.confirmedAt} is not null))`,
      ),
    )
    .orderBy(desc(slots.startsAt));
  const now = Date.now();
  return rows.map((r) => ({
    ...r,
    isUpcoming:
      r.slot.endsAt.getTime() >= now &&
      (r.booking.status === "pending_payment" || r.booking.status === "confirmed"),
  }));
}

/** Tutti gli slot futuri del tutor con l'eventuale prenotazione attiva. */
export async function listTutorSlots(tutorId: string) {
  await freshen();
  return db
    .select({
      slot: slots,
      booking: bookings,
      studentName: studentUser.name,
    })
    .from(slots)
    .leftJoin(
      bookings,
      and(
        eq(bookings.slotId, slots.id),
        inArray(bookings.status, ["pending_payment", "confirmed"]),
      ),
    )
    .leftJoin(studentUser, eq(studentUser.id, bookings.studentId))
    .where(
      and(
        eq(slots.tutorId, tutorId),
        inArray(slots.status, ["open", "held", "booked"]),
        gt(slots.endsAt, sql`now()`),
      ),
    )
    .orderBy(asc(slots.startsAt));
}

/** Storico prenotazioni del tutor (tutte, per dashboard e statistiche). */
export async function listTutorBookings(tutorId: string) {
  return db
    .select({
      booking: bookings,
      slot: slots,
      studentName: studentUser.name,
    })
    .from(bookings)
    .innerJoin(slots, eq(slots.id, bookings.slotId))
    .innerJoin(studentUser, eq(studentUser.id, bookings.studentId))
    .where(
      and(
        eq(slots.tutorId, tutorId),
        sql`(${bookings.status} in ('pending_payment', 'confirmed', 'refunded') or (${bookings.status} = 'cancelled' and ${bookings.confirmedAt} is not null))`,
      ),
    )
    .orderBy(desc(slots.startsAt));
}
