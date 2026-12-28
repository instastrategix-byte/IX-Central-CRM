import { query } from "@/lib/db";
import { getBusyIntervals } from "@/lib/google-calendar";

export type Interval = { start: Date; end: Date };

export async function isGoogleConnected() {
  return Boolean((await query("SELECT 1 FROM cms.integrations WHERE key='google_refresh_token'")).rows[0]);
}

/** Saved meetings plus Google busy times. If Google can't be read, saved meetings still count and booking stays possible. */
export async function takenTimes(from: Date, to: Date): Promise<Interval[]> {
  const [booked, google] = await Promise.all([
    query<Interval>(`SELECT starts_at AS "start",ends_at AS "end" FROM cms.bookings WHERE status IN ('pending','confirmed') AND ends_at>$1 AND starts_at<$2`, [from, to]),
    isGoogleConnected().then((connected) => connected ? getBusyIntervals(from, to) : []).catch((error: unknown) => {
      console.error("Google busy times are unavailable:", error);
      return [];
    }),
  ]);
  return [...booked.rows, ...google.flatMap((busy) => busy.start && busy.end ? [{ start: new Date(busy.start), end: new Date(busy.end) }] : [])];
}

export const isFree = (start: Date, end: Date, taken: Interval[]) => !taken.some((busy) => start < busy.end && end > busy.start);
