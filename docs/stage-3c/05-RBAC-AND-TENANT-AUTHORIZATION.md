# Stage 3C — RBAC & Tenant Authorization
- Deny-by-default server guards in `src/modules/auth/guards.ts`: `requireAuthenticatedUser()`, `requireClinicMembership()`, `requirePermission()`, `requirePlatformAdmin()`.
- `requireClinicMembership()` rejects any client-supplied `clinic_id` that differs from the verified session membership (`TENANT_MISMATCH`).
- `requirePlatformAdmin()` unconditionally rejects `clinic_user` principals (including `clinic_admin`) and requires `mfaVerified === true`.
- Role defaults defined for `clinic_admin`, `dentist`, and `secretary`.
