import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { json, getSite, originAllowed, publicCorsHeaders, optionsResponse, hitRateLimit, clientIp } from "@/lib/http";
import { query } from "@/lib/db";
import { sendHtmlEmail, escapeHtml } from "@/lib/email";

type Context = { params: Promise<{ siteKey: string }> };
const schema = z.object({
  first_name: z.string().max(120).optional(), last_name: z.string().max(120).optional(), name: z.string().max(255).optional(),
  email: z.string().email().max(255).optional(), business_email: z.string().email().max(255).optional(), phone: z.string().max(40).optional(),
  company: z.string().max(255).optional(), company_name: z.string().max(255).optional(), industry: z.string().max(150).optional(), role: z.string().max(150).optional(),
  subject: z.string().max(255).optional(), services: z.array(z.string().max(100)).max(20).optional(), budget_range: z.string().max(100).optional(), timeline: z.string().max(100).optional(),
  message: z.string().max(6000).optional(), primary_objective: z.string().max(6000).optional(), page_url: z.string().max(1000).optional(), source_page: z.string().max(1000).optional(),
  website: z.string().max(200).optional(), honeypot: z.string().max(200).optional(), metadata: z.record(z.string(), z.unknown()).optional(),
}).refine((v) => Boolean(v.email || v.business_email), { message: "A valid email address is required.", path: ["email"] })
  .refine((v) => Boolean(v.name?.trim() || v.first_name?.trim()), { message: "Name is required.", path: ["name"] })
  .refine((v) => Boolean(v.message?.trim() || v.primary_objective?.trim()), { message: "Message is required.", path: ["message"] });

export async function OPTIONS(request: Request, { params }: Context) {
  const { siteKey } = await params;
  const site = await getSite(siteKey);
  return site ? optionsResponse(request, site.origin) : json({ message: "Website not found." }, 404);
}

export async function POST(request: Request, { params }: Context) {
  const { siteKey } = await params;
  const site = await getSite(siteKey);
  if (!site || !site.is_active) return json({ success: false, message: "Website not found." }, 404);
  const origin = request.headers.get("origin");
  if (!origin || !originAllowed(site.origin, origin)) return json({ success: false, message: "Origin not allowed." }, 403);
  const headers = publicCorsHeaders(origin);
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ success: false, message: "Content-Type must be application/json." }, 415, headers);
  const ip = clientIp(request);
  const ipHash = createHash("sha256").update(ip).digest("hex");
  if (!(await hitRateLimit(`contact:${site.id}:${ipHash}`, 5, 60))) return json({ success: false, message: "Too many submissions. Please try again shortly." }, 429, headers);
  let raw: unknown;
  try { raw = await request.json(); } catch { return json({ success: false, message: "Malformed JSON request body." }, 400, headers); }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return json({ success: false, message: "Please check the required contact fields.", errors: parsed.error.flatten().fieldErrors }, 422, headers);
  const body = parsed.data;
  // Honeypot submissions receive a success response but are not stored.
  if (body.website?.trim() || body.honeypot?.trim()) return json({ success: true, message: "Thank you. Your enquiry has been received." }, 201, headers);
  const email = (body.business_email || body.email || "").toLowerCase().trim();
  if (!(await hitRateLimit(`contact-email:${createHash("sha256").update(email).digest("hex")}`, 10, 3600))) return json({ success: false, message: "Too many submissions for this email address." }, 429, headers);
  const firstName = body.first_name?.trim() || body.name?.trim().split(/\s+/)[0] || "";
  const lastName = body.last_name?.trim() || body.name?.trim().split(/\s+/).slice(1).join(" ") || "";
  const name = body.name?.trim() || `${firstName} ${lastName}`.trim();
  const message = (body.message || body.primary_objective || "").trim();
  const duplicate = await query<{ reference: string }>(
    `SELECT reference FROM cms.leads WHERE site_id=$1 AND lower(email)=lower($2) AND COALESCE(message,'')=$3 AND created_at > NOW()-INTERVAL '10 minutes' ORDER BY created_at DESC LIMIT 1`,
    [site.id, email, message]);
  if (duplicate.rows[0]) return json({ success: true, duplicate: true, submission_id: duplicate.rows[0].reference, message: "We have already received this enquiry." }, 200, headers);
  const reference = `IX-${randomBytes(5).toString("hex").toUpperCase()}`;
  try {
    const saved = await query(
      `INSERT INTO cms.leads (site_id,reference,first_name,last_name,name,email,phone,company,industry,role,services,budget_range,timeline,message,source_page,status,metadata,ip_hash)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'new',$16::jsonb,$17) RETURNING id,reference`,
      [site.id, reference, firstName || null, lastName || null, name, email, body.phone || null, body.company || body.company_name || null, body.industry || null, body.role || null, body.services || [], body.budget_range || null, body.timeline || null, message, body.page_url || body.source_page || origin, JSON.stringify({ ...(body.metadata || {}), ...(body.subject?.trim() ? { subject: body.subject.trim() } : {}) }), ipHash]);
    const record = saved.rows[0];
    const notify = process.env.ADMIN_NOTIFY_EMAIL;
    if (notify) {
      try {
        await sendHtmlEmail({
          to: notify, replyTo: email, site: { key: site.site_key, name: site.name },
          subject: `New website enquiry · ${site.name} · ${reference}`,
          html: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#17212b"><h2>New enquiry received</h2><p><b>Website:</b> ${escapeHtml(site.name)}</p><p><b>Name:</b> ${escapeHtml(name)}</p><p><b>Email:</b> ${escapeHtml(email)}</p><p><b>Company:</b> ${escapeHtml(body.company || body.company_name || "—")}</p><p><b>Services:</b> ${escapeHtml((body.services || []).join(", ") || "—")}</p><p><b>Message:</b><br>${escapeHtml(message).replace(/\n/g, "<br>")}</p><p>Reference: ${escapeHtml(record.reference)}</p></div>`,
        });
      } catch (error) { console.error("Lead notification email failed:", error); }
    }
    return json({ success: true, message: "Contact form submitted successfully.", submission_id: record.reference }, 201, headers);
  } catch (error) {
    console.error("Contact form storage failed:", error);
    return json({ success: false, message: "We could not save your enquiry. Please try again later." }, 500, headers);
  }
}
