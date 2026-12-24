# Stage 3B — Safe GitHub Codespaces Migration Guide

## 1. Safety Check (Before Running Any Migration)
Verify the active database target and take a logical backup **before** applying `0001_full_product_schema.sql`.

```bash
set -a && source .env.local && set +a
psql "$MIGRATION_DATABASE_URL" -c "SELECT current_database(), current_user, version();"
pg_dump "$MIGRATION_DATABASE_URL" -Fc -f "backup_before_stage3b_$(date +%Y%m%d_%H%M%S).dump"
```

## 2. Extract the Hardened Archive
Do **not** overwrite `.env.local`.

```bash
unzip -o ai-dental-clinic-os-stage3b-fixed.zip && cp -rf ai-dental-clinic-os/* . && rm -rf ai-dental-clinic-os
chmod 755 infra infra/postgres infra/postgres/init infra/postgres/init/01-roles-and-extensions.sh
```

## 3. Apply Stage 3B Migration (`migration_owner` Only)
```bash
set -a && source .env.local && set +a
psql "$MIGRATION_DATABASE_URL" -v ON_ERROR_STOP=1 -f src/db/migrations/0001_full_product_schema.sql
```

## 4. Verify Role Isolation & Run All Checks (25 Live Security Tests)
```bash
psql "$MIGRATION_DATABASE_URL" -c "SELECT rolname, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = 'app_user';"
npm run typecheck && npm test && RUN_RLS_TESTS=true npm run test:rls
```

Expected:
- `app_user | f | f`
- `npm run typecheck` exits `0`
- `npm test` passes all unit tests (8 unit tests across 3 files)
- `RUN_RLS_TESTS=true npm run test:rls` executes and passes **25** live security tests (`20` in `rls-isolation.test.ts` + `5` in `full-schema-rls.test.ts`).
