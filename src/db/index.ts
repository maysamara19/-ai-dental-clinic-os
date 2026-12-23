import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

/**
 * Runtime PostgreSQL connection pool and cached Drizzle instance.
 * MUST connect using the restricted `app_user` role (NOSUPERUSER, NOBYPASSRLS).
 * Never pass MIGRATION_DATABASE_URL here.
 */
const globalForDb = globalThis as unknown as {
  pgPool?: Pool;
  drizzleClient?: ReturnType<typeof drizzle<typeof schema>>;
};

export function getPool(): Pool {
  if (!globalForDb.pgPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL is not configured.');
    }
    globalForDb.pgPool = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }
  return globalForDb.pgPool;
}

export function getDb() {
  if (!globalForDb.drizzleClient) {
    globalForDb.drizzleClient = drizzle(getPool(), { schema });
  }
  return globalForDb.drizzleClient;
}

export type DbClient = ReturnType<typeof getDb>;
