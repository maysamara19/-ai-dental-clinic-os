# 03 — Entity Relationship Diagram (ERD)

All tenant-owned tables include a non-null `clinic_id` column enforced by PostgreSQL **Row-Level Security (RLS)** (`ENABLE` + `FORCE ROW LEVEL SECURITY`). Monetary columns use integer `bigint` DZD values.

```mermaid
erDiagram
    CLINICS ||--o{ USERS : "employs"
    CLINICS ||--o{ ROLES : "defines"
    CLINICS ||--o{ PATIENTS : "manages"
    CLINICS ||--o{ APPOINTMENTS : "schedules"
    CLINICS ||--o{ INVOICES : "issues"
    CLINICS ||--|| CLINIC_INVOICE_SEQUENCES : "tracks"
    CLINICS ||--o{ KNOWLEDGE_ENTRIES : "approves"
    CLINICS ||--o{ CONVERSATIONS : "handles"
    CLINICS ||--o{ AUDIT_LOGS : "records"

    ROLES ||--o{ USERS : "assigned_to"
    USERS ||--o{ SESSIONS : "holds"
    USERS ||--o{ AUDIT_LOGS : "performs"

    PATIENTS ||--o{ PATIENT_CONSENTS : "grants"
    PATIENTS ||--o{ CLINICAL_RECORDS : "has"
    PATIENTS ||--o{ PATIENT_DOCUMENTS : "owns"
    PATIENTS ||--o{ APPOINTMENTS : "books"
    PATIENTS ||--o{ INVOICES : "billed"
    PATIENTS ||--o{ CONVERSATIONS : "participates"

    CLINICAL_RECORDS ||--o{ CLINICAL_RECORD_VERSIONS : "revisions"
    APPOINTMENTS ||--o{ APPOINTMENT_EVENTS : "history"

    INVOICES ||--o{ INVOICE_LINES : "contains"
    INVOICES ||--o{ PAYMENTS : "paid_by"
    INVOICES ||--o{ CREDIT_NOTES : "adjusted_by"

    CONVERSATIONS ||--o{ MESSAGES : "contains"
    CONVERSATIONS ||--o{ BOOKING_REQUESTS : "creates"
    USERS ||--o{ BOOKING_REQUESTS : "approves"

    CLINICS {
        uuid id PK
        string name
        string slug UK
        string default_locale
        string plan_tier
        int ai_monthly_cap
        boolean is_active
    }
    USERS {
        uuid id PK
        uuid clinic_id FK
        uuid role_id FK
        string email UK
        string password_hash
        boolean totp_enabled
        boolean is_active
    }
    ROLES {
        uuid id PK
        uuid clinic_id FK
        string name
        jsonb permissions
    }
    SESSIONS {
        uuid id PK
        uuid clinic_id FK
        uuid user_id FK
        string device_label
        timestamp expires_at
    }
    PATIENTS {
        uuid id PK
        uuid clinic_id FK
        string full_name
        string phone_e164
        date birth_date
        string preferred_locale
        boolean archived
    }
    PATIENT_CONSENTS {
        uuid id PK
        uuid clinic_id FK
        uuid patient_id FK
        string purpose
        boolean granted
        timestamp recorded_at
        timestamp revoked_at
    }
    CLINICAL_RECORDS {
        uuid id PK
        uuid clinic_id FK
        uuid patient_id FK
        string record_type
        int current_version
        uuid author_id FK
    }
    CLINICAL_RECORD_VERSIONS {
        uuid id PK
        uuid clinic_id FK
        uuid record_id FK
        int version_number
        jsonb payload_encrypted
        uuid edited_by FK
        string change_reason
        timestamp created_at
    }
    PATIENT_DOCUMENTS {
        uuid id PK
        uuid clinic_id FK
        uuid patient_id FK
        string storage_key
        string mime_type
        string doc_category
        uuid uploaded_by FK
    }
    APPOINTMENTS {
        uuid id PK
        uuid clinic_id FK
        uuid patient_id FK
        uuid doctor_id FK
        tstzrange slot_range
        string status
        string source_channel
    }
    APPOINTMENT_EVENTS {
        uuid id PK
        uuid clinic_id FK
        uuid appointment_id FK
        string event_type
        uuid actor_user_id FK
        timestamp occurred_at
    }
    CLINIC_INVOICE_SEQUENCES {
        uuid clinic_id PK
        int fiscal_year PK
        bigint last_number
    }
    INVOICES {
        uuid id PK
        uuid clinic_id FK
        uuid patient_id FK
        string invoice_number UK
        bigint total_dzd
        string status
        timestamp issued_at
    }
    INVOICE_LINES {
        uuid id PK
        uuid clinic_id FK
        uuid invoice_id FK
        string label
        int quantity
        bigint unit_price_dzd
    }
    PAYMENTS {
        uuid id PK
        uuid clinic_id FK
        uuid invoice_id FK
        bigint amount_dzd
        string method
        string verification_status
        uuid verified_by FK
        string reference_code
    }
    CREDIT_NOTES {
        uuid id PK
        uuid clinic_id FK
        uuid invoice_id FK
        bigint amount_dzd
        string reason
        uuid approved_by FK
        timestamp issued_at
    }
    KNOWLEDGE_ENTRIES {
        uuid id PK
        uuid clinic_id FK
        string category
        string locale
        text content
        boolean is_approved
    }
    CONVERSATIONS {
        uuid id PK
        uuid clinic_id FK
        uuid patient_id FK
        string channel
        string external_thread_id
        string status
    }
    MESSAGES {
        uuid id PK
        uuid clinic_id FK
        uuid conversation_id FK
        string sender_type
        text body
        boolean sanitized_for_ai
        timestamp created_at
    }
    BOOKING_REQUESTS {
        uuid id PK
        uuid clinic_id FK
        uuid conversation_id FK
        tstzrange requested_slot
        string status
        uuid reviewed_by FK
    }
    AUDIT_LOGS {
        uuid id PK
        uuid clinic_id FK
        uuid actor_user_id FK
        string action
        string entity_type
        uuid entity_id
        jsonb metadata
        timestamp occurred_at
    }
```

## Key Database Constraints

1. **Tenant Isolation:** `clinic_id` on every tenant table + `FORCE ROW LEVEL SECURITY` using `NULLIF(current_setting('app.current_clinic_id', true), '')::uuid`.
2. **Double-Booking Lock:** `EXCLUDE USING gist (clinic_id WITH =, doctor_id WITH =, slot_range WITH &&)` on active appointment statuses.
3. **Append-Only Tables:** `app_user` holds `SELECT` + `INSERT` only on `audit_logs` and `clinical_record_versions` (no `UPDATE`, no `DELETE`).
4. **Gapless Invoice Numbering:** Row lock on `clinic_invoice_sequences` inside the invoice transaction.
5. **Phase 4 Extension Tables:** `odontogram_entries`, `treatment_plans`, `treatment_sessions`, `prescriptions`, `inventory_items`, `stock_movements`, `suppliers`, `expenses` follow the exact same `clinic_id` + RLS pattern.
