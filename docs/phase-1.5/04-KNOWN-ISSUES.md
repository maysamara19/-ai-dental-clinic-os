# 04 — Known Issues & Risks (Phase 1.5)

## Resolved in Phase 1.5
1. **PostgreSQL init script SQL errors (`infra/postgres/init/01-roles-and-extensions.sh`):** Fixed `psql` variable substitution inside `DO $$ ... $$` and invalid `GRANT CONNECT ON DATABASE current_database()` syntax. Verified shell syntax with `sh -n`.

## Active Known Issues (To Address Before/In Phase 2)
1. **Missing `eslint.config.mjs`:** ESLint 9 requires flat config; `npm run lint` will fail until added.
2. **Missing Next.js / Tailwind configs (`next.config.ts`, `tailwind.config.ts`, `postcss.config.mjs`):** `npm run dev` / `npm run build` are intentionally deferred until UI scaffold starts.
3. **Environment loading for `drizzle-kit`:** `drizzle.config.ts` reads `process.env.MIGRATION_DATABASE_URL`, which is not automatically loaded from `.env.local` unless exported in the shell or loaded via `dotenv`.
4. **Placeholder RLS test file (`tests/security/rls-isolation.test.ts`):** Currently contains gated placeholder assertions (`expect(hasLiveDb).toBe(true)`). Real adversarial `SELECT`/`INSERT`/`UPDATE`/`DELETE` cross-tenant SQL tests must be written immediately after the first RLS-protected tables are added in Phase 2.
5. **Minor pool wrapper inefficiency (`src/db/index.ts`):** The `db` `Proxy` recreates the lightweight Drizzle wrapper on each property access (harmless in Phase 1; cache the `drizzle(getPool())` instance in Phase 2).
6. **Windows CRLF risk on `.sh` scripts:** Add `.gitattributes` with `*.sh text eol=lf` if editing from Windows.
7. **Potential React 19 peer dependency warnings:** Check `npm install` output for `next-intl` / `eslint-config-next` warnings before locking versions with `package-lock.json`.
8. **Git identity unset in sandbox:** No initial commit has been created yet; run `git config user.name` and `git config user.email` locally.
