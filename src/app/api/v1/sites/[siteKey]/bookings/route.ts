import { fromZonedTime } from "date-fns-tz";
import { z } from "zod";
import { json, getSite, originAllowed, publicCorsHeaders, optionsResponse, hitRateLimit, clientIp } from "@/lib/http";
import { query, db } from "@/lib/db";
import { createMeetEvent, deleteCalendarEvent, getBusyIntervals } from "@/lib/google-calendar";
import { sendHtmlEmail, escapeHtml } from "@/lib/email";

function isTimeZone(value: string) {
  try { new Intl.DateTimeFormat("en", { timeZone: value }); return true; } catch { return false; }
}

const UNAVAILABLE = "Online booking is temporarily unavailable. Please use the contact form.";

type Context = { params: Promise<{ siteKey: string }> };
const schema = z.object({
  name: z.string().min(2).max(255), email: z.string().email().max(255), phone: z.string().max(40).optional(),
  company: z.string().max(255).optional(), agenda: z.string().max(3000).optional(), startAt: z.string().datetime(),
  timezone: z.string().max(100).refine(isTimeZone, "Unknown time zone.").optional(), website: z.string().max(200).optional(),
});

export async function OPTIONS(request: Request, { params }: Context) {
  const { siteKey } = await params;
  const site = await getSite(siteKey);
  return site ? optionsResponse(request, site.origin) : json({ message: "Website not found." }, 404);
}

export async function POST(request: Request, { params }: Context) {
  const { siteKey } = await params;
  const site = await getSite(siteKey);
  if (!site || !site.is_active) return json({ message: "Website not found." }, 404);
  const origin = request.headers.get("origin");
  if (!origin || !originAllowed(site.origin, origin)) return json({ message: "Origin not allowed." }, 403);
  const headers = publicCorsHeaders(origin);
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ message: "Content-Type must be application/json." }, 415, headers);
  const ip = clientIp(request);
  if (!(await hitRateLimit(`booking:${site.id}:${ip}`, 8, 3600))) return json({ message: "Too many booking requests. Please try again later." }, 429, headers);
  let raw: unknown;
  try { raw = await request.json(); } catch { return json({ message: "Malformed JSON request body." }, 400, headers); }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return json({ message: "Please check the booking details.", errors: parsed.error.flatten().fieldErrors }, 422, headers);
  const input = parsed.data;
  if (input.website?.trim()) return json({ success: true, message: "Your meeting request has been received." }, 201, headers);
  const configResult = await query<{ value: { timezone?: string; slotMinutes?: number; startHour?: number; endHour?: number } }>("SELECT value FROM cms.site_settings WHERE site_id=$1 AND key='booking_config'", [site.id]);
  const config = configResult.rows[0]?.value || {};
  // Opening hours are checked in the business time zone; the visitor's zone is only used for display.
  const businessZone = config.timezone || process.env.BOOKING_TIMEZONE || "Asia/Kolkata";
  const timezone = input.timezone || businessZone;
  const slotMinutes = Number(config.slotMinutes || process.env.BOOKING_SLOT_MINUTES || 30);
  const startsAt = new Date(input.startAt);
  const endsAt = new Date(startsAt.getTime() + slotMinutes * 60_000);
  if (Number.isNaN(startsAt.getTime()) || startsAt.getTime() < Date.now() + 5 * 60_000) return json({ message: "Choose a future meeting time." }, 422, headers);
  const localDate = new Intl.DateTimeFormat("en-CA", { timeZone: businessZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(startsAt);
  const localTime = new Intl.DateTimeFormat("en-GB", { timeZone: businessZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(startsAt);
  const startHour = Number(config.startHour ?? process.env.BOOKING_START_HOUR ?? 10);
  const endHour = Number(config.endHour ?? process.env.BOOKING_END_HOUR ?? 17);
  const [hh, mm] = localTime.split(":").map(Number);
  const dayStart = fromZonedTime(`${localDate}T00:00:00`, businessZone);
  const dayEnd = fromZonedTime(`${localDate}T23:59:59`, businessZone);
  const localMinutes = hh * 60 + mm;
  if (localMinutes < startHour * 60 || localMinutes + slotMinutes > endHour * 60) return json({ message: "That time is outside the available booking hours." }, 422, headers);
  if ((localMinutes - startHour * 60) % slotMinutes !== 0 || startsAt.getTime() % 60_000 !== 0) return json({ message: "Choose one of the available time slots." }, 422, headers);
  let busyIntervals;
  try { busyIntervals = await getBusyIntervals(dayStart, dayEnd); } catch (error) { console.error("Calendar availability check failed:", error); return json({ message: UNAVAILABLE }, 503, headers); }
  const calendarConflict = busyIntervals.some((busy) => busy.start && busy.end && new Date(busy.start).getTime() < endsAt.getTime() && new Date(busy.end).getTime() > startsAt.getTime());
  if (calendarConflict) return json({ message: "That time is no longer available. Please choose another slot." }, 409, headers);
  let client;
  try { client = await db.connect(); } catch { return json({ message: "Booking service is unavailable." }, 503, headers); }
  let googleEventId: string | null = null;
  try {
    await client.query("BEGIN");
    // All websites share one calendar, so bookings are serialised to prevent overlapping meetings.
    await client.query("SELECT pg_advisory_xact_lock(hashtext('cms-bookings'))");
    const overlap = await client.query(
      "SELECT id FROM cms.bookings WHERE status IN ('pending','confirmed') AND starts_at < $2 AND ends_at > $1 LIMIT 1",
      [startsAt, endsAt]);
    if (overlap.rows[0]) {
      await client.query("ROLLBACK");
      return json({ message: "That time has just been booked. Please choose another slot." }, 409, headers);
    }
    const meet = await createMeetEvent({
      summary: `Meeting with ${input.name} · ${site.name}`,
      description: `Website: ${site.name}\nName: ${input.name}\nEmail: ${input.email}\nCompany: ${input.company || "—"}\nAgenda: ${input.agenda || "Not provided"}`,
      attendeeEmail: input.email, start: startsAt, end: endsAt, timezone,
    });
    googleEventId = meet.eventId;
    if (!meet.meetUrl) throw new Error("Google created the event but did not return a Meet link yet. Please retry the booking.");
    const saved = await client.query(
      `INSERT INTO cms.bookings (site_id,name,email,phone,company,agenda,starts_at,ends_at,timezone,status,google_event_id,meet_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'confirmed',$10,$11) RETURNING id`,
      [site.id, input.name, input.email.toLowerCase(), input.phone || null, input.company || null, input.agenda || null, startsAt, endsAt, timezone, meet.eventId, meet.meetUrl]);
    await client.query("COMMIT");
    const dateLabel = new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeZone: timezone }).format(startsAt);
    const timeLabel = new Intl.DateTimeFormat("en-IN", { timeStyle: "short", timeZone: timezone }).format(startsAt);
    let emailSent = false;
    try {
      await sendHtmlEmail({
        to: input.email, site: { key: site.site_key, name: site.name },
        subject: `Your meeting is confirmed · ${site.name}`,
        html: `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#17212b;line-height:1.6"><div style="background:#111c27;color:#fff;padding:28px;border-radius:12px 12px 0 0"><p style="margin:0;color:#b7d879;font-size:12px;letter-spacing:2px">MEETING CONFIRMED</p><h1 style="margin:8px 0 0;font-size:24px">Thanks, ${escapeHtml(input.name)}</h1></div><div style="padding:26px;border:1px solid #e7ebef;border-top:0;border-radius:0 0 12px 12px"><p>Your meeting with ${escapeHtml(site.name)} is confirmed.</p><p><b>Date:</b> ${escapeHtml(dateLabel)}<br><b>Time:</b> ${escapeHtml(timeLabel)} (${escapeHtml(timezone)})<br><b>Duration:</b> ${slotMinutes} minutes</p><p style="margin:24px 0"><a href="${escapeHtml(meet.meetUrl)}" style="background:#b7d879;color:#14202a;text-decoration:none;padding:13px 18px;border-radius:8px;font-weight:bold;display:inline-block">Join Google Meet</a></p><p style="color:#687581;font-size:13px">A calendar invitation has also been sent by Google Calendar.</p></div></div>`,
      });
      emailSent = true;
    } catch (error) { console.error("Booking confirmation email failed:", error); }
    const notify = process.env.ADMIN_NOTIFY_EMAIL;
    if (notify) {
      try {
        await sendHtmlEmail({
          to: notify, replyTo: input.email, site: { key: site.site_key, name: site.name },
          subject: `New meeting booked · ${site.name} · ${dateLabel}`,
          html: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#17212b"><h2>New meeting booked</h2><p><b>Website:</b> ${escapeHtml(site.name)}</p><p><b>When:</b> ${escapeHtml(dateLabel)}, ${escapeHtml(timeLabel)} (${escapeHtml(timezone)})</p><p><b>Name:</b> ${escapeHtml(input.name)}</p><p><b>Email:</b> ${escapeHtml(input.email)}</p><p><b>Phone:</b> ${escapeHtml(input.phone || "—")}</p><p><b>Company:</b> ${escapeHtml(input.company || "—")}</p><p><b>Agenda:</b><br>${escapeHtml(input.agenda || "—").replace(/\n/g, "<br>")}</p><p><a href="${escapeHtml(meet.meetUrl)}">Join Google Meet</a></p></div>`,
        });
      } catch (error) { console.error("Booking notification email failed:", error); }
    }
    return json({ success: true, bookingId: saved.rows[0].id, meetUrl: meet.meetUrl, emailSent, message: "Your meeting is confirmed." }, 201, headers);
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    if (googleEventId) { try { await deleteCalendarEvent(googleEventId); } catch (cleanupError) { console.error("Could not remove orphaned Calendar event:", cleanupError); } }
    console.error("Booking creation failed:", error);
    return json({ message: "Could not create this meeting. Please try again." }, 503, headers);
  } finally {
    client.release();
  }
}
