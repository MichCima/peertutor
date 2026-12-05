import { z } from "zod";
import { startSession } from "@/lib/auth";
import { verifyPassword } from "@/lib/crypto";
import { apiError, clientIp, errors, handle, parseJson } from "@/lib/http";
import { rateLimit } from "@/lib/rate-limit";
import { findUserByEmail } from "@/lib/users";

const schema = z.object({
  email: z.email("Inserisci un indirizzo email valido.").max(200),
  password: z.string().min(1, "Inserisci la password.").max(200),
});

export const POST = handle("auth.login", async (request: Request) => {
  const limit = rateLimit(`login:${clientIp(request)}`, 20, 5 * 60_000);
  if (!limit.ok) return errors.rateLimited(limit.retryAfterS);

  const parsed = await parseJson(request, schema);
  if (!parsed.ok) return parsed.response;

  const user = await findUserByEmail(parsed.data.email);
  const valid = await verifyPassword(parsed.data.password, user?.passwordHash ?? null);
  if (!user || !valid) {
    return apiError(401, "INVALID_CREDENTIALS", "Email o password non corretti.");
  }
  await startSession(user.id);
  return Response.json({ user: { id: user.id, name: user.name, email: user.email } });
});
