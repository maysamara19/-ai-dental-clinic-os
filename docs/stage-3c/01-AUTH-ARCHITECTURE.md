# Stage 3C — Authentication Architecture
- Uses opaque 256-bit session tokens stored only as SHA-256 hashes (`sessions.token_hash`).
- Password hashing uses **Argon2id** (`memoryCost: 19456`, `timeCost: 2`, `parallelism: 1`) via lazy `argon2` module adapter (`src/modules/auth/password.ts`).
- Login, password reset, and 2FA endpoints return generic failure responses to prevent account enumeration.
- Clinic authentication and Platform Super Admin authentication are strictly isolated (`/api/auth/*` vs `/api/platform/auth/login`).
- Zero Stage 3B database security protections or `FORCE RLS` policies were removed or weakened.
