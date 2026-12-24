# Stage 3C — CSRF & Rate Limiting
- **CSRF (`src/modules/auth/csrf.ts`):** Every `POST`, `PUT`, `PATCH`, `DELETE` route validates `Origin` (or fallback `Referer`) against `ALLOWED_ORIGINS` / `APP_URL`, AND requires matching HMAC-SHA256 signed `__dental_csrf` cookie + `x-csrf-token` header.
- **Rate Limiting (`src/modules/auth/rate-limit.ts`):** Pluggable `RateLimitStore` interface with sliding-window policies: `login` (5/15m), `platformAdminLogin` (3/15m, 30m block), `totpVerify` (5/5m), `passwordReset` (3/60m), `sessionSensitive` (10/5m).
- **Production requirement:** Replace `InMemorySlidingWindowStore` with a shared Redis or PostgreSQL store in multi-instance deployments.
