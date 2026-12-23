import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from './index';

const uuidSchema = z.string().uuid();

export type TenantTransaction = Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0];

/**
 * Executes a database operation strictly scoped to one clinic tenant.
 *
 * Uses transaction-local `set_config('app.current_clinic_id', ..., true)`
 * (equivalent to PostgreSQL `SET LOCAL`), so the tenant context is cleared
 * automatically on COMMIT or ROLLBACK and cannot leak across pooled connections.
 *
 * SECURITY: Always derive `clinicId` from a verified server-side session or
 * explicit server authorization check — NEVER trust a raw client-supplied ID.
 */
export async function withTenant<T>(
  clinicId: string,
  fn: (tx: TenantTransaction) => Promise<T>,
): Promise<T> {
  const safeClinicId = uuidSchema.parse(clinicId);
  const db = getDb();

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.current_clinic_id', ${safeClinicId}, true)`);
    return fn(tx);
  });
}
