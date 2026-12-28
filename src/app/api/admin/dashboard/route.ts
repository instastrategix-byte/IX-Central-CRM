import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { json } from "@/lib/http";

export async function GET() {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const [leads, blogs, products, bookings, recent, sites] = await Promise.all([
    query<{ total: string }>("SELECT COUNT(*)::text AS total FROM cms.leads"),
    query<{ total: string; published: string }>("SELECT COUNT(*)::text AS total, COUNT(*) FILTER (WHERE status='published')::text AS published FROM cms.blogs"),
    query<{ total: string }>("SELECT COUNT(*)::text AS total FROM cms.products WHERE status = 'published'"),
    query<{ total: string }>("SELECT COUNT(*)::text AS total FROM cms.bookings WHERE status IN ('pending','confirmed') AND starts_at >= NOW()"),
    query("SELECT l.id, l.reference, l.name, l.email, l.company, l.status, l.created_at, s.name AS site_name FROM cms.leads l JOIN cms.sites s ON s.id = l.site_id ORDER BY l.created_at DESC LIMIT 7"),
    query("SELECT id, site_key, name, domain, origin, description, is_active FROM cms.sites ORDER BY name"),
  ]);
  return json({
    metrics: {
      leads: Number(leads.rows[0]?.total || 0),
      blogs: Number(blogs.rows[0]?.total || 0),
      publishedBlogs: Number(blogs.rows[0]?.published || 0),
      products: Number(products.rows[0]?.total || 0),
      upcomingBookings: Number(bookings.rows[0]?.total || 0),
    },
    recentLeads: recent.rows,
    sites: sites.rows,
  });
}
