# 05 — Rollback & Recovery Guide (Stage 3B)

- **Rollback Script:** `src/db/migrations/0001_rollback_full_product_schema.sql`
- **Warning:** Dropping tables is **destructive**. Run only on disposable dev/test databases or after explicit approval + verified encrypted backup.
- **Backup before any destructive change:**
  ```bash
  docker exec dental_os_postgres pg_dump -U migration_owner -d dental_os_dev > backups/pre_rollback_$(date +%F).sql
  ```
- **Manual rollback (non-prod only):**
  ```bash
  docker exec -i dental_os_postgres psql -v ON_ERROR_STOP=1 -U migration_owner -d dental_os_dev < src/db/migrations/0001_rollback_full_product_schema.sql
  ```
