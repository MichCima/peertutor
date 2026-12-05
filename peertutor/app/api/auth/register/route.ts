import { z } from "zod";
import { startSession } from "@/lib/auth";
import { hashPassword } from "@/lib/crypto";
import { PG_UNIQUE_VIOLATION, db, pgErrorCode } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { apiError, clientIp, errors, handle, parseJson } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { normalizeEmail } from "@/lib/users";

const schema = z.object({
  name: z.string().trim().min(2, "Scrivi il tuo nome (almeno 2 caratteri).").max(80),
  email: z.email("Inserisci un indirizzo email valido.").max(200),
  password: z.string().min(8, "La password deve avere almeno 8 caratteri.").max(200),
});

export const POST = handle("auth.register", async (request: Request) => {
  const limit = rateLimit(`register:${clientIp(request)}`, 30, 10 * 60_000);
  if (!limit.ok) return errors.rateLimited(limit.retryAfterS);

  const parsed = await parseJson(request, schema);
  if (!parsed.ok) return parsed.response;
  const { name, password } = parsed.data;
  const email = normalizeEmail(parsed.data.email);

  try {
    const [user] = await db
      .insert(users)
      .values({ name, email, passwordHash: await hashPassword(password) })
      .returning({ id: users.id, name: users.name, email: users.email });
    await startSession(user.id);
    return Response.json({ user }, { status: 201 });
  } catch (err) {
    if (pgErrorCode(err) === PG_UNIQUE_VIOLATION) {
      return apiError(
        409,
        "EMAIL_TAKEN",
        "Esiste già un account con questa email. Prova ad accedere.",
      );
    }
    throw err;
  }
});
