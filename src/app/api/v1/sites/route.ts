import { query } from "@/lib/db";
import { json } from "@/lib/http";

/** The websites managed by this CMS. Only public information, so any origin may read it. */
export async function GET() {
  try {
    const result = await query("SELECT site_key,name,domain,origin AS url,description FROM cms.sites WHERE is_active ORDER BY name");
    return json({ data: result.rows }, 200, { "Access-Control-Allow-Origin": "*" });
  } catch (error) {
    console.error("Website list failed:", error);
    return json({ message: "The CMS is temporarily unavailable. Please try again." }, 500, { "Access-Control-Allow-Origin": "*" });
  }
}
