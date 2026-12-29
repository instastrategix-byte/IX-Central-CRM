import { NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";

export function json(data: unknown, status = 200, headers?: HeadersInit) {
  return NextResponse.json(data, { status, headers });
}

/** Only http(s) links are accepted, so "javascript:" URLs can never be stored and rendered. */
export const httpUrl = z.url({ protocol: /^https?$/ });

export function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export async function getSite(siteKey: string) {
  const result = await query<{ id: string; site_key: string; name: string; domain: string; origin: string; is_active: boolean }>(
    "SELECT id, site_key, name, domain, origin, is_active FROM cms.sites WHERE site_key = $1 LIMIT 1",
    [siteKey],
  );
  return result.rows[0] ?? null;
}

export function originAllowed(siteOrigin: string, requestOrigin: string | null) {
  if (!requestOrigin) return false;
  const extras = (process.env.CMS_EXTRA_ALLOWED_ORIGINS || "").split(",").map((v) => v.trim()).filter(Boolean);
  return [siteOrigin, ...extras].includes(requestOrigin);
}

export function publicCorsHeaders(origin: string | null) {
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept",
    "Vary": "Origin",
  };
  if (origin) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

export function optionsResponse(request: Request, siteOrigin: string) {
  const origin = request.headers.get("origin");
  if (!originAllowed(siteOrigin, origin)) return json({ success: false, message: "Origin not allowed." }, 403);
  return new NextResponse(null, { status: 204, headers: publicCorsHeaders(origin) });
}

export async function hitRateLimit(key: string, maxHits = 5, windowSeconds = 60) {
  const result = await query<{ hits: number }>(
    `INSERT INTO cms.api_rate_limits (key, hits, window_start)
     VALUES ($1, 1, NOW())
     ON CONFLICT (key) DO UPDATE SET
       hits = CASE WHEN api_rate_limits.window_start < NOW() - make_interval(secs => $2::int) THEN 1 ELSE api_rate_limits.hits + 1 END,
       window_start = CASE WHEN api_rate_limits.window_start < NOW() - make_interval(secs => $2::int) THEN NOW() ELSE api_rate_limits.window_start END
     RETURNING hits`,
    [key, windowSeconds],
  );
  return Number(result.rows[0]?.hits ?? maxHits + 1) <= maxHits;
}

export function clientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}

export function slugify(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 200);
}

/** Page slugs may be nested, for example "services/seo". */
export function pageSlug(value: string) {
  return value.split("/").map(slugify).filter(Boolean).join("/").slice(0, 180);
}
