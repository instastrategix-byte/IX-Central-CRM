import { query } from "@/lib/db";
import { publicGet, publicOptions, readPaging, VISIBLE_BLOG } from "@/lib/public-api";

export const OPTIONS = publicOptions;

export const GET = publicGet("Blog post not found.", async ({ site, search }) => {
  const paging = readPaging(search);
  const where = `b.site_id=$1 AND ${VISIBLE_BLOG} AND ($2::text IS NULL OR b.category=$2) AND ($3::text IS NULL OR $3=ANY(b.tags))
    AND ($4::text IS NULL OR strpos(lower(b.title||' '||COALESCE(b.excerpt,'')),lower($4))>0)`;
  const filters = [site.id, search.get("category") || null, search.get("tag") || null, search.get("search")?.trim() || null];
  const [rows, total] = await Promise.all([
    query(
      `SELECT b.id,b.title,b.slug,b.category,b.author,b.excerpt,b.featured_image,b.tags,b.reading_time,b.published_at,b.updated_at,b.meta_title,b.meta_description,b.keywords
       FROM cms.blogs b WHERE ${where} ORDER BY b.published_at DESC NULLS LAST,b.created_at DESC,b.id LIMIT $5 OFFSET $6`, [...filters, paging.limit, paging.offset]),
    query<{ count: number }>(`SELECT COUNT(*)::int AS count FROM cms.blogs b WHERE ${where}`, filters),
  ]);
  return { data: rows.rows, meta: paging.meta(total.rows[0].count) };
});
