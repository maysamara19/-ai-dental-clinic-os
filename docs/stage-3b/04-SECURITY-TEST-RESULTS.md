# Stage 3B — Security Test Results

- **Status:** `PARTIALLY COMPLETE` (live PostgreSQL 16 tests are `BLOCKED` in the offline sandbox VM).
- **Test Runner Script:** `package.json` `"test:rls": "vitest run tests/security/"` runs **25 live assertions** total:
  - `tests/security/rls-isolation.test.ts` (**20** assertions)
  - `tests/security/full-schema-rls.test.ts` (**5** assertions)

## Hardening Applied in Correction Pass
- Replaced bare `.rejects.toThrow()` assertions with exact PostgreSQL error checks (`42501`/`permission denied`, `row-level security`, `23503`/`foreign key constraint`, `23P01`/`appointments_no_double_booking`).
- Scoped `pg_class` `FORCE RLS` check to `relkind = 'r' AND relnamespace = 'public'::regnamespace`.
- Added table ownership verification inside test 11 confirming `app_user` owns **0** of the 46 protected tables.
- Replaced `expect(true).toBe(true)` in test 18 with explicit `rowCount` checks (`[1, 1]`).
- Verified test 19 rejects the losing concurrent booking specifically due to exclusion constraint `23P01` / `appointments_no_double_booking`.

## Execution Status Matrix
| Suite / Check | Status | Environment |
| --- | --- | --- |
| `01-roles-and-extensions.sh` syntax (`sh -n`) | `PASS` | Sandbox VM |
| Secret scan | `PASS` | Sandbox VM (0 hits) |
| Drizzle-to-SQL table parity (50/50) | `PASS` | Sandbox VM |
| `0001_rollback_full_product_schema.sql` drops (42/42) | `PASS` | Sandbox VM |
| `tests/security/rls-isolation.test.ts` (20 tests) | `BLOCKED` | Requires PostgreSQL 16 + `app_user` |
| `tests/security/full-schema-rls.test.ts` (5 tests) | `BLOCKED` | Requires PostgreSQL 16 + `app_user` |
| `npm run typecheck` | `NOT TESTED` | Requires `node_modules` |
| `npm test` (unit tests) | `NOT TESTED` | Requires `node_modules` |
