import { getCurrentUser } from "@/lib/auth";
import { disconnectGoogle } from "@/lib/google";
import { errors, handle } from "@/lib/http";

export const POST = handle("google.disconnect", async () => {
  const user = await getCurrentUser();
  if (!user) return errors.unauthorized();
  await disconnectGoogle(user.id);
  return Response.json({ ok: true });
});
