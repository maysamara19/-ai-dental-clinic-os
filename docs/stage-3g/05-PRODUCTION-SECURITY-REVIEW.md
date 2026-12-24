# 05 — Production Security Review & Findings Register

## Findings Register
| ID | Severity | Component | Description | Status / Remediation |
|---|---|---|---|---|
| SEC-001 | High | `next.config.ts` & `src/modules/auth/password.ts` | Dynamic `import(specifier)` broke `argon2` in Next.js 15 production builds, silently returning `INVALID_CREDENTIALS`. | **FIXED** (`a3d8f2f`): added `serverExternalPackages: ['argon2']`, static `import('argon2')`, verified live `{"authenticated":true}`. |
| SEC-002 | High | `src/components/shell/app-shell.tsx` | Server layouts imported `translateNavGroups` from `'use client'` module, throwing RSC digest `2432088237`. | **FIXED** (pushed): moved `translateNavGroups` to `src/lib/navigation.ts`. |
| SEC-003 | Medium | `src/modules/auth/http.ts` | Reverse proxies (Codespaces) can omit/null `Origin` header. | **FIXED**: `resolveEffectiveOrigin` checks `x-forwarded-host`/`x-forwarded-proto` only when `Origin` and `Referer` are absent, strictly matched against `ALLOWED_ORIGINS`. |
| SEC-004 | Medium | Rate limiting (`src/modules/auth/rate-limit.ts`) | In-memory store works for single-node only. | **OPEN** (residual risk): configure `REDIS_URL` before multi-instance production scaling. |
| SEC-005 | Medium | File uploads (`src/modules/documents/service.ts`) | MIME allow-list and 15 MiB limit implemented; malware scanning not wired. | **OPEN**: integrate ClamAV or provider-managed scanning before real clinical file uploads. |
| SEC-006 | Medium | CSP headers (`next.config.ts`) | `nosniff`, `DENY`, `Referrer-Policy`, `Permissions-Policy` active; strict nonce-based CSP not yet enabled. | **OPEN**: add nonce CSP in staging before pilot. |
| SEC-007 | Low | `src/app/api/auth/login/route.ts` | Failed login attempt counter / lockout persistence should be verified under concurrent load. | **NOT TESTED** at load. |
| SEC-008 | Low | Messaging webhooks | HMAC-SHA256 verification implemented; live Meta webhook replay test pending external app verification. | **BLOCKED** (simulated mode only). |
