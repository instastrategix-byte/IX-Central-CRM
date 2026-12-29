import { query } from "@/lib/db";
import { publicGet, publicOptions } from "@/lib/public-api";

export const OPTIONS = publicOptions;

export const GET = publicGet("Page not found.", async ({ site }) => ({
  data: (await query("SELECT slug,title,meta_title,meta_description,updated_at FROM cms.cms_pages WHERE site_id=$1 AND is_published ORDER BY title", [site.id])).rows,
}));
