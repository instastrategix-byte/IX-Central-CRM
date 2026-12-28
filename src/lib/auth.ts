import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
import { query } from "@/lib/db";

const COOKIE_NAME = "instastrategix_cms_session";
const SESSION_SECONDS = 60 * 60 * 24 * 7;

function secret() {
  const value = process.env.APP_SESSION_SECRET;
  if (!value || value.length < 32) throw new Error("APP_SESSION_SECRET must be configured with at least 32 characters.");
  return new TextEncoder().encode(value);
}

export type AdminUser = { id: string; name: string; email: string };

// Ties a session to the current password, so resetting the password signs out old sessions.
function passwordVersion(passwordHash: string) {
  return createHash("sha256").update(passwordHash).digest("hex").slice(0, 16);
}

export async function createAdminSession(admin: AdminUser) {
  const stored = await query<{ password_hash: string }>("SELECT password_hash FROM cms.admin_users WHERE id = $1", [admin.id]);
  if (!stored.rows[0]) throw new Error("Administrator not found.");
  const token = await new SignJWT({ name: admin.name, email: admin.email, role: "admin", pv: passwordVersion(stored.rows[0].password_hash) })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(admin.id)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_SECONDS}s`)
    .sign(secret());
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
}

export async function clearAdminSession() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export async function getCurrentAdmin(): Promise<AdminUser | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub || payload.role !== "admin") return null;
    const result = await query<AdminUser & { password_hash: string }>("SELECT id, name, email, password_hash FROM cms.admin_users WHERE id = $1 LIMIT 1", [payload.sub]);
    const admin = result.rows[0];
    if (!admin || payload.pv !== passwordVersion(admin.password_hash)) return null;
    return { id: admin.id, name: admin.name, email: admin.email };
  } catch {
    return null;
  }
}

export async function requireAdmin() {
  return getCurrentAdmin();
}

// Compared against when the email is unknown, so response time does not reveal valid emails.
const DUMMY_HASH = bcrypt.hashSync("unknown-account", 12);

export async function verifyPassword(email: string, password: string) {
  const result = await query<AdminUser & { password_hash: string }>(
    "SELECT id, name, email, password_hash FROM cms.admin_users WHERE email = lower($1) LIMIT 1",
    [email.trim()],
  );
  const admin = result.rows[0];
  const matches = await bcrypt.compare(password, admin?.password_hash ?? DUMMY_HASH);
  if (!admin || !matches) return null;
  return { id: admin.id, name: admin.name, email: admin.email } satisfies AdminUser;
}
