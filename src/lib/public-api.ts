import { getSite, json, optionsResponse, originAllowed, publicCorsHeaders } from "@/lib/http";

/* Shared behaviour of the read endpoints under /api/v1/sites/{siteKey}: website lookup, allowed origins, paging and errors. */

type Site = NonNullable<Awaited<ReturnType<typeof getSite>>>;
type Context<P> = { params: Promise<P> };
type Result = { data: unknown; meta?: object } | null;

class InvalidRequest extends Error {}

/** SQL condition for articles visitors may see. Expects the blogs table to be aliased as "b". */
export const VISIBLE_BLOG = "((b.status='published' AND (b.published_at IS NULL OR b.published_at<=NOW())) OR (b.status='scheduled' AND b.published_at<=NOW()))";

export function publicGet<P extends { siteKey: string }>(
  notFound: string,
  read: (input: { site: Site; params: P; search: URLSearchParams }) => Promise<Result>,
) {
  return async (request: Request, context: Context<P>) => {
    let headers: HeadersInit | undefined;
    try {
      const params = await context.params;
      const site = await getSite(params.siteKey);
      if (!site || !site.is_active) return json({ message: "Website not found." }, 404);
      const origin = request.headers.get("origin");
      if (origin && !originAllowed(site.origin, origin)) return json({ message: "Origin not allowed." }, 403);
      headers = publicCorsHeaders(origin);
      const result = await read({ site, params, search: new URL(request.url).searchParams });
      return result ? json(result, 200, headers) : json({ message: notFound }, 404, headers);
    } catch (error) {
      if (error instanceof InvalidRequest) return json({ message: error.message }, 422, headers);
      console.error("Public API request failed:", error);
      return json({ message: "The CMS is temporarily unavailable. Please try again." }, 500, headers);
    }
  };
}

export async function publicOptions(request: Request, context: Context<{ siteKey: string }>) {
  const { siteKey } = await context.params;
  const site = await getSite(siteKey);
  return site ? optionsResponse(request, site.origin) : json({ message: "Website not found." }, 404);
}

const MAX_PER_PAGE = 200;

/** Reads ?page= and ?per_page=. Without them a list returns its first 200 records. */
export function readPaging(search: URLSearchParams) {
  const whole = (name: string, fallback: number, max: number) => {
    const value = search.get(name);
    if (value === null || value === "") return fallback;
    if (!/^\d{1,6}$/.test(value) || Number(value) < 1 || Number(value) > max) throw new InvalidRequest(`"${name}" must be a whole number from 1 to ${max}.`);
    return Number(value);
  };
  const page = whole("page", 1, 100_000);
  const perPage = whole("per_page", MAX_PER_PAGE, MAX_PER_PAGE);
  return {
    limit: perPage,
    offset: (page - 1) * perPage,
    meta: (total: number) => ({ page, per_page: perPage, total, total_pages: Math.ceil(total / perPage) }),
  };
}

export function readFlag(search: URLSearchParams, name: string) {
  const value = search.get(name);
  if (value === null || value === "") return null;
  if (value !== "true" && value !== "false") throw new InvalidRequest(`"${name}" must be true or false.`);
  return value === "true";
}
