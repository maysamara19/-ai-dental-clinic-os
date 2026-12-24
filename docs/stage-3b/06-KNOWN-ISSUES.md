# Stage 3B — Known Issues & Deferred Items

1. **Live PostgreSQL 16 Execution (BLOCKED in Sandbox)**
   - Docker, `psql`, and PostgreSQL are unavailable in the offline sandbox VM.
   - `0001_full_product_schema.sql`, `tests/security/rls-isolation.test.ts` (20 tests), and `tests/security/full-schema-rls.test.ts` (5 tests) remain **BLOCKED** until executed in GitHub Codespaces against PostgreSQL 16 as `app_user`.
   - Stage 3B remains **PARTIALLY COMPLETE** until those 25 live assertions pass.

2. **Pre-existing Composite `ON DELETE SET NULL` in `0000_phase2_foundation.sql`**
   - Five composite FKs in `0001_full_product_schema.sql` were fixed to PostgreSQL 15+/16 column-specific `ON DELETE SET NULL (<nullable_col>)` (`appointments_clinic_room_fk`, `appointments_clinic_service_fk`, `conversations_clinic_patient_fk`, `booking_req_clinic_conv_fk`, `booking_req_clinic_reviewer_fk`).
   - Two pre-existing instances remain in `0000_phase2_foundation.sql` (line 101 `user_roles_clinic_assigned_by_fk` and line 137 `audit_logs_clinic_actor_fk`). Because `0000` is already live in Codespaces, it was left untouched; deleting a `users` row referenced by those columns should be avoided (use soft deactivation `is_active = false`) until a future additive migration updates those two constraints.

3. **Deferred Tables (Absent from Stage 3A Drizzle Schemas)**
   - The following 4 tables named in the Stage 3B prompt do **not** exist in the current Stage 3A Drizzle schemas and were intentionally not invented in `0001_full_product_schema.sql`:
     - `quotes` (deferred to commercial/billing Stage 3C+)
     - `service_prices` (pricing is currently stored on `clinic_services.price_dzd`; versioned price history deferred)
     - `purchase_orders` (deferred to inventory workflow Stage 3C+)
     - `document_access_logs` (file access auditing currently uses `audit_logs` until a dedicated table is added)

4. **Typecheck & Unit Tests (NOT TESTED in Correction Pass)**
   - `node_modules` is not installed in the offline sandbox VM, so `npm run typecheck` and `npm test` must be re-run in GitHub Codespaces after extracting `ai-dental-clinic-os-stage3b-fixed.zip`.
