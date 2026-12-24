# 04 — Environment Setup

## Required Environment Variables (see `.env.example`)
- **Database:** `DATABASE_URL` (`app_user`, `NOSUPERUSER`, `NOBYPASSRLS`), `MIGRATION_DATABASE_URL` (CI/release only), `PLATFORM_DATABASE_URL` (isolated platform control plane; never `app_user`).
- **Security:** `SESSION_SECRET` (32+ bytes), `CSRF_SECRET` (32+ bytes), `ENCRYPTION_KEY` (32-byte base64).
- **Origins & URL:** `APP_URL`, `ALLOWED_ORIGINS` (comma-separated explicit origins; no wildcards).
- **Optional Integrations:** `REDIS_URL` (distributed rate limiting for multi-instance prod), `EMAIL_PROVIDER`, `WHATSAPP_MODE=simulated`, `INSTAGRAM_MODE=simulated`, `MESSENGER_MODE=simulated`.
- **Backups (separate identity):** `BACKUP_DATABASE_URL`, `BACKUP_PASSPHRASE`, `BACKUP_DIR`, `RETENTION_DAYS`.

## Key Operational Rules
- Never commit `.env.local` or print secrets.
- Always run `unset NODE_ENV && NODE_ENV=production npm run build` (and `start`) when `.env.local` sets `NODE_ENV=development`.
- Keep `ALLOW_DEV_SEED` unset in staging and production.
