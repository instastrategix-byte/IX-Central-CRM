import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { isUuid, json } from "@/lib/http";

const schema = z.object({ siteKey: z.string().optional().nullable(), name: z.string().min(2).max(160), subject: z.string().min(2).max(255), htmlBody: z.string().min(1), status: z.enum(["draft", "active"]).default("draft") });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const { id } = await params;
  if (!isUuid(id)) return json({ message: "Record not found." }, 404);
  try {
    const body = schema.parse(await request.json());
    const site = body.siteKey ? await query<{ id: string }>("SELECT id FROM cms.sites WHERE site_key=$1", [body.siteKey]) : null;
    if (body.siteKey && !site?.rows[0]) return json({ message: "Website not found." }, 404);
    const result = await query("UPDATE cms.email_templates SET site_id=$1,name=$2,subject=$3,html_body=$4,status=$5,updated_at=NOW() WHERE id=$6 RETURNING *", [site?.rows[0]?.id || null, body.name, body.subject, body.htmlBody, body.status, id]);
    return result.rows[0] ? json({ data: result.rows[0] }) : json({ message: "Template not found." }, 404);
  } catch (error) {
    if (error instanceof z.ZodError) return json({ message: "Invalid template details." }, 422);
    console.error("Could not update the template.", error);
    return json({ message: "Could not update the template." }, 500);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const { id } = await params;
  if (!isUuid(id)) return json({ message: "Record not found." }, 404);
  const result = await query("DELETE FROM cms.email_templates WHERE id=$1 RETURNING id", [id]);
  return result.rowCount ? json({ success: true }) : json({ message: "Template not found." }, 404);
}
