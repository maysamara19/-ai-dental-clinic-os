# 02 — Stage 3B RLS Security Model

- **Total Tables:** `50` (100% matched between Drizzle schemas and SQL migrations)
- **Tenant-Owned Tables with `ENABLE` + `FORCE ROW LEVEL SECURITY`:** `46` (`7` in `0000` + `39` in `0001`)
- **Global / Control-Plane Tables (`4`):**
  - `permissions` — global read-only (`SELECT` only for `app_user`)
  - `subscription_plans` — global read-only (`SELECT` only for `app_user`)
  - `platform_admins` — `REVOKE ALL FROM app_user`
  - `platform_audit_logs` — `REVOKE ALL FROM app_user`
- **Fail-Closed Helper:** `current_tenant_id()` returns `NULL` when `app.current_clinic_id` is missing, empty, or malformed UUID.
- **Append-Only Tables (`UPDATE`/`DELETE` revoked from `app_user`):** `audit_logs`, `appointment_events`, `clinical_record_versions`, `credit_notes`, `stock_movements`, `ai_execution_logs`.
- **Financial Ledger Safety:** `DELETE` revoked from `app_user` on `invoices`, `invoice_lines`, `payments`.
