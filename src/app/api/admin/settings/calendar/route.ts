import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { json } from "@/lib/http";

type BookingConfig = { timezone: string; slotMinutes: number; startHour: number; endHour: number };

const schema = z.object({ siteKey: z.string(), timezone: z.string().min(1), slotMinutes: z.number().int().min(15).max(120), startHour: z.number().int().min(0).max(22), endHour: z.number().int().min(1).max(23) }).refine((v) => v.endHour > v.startHour, { message: "End hour must be later than start hour." });

export async function GET(request: Request) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const params = new URL(request.url).searchParams;
  const siteKey = params.get("site") || "";
  const sites = await query("SELECT site_key, name FROM cms.sites ORDER BY name");
  const site = siteKey ? await query<{ id: string }>("SELECT id FROM cms.sites WHERE site_key=$1", [siteKey]) : null;
  const saved = site?.rows[0] ? await query<{ value: BookingConfig }>("SELECT value FROM cms.site_settings WHERE site_id=$1 AND key='booking_config'", [site.rows[0].id]) : null;
  return json({ sites: sites.rows, settings: { ...defaults, ...(saved?.rows[0]?.value || {}) } });
}

const defaults = {
  timezone: process.env.BOOKING_TIMEZONE || "Asia/Kolkata",
  slotMinutes: Number(process.env.BOOKING_SLOT_MINUTES || 30),
  startHour: Number(process.env.BOOKING_START_HOUR || 10),
  endHour: Number(process.env.BOOKING_END_HOUR || 17),
};

export async function PUT(request: Request) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  try {
    const body = schema.parse(await request.json());
    const site = await query<{ id: string }>("SELECT id FROM cms.sites WHERE site_key=$1", [body.siteKey]);
    if (!site.rows[0]) return json({ message: "Website not found." }, 404);
    const value = { timezone: body.timezone, slotMinutes: body.slotMinutes, startHour: body.startHour, endHour: body.endHour };
    await query(
      `INSERT INTO cms.site_settings (site_id,key,value) VALUES ($1,'booking_config',$2::jsonb)
       ON CONFLICT (site_id,key) DO UPDATE SET value=EXCLUDED.value,updated_at=NOW()`,
      [site.rows[0].id, JSON.stringify(value)],
    );
    return json({ success: true, settings: value });
  } catch (error) {
    if (error instanceof z.ZodError) return json({ message: "Invalid calendar settings.", errors: error.issues }, 422);
    console.error("Could not save calendar settings.", error);
    return json({ message: "Could not save calendar settings." }, 500);
  }
}
