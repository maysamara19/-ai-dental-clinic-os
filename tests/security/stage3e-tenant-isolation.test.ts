import { describe, expect, it } from 'vitest';
import { Pool } from 'pg';

const RUN_LIVE = process.env.RUN_RLS_TESTS === 'true' && Boolean(process.env.DATABASE_URL);

/**
 * Live PostgreSQL 16 integration tests for Stage 3E tables (`0002_stage3e_operational_foundation.sql`).
 * Executes only when `RUN_RLS_TESTS=true` and `DATABASE_URL` points to `app_user`.
 */
describe.skipIf(!RUN_LIVE)('Stage 3E — Live RLS & privilege boundaries', () => {
  it('denies app_user direct access to platform control-plane tables', async () => {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    try {
      await expect(pool.query('SELECT 1 FROM platform_admin_sessions LIMIT 1')).rejects.toThrow();
      await expect(pool.query('SELECT 1 FROM clinic_onboarding_requests LIMIT 1')).rejects.toThrow();
    } finally {
      await pool.end();
    }
  });

  it('denies app_user mutation on subscription_events and subscription_payment_records', async () => {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    try {
      await expect(
        pool.query("DELETE FROM subscription_events WHERE id = '00000000-0000-0000-0000-000000000000'"),
      ).rejects.toThrow();
      await expect(
        pool.query("DELETE FROM subscription_payment_records WHERE id = '00000000-0000-0000-0000-000000000000'"),
      ).rejects.toThrow();
    } finally {
      await pool.end();
    }
  });
});
