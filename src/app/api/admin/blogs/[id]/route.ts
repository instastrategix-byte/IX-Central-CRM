import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { isUuid, json, slugify, httpUrl } from "@/lib/http";

const schema = z.object({
  siteKey: z.string().min(1), title: z.string().min(2).max(255), slug: z.string().optional(), category: z.string().max(120).optional(),
  author: z.string().max(160).optional(), excerpt: z.string().max(4000).optional(), content: z.string().optional(),
  featuredImage: httpUrl.optional().or(z.literal("")), tags: z.array(z.string()).default([]),
  status: z.enum(["draft", "published", "scheduled"]).default("draft"), publishedAt: z.iso.datetime({ offset: true }).optional().nullable().or(z.literal("")),
  metaTitle: z.string().max(255).optional(), metaDescription: z.string().max(320).optional(), keywords: z.string().optional(),
}).refine((v) => v.status !== "scheduled" || Boolean(v.publishedAt), { message: "Choose a publishing date for a scheduled article.", path: ["publishedAt"] });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const { id } = await params;
  if (!isUuid(id)) return json({ message: "Record not found." }, 404);
  try {
    const body = schema.parse(await request.json());
    const site = await query<{ id: string }>("SELECT id FROM cms.sites WHERE site_key = $1", [body.siteKey]);
    if (!site.rows[0]) return json({ message: "Website not found." }, 404);
    const result = await query(
      `UPDATE cms.blogs SET site_id=$1,title=$2,slug=$3,category=$4,author=$5,excerpt=$6,content=$7,featured_image=$8,tags=$9,status=$10::varchar,
       published_at=CASE WHEN $10::varchar='published' THEN LEAST(COALESCE($11::timestamptz, published_at, NOW()), NOW()) ELSE COALESCE($11::timestamptz, published_at) END,
       meta_title=$12,meta_description=$13,keywords=$14,updated_at=NOW() WHERE id=$15 RETURNING *`,
      [site.rows[0].id, body.title, slugify(body.slug || body.title), body.category || null, body.author || null, body.excerpt || null, body.content || "", body.featuredImage || null, body.tags, body.status, body.publishedAt || null, body.metaTitle || null, body.metaDescription || null, body.keywords || null, id],
    );
    if (!result.rows[0]) return json({ message: "Blog post not found." }, 404);
    return json({ data: result.rows[0] });
  } catch (error) {
    if (error instanceof z.ZodError) return json({ message: error.issues[0]?.path[0] === "publishedAt" ? "Choose a valid publishing date and time." : "Please check the blog fields.", errors: error.issues }, 422);
    if ((error as { code?: string }).code === "23505") return json({ message: "That slug is already in use for this website." }, 409);
    console.error("Could not update the blog post.", error);
    return json({ message: "Could not update the blog post." }, 500);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const { id } = await params;
  if (!isUuid(id)) return json({ message: "Record not found." }, 404);
  const result = await query("DELETE FROM cms.blogs WHERE id = $1 RETURNING id", [id]);
  return result.rowCount ? json({ success: true }) : json({ message: "Blog post not found." }, 404);
}
