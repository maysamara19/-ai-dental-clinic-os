# 16 — Operations Handbook (Founder-Independent)

## System Overview
- Modular monolith: Next.js 15 App Router, TypeScript strict, Drizzle ORM, PostgreSQL 16 (`FORCE RLS`, `app_user` `NOBYPASSRLS`).
- Platform control plane isolated on `PLATFORM_DATABASE_URL`.
- Money stored strictly as integer DZD (`bigint`).

## Routine Runbooks
- **Verify migrations:** `node scripts/verify-migrations.mjs`
- **Backup DB:** `BACKUP_DATABASE_URL=... BACKUP_PASSPHRASE=... bash scripts/backup-postgres.sh`
- **Test restore (non-prod only):** `RESTORE_TEST_ADMIN_URL=... BACKUP_PASSPHRASE=... bash scripts/restore-drill.sh <file>`
- **Health check:** `curl -sf http://localhost:3000/api/health && curl -sf http://localhost:3000/api/ready`
- **Production build:** `unset NODE_ENV && NODE_ENV=production npm run build && unset NODE_ENV && NODE_ENV=production npm run start`

## Ownership & Access Transfer Rules
- No critical domain, GitHub repo, cloud account, or backup encryption key should remain solely in an individual personal account before commercial launch.
- Maintain offline escrow for `ENCRYPTION_KEY` and `BACKUP_PASSPHRASE`.
