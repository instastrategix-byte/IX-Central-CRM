"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowUpRight, Check, Copy, Globe2, KeyRound, Link2, PlugZap, ShieldCheck } from "lucide-react";
import { api, EmptyState, FormField, Notice, PageHeader, ReloadButton, Site, useSites } from "@/components/ui";

export function SitesManager() {
  const { sites, loading } = useSites();
  const [copied, setCopied] = useState("");
  function copy(value: string, label: string) { void navigator.clipboard.writeText(value); setCopied(label); setTimeout(() => setCopied(""), 1800); }
  return <div className="page-content"><PageHeader eyebrow="Multi-site workspace" title="Connected websites" description="One CMS login controls the content, contact submissions, leads and API connections for these three properties." />
    <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 14 }}>{sites.map((site) => <div className="site-card" key={site.site_key} style={{ display: "block", padding: 19 }}><div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}><div className="site-monogram" style={{ width: 44, height: 44 }}>{site.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</div><div className="site-main"><div className="site-name" style={{ fontSize: 13 }}>{site.name}</div><div className="site-domain">{site.domain}</div></div><span className="status published">Connected</span></div><p className="section-subtitle" style={{ minHeight: 34 }}>{site.description}</p><div style={{ display: "flex", gap: 7, marginTop: 14 }}><a href={`https://${site.domain}`} target="_blank" rel="noreferrer" className="btn btn-small"><ArrowUpRight size={12} /> Visit website</a><button className="btn btn-small" onClick={() => copy(`${process.env.NEXT_PUBLIC_APP_URL || window.location.origin}/api/v1/sites/${site.site_key}`, site.site_key)}>{copied === site.site_key ? <Check size={12} /> : <Copy size={12} />} Copy API base</button></div><div style={{ borderTop: "1px solid #edf0f2", marginTop: 16, paddingTop: 13 }}><div className="field-label">Public API base</div><code style={{ fontSize: 10, color: "#647782", overflowWrap: "anywhere" }}>{process.env.NEXT_PUBLIC_APP_URL || "https://your-cms-domain.com"}/api/v1/sites/{site.site_key}</code></div></div>)}{!loading && sites.length === 0 && <EmptyState title="No websites configured" description="Run npm run db:setup to seed the three default websites." />}</div>
    <div className="inline-note" style={{ marginTop: 18 }}>The website domains are seeded from the supplied project context. If you later connect a custom domain, update the site origin and CORS allowlist before testing its forms.</div>
  </div>;
}

const endpoints = [
  ["GET", "/api/v1/sites/{siteKey}/blogs", "Published blog list, optional ?category=slug"],
  ["GET", "/api/v1/sites/{siteKey}/blogs/{slug}", "Full published article content and metadata"],
  ["GET", "/api/v1/sites/{siteKey}/pages/{slug}", "Published CMS page JSON and SEO metadata"],
  ["GET", "/api/v1/sites/{siteKey}/products", "Published affiliate products (iBool Tech Shop)"],
  ["POST", "/api/v1/sites/{siteKey}/contact", "Save a contact form enquiry as a lead"],
  ["GET", "/api/v1/sites/{siteKey}/bookings/availability?date=YYYY-MM-DD", "Open booking slots from Google Calendar"],
  ["POST", "/api/v1/sites/{siteKey}/bookings", "Create Google Calendar event + Meet link + email"],
] as const;

export function ApiCenter() {
  const [copied, setCopied] = useState("");
  const base = process.env.NEXT_PUBLIC_APP_URL || "https://your-cms-domain.com";
  const sample = [
    `const CMS_API = "${base}/api/v1/sites/instastrategix";`,
    "",
    'const response = await fetch(`${CMS_API}/contact`, {',
    '  method: "POST",',
    '  headers: { "Content-Type": "application/json" },',
    '  body: JSON.stringify({',
    '    name: "Jane Doe",',
    '    email: "jane@example.com",',
    '    company: "Example Co",',
    '    services: ["SEO", "Website development"],',
    '    message: "I would like to discuss a project.",',
    '    page_url: window.location.href,',
    '    website: "" // honeypot: keep hidden and empty',
    '  })',
    '});',
    'const result = await response.json();',
  ].join("\n");
  function copy(value: string, label: string) { void navigator.clipboard.writeText(value); setCopied(label); setTimeout(() => setCopied(""), 1800); }
  return <div className="page-content"><PageHeader eyebrow="Developer workspace" title="API centre" description="Connect each website to the central CMS through these public endpoints. Admin endpoints require the CMS session and must never be called directly from public browser code." />
    <div className="content-stack"><div className="panel"><div className="panel-heading"><div><h2>Public website API</h2><p>Read endpoints and visitor form submissions · no admin secret in browser code</p></div><span className="status published">Public / CORS protected</span></div><div className="table-wrap"><table><thead><tr><th>Method</th><th>Endpoint</th><th>Purpose</th></tr></thead><tbody>{endpoints.map(([method, path, desc]) => <tr key={path}><td><span className={`status ${method === "POST" ? "proposal" : "published"}`}>{method}</span></td><td><code style={{ fontSize: 11 }}>{path}</code></td><td>{desc}</td></tr>)}</tbody></table></div></div>
      <div className="two-column"><div className="panel"><div className="panel-heading"><div><h2>Contact form integration</h2><p>Example for a React / Next.js website form submit handler.</p></div><button className="btn btn-small" onClick={() => copy(sample, "sample")}>{copied === "sample" ? <Check size={12} /> : <Copy size={12} />} Copy example</button></div><pre className="code-block">{sample}</pre></div><div className="panel"><div className="panel-heading"><div><h2>Site keys</h2><p>Use the correct key for each frontend.</p></div><KeyRound size={16} color="#8a9aa4" /></div><div className="content-stack">{[{ key: "ibool", site: "iBool Technologies" }, { key: "instastrategix", site: "Instastrategix" }, { key: "elvora", site: "ELVORA" }].map((entry) => <div key={entry.key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 0", borderBottom: "1px solid #edf0f2" }}><div><div className="table-primary">{entry.site}</div><div className="table-secondary">{entry.key}</div></div><button className="btn btn-small" onClick={() => copy(entry.key, entry.key)}>{copied === entry.key ? <Check size={12} /> : <Copy size={12} />} Copy key</button></div>)}</div></div></div>
      <div className="panel"><div className="panel-heading"><div><h2>Protected admin API</h2><p>For CMS screens and trusted server-side integrations only. These routes verify the HTTP-only admin session.</p></div><ShieldCheck size={17} color="#779a4b" /></div><div className="table-wrap"><table><thead><tr><th>Resource</th><th>Endpoint</th><th>Operations</th></tr></thead><tbody>{[["Blogs", "/api/admin/blogs", "GET · POST · PATCH · DELETE"], ["Leads", "/api/admin/leads", "GET · status update · add note · send HTML reply"], ["Products", "/api/admin/products", "GET · POST · PATCH · DELETE"], ["Pages", "/api/admin/pages", "GET · POST · PATCH · DELETE"], ["Bookings", "/api/admin/bookings", "GET · status update"], ["Email templates", "/api/admin/email/templates", "GET · POST · PATCH · DELETE"], ["Image uploads", "/api/admin/uploads", "POST · signed R2 upload URL"]].map((r) => <tr key={r[0]}><td className="table-primary">{r[0]}</td><td><code>{r[1]}</code></td><td>{r[2]}</td></tr>)}</tbody></table></div></div>
      <div className="inline-note">Security: never expose SMTP credentials, Google OAuth secrets, database URLs, R2 keys or administrator session tokens in frontend code. Public contact endpoints are limited by origin allowlist, honeypot and database-backed rate limits.</div>
    </div>
  </div>;
}

export function SettingsManager() {
  const { sites } = useSites(); const [site, setSite] = useState("instastrategix"); const [connected, setConnected] = useState(false); const [configured, setConfigured] = useState(false); const [loading, setLoading] = useState(true); const [busy, setBusy] = useState(false); const [notice, setNotice] = useState(""); const [error, setError] = useState(false);
  const [form, setForm] = useState({ timezone: "Asia/Kolkata", slotMinutes: 30, startHour: 10, endHour: 17 });
  const load = useCallback(async () => { setLoading(true); try { const [status, settings] = await Promise.all([api<{ connected: boolean; configured: boolean }>("/api/admin/google/status"), api<{ settings: typeof form }>(`/api/admin/settings/calendar?site=${site}`)]); setConnected(status.connected); setConfigured(status.configured); setForm({ ...form, ...settings.settings }); } catch (e) { setNotice(e instanceof Error ? e.message : "Could not load settings"); setError(true); } finally { setLoading(false); } }, [site]);
  useEffect(() => { void load(); }, [load]);
  async function save(e: React.FormEvent) { e.preventDefault(); setBusy(true); try { await api("/api/admin/settings/calendar", { method: "PUT", body: JSON.stringify({ siteKey: site, ...form }) }); setNotice("Booking settings saved."); setError(false); } catch (e) { setNotice(e instanceof Error ? e.message : "Save failed"); setError(true); } finally { setBusy(false); } }
  return <div className="page-content"><PageHeader eyebrow="System configuration" title="Integrations & settings" description="Connect Google Calendar for automatic meeting links and configure booking hours for each website." action={<ReloadButton onClick={() => void load()} loading={loading} />} />
    <div className="two-column"><div className="content-stack">
      <div className="panel"><div className="panel-heading"><div><h2>Google Calendar & Meet</h2><p>Connect the calendar that should host Talk to Sales meetings.</p></div><div className="metric-icon"><CalendarDaysIcon /></div></div><div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, padding: 14, borderRadius: 10, background: "#f7f9f7", border: "1px solid #edf0e8" }}><div><div className="table-primary">Google Calendar account</div><div className="table-secondary">{connected ? "Connected · booking events can be created" : configured ? "OAuth configured · connection required" : "OAuth client credentials are not configured"}</div></div><span className={`status ${connected ? "published" : "draft"}`}>{connected ? "Connected" : "Not connected"}</span></div>{configured ? <a href="/api/admin/google/connect" className="btn btn-primary" style={{ marginTop: 13, width: "100%" }}><PlugZap size={14} /> {connected ? "Reconnect Google Calendar" : "Connect Google Calendar"}</a> : <div className="inline-note" style={{ marginTop: 13 }}>Add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REDIRECT_URI to your hosting environment, then redeploy. The redirect URI must exactly match the one configured in Google Cloud.</div>}</div>
      <div className="panel"><div className="panel-heading"><div><h2>Booking availability</h2><p>Set default hours and meeting duration for this website.</p></div></div><form onSubmit={save}><FormField label="Website"><select className="field-select" value={site} onChange={(e) => setSite(e.target.value)}>{sites.map((s) => <option value={s.site_key} key={s.site_key}>{s.name}</option>)}</select></FormField><div className="form-grid" style={{ marginTop: 14 }}><FormField label="Timezone"><input className="field-input" value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} required /></FormField><FormField label="Meeting duration"><select className="field-select" value={form.slotMinutes} onChange={(e) => setForm({ ...form, slotMinutes: Number(e.target.value) })}><option value={15}>15 minutes</option><option value={30}>30 minutes</option><option value={45}>45 minutes</option><option value={60}>60 minutes</option><option value={90}>90 minutes</option></select></FormField><FormField label="Start hour (24h)"><input className="field-input" type="number" min={0} max={22} value={form.startHour} onChange={(e) => setForm({ ...form, startHour: Number(e.target.value) })} /></FormField><FormField label="End hour (24h)"><input className="field-input" type="number" min={1} max={23} value={form.endHour} onChange={(e) => setForm({ ...form, endHour: Number(e.target.value) })} /></FormField></div><button className="btn btn-primary" style={{ marginTop: 15 }} disabled={busy}>{busy ? "Saving…" : "Save booking settings"}</button></form></div>
    </div><div className="content-stack"><div className="panel"><div className="panel-heading"><div><h2>Email delivery</h2><p>SMTP settings are read only from environment secrets.</p></div><MailIcon /></div><div className="inline-note">Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and SMTP_FROM_EMAIL to enable HTML replies and booking confirmations. Credentials are never stored in page content or sent to the browser.</div></div><div className="panel"><div className="panel-heading"><div><h2>Image storage</h2><p>Persistent uploads for blog and product images.</p></div><ImageIcon /></div><div className="inline-note">Configure a Cloudflare R2 bucket and set the R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET and R2_PUBLIC_BASE_URL environment variables. The CMS uses short-lived signed upload URLs.</div></div><div className="panel"><div className="panel-heading"><div><h2>App security</h2><p>Production secrets and allowed origins.</p></div><ShieldIcon /></div><div style={{ display: "grid", gap: 11 }}><div><div className="table-primary">Admin session</div><div className="table-secondary">HTTP-only · Secure in production · 7-day expiry</div></div><div><div className="table-primary">Public endpoint protection</div><div className="table-secondary">Origin allowlist · Honeypot · Rate limiting · Duplicate detection</div></div><div><div className="table-primary">Stored Google credentials</div><div className="table-secondary">AES-256-GCM encrypted using APP_ENCRYPTION_KEY</div></div></div></div></div></div>{notice && <Notice message={notice} error={error} onClose={() => setNotice("")} />}
  </div>;
}

function CalendarDaysIcon() { return <Globe2 size={16} />; }
function MailIcon() { return <Link2 size={16} color="#82939e" />; }
function ImageIcon() { return <Globe2 size={16} color="#82939e" />; }
function ShieldIcon() { return <ShieldCheck size={16} color="#82939e" />; }
