import { query } from "@/lib/db";
import { slugify } from "@/lib/http";
import { fail, publicJson } from "@/lib/server-api";

type Row = {
  public_id: number; title: string; slug: string; retailer: string; category: string | null; description: string | null; image_url: string | null;
  affiliate_url: string; price: string | null; currency: string; is_featured: boolean; updated_at: Date;
};

/** The iBool Tech Shop, in the shape the website reads. */
export async function GET() {
  const { rows } = await query<Row>(
    `SELECT p.public_id,p.title,p.slug,p.retailer,p.category,p.description,p.image_url,p.affiliate_url,p.price,p.currency,p.is_featured,p.updated_at
     FROM cms.products p JOIN cms.sites s ON s.id=p.site_id WHERE s.site_key='ibool' AND p.status='published' ORDER BY p.is_featured DESC,p.updated_at DESC`);
  // While nothing is published here, 404 lets the website keep showing its own built-in products.
  if (!rows.length) return fail(404, "No published products");
  const categories = new Map(rows.filter((row) => row.category).map((row) => [slugify(row.category!), row.category!]));
  return publicJson({
    categories: [...categories].map(([slug, name]) => ({ slug, name })),
    brands: [],
    products: rows.map((row) => ({
      id: row.public_id, name: row.title, slug: row.slug, category: row.category ? slugify(row.category) : undefined,
      summary: (row.description || "").split(/\r?\n/)[0].slice(0, 300), description: row.description || "",
      images: row.image_url ? [row.image_url] : [], features: [], specs: [], featured: row.is_featured, active: true, updated_at: row.updated_at,
      links: [{ merchant: row.retailer, network: "other", region: "GLOBAL", url: row.affiliate_url, price: row.price === null ? null : Number(row.price),
        currency: row.price === null ? null : row.currency, price_checked_at: null, availability: "available" }],
    })),
  });
}
