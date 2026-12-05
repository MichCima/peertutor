import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { tutorProfiles } from "@/lib/db/schema";
import { errors, handle, parseJson } from "@/lib/http";

const schema = z.object({
  headline: z.string().trim().min(10, "Scrivi una frase di presentazione (almeno 10 caratteri).").max(120),
  bio: z.string().trim().max(1200).default(""),
  subjects: z
    .array(z.string().trim().min(2).max(40))
    .min(1, "Indica almeno una materia.")
    .max(8, "Puoi indicare al massimo 8 materie."),
  university: z.string().trim().min(2, "Indica la tua università.").max(120),
  course: z.string().trim().max(120).default(""),
  hourlyRateCents: z
    .number({ message: "Indica la tua tariffa oraria." })
    .int()
    .min(500, "La tariffa minima è 5 € l'ora.")
    .max(20_000, "La tariffa massima è 200 € l'ora."),
});

/** Crea o aggiorna il profilo tutor dell'utente corrente (chiunque può diventare tutor). */
export const PUT = handle("tutor-profile.upsert", async (request: Request) => {
  const user = await getCurrentUser();
  if (!user) return errors.unauthorized();
  const parsed = await parseJson(request, schema);
  if (!parsed.ok) return parsed.response;

  const values = { ...parsed.data, subjects: [...new Set(parsed.data.subjects)] };
  const [profile] = await db
    .insert(tutorProfiles)
    .values({ userId: user.id, ...values })
    .onConflictDoUpdate({ target: tutorProfiles.userId, set: values })
    .returning();
  return Response.json({ profile });
});
