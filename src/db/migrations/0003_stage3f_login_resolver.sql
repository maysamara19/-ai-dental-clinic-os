-- ============================================================================
-- AI Dental Clinic OS — Migration 0003: Stage 3F Secure Login Resolver
-- Additive migration ONLY. Never modifies 0000, 0001, or 0002.
-- Must be executed as `migration_owner`.
-- ============================================================================

BEGIN;

-- Narrow SECURITY DEFINER login lookup strictly scoped by exact (clinic_slug, email).
-- Keeps FORCE RLS intact on `clinics` and `users`.
CREATE OR REPLACE FUNCTION resolve_clinic_login(p_clinic_slug text, p_email text)
RETURNS TABLE (
  clinic_id uuid,
  clinic_is_active boolean,
  user_id uuid,
  password_hash text,
  user_is_active boolean,
  totp_enabled boolean,
  failed_login_attempts integer,
  locked_until timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    c.id AS clinic_id,
    c.is_active AS clinic_is_active,
    u.id AS user_id,
    u.password_hash,
    u.is_active AS user_is_active,
    u.totp_enabled,
    u.failed_login_attempts,
    u.locked_until
  FROM clinics c
  INNER JOIN users u ON u.clinic_id = c.id
  WHERE lower(c.slug) = lower(p_clinic_slug)
    AND lower(u.email) = lower(p_email)
  LIMIT 1;
$$;

REVOKE ALL ON FUNCTION resolve_clinic_login(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION resolve_clinic_login(text, text) TO app_user;

COMMIT;
