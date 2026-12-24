# 17 — Provider Migration Handbook

Because AI Dental Clinic OS uses standard **Next.js 15 (Node.js)** + **PostgreSQL 16** + **S3-compatible private object storage** interfaces:
1. Freeze writes briefly on the source environment (maintenance window).
2. Run `scripts/backup-postgres.sh` and copy encrypted archive + `.sha256` to the target host.
3. Restore to target PostgreSQL 16 instance, recreate `app_user` (`NOSUPERUSER`, `NOBYPASSRLS`), verify `FORCE RLS` table counts.
4. Sync encrypted document objects preserving tenant-scoped storage prefixes.
5. Update environment secrets, `APP_URL`, `ALLOWED_ORIGINS`, and DNS (lower TTL beforehand).
6. Verify `/api/health`, `/api/ready`, login, and tenant isolation tests before reopening writes.
