-- ==============================================================================
-- Stage 3B Migration: 0001_full_product_schema.sql
-- Run ONLY as `migration_owner` AFTER `0000_phase2_foundation.sql`.
-- Adds all multi-tenant SaaS tables, EXCLUDE double-booking lock,
-- FORCE ROW LEVEL SECURITY on every tenant table, and append-only revokes.
-- ==============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- ==============================================================================
-- 1. Platform Control Plane & Commercial SaaS (saas.ts)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS platform_admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  full_name text NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'support_admin',
  totp_enabled boolean NOT NULL DEFAULT false,
  totp_secret_encrypted text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT platform_admins_role_ck CHECK (role IN ('super_admin', 'support_admin'))
);
CREATE UNIQUE INDEX IF NOT EXISTS platform_admins_email_uk ON platform_admins (email);

CREATE TABLE IF NOT EXISTS platform_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid REFERENCES platform_admins (id) ON DELETE SET NULL,
  target_clinic_id uuid REFERENCES clinics (id) ON DELETE SET NULL,
  action text NOT NULL,
  resource_type text NOT NULL,
  resource_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address text,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS platform_audit_occurred_idx ON platform_audit_logs (occurred_at);

CREATE TABLE IF NOT EXISTS subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL,
  name text NOT NULL,
  monthly_price_dzd bigint NOT NULL,
  annual_price_dzd bigint NOT NULL,
  max_users integer NOT NULL,
  max_storage_bytes bigint NOT NULL,
  max_ai_turns_monthly integer NOT NULL,
  max_messages_monthly integer NOT NULL,
  entitlements jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sub_plans_monthly_nonneg_ck CHECK (monthly_price_dzd >= 0),
  CONSTRAINT sub_plans_annual_nonneg_ck CHECK (annual_price_dzd >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS subscription_plans_code_uk ON subscription_plans (code);

CREATE TABLE IF NOT EXISTS clinic_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  plan_id uuid NOT NULL REFERENCES subscription_plans (id) ON DELETE RESTRICT,
  billing_cycle text NOT NULL DEFAULT 'monthly',
  status text NOT NULL DEFAULT 'trial',
  trial_ends_at timestamptz,
  current_period_start timestamptz NOT NULL,
  current_period_end timestamptz NOT NULL,
  grace_ends_at timestamptz,
  canceled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clinic_sub_cycle_ck CHECK (billing_cycle IN ('monthly', 'annual')),
  CONSTRAINT clinic_sub_status_ck CHECK (status IN ('trial', 'active', 'past_due', 'grace_period', 'suspended', 'canceled', 'expired'))
);
CREATE INDEX IF NOT EXISTS clinic_subscriptions_clinic_idx ON clinic_subscriptions (clinic_id);

CREATE TABLE IF NOT EXISTS subscription_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  subscription_id uuid NOT NULL REFERENCES clinic_subscriptions (id) ON DELETE RESTRICT,
  invoice_number text NOT NULL,
  amount_dzd bigint NOT NULL,
  status text NOT NULL DEFAULT 'issued',
  payment_method text,
  payment_reference text,
  verified_by_admin_id uuid REFERENCES platform_admins (id) ON DELETE SET NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  paid_at timestamptz,
  CONSTRAINT sub_invoices_amount_nonneg_ck CHECK (amount_dzd >= 0),
  CONSTRAINT sub_invoices_status_ck CHECK (status IN ('issued', 'paid', 'overdue', 'void'))
);
CREATE UNIQUE INDEX IF NOT EXISTS subscription_invoices_number_uk ON subscription_invoices (invoice_number);
CREATE INDEX IF NOT EXISTS subscription_invoices_clinic_idx ON subscription_invoices (clinic_id);

CREATE TABLE IF NOT EXISTS clinic_usage_counters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  period_month text NOT NULL,
  ai_turns_used integer NOT NULL DEFAULT 0,
  messages_sent integer NOT NULL DEFAULT 0,
  storage_bytes_used bigint NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS clinic_usage_period_uk ON clinic_usage_counters (clinic_id, period_month);

CREATE TABLE IF NOT EXISTS support_access_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  admin_id uuid NOT NULL REFERENCES platform_admins (id) ON DELETE RESTRICT,
  reason text NOT NULL,
  scope text NOT NULL DEFAULT 'read_metadata',
  authorized_by_clinic_user_id uuid,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS support_grants_clinic_idx ON support_access_grants (clinic_id);

-- ==============================================================================
-- 2. Clinic Management, Patients & Appointments (clinic-ops.ts)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS clinic_settings (
  clinic_id uuid PRIMARY KEY REFERENCES clinics (id) ON DELETE RESTRICT,
  logo_storage_key text,
  brand_color_hex text DEFAULT '#0f766e',
  address text,
  city text,
  phone text,
  email text,
  timezone text NOT NULL DEFAULT 'Africa/Algiers',
  currency text NOT NULL DEFAULT 'DZD',
  opening_hours jsonb NOT NULL DEFAULT '{}'::jsonb,
  holidays jsonb NOT NULL DEFAULT '[]'::jsonb,
  booking_rules jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS clinic_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  name_ar text NOT NULL,
  name_fr text NOT NULL,
  name_en text,
  price_dzd bigint NOT NULL,
  duration_minutes integer NOT NULL DEFAULT 30,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clinic_services_price_nonneg_ck CHECK (price_dzd >= 0),
  CONSTRAINT clinic_services_duration_pos_ck CHECK (duration_minutes > 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS clinic_services_clinic_id_uk ON clinic_services (clinic_id, id);

CREATE TABLE IF NOT EXISTS treatment_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX IF NOT EXISTS treatment_rooms_clinic_id_uk ON treatment_rooms (clinic_id, id);

CREATE TABLE IF NOT EXISTS staff_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  user_id uuid NOT NULL,
  day_of_week integer NOT NULL,
  start_minute integer NOT NULL,
  end_minute integer NOT NULL,
  breaks jsonb NOT NULL DEFAULT '[]'::jsonb,
  CONSTRAINT staff_schedules_clinic_user_fk FOREIGN KEY (clinic_id, user_id) REFERENCES users (clinic_id, id) ON DELETE CASCADE,
  CONSTRAINT staff_schedules_dow_ck CHECK (day_of_week BETWEEN 0 AND 6)
);

CREATE TABLE IF NOT EXISTS patients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  full_name text NOT NULL,
  phone_e164 text,
  email text,
  birth_date date,
  national_id_encrypted text,
  emergency_contact_name text,
  emergency_contact_phone text,
  preferred_locale text NOT NULL DEFAULT 'ar',
  duplicate_hash text,
  archived boolean NOT NULL DEFAULT false,
  retention_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS patients_clinic_id_uk ON patients (clinic_id, id);
CREATE INDEX IF NOT EXISTS patients_clinic_name_idx ON patients (clinic_id, full_name);
CREATE INDEX IF NOT EXISTS patients_clinic_phone_idx ON patients (clinic_id, phone_e164);

CREATE TABLE IF NOT EXISTS patient_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  patient_id uuid NOT NULL,
  purpose text NOT NULL,
  channel text,
  granted boolean NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  CONSTRAINT patient_consents_clinic_patient_fk FOREIGN KEY (clinic_id, patient_id) REFERENCES patients (clinic_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS patient_consents_clinic_patient_idx ON patient_consents (clinic_id, patient_id);

CREATE TABLE IF NOT EXISTS appointments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  patient_id uuid NOT NULL,
  doctor_id uuid NOT NULL,
  room_id uuid,
  service_id uuid,
  slot_range tstzrange NOT NULL,
  status text NOT NULL DEFAULT 'pending_approval',
  source_channel text NOT NULL DEFAULT 'staff',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT appointments_clinic_patient_fk FOREIGN KEY (clinic_id, patient_id) REFERENCES patients (clinic_id, id) ON DELETE RESTRICT,
  CONSTRAINT appointments_clinic_doctor_fk FOREIGN KEY (clinic_id, doctor_id) REFERENCES users (clinic_id, id) ON DELETE RESTRICT,
  CONSTRAINT appointments_clinic_room_fk FOREIGN KEY (clinic_id, room_id) REFERENCES treatment_rooms (clinic_id, id) ON DELETE SET NULL (room_id),
  CONSTRAINT appointments_clinic_service_fk FOREIGN KEY (clinic_id, service_id) REFERENCES clinic_services (clinic_id, id) ON DELETE SET NULL (service_id),
  CONSTRAINT appointments_status_ck CHECK (status IN ('pending_approval', 'scheduled', 'confirmed', 'checked_in', 'completed', 'canceled', 'no_show')),
  CONSTRAINT appointments_no_double_booking EXCLUDE USING gist (
    clinic_id WITH =,
    doctor_id WITH =,
    slot_range WITH &&
  ) WHERE (status IN ('scheduled', 'confirmed', 'checked_in'))
);
CREATE UNIQUE INDEX IF NOT EXISTS appointments_clinic_id_uk ON appointments (clinic_id, id);
CREATE INDEX IF NOT EXISTS appointments_clinic_doctor_idx ON appointments (clinic_id, doctor_id);

CREATE TABLE IF NOT EXISTS appointment_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  appointment_id uuid NOT NULL,
  event_type text NOT NULL,
  actor_user_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT appt_events_clinic_appt_fk FOREIGN KEY (clinic_id, appointment_id) REFERENCES appointments (clinic_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS waitlist_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  patient_id uuid NOT NULL,
  preferred_doctor_id uuid,
  preferred_window text,
  status text NOT NULL DEFAULT 'waiting',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT waitlist_clinic_patient_fk FOREIGN KEY (clinic_id, patient_id) REFERENCES patients (clinic_id, id) ON DELETE CASCADE
);

-- ==============================================================================
-- 3. Clinical, DZD Finance, Documents & Inventory
-- ==============================================================================
CREATE TABLE IF NOT EXISTS clinical_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  patient_id uuid NOT NULL,
  record_type text NOT NULL,
  current_version integer NOT NULL DEFAULT 1,
  author_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clinical_records_clinic_patient_fk FOREIGN KEY (clinic_id, patient_id) REFERENCES patients (clinic_id, id) ON DELETE RESTRICT,
  CONSTRAINT clinical_records_clinic_author_fk FOREIGN KEY (clinic_id, author_id) REFERENCES users (clinic_id, id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS clinical_records_clinic_id_uk ON clinical_records (clinic_id, id);

CREATE TABLE IF NOT EXISTS clinical_record_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  record_id uuid NOT NULL,
  version_number integer NOT NULL,
  payload_encrypted text NOT NULL,
  edited_by uuid NOT NULL,
  change_reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clinical_versions_clinic_record_fk FOREIGN KEY (clinic_id, record_id) REFERENCES clinical_records (clinic_id, id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS clinical_versions_record_ver_uk ON clinical_record_versions (record_id, version_number);

CREATE TABLE IF NOT EXISTS odontogram_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  patient_id uuid NOT NULL,
  tooth_number_fdi integer NOT NULL,
  surface text,
  condition text NOT NULL,
  notes text,
  recorded_by uuid NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT odontogram_clinic_patient_fk FOREIGN KEY (clinic_id, patient_id) REFERENCES patients (clinic_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS treatment_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  patient_id uuid NOT NULL,
  doctor_id uuid NOT NULL,
  title text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  estimated_total_dzd bigint NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT treatment_plans_clinic_patient_fk FOREIGN KEY (clinic_id, patient_id) REFERENCES patients (clinic_id, id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS treatment_plans_clinic_id_uk ON treatment_plans (clinic_id, id);

CREATE TABLE IF NOT EXISTS treatment_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  plan_id uuid NOT NULL,
  doctor_id uuid NOT NULL,
  summary text NOT NULL,
  performed_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT treatment_sessions_clinic_plan_fk FOREIGN KEY (clinic_id, plan_id) REFERENCES treatment_plans (clinic_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS prescriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  patient_id uuid NOT NULL,
  doctor_id uuid NOT NULL,
  items_json jsonb NOT NULL,
  approved_by_doctor_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT prescriptions_clinic_patient_fk FOREIGN KEY (clinic_id, patient_id) REFERENCES patients (clinic_id, id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS patient_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  patient_id uuid NOT NULL,
  storage_key text NOT NULL,
  mime_type text NOT NULL,
  byte_size bigint NOT NULL,
  sha256_checksum text NOT NULL,
  doc_category text NOT NULL,
  uploaded_by uuid NOT NULL,
  retention_until timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT patient_docs_clinic_patient_fk FOREIGN KEY (clinic_id, patient_id) REFERENCES patients (clinic_id, id) ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS patient_documents_storage_key_uk ON patient_documents (storage_key);

CREATE TABLE IF NOT EXISTS clinic_invoice_sequences (
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  fiscal_year integer NOT NULL,
  last_number bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (clinic_id, fiscal_year)
);

CREATE TABLE IF NOT EXISTS invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  patient_id uuid NOT NULL,
  invoice_number text NOT NULL,
  total_dzd bigint NOT NULL,
  status text NOT NULL DEFAULT 'issued',
  issued_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT invoices_clinic_patient_fk FOREIGN KEY (clinic_id, patient_id) REFERENCES patients (clinic_id, id) ON DELETE RESTRICT,
  CONSTRAINT invoices_total_nonneg_ck CHECK (total_dzd >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS invoices_clinic_id_uk ON invoices (clinic_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS invoices_clinic_number_uk ON invoices (clinic_id, invoice_number);

CREATE TABLE IF NOT EXISTS invoice_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  invoice_id uuid NOT NULL,
  label text NOT NULL,
  quantity integer NOT NULL,
  unit_price_dzd bigint NOT NULL,
  CONSTRAINT invoice_lines_clinic_invoice_fk FOREIGN KEY (clinic_id, invoice_id) REFERENCES invoices (clinic_id, id) ON DELETE RESTRICT,
  CONSTRAINT invoice_lines_qty_pos_ck CHECK (quantity > 0),
  CONSTRAINT invoice_lines_price_nonneg_ck CHECK (unit_price_dzd >= 0)
);

CREATE TABLE IF NOT EXISTS payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  invoice_id uuid NOT NULL,
  amount_dzd bigint NOT NULL,
  method text NOT NULL,
  verification_status text NOT NULL DEFAULT 'recorded',
  verified_by uuid,
  reference_code text,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT payments_clinic_invoice_fk FOREIGN KEY (clinic_id, invoice_id) REFERENCES invoices (clinic_id, id) ON DELETE RESTRICT,
  CONSTRAINT payments_amount_pos_ck CHECK (amount_dzd > 0)
);

CREATE TABLE IF NOT EXISTS credit_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  invoice_id uuid NOT NULL,
  amount_dzd bigint NOT NULL,
  reason text NOT NULL,
  approved_by uuid NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT credit_notes_clinic_invoice_fk FOREIGN KEY (clinic_id, invoice_id) REFERENCES invoices (clinic_id, id) ON DELETE RESTRICT,
  CONSTRAINT credit_notes_amount_pos_ck CHECK (amount_dzd > 0)
);

CREATE TABLE IF NOT EXISTS expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  category text NOT NULL,
  description text NOT NULL,
  amount_dzd bigint NOT NULL,
  incurred_on date NOT NULL,
  recorded_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT expenses_amount_pos_ck CHECK (amount_dzd > 0)
);

CREATE TABLE IF NOT EXISTS cash_register_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  opened_by uuid NOT NULL,
  closed_by uuid,
  opening_balance_dzd bigint NOT NULL DEFAULT 0,
  closing_balance_dzd bigint,
  expected_balance_dzd bigint,
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz
);
CREATE INDEX IF NOT EXISTS cash_register_clinic_idx ON cash_register_sessions (clinic_id);

CREATE TABLE IF NOT EXISTS suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  name text NOT NULL,
  phone text,
  email text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS suppliers_clinic_id_uk ON suppliers (clinic_id, id);

CREATE TABLE IF NOT EXISTS inventory_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  category text NOT NULL,
  name text NOT NULL,
  sku text,
  quantity integer NOT NULL DEFAULT 0,
  min_threshold integer NOT NULL DEFAULT 5,
  unit_cost_dzd bigint NOT NULL DEFAULT 0,
  expiry_date date,
  supplier_id uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inventory_qty_nonneg_ck CHECK (quantity >= 0),
  CONSTRAINT inventory_cost_nonneg_ck CHECK (unit_cost_dzd >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS inventory_items_clinic_id_uk ON inventory_items (clinic_id, id);

CREATE TABLE IF NOT EXISTS stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  item_id uuid NOT NULL,
  delta_quantity integer NOT NULL,
  reason text NOT NULL,
  actor_user_id uuid NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT stock_movements_clinic_item_fk FOREIGN KEY (clinic_id, item_id) REFERENCES inventory_items (clinic_id, id) ON DELETE RESTRICT
);

-- ==============================================================================
-- 4. Unified Inbox, Knowledge Base, AI & Automation (ai-messaging.ts)
-- ==============================================================================
CREATE TABLE IF NOT EXISTS channel_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  channel text NOT NULL,
  mode text NOT NULL DEFAULT 'simulated',
  external_account_id text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT channel_mode_ck CHECK (mode IN ('simulated', 'official'))
);
CREATE INDEX IF NOT EXISTS channel_accounts_clinic_idx ON channel_accounts (clinic_id);

CREATE TABLE IF NOT EXISTS conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  patient_id uuid,
  channel text NOT NULL DEFAULT 'simulated',
  external_thread_id text,
  assigned_to_user_id uuid,
  status text NOT NULL DEFAULT 'open',
  tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  opted_out boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT conversations_clinic_patient_fk FOREIGN KEY (clinic_id, patient_id) REFERENCES patients (clinic_id, id) ON DELETE SET NULL (patient_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS conversations_clinic_id_uk ON conversations (clinic_id, id);
CREATE INDEX IF NOT EXISTS conversations_clinic_status_idx ON conversations (clinic_id, status);

CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  conversation_id uuid NOT NULL,
  sender_type text NOT NULL,
  body text NOT NULL,
  delivery_status text NOT NULL DEFAULT 'stored',
  sanitized_for_ai boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT messages_clinic_conv_fk FOREIGN KEY (clinic_id, conversation_id) REFERENCES conversations (clinic_id, id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS messages_clinic_conv_idx ON messages (clinic_id, conversation_id);

CREATE TABLE IF NOT EXISTS knowledge_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  category text NOT NULL,
  locale text NOT NULL DEFAULT 'fr',
  version integer NOT NULL DEFAULT 1,
  title text NOT NULL,
  content text NOT NULL,
  is_approved boolean NOT NULL DEFAULT false,
  approved_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT kb_locale_ck CHECK (locale IN ('ar', 'fr', 'en'))
);
CREATE INDEX IF NOT EXISTS kb_clinic_approved_idx ON knowledge_entries (clinic_id, is_approved);

CREATE TABLE IF NOT EXISTS booking_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL,
  conversation_id uuid,
  requested_start timestamptz,
  requested_note text,
  status text NOT NULL DEFAULT 'pending_human_approval',
  reviewed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT booking_req_clinic_conv_fk FOREIGN KEY (clinic_id, conversation_id) REFERENCES conversations (clinic_id, id) ON DELETE SET NULL (conversation_id),
  CONSTRAINT booking_req_clinic_reviewer_fk FOREIGN KEY (clinic_id, reviewed_by) REFERENCES users (clinic_id, id) ON DELETE SET NULL (reviewed_by)
);

CREATE TABLE IF NOT EXISTS automation_workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  workflow_key text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  is_enabled boolean NOT NULL DEFAULT false,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS automation_clinic_key_uk ON automation_workflows (clinic_id, workflow_key);

CREATE TABLE IF NOT EXISTS background_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  job_type text NOT NULL,
  idempotency_key text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'queued',
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 3,
  last_error text,
  run_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS jobs_idempotency_uk ON background_jobs (clinic_id, idempotency_key);
CREATE INDEX IF NOT EXISTS jobs_status_run_at_idx ON background_jobs (status, run_at);

CREATE TABLE IF NOT EXISTS ai_execution_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  provider text NOT NULL,
  action text NOT NULL,
  input_tokens integer NOT NULL DEFAULT 0,
  output_tokens integer NOT NULL DEFAULT 0,
  escalated_to_human boolean NOT NULL DEFAULT false,
  blocked_reason text,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ai_logs_clinic_occurred_idx ON ai_execution_logs (clinic_id, occurred_at);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id uuid NOT NULL REFERENCES clinics (id) ON DELETE RESTRICT,
  patient_id uuid,
  channel text NOT NULL,
  category text NOT NULL,
  status text NOT NULL DEFAULT 'queued',
  scheduled_for timestamptz NOT NULL,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS notifications_clinic_sched_idx ON notifications (clinic_id, scheduled_for);

-- ==============================================================================
-- 5. FORCE ROW LEVEL SECURITY on ALL 39 new tenant-owned tables
--    Policies match the exact operations granted to `app_user` (fail-closed).
-- ==============================================================================
DO $$
DECLARE
  tbl text;
  read_only_tenant_tables text[] := ARRAY[
    'clinic_subscriptions',
    'subscription_invoices',
    'support_access_grants'
  ];
  append_only_tenant_tables text[] := ARRAY[
    'appointment_events',
    'clinical_record_versions',
    'credit_notes',
    'stock_movements',
    'ai_execution_logs'
  ];
  no_delete_tenant_tables text[] := ARRAY[
    'invoices',
    'invoice_lines',
    'payments'
  ];
  rw_tenant_tables text[] := ARRAY[
    'clinic_usage_counters',
    'clinic_settings',
    'clinic_services',
    'treatment_rooms',
    'staff_schedules',
    'patients',
    'patient_consents',
    'appointments',
    'waitlist_entries',
    'clinical_records',
    'odontogram_entries',
    'treatment_plans',
    'treatment_sessions',
    'prescriptions',
    'patient_documents',
    'clinic_invoice_sequences',
    'expenses',
    'cash_register_sessions',
    'suppliers',
    'inventory_items',
    'channel_accounts',
    'conversations',
    'messages',
    'knowledge_entries',
    'booking_requests',
    'automation_workflows',
    'background_jobs',
    'notifications'
  ];
BEGIN
  -- 5a. Read-only tenant tables (SELECT only)
  FOREACH tbl IN ARRAY read_only_tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_select', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_insert', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_update', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_delete', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR SELECT TO app_user USING (clinic_id = current_tenant_id())',
      tbl || '_tenant_select', tbl
    );
  END LOOP;

  -- 5b. Append-only tenant tables (SELECT + INSERT only)
  FOREACH tbl IN ARRAY append_only_tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_select', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_insert', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_update', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_delete', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR SELECT TO app_user USING (clinic_id = current_tenant_id())',
      tbl || '_tenant_select', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR INSERT TO app_user WITH CHECK (clinic_id = current_tenant_id())',
      tbl || '_tenant_insert', tbl
    );
  END LOOP;

  -- 5c. Financial ledger tenant tables (SELECT + INSERT + UPDATE; NO DELETE)
  FOREACH tbl IN ARRAY no_delete_tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_select', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_insert', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_update', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_delete', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR SELECT TO app_user USING (clinic_id = current_tenant_id())',
      tbl || '_tenant_select', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR INSERT TO app_user WITH CHECK (clinic_id = current_tenant_id())',
      tbl || '_tenant_insert', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR UPDATE TO app_user USING (clinic_id = current_tenant_id()) WITH CHECK (clinic_id = current_tenant_id())',
      tbl || '_tenant_update', tbl
    );
  END LOOP;

  -- 5d. Full CRUD tenant tables (SELECT + INSERT + UPDATE + DELETE)
  FOREACH tbl IN ARRAY rw_tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_select', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_insert', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_update', tbl);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', tbl || '_tenant_delete', tbl);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR SELECT TO app_user USING (clinic_id = current_tenant_id())',
      tbl || '_tenant_select', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR INSERT TO app_user WITH CHECK (clinic_id = current_tenant_id())',
      tbl || '_tenant_insert', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR UPDATE TO app_user USING (clinic_id = current_tenant_id()) WITH CHECK (clinic_id = current_tenant_id())',
      tbl || '_tenant_update', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR DELETE TO app_user USING (clinic_id = current_tenant_id())',
      tbl || '_tenant_delete', tbl
    );
  END LOOP;
END
$$;

-- ==============================================================================
-- 6. Explicit Least-Privilege Grants & Append-Only Revokes
-- ==============================================================================

-- Control-plane tables: completely hidden from clinic runtime `app_user`
REVOKE ALL ON platform_admins, platform_audit_logs FROM app_user;

-- Global plans catalog: read-only for `app_user`
GRANT SELECT ON subscription_plans TO app_user;
REVOKE INSERT, UPDATE, DELETE ON subscription_plans FROM app_user;

-- Subscription billing & support grants: read-only for `app_user`
GRANT SELECT ON clinic_subscriptions, subscription_invoices, support_access_grants TO app_user;
REVOKE INSERT, UPDATE, DELETE ON clinic_subscriptions, subscription_invoices, support_access_grants FROM app_user;

-- Append-only clinical, stock, appointment event, credit note, and AI logs
GRANT SELECT, INSERT ON
  appointment_events,
  clinical_record_versions,
  credit_notes,
  stock_movements,
  ai_execution_logs
TO app_user;
REVOKE UPDATE, DELETE ON
  appointment_events,
  clinical_record_versions,
  credit_notes,
  stock_movements,
  ai_execution_logs
FROM app_user;

-- Financial ledger safety: no row deletion by `app_user`
GRANT SELECT, INSERT, UPDATE ON invoices, invoice_lines, payments TO app_user;
REVOKE DELETE ON invoices, invoice_lines, payments FROM app_user;

-- Full CRUD tenant tables
GRANT SELECT, INSERT, UPDATE, DELETE ON
  clinic_usage_counters,
  clinic_settings,
  clinic_services,
  treatment_rooms,
  staff_schedules,
  patients,
  patient_consents,
  appointments,
  waitlist_entries,
  clinical_records,
  odontogram_entries,
  treatment_plans,
  treatment_sessions,
  prescriptions,
  patient_documents,
  clinic_invoice_sequences,
  expenses,
  cash_register_sessions,
  suppliers,
  inventory_items,
  channel_accounts,
  conversations,
  messages,
  knowledge_entries,
  booking_requests,
  automation_workflows,
  background_jobs,
  notifications
TO app_user;

COMMIT;
