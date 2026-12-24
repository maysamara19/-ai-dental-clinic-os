# Stage 3C — TOTP & Recovery Codes
- Pure Node.js RFC 6238 implementation (`src/modules/auth/totp.ts`) with base32 secrets, `otpauth://totp/...` provisioning URI, ±1 step window, and `lastUsedStep` replay guard.
- Secrets encrypted at rest with **AES-256-GCM** using `ENCRYPTION_KEY_BASE64` (`v1:<iv>:<tag>:<ciphertext>`).
- Recovery codes are single-use and stored strictly as SHA-256 hashes; `verifyAndConsumeRecoveryCode()` removes the consumed hash atomically.
- Disabling 2FA requires password + active TOTP re-authentication.
