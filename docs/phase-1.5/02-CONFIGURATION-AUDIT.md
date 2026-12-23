# 02 — Configuration Audit Report (Phase 1.5)

Full line-by-line inspection of every existing configuration file performed on **2026-12-23**.

## Findings Summary

| File | Status | Findings |
|---|---|---|
| `infra/postgres/init/01-roles-and-extensions.sh` | **FIXED** | **Two real SQL bugs caught & fixed:** (1) `psql` variable `:'app_password'` was placed inside a `DO $$ ... $$` block where `psql` does not substitute variables; (2) `GRANT CONNECT ON DATABASE current_database()` is invalid SQL syntax (expects identifier, not function). Replaced with safe `\gexec` and `:"db_name"`. |
| `package.json` | **PASS (with note)** | `engines.node` is `>=18.18.0` (compatible with Node 20 LTS). Watch peer-dependency warnings during `npm install` between `react@^19.0.0`, `next-intl@^3.26.0`, and `eslint@^9.17.0` / `eslint-config-next@^15.1.0`. |
| `tsconfig.json` | **PASS** | `strict: true`, `noUncheckedIndexedAccess: true`, `@/*` path alias matches `vitest.config.ts`. |
| `.prettierrc.json` | **PASS** | Valid JSON, clean formatting rules. |
| `drizzle.config.ts` | **PASS (with note)** | Uses `MIGRATION_DATABASE_URL` only (good security separation). **Caveat:** `drizzle-kit` does not auto-load `.env.local`; run with `set -a && source .env.local && set +a` (Linux/macOS) or `node --env-file=.env.local` in scripts. |
| `vitest.config.ts` | **PASS** | `environment: 'node'`, `@` alias matches `tsconfig.json`, runs `tests/**/*.test.ts`. |
| `docker-compose.yml` | **PASS** | `postgres:16-alpine`, `127.0.0.1:5432:5432` localhost-only binding, persistent `postgres_data` volume, healthcheck, `restart: unless-stopped`. |
| `.env.example` | **PASS** | Zero real secrets; separated `DATABASE_URL` (`app_user`) and `MIGRATION_DATABASE_URL` (`migration_owner`); AI disabled and messaging set to `simulated`. |
| `.gitignore` | **PASS** | Excludes `.env*`, keys/certs, `node_modules/`, `.next/`, `data/`, `backups/`, `*.dump`, `*.sql.gz`. |

## Missing Configuration Files (Intentional / Pending Next Phase)
1. **`eslint.config.mjs`** — Required by ESLint 9 flat config before `npm run lint` can execute cleanly.
2. **`next.config.ts`**, **`tailwind.config.ts`**, **`postcss.config.mjs`** — Required before `npm run dev` / `npm run build` runs full Next.js + Tailwind styling.
3. **`.gitattributes`** — Recommended on Windows to force LF (`eol=lf`) line endings on `*.sh` so Docker Alpine shell scripts never fail with CRLF errors.
4. **Initial Drizzle schema (`src/db/schema/*.ts`)** — Not created yet (Phase 2 scope). Until created, `npm run db:generate` and `npm run db:migrate` have no tables to migrate.

## Architectural Alignment Check
- No Phase 0 decisions were silently changed.
- Modular monolith, Drizzle ORM, PostgreSQL 16, non-superuser `app_user`, `SET LOCAL` transaction wrapper, integer DZD `bigint`, Arabic RTL / French / English LTR, and privacy-first AI boundaries remain intact.
