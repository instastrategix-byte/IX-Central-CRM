import { query } from "@/lib/db";
import { publicGet, publicOptions, VISIBLE_BLOG } from "@/lib/public-api";

export const OPTIONS = publicOptions;

export const GET = publicGet("Website not found.", async ({ site }) => {
  const result = await query(
    `SELECT s.site_key,s.name,s.domain,s.origin AS url,s.description,
       json_build_object(
         'pages',(SELECT COUNT(*) FROM cms.cms_pages p WHERE p.site_id=s.id AND p.is_published),
         'blogs',(SELECT COUNT(*) FROM cms.blogs b WHERE b.site_id=s.id AND ${VISIBLE_BLOG}),
         'products',(SELECT COUNT(*) FROM cms.products r WHERE r.site_id=s.id AND r.status='published')) AS published
     FROM cms.sites s WHERE s.id=$1`, [site.id]);
  return result.rows[0] ? { data: result.rows[0] } : null;
});
