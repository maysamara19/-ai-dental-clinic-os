# 03 — Technology Setup (Phase 1)

## Selected Stack (Minimal & Stable)

| Layer | Package / Tool | Version Spec | Reason |
|---|---|---|---|
| Framework | `next` + `react` / `react-dom` | `^15.1.0` / `^19.0.0` | Unified frontend + API + SEO website |
| Language | `typescript` | `^5.7.0` | Strict compile-time safety (`strict`, `noUncheckedIndexedAccess`) |
| ORM & Migrations | `drizzle-orm` / `drizzle-kit` / `pg` | `^0.38.0` / `^0.30.0` / `^8.13.0` | Transparent SQL, native transaction `SET LOCAL` for RLS |
| Validation | `zod` | `^3.24.0` | Runtime validation for env vars and future API contracts |
| i18n / RTL | `next-intl` | `^3.26.0` | Native Arabic RTL (`dir="rtl"`), French & English LTR |
| Styling | `tailwindcss` | `^3.4.17` | Logical CSS properties (`ms-`, `me-`, `ps-`, `pe-`) |
| Testing | `vitest` | `^2.1.8` | Fast TypeScript unit and integration tests |
| Code Quality | `eslint`, `prettier` | `^9.17.0`, `^3.4.0` | Consistent linting and formatting |
| Database | `postgres:16-alpine` (Docker) | `16` | RLS, `btree_gist`, `pgcrypto`, predictable upgrades |

## Local Setup Commands (Run on Machine With Internet + Docker)

```bash
# 1. Copy environment template and fill generated dev passwords
cp .env.example .env.local
# Generate strong random values with: openssl rand -base64 32

# 2. Install packages
npm install

# 3. Start PostgreSQL 16 (bound to 127.0.0.1:5432)
docker compose --env-file .env.local up -d postgres

# 4. Run quality checks
npm run typecheck
npm run lint
npm run format:check
npm test

# 5. Run live RLS isolation tests (once schema tables exist)
RUN_RLS_TESTS=true npm run test:rls
```

## Notes on Pending Configs
- `next.config.ts`, `tailwind.config.ts`, `postcss.config.mjs`, and `eslint.config.mjs` will be finalized when UI routes are initialized in Stage 1/Phase 2 alongside verified `npm install` execution.
