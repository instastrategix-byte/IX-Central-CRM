import { createHash, randomBytes } from "node:crypto";
import { query } from "@/lib/db";
import { escapeHtml, sendHtmlEmail, type MailSite } from "@/lib/email";

export type LeadAlert = {
  reference: string; name: string; email: string; phone?: string | null; company?: string | null;
  services?: string[]; message: string; details?: Record<string, string>;
};

/** Emails the administrator about a stored enquiry. A mail problem never fails the visitor's submission. */
export async function notifyNewLead(site: MailSite, lead: LeadAlert) {
  const notify = process.env.ADMIN_NOTIFY_EMAIL;
  if (!notify) return;
  const rows: [string, string][] = [
    ["Website", site.name], ["Name", lead.name], ["Email", lead.email], ["Phone", lead.phone || "—"], ["Company", lead.company || "—"],
    ["Services", (lead.services || []).join(", ") || "—"], ...Object.entries(lead.details || {}),
  ];
  try {
    await sendHtmlEmail({
      to: notify, replyTo: lead.email, site,
      subject: `New website enquiry · ${site.name} · ${lead.reference}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#17212b"><h2>New enquiry received</h2>${rows.map(([label, value]) => `<p><b>${escapeHtml(label)}:</b> ${escapeHtml(value)}</p>`).join("")}<p><b>Message:</b><br>${escapeHtml(lead.message).replace(/\n/g, "<br>")}</p><p>Reference: ${escapeHtml(lead.reference)}</p></div>`,
    });
  } catch (error) { console.error("Lead notification email failed:", error); }
}

export type ServerLead = {
  name: string; email: string; company: string | null; phone: string | null; message: string; page: string | null;
  details: Record<string, string>; clientIp?: string | null;
};

/** Stores an enquiry sent by a website's server and returns its reference. A repeat within 10 minutes is not stored twice. */
export async function saveServerLead(site: MailSite & { id: string }, lead: ServerLead) {
  const duplicate = await query<{ reference: string }>(
    "SELECT reference FROM cms.leads WHERE site_id=$1 AND email=$2 AND COALESCE(message,'')=$3 AND created_at > NOW()-INTERVAL '10 minutes' LIMIT 1",
    [site.id, lead.email, lead.message]);
  if (duplicate.rows[0]) return duplicate.rows[0].reference;
  const reference = `IX-${randomBytes(5).toString("hex").toUpperCase()}`;
  const [first, ...rest] = lead.name.split(/\s+/);
  await query(
    `INSERT INTO cms.leads (site_id,reference,first_name,last_name,name,email,phone,company,message,source_page,metadata,ip_hash)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12)`,
    [site.id, reference, first.slice(0, 120), rest.join(" ").slice(0, 120) || null, lead.name, lead.email, lead.phone, lead.company, lead.message, lead.page,
      JSON.stringify({ details: lead.details }), lead.clientIp ? createHash("sha256").update(lead.clientIp).digest("hex") : null]);
  await notifyNewLead(site, { ...lead, reference });
  return reference;
}
