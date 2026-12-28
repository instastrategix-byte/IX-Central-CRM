import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { getSite, hitRateLimit } from "@/lib/http";

/*
 * The API that the websites' servers already use: /api/leads, /api/partner-applications, /api/bookings (with a key)
 * and /api/posts, /api/products, /api/partners (public). Its paths and response shapes must not change.
 * Browser code uses /api/v1/sites/{siteKey} instead.
 */

const SITE_KEYS = ["ibool", "instastrategix", "elvora"] as const;

export function fail(status: number, error: string, extra: object = {}) {
  return Response.json({ error, ...extra }, { status, headers: { "Access-Control-Allow-Origin": "*" } });
}

export function publicJson(data: unknown, cache = "public, max-age=0, s-maxage=60, stale-while-revalidate=300") {
  return Response.json(data, { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": cache } });
}

const digest = (value: string) => createHash("sha256").update(value).digest();

async function activeSite(key: string) {
  const site = await getSite(key);
  return site?.is_active ? { id: site.id, key: site.site_key, name: site.name } : null;
}

/** The key decides the website, so one website can never submit as another. */
export async function siteFromKey(request: Request) {
  const key = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!key) return null;
  const match = SITE_KEYS.find((site) => {
    const expected = process.env[`LEADS_API_KEY_${site.toUpperCase()}`];
    return expected ? timingSafeEqual(digest(key), digest(expected)) : false;
  });
  return match ? activeSite(match) : null;
}

export async function siteFromQuery(request: Request) {
  const key = new URL(request.url).searchParams.get("site");
  return key === "ibool" || key === "instastrategix" ? activeSite(key) : null;
}

const optionalText = (max: number) => z.string().trim().max(max).nullish().transform((value) => value || null);
export const person = {
  name: z.string().trim().min(1).max(200),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email()),
  company: optionalText(200),
  phone: optionalText(40),
  clientIp: z.string().max(100).nullish(),
};
export { optionalText };

export async function readSubmission<Schema extends z.ZodType>(request: Request, schema: Schema): Promise<z.output<Schema> | Response> {
  const body = await request.text();
  if (body.length > 40_000) return fail(413, "Submission is too large");
  let data: unknown;
  try { data = JSON.parse(body); } catch { return fail(400, "Body must be JSON"); }
  const parsed = schema.safeParse(data);
  if (parsed.success) return parsed.data;
  return fail(400, "Invalid submission", { fields: [...new Set(parsed.error.issues.map((issue) => String(issue.path[0] ?? "body")))] });
}

/** At most 5 submissions an hour from one email address and 10 from one visitor. */
export async function allowSubmission(form: string, input: { email: string; clientIp?: string | null }) {
  const hash = (value: string) => digest(value).toString("hex");
  const allowed = await Promise.all([
    hitRateLimit(`${form}:email:${hash(input.email)}`, 5, 3600),
    input.clientIp ? hitRateLimit(`${form}:ip:${hash(input.clientIp)}`, 10, 3600) : true,
  ]);
  return allowed.every(Boolean);
}
