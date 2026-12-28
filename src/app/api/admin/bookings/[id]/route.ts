import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { isUuid, json } from "@/lib/http";
import { deleteCalendarEvent } from "@/lib/google-calendar";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const { id } = await params;
  if (!isUuid(id)) return json({ message: "Record not found." }, 404);
  try {
    const body = z.object({ status: z.enum(["pending", "confirmed", "cancelled", "completed", "rescheduled"]) }).parse(await request.json());
    if (body.status === "cancelled") {
      const booking = await query<{ google_event_id: string | null }>("SELECT google_event_id FROM cms.bookings WHERE id=$1 AND status<>'cancelled'", [id]);
      const eventId = booking.rows[0]?.google_event_id;
      if (eventId) {
        try { await deleteCalendarEvent(eventId); } catch (error) {
          const code = Number((error as { code?: number | string }).code);
          if (code !== 404 && code !== 410) {
            console.error("Calendar cancellation failed:", error);
            return json({ message: "Google Calendar could not cancel this meeting, so nothing was changed." }, 502);
          }
        }
      }
    }
    const result = await query("UPDATE cms.bookings SET status=$1,updated_at=NOW() WHERE id=$2 RETURNING id", [body.status, id]);
    return result.rowCount ? json({ success: true }) : json({ message: "Booking not found." }, 404);
  } catch {
    return json({ message: "Invalid booking status." }, 422);
  }
}
