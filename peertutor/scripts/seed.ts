import "./load-env";
import { eq, sql } from "drizzle-orm";
import { closeDb, db } from "../lib/db";
import { slots, tutorProfiles, users } from "../lib/db/schema";
import { DEMO_STUDENT_EMAIL, DEMO_TUTOR_EMAIL } from "../lib/demo";
import { priceForDuration } from "../lib/money";
import { addDaysToDateKey, dateKey, romeToUtc } from "../lib/time";

/**
 * Seed idempotente: si può rilanciare senza duplicare nulla.
 * Tutti i profili sono DATI DEMO di fantasia.
 */
type SeedTutor = {
  email: string;
  name: string;
  headline: string;
  bio: string;
  subjects: string[];
  university: string;
  course: string;
  hourlyRateCents: number;
  /** [giorni da oggi, "HH:MM", durata in minuti] */
  pattern: Array<[number, string, number]>;
};

const tutors: SeedTutor[] = [
  {
    email: DEMO_TUTOR_EMAIL,
    name: "Giulia Moretti",
    headline: "Analisi 1 e 2 senza panico: 30 e lode l'anno scorso",
    bio: "Sono al primo anno di magistrale in Ingegneria Matematica. Ho dato Analisi 1 e 2 due anni fa e da allora aiuto le matricole a prepararle: partiamo dai tuoi esercizi sbagliati, non dalla teoria da zero.",
    subjects: ["Analisi 1", "Analisi 2", "Algebra lineare"],
    university: "Sapienza Università di Roma",
    course: "Magistrale in Ingegneria Matematica",
    hourlyRateCents: 1800,
    pattern: [
      [1, "16:00", 60], [1, "17:30", 60], [2, "10:00", 60], [3, "15:00", 90],
      [4, "18:00", 60], [6, "11:00", 60], [7, "16:00", 60], [8, "17:00", 60],
      [9, "10:00", 90], [11, "16:00", 60], [13, "15:00", 60],
    ],
  },
  {
    email: "marco.rinaldi@demo.ripasso.app",
    name: "Marco Rinaldi",
    headline: "Fisica 1 spiegata con gli esercizi d'esame",
    bio: "Dottorando in Fisica. Ti porto le tracce degli ultimi appelli e le risolviamo insieme, passo per passo, finché il metodo non diventa tuo.",
    subjects: ["Fisica 1", "Fisica 2", "Meccanica razionale"],
    university: "Sapienza Università di Roma",
    course: "Dottorato in Fisica",
    hourlyRateCents: 2000,
    pattern: [
      [1, "09:30", 60], [2, "14:00", 90], [3, "18:00", 60], [5, "10:00", 60],
      [6, "16:30", 60], [8, "09:30", 60], [10, "14:00", 90], [12, "18:00", 60],
    ],
  },
  {
    email: "sara.conti@demo.ripasso.app",
    name: "Sara Conti",
    headline: "Microeconomia e Statistica per chi parte da zero",
    bio: "Laureata triennale in Economia con 110, ora in magistrale. Ho preparato schemi e formulari per ogni capitolo: li usiamo insieme e te li lascio.",
    subjects: ["Microeconomia", "Macroeconomia", "Statistica"],
    university: "Università Roma Tre",
    course: "Magistrale in Economia",
    hourlyRateCents: 1500,
    pattern: [
      [1, "11:00", 60], [2, "17:00", 60], [4, "10:00", 60], [5, "15:30", 60],
      [7, "11:00", 60], [9, "17:00", 60], [11, "10:00", 60], [12, "15:30", 60],
    ],
  },
  {
    email: "davide.ferri@demo.ripasso.app",
    name: "Davide Ferri",
    headline: "Programmazione in C e Java: dal compilatore all'esame",
    bio: "Magistrale in Informatica, ex tutor d'aula di Fondamenti. Facciamo live coding: scrivi tu, io ti fermo quando serve.",
    subjects: ["Fondamenti di informatica", "Programmazione", "Basi di dati"],
    university: "Università di Roma Tor Vergata",
    course: "Magistrale in Informatica",
    hourlyRateCents: 1700,
    pattern: [
      [1, "18:30", 60], [3, "10:00", 90], [4, "16:00", 60], [6, "18:30", 60],
      [8, "10:00", 90], [10, "16:00", 60], [13, "18:30", 60],
    ],
  },
  {
    email: "elena.greco@demo.ripasso.app",
    name: "Elena Greco",
    headline: "Chimica generale: stechiometria e equilibri senza formule a memoria",
    bio: "Quinto anno di Chimica e Tecnologia Farmaceutiche. L'esame di Chimica generale l'ho preparato due volte: so esattamente dove ci si blocca.",
    subjects: ["Chimica generale", "Chimica organica"],
    university: "Sapienza Università di Roma",
    course: "CTF, 5º anno",
    hourlyRateCents: 1600,
    pattern: [
      [2, "09:00", 60], [3, "16:30", 60], [5, "11:00", 60], [7, "09:00", 60],
      [9, "16:30", 60], [12, "11:00", 60],
    ],
  },
  {
    email: "tommaso.villa@demo.ripasso.app",
    name: "Tommaso Villa",
    headline: "Diritto privato: metodo, schemi e simulazioni d'orale",
    bio: "Quarto anno di Giurisprudenza. Ti interrogo come farebbe la commissione e costruiamo insieme gli schemi per ripetere in metà tempo.",
    subjects: ["Diritto privato", "Diritto costituzionale"],
    university: "Università Roma Tre",
    course: "Giurisprudenza, 4º anno",
    hourlyRateCents: 1400,
    pattern: [
      [1, "15:00", 60], [2, "18:30", 60], [4, "15:00", 60], [6, "10:30", 60],
      [8, "15:00", 60], [11, "18:30", 60],
    ],
  },
  {
    email: "chiara.deluca@demo.ripasso.app",
    name: "Chiara De Luca",
    headline: "Statistica e Probabilità per Ingegneria ed Economia",
    bio: "Magistrale in Data Science. Probabilità è l'esame che ho ridato: per questo so spiegarla a chi non la capisce al primo colpo.",
    subjects: ["Statistica", "Probabilità", "Analisi 1"],
    university: "Sapienza Università di Roma",
    course: "Magistrale in Data Science",
    hourlyRateCents: 1900,
    pattern: [
      [1, "10:00", 60], [3, "17:00", 60], [5, "09:30", 90], [7, "17:00", 60],
      [10, "10:00", 60], [12, "17:00", 60], [13, "09:30", 90],
    ],
  },
];

async function upsertUser(email: string, name: string): Promise<string> {
  const [row] = await db
    .insert(users)
    .values({ email, name })
    .onConflictDoUpdate({ target: users.email, set: { name } })
    .returning({ id: users.id });
  return row.id;
}

async function main() {
  const today = dateKey(new Date());
  let createdSlots = 0;

  for (const t of tutors) {
    const userId = await upsertUser(t.email, t.name);
    const profile = {
      headline: t.headline,
      bio: t.bio,
      subjects: t.subjects,
      university: t.university,
      course: t.course,
      hourlyRateCents: t.hourlyRateCents,
    };
    await db
      .insert(tutorProfiles)
      .values({ userId, ...profile })
      .onConflictDoUpdate({ target: tutorProfiles.userId, set: profile });

    for (const [offset, time, minutes] of t.pattern) {
      const startsAt = romeToUtc(addDaysToDateKey(today, offset), time);
      const endsAt = new Date(startsAt.getTime() + minutes * 60_000);
      // ON CONFLICT DO NOTHING copre anche il vincolo EXCLUDE anti-sovrapposizione.
      const inserted = await db
        .insert(slots)
        .values({
          tutorId: userId,
          subject: t.subjects[0],
          startsAt,
          endsAt,
          priceCents: priceForDuration(t.hourlyRateCents, minutes),
        })
        .onConflictDoNothing()
        .returning({ id: slots.id });
      createdSlots += inserted.length;
    }
  }

  await upsertUser(DEMO_STUDENT_EMAIL, "Luca Bianchi");

  const [{ count: tutorCount }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(tutorProfiles);
  const [{ count: openSlots }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(slots)
    .where(eq(slots.status, "open"));

  console.log(`✓ Seed completato: ${tutorCount} tutor, ${createdSlots} nuovi slot (${openSlots} aperti in totale)`);
  console.log(`  Tutor demo:    ${DEMO_TUTOR_EMAIL}`);
  console.log(`  Studente demo: ${DEMO_STUDENT_EMAIL}`);
  console.log("  (accesso con i pulsanti demo in /login quando DEMO_MODE=true)");
}

main()
  .catch((err) => {
    console.error("Seed fallito:", err);
    process.exitCode = 1;
  })
  .finally(() => closeDb());
