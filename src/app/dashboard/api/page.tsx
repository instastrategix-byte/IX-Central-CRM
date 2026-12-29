import { ApiDocs } from "@/components/api-docs";
import type { DocPage } from "@/lib/api-docs";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [sites, pages] = await Promise.all([
    query<{ site_key: string; name: string; origin: string }>("SELECT site_key,name,origin FROM cms.sites WHERE is_active ORDER BY name"),
    query<DocPage & { site_key: string }>("SELECT s.site_key,p.slug,p.title,p.meta_title,p.meta_description FROM cms.cms_pages p JOIN cms.sites s ON s.id=p.site_id WHERE p.is_published AND s.is_active"),
  ]);
  return <ApiDocs
    baseUrl={process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}
    websites={sites.rows.map((site) => ({ key: site.site_key, name: site.name, origin: site.origin, pages: pages.rows.filter((page) => page.site_key === site.site_key).map(({ site_key: _key, ...page }) => page) }))}
  />;
}
