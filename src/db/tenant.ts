import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { z } from 'zod';
import { getPool } from './index';

const uuidSchema = z.string().uuid();

export type TenantTransaction = Parameters<Parameters<ReturnType<typeof drizzle>['transaction']>[0]>[0];

/**
 * Executes a database operation strictly scoped to one clinic tenant.
 *
 * Uses `SET LOCAL` inside a PostgreSQL transaction so the tenant context is
 * automatically cleared on COMMIT or ROLLBACK — safe with connection pooling.
 */
export async function withTenant<T>(
  clinicId: string,
  fn: (tx: TenantTransaction) => Promise<T>,
): Promise<T> {
  const safeClinicId = uuidSchema.parse(clinicId);
  const db = drizzle(getPool());

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.current_clinic_id', ${safeClinicId}, true)`);
    return fn(tx);
  });
}
