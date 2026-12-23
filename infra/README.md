# Infrastructure

Provider-agnostic container configuration for local development and portable deployment.

## Files
- `postgres/init/01-roles-and-extensions.sh` — Runs once on an empty PostgreSQL volume to install `pgcrypto` and `btree_gist`, and create the restricted runtime role `app_user` (`NOSUPERUSER`, `NOBYPASSRLS`).

## Important Notes
- The script reads `APP_DB_PASSWORD` from the container environment — never hardcode passwords here.
- PostgreSQL is bound strictly to `127.0.0.1:5432` in `docker-compose.yml`.
- Data persists in the named Docker volume `postgres_data`.
- To verify persistence after setup:
  1. `docker compose --env-file .env.local up -d postgres`
  2. Insert a test row in a disposable test table, then `docker compose restart postgres`.
  3. Confirm the row still exists, then drop the test table.
