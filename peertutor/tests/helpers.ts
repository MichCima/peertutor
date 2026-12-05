import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { slots, tutorProfiles, users } from "@/lib/db/schema";

export const hasDb = Boolean(process.env.HAS_TEST_DB);

export async function resetDb(): Promise<void> {
  await db.execute(sql`
    TRUNCATE notifications_log, stripe_events, bookings, slots, tutor_profiles, users CASCADE
  `);
}

export async function createUser(name = "Utente Test") {
  const [user] = await db
    .insert(users)
    .values({ name, email: `${randomUUID()}@example.com` })
    .returning();
  return user;
}

export async function createTutor(name = "Tutor Test") {
  const user = await createUser(name);
  await db.insert(tutorProfiles).values({
    userId: user.id,
    headline: "Tutor di prova",
    subjects: ["Analisi 1"],
    university: "Università di Test",
    hourlyRateCents: 2000,
  });
  return user;
}

/** Slot che inizia tra `hoursFromNow` ore e dura un'ora. */
export async function createSlot(tutorId: string, hoursFromNow = 48, priceCents = 2000) {
  const startsAt = new Date(Date.now() + hoursFromNow * 3_600_000);
  const [slot] = await db
    .insert(slots)
    .values({
      tutorId,
      subject: "Analisi 1",
      startsAt,
      endsAt: new Date(startsAt.getTime() + 3_600_000),
      priceCents,
    })
    .returning();
  return slot;
}
