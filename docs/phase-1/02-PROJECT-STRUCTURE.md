# 02 — Project Structure (Phase 1)

Modular monolith layout aligned with finalized Phase 0 ADRs:

```text
.
├── .env.example                 # Safe template of required environment variables (no secrets)
├── .gitignore                   # Blocks .env*, secrets, node_modules, build artifacts, backups
├── .prettierrc.json             # Code formatting rules
├── docker-compose.yml           # Provider-agnostic PostgreSQL 16 service (localhost-bound)
├── drizzle.config.ts            # Drizzle Kit config (uses MIGRATION_DATABASE_URL only)
├── package.json                 # Minimal dependencies and scripts
├── tsconfig.json                # Strict TypeScript config (@/* alias -> ./src/*)
├── vitest.config.ts             # Unit and security test runner config
├── infra/
│   ├── README.md
│   └── postgres/init/
│       └── 01-roles-and-extensions.sh  # Bootstraps pgcrypto, btree_gist, app_user (NOBYPASSRLS)
├── docs/
│   ├── phase-0/                 # Source-of-truth PRD, ADRs, ERD, Security, Roadmap
│   └── phase-1/                 # Phase 1 reports (this folder)
├── src/
│   ├── app/README.md            # Future Next.js App Router (website, dashboard, APIs)
│   ├── config/env.ts            # Zod runtime env validation
│   ├── db/
│   │   ├── index.ts             # Runtime Drizzle pool (app_user only)
│   │   ├── tenant.ts            # withTenant(clinicId, fn) using set_config(..., true)
│   │   └── README.md
│   ├── i18n/
│   │   ├── config.ts            # ar (RTL), fr (LTR), en (LTR)
│   │   └── messages/{ar,fr,en}.json
│   ├── lib/
│   │   ├── logger.ts            # Structured JSON logger with sensitive-key redaction
│   │   └── money.ts             # Integer-only DZD bigint utilities
│   └── modules/README.md        # Modular monolith domain boundary rules
└── tests/
    ├── README.md
    ├── unit/money.test.ts       # Integer DZD math tests
    └── security/rls-isolation.test.ts  # Live PostgreSQL RLS test harness (gated)
```

## Module Interaction Rules
- All database access goes through `src/db/tenant.ts` (`withTenant`) using `app_user`.
- Domain modules never bypass RLS or directly import another module's internal database queries.
- Business features (patients, appointments, billing, clinical, inventory, AI, Meta channels) remain intentionally unbuilt in Phase 1.
