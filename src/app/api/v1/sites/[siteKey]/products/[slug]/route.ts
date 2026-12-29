import { query } from "@/lib/db";
import { publicGet, publicOptions } from "@/lib/public-api";

export const OPTIONS = publicOptions;

export const GET = publicGet<{ siteKey: string; slug: string }>("Product not found.", async ({ site, params }) => {
  const result = await query(
    `SELECT id,title,slug,retailer,category,description,image_url,affiliate_url,price,currency,cta_label,is_featured,updated_at
     FROM cms.products WHERE site_id=$1 AND slug=$2 AND status='published' LIMIT 1`, [site.id, params.slug]);
  return result.rows[0] ? { data: result.rows[0] } : null;
});
