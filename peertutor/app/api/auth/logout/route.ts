import { endSession } from "@/lib/auth";
import { handle } from "@/lib/http";

export const POST = handle("auth.logout", async () => {
  await endSession();
  return Response.json({ ok: true });
});
