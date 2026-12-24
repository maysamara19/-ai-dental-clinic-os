# 02 — CI/CD Architecture

## Workflows Created
1. **`.github/workflows/ci.yml`** (`pull_request` & `push` to `main`):
   - Minimum permissions (`contents: read`).
   - Ephemeral PostgreSQL 16 service container (`postgres:16-alpine`).
   - Steps: `npm ci` -> `node scripts/verify-migrations.mjs` -> secret pattern scan & `.env.local` guard -> `npm run typecheck` -> `npm run lint` -> `npm test` -> provision non-superuser `NOBYPASSRLS` `app_user` & apply `0000`–`0003` -> `RUN_RLS_TESTS=true npm run test:rls` -> `NODE_ENV=production npm run build` -> `npm audit --omit=dev --audit-level=high` -> CycloneDX SBOM artifact (`sbom.cdx.json`).
2. **`.github/workflows/release.yml`** (`workflow_dispatch`):
   - Requires explicit `backup_verified=true` input.
   - Requires GitHub Environment `production` manual reviewer approval.
   - Validates migration integrity before any deployment step.
   - Does **not** deploy to production automatically while hosting/legal approval is pending.

## Supply-Chain Controls
- Lockfile-enforced installs (`npm ci`).
- No secrets exposed to pull requests from forks.
- Minimum `GITHUB_TOKEN` permissions (`contents: read`).
- Recommended next hardening: pin third-party Actions to full 40-char commit SHAs once first CI run succeeds.
