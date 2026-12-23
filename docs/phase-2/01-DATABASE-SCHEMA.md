# 01 — Phase 2 Database Schema

Implemented in `src/db/schema/foundation.ts` and `src/db/migrations/0000_phase2_foundation.sql`.

## Tables Implemented (8 Total)

| Table | Purpose | Primary / Unique Keys | Cross-Clinic Protection |
|---|---|---|---|
| `clinics` | Tenant root (locale, plan tier, AI cap, integer DZD monthly price) | PK `id`, UK `slug` | RLS on `id = current_tenant_id()`; `app_user` has `SELECT` only |
| `permissions` | Global read-only permission catalog (13 system permissions seeded) | PK `id`, UK `code` | `app_user` has `SELECT` only |
| `roles` | Clinic-scoped roles | PK `id`, UK `(clinic_id, id)`, UK `(clinic_id, slug)` | `FORCE RLS` on `clinic_id` |
| `users` | Clinic-scoped accounts (Argon2id hash, TOTP fields, lockout counters) | PK `id`, UK `(clinic_id, id)`, UK `(clinic_id, email)` | `FORCE RLS` on `clinic_id` |
| `role_permissions` | Role-to-permission assignments | PK `(role_id, permission_id)` | Composite FK `(clinic_id, role_id) -> roles(clinic_id, id)` + `FORCE RLS` |
| `user_roles` | User-to-role assignments with `assigned_by_user_id` | PK `(user_id, role_id)` | Composite FKs to `users` & `roles` + `FORCE RLS` |
| `sessions` | Server-side revocable sessions (`token_hash` SHA-256 only) | PK `id`, UK `token_hash` | Composite FK `(clinic_id, user_id) -> users(clinic_id, id)` + `FORCE RLS` |
| `audit_logs` | Append-only audit trail | PK `id` | Composite FK `(clinic_id, actor_user_id)` + `FORCE RLS` + `UPDATE`/`DELETE` revoked |

## Scope Compliance
No patient, appointment, billing/invoice, payment, inventory, clinical, AI, or Meta messaging tables were added in Phase 2.
