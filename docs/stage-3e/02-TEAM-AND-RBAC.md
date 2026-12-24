# Stage 3E — Team & RBAC

- **Service:** `src/modules/team/service.ts`
- **Access policy:** `src/modules/auth/clinic-access.ts`
- **APIs:** `GET/POST /api/clinic/members`, `PATCH /api/clinic/members/[id]`
- **Assignable clinic roles:** `clinic_admin`, `dentist`, `secretary` only (`super_admin` explicitly blocked).
- **Invitations:** `team_invitations` table with `FORCE RLS`, SHA-256 `token_hash` only, 72h expiry, raw tokens never returned in API responses.
- **Session revocation:** Deactivating a member or passing `revokeSessions: true` revokes active sessions atomically. Self-deactivation blocked.
- **Quota guard:** Checks `maxUsers` from active subscription before inviting.
