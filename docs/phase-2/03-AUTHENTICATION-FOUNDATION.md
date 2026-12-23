# 03 — Phase 2 Authentication Foundation

> **Status: Foundation Only — NOT Production-Ready Auth**
> HTTP login/logout routes, cookie handling, rate limiting, and TOTP enrollment/verification screens are intentionally deferred to the next phase.

## Implemented Foundations
- **`src/modules/auth/password.ts`:** Defines OWASP-aligned Argon2id parameters (`memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`), `PasswordHasher` interface, and `assertArgon2idHash()` guard rejecting plaintext or weak hashes.
- **`src/modules/auth/session.ts`:** Zero-dependency Node `crypto` opaque token generator (`32` random bytes base64url), SHA-256 `hashSessionToken()` (only hashes are stored in `sessions.token_hash`), and `isSessionActive()` expiration/revocation check.
- **`src/modules/auth/rbac.ts`:** Central `SYSTEM_PERMISSIONS` list matching the 13 seeded rows in `permissions`, plus `hasPermission()` and `assertPermission()` server-side guards.
- **Database readiness for 2FA:** `users` includes `totp_enabled`, `totp_secret_encrypted`, `failed_login_attempts`, and `locked_until`; `sessions` includes `mfa_verified_at` and `revoked_at`.
