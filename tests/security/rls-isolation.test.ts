import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import crypto from 'node:crypto';

/**
 * Real PostgreSQL RLS Cross-Tenant Isolation Test Suite.
 *
 * Requires a live PostgreSQL 16 instance with `0000_phase2_foundation.sql` applied.
 * - Uses `MIGRATION_DATABASE_URL` ONLY to seed/clean up synthetic Clinic A & Clinic B rows.
 * - Runs ALL security assertions using `DATABASE_URL` (restricted `app_user` role).
 *
 * Run inside GitHub Codespaces / local dev:
 *   set -a && source .env.local && set +a
 *   RUN_RLS_TESTS=true npm run test:rls
 */
const runLive =
  process.env.RUN_RLS_TESTS === 'true' &&
  Boolean(process.env.DATABASE_URL) &&
  Boolean(process.env.MIGRATION_DATABASE_URL);

describe.skipIf(!runLive)('PostgreSQL RLS cross-tenant isolation (real app_user)', () => {
  const clinicA = crypto.randomUUID();
  const clinicB = crypto.randomUUID();
  const userA = crypto.randomUUID();
  const userB = crypto.randomUUID();
  const roleA = crypto.randomUUID();
  const roleB = crypto.randomUUID();

  let adminPool: Pool;
  let appPool: Pool;

  beforeAll(async () => {
    adminPool = new Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
    appPool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });

    // Seed two synthetic clinics, users, and roles via migration_owner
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
  });

  afterAll(async () => {
    if (adminPool) {
      await adminPool.query(`DELETE FROM audit_logs WHERE clinic_id IN ($1, $2)`, [clinicA, clinicB]);
      await adminPool.query(`DELETE FROM user_roles WHERE clinic_id IN ($1, $2)`, [clinicA, clinicB]);
      await adminPool.query(`DELETE FROM sessions WHERE clinic_id IN ($1, $2)`, [clinicA, clinicB]);
      await adminPool.query(`DELETE FROM users WHERE clinic_id IN ($1, $2)`, [clinicA, clinicB]);
      await adminPool.query(`DELETE FROM roles WHERE clinic_id IN ($1, $2)`, [clinicA, clinicB]);
      await adminPool.query(`DELETE FROM clinics WHERE id IN ($1, $2)`, [clinicA, clinicB]);
      await adminPool.end();
    }
    if (appPool) {
      await appPool.end();
    }
  });

  async function withAppTenant<T>(
    clinicId: string | null,
    fn: (client: import('pg').PoolClient) => Promise<T>,
  ): Promise<T> {
    const client = await appPool.connect();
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

  it('1. verifies app_user is NOT superuser and CANNOT bypass RLS', async () => {
    const { rows } = await appPool.query(
      `SELECT current_user, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user`,
    );
    expect(rows[0].current_user).toBe('app_user');
    expect(rows[0].rolsuper).toBe(false);
    expect(rows[0].rolbypassrls).toBe(false);
  });

  it('2. verifies FORCE ROW LEVEL SECURITY is enabled on tenant tables', async () => {
    const { rows } = await adminPool.query(
      `SELECT relname, relrowsecurity, relforcerowsecurity
       FROM pg_class
       WHERE relname IN ('clinics', 'roles', 'users', 'role_permissions', 'user_roles', 'sessions', 'audit_logs')`,
    );
    expect(rows.length).toBe(7);
    for (const row of rows) {
      expect(row.relrowsecurity).toBe(true);
      expect(row.relforcerowsecurity).toBe(true);
    }
  });

  it('3. Clinic A cannot read Clinic B users or clinics (without WHERE clause)', async () => {
    const users = await withAppTenant(clinicA, async (c) => (await c.query(`SELECT id FROM users`)).rows);
    expect(users.map((u) => u.id)).toEqual([userA]);

    const clinicsRows = await withAppTenant(
      clinicA,
      async (c) => (await c.query(`SELECT id FROM clinics`)).rows,
    );
    expect(clinicsRows.map((x) => x.id)).toEqual([clinicA]);
  });

  it('4. Clinic A cannot update Clinic B records', async () => {
    const res = await withAppTenant(clinicA, async (c) =>
      c.query(`UPDATE users SET full_name = 'HACKED' WHERE id = $1`, [userB]),
    );
    expect(res.rowCount).toBe(0);
  });

  it('5. Clinic A cannot delete Clinic B records', async () => {
    const res = await withAppTenant(clinicA, async (c) =>
      c.query(`DELETE FROM users WHERE id = $1`, [userB]),
    );
    expect(res.rowCount).toBe(0);
  });

  it('6. Clinic A cannot insert records referencing Clinic B role (composite FK + RLS)', async () => {
    await expect(
      withAppTenant(clinicA, async (c) =>
        c.query(
          `INSERT INTO user_roles (clinic_id, user_id, role_id) VALUES ($1, $2, $3)`,
          [clinicA, userA, roleB],
        ),
      ),
    ).rejects.toThrow();
  });

  it('7. missing tenant context denies access (returns 0 rows)', async () => {
    const rows = await withAppTenant(null, async (c) => (await c.query(`SELECT id FROM users`)).rows);
    expect(rows).toEqual([]);
  });

  it('8. invalid UUID tenant context fails closed (returns 0 rows)', async () => {
    const rows = await withAppTenant(
      'not-a-valid-uuid',
      async (c) => (await c.query(`SELECT id FROM users`)).rows,
    );
    expect(rows).toEqual([]);
  });

  it('9. tenant context does NOT leak between pooled transactions (max: 1)', async () => {
    await withAppTenant(clinicA, async (c) => {
      const { rows } = await c.query(`SELECT id FROM users`);
      expect(rows.map((r) => r.id)).toEqual([userA]);
    });
    // Next transaction on the SAME single pooled connection with NO tenant set
    const leaked = await withAppTenant(null, async (c) => (await c.query(`SELECT id FROM users`)).rows);
    expect(leaked).toEqual([]);
  });

  it('10. app_user cannot UPDATE or DELETE append-only audit_logs', async () => {
    const logId = crypto.randomUUID();
    await withAppTenant(clinicA, async (c) => {
      await c.query(
        `INSERT INTO audit_logs (id, clinic_id, actor_user_id, action, resource_type) VALUES ($1, $2, $3, 'test.event', 'user')`,
        [logId, clinicA, userA],
      );
    });
    await expect(
      withAppTenant(clinicA, async (c) =>
        c.query(`UPDATE audit_logs SET action = 'tampered' WHERE id = $1`, [logId]),
      ),
    ).rejects.toThrow();
    await expect(
      withAppTenant(clinicA, async (c) =>
        c.query(`DELETE FROM audit_logs WHERE id = $1`, [logId]),
      ),
    ).rejects.toThrow();
  });
});
