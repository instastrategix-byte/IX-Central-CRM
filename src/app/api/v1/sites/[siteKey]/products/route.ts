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
    `SELECT id,title,slug,retailer,category,description,image_url,affiliate_url,price,currency,cta_label,is_featured
     FROM cms.products WHERE site_id=$1 AND status='published' AND ($2::text IS NULL OR category=$2)
     ORDER BY is_featured DESC,created_at DESC LIMIT 250`, [site.id, category]);
  return json({ data: result.rows }, 200, publicCorsHeaders(origin));
}
