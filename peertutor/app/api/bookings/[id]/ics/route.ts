import { getCurrentUser } from "@/lib/auth";
import { getBookingDetails } from "@/lib/bookings";
import { buildIcs } from "@/lib/calendar";
import { errors, handle, uuidSchema } from "@/lib/http";
import { calendarEventFor } from "@/lib/notifications";

type Ctx = { params: Promise<{ id: string }> };

/** File .ics della sessione: fallback di calendario che funziona sempre. */
export const GET = handle("bookings.ics", async (_request: Request, { params }: Ctx) => {
  const user = await getCurrentUser();
  if (!user) return errors.unauthorized();
  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) return errors.notFound("Prenotazione non trovata.");
  const details = await getBookingDetails(id.data);
  if (!details || (details.booking.studentId !== user.id && details.slot.tutorId !== user.id)) {
    return errors.notFound("Prenotazione non trovata.");
  }
  const audience = details.booking.studentId === user.id ? "student" : "tutor";
  return new Response(buildIcs(calendarEventFor(details, audience)), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'attachment; filename="ripasso-sessione.ics"',
      "cache-control": "private, no-store",
    },
  });
});
