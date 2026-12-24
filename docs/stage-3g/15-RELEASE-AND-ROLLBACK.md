# 15 — Release & Rollback Procedure

## Versioning & Release Gates
- Semantic versioning (`MAJOR.MINOR.PATCH`).
- Every release requires: green CI (`ci.yml`), migration integrity pass (`scripts/verify-migrations.mjs`), verified pre-release backup (`backup_verified=true`), staging smoke check, and manual approval in GitHub Environment `production`.

## Post-Deployment Verification
1. `GET /api/health` returns `200` (`status: ok`).
2. `GET /api/ready` returns `200` (`checks.database: ok`).
3. Verify login, session validation, and zero unexpected `5xx` logs.

## Rollback vs Forward-Fix
- **Application code:** Roll back immediately to the previous immutable release artifact.
- **Database migrations:** Never blindly run destructive rollback SQL against live clinic data (risk of data loss). Prefer **additive backward-compatible migrations** and **forward-fix** migrations; use rollback SQL only on empty/staging/pre-cutover databases or full restore drills.
