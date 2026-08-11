import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

/**
 * SSL handling for managed Postgres providers.
 * - If DATABASE_URL already specifies sslmode, respect it (pass no ssl option).
 * - In production, default to SSL with relaxed cert verification, which is
 *   what most managed providers (Neon, Supabase, Heroku, RDS) require.
 * - Allow an explicit opt-out via DATABASE_SSL=disable for local Postgres.
 */
function resolveSsl(): false | { rejectUnauthorized: boolean } {
  if (process.env.DATABASE_SSL === "disable") return false;
  if (/[?&]sslmode=/.test(databaseUrl!)) return false; // URL controls it
  if (process.env.NODE_ENV === "production") {
    return { rejectUnauthorized: false };
  }
  return false;
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

export const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new Pool({
    connectionString: databaseUrl,
    ssl: resolveSsl(),
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

export const db = drizzle(pool);
