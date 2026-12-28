import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { query } from "@/lib/db";
import { isUuid, json, slugify, httpUrl } from "@/lib/http";

const schema = z.object({
  siteKey: z.string().min(1), title: z.string().min(2).max(255), slug: z.string().optional(), retailer: z.string().max(100).default("Other"),
  category: z.string().max(120).optional(), description: z.string().max(5000).optional(), imageUrl: httpUrl.optional().or(z.literal("")),
  affiliateUrl: httpUrl, price: z.coerce.number().nonnegative().optional().nullable(), currency: z.string().max(8).default("INR"),
  ctaLabel: z.string().max(80).default("View deal"), isFeatured: z.boolean().default(false), status: z.enum(["draft", "published"]).default("draft"),
});

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const { id } = await params;
  if (!isUuid(id)) return json({ message: "Record not found." }, 404);
  try {
    const body = schema.parse(await request.json());
    const site = await query<{ id: string }>("SELECT id FROM cms.sites WHERE site_key=$1", [body.siteKey]);
    if (!site.rows[0]) return json({ message: "Website not found." }, 404);
    const result = await query(
      `UPDATE cms.products SET site_id=$1,title=$2,slug=$3,retailer=$4,category=$5,description=$6,image_url=$7,affiliate_url=$8,price=$9,currency=$10,cta_label=$11,is_featured=$12,status=$13,updated_at=NOW() WHERE id=$14 RETURNING *`,
      [site.rows[0].id, body.title, slugify(body.slug || body.title), body.retailer, body.category || null, body.description || null, body.imageUrl || null, body.affiliateUrl, body.price ?? null, body.currency, body.ctaLabel, body.isFeatured, body.status, id],
    );
    if (!result.rows[0]) return json({ message: "Product not found." }, 404);
    return json({ data: result.rows[0] });
  } catch (error) {
    if (error instanceof z.ZodError) return json({ message: "Please check the product fields.", errors: error.issues }, 422);
    if ((error as { code?: string }).code === "23505") return json({ message: "That product slug already exists for this website." }, 409);
    console.error("Could not update the product.", error);
    return json({ message: "Could not update the product." }, 500);
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  const { id } = await params;
  if (!isUuid(id)) return json({ message: "Record not found." }, 404);
  const result = await query("DELETE FROM cms.products WHERE id=$1 RETURNING id", [id]);
  return result.rowCount ? json({ success: true }) : json({ message: "Product not found." }, 404);
}
