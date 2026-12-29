import { query } from "@/lib/db";
import { publicGet, publicOptions, VISIBLE_BLOG } from "@/lib/public-api";

export const OPTIONS = publicOptions;

export const GET = publicGet<{ siteKey: string; slug: string }>("Blog post not found.", async ({ site, params }) => {
  const result = await query(
    `SELECT b.id,b.title,b.slug,b.category,b.author,b.excerpt,b.content,b.featured_image,b.tags,b.faqs,b.reading_time,b.published_at,b.updated_at,b.meta_title,b.meta_description,b.keywords
     FROM cms.blogs b WHERE b.site_id=$1 AND b.slug=$2 AND ${VISIBLE_BLOG} LIMIT 1`, [site.id, params.slug]);
  return result.rows[0] ? { data: result.rows[0] } : null;
});
