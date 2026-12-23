# 04 — Phase 2 Security Test Results

## Sandbox Execution Status (2026-12-23)

This sandbox VM has **no Docker, no PostgreSQL, and no outbound internet (`npm install` disabled)**. Results below are 100% honest:

| Test / Check | Status | Evidence |
|---|---|---|
| Schema & migration files syntax/structure inspection | **PASS** | All 8 tables, composite FKs, `FORCE RLS`, grants, and rollback script written & inspected |
| Secret scan (no plaintext keys/passwords in repo) | **PASS** | Checked offline; zero API keys or passwords committed |
| 1. `app_user` is NOT superuser & CANNOT bypass RLS | **BLOCKED** | Must run in GitHub Codespaces against live PostgreSQL 16 (`RUN_RLS_TESTS=true npm run test:rls`) |
| 2. `FORCE ROW LEVEL SECURITY` verified on 7 tenant tables | **BLOCKED** | Requires live PostgreSQL 16 |
| 3. Clinic A cannot read Clinic B data | **BLOCKED** | Requires live PostgreSQL 16 |
| 4. Clinic A cannot update Clinic B data | **BLOCKED** | Requires live PostgreSQL 16 |
| 5. Clinic A cannot delete Clinic B data | **BLOCKED** | Requires live PostgreSQL 16 |
| 6. Clinic A cannot reference Clinic B role (composite FK) | **BLOCKED** | Requires live PostgreSQL 16 |
| 7. Missing tenant context denies access | **BLOCKED** | Requires live PostgreSQL 16 |
| 8. Invalid UUID tenant context fails closed | **BLOCKED** | Requires live PostgreSQL 16 |
| 9. No tenant context leak across pooled transactions (`max: 1`) | **BLOCKED** | Requires live PostgreSQL 16 |
| 10. `app_user` cannot `UPDATE`/`DELETE` `audit_logs` | **BLOCKED** | Requires live PostgreSQL 16 |

## Exact Command to Execute in GitHub Codespaces

After copying these Phase 2 files into your Codespace:

```bash
set -a && source .env.local && set +a
psql "$MIGRATION_DATABASE_URL" -v ON_ERROR_STOP=1 -f src/db/migrations/0000_phase2_foundation.sql
RUN_RLS_TESTS=true npm run test:rls
```

*Update this document with actual output once executed in Codespaces.*
