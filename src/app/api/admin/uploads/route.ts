import { requireAdmin } from "@/lib/auth";
import { json } from "@/lib/http";
import { createImageUpload } from "@/lib/storage";

export async function POST(request: Request) {
  if (!(await requireAdmin())) return json({ message: "Unauthorized" }, 401);
  try {
    const body = await request.json() as { contentType?: string; size?: number };
    const result = await createImageUpload(body.contentType || "", Number(body.size));
    return json(result);
  } catch (error) {
    return json({ message: error instanceof Error ? error.message : "Unable to prepare the image upload." }, 422);
  }
}
