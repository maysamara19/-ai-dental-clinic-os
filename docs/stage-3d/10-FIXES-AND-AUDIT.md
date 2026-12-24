# Stage 3D — Full Bug Fixing & Audit Log

| # | Severity | File(s) | Defect | Correction | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | CRITICAL | `postcss.config.mjs` | Missing PostCSS config required by Tailwind CSS v3 during `next build`. | Added `postcss.config.mjs` with `tailwindcss: {}`. | FIXED (build pending in Codespaces) |
| 2 | HIGH | `src/components/shell/locale-document-sync.tsx`, `src/app/[locale]/layout.tsx` | Root `<html>` stayed `lang="fr" dir="ltr"` on `/ar/*` routes. | Added `LocaleDocumentSync` client effect syncing `document.documentElement.lang` and `dir`. | FIXED |
| 3 | HIGH | `src/app/[locale]/(auth)/{login,forgot-password,reset-password,2fa}/page.tsx` | Plain HTML `<form action="/api/auth/..." method="post">` sent form-encoded bodies without `x-csrf-token` to JSON+CSRF Stage 3C routes. | Removed mismatched form actions; marked submits `disabled aria-disabled="true"` with `data-auth-wiring="pending-csrf-json"` until Stage 3E wires JSON+CSRF client submit. | FIXED |
| 4 | MEDIUM | `src/components/shell/app-shell.tsx`, `src/components/ui/{feedback,overlays}.tsx`, `src/i18n/messages/{ar,fr,en}.json` | Hardcoded English `aria-label` strings (`Main navigation`, `Breadcrumb`, `Close`, `Close overlay`). | Added `common.close`, `common.mainNav`, `common.breadcrumb` across all 3 locales (`107` keys) and wired via props. | FIXED |
| 5 | LOW | `src/components/ui/overlays.tsx` | `Drawer` did not close on `Escape` key press. | Added `keydown` Escape listener matching `Dialog`. | FIXED |
| 6 | LOW | `src/components/shell/app-shell.tsx`, `src/app/[locale]/(platform)/layout.tsx` | Breadcrumb home link hardcoded to `/${locale}/dashboard` even for platform shell. | Added `homeHref` prop (`/${locale}/dashboard` for clinic, `/${locale}/platform` for platform). | FIXED |
