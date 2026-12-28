import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import nextEnv from '@next/env';
import pg from 'pg';
import bcrypt from 'bcryptjs';

// Load .env files with the same loader and precedence as Next.js.
const root = fileURLToPath(new URL('..', import.meta.url));
nextEnv.loadEnvConfig(root, true);

const required = ['DATABASE_URL', 'ADMIN_EMAIL', 'ADMIN_PASSWORD', 'APP_SESSION_SECRET', 'APP_ENCRYPTION_KEY'];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Missing required environment values: ${missing.join(', ')}`);
  process.exit(1);
}
const problems = [];
if (process.env.ADMIN_PASSWORD.length < 14) problems.push('ADMIN_PASSWORD must be at least 14 characters.');
if (process.env.APP_SESSION_SECRET.length < 32) problems.push('APP_SESSION_SECRET must be at least 32 characters.');
if (Buffer.from(process.env.APP_ENCRYPTION_KEY, 'base64').length !== 32) problems.push('APP_ENCRYPTION_KEY must be a base64-encoded 32-byte key.');
if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}

// Schema changes use Neon's direct endpoint; the app itself uses the pooled one.
function migrationUrl() {
  if (process.env.DATABASE_URL_UNPOOLED) return process.env.DATABASE_URL_UNPOOLED;
  const url = new URL(process.env.DATABASE_URL);
  if (url.hostname.endsWith('.neon.tech')) url.hostname = url.hostname.replace('-pooler.', '.');
  return url.toString();
}

const client = new pg.Client({ connectionString: migrationUrl(), connectionTimeoutMillis: 20_000 });
try {
  await client.connect();
  const schema = await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8');
  await client.query('BEGIN');
  await client.query(schema);

  const name = process.env.ADMIN_NAME || 'CMS Administrator';
  const email = process.env.ADMIN_EMAIL.trim().toLowerCase();
  const existing = (await client.query('SELECT id, name, password_hash FROM cms.admin_users WHERE email = $1', [email])).rows[0];
  let admin = 'unchanged';
  if (!existing) {
    await client.query('INSERT INTO cms.admin_users (name, email, password_hash) VALUES ($1, $2, $3)', [name, email, await bcrypt.hash(process.env.ADMIN_PASSWORD, 12)]);
    admin = 'created';
  } else if (!(await bcrypt.compare(process.env.ADMIN_PASSWORD, existing.password_hash))) {
    await client.query('UPDATE cms.admin_users SET name = $1, password_hash = $2, updated_at = NOW() WHERE id = $3', [name, await bcrypt.hash(process.env.ADMIN_PASSWORD, 12), existing.id]);
    admin = 'password reset (existing sessions are signed out)';
  } else if (existing.name !== name) {
    await client.query('UPDATE cms.admin_users SET name = $1, updated_at = NOW() WHERE id = $2', [name, existing.id]);
    admin = 'name updated';
  }
  await client.query('COMMIT');
  const { rows } = await client.query('SELECT (SELECT count(*) FROM cms.sites)::int AS sites, (SELECT count(*) FROM cms.admin_users)::int AS admins');
  console.log(`Database schema is ready. Websites: ${rows[0].sites}. Administrators: ${rows[0].admins}. Admin account ${admin}.`);
} catch (error) {
  await client.query('ROLLBACK').catch(() => {});
  console.error('Database setup failed:', error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
