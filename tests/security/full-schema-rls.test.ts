import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Pool } from 'pg';
import crypto from 'node:crypto';

/**
 * Stage 3B Full-Schema Live Security Tests (PostgreSQL 16 + app_user).
 * Verifies:
 * 1. FORCE RLS on newly added tenant tables (patients, appointments, invoices, etc.)
 * 2. Double-booking EXCLUDE constraint rejects overlapping doctor slots
 * 3. Cross-clinic patient/appointment isolation
 * 4. Control-plane isolation (app_user cannot read platform_admins)
 * 5. Append-only revokes on clinical_record_versions & credit_notes
 * 6. No invoice deletion by app_user
 */
const runLive =
  process.env.RUN_RLS_TESTS === 'true' &&
  Boolean(process.env.DATABASE_URL) &&
  Boolean(process.env.MIGRATION_DATABASE_URL);

describe.skipIf(!runLive)('Stage 3B full-schema security & constraints (real app_user)', () => {
  const clinicA = crypto.randomUUID();
  const clinicB = crypto.randomUUID();
  const docA = crypto.randomUUID();
  const patientA = crypto.randomUUID();
  const patientB = crypto.randomUUID();

  let adminPool: Pool;
  let appPool: Pool;

  beforeAll(async () => {
    adminPool = new Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
    appPool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });

    await adminPool.query(
      `INSERT INTO clinics (id, name, slug) VALUES ($1, 'Stage3B A', $2), ($3, 'Stage3B B', $4)`,
      [clinicA, `s3b-a-${clinicA.slice(0, 8)}`, clinicB, `s3b-b-${clinicB.slice(0, 8)}`],
    );
    await adminPool.query(
      `INSERT INTO users (id, clinic_id, email, full_name, password_hash) VALUES ($1, $2, 'doca@test.local', 'Dr A', '$argon2id$v=19$m=19456,t=2,p=1$fake$h')`,
      [docA, clinicA],
    );
    await adminPool.query(
      `INSERT INTO patients (id, clinic_id, full_name) VALUES ($1, $2, 'Patient A'), ($3, $4, 'Patient B')`,
      [patientA, clinicA, patientB, clinicB],
    );
  });

  afterAll(async () => {
    if (adminPool) {
      await adminPool.query(`DELETE FROM appointments WHERE clinic_id IN ($1, $2)`, [clinicA, clinicB]);
      await adminPool.query(`DELETE FROM patients WHERE clinic_id IN ($1, $2)`, [clinicA, clinicB]);
      await adminPool.query(`DELETE FROM users WHERE clinic_id IN ($1, $2)`, [clinicA, clinicB]);
      await adminPool.query(`DELETE FROM clinics WHERE id IN ($1, $2)`, [clinicA, clinicB]);
      await adminPool.end();
    }
    if (appPool) await appPool.end();
  });

  async function withTenant<T>(clinicId: string, fn: (c: import('pg').PoolClient) => Promise<T>) {
    const c = await appPool.connect();
    try {
      await c.query('BEGIN');
      await c.query(`SELECT set_config('app.current_clinic_id', $1, true)`, [clinicId]);
      const res = await fn(c);
      await c.query('COMMIT');
      return res;
    } catch (err) {
      await c.query('ROLLBACK');
      throw err;
    } finally {
      c.release();
    }
  }

  it('1. Clinic A sees only Clinic A patients (zero leak)', async () => {
    const rows = await withTenant(clinicA, async (c) => (await c.query(`SELECT id FROM patients`)).rows);
    expect(rows.map((r) => r.id)).toEqual([patientA]);
  });

  it('2. app_user is blocked from platform_admins control-plane table', async () => {
    await expect(appPool.query(`SELECT * FROM platform_admins`)).rejects.toThrow(/permission denied/i);
  });

  it('3. prevents overlapping appointments for same doctor (EXCLUDE USING gist)', async () => {
    await withTenant(clinicA, async (c) => {
      await c.query(
        `INSERT INTO appointments (clinic_id, patient_id, doctor_id, slot_range, status)
         VALUES ($1, $2, $3, '[2026-12-25 09:00+01, 2026-12-25 09:30+01)', 'confirmed')`,
        [clinicA, patientA, docA],
      );
    });

    await expect(
      withTenant(clinicA, async (c) =>
        c.query(
          `INSERT INTO appointments (clinic_id, patient_id, doctor_id, slot_range, status)
           VALUES ($1, $2, $3, '[2026-12-25 09:15+01, 2026-12-25 09:45+01)', 'scheduled')`,
          [clinicA, patientA, docA],
        ),
      ),
    ).rejects.toThrow(/appointments_no_double_booking|exclusion/i);
  });

  it('4. app_user cannot DELETE invoices or UPDATE clinical_record_versions', async () => {
    await expect(
      withTenant(clinicA, async (c) => c.query(`DELETE FROM invoices`)),
    ).rejects.toThrow(/permission denied/i);
    await expect(
      withTenant(clinicA, async (c) => c.query(`UPDATE clinical_record_versions SET change_reason = 'x'`)),
    ).rejects.toThrow(/permission denied/i);
  });

  it('5. Clinic A cannot create an appointment referencing Clinic B patient', async () => {
    await expect(
      withTenant(clinicA, async (c) =>
        c.query(
          `INSERT INTO appointments (clinic_id, patient_id, doctor_id, slot_range, status)
           VALUES ($1, $2, $3, '[2026-12-26 10:00+01, 2026-12-26 10:30+01)', 'scheduled')`,
          [clinicA, patientB, docA],
        ),
      ),
    ).rejects.toThrow(/foreign key constraint|appointments_clinic_patient_fk|23503/i);
  });
});
