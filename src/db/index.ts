import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  cadencePgPool: Pool | undefined;
};

const LEGACY_VERIFY_FULL_MODES = new Set(["prefer", "require", "verify-ca"]);

function normalizeConnectionString(raw: string): string {
  try {
    const url = new URL(raw);
    const sslMode = url.searchParams.get("sslmode");
    if (
      sslMode &&
      LEGACY_VERIFY_FULL_MODES.has(sslMode) &&
      !url.searchParams.has("uselibpqcompat")
    ) {
      url.searchParams.set("sslmode", "verify-full");
      return url.toString();
    }
    return raw;
  } catch {
    return raw;
  }
}

function createPool(): Pool {
  const rawUrl = process.env.DATABASE_URL;
  if (!rawUrl) {
    throw new Error("DATABASE_URL environment variable is not set.");
  }

  return new Pool({
    connectionString: normalizeConnectionString(rawUrl),
    max: 10,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });
}

export function getPool(): Pool {
  if (!globalForDb.cadencePgPool) {
    globalForDb.cadencePgPool = createPool();
  }
  return globalForDb.cadencePgPool;
}

export const db = new Proxy({} as ReturnType<typeof drizzle<typeof schema>>, {
  get(_target, prop, receiver) {
    const instance = drizzle(getPool(), { schema });
    return Reflect.get(instance, prop, receiver);
  },
});

export type Database = ReturnType<typeof drizzle<typeof schema>>;
export function getDb(): Database {
  return drizzle(getPool(), { schema });
}
