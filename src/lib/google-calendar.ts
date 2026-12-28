import { google } from "googleapis";
import { randomUUID } from "node:crypto";
import { query } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";

export function googleOAuthClient() {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  const redirect = process.env.GOOGLE_REDIRECT_URI;
  if (!id || !secret || !redirect) throw new Error("Google OAuth environment variables are not configured.");
  return new google.auth.OAuth2(id, secret, redirect);
}

export async function getCalendarClient() {
  const stored = await query<{ encrypted_value: string }>("SELECT encrypted_value FROM cms.integrations WHERE key = 'google_refresh_token' LIMIT 1");
  const encrypted = stored.rows[0]?.encrypted_value;
  if (!encrypted) throw new Error("Google Calendar is not connected yet.");
  const client = googleOAuthClient();
  client.setCredentials({ refresh_token: decryptSecret(encrypted) });
  return google.calendar({ version: "v3", auth: client });
}

function getMeetUrl(event: { hangoutLink?: string | null; conferenceData?: { entryPoints?: Array<{ entryPointType?: string | null; uri?: string | null }> | null } | null }) {
  return event.hangoutLink || event.conferenceData?.entryPoints?.find((point) => point.entryPointType === "video")?.uri || null;
}

export async function createMeetEvent(input: {
  summary: string; description: string; attendeeEmail: string; start: Date; end: Date; timezone: string;
}) {
  const calendar = await getCalendarClient();
  const response = await calendar.events.insert({
    calendarId: process.env.GOOGLE_CALENDAR_ID || "primary",
    conferenceDataVersion: 1,
    sendUpdates: "all",
    requestBody: {
      summary: input.summary,
      description: input.description,
      start: { dateTime: input.start.toISOString(), timeZone: input.timezone },
      end: { dateTime: input.end.toISOString(), timeZone: input.timezone },
      attendees: [{ email: input.attendeeEmail }],
      conferenceData: {
        createRequest: {
          requestId: randomUUID(),
          conferenceSolutionKey: { type: "hangoutsMeet" },
        },
      },
    },
  });
  const eventId = response.data.id || null;
  let meetUrl = getMeetUrl(response.data);
  // Google can generate the conference asynchronously. Re-read the event briefly before returning.
  for (let attempt = 0; !meetUrl && eventId && attempt < 3; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 900));
    const refreshed = await calendar.events.get({ calendarId: process.env.GOOGLE_CALENDAR_ID || "primary", eventId });
    meetUrl = getMeetUrl(refreshed.data);
  }
  return { eventId, meetUrl };
}

export async function deleteCalendarEvent(eventId: string) {
  const calendar = await getCalendarClient();
  await calendar.events.delete({ calendarId: process.env.GOOGLE_CALENDAR_ID || "primary", eventId, sendUpdates: "all" });
}

export async function getBusyIntervals(start: Date, end: Date) {
  const calendar = await getCalendarClient();
  const response = await calendar.freebusy.query({
    requestBody: {
      timeMin: start.toISOString(),
      timeMax: end.toISOString(),
      items: [{ id: process.env.GOOGLE_CALENDAR_ID || "primary" }],
    },
  });
  const calendarId = process.env.GOOGLE_CALENDAR_ID || "primary";
  return response.data.calendars?.[calendarId]?.busy || [];
}
