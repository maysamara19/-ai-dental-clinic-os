# 03 — Local Validation Checklist (Phase 1.5)

Run these commands on your local machine after following `01-LOCAL-SETUP-GUIDE.md`. Record actual outputs — **never mark a check `PASS` without running it.**

| # | Check | Exact Command | Current Status |
|---|---|---|---|
| 1 | Node.js 20 LTS installed | `node -v` | **REQUIRES LOCAL EXECUTION** |
| 2 | Docker & Compose installed | `docker compose version` | **REQUIRES LOCAL EXECUTION** |
| 3 | Dependencies installed | `npm install` | **REQUIRES LOCAL EXECUTION** |
| 4 | TypeScript check | `npm run typecheck` | **REQUIRES LOCAL EXECUTION** |
| 5 | Formatting check | `npm run format:check` | **REQUIRES LOCAL EXECUTION** |
| 6 | Unit tests (integer DZD) | `npm test` | **REQUIRES LOCAL EXECUTION** |
| 7 | ESLint check | `npm run lint` | **BLOCKED** (missing `eslint.config.mjs`) |
| 8 | PostgreSQL 16 startup | `docker compose --env-file .env.local up -d postgres && docker compose ps` | **REQUIRES LOCAL EXECUTION** |
| 9 | `app_user` is non-superuser & `NOBYPASSRLS` | `docker exec -it dental_os_postgres psql -U migration_owner -d dental_os_dev -c "\du app_user"` | **REQUIRES LOCAL EXECUTION** |
| 10 | Extensions (`pgcrypto`, `btree_gist`) present | `docker exec -it dental_os_postgres psql -U migration_owner -d dental_os_dev -c "\dx"` | **REQUIRES LOCAL EXECUTION** |
| 11 | `app_user` login connectivity | `docker exec -it dental_os_postgres psql -U app_user -d dental_os_dev -c "SELECT current_user;"` | **REQUIRES LOCAL EXECUTION** |
| 12 | Data persistence across restart | Insert row in temp table → `docker compose restart postgres` → read row → drop temp table | **REQUIRES LOCAL EXECUTION** |
| 13 | First migration (`drizzle-kit migrate`) | Load `.env.local` + `npm run db:migrate` | **BLOCKED** (no Phase 2 schema tables yet) |
| 14 | Live RLS isolation tests (`app_user`) | `RUN_RLS_TESTS=true npm run test:rls` | **BLOCKED** (no RLS tables / real SQL assertions yet) |
| 15 | Next.js production build | `npm run build` | **BLOCKED** (no `next.config.ts` / `src/app/layout.tsx` yet) |

## Safety Checklist (Before Any Database Test)
- [ ] Confirm `.env.local` is ignored by Git (`git status` must NOT list `.env.local`).
- [ ] Confirm zero real patient data is used.
- [ ] Confirm `DATABASE_URL` uses `app_user` (never `migration_owner`).
- [ ] Confirm tests never disable RLS to pass.
