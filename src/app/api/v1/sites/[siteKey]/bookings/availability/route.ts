import { fromZonedTime } from "date-fns-tz";
import { json, getSite, originAllowed, publicCorsHeaders } from "@/lib/http";
import { getBusyIntervals } from "@/lib/google-calendar";
import { query } from "@/lib/db";

export { publicOptions as OPTIONS } from "@/lib/public-api";

type Context = { params: Promise<{ siteKey: string }> };

export async function GET(request: Request, { params }: Context) {
  const { siteKey } = await params;
  const site = await getSite(siteKey);
  if (!site || !site.is_active) return json({ message: "Website not found." }, 404);
  const origin = request.headers.get("origin");
  if (origin && !originAllowed(site.origin, origin)) return json({ message: "Origin not allowed." }, 403);
  const date = new URL(request.url).searchParams.get("date") || "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ message: "Provide a date in YYYY-MM-DD format." }, 422);
  const cfg = await query<{ value: { timezone?: string; slotMinutes?: number; startHour?: number; endHour?: number } }>("SELECT value FROM cms.site_settings WHERE site_id=$1 AND key='booking_config'", [site.id]);
  const timezone = cfg.rows[0]?.value.timezone || process.env.BOOKING_TIMEZONE || "Asia/Kolkata";
  const slotMinutes = Number(cfg.rows[0]?.value.slotMinutes || process.env.BOOKING_SLOT_MINUTES || 30);
  const startHour = Number(cfg.rows[0]?.value.startHour ?? process.env.BOOKING_START_HOUR ?? 10);
  const endHour = Number(cfg.rows[0]?.value.endHour ?? process.env.BOOKING_END_HOUR ?? 17);
  try {
    const dayStart = fromZonedTime(`${date}T00:00:00`, timezone);
    const dayEnd = fromZonedTime(`${date}T23:59:59`, timezone);
    const busy = await getBusyIntervals(dayStart, dayEnd);
    const booked = await query<{ starts_at: Date; ends_at: Date }>(
      "SELECT starts_at,ends_at FROM cms.bookings WHERE status IN ('pending','confirmed') AND starts_at < $2 AND ends_at > $1",
      [dayStart, dayEnd]);
    const slots: string[] = [];
    const now = Date.now();
    for (let minutes = startHour * 60; minutes + slotMinutes <= endHour * 60; minutes += slotMinutes) {
      const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
      const mm = String(minutes % 60).padStart(2, "0");
      const start = fromZonedTime(`${date}T${hh}:${mm}:00`, timezone);
      const end = new Date(start.getTime() + slotMinutes * 60_000);
      if (start.getTime() <= now + 5 * 60_000) continue;
      const clashesGoogle = busy.some((b) => b.start && b.end && new Date(b.start).getTime() < end.getTime() && new Date(b.end).getTime() > start.getTime());
      const clashesLocal = booked.rows.some((b) => new Date(b.starts_at).getTime() < end.getTime() && new Date(b.ends_at).getTime() > start.getTime());
      if (!clashesGoogle && !clashesLocal) slots.push(start.toISOString());
    }
    return json({ date, timezone, slotMinutes, slots }, 200, publicCorsHeaders(origin));
  } catch (error) {
    console.error("Booking availability failed:", error);
    return json({ message: "Online booking is temporarily unavailable. Please use the contact form." }, 503, publicCorsHeaders(origin));
  }
}
