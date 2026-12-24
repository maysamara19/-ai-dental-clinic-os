# Stage 3C — Known Issues & Next Wiring Dependencies
1. **No Live DB Login Resolver Yet (Fail-Closed):** Because `app_user` cannot query `users` across tenants without `app.current_clinic_id`, HTTP routes return fail-closed `401`/`400` responses until an explicit migration adds a tightly scoped clinic-slug lookup function (or `password_reset_tokens` + `user_recovery_codes` tables). No RLS bypass was introduced.
2. **Email Provider Not Configured:** `NoopPasswordResetDeliveryAdapter` safely discards reset tokens without logging them until a verified provider is configured.
3. **In-Memory Rate Limiter:** Default `InMemorySlidingWindowStore` is for single-node dev/test only.
4. **Offline Sandbox Limitations:** `npm install argon2`, `npm run typecheck`, `npm test`, and live HTTP/PostgreSQL integration checks must be run in GitHub Codespaces.
