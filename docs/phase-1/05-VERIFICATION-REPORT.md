# 05 — Verification Report (Phase 1)

Every status below reflects **actual checks executed** on **2026-12-23** inside the sandbox VM.

| Check | Status | Evidence / Reason |
|---|---|---|
| Environment inspection (OS, disk, tools, Git) | **PASS** | Debian 12 `x86_64`, Node `v18.20.4`, npm `9.2.0`, Git `2.39.5`, Python `3.11.2`, 20G disk free |
| Project structure & Phase 0 alignment | **PASS** | Modular monolith structure matches `docs/phase-0/02-ADRs.md` |
| JSON config validity (`package.json`, `tsconfig.json`, `.prettierrc.json`, `i18n/messages/*.json`) | **PASS** | Parsed cleanly via Python `json.load` (verified below) |
| Shell syntax check (`01-roles-and-extensions.sh`) | **PASS** | `sh -n infra/postgres/init/01-roles-and-extensions.sh` exited `0` |
| Secret scan (no hardcoded API keys/passwords) | **PASS** | Only `REPLACE_WITH_*` placeholders exist in `.env.example`; zero `.env` files committed |
| Git repository initialized & `.gitignore` active | **PASS** | `git init` completed; initial commit **NOT created** because `user.name`/`user.email` are unset |
| `npm install` (install packages) | **BLOCKED** | Outbound internet is disabled in this sandbox VM |
| `npm run typecheck` (`tsc --noEmit`) | **BLOCKED** | Depends on `node_modules` from `npm install` |
| `npm run lint` (`eslint .`) | **BLOCKED** | Depends on `node_modules` from `npm install` |
| `npm test` (`vitest run`) | **BLOCKED** | Depends on `node_modules` from `npm install` |
| Pure Node check of integer DZD math logic | **NOT TESTED** | Pending `vitest` install (TypeScript file cannot run directly under Node 18 without TS loader) |
| Docker Compose PostgreSQL startup | **BLOCKED** | `docker` and `docker-compose` are not installed in this non-root sandbox VM |
| Live DB connection & volume persistence | **BLOCKED** | Depends on Docker / PostgreSQL runtime |
| Live RLS cross-tenant isolation tests | **BLOCKED** | Depends on PostgreSQL + `app_user` runtime role |
| Zero business features implemented | **PASS** | No patient screens, appointment booking, billing UI, AI API calls, or Meta/BaridiMob integrations exist |
