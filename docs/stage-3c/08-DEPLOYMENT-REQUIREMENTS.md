# Stage 3C — Deployment Requirements
1. Install `argon2` (`npm install argon2`) in the Node.js environment for live Argon2id hashing.
2. Provide strong values in `.env.local` / secrets manager: `SESSION_SECRET`, `CSRF_SECRET`, `ENCRYPTION_KEY_BASE64` (exact 32 bytes base64), `ALLOWED_ORIGINS`.
3. Configure a shared `RateLimitStore` (Redis or PostgreSQL) before running multiple app instances.
4. Configure a real email provider implementing `PasswordResetDeliveryAdapter` before enabling live password reset emails.
5. Configure an isolated DB role for `platform_admins` authentication (never grant `platform_admins` access to `app_user`).
