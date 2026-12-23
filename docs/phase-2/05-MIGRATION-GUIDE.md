# 05 — Phase 2 Migration Guide

## Apply Migration (Safe, Non-Destructive, Idempotent)

Run strictly as `migration_owner` — **never** as `app_user`:

```bash
# Load local dev env variables (do not commit .env.local)
set -a && source .env.local && set +a

# Apply via psql inside Docker container (works even without local psql client)
docker exec -i dental_os_postgres psql -v ON_ERROR_STOP=1 -U migration_owner -d dental_os_dev < src/db/migrations/0000_phase2_foundation.sql
```

## Verify Migration Ownership & RLS

```bash
docker exec dental_os_postgres psql -U migration_owner -d dental_os_dev -c "\dt"
docker exec dental_os_postgres psql -U migration_owner -d dental_os_dev -c "SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class WHERE relname IN ('clinics','roles','users','role_permissions','user_roles','sessions','audit_logs');"
```

Expected: all 7 tables show `t | t` (`relrowsecurity = true`, `relforcerowsecurity = true`).

## Manual Rollback (Non-Production Only!)

`src/db/migrations/0000_rollback_phase2_foundation.sql` drops all 8 Phase 2 tables and `current_tenant_id()`. **It is destructive** — never run against production or any database holding real data without explicit approval and a verified backup.
