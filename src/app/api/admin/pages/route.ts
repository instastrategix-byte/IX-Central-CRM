import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { json, pageSlug } from "@/lib/http";

const schema = z.object({
  siteKey: z.string().min(1), title: z.string().min(2).max(255), slug: z.string().optional(),
  pageData: z.record(z.string(), z.unknown()).default({}), metaTitle: z.string().max(255).optional(),
  metaDescription: z.string().max(320).optional(), isPublished: z.boolean().default(false),
});

export async function GET(request: Request) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const siteKey = new URL(request.url).searchParams.get("site") || null;
  const result = await query(
    `SELECT p.*,s.site_key,s.name AS site_name FROM cms.cms_pages p JOIN cms.sites s ON s.id=p.site_id
     WHERE ($1::text IS NULL OR s.site_key=$1) ORDER BY p.updated_at DESC`, [siteKey]);
  return json({ data: result.rows });
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  try {
    const body = schema.parse(await request.json());
    const site = await query<{ id: string }>("SELECT id FROM cms.sites WHERE site_key=$1", [body.siteKey]);
    if (!site.rows[0]) return json({ message: "Website not found." }, 404);
    const result = await query(
      `INSERT INTO cms.cms_pages (site_id,slug,title,page_data,meta_title,meta_description,is_published)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [site.rows[0].id, pageSlug(body.slug || body.title), body.title, JSON.stringify(body.pageData), body.metaTitle || null, body.metaDescription || null, body.isPublished],
    );
    return json({ data: result.rows[0] }, 201);
  } catch (error) {
    if (error instanceof z.ZodError) return json({ message: "Please check the page fields.", errors: error.issues }, 422);
    if ((error as { code?: string }).code === "23505") return json({ message: "This page slug already exists for that website." }, 409);
    console.error("Could not save the page.", error);
    return json({ message: "Could not save the page." }, 500);
  }
}
