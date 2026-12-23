# AI Dental Clinic OS — Multi-Clinic SaaS

An AI-powered Dental Clinic Management and Front-Desk Automation SaaS platform designed for dental clinics in Algeria, starting with a pilot design for **Cabinet dentaire Dr Abderrezak Abdelghafour** (Sour El Ghozlane, Bouira).

> **Project Status: Phase 2 Written — Pending Live PostgreSQL RLS Execution in Codespaces**
> Drizzle schemas, `FORCE ROW LEVEL SECURITY` migration, auth/audit foundations, and 10-case adversarial RLS tests are ready. Phase 2 is **complete only after** `RUN_RLS_TESTS=true npm run test:rls` passes against PostgreSQL 16 as `app_user`.

## Quick Start (GitHub Codespaces / Local)

```bash
# 1. Load environment variables
set -a && source .env.local && set +a

# 2. Ensure PostgreSQL 16 is running
docker compose --env-file .env.local up -d postgres

# 3. Apply Phase 2 migration (as migration_owner)
docker exec -i dental_os_postgres psql -v ON_ERROR_STOP=1 -U migration_owner -d dental_os_dev < src/db/migrations/0000_phase2_foundation.sql

# 4. Run checks & live RLS isolation tests (as app_user)
npm run typecheck
npm test
RUN_RLS_TESTS=true npm run test:rls
```

## Documentation Index
- **Phase 0 (`docs/phase-0/`):** `01-PRD.md`, `02-ADRs.md`, `03-ERD.md`, `04-SECURITY-AND-DATA-PROTECTION.md`, `05-RISK-REGISTER-AND-ROADMAP.md`
- **Phase 1 (`docs/phase-1/`):** `01-ENVIRONMENT-REPORT.md` through `06-NEXT-PHASE-READINESS.md`
- **Phase 1.5 (`docs/phase-1.5/`):** `01-LOCAL-SETUP-GUIDE.md` through `04-KNOWN-ISSUES.md`
- **Phase 2 (`docs/phase-2/`):**
  - [`01-DATABASE-SCHEMA.md`](docs/phase-2/01-DATABASE-SCHEMA.md)
  - [`02-RLS-IMPLEMENTATION.md`](docs/phase-2/02-RLS-IMPLEMENTATION.md)
  - [`03-AUTHENTICATION-FOUNDATION.md`](docs/phase-2/03-AUTHENTICATION-FOUNDATION.md)
  - [`04-SECURITY-TEST-RESULTS.md`](docs/phase-2/04-SECURITY-TEST-RESULTS.md)
  - [`05-MIGRATION-GUIDE.md`](docs/phase-2/05-MIGRATION-GUIDE.md)
  - [`06-PHASE-2-REPORT.md`](docs/phase-2/06-PHASE-2-REPORT.md)
