import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { json, slugify, httpUrl } from "@/lib/http";

const schema = z.object({
  siteKey: z.string().min(1), title: z.string().min(2).max(255), slug: z.string().optional(), category: z.string().max(120).optional(),
  author: z.string().max(160).optional(), excerpt: z.string().max(4000).optional(), content: z.string().optional(),
  featuredImage: httpUrl.optional().or(z.literal("")), tags: z.array(z.string()).default([]),
  status: z.enum(["draft", "published", "scheduled"]).default("draft"), publishedAt: z.iso.datetime({ offset: true }).optional().nullable().or(z.literal("")),
  metaTitle: z.string().max(255).optional(), metaDescription: z.string().max(320).optional(), keywords: z.string().optional(),
}).refine((v) => v.status !== "scheduled" || Boolean(v.publishedAt), { message: "Choose a publishing date for a scheduled article.", path: ["publishedAt"] });

export async function GET(request: Request) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const url = new URL(request.url);
  const siteKey = url.searchParams.get("site") || null;
  const search = url.searchParams.get("search") || "";
  const status = url.searchParams.get("status") || null;
  const result = await query(
    `SELECT b.*, s.site_key, s.name AS site_name FROM cms.blogs b JOIN cms.sites s ON s.id = b.site_id
     WHERE ($1::text IS NULL OR s.site_key = $1) AND ($2 = '' OR b.title ILIKE '%' || $2 || '%' OR b.slug ILIKE '%' || $2 || '%')
     AND ($3::text IS NULL OR b.status = $3) ORDER BY b.updated_at DESC LIMIT 250`,
    [siteKey, search, status],
  );
  return json({ data: result.rows });
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  try {
    const body = schema.parse(await request.json());
    const site = await query<{ id: string }>("SELECT id FROM cms.sites WHERE site_key = $1", [body.siteKey]);
    if (!site.rows[0]) return json({ message: "Website not found." }, 404);
    const slug = slugify(body.slug || body.title);
    const result = await query(
      `INSERT INTO cms.blogs (site_id, title, slug, category, author, excerpt, content, featured_image, tags, status, published_at, meta_title, meta_description, keywords)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::varchar,CASE WHEN $10::varchar = 'published' THEN LEAST(COALESCE($11::timestamptz, NOW()), NOW()) ELSE $11::timestamptz END,$12,$13,$14)
       RETURNING *`,
      [site.rows[0].id, body.title, slug, body.category || null, body.author || null, body.excerpt || null, body.content || "", body.featuredImage || null, body.tags, body.status, body.publishedAt || null, body.metaTitle || null, body.metaDescription || null, body.keywords || null],
    );
    return json({ data: result.rows[0] }, 201);
  } catch (error) {
    if (error instanceof z.ZodError) return json({ message: error.issues[0]?.path[0] === "publishedAt" ? "Choose a valid publishing date and time." : "Please check the blog fields.", errors: error.issues }, 422);
    if ((error as { code?: string }).code === "23505") return json({ message: "That slug is already in use for this website." }, 409);
    console.error("Could not save the blog post.", error);
    return json({ message: "Could not save the blog post." }, 500);
  }
}
