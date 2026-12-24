import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';
import { DomainError } from '@/lib/errors';

/**
 * Isolated PostgreSQL connection pool for the Platform Control Plane.
 *
 * SECURITY:
 * - Connects ONLY via `PLATFORM_DATABASE_URL` (separate privileged role for
 *   `platform_admins`, `platform_audit_logs`, `clinic_subscriptions`,
 *   `subscription_invoices`, and explicit clinic provisioning).
 * - NEVER falls back to `DATABASE_URL` (`app_user`) so clinic runtime permissions
 *   are never silently widened.
 */
const globalForPlatformDb = globalThis as unknown as {
  platformPgPool?: Pool;
  platformDrizzleClient?: ReturnType<typeof drizzle<typeof schema>>;
};

export function isPlatformDatabaseConfigured(): boolean {
  return Boolean(process.env.PLATFORM_DATABASE_URL?.trim());
}

export function getPlatformPool(): Pool {
  const connectionString = process.env.PLATFORM_DATABASE_URL?.trim();
  if (!connectionString) {
    throw new DomainError(
      503,
      'PLATFORM_DB_NOT_CONFIGURED',
      'Platform control-plane database connection is not configured.',
    );
  }
  if (!globalForPlatformDb.platformPgPool) {
    globalForPlatformDb.platformPgPool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }
  return globalForPlatformDb.platformPgPool;
}

export function getPlatformDb() {
  if (!globalForPlatformDb.platformDrizzleClient) {
    globalForPlatformDb.platformDrizzleClient = drizzle(getPlatformPool(), { schema });
  }
  return globalForPlatformDb.platformDrizzleClient;
}
