import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { json } from "@/lib/http";

const schema = z.object({ siteKey: z.string().optional().nullable(), name: z.string().min(2).max(160), subject: z.string().min(2).max(255), htmlBody: z.string().min(1), status: z.enum(["draft", "active"]).default("draft") });

export async function GET() {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const result = await query("SELECT t.*,s.site_key,s.name AS site_name FROM cms.email_templates t LEFT JOIN cms.sites s ON s.id=t.site_id ORDER BY t.updated_at DESC");
  return json({ data: result.rows });
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  try {
    const body = schema.parse(await request.json());
    const site = body.siteKey ? await query<{ id: string }>("SELECT id FROM cms.sites WHERE site_key=$1", [body.siteKey]) : null;
    if (body.siteKey && !site?.rows[0]) return json({ message: "Website not found." }, 404);
    const result = await query("INSERT INTO cms.email_templates (site_id,name,subject,html_body,status) VALUES ($1,$2,$3,$4,$5) RETURNING *", [site?.rows[0]?.id || null, body.name, body.subject, body.htmlBody, body.status]);
    return json({ data: result.rows[0] }, 201);
  } catch (error) {
    if (error instanceof z.ZodError) return json({ message: "Please provide the template name, subject and HTML body." }, 422);
    console.error("Could not save the email template.", error);
    return json({ message: "Could not save the email template." }, 500);
  }
}
