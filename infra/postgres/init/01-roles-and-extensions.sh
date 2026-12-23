#!/bin/sh
set -eu

# Creates the required extensions and the restricted runtime `app_user` role.
# Runs ONLY on first PostgreSQL data-volume initialization.
# `migration_owner` is the POSTGRES_USER bootstrapped by the official image.
#
# Fixed in Phase 1.5 audit:
# - Avoided psql variable substitution inside DO $$ ... $$ dollar quotes.
# - Replaced invalid `GRANT CONNECT ON DATABASE current_database()` with :"db_name".

if [ -z "${APP_DB_PASSWORD:-}" ]; then
  echo "ERROR: APP_DB_PASSWORD must be set in environment." >&2
  exit 1
fi

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set=app_password="$APP_DB_PASSWORD" \
  --set=db_name="$POSTGRES_DB" <<'EOSQL'
-- Required extensions for UUID generation and double-booking EXCLUDE constraints
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- Runtime application role: strictly non-superuser, NO BYPASSRLS, cannot create DBs/roles
SELECT format(
  'CREATE ROLE app_user LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS',
  :'app_password'
)
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user')
\gexec

GRANT CONNECT ON DATABASE :"db_name" TO app_user;
GRANT USAGE ON SCHEMA public TO app_user;

-- Least-privilege defaults for future tables created by migration_owner.
-- Note: Append-only tables (audit_logs, clinical_record_versions) MUST explicitly
-- REVOKE UPDATE, DELETE FROM app_user in their migration scripts.
ALTER DEFAULT PRIVILEGES FOR ROLE CURRENT_USER IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_user;
ALTER DEFAULT PRIVILEGES FOR ROLE CURRENT_USER IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO app_user;
EOSQL
