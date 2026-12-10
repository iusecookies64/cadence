import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  cadencePgPool: Pool | undefined;
};

function createPool(): Pool {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL environment variable is not set.");
  }

  return new Pool({
    connectionString,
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
