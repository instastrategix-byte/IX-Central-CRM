/** The booking rules shown on instastrategix.vercel.app/talk-to-sales. India has no daylight saving, so the offset is fixed. */
export const TEAM_TIME_ZONE = "Asia/Kolkata";
const OFFSET = 330, FIRST_SLOT = 10 * 60, LAST_SLOT = 20 * 60, STEP = 30, NOTICE_HOURS = 12, DAYS_AHEAD = 15;
const MINUTE = 60_000, DAY = 24 * 60 * MINUTE;

export const MEETING_TYPES = {
  discovery: { name: "Discovery call", minutes: 30 },
  proposal: { name: "Pricing & scope review", minutes: 30 },
  "ai-automation": { name: "AI automation consultation", minutes: 45 },
} as const;
export type MeetingType = keyof typeof MEETING_TYPES;

/** Every start time the rules allow (Monday to Friday, next 15 open days), before removing taken times. */
export function openSlots(now: Date) {
  const earliest = now.getTime() + NOTICE_HOURS * 60 * MINUTE;
  const teamNow = now.getTime() + OFFSET * MINUTE;
  const today = teamNow - (teamNow % DAY);
  const slots: Date[] = [];
  for (let day = 0, openDays = 0; openDays < DAYS_AHEAD; day += 1) {
    const midnight = today + day * DAY;
    if ([0, 6].includes(new Date(midnight).getUTCDay())) continue;
    let added = false;
    for (let minute = FIRST_SLOT; minute <= LAST_SLOT; minute += STEP) {
      const start = midnight + (minute - OFFSET) * MINUTE;
      if (start < earliest) continue;
      slots.push(new Date(start));
      added = true;
    }
    if (added) openDays += 1;
  }
  return slots;
}

export const endOf = (start: Date, type: MeetingType) => new Date(start.getTime() + MEETING_TYPES[type].minutes * MINUTE);
