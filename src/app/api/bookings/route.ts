import { z } from "zod";
import { endOf, MEETING_TYPES, openSlots, type MeetingType } from "@/lib/booking-slots";
import { db, query } from "@/lib/db";
import { escapeHtml, sendHtmlEmail } from "@/lib/email";
import { createMeetEvent } from "@/lib/google-calendar";
import { allowSubmission, fail, optionalText, person, readSubmission, siteFromKey } from "@/lib/server-api";
import { isFree, isGoogleConnected, takenTimes } from "@/lib/server-bookings";

const isTimeZone = (value: string) => { try { new Intl.DateTimeFormat("en", { timeZone: value }); return true; } catch { return false; } };

const schema = z.object({
  ...person,
  meetingType: z.enum(Object.keys(MEETING_TYPES) as [MeetingType, ...MeetingType[]]),
  start: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  timeZone: z.string().max(64).refine(isTimeZone),
  service: optionalText(200),
  notes: optionalText(2000),
});
type Input = z.output<typeof schema>;

/** Saves the meeting as pending, or returns null when the time is not free. */
async function reserve(siteId: string, input: Input, end: Date, agenda: string) {
  if (!openSlots(new Date()).some((slot) => slot.getTime() === input.start.getTime())) return null;
  if (!isFree(input.start, end, await takenTimes(input.start, end))) return null;
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('cms-bookings'))");
    const saved = await client.query<{ id: string }>(
      `INSERT INTO cms.bookings (site_id,name,email,phone,company,agenda,starts_at,ends_at,timezone,status)
       SELECT $1,$2,$3,$4,$5,$6,$7::timestamptz,$8::timestamptz,$9,'pending'
       WHERE NOT EXISTS (SELECT 1 FROM cms.bookings WHERE status IN ('pending','confirmed') AND starts_at<$8::timestamptz AND ends_at>$7::timestamptz) RETURNING id`,
      [siteId, input.name, input.email, input.phone, input.company, agenda, input.start, end, input.timeZone]);
    await client.query("COMMIT");
    return saved.rows[0]?.id ?? null;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally { client.release(); }
}

/** Called by the Instastrategix server. The meeting is saved first, so a Google or email problem never loses it. */
export async function POST(request: Request) {
  try {
    const site = await siteFromKey(request);
    if (site?.key !== "instastrategix") return fail(401, "Invalid API key");
    const input = await readSubmission(request, schema);
    if (input instanceof Response) return input;
    if (!(await allowSubmission("booking", input))) return fail(429, "Too many submissions");
    const type = MEETING_TYPES[input.meetingType];
    const end = endOf(input.start, input.meetingType);
    const agenda = [type.name, input.service && `Topic: ${input.service}`, input.notes].filter(Boolean).join("\n");
    const id = await reserve(site.id, input, end, agenda);
    if (!id) return fail(409, "slot_unavailable");

    let meetUrl: string | null = null;
    try {
      if (await isGoogleConnected()) {
        const event = await createMeetEvent({ summary: `${type.name}: ${input.name} · ${site.name}`, description: `${agenda}\nCompany: ${input.company || "—"}`, attendeeEmail: input.email, start: input.start, end, timezone: input.timeZone });
        meetUrl = event.meetUrl;
        await query("UPDATE cms.bookings SET google_event_id=$1,meet_url=$2,status=CASE WHEN $2::text IS NULL THEN 'pending' ELSE 'confirmed' END,updated_at=NOW() WHERE id=$3", [event.eventId, meetUrl, id]);
      }
    } catch (error) { console.error(`Booking ${id} has no meeting link:`, error); }

    const when = (zone: string) => `${new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeStyle: "short", timeZone: zone }).format(input.start)} (${zone})`;
    const send = async (label: string, message: Parameters<typeof sendHtmlEmail>[0]) => { try { await sendHtmlEmail(message); } catch (error) { console.error(`${label} email failed for booking ${id}:`, error); } };
    const notify = process.env.ADMIN_NOTIFY_EMAIL;
    const link = meetUrl ? `<p><a href="${escapeHtml(meetUrl)}">Join Google Meet</a></p>` : "";
    await Promise.all([
      meetUrl && send("Confirmation", { to: input.email, site, subject: `Your meeting is confirmed · ${site.name}`, html: `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#17212b;line-height:1.6"><h2>Thanks, ${escapeHtml(input.name)}</h2><p>Your ${escapeHtml(type.name)} is confirmed for ${escapeHtml(when(input.timeZone))}.</p>${link}</div>` }),
      notify && send("Notification", { to: notify, replyTo: input.email, site, subject: `New meeting ${meetUrl ? "booked" : "waiting for your confirmation"} · ${site.name}`, html: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#17212b"><h2>New meeting</h2><p><b>When:</b> ${escapeHtml(when("Asia/Kolkata"))}</p><p><b>Name:</b> ${escapeHtml(input.name)}</p><p><b>Email:</b> ${escapeHtml(input.email)}</p><p><b>Company:</b> ${escapeHtml(input.company || "—")}</p><p><b>Details:</b><br>${escapeHtml(agenda).replace(/\n/g, "<br>")}</p>${link || "<p><b>No meeting link was created.</b> Send the visitor a link yourself.</p>"}</div>` }),
    ]);
    return Response.json({ id, status: meetUrl ? "confirmed" : "pending", meetUrl }, { status: 201 });
  } catch (error) {
    console.error("Booking could not be saved:", error);
    return fail(500, "Could not save the booking");
  }
}
