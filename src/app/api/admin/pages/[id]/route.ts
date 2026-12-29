import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { isUuid, json, pageSlug } from "@/lib/http";

const schema = z.object({
  siteKey: z.string().min(1), title: z.string().min(2).max(255), slug: z.string().optional(),
  pageData: z.record(z.string(), z.unknown()).default({}), metaTitle: z.string().max(255).optional(),
  metaDescription: z.string().max(320).optional(), isPublished: z.boolean().default(false),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const { id } = await params;
  if (!isUuid(id)) return json({ message: "Record not found." }, 404);
  try {
    const body = schema.parse(await request.json());
    const site = await query<{ id: string }>("SELECT id FROM cms.sites WHERE site_key=$1", [body.siteKey]);
    if (!site.rows[0]) return json({ message: "Website not found." }, 404);
    const result = await query(
      `UPDATE cms.cms_pages SET site_id=$1,slug=$2,title=$3,page_data=$4,meta_title=$5,meta_description=$6,is_published=$7,updated_at=NOW() WHERE id=$8 RETURNING *`,
      [site.rows[0].id, pageSlug(body.slug || body.title), body.title, JSON.stringify(body.pageData), body.metaTitle || null, body.metaDescription || null, body.isPublished, id],
    );
    if (!result.rows[0]) return json({ message: "Page not found." }, 404);
    return json({ data: result.rows[0] });
  } catch (error) {
    if (error instanceof z.ZodError) return json({ message: "Please check the page fields.", errors: error.issues }, 422);
    if ((error as { code?: string }).code === "23505") return json({ message: "This page slug already exists for that website." }, 409);
    console.error("Could not update the page.", error);
    return json({ message: "Could not update the page." }, 500);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const { id } = await params;
  if (!isUuid(id)) return json({ message: "Record not found." }, 404);
  const result = await query("DELETE FROM cms.cms_pages WHERE id=$1 RETURNING id", [id]);
  return result.rowCount ? json({ success: true }) : json({ message: "Page not found." }, 404);
}
