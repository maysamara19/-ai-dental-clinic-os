# 07 — Backup and Restore

## Scripts Provided
- `scripts/backup-postgres.sh`: Uses dedicated `BACKUP_DATABASE_URL`, `pg_dump --format=custom --no-owner --no-privileges`, `umask 077`, optional AES-256 `gpg --symmetric` encryption via `BACKUP_PASSPHRASE`, writes `.sha256` checksum, prunes backups older than `RETENTION_DAYS` (default 14).
- `scripts/restore-drill.sh`: Refuses any DB name containing `prod`/`production`/`live`, verifies `.sha256`, decrypts `.gpg` if needed, restores to a clean isolated DB, verifies `public` table count, `FORCE RLS` table count, `app_user` `NOBYPASSRLS`, and prints `measured_rto_seconds`.

## Proposed Targets (NOT YET MEASURED IN PRODUCTION)
- **RPO target (proposed):** `<= 24h` (daily encrypted full dump) for pilot; `<= 15m` once WAL/PITR archiving is enabled on managed PostgreSQL 16.
- **RTO target (proposed):** `<= 2h` for full clean-instance restore.
- **Drill Status:** Scripts syntax-checked (`bash -n` PASS). **Live restore drill against a separate PostgreSQL 16 instance: `NOT TESTED`** (must be executed in Codespaces/staging before pilot).
