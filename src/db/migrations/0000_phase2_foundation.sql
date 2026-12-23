-- ==============================================================================
-- Phase 2 Migration: 0000_phase2_foundation.sql
-- Run ONLY as `migration_owner` (NEVER as `app_user`).
-- Implements: 8 foundation tables, composite tenant-aware FKs, FORCE RLS,
-- least-privilege grants, append-only audit_logs, and system permissions seed.
-- ==============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- 1. clinics (tenant root)
CREATE TABLE IF NOT EXISTS clinics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL,
  default_locale text NOT NULL DEFAULT 'fr',
  plan_tier text NOT NULL DEFAULT 'starter',
  ai_monthly_cap integer NOT NULL DEFAULT 0,
  monthly_price_dzd bigint NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clinics_default_locale_ck CHECK (default_locale IN ('ar', 'fr', 'en')),
  CONSTRAINT clinics_monthly_price_nonneg_ck CHECK (monthly_price_dzd >= 0),
  CONSTRAINT clinics_ai_cap_nonneg_ck CHECK (ai_monthly_cap >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS clinics_slug_uk ON clinics (slug);

-- 2. permissions (global read-only catalog)
CREATE TABLE IF NOT EXISTS permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL,
  description text NOT NULL,
  is_system boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS permissions_code_uk ON permissions (code);

-- 3. roles
CREATE TABLE IF NOT EXISTS roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  name text NOT NULL,
  slug text NOT NULL,
  description text,
  is_system boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS roles_clinic_id_id_uk ON roles (clinic_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS roles_clinic_id_slug_uk ON roles (clinic_id, slug);
CREATE INDEX IF NOT EXISTS roles_clinic_id_idx ON roles (clinic_id);

-- 4. users
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  email text NOT NULL,
  full_name text NOT NULL,
  password_hash text NOT NULL,
  totp_enabled boolean NOT NULL DEFAULT false,
  totp_secret_encrypted text,
  is_active boolean NOT NULL DEFAULT true,
  failed_login_attempts integer NOT NULL DEFAULT 0,
  locked_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_failed_attempts_nonneg_ck CHECK (failed_login_attempts >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS users_clinic_id_id_uk ON users (clinic_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS users_clinic_id_email_uk ON users (clinic_id, email);
CREATE INDEX IF NOT EXISTS users_clinic_id_idx ON users (clinic_id);

-- 5. role_permissions
CREATE TABLE IF NOT EXISTS role_permissions (
  clinic_id uuid NOT NULL,
  role_id uuid NOT NULL,
  permission_id uuid NOT NULL REFERENCES permissions (id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (role_id, permission_id),
  CONSTRAINT role_permissions_clinic_role_fk
    FOREIGN KEY (clinic_id, role_id) REFERENCES roles (clinic_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS role_permissions_clinic_id_idx ON role_permissions (clinic_id);

-- 6. user_roles
CREATE TABLE IF NOT EXISTS user_roles (
  clinic_id uuid NOT NULL,
  user_id uuid NOT NULL,
  role_id uuid NOT NULL,
  assigned_by_user_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role_id),
  CONSTRAINT user_roles_clinic_user_fk
    FOREIGN KEY (clinic_id, user_id) REFERENCES users (clinic_id, id) ON DELETE CASCADE,
  CONSTRAINT user_roles_clinic_role_fk
    FOREIGN KEY (clinic_id, role_id) REFERENCES roles (clinic_id, id) ON DELETE CASCADE,
  CONSTRAINT user_roles_clinic_assigned_by_fk
    FOREIGN KEY (clinic_id, assigned_by_user_id) REFERENCES users (clinic_id, id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS user_roles_clinic_id_idx ON user_roles (clinic_id);

-- 7. sessions
CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  user_id uuid NOT NULL,
  token_hash text NOT NULL,
  device_label text,
  ip_address text,
  user_agent text,
  mfa_verified_at timestamptz,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sessions_clinic_user_fk
    FOREIGN KEY (clinic_id, user_id) REFERENCES users (clinic_id, id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS sessions_token_hash_uk ON sessions (token_hash);
CREATE INDEX IF NOT EXISTS sessions_clinic_user_idx ON sessions (clinic_id, user_id);
CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions (expires_at);

-- 8. audit_logs (append-only)
CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  actor_user_id uuid,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address text,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT audit_logs_clinic_actor_fk
    FOREIGN KEY (clinic_id, actor_user_id) REFERENCES users (clinic_id, id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS audit_logs_clinic_occurred_idx ON audit_logs (clinic_id, occurred_at);
CREATE INDEX IF NOT EXISTS audit_logs_resource_idx ON audit_logs (clinic_id, resource_type, resource_id);

-- ==============================================================================
-- Helper Function: Strict Fail-Closed Tenant UUID Resolver
-- Returns NULL when app.current_clinic_id is unset, empty, or malformed UUID.
-- ==============================================================================
CREATE OR REPLACE FUNCTION current_tenant_id() RETURNS uuid
LANGUAGE plpgsql STABLE AS $$
DECLARE
  raw_val text;
BEGIN
  raw_val := NULLIF(current_setting('app.current_clinic_id', true), '');
  IF raw_val IS NULL THEN
    RETURN NULL;
  END IF;
  RETURN raw_val::uuid;
EXCEPTION WHEN invalid_text_representation THEN
  RETURN NULL;
END;
$$;

-- ==============================================================================
-- Row-Level Security (ENABLE + FORCE)
-- ==============================================================================

-- clinics: app_user can only SELECT its own active clinic row
ALTER TABLE clinics ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinics FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS clinics_select_own ON clinics;
CREATE POLICY clinics_select_own ON clinics
  FOR SELECT TO app_user
  USING (id = current_tenant_id());

-- roles
ALTER TABLE roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE roles FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS roles_tenant_select ON roles;
DROP POLICY IF EXISTS roles_tenant_insert ON roles;
DROP POLICY IF EXISTS roles_tenant_update ON roles;
DROP POLICY IF EXISTS roles_tenant_delete ON roles;
CREATE POLICY roles_tenant_select ON roles FOR SELECT TO app_user USING (clinic_id = current_tenant_id());
CREATE POLICY roles_tenant_insert ON roles FOR INSERT TO app_user WITH CHECK (clinic_id = current_tenant_id());
CREATE POLICY roles_tenant_update ON roles FOR UPDATE TO app_user USING (clinic_id = current_tenant_id()) WITH CHECK (clinic_id = current_tenant_id());
CREATE POLICY roles_tenant_delete ON roles FOR DELETE TO app_user USING (clinic_id = current_tenant_id());

-- users
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS users_tenant_select ON users;
DROP POLICY IF EXISTS users_tenant_insert ON users;
DROP POLICY IF EXISTS users_tenant_update ON users;
DROP POLICY IF EXISTS users_tenant_delete ON users;
CREATE POLICY users_tenant_select ON users FOR SELECT TO app_user USING (clinic_id = current_tenant_id());
CREATE POLICY users_tenant_insert ON users FOR INSERT TO app_user WITH CHECK (clinic_id = current_tenant_id());
CREATE POLICY users_tenant_update ON users FOR UPDATE TO app_user USING (clinic_id = current_tenant_id()) WITH CHECK (clinic_id = current_tenant_id());
CREATE POLICY users_tenant_delete ON users FOR DELETE TO app_user USING (clinic_id = current_tenant_id());

-- role_permissions
ALTER TABLE role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_permissions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS role_permissions_tenant_select ON role_permissions;
DROP POLICY IF EXISTS role_permissions_tenant_insert ON role_permissions;
DROP POLICY IF EXISTS role_permissions_tenant_update ON role_permissions;
DROP POLICY IF EXISTS role_permissions_tenant_delete ON role_permissions;
CREATE POLICY role_permissions_tenant_select ON role_permissions FOR SELECT TO app_user USING (clinic_id = current_tenant_id());
CREATE POLICY role_permissions_tenant_insert ON role_permissions FOR INSERT TO app_user WITH CHECK (clinic_id = current_tenant_id());
CREATE POLICY role_permissions_tenant_update ON role_permissions FOR UPDATE TO app_user USING (clinic_id = current_tenant_id()) WITH CHECK (clinic_id = current_tenant_id());
CREATE POLICY role_permissions_tenant_delete ON role_permissions FOR DELETE TO app_user USING (clinic_id = current_tenant_id());

-- user_roles
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS user_roles_tenant_select ON user_roles;
DROP POLICY IF EXISTS user_roles_tenant_insert ON user_roles;
DROP POLICY IF EXISTS user_roles_tenant_update ON user_roles;
DROP POLICY IF EXISTS user_roles_tenant_delete ON user_roles;
CREATE POLICY user_roles_tenant_select ON user_roles FOR SELECT TO app_user USING (clinic_id = current_tenant_id());
CREATE POLICY user_roles_tenant_insert ON user_roles FOR INSERT TO app_user WITH CHECK (clinic_id = current_tenant_id());
CREATE POLICY user_roles_tenant_update ON user_roles FOR UPDATE TO app_user USING (clinic_id = current_tenant_id()) WITH CHECK (clinic_id = current_tenant_id());
CREATE POLICY user_roles_tenant_delete ON user_roles FOR DELETE TO app_user USING (clinic_id = current_tenant_id());

-- sessions
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS sessions_tenant_select ON sessions;
DROP POLICY IF EXISTS sessions_tenant_insert ON sessions;
DROP POLICY IF EXISTS sessions_tenant_update ON sessions;
DROP POLICY IF EXISTS sessions_tenant_delete ON sessions;
CREATE POLICY sessions_tenant_select ON sessions FOR SELECT TO app_user USING (clinic_id = current_tenant_id());
CREATE POLICY sessions_tenant_insert ON sessions FOR INSERT TO app_user WITH CHECK (clinic_id = current_tenant_id());
CREATE POLICY sessions_tenant_update ON sessions FOR UPDATE TO app_user USING (clinic_id = current_tenant_id()) WITH CHECK (clinic_id = current_tenant_id());
CREATE POLICY sessions_tenant_delete ON sessions FOR DELETE TO app_user USING (clinic_id = current_tenant_id());

-- audit_logs (append-only: SELECT + INSERT only!)
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS audit_logs_tenant_select ON audit_logs;
DROP POLICY IF EXISTS audit_logs_tenant_insert ON audit_logs;
CREATE POLICY audit_logs_tenant_select ON audit_logs FOR SELECT TO app_user USING (clinic_id = current_tenant_id());
CREATE POLICY audit_logs_tenant_insert ON audit_logs FOR INSERT TO app_user WITH CHECK (clinic_id = current_tenant_id());

-- ==============================================================================
-- Least-Privilege Grants for app_user
-- ==============================================================================
GRANT SELECT ON clinics TO app_user;
REVOKE INSERT, UPDATE, DELETE ON clinics FROM app_user;

GRANT SELECT ON permissions TO app_user;
REVOKE INSERT, UPDATE, DELETE ON permissions FROM app_user;

GRANT SELECT, INSERT, UPDATE, DELETE ON roles, users, role_permissions, user_roles, sessions TO app_user;

GRANT SELECT, INSERT ON audit_logs TO app_user;
REVOKE UPDATE, DELETE ON audit_logs FROM app_user;

-- Seed baseline system permissions (idempotent)
INSERT INTO permissions (code, description, is_system) VALUES
  ('users.manage', 'Create, update, and deactivate users within the clinic', true),
  ('roles.manage', 'Manage clinic roles and permission assignments', true),
  ('audit.view', 'Read clinic audit logs', true),
  ('clinical.view', 'View restricted clinical records', true),
  ('clinical.write', 'Create and version clinical records', true),
  ('documents.view', 'View private medical documents via signed URLs', true),
  ('documents.export', 'Download or export private medical documents', true),
  ('billing.view', 'View invoices and payment history', true),
  ('billing.record_payment', 'Record cash or BaridiMob payments', true),
  ('billing.verify_baridimob', 'Manually verify BaridiMob payment references', true),
  ('billing.issue_credit_note', 'Issue auditable credit notes against invoices', true),
  ('knowledge_base.edit', 'Update approved clinic knowledge base content', true),
  ('patients.export', 'Export patient data (audited)', true)
ON CONFLICT (code) DO NOTHING;

COMMIT;
