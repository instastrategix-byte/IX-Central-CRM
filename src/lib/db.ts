import { Pool, type QueryResultRow } from "pg";

declare global {
  // eslint-disable-next-line no-var
  var cmsPgPool: Pool | undefined;
}

if (!process.env.DATABASE_URL) {
  console.warn("DATABASE_URL is not configured. Database-backed routes will not work until it is set.");
}

export const db = global.cmsPgPool ?? new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 5,
  idleTimeoutMillis: 20_000,
  connectionTimeoutMillis: 20_000,
});

// Neon closes idle connections; without a handler that would crash the server process.
if (db.listenerCount("error") === 0) db.on("error", (error) => console.error("Idle database connection closed:", error.message));

if (process.env.NODE_ENV !== "production") global.cmsPgPool = db;

export async function query<T extends QueryResultRow = QueryResultRow>(sql: string, values: unknown[] = []) {
  return db.query<T>(sql, values);
}
