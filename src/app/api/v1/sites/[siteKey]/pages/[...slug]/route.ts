import { query } from "@/lib/db";
import { publicGet, publicOptions } from "@/lib/public-api";

export const OPTIONS = publicOptions;

export const GET = publicGet<{ siteKey: string; slug: string[] }>("Page not found.", async ({ site, params }) => {
  const result = await query("SELECT slug,title,page_data,meta_title,meta_description,updated_at FROM cms.cms_pages WHERE site_id=$1 AND slug=$2 AND is_published LIMIT 1", [site.id, params.slug.join("/")]);
  return result.rows[0] ? { data: result.rows[0] } : null;
});
