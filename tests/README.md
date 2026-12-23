# Automated Tests (`tests`)

- `unit/` — Pure logic tests (e.g., integer DZD money math rejecting floats).
- `security/` — Adversarial PostgreSQL RLS cross-tenant isolation tests (must run against a real PostgreSQL 16 instance as `app_user`, never superuser).

Run commands (once dependencies are installed):
- `npm test` — Runs unit tests.
- `RUN_RLS_TESTS=true npm run test:rls` — Runs live RLS isolation tests against PostgreSQL.
