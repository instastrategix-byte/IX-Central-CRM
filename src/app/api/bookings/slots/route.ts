import { endOf, MEETING_TYPES, openSlots, TEAM_TIME_ZONE, type MeetingType } from "@/lib/booking-slots";
import { fail, publicJson } from "@/lib/server-api";
import { isFree, takenTimes } from "@/lib/server-bookings";

/** Free start times for one meeting type, in UTC. */
export async function GET(request: Request) {
  const value = new URL(request.url).searchParams.get("type") ?? "";
  if (!Object.hasOwn(MEETING_TYPES, value)) return fail(400, `Add ?type= with one of: ${Object.keys(MEETING_TYPES).join(", ")}`);
  const type = value as MeetingType;
  const slots = openSlots(new Date());
  const taken = await takenTimes(slots[0], endOf(slots[slots.length - 1], type));
  return publicJson({ teamTimeZone: TEAM_TIME_ZONE, minutes: MEETING_TYPES[type].minutes, slots: slots.filter((start) => isFree(start, endOf(start, type), taken)) }, "public, max-age=0, s-maxage=20");
}
