# 04 — Security Foundation (Phase 1)

## Secrets Management
- `.env.example` contains placeholders only — zero passwords, tokens, or API keys.
- `.gitignore` excludes `.env`, `.env.local`, `.env.*.local`, `*.pem`, `*.key`, `*.crt`, `backups/`, `data/`, `*.dump`, and `*.sql.gz`.
- `src/config/env.ts` validates required variables at startup and never prints secret values in errors.
- `src/lib/logger.ts` automatically redacts sensitive keys (`password`, `token`, `secret`, `api_key`, `phone`, `medical_history`, `prescription`).

## Database Role Separation
- **`migration_owner`**: Bootstrapped by `docker-compose.yml` (`POSTGRES_USER`). Used **only** by `drizzle-kit` via `MIGRATION_DATABASE_URL`.
- **`app_user`**: Created by `infra/postgres/init/01-roles-and-extensions.sh` with `NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS`. Used by the runtime app via `DATABASE_URL`.
- **Network Boundary:** PostgreSQL port `5432` is bound strictly to `127.0.0.1` in development — never exposed to `0.0.0.0`.

## Planned RLS & Transaction Safety
- Every tenant table created in the next phase must run:
  - `ALTER TABLE <table> ENABLE ROW LEVEL SECURITY;`
  - `ALTER TABLE <table> FORCE ROW LEVEL SECURITY;`
  - Policy: `clinic_id = NULLIF(current_setting('app.current_clinic_id', true), '')::uuid`
- `src/db/tenant.ts` wraps every tenant operation in a transaction calling `set_config('app.current_clinic_id', safeClinicId, true)` (transaction-local, cleared automatically on `COMMIT`/`ROLLBACK` for connection-pool safety).
- Append-only tables (`audit_logs`, `clinical_record_versions`) must explicitly execute `REVOKE UPDATE, DELETE ON <table> FROM app_user;`.

## Current Security Limitations (Honest Disclosure)
- **RLS is NOT yet verified against a live database** because Docker/PostgreSQL are unavailable in this sandbox VM.
- **Do NOT load real patient data** until:
  1. Live RLS adversarial tests pass as `app_user`.
  2. Algerian legal specialist review (Law 18-07 / Law 25-11) is completed.
  3. Authentication, 2FA, encryption at rest, and tested backup restores are live.
