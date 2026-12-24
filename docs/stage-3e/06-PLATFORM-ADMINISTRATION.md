# Stage 3E — Platform Administration

- **Service:** `src/modules/platform/service.ts`
- **Isolated DB Pool:** `src/db/platform.ts` (`PLATFORM_DATABASE_URL` only; NEVER falls back to `app_user`).
- **APIs:** `GET /api/platform/dashboard`, `GET/POST /api/platform/clinics`, `PATCH /api/platform/clinics/[id]`
- **UI:** `src/components/platform/platform-dashboard-panel.tsx` mounted on `/[locale]/platform`
- **Onboarding:** `onboardClinicTransactional` atomically creates clinic, settings, 3 system roles, initial `clinic_admin`, trial subscription, event, onboarding record, and audit entry.
- **Security:** Requires `AuthenticatedPlatformAdminPrincipal` with verified MFA; Clinic Admins are always rejected.
