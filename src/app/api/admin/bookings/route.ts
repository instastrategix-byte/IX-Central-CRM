import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { json } from "@/lib/http";

export async function GET(request: Request) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const params = new URL(request.url).searchParams;
  const site = params.get("site") || null;
  const status = params.get("status") || null;
  const result = await query(
    `SELECT b.*,s.site_key,s.name AS site_name FROM cms.bookings b JOIN cms.sites s ON s.id=b.site_id
     WHERE ($1::text IS NULL OR s.site_key=$1) AND ($2::text IS NULL OR b.status=$2)
     ORDER BY b.starts_at DESC LIMIT 250`, [site, status]);
  return json({ data: result.rows });
}
