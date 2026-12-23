# 01 — Local Environment Setup Guide (Phase 1.5)

This beginner-friendly guide walks you through validating **AI Dental Clinic OS** on your own computer using **Node.js 20 LTS**, **Docker**, and **PostgreSQL 16**.

> **Safety reminder:** Never use real patient data, production passwords, or real API keys during local development.

## Step 1 — Install Prerequisites

Choose the section matching **your operating system**:

### Windows (10 / 11)
1. **Git:** Install [Git for Windows](https://git-scm.com/download/win) (keep default options).
2. **Node.js 20 LTS:** Install the **20 LTS** installer from [nodejs.org](https://nodejs.org/).
3. **Docker Desktop:** Install [Docker Desktop for Windows](https://www.docker.com/products/docker-desktop/) and enable the **WSL 2** backend when prompted. Open Docker Desktop and wait until it shows "Engine running".
4. Open **PowerShell** (or Git Bash) for the commands below.

### macOS
1. **Homebrew** (if not installed): follow [brew.sh](https://brew.sh/).
2. Install tools in Terminal:
   ```bash
   brew install node@20 git
   brew install --cask docker
   ```
3. Launch **Docker Desktop** from Applications and wait until it shows running.

### Linux (Ubuntu / Debian)
1. Install **Git** and **Node.js 20 LTS**:
   ```bash
   sudo apt-get update && sudo apt-get install -y git curl ca-certificates
   ```
   Install Node.js 20 LTS via [nvm](https://github.com/nvm-sh/nvm) or official NodeSource repo, then verify `node -v` shows `v20.x.x`.
2. Install **Docker Engine + Compose plugin** using the official [Docker Linux guide](https://docs.docker.com/engine/install/).
3. Verify Docker works without permission errors:
   ```bash
   docker --version && docker compose version
   ```

## Step 2 — Verify Versions & Configure Git

```bash
node -v        # Expected: v20.x.x (minimum >= 18.18.0)
npm -v         # Expected: >= 9.x
git --version
docker compose version

# Configure Git identity once (replace with your own name & email)
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

## Step 3 — Open the Project & Configure Local Secrets

Navigate into the project folder:

```bash
cd path/to/ai-dental-clinic-os
```

Create `.env.local` from the template:
- **macOS / Linux / Git Bash:** `cp .env.example .env.local`
- **Windows PowerShell:** `Copy-Item .env.example .env.local`

Generate strong random development passwords/keys (do **not** reuse real passwords):
- **macOS / Linux / Git Bash:** `openssl rand -base64 32`
- **Windows PowerShell:** `[Convert]::ToBase64String((1..32 | ForEach-Object { Get-Random -Maximum 256 }))`

Open `.env.local` and replace every `REPLACE_WITH_...` placeholder:
- `POSTGRES_PASSWORD` — must match the password inside `MIGRATION_DATABASE_URL`
- `APP_DB_PASSWORD` — must match the password inside `DATABASE_URL`
- `SESSION_SECRET` and `ENCRYPTION_KEY_BASE64` — random 32-byte values
- Leave `AI_ENABLED=false` and all messaging modes set to `simulated`

## Step 4 — Install Dependencies

```bash
npm install
```

*If npm reports peer-dependency warnings with React 19 or `eslint-config-next`, save the full output before changing any versions.*

## Step 5 — Start PostgreSQL 16 & Check Health

```bash
docker compose --env-file .env.local up -d postgres
docker compose ps
```

Wait until the `STATUS` column shows **`healthy`**. If startup fails, inspect logs:

```bash
docker compose logs postgres
```

## Step 6 — Verify Database Roles & Connectivity

```bash
# 1. Confirm extensions and restricted app_user role
docker exec -it dental_os_postgres psql -U migration_owner -d dental_os_dev -c "\du app_user"
# Expected: app_user is NOT Superuser and does NOT have Bypass RLS

docker exec -it dental_os_postgres psql -U migration_owner -d dental_os_dev -c "\dx"
# Expected: pgcrypto and btree_gist are installed

# 2. Verify app_user can log in locally
docker exec -it dental_os_postgres psql -U app_user -d dental_os_dev -c "SELECT current_user, current_database();"
```

## Step 7 — Run Project Checks

```bash
npm run typecheck
npm run format:check
npm test
```

*Note on `npm run lint`, `npm run build`, and `db:migrate`:* see `docs/phase-1.5/02-CONFIGURATION-AUDIT.md` and `04-KNOWN-ISSUES.md` — `eslint.config.mjs`, `next.config.ts`, and initial database schema tables are intentionally not yet created in Phase 1.5.
