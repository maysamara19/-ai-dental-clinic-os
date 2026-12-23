# 02 — Phase 2 RLS Implementation

## How Tenant Isolation Works
1. **Fail-closed helper function (`current_tenant_id()`):** Reads `current_setting('app.current_clinic_id', true)`. Returns `NULL` if unset, empty, or not a valid UUID (never throws a leaked error or matches another clinic).
2. **`ENABLE` + `FORCE ROW LEVEL SECURITY`:** Enabled on all 7 tenant-owned tables (`clinics`, `roles`, `users`, `role_permissions`, `user_roles`, `sessions`, `audit_logs`).
3. **Transaction-local binding (`src/db/tenant.ts`):** `withTenant(clinicId, fn)` opens a PostgreSQL transaction and runs `SELECT set_config('app.current_clinic_id', $1, true)`. The `true` flag scopes it strictly to the current transaction, so pooled connections reused for another clinic never retain the previous tenant context.
4. **Role separation:**
   - `migration_owner`: owns tables, runs migrations, seeds `clinics` / `permissions`.
   - `app_user`: `NOSUPERUSER`, `NOBYPASSRLS`, least-privilege table grants (`audit_logs` is `SELECT` + `INSERT` only; `clinics` and `permissions` are `SELECT` only).
5. **Composite tenant-aware foreign keys:** Even if an attacker guessed Clinic B's `role_id` or `user_id`, PostgreSQL rejects inserting a Clinic A row referencing Clinic B's entity.

## Policy Matrix
- `clinics`: `SELECT` only (`id = current_tenant_id()`).
- `roles`, `users`, `role_permissions`, `user_roles`, `sessions`: `SELECT`, `INSERT`, `UPDATE`, `DELETE` constrained by `clinic_id = current_tenant_id()`.
- `audit_logs`: `SELECT`, `INSERT` only (`UPDATE` and `DELETE` revoked from `app_user`).
