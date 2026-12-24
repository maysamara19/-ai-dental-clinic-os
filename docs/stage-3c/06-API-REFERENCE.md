# Stage 3C — Auth HTTP API Reference
All state-changing endpoints require valid `Origin` + `x-csrf-token` matching `__dental_csrf`.
- `GET /api/auth/session` — Returns fail-closed auth status and bootstraps CSRF cookie.
- `POST /api/auth/login` — Rate-limited clinic login (generic `401`).
- `POST /api/auth/logout` — Clears `__dental_session` cookie.
- `POST /api/auth/2fa/enroll` — Authenticated 2FA enrollment boundary.
- `POST /api/auth/2fa/confirm` — Requires 6-digit TOTP code before enabling 2FA.
- `POST /api/auth/2fa/verify` — Verifies TOTP or single-use recovery code.
- `POST /api/auth/2fa/disable` — Requires password + TOTP re-auth.
- `POST /api/auth/password/forgot` — Always returns generic `202` (anti-enumeration).
- `POST /api/auth/password/reset` — Enforces password strength and single-use reset token.
- `POST /api/platform/auth/login` — Isolated platform admin login requiring mandatory 6-digit TOTP.
