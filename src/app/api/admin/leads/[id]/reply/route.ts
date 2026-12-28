import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { isUuid, json } from "@/lib/http";
import { sendHtmlEmail } from "@/lib/email";
import { leadTokens, renderHtml, renderSubject } from "@/lib/email-tokens";

const schema = z.object({ subject: z.string().min(2).max(255), html: z.string().min(1).max(100000) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const { id } = await params;
  if (!isUuid(id)) return json({ message: "Record not found." }, 404);
  try {
    const body = schema.parse(await request.json());
    const leadResult = await query<{
      id: string; site_id: string; email: string; first_name: string | null; last_name: string | null;
      name: string | null; company: string | null; phone: string | null; message: string | null;
      metadata: Record<string, unknown> | null; site_key: string; site_name: string; site_domain: string;
    }>("SELECT l.id,l.site_id,l.email,l.first_name,l.last_name,l.name,l.company,l.phone,l.message,l.metadata,s.site_key,s.name AS site_name,s.domain AS site_domain FROM cms.leads l JOIN cms.sites s ON s.id=l.site_id WHERE l.id=$1", [id]);
    const lead = leadResult.rows[0];
    if (!lead) return json({ message: "Lead not found." }, 404);
    const values = leadTokens(lead);
    const subject = renderSubject(body.subject, values);
    const html = renderHtml(body.html, values);
    const log = await query<{ id: string }>(
      "INSERT INTO cms.email_logs (site_id,lead_id,to_email,subject,html_body,status) VALUES ($1,$2,$3,$4,$5,'sending') RETURNING id",
      [lead.site_id, lead.id, lead.email, subject, html],
    );
    try {
      const messageId = await sendHtmlEmail({ to: lead.email, subject, html, site: { key: lead.site_key, name: lead.site_name } });
      await query("UPDATE cms.email_logs SET status='sent',provider_message_id=$1,sent_at=NOW() WHERE id=$2", [messageId, log.rows[0].id]);
      await query("UPDATE cms.leads SET last_replied_at=NOW(),status=CASE WHEN status='new' THEN 'contacted' ELSE status END,updated_at=NOW() WHERE id=$1", [id]);
      return json({ success: true, message: "Reply sent successfully." });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Email provider error";
      await query("UPDATE cms.email_logs SET status='failed',error_message=$1 WHERE id=$2", [message.slice(0, 900), log.rows[0].id]);
      return json({ message: "The email could not be sent. Check SMTP settings." }, 502);
    }
  } catch (error) {
    if (error instanceof z.ZodError) return json({ message: "Add a subject and HTML email body." }, 422);
    console.error("Could not send reply.", error);
    return json({ message: "Could not send reply." }, 500);
  }
}
