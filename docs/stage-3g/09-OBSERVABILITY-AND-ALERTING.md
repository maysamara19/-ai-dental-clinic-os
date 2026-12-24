# 09 — Observability & Alerting

## Implemented in Stage 3G
- `src/lib/logger.ts`: Structured JSON logs (`ts`, `level`, `event`, `service`, `requestId`, `clinicId`, `actorId`, `durationMs`, redacted `meta`). Redacts passwords, Argon2id hashes, tokens, cookies, CSRF tokens, secrets, clinical notes, allergies, diagnoses, prescriptions, emails, phones, national IDs, RIP/CCP, and strings >512 chars.
- `GET /api/health`: Liveness probe (no DB, no secrets, `X-Request-Id`).
- `GET /api/ready`: Readiness probe (`SELECT 1` on PostgreSQL, returns `200` or `503`, `X-Request-Id`, logs `readiness.database_unavailable` on failure).

## Recommended Operational Alerts (To Wire in Staging/Production)
| Alert | Severity | Condition | Response |
|---|---|---|---|
| Database unavailable | P1 | `/api/ready` returns `503` for >2 min | Check PG service, connections, disk; trigger DR if needed |
| High 5xx error rate | P1 | >2% 5xx over 5 min | Inspect structured logs by `requestId`; rollback/forward-fix |
| Failed backup | P1 | Missing/failed daily backup job | Investigate `backup-postgres.sh` immediately; re-run manually |
| Auth spike / lockouts | P2 | Unusual `401`/`423`/`429` surge | Inspect IP patterns; confirm Redis rate limiter active |
| Failed background jobs | P2 | Dead-lettered jobs >0 | Inspect `background_jobs` table; fix root cause & replay safely |
