import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { json } from "@/lib/http";

export async function GET(request: Request) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const params = new URL(request.url).searchParams;
  const siteKey = params.get("site") || null;
  const status = params.get("status") || null;
  const search = params.get("search") || "";
  const result = await query(
    `SELECT l.id,l.reference,l.name,l.first_name,l.last_name,l.email,l.phone,l.company,l.industry,l.role,l.services,l.budget_range,l.timeline,l.message,l.source_page,l.status,l.created_at,l.last_replied_at,
            s.site_key,s.name AS site_name
     FROM cms.leads l JOIN cms.sites s ON s.id=l.site_id
     WHERE ($1::text IS NULL OR s.site_key=$1) AND ($2::text IS NULL OR l.status=$2)
       AND ($3='' OR l.name ILIKE '%'||$3||'%' OR l.email ILIKE '%'||$3||'%' OR l.company ILIKE '%'||$3||'%' OR l.reference ILIKE '%'||$3||'%')
     ORDER BY l.created_at DESC LIMIT 300`, [siteKey, status, search]);
  return json({ data: result.rows });
}
