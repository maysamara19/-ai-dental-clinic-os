# Stage 3C — Session Security
- Clinic cookie: `__dental_session` (`HttpOnly`, `Secure` in prod, `SameSite=Lax`, `Path=/`, no `Domain`, `12h` TTL).
- Platform Admin cookie: `__dental_platform_session` (`2h` TTL, mandatory MFA).
- `rotateSessionToken()` generates a fresh opaque token and hash on every login/privilege change to prevent session fixation.
- `verifySessionTokenHash()` compares SHA-256 digests with `crypto.timingSafeEqual`.
- Raw session tokens are never returned by APIs or written to logs/audit rows.
