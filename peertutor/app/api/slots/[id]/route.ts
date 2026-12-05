import { and, eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { slots } from "@/lib/db/schema";
import { apiError, errors, handle, uuidSchema } from "@/lib/http";

type Ctx = { params: Promise<{ id: string }> };

/** Il tutor ritira un proprio slot ancora libero. */
export const DELETE = handle("slots.delete", async (_request: Request, { params }: Ctx) => {
  const user = await getCurrentUser();
  if (!user) return errors.unauthorized();
  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) return errors.notFound("Slot non trovato.");

  // Atomico: solo il proprietario, solo se lo slot è ancora libero.
  const [removed] = await db
    .update(slots)
    .set({ status: "cancelled", heldUntil: null })
    .where(and(eq(slots.id, id.data), eq(slots.tutorId, user.id), eq(slots.status, "open")))
    .returning({ id: slots.id });
  if (removed) return Response.json({ ok: true });

  const [slot] = await db.select().from(slots).where(eq(slots.id, id.data)).limit(1);
  if (!slot) return errors.notFound("Slot non trovato.");
  if (slot.tutorId !== user.id) return errors.forbidden("Puoi modificare solo i tuoi slot.");
  if (slot.status === "cancelled") return Response.json({ ok: true });
  return apiError(
    409,
    "SLOT_HAS_BOOKING",
    slot.status === "held"
      ? "Uno studente sta pagando questo slot proprio ora: riprova tra qualche minuto."
      : "Questo slot è già prenotato. Per liberarlo annulla la prenotazione.",
  );
});
