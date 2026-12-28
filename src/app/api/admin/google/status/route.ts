import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { json } from "@/lib/http";

export async function GET() {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const result = await query("SELECT key FROM cms.integrations WHERE key='google_refresh_token' LIMIT 1");
  return json({ connected: Boolean(result.rows[0]), configured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REDIRECT_URI) });
}
