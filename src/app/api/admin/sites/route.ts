import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { json } from "@/lib/http";

export async function GET() {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const result = await query("SELECT id, site_key, name, domain, origin, description, is_active FROM cms.sites ORDER BY name");
  return json({ data: result.rows });
}
