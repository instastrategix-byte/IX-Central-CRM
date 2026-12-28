import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { requireAdmin } from "@/lib/auth";
import { googleOAuthClient } from "@/lib/google-calendar";
import { encryptSecret } from "@/lib/crypto";
import { query } from "@/lib/db";

export async function GET(request: Request) {
  const base = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
  if (!(await requireAdmin())) return NextResponse.redirect(new URL("/login", base));
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const store = await cookies();
  const expected = store.get("cms_google_state")?.value;
  store.delete("cms_google_state");
  if (!code || !state || !expected || state !== expected) return NextResponse.redirect(new URL("/dashboard/settings?google=state-error", base));
  try {
    const client = googleOAuthClient();
    const { tokens } = await client.getToken(code);
    if (!tokens.refresh_token) throw new Error("Google did not return a refresh token. Reconnect and approve access again.");
    await query(
      `INSERT INTO cms.integrations (key,encrypted_value) VALUES ('google_refresh_token',$1)
       ON CONFLICT (key) DO UPDATE SET encrypted_value=EXCLUDED.encrypted_value,updated_at=NOW()`,
      [encryptSecret(tokens.refresh_token)],
    );
    return NextResponse.redirect(new URL("/dashboard/settings?google=connected", base));
  } catch {
    return NextResponse.redirect(new URL("/dashboard/settings?google=failed", base));
  }
}
