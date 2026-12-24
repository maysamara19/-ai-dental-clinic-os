# Stage 3E — Security & Test Results

- **Unit test suite:** `tests/unit/stage3e-admin-security.test.ts` (9 tests covering lifecycle transitions, quota bounds, RBAC escalation prevention, appointment duration/status, integer DZD math, pagination/sort allow-listing, and audit redaction).
- **Live RLS suite:** `tests/security/stage3e-tenant-isolation.test.ts` (gated by `RUN_RLS_TESTS=true`).
- **Sandbox verification status:**
  - `npm run typecheck`: BLOCKED (no `node_modules` in sandbox)
  - `npm run lint`: BLOCKED (no `node_modules` in sandbox)
  - `npm test`: BLOCKED (no `node_modules` in sandbox)
  - `npm run build`: BLOCKED (no `node_modules` in sandbox)
  - `RUN_RLS_TESTS=true npm run test:rls`: BLOCKED (no PostgreSQL in sandbox)
- **Verify in Codespaces** after applying migration `0002_stage3e_operational_foundation.sql`.
