-- ==============================================================================
-- Rollback Script: 0000_rollback_phase2_foundation.sql
-- WARNING: DESTRUCTIVE! Only run manually on non-production / disposable dev DBs
-- after explicit approval. Never run automatically.
-- ==============================================================================

BEGIN;

DROP TABLE IF EXISTS audit_logs;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS user_roles;
DROP TABLE IF EXISTS role_permissions;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS roles;
DROP TABLE IF EXISTS permissions;
DROP TABLE IF EXISTS clinics;
DROP FUNCTION IF EXISTS current_tenant_id();

COMMIT;
