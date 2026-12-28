import { json, getSite, originAllowed, publicCorsHeaders, optionsResponse } from "@/lib/http";
import { query } from "@/lib/db";

type Context = { params: Promise<{ siteKey: string; slug: string }> };

export async function OPTIONS(request: Request, { params }: Context) {
  const { siteKey } = await params;
  const site = await getSite(siteKey);
  return site ? optionsResponse(request, site.origin) : json({ message: "Website not found." }, 404);
}

export async function GET(request: Request, { params }: Context) {
  const { siteKey, slug } = await params;
  const site = await getSite(siteKey);
  if (!site || !site.is_active) return json({ message: "Website not found." }, 404);
  const origin = request.headers.get("origin");
  if (origin && !originAllowed(site.origin, origin)) return json({ message: "Origin not allowed." }, 403);
  const result = await query(
    `SELECT id,title,slug,category,author,excerpt,content,featured_image,tags,faqs,reading_time,published_at,meta_title,meta_description,keywords
     FROM cms.blogs WHERE site_id=$1 AND slug=$2 AND ((status='published' AND (published_at IS NULL OR published_at<=NOW())) OR (status='scheduled' AND published_at<=NOW())) LIMIT 1`, [site.id, slug]);
  return result.rows[0] ? json({ data: result.rows[0] }, 200, publicCorsHeaders(origin)) : json({ message: "Blog post not found." }, 404, publicCorsHeaders(origin));
}
