import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { isUuid, json } from "@/lib/http";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const { id } = await params;
  if (!isUuid(id)) return json({ message: "Record not found." }, 404);
  const [lead, notes, emails] = await Promise.all([
    query("SELECT l.*,s.site_key,s.name AS site_name,s.domain AS site_domain FROM cms.leads l JOIN cms.sites s ON s.id=l.site_id WHERE l.id=$1", [id]),
    query("SELECT n.id,n.body,n.created_at,a.name AS admin_name FROM cms.lead_notes n LEFT JOIN cms.admin_users a ON a.id=n.admin_id WHERE n.lead_id=$1 ORDER BY n.created_at DESC", [id]),
    query("SELECT id,to_email,subject,status,sent_at,created_at,error_message FROM cms.email_logs WHERE lead_id=$1 ORDER BY created_at DESC LIMIT 30", [id]),
  ]);
  if (!lead.rows[0]) return json({ message: "Lead not found." }, 404);
  return json({ data: { ...lead.rows[0], notes: notes.rows, emails: emails.rows } });
}

const schema = z.object({ status: z.enum(["new", "contacted", "qualified", "proposal", "won", "lost", "spam"]).optional(), note: z.string().max(5000).optional() });

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await requireAdmin();
  if (!admin) return json({ message: "Unauthorized" }, 401);
  const { id } = await params;
  if (!isUuid(id)) return json({ message: "Record not found." }, 404);
  try {
    const body = schema.parse(await request.json());
    if (!body.status && !body.note?.trim()) return json({ message: "Provide a status or a note." }, 422);
    const lead = await query("UPDATE cms.leads SET status=COALESCE($1,status),updated_at=NOW() WHERE id=$2 RETURNING id", [body.status || null, id]);
    if (!lead.rowCount) return json({ message: "Lead not found." }, 404);
    if (body.note?.trim()) await query("INSERT INTO cms.lead_notes (lead_id,admin_id,body) VALUES ($1,$2,$3)", [id, admin.id, body.note.trim()]);
    return json({ success: true });
  } catch {
    return json({ message: "Could not update the lead." }, 422);
  }
}
