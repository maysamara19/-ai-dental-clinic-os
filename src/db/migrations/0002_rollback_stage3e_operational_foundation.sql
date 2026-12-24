-- ============================================================================
-- Rollback for 0002_stage3e_operational_foundation.sql
-- WARNING: Dropping tables/columns discards Stage 3E operational data.
-- Execute only on non-production databases or after verified backup.
-- ============================================================================

BEGIN;

REVOKE UPDATE (name, default_locale, updated_at) ON clinics FROM app_user;
DROP FUNCTION IF EXISTS resolve_clinic_session(text);
DROP TABLE IF EXISTS subscription_payment_records;
DROP TABLE IF EXISTS subscription_events;
DROP TABLE IF EXISTS clinic_onboarding_requests;
DROP TABLE IF EXISTS platform_admin_sessions;
DROP TABLE IF EXISTS team_invitations;

ALTER TABLE clinic_usage_counters
  DROP CONSTRAINT IF EXISTS clinic_usage_counts_nonneg_ck,
  DROP COLUMN IF EXISTS active_users_count,
  DROP COLUMN IF EXISTS patients_count,
  DROP COLUMN IF EXISTS appointments_count;

ALTER TABLE patients
  DROP CONSTRAINT IF EXISTS patients_consent_status_ck,
  DROP COLUMN IF EXISTS address,
  DROP COLUMN IF EXISTS consent_status;

ALTER TABLE clinic_settings
  DROP CONSTRAINT IF EXISTS clinic_settings_currency_dzd_ck,
  DROP COLUMN IF EXISTS wilaya,
  DROP COLUMN IF EXISTS commune,
  DROP COLUMN IF EXISTS business_info;

COMMIT;
