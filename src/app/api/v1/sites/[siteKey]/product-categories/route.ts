import { query } from "@/lib/db";
import { publicGet, publicOptions } from "@/lib/public-api";

export const OPTIONS = publicOptions;

export const GET = publicGet("Website not found.", async ({ site }) => ({
  data: (await query("SELECT category AS name,COUNT(*)::int AS count FROM cms.products WHERE site_id=$1 AND status='published' AND category<>'' GROUP BY category ORDER BY category", [site.id])).rows,
}));
