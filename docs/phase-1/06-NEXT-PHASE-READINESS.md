# 06 — Next Phase Readiness

## Ready Now
- Finalized Phase 0 specs (`docs/phase-0/01`–`05`).
- Clean modular monolith workspace foundation, strict TypeScript/Prettier/Drizzle/Vitest configs.
- Provider-agnostic `docker-compose.yml` + non-superuser `app_user` bootstrap script.
- Transaction-safe `withTenant()` RLS context helper (`set_config(..., true)`).
- Integer DZD monetary utilities, redacted JSON logger, and Arabic/French/English i18n skeleton.
- `.env.example`, `.gitignore`, and initialized Git repo.

## Remaining Blockers (To Resolve on Local Machine / Dev VPS)
1. **Configure Git identity:** Run `git config user.name "..."` and `git config user.email "..."` then make the initial commit.
2. **Install dependencies:** Run `npm install` on a machine with internet access (Node 20 LTS recommended) and run `npm run typecheck`, `npm test`, and `npm run format:check`.
3. **Start PostgreSQL 16 via Docker Compose:** Verify `app_user` is created (`NOSUPERUSER`, `NOBYPASSRLS`) and test volume persistence across container restarts.
4. **Confirm clinic details & legal review:** Needed before real-clinic pilot (not required for synthetic-data development).

## Recommended Next Milestone
Once the blockers above are green on your dev machine:
- **Stage 1 / Schema & Auth Foundation (small verified increment):**
  1. Add Drizzle schemas for `clinics`, `roles`, `users`, `sessions`, `audit_logs` with `FORCE ROW LEVEL SECURITY`.
  2. Run the first migration with `migration_owner`.
  3. Run live adversarial RLS tests as `app_user` (`RUN_RLS_TESTS=true npm run test:rls`).
  4. Only after RLS tests pass, build auth + 2FA + Arabic RTL / French / English layout shell.
