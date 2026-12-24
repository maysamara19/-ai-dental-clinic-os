#!/usr/bin/env bash
set -euo pipefail

# Isolated PostgreSQL 16 Restore Drill Script.
# NEVER run against production. Requires RESTORE_TEST_ADMIN_URL pointing to a clean test instance.

if [ "$#" -lt 1 ]; then
  echo "Usage: $0 <backup_file.dump|backup_file.dump.gpg>" >&2
  exit 1
fi

BACKUP_FILE="$1"
TARGET_DB="${RESTORE_TEST_DB_NAME:-ai_dental_restore_drill}"

if [ -z "${RESTORE_TEST_ADMIN_URL:-}" ]; then
  echo "ERROR: RESTORE_TEST_ADMIN_URL must be set (isolated test PostgreSQL 16 instance)." >&2
  exit 1
fi

case "${TARGET_DB}" in
  *prod*|*production*|*live*)
    echo "REFUSED: TARGET_DB (${TARGET_DB}) looks like a production database." >&2
    exit 1
    ;;
esac

if [ -f "${BACKUP_FILE}.sha256" ]; then
  echo "[drill] Verifying SHA-256 checksum..."
  sha256sum -c "${BACKUP_FILE}.sha256"
fi

START_TS="$(date +%s)"
WORK_DUMP="${BACKUP_FILE}"
CLEANUP_DUMP=""

if [[ "${BACKUP_FILE}" == *.gpg ]]; then
  if [ -z "${BACKUP_PASSPHRASE:-}" ]; then
    echo "ERROR: BACKUP_PASSPHRASE required to decrypt .gpg backup." >&2
    exit 1
  fi
  WORK_DUMP="$(mktemp /tmp/restore_drill_XXXXXX.dump)"
  CLEANUP_DUMP="${WORK_DUMP}"
  gpg --batch --yes --decrypt --passphrase-fd 3 3<<<"${BACKUP_PASSPHRASE}" \
    --output "${WORK_DUMP}" "${BACKUP_FILE}"
fi

trap 'if [ -n "${CLEANUP_DUMP}" ]; then rm -f "${CLEANUP_DUMP}"; fi' EXIT

echo "[drill] Recreating clean isolated database: ${TARGET_DB}"
psql "${RESTORE_TEST_ADMIN_URL}" -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS \"${TARGET_DB}\";"
psql "${RESTORE_TEST_ADMIN_URL}" -v ON_ERROR_STOP=1 -c "CREATE DATABASE \"${TARGET_DB}\";"

RESTORE_URL="$(echo "${RESTORE_TEST_ADMIN_URL}" | sed "s|/[^/?]*\(?.*\)\?$|/${TARGET_DB}\1|")"

echo "[drill] Restoring archive with pg_restore..."
pg_restore --no-owner --no-privileges --dbname="${RESTORE_URL}" "${WORK_DUMP}"

echo "[drill] Verifying schema, FORCE RLS count, and app_user NOBYPASSRLS..."
TABLE_COUNT="$(psql "${RESTORE_URL}" -tAc "SELECT count(*) FROM information_schema.tables WHERE table_schema='public';")"
RLS_COUNT="$(psql "${RESTORE_URL}" -tAc "SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' AND c.relforcerowsecurity=true;")"
BYPASS_CHECK="$(psql "${RESTORE_URL}" -tAc "SELECT COALESCE((SELECT rolbypassrls::text FROM pg_roles WHERE rolname='app_user'), 'role_missing');")"

END_TS="$(date +%s)"
RTO_SECONDS="$((END_TS - START_TS))"

echo "[drill] RESULTS:"
echo "  tables_public=${TABLE_COUNT}"
echo "  force_rls_tables=${RLS_COUNT}"
echo "  app_user_bypassrls=${BYPASS_CHECK}"
echo "  measured_rto_seconds=${RTO_SECONDS}"

if [ "${BYPASS_CHECK}" = "true" ]; then
  echo "FAIL: app_user has BYPASSRLS!" >&2
  exit 1
fi

echo "[drill] PASSED: Isolated restore drill completed in ${RTO_SECONDS}s."
