# Stage 3D — Autonomous Remediation Log

All **14** confirmed Stage 3D defects were fixed in place without modifying Stage 3B database migrations, Stage 3C authentication modules, or starting Stage 3E.

## Fixes Applied

1. **Missing PostCSS configuration** — Added `postcss.config.mjs` for Tailwind CSS v3.
2. **HTML `lang`/`dir` synchronization** — Added `LocaleDocumentSync` (`src/components/shell/locale-document-sync.tsx`) mounted in `src/app/[locale]/layout.tsx`.
3. **Incompatible auth form submissions** — Disabled 4 plain HTML POST forms (`login`, `forgot-password`, `reset-password`, `2fa`) with `noValidate data-auth-wiring="pending-csrf-json"` and `disabled aria-disabled="true"` pending Stage 3E JSON + CSRF wiring.
4. **Missing accessibility translations** — Added `common.close`, `common.mainNav`, and `common.breadcrumb` across `ar`, `fr`, and `en` (`107` keys each) and removed hardcoded `aria-label` strings in `app-shell.tsx`, `feedback.tsx`, and `overlays.tsx`.
5. **Drawer keyboard accessibility** — Added `Escape` keydown listener to `Drawer`.
6. **Breadcrumb home destination** — Added `homeHref` prop to `AppShell` (`/${locale}/dashboard` for clinic, `/${locale}/platform` for platform).
7. **Dark-mode danger button contrast** — Updated `Button` danger variant to `bg-red-600 text-white hover:bg-red-700 dark:bg-red-400 dark:text-slate-950 dark:hover:bg-red-300`.
8. **Server/Client Component barrel isolation** — Updated 8 files (`login`, `forgot-password`, `reset-password`, `2fa`, `unauthorized`, `dashboard`, `(platform)/layout.tsx`, `module-placeholder.tsx`) to import directly from `@/components/ui/primitives` and `@/components/ui/feedback` instead of the mixed `@/components/ui` barrel.
9. **Light-mode semantic token contrast (`src/app/globals.css`)** — Adjusted `--color-success` from `22 163 74` to `21 128 61` (`5.02:1`) and `--color-warning` from `217 119 6` to `180 83 9` (`5.02:1`).
10. **Live OS color-scheme listener (`src/components/shell/theme-provider.tsx`)** — Added `matchMedia('(prefers-color-scheme: dark)').addEventListener('change', ...)` listener with cleanup.
11. **Overlay body scroll lock & dialog viewport cap (`src/components/ui/overlays.tsx`)** — Added body scroll lock (`document.body.style.overflow = 'hidden'`, restored on cleanup) to `Dialog` and `Drawer`, plus `max-h-[90vh] overflow-y-auto` on `Dialog`.
12. **Switch keyboard focus ring (`src/components/ui/primitives.tsx`)** — Added `focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2` to `Switch`.
13. **Language switcher query & cookie persistence (`src/components/shell/language-switcher.tsx`)** — Preserved `window.location.search` query parameters and persisted `dental_os_locale` cookie (`SameSite=Lax`, `max-age=31536000`).
14. **Global HTTP security headers (`next.config.ts`)** — Added `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()`.

## Scope Preservation
- Stage 3B database migrations (`0001_full_product_schema.sql`, `FORCE RLS` on 46 tables, 25 live security tests) — untouched.
- Stage 3C authentication, CSRF, rate limiting, TOTP, RBAC guards, and argon2 — untouched.
- Stage 3E — not started.
- Auth forms — remain intentionally disabled pending Stage 3E JSON + CSRF integration.
