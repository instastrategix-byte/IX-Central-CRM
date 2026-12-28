import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyPassword, createAdminSession } from "@/lib/auth";
import { clientIp, hitRateLimit } from "@/lib/http";
import { createHash } from "node:crypto";

const schema = z.object({ email: z.string().email(), password: z.string().min(1).max(200) });

export async function POST(request: Request) {
  try {
    const body = schema.parse(await request.json());
    const ip = clientIp(request);
    const emailKey = createHash("sha256").update(body.email.toLowerCase().trim()).digest("hex");
    const ipKey = createHash("sha256").update(ip).digest("hex");
    const [ipAllowed, accountAllowed] = await Promise.all([
      hitRateLimit(`login-ip:${ipKey}`, 30, 900),
      hitRateLimit(`login-account:${emailKey}:${ipKey}`, 8, 900),
    ]);
    if (!ipAllowed || !accountAllowed) return NextResponse.json({ success: false, message: "Too many sign-in attempts. Try again in 15 minutes." }, { status: 429 });
    const admin = await verifyPassword(body.email, body.password);
    if (!admin) return NextResponse.json({ success: false, message: "Email or password is incorrect." }, { status: 401 });
    await createAdminSession(admin);
    return NextResponse.json({ success: true, admin });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ success: false, message: "Enter a valid email and password." }, { status: 422 });
    console.error("Sign-in failed:", error);
    return NextResponse.json({ success: false, message: "Unable to sign in. Check the server configuration." }, { status: 500 });
  }
}
