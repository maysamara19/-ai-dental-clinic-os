# 06 — Threat Model

## Primary Assets
- Patient personal & dental health records (sensitive data under Law 18-07 / 25-11).
- Clinic financial ledgers (integer DZD invoices, payments, manual BaridiMob proofs).
- Authentication secrets, Argon2id password hashes, SHA-256 session tokens, TOTP secrets.
- Multi-tenant isolation boundaries between competing dental clinics.

## Key Threats & Controls
| Threat | Control | Verification |
|---|---|---|
| Cross-tenant data leak / IDOR | Server-derived `clinic_id` + `withTenant` + PostgreSQL `FORCE RLS` (`NOBYPASSRLS`) | 27/27 live RLS tests (Stage 3E) |
| CSRF / forged state-changing requests | Explicit `ALLOWED_ORIGINS` + HMAC-SHA256 signed double-submit CSRF cookie/header | Live `curl` verified |
| Credential stuffing / brute force | Argon2id (`19 MiB`, `t=2`, `p=1`) + rate limiting + lockout column | Unit + live auth check |
| AI leakage of medical free text | `sanitizeForExternalAi` strips medical notes; approved KB only | Unit tests (Stage 3F) |
| Fraudulent BaridiMob auto-verification | Screenshot upload never auto-marks payment verified; human verifier + timestamp required | Service design & audit |
| Privilege escalation to platform admin | Separate `PLATFORM_DATABASE_URL` pool & `platform_admin_sessions` (no `app_user` grant) | Schema + migration audit |
