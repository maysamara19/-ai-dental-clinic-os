# 01 — Environment Inspection Report (Phase 1)

Inspected directly inside the sandbox workspace on **2026-12-23**.

## System & Hardware
- **OS:** Debian GNU/Linux 12 (bookworm), `x86_64`
- **Kernel:** `Linux 6.12.117+`
- **Disk Space:** `20G` total, `431M` used, `20G` available (`3%`)

## Tool Inventory

| Tool | Status | Version / Path | Compatibility Note |
|---|---|---|---|
| `node` | INSTALLED | `v18.20.4` (`/usr/bin/node`) | Compatible with `next@^15.1.0` (`>=18.18.0`); **Node 20 LTS recommended** for local/prod |
| `npm` | INSTALLED | `9.2.0` (`/usr/bin/npm`) | Compatible |
| `npx` | INSTALLED | `9.2.0` (`/usr/bin/npx`) | Compatible |
| `git` | INSTALLED | `2.39.5` (`/usr/bin/git`) | Compatible; **user.name / user.email NOT configured** |
| `python3` | INSTALLED | `3.11.2` (`/usr/bin/python3`) | Used for offline verification checks |
| `pip3` | INSTALLED | `24.2` | Available |
| `pnpm` | MISSING | Not found | Not required; `npm` is used |
| `yarn` | MISSING | Not found | Not required; `npm` is used |
| `docker` | MISSING | Not found | **BLOCKED** in non-root sandbox VM |
| `docker-compose` | MISSING | Not found | **BLOCKED** in non-root sandbox VM |
| `psql` / `postgres` | MISSING | Not found | **BLOCKED** (intended to run via Docker Compose) |

## Installation Actions & Limitations
- No system packages or Docker daemon were installed because this is a non-root sandbox VM with outbound internet disabled.
- All configuration files (`package.json`, `docker-compose.yml`, `infra/postgres/init/01-roles-and-extensions.sh`, `.env.example`, Drizzle/TS/Vitest configs) were prepared locally and cleanly validated offline.
- **Action needed on your local machine / dev VPS:** Install Docker Engine (or Docker Desktop) + Node.js 20 LTS, copy `.env.example` to `.env.local`, fill generated dev passwords, run `npm install`, and run `docker compose --env-file .env.local up -d postgres`.
