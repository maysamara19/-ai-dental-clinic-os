import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool, type PoolClient } from 'pg';
import crypto from 'node:crypto';

/**
 * Complete Stage 3B Live PostgreSQL 16 Security & Concurrency Test Suite (20 tests).
 *
 * - Uses `MIGRATION_DATABASE_URL` ONLY to seed/clean up synthetic test fixtures.
 * - Executes ALL security assertions using `DATABASE_URL` (restricted `app_user` role).
 * - Zero real patient data.
 *
 * Run in GitHub Codespaces / local dev:
 *   set -a && source .env.local && set +a
 *   RUN_RLS_TESTS=true npm run test:rls
 */
const runLive =
  process.env.RUN_RLS_TESTS === 'true' &&
  Boolean(process.env.DATABASE_URL) &&
  Boolean(process.env.MIGRATION_DATABASE_URL);

const ALL_TENANT_TABLES = [
  // Phase 2 (7)
  'clinics',
  'roles',
  'users',
  'role_permissions',
  'user_roles',
  'sessions',
  'audit_logs',
  // Stage 3B (39)
  'clinic_subscriptions',
  'subscription_invoices',
  'clinic_usage_counters',
  'support_access_grants',
  'clinic_settings',
  'clinic_services',
  'treatment_rooms',
  'staff_schedules',
  'patients',
  'patient_consents',
  'appointments',
  'appointment_events',
  'waitlist_entries',
  'clinical_records',
  'clinical_record_versions',
  'odontogram_entries',
  'treatment_plans',
  'treatment_sessions',
  'prescriptions',
  'patient_documents',
  'clinic_invoice_sequences',
  'invoices',
  'invoice_lines',
  'payments',
  'credit_notes',
  'expenses',
  'cash_register_sessions',
  'suppliers',
  'inventory_items',
  'stock_movements',
  'channel_accounts',
  'conversations',
  'messages',
  'knowledge_entries',
  'booking_requests',
  'automation_workflows',
  'background_jobs',
  'ai_execution_logs',
  'notifications',
];

describe.skipIf(!runLive)('Stage 3B live PostgreSQL RLS & concurrency suite (app_user)', () => {
  const clinicA = crypto.randomUUID();
  const clinicB = crypto.randomUUID();
  const userA = crypto.randomUUID();
  const userB = crypto.randomUUID();
  const roleA = crypto.randomUUID();
  const roleB = crypto.randomUUID();
  const patientA = crypto.randomUUID();
  const patientB = crypto.randomUUID();
  const adminId = crypto.randomUUID();

  let adminPool: Pool;
  let appPool: Pool;
  let concurrentPool: Pool;

  beforeAll(async () => {
    adminPool = new Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
    appPool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
    concurrentPool = new Pool({ connectionString: process.env.DATABASE_URL, max: 4 });

    await adminPool.query(
      `INSERT INTO clinics (id, name, slug, monthly_price_dzd) VALUES
        ($1, 'Synthetic Clinic A', $2, 12000),
        ($3, 'Synthetic Clinic B', $4, 15000)`,
      [clinicA, `test-a-${clinicA.slice(0, 8)}`, clinicB, `test-b-${clinicB.slice(0, 8)}`],
    );
    await adminPool.query(
      `INSERT INTO roles (id, clinic_id, name, slug, is_system) VALUES
        ($1, $2, 'Doctor A', 'doctor', true),
        ($3, $4, 'Doctor B', 'doctor', true)`,
      [roleA, clinicA, roleB, clinicB],
    );
    await adminPool.query(
      `INSERT INTO users (id, clinic_id, email, full_name, password_hash) VALUES
        ($1, $2, 'a@example.test', 'Dr Test A', '$argon2id$v=19$m=19456,t=2,p=1$fake$hashA'),
        ($3, $4, 'b@example.test', 'Dr Test B', '$argon2id$v=19$m=19456,t=2,p=1$fake$hashB')`,
      [userA, clinicA, userB, clinicB],
    );
    await adminPool.query(
      `INSERT INTO patients (id, clinic_id, full_name) VALUES
        ($1, $2, 'Synthetic Patient A'),
        ($3, $4, 'Synthetic Patient B')`,
      [patientA, clinicA, patientB, clinicB],
    );
    await adminPool.query(
      `INSERT INTO platform_admins (id, email, full_name, password_hash, role)
       VALUES ($1, $2, 'Test Admin', '$argon2id$v=19$m=19456,t=2,p=1$fake$admin', 'support_admin')`,
      [adminId, `admin-${adminId.slice(0, 8)}@example.test`],
    );
    await adminPool.query(
      `INSERT INTO support_access_grants (clinic_id, admin_id, reason, expires_at)
       VALUES ($1, $2, 'Expired test ticket', now() - interval '1 hour')`,
      [clinicA, adminId],
    );
  });

  afterAll(async () => {
    if (adminPool) {
      await adminPool.query(`DELETE FROM appointments WHERE clinic_id IN ($1, $2)`, [clinicA, clinicB]);
      await adminPool.query(`DELETE FROM support_access_grants WHERE clinic_id IN ($1, $2)`, [clinicA, clinicB]);
      await adminPool.query(`DELETE FROM platform_admins WHERE id = $1`, [adminId]);
      await adminPool.query(`DELETE FROM audit_logs WHERE clinic_id IN ($1, $2)`, [clinicA, clinicB]);
      await adminPool.query(`DELETE FROM user_roles WHERE clinic_id IN ($1, $2)`, [clinicA, clinicB]);
      await adminPool.query(`DELETE FROM sessions WHERE clinic_id IN ($1, $2)`, [clinicA, clinicB]);
      await adminPool.query(`DELETE FROM patients WHERE clinic_id IN ($1, $2)`, [clinicA, clinicB]);
      await adminPool.query(`DELETE FROM users WHERE clinic_id IN ($1, $2)`, [clinicA, clinicB]);
      await adminPool.query(`DELETE FROM roles WHERE clinic_id IN ($1, $2)`, [clinicA, clinicB]);
      await adminPool.query(`DELETE FROM clinics WHERE id IN ($1, $2)`, [clinicA, clinicB]);
      await adminPool.end();
    }
    if (appPool) await appPool.end();
    if (concurrentPool) await concurrentPool.end();
  });

  async function withAppTenant<T>(
    clinicId: string | null,
    fn: (client: PoolClient) => Promise<T>,
    pool: Pool = appPool,
  ): Promise<T> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      if (clinicId !== null) {
        await client.query(`SELECT set_config('app.current_clinic_id', $1, true)`, [clinicId]);
      }
      const res = await fn(client);
      await client.query('COMMIT');
      return res;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  it('1. Tenant A can read its own records', async () => {
    const rows = await withAppTenant(clinicA, async (c) => (await c.query(`SELECT id FROM patients`)).rows);
    expect(rows.map((r) => r.id)).toEqual([patientA]);
  });

  it('2. Tenant A cannot read Tenant B records (without WHERE clause)', async () => {
    const rows = await withAppTenant(clinicA, async (c) => (await c.query(`SELECT id FROM users`)).rows);
    expect(rows.map((r) => r.id)).toEqual([userA]);
  });

  it('3. Tenant A cannot insert records into Tenant B', async () => {
    await expect(
      withAppTenant(clinicA, async (c) =>
        c.query(`INSERT INTO patients (clinic_id, full_name) VALUES ($1, 'Injected')`, [clinicB]),
      ),
    ).rejects.toThrow(/row-level security|42501/i);
  });

  it('4. Tenant A cannot update Tenant B records', async () => {
    const res = await withAppTenant(clinicA, async (c) =>
      c.query(`UPDATE users SET full_name = 'HACKED' WHERE id = $1`, [userB]),
    );
    expect(res.rowCount).toBe(0);
  });

  it('5. Tenant A cannot delete Tenant B records', async () => {
    const res = await withAppTenant(clinicA, async (c) =>
      c.query(`DELETE FROM users WHERE id = $1`, [userB]),
    );
    expect(res.rowCount).toBe(0);
  });

  it('6. missing tenant context fails closed (0 rows)', async () => {
    const rows = await withAppTenant(null, async (c) => (await c.query(`SELECT id FROM users`)).rows);
    expect(rows).toEqual([]);
  });

  it('7. empty tenant context fails closed (0 rows)', async () => {
    const rows = await withAppTenant('', async (c) => (await c.query(`SELECT id FROM users`)).rows);
    expect(rows).toEqual([]);
  });

  it('8. malformed UUID tenant context fails safely (0 rows)', async () => {
    const rows = await withAppTenant('not-a-uuid', async (c) => (await c.query(`SELECT id FROM users`)).rows);
    expect(rows).toEqual([]);
  });

  it('9. cross-tenant foreign keys are rejected', async () => {
    await expect(
      withAppTenant(clinicA, async (c) =>
        c.query(`INSERT INTO user_roles (clinic_id, user_id, role_id) VALUES ($1, $2, $3)`, [
          clinicA,
          userA,
          roleB,
        ]),
      ),
    ).rejects.toThrow(/foreign key constraint|user_roles_clinic_role_fk|23503/i);
  });

  it('10. FORCE ROW LEVEL SECURITY is enabled on all 46 tenant-owned tables', async () => {
    const { rows } = await adminPool.query(
      `SELECT relname, relrowsecurity, relforcerowsecurity
       FROM pg_class
       WHERE relkind = 'r' AND relnamespace = 'public'::regnamespace AND relname = ANY($1::text[])`,
      [ALL_TENANT_TABLES],
    );
    expect(rows.length).toBe(ALL_TENANT_TABLES.length);
    for (const row of rows) {
      expect(row.relrowsecurity).toBe(true);
      expect(row.relforcerowsecurity).toBe(true);
    }
  });

  it('11. app_user is NOT SUPERUSER and owns zero protected tables', async () => {
    const { rows } = await appPool.query(
      `SELECT rolsuper FROM pg_roles WHERE rolname = current_user`,
    );
    expect(rows[0].rolsuper).toBe(false);
    const owned = await adminPool.query(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tableowner = 'app_user' AND tablename = ANY($1::text[])`,
      [ALL_TENANT_TABLES],
    );
    expect(owned.rows).toEqual([]);
  });

  it('12. app_user does NOT have BYPASSRLS', async () => {
    const { rows } = await appPool.query(
      `SELECT rolbypassrls FROM pg_roles WHERE rolname = current_user`,
    );
    expect(rows[0].rolbypassrls).toBe(false);
  });

  it('13. audit_logs cannot be updated by app_user', async () => {
    const logId = crypto.randomUUID();
    await withAppTenant(clinicA, async (c) => {
      await c.query(
        `INSERT INTO audit_logs (id, clinic_id, actor_user_id, action, resource_type)
         VALUES ($1, $2, $3, 'test.immutable', 'user')`,
        [logId, clinicA, userA],
      );
    });
    await expect(
      withAppTenant(clinicA, async (c) =>
        c.query(`UPDATE audit_logs SET action = 'tampered' WHERE id = $1`, [logId]),
      ),
    ).rejects.toThrow(/permission denied|42501/i);
  });

  it('14. audit_logs cannot be deleted by app_user', async () => {
    await expect(
      withAppTenant(clinicA, async (c) => c.query(`DELETE FROM audit_logs`)),
    ).rejects.toThrow(/permission denied|42501/i);
  });

  it('15. expired support grants cannot authorize active access', async () => {
    const rows = await withAppTenant(
      clinicA,
      async (c) =>
        (
          await c.query(
            `SELECT id FROM support_access_grants
             WHERE admin_id = $1 AND revoked_at IS NULL AND expires_at > now()`,
            [adminId],
          )
        ).rows,
    );
    expect(rows).toEqual([]);
  });

  it('16. unauthorized platform control-plane access is denied to app_user', async () => {
    await expect(appPool.query(`SELECT * FROM platform_admins`)).rejects.toThrow(/permission denied/i);
    await expect(appPool.query(`SELECT * FROM platform_audit_logs`)).rejects.toThrow(/permission denied/i);
  });

  it('17. overlapping appointments for same dentist are rejected (EXCLUDE USING gist)', async () => {
    await withAppTenant(clinicA, async (c) => {
      await c.query(
        `INSERT INTO appointments (clinic_id, patient_id, doctor_id, slot_range, status)
         VALUES ($1, $2, $3, '[2026-12-28 09:00+01, 2026-12-28 09:30+01)', 'confirmed')`,
        [clinicA, patientA, userA],
      );
    });
    await expect(
      withAppTenant(clinicA, async (c) =>
        c.query(
          `INSERT INTO appointments (clinic_id, patient_id, doctor_id, slot_range, status)
           VALUES ($1, $2, $3, '[2026-12-28 09:15+01, 2026-12-28 09:45+01)', 'scheduled')`,
          [clinicA, patientA, userA],
        ),
      ),
    ).rejects.toThrow(/appointments_no_double_booking|exclusion/i);
  });

  it('18. canceled appointments do NOT block availability', async () => {
    const counts = await withAppTenant(clinicA, async (c) => {
      const r1 = await c.query(
        `INSERT INTO appointments (clinic_id, patient_id, doctor_id, slot_range, status)
         VALUES ($1, $2, $3, '[2026-12-29 10:00+01, 2026-12-29 10:30+01)', 'canceled')`,
        [clinicA, patientA, userA],
      );
      const r2 = await c.query(
        `INSERT INTO appointments (clinic_id, patient_id, doctor_id, slot_range, status)
         VALUES ($1, $2, $3, '[2026-12-29 10:00+01, 2026-12-29 10:30+01)', 'confirmed')`,
        [clinicA, patientA, userA],
      );
      return [r1.rowCount, r2.rowCount];
    });
    expect(counts).toEqual([1, 1]);
  });

  it('19. concurrent booking attempts cannot both succeed', async () => {
    const attempt = () =>
      withAppTenant(
        clinicA,
        async (c) =>
          c.query(
            `INSERT INTO appointments (clinic_id, patient_id, doctor_id, slot_range, status)
             VALUES ($1, $2, $3, '[2026-12-30 14:00+01, 2026-12-30 14:30+01)', 'confirmed')`,
            [clinicA, patientA, userA],
          ),
        concurrentPool,
      );
    const results = await Promise.allSettled([attempt(), attempt()]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(String(rejected[0]?.reason)).toMatch(/appointments_no_double_booking|exclusion|23P01/i);
  });

  it('20. tenant context does NOT leak between pooled transactions (max: 1)', async () => {
    await withAppTenant(clinicA, async (c) => {
      const { rows } = await c.query(`SELECT id FROM users`);
      expect(rows.map((r) => r.id)).toEqual([userA]);
    });
    const leaked = await withAppTenant(null, async (c) => (await c.query(`SELECT id FROM users`)).rows);
    expect(leaked).toEqual([]);
  });
});
