import { z } from "zod";
import { startSession } from "@/lib/auth";
import { DEMO_STUDENT_EMAIL, DEMO_TUTOR_EMAIL } from "@/lib/demo";
import { env } from "@/lib/env";
import { apiError, errors, handle, parseJson } from "@/lib/http";
import { findUserByEmail } from "@/lib/users";

const schema = z.object({ role: z.enum(["tutor", "student"]) });

/** Accesso rapido per la demo: attivo SOLO con DEMO_MODE=true. */
export const POST = handle("auth.demo", async (request: Request) => {
  if (!env.demoMode) return errors.notFound();
  const parsed = await parseJson(request, schema);
  if (!parsed.ok) return parsed.response;

  const email = parsed.data.role === "tutor" ? DEMO_TUTOR_EMAIL : DEMO_STUDENT_EMAIL;
  const user = await findUserByEmail(email);
  if (!user) {
    return apiError(
      503,
      "DEMO_NOT_SEEDED",
      "Gli account demo non esistono ancora: esegui `npm run db:seed`.",
    );
  }
  await startSession(user.id);
  return Response.json({ user: { id: user.id, name: user.name, email: user.email } });
});
