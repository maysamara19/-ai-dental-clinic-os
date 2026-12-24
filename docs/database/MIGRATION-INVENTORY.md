# Database Migration Inventory

| Migration | Status | Scope |
|---|---|---|
| `src/db/migrations/0000_phase2_foundation.sql` | **PASS (Verified in Codespaces commit `d608da8`)** | 8 foundation tables (`clinics`, `permissions`, `roles`, `users`, `role_permissions`, `user_roles`, `sessions`, `audit_logs`), `FORCE RLS`, `current_tenant_id()`, 13 permissions. |
| `src/db/migrations/0000_rollback_phase2_foundation.sql` | Manual rollback only (destructive) | Drops Phase 2 foundation tables on disposable dev DBs. |
| `src/db/migrations/0001_full_product_schema.sql` | **Pending Codespaces Execution** | Adds 42 SaaS tables across control plane, subscriptions, clinic ops, patients, appointments (`EXCLUDE USING gist` double-booking lock), clinical (immutable versions), DZD finance (credit notes, sequences), inventory, unified inbox, knowledge base, automation jobs, AI logs, notifications + `FORCE RLS` on 39 tenant tables + append-only/control-plane revokes. |
