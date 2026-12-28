import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireAdmin } from "@/lib/auth";
import { googleOAuthClient } from "@/lib/google-calendar";

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.redirect(new URL("/login", process.env.NEXT_PUBLIC_APP_URL));
  try {
    const state = randomUUID();
    const store = await cookies();
    store.set("cms_google_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 600, path: "/" });
    const url = googleOAuthClient().generateAuthUrl({
      access_type: "offline",
      prompt: "consent",
      scope: ["https://www.googleapis.com/auth/calendar.events", "https://www.googleapis.com/auth/calendar.readonly"],
      state,
    });
    return NextResponse.redirect(url);
  } catch {
    return NextResponse.redirect(new URL("/dashboard/settings?google=not-configured", process.env.NEXT_PUBLIC_APP_URL));
  }
}
