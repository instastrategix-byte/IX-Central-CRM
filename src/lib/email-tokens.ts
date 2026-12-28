// Shared by the server (sending) and the browser (preview) so both render the same result.
export const EMAIL_TOKENS = ["name", "first_name", "last_name", "email", "phone", "company", "website", "site_name", "subject", "message"] as const;

export type TokenLead = {
  name?: string | null; first_name?: string | null; last_name?: string | null; email: string; phone?: string | null;
  company?: string | null; message?: string | null; site_name: string; site_domain?: string | null; metadata?: Record<string, unknown> | null;
};

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]!);
}

export function leadTokens(lead: TokenLead): Record<string, string> {
  const enquirySubject = lead.metadata?.subject;
  return {
    first_name: lead.first_name || lead.name?.trim().split(/\s+/)[0] || "there",
    last_name: lead.last_name || "",
    name: lead.name || [lead.first_name, lead.last_name].filter(Boolean).join(" "),
    email: lead.email,
    phone: lead.phone || "",
    company: lead.company || "",
    website: lead.site_domain || "",
    site_name: lead.site_name,
    subject: typeof enquirySubject === "string" && enquirySubject ? enquirySubject : "your enquiry",
    message: lead.message || "",
  };
}

const TOKEN = /\{\{\s*([a-z_]+)\s*\}\}/gi;

export function renderHtml(template: string, values: Record<string, string>) {
  return template.replace(TOKEN, (_match, key: string) => escapeHtml(values[key.toLowerCase()] || "").replace(/\r?\n/g, "<br>"));
}

/** Subjects are plain text: no HTML escaping, and line breaks are removed so they cannot add headers. */
export function renderSubject(template: string, values: Record<string, string>) {
  return template.replace(TOKEN, (_match, key: string) => values[key.toLowerCase()] || "").replace(/[\r\n]+/g, " ").trim().slice(0, 255);
}
