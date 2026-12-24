#!/usr/bin/env bash
set -euo pipefail
umask 077

# Encrypted PostgreSQL 16 Backup Script for AI Dental Clinic OS.
# Uses a dedicated BACKUP_DATABASE_URL (read-only backup role preferred)
# and never writes plaintext dumps with world-readable permissions.

if [ -z "${BACKUP_DATABASE_URL:-}" ]; then
  echo "ERROR: BACKUP_DATABASE_URL must be set (dedicated backup credential)." >&2
  exit 1
fi

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BASE_NAME="ai_dental_os_${STAMP}.dump"
DUMP_PATH="${BACKUP_DIR}/${BASE_NAME}"

mkdir -p "${BACKUP_DIR}"
echo "[backup] Starting pg_dump (custom format) -> ${DUMP_PATH}"
pg_dump --format=custom --no-owner --no-privileges --file="${DUMP_PATH}" "${BACKUP_DATABASE_URL}"

if [ -n "${BACKUP_PASSPHRASE:-}" ]; then
  echo "[backup] Encrypting archive with AES-256 (gpg symmetric)"
  gpg --batch --yes --symmetric --cipher-algo AES256 \
    --passphrase-fd 3 3<<<"${BACKUP_PASSPHRASE}" \
    --output "${DUMP_PATH}.gpg" "${DUMP_PATH}"
  shred -u "${DUMP_PATH}" 2>/dev/null || rm -f "${DUMP_PATH}"
  FINAL_FILE="${DUMP_PATH}.gpg"
else
  echo "[backup] WARNING: BACKUP_PASSPHRASE not set; archive is NOT encrypted at rest." >&2
  FINAL_FILE="${DUMP_PATH}"
fi

sha256sum "${FINAL_FILE}" > "${FINAL_FILE}.sha256"
echo "[backup] Checksum written -> ${FINAL_FILE}.sha256"

echo "[backup] Pruning backups older than ${RETENTION_DAYS} days"
find "${BACKUP_DIR}" -type f \( -name 'ai_dental_os_*.dump*' \) -mtime "+${RETENTION_DAYS}" -delete

echo "[backup] COMPLETED: ${FINAL_FILE}"
