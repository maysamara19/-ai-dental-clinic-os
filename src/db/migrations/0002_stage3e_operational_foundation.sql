-- ============================================================================
-- AI Dental Clinic OS — Migration 0002: Stage 3E Operational Foundation
-- Additive migration ONLY. Never modifies 0000 or 0001.
-- Must be executed as `migration_owner`.
-- ============================================================================

BEGIN;

-- 1. Clinic settings additive fields (Algeria wilaya/commune & business metadata)
ALTER TABLE clinic_settings
  ADD COLUMN IF NOT EXISTS wilaya text,
  ADD COLUMN IF NOT EXISTS commune text,
  ADD COLUMN IF NOT EXISTS business_info jsonb NOT NULL DEFAULT '{}'::jsonb;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'clinic_settings_currency_dzd_ck'
  ) THEN
    ALTER TABLE clinic_settings
      ADD CONSTRAINT clinic_settings_currency_dzd_ck CHECK (currency = 'DZD');
  END IF;
END $$;

-- 2. Patient additive administrative fields (no clinical free text)
ALTER TABLE patients
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS consent_status text NOT NULL DEFAULT 'pending';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'patients_consent_status_ck'
  ) THEN
    ALTER TABLE patients
      ADD CONSTRAINT patients_consent_status_ck
      CHECK (consent_status IN ('pending', 'granted', 'revoked'));
  END IF;
END $$;

-- 3. Usage counters additive fields for atomic quota enforcement
ALTER TABLE clinic_usage_counters
  ADD COLUMN IF NOT EXISTS active_users_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS patients_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS appointments_count integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'clinic_usage_counts_nonneg_ck'
  ) THEN
    ALTER TABLE clinic_usage_counters
      ADD CONSTRAINT clinic_usage_counts_nonneg_ck
      CHECK (
        active_users_count >= 0
        AND patients_count >= 0
        AND appointments_count >= 0
        AND ai_turns_used >= 0
        AND messages_sent >= 0
        AND storage_bytes_used >= 0
      );
  END IF;
END $$;

-- 4. Tenant-scoped team invitations (single-use CSPRNG token hash only)
CREATE TABLE IF NOT EXISTS team_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
  email text NOT NULL,
  full_name text NOT NULL,
  role_slug text NOT NULL CHECK (role_slug IN ('clinic_admin', 'dentist', 'secretary')),
  token_hash text NOT NULL,
  invited_by_user_id uuid,
  expires_at timestamptz NOT NULL,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT team_invitations_clinic_inviter_fk
    FOREIGN KEY (clinic_id, invited_by_user_id)
    REFERENCES users (clinic_id, id)
    ON DELETE SET NULL (invited_by_user_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS team_invitations_token_hash_uk ON team_invitations (token_hash);
CREATE INDEX IF NOT EXISTS team_invitations_clinic_idx ON team_invitations (clinic_id);
CREATE INDEX IF NOT EXISTS team_invitations_clinic_email_idx ON team_invitations (clinic_id, email);

ALTER TABLE team_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_invitations FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS team_invitations_tenant_isolation ON team_invitations;
CREATE POLICY team_invitations_tenant_isolation ON team_invitations
  USING (clinic_id = current_setting('app.current_clinic_id', true)::uuid)
  WITH CHECK (clinic_id = current_setting('app.current_clinic_id', true)::uuid);

GRANT SELECT, INSERT, UPDATE ON team_invitations TO app_user;
REVOKE DELETE ON team_invitations FROM app_user;

-- 5. Platform admin sessions (isolated control plane; NO access for app_user)
CREATE TABLE IF NOT EXISTS platform_admin_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL REFERENCES platform_admins(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  ip_address text,
  user_agent text,
  mfa_verified_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS platform_admin_sessions_token_hash_uk ON platform_admin_sessions (token_hash);
CREATE INDEX IF NOT EXISTS platform_admin_sessions_admin_idx ON platform_admin_sessions (admin_id);
REVOKE ALL ON platform_admin_sessions FROM app_user;

-- 6. Clinic onboarding requests (platform-controlled; NO access for app_user)
CREATE TABLE IF NOT EXISTS clinic_onboarding_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_name text NOT NULL,
  clinic_slug text NOT NULL,
  wilaya text,
  commune text,
  admin_full_name text NOT NULL,
  admin_email text NOT NULL,
  requested_plan_id uuid REFERENCES subscription_plans(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'provisioned', 'rejected')),
  provisioned_clinic_id uuid REFERENCES clinics(id) ON DELETE SET NULL,
  reviewed_by_admin_id uuid REFERENCES platform_admins(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS clinic_onboarding_slug_uk ON clinic_onboarding_requests (clinic_slug);
REVOKE ALL ON clinic_onboarding_requests FROM app_user;

-- 7. Subscription lifecycle events (immutable history; SELECT-only for app_user)
CREATE TABLE IF NOT EXISTS subscription_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
  subscription_id uuid NOT NULL REFERENCES clinic_subscriptions(id) ON DELETE RESTRICT,
  from_status text,
  to_status text NOT NULL,
  from_plan_id uuid REFERENCES subscription_plans(id) ON DELETE SET NULL,
  to_plan_id uuid REFERENCES subscription_plans(id) ON DELETE SET NULL,
  actor_admin_id uuid REFERENCES platform_admins(id) ON DELETE SET NULL,
  reason text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS subscription_events_clinic_idx ON subscription_events (clinic_id, occurred_at);
CREATE INDEX IF NOT EXISTS subscription_events_sub_idx ON subscription_events (subscription_id);

ALTER TABLE subscription_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_events FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS subscription_events_tenant_read ON subscription_events;
CREATE POLICY subscription_events_tenant_read ON subscription_events
  FOR SELECT
  USING (clinic_id = current_setting('app.current_clinic_id', true)::uuid);

GRANT SELECT ON subscription_events TO app_user;
REVOKE INSERT, UPDATE, DELETE ON subscription_events FROM app_user;

-- 8. Explicit auditable manual payment verification records (SELECT-only for app_user)
CREATE TABLE IF NOT EXISTS subscription_payment_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics(id) ON DELETE RESTRICT,
  invoice_id uuid NOT NULL REFERENCES subscription_invoices(id) ON DELETE RESTRICT,
  amount_dzd bigint NOT NULL CHECK (amount_dzd > 0),
  payment_method text NOT NULL
    CHECK (payment_method IN ('manual_bank', 'baridimob_manual', 'ccp_manual', 'cash')),
  external_reference text,
  status text NOT NULL DEFAULT 'pending_verification'
    CHECK (status IN ('pending_verification', 'verified', 'rejected')),
  recorded_by_admin_id uuid REFERENCES platform_admins(id) ON DELETE SET NULL,
  verified_by_admin_id uuid REFERENCES platform_admins(id) ON DELETE SET NULL,
  verified_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS sub_payment_records_clinic_idx ON subscription_payment_records (clinic_id);
CREATE INDEX IF NOT EXISTS sub_payment_records_invoice_idx ON subscription_payment_records (invoice_id);

ALTER TABLE subscription_payment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_payment_records FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS sub_payment_records_tenant_read ON subscription_payment_records;
CREATE POLICY sub_payment_records_tenant_read ON subscription_payment_records
  FOR SELECT
  USING (clinic_id = current_setting('app.current_clinic_id', true)::uuid);

GRANT SELECT ON subscription_payment_records TO app_user;
REVOKE INSERT, UPDATE, DELETE ON subscription_payment_records FROM app_user;

-- 9. Narrow SECURITY DEFINER session resolver for fail-closed cookie authentication
-- Looks up strictly ONE session by exact SHA-256 token hash without exposing other rows.
CREATE OR REPLACE FUNCTION resolve_clinic_session(p_token_hash text)
RETURNS TABLE (
  session_id uuid,
  clinic_id uuid,
  user_id uuid,
  mfa_verified_at timestamptz,
  expires_at timestamptz,
  revoked_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT s.id, s.clinic_id, s.user_id, s.mfa_verified_at, s.expires_at, s.revoked_at
  FROM sessions s
  WHERE s.token_hash = p_token_hash
    AND length(p_token_hash) = 64
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION resolve_clinic_session(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION resolve_clinic_session(text) TO app_user;

-- 10. Allow clinic_admin to update permitted clinic profile fields on `clinics`
-- (RLS restricts row visibility strictly to current_clinic_id)
GRANT UPDATE (name, default_locale, updated_at) ON clinics TO app_user;

COMMIT;
