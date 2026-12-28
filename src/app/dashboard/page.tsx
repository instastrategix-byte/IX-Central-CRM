import Link from "next/link";
import { ArrowUpRight, BookOpen, CalendarCheck, Package, Users } from "lucide-react";
import { query } from "@/lib/db";
import { PageHeader } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function DashboardOverview() {
  const [leads, blogs, products, bookings, recent, sites] = await Promise.all([
    query<{ total: string }>("SELECT COUNT(*)::text AS total FROM cms.leads"),
    query<{ total: string; published: string }>("SELECT COUNT(*)::text AS total, COUNT(*) FILTER (WHERE status='published')::text AS published FROM cms.blogs"),
    query<{ total: string; published: string }>("SELECT COUNT(*)::text AS total, COUNT(*) FILTER (WHERE status='published')::text AS published FROM cms.products"),
    query<{ total: string }>("SELECT COUNT(*)::text AS total FROM cms.bookings WHERE status IN ('pending','confirmed') AND starts_at>=NOW()"),
    query("SELECT l.id,l.reference,l.name,l.email,l.company,l.status,l.created_at,s.name AS site_name FROM cms.leads l JOIN cms.sites s ON s.id=l.site_id ORDER BY l.created_at DESC LIMIT 6"),
    query("SELECT id,site_key,name,domain,description FROM cms.sites WHERE is_active=TRUE ORDER BY name"),
  ]);
  const metrics = [
    { label: "Total enquiries", value: Number(leads.rows[0]?.total || 0), foot: "All connected websites", icon: Users },
    { label: "Blog articles", value: Number(blogs.rows[0]?.total || 0), foot: `${Number(blogs.rows[0]?.published || 0)} published`, icon: BookOpen },
    { label: "Total products", value: Number(products.rows[0]?.total || 0), foot: `${Number(products.rows[0]?.published || 0)} published in Tech Shop`, icon: Package },
    { label: "Upcoming meetings", value: Number(bookings.rows[0]?.total || 0), foot: "Confirmed and pending", icon: CalendarCheck },
  ];
  return <div className="page-content">
    <PageHeader eyebrow="Workspace overview" title="Your websites, at a glance." description="A central view of content, leads, products and sales meetings across iBool Technologies, Instastrategix and ELVORA." action={<Link className="btn btn-primary" href="/dashboard/leads">Open leads inbox <ArrowUpRight size={13} /></Link>} />
    <div className="metric-grid">{metrics.map((item) => <div className="metric-card" key={item.label}><div className="metric-top"><span>{item.label}</span><div className="metric-icon"><item.icon /></div></div><div className="metric-value">{item.value.toLocaleString()}</div><div className="metric-foot">{item.foot}</div></div>)}</div>
    <div className="overview-grid">
      <section className="panel"><div className="panel-heading"><div><h2>Recent enquiries</h2><p>The latest leads received from your connected websites.</p></div><Link href="/dashboard/leads" className="btn btn-small">View all <ArrowUpRight size={12} /></Link></div>
        <div className="table-wrap"><table><thead><tr><th>Lead</th><th>Website</th><th>Status</th><th>Received</th></tr></thead><tbody>{recent.rows.map((row: any) => <tr key={row.id}><td><div className="table-primary">{row.name || "New enquiry"}</div><div className="table-secondary">{row.email} · {row.reference}</div></td><td>{row.site_name}</td><td><span className={`status ${row.status}`}>{row.status}</span></td><td>{new Date(row.created_at).toLocaleDateString()}</td></tr>)}</tbody></table>{recent.rows.length === 0 && <div className="empty-state">No leads have been received yet.</div>}</div>
      </section>
      <section className="panel"><div className="panel-heading"><div><h2>Connected websites</h2><p>All three brands are managed from this console.</p></div><Link href="/dashboard/sites" className="btn btn-small">Manage <ArrowUpRight size={12} /></Link></div><div className="site-list">{sites.rows.map((site: any) => <div className="site-card" key={site.id}><div className="site-monogram">{site.name.split(" ").map((w: string) => w[0]).slice(0, 2).join("")}</div><div className="site-main"><div className="site-name">{site.name}</div><div className="site-domain">{site.domain}</div></div><Link className="site-open" href="/dashboard/api" aria-label={`API for ${site.name}`}><ArrowUpRight size={14} /></Link></div>)}</div></section>
    </div>
    <div className="grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 14, marginTop: 16 }}>
      {[{ title: "Publish content", desc: "Manage articles and page content for each brand.", href: "/dashboard/blogs", action: "Open blog manager" }, { title: "Follow up with leads", desc: "Review enquiries and reply with HTML email designs.", href: "/dashboard/leads", action: "Open leads inbox" }, { title: "Connect website APIs", desc: "Copy the public endpoints and frontend integration snippets.", href: "/dashboard/api", action: "Open API centre" }].map((card) => <Link href={card.href} key={card.title} className="panel" style={{ display: "block", padding: 18 }}><div className="table-primary">{card.title}</div><p className="section-subtitle" style={{ minHeight: 35 }}>{card.desc}</p><div style={{ color: "#7c9e4e", fontSize: 11, fontWeight: 700, marginTop: 12 }}>{card.action} <ArrowUpRight size={12} style={{ display: "inline", verticalAlign: "middle" }} /></div></Link>)}
    </div>
  </div>;
}
