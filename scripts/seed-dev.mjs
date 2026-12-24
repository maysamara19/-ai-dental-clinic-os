/**
 * Strictly DEV-ONLY synthetic seed script for local testing.
 * Refuses to run when NODE_ENV === 'production' unless ALLOW_DEV_SEED=true
 * and NEVER uses real patient data.
 */
import crypto from 'node:crypto';
import pg from 'pg';
import argon2 from 'argon2';

if (process.env.ALLOW_DEV_SEED !== 'true') {
  console.error('Refusing to seed: set ALLOW_DEV_SEED=true explicitly for local dev.');
  process.exit(1);
}

const connectionString = process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL;
if (!connectionString) {
  console.error('Missing MIGRATION_DATABASE_URL or DATABASE_URL.');
  process.exit(1);
}

const demoSlug = process.env.DEMO_CLINIC_SLUG || 'cabinet-demo';
const demoEmail = process.env.DEMO_ADMIN_EMAIL || 'demo@clinic.local';
const demoPassword =
  process.env.DEMO_ADMIN_PASSWORD || crypto.randomBytes(12).toString('base64url');

const pool = new pg.Pool({ connectionString });

try {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const clinicRes = await client.query(
      `INSERT INTO clinics (name, slug, default_locale, plan_tier, is_active)
       VALUES ($1, $2, 'ar', 'starter', true)
       ON CONFLICT (slug) DO UPDATE SET updated_at = now()
       RETURNING id`,
      ['Cabinet Demo (Synthetic)', demoSlug],
    );
    const clinicId = clinicRes.rows[0].id;

    await client.query(
      `INSERT INTO clinic_settings (clinic_id, wilaya, commune, timezone, currency)
       VALUES ($1, 'Bouira', 'Sour El Ghozlane', 'Africa/Algiers', 'DZD')
       ON CONFLICT (clinic_id) DO NOTHING`,
      [clinicId],
    );

    for (const r of [
      { slug: 'clinic_admin', name: 'Clinic Admin' },
      { slug: 'dentist', name: 'Dentist' },
      { slug: 'secretary', name: 'Secretary' },
    ]) {
      await client.query(
        `INSERT INTO roles (clinic_id, slug, name, is_system)
         VALUES ($1, $2, $3, true)
         ON CONFLICT (clinic_id, slug) DO NOTHING`,
        [clinicId, r.slug, r.name],
      );
    }

    const adminRoleRes = await client.query(
      `SELECT id FROM roles WHERE clinic_id = $1 AND slug = 'clinic_admin' LIMIT 1`,
      [clinicId],
    );
    const adminRoleId = adminRoleRes.rows[0].id;

    const passwordHash = await argon2.hash(demoPassword, { type: argon2.argon2id });

    const userRes = await client.query(
      `INSERT INTO users (clinic_id, email, full_name, password_hash, is_active)
       VALUES ($1, $2, $3, $4, true)
       ON CONFLICT (clinic_id, email) DO UPDATE SET password_hash = EXCLUDED.password_hash, is_active = true
       RETURNING id`,
      [clinicId, demoEmail, 'Dr Demo Admin', passwordHash],
    );
    const userId = userRes.rows[0].id;

    await client.query(
      `INSERT INTO user_roles (clinic_id, user_id, role_id)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, role_id) DO NOTHING`,
      [clinicId, userId, adminRoleId],
    );

    await client.query('COMMIT');
    console.log('=== LOCAL DEV SEED COMPLETE (SYNTHETIC DATA ONLY) ===');
    console.log(`Clinic ID (Identifiant): ${demoSlug}`);
    console.log(`Email: ${demoEmail}`);
    if (!process.env.DEMO_ADMIN_PASSWORD) {
      console.log(`Generated Password: ${demoPassword}`);
    } else {
      console.log('Password: (from DEMO_ADMIN_PASSWORD)');
    }
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
} finally {
  await pool.end();
}
