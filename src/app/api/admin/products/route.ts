import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { json, slugify, httpUrl } from "@/lib/http";

const schema = z.object({
  siteKey: z.string().min(1), title: z.string().min(2).max(255), slug: z.string().optional(), retailer: z.string().max(100).default("Other"),
  category: z.string().max(120).optional(), description: z.string().max(5000).optional(), imageUrl: httpUrl.optional().or(z.literal("")),
  affiliateUrl: httpUrl, price: z.coerce.number().nonnegative().optional().nullable(), currency: z.string().max(8).default("INR"),
  ctaLabel: z.string().max(80).default("View deal"), isFeatured: z.boolean().default(false), status: z.enum(["draft", "published"]).default("draft"),
});

export async function GET(request: Request) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const siteKey = new URL(request.url).searchParams.get("site") || null;
  const result = await query(
    `SELECT p.*,s.site_key,s.name AS site_name FROM cms.products p JOIN cms.sites s ON s.id=p.site_id
     WHERE ($1::text IS NULL OR s.site_key=$1) ORDER BY p.updated_at DESC LIMIT 300`, [siteKey]);
  return json({ data: result.rows });
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  try {
    const body = schema.parse(await request.json());
    const site = await query<{ id: string }>("SELECT id FROM cms.sites WHERE site_key=$1", [body.siteKey]);
    if (!site.rows[0]) return json({ message: "Website not found." }, 404);
    const result = await query(
      `INSERT INTO cms.products (site_id,title,slug,retailer,category,description,image_url,affiliate_url,price,currency,cta_label,is_featured,status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *`,
      [site.rows[0].id, body.title, slugify(body.slug || body.title), body.retailer, body.category || null, body.description || null, body.imageUrl || null, body.affiliateUrl, body.price ?? null, body.currency, body.ctaLabel, body.isFeatured, body.status],
    );
    return json({ data: result.rows[0] }, 201);
  } catch (error) {
    if (error instanceof z.ZodError) return json({ message: "Please check the product fields.", errors: error.issues }, 422);
    if ((error as { code?: string }).code === "23505") return json({ message: "That product slug already exists for this website." }, 409);
    console.error("Could not save the product.", error);
    return json({ message: "Could not save the product." }, 500);
  }
}
