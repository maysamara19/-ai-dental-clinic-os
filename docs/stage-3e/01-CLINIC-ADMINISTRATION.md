# Stage 3E — Clinic Administration

- **Service:** `src/modules/clinic/service.ts`
- **API:** `GET/PATCH /api/clinic/profile`
- **UI:** `src/components/clinic/clinic-settings-panel.tsx` mounted on `/[locale]/settings`
- **Currency:** Fixed to integer `DZD` for Algeria (`clinic_settings_currency_dzd_ck`).
- **Additive fields (`0002`):** `wilaya`, `commune`, `business_info` on `clinic_settings`.
- **Security:** `requireClinicAdminRole`, CSRF + Origin validation, `withTenant`, audit event `clinic.profile.updated`. Clinics cannot modify subscription state.
