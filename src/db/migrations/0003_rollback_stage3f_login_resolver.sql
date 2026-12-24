-- Rollback for 0003_stage3f_login_resolver.sql
BEGIN;
DROP FUNCTION IF EXISTS resolve_clinic_login(text, text);
COMMIT;
