import { query } from "@/lib/db";
import { publicGet, publicOptions, readFlag, readPaging } from "@/lib/public-api";

export const OPTIONS = publicOptions;

export const GET = publicGet("Product not found.", async ({ site, search }) => {
  const paging = readPaging(search);
  const where = `site_id=$1 AND status='published' AND ($2::text IS NULL OR category=$2) AND ($3::boolean IS NULL OR is_featured=$3)
    AND ($4::text IS NULL OR strpos(lower(title||' '||COALESCE(description,'')),lower($4))>0)`;
  const filters = [site.id, search.get("category") || null, readFlag(search, "featured"), search.get("search")?.trim() || null];
  const [rows, total] = await Promise.all([
    query(
      `SELECT id,title,slug,retailer,category,description,image_url,affiliate_url,price,currency,cta_label,is_featured,updated_at
       FROM cms.products WHERE ${where} ORDER BY is_featured DESC,created_at DESC,id LIMIT $5 OFFSET $6`, [...filters, paging.limit, paging.offset]),
    query<{ count: number }>(`SELECT COUNT(*)::int AS count FROM cms.products WHERE ${where}`, filters),
  ]);
  return { data: rows.rows, meta: paging.meta(total.rows[0].count) };
});
