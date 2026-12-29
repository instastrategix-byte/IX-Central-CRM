import { query } from "@/lib/db";
import { publicGet, publicOptions, VISIBLE_BLOG } from "@/lib/public-api";

export const OPTIONS = publicOptions;

export const GET = publicGet("Website not found.", async ({ site }) => ({
  data: (await query(`SELECT b.category AS name,COUNT(*)::int AS count FROM cms.blogs b WHERE b.site_id=$1 AND ${VISIBLE_BLOG} AND b.category<>'' GROUP BY b.category ORDER BY b.category`, [site.id])).rows,
}));
