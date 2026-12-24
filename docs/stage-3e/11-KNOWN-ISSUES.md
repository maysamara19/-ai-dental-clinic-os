# Stage 3E — Known Issues & Integration Boundaries

1. **Migration `0002_stage3e_operational_foundation.sql`** must be applied as `migration_owner` in Codespaces before live API/UI testing.
2. **`PLATFORM_DATABASE_URL`** must be configured with a dedicated platform control-plane role (distinct from `app_user`) for `/api/platform/**` routes to return data; otherwise they safely fail closed with HTTP `503`.
3. **Email invitation delivery** uses a provider abstraction boundary (`EMAIL_PROVIDER`); raw invitation tokens are never leaked in API responses.
4. **BaridiMob API** is not integrated; payments use explicit auditable manual verification (`baridimob_manual`).
5. **Invoice PDF generation** is documented as an integration boundary.
6. **Runtime verification (`typecheck`, `lint`, `test`, `build`, `test:rls`)** is BLOCKED in this sandbox and must be executed in GitHub Codespaces.
