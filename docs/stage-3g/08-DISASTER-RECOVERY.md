# 08 — Disaster Recovery Plan

## Failure Scenarios
1. **Corrupted/accidental data loss:** Stop writes -> provision clean PostgreSQL 16 -> run `scripts/restore-drill.sh` pattern with approved backup -> verify `FORCE RLS` and row counts -> cut over `DATABASE_URL` -> monitor `/api/ready`.
2. **Application host failure:** Redeploy immutable commit SHA from GitHub Actions build artifact -> inject secrets from vault -> verify `/api/health` and `/api/ready`.
3. **Compromised secret/credential:** Rotate `SESSION_SECRET`, `CSRF_SECRET`, `ENCRYPTION_KEY` (with re-encryption plan), DB passwords (`app_user`, migration role, backup role) -> revoke active sessions -> review `audit_logs`.
4. **Ransomware / backup deletion:** Maintain immutable off-host encrypted backup copies with separate credentials not reachable from the application server.
