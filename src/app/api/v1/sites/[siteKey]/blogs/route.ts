import { json, getSite, originAllowed, publicCorsHeaders, optionsResponse } from "@/lib/http";
import { query } from "@/lib/db";

type Context = { params: Promise<{ siteKey: string }> };

export async function OPTIONS(request: Request, { params }: Context) {
  const { siteKey } = await params;
  const site = await getSite(siteKey);
  return site ? optionsResponse(request, site.origin) : json({ message: "Website not found." }, 404);
}

export async function GET(request: Request, { params }: Context) {
  const { siteKey } = await params;
  const site = await getSite(siteKey);
  if (!site || !site.is_active) return json({ message: "Website not found." }, 404);
  const origin = request.headers.get("origin");
  if (origin && !originAllowed(site.origin, origin)) return json({ message: "Origin not allowed." }, 403);
  const category = new URL(request.url).searchParams.get("category");
  const result = await query(
    `SELECT b.id,b.title,b.slug,b.category,b.author,b.excerpt,b.featured_image,b.tags,b.reading_time,b.published_at,b.meta_title,b.meta_description,b.keywords
     FROM cms.blogs b WHERE b.site_id=$1 AND ((b.status='published' AND (b.published_at IS NULL OR b.published_at<=NOW())) OR (b.status='scheduled' AND b.published_at<=NOW()))
     AND ($2::text IS NULL OR b.category=$2) ORDER BY b.published_at DESC NULLS LAST,b.created_at DESC LIMIT 200`, [site.id, category]);
  return json({ data: result.rows }, 200, publicCorsHeaders(origin));
}
