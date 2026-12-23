# 04 — Security & Data Protection Plan

> **Legal Disclaimer:** This plan organizes technical and privacy controls for engineering review. It is **not formal legal advice**. All compliance questions below must be reviewed by an Algerian legal specialist before processing real patient data.

## 1. PostgreSQL Row-Level Security (RLS) & Pooling Design

Application-level `WHERE clinic_id = ...` filters are **never sufficient on their own**.

- **Separated Database Roles:**
  - `migration_owner`: Used strictly during deployments to run DDL migrations. Never configured in the running web server.
  - `app_user`: Runtime role used by Drizzle ORM. Must be **non-superuser**, **`NOBYPASSRLS`**, and unable to alter tables or disable RLS.
- **Forced RLS Policies:** Every tenant table enables `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY`, using a fail-closed expression:
  `clinic_id = NULLIF(current_setting('app.current_clinic_id', true), '')::uuid`
  If no clinic context is set, queries return **0 rows** and writes are rejected.
- **Connection Pooling Safety:** Every database query executes inside a `withTenant(clinicId, tx)` transaction wrapper that runs `SET LOCAL app.current_clinic_id = $1`. Because `SET LOCAL` expires automatically on `COMMIT` or `ROLLBACK`, a pooled connection (e.g., via `pg` pool or PgBouncer) reused for another clinic can never leak tenant context.
- **Automated Verification:** CI tests run against the real `app_user` role (never superuser) to prove Clinic A cannot read or modify Clinic B's rows even if a query intentionally omits a `WHERE clinic_id` filter.

## 2. Authentication, Permissions & Immutable Records

- **Auth:** Argon2id password hashes, server-side sessions in HTTP-only/Secure/SameSite cookies, mandatory **TOTP 2FA** for Doctors and Admins (configurable for Secretaries), device/session revocation.
- **Granular Permissions:** Enforced server-side on every API route:
  - `clinical.view`, `clinical.write`
  - `documents.view`, `documents.export` (viewing and downloading/exporting are separate permissions)
  - `billing.view`, `billing.record_payment`, `billing.verify_baridimob`, `billing.issue_credit_note`
  - `patients.export`, `audit.view`, `knowledge_base.edit`, `users.manage`
- **Immutable Clinical History:** Editing a medical note, odontogram entry, or prescription never overwrites history. It inserts a new row in `clinical_record_versions` with `edited_by`, `change_reason`, and timestamp. `app_user` has no `UPDATE`/`DELETE` rights on `clinical_record_versions` or `audit_logs`.
- **Private File Storage:** Radiographs and medical PDFs sit in a private, encrypted S3-compatible bucket (no public read). Every preview or export verifies `clinic_id` + explicit permission, logs an audit event, and issues a short-lived signed URL (60–120 seconds).
- **Web & Backup Hygiene:** HTTPS/TLS, CSRF protection, rate limiting, strict Zod validation, runtime-only secrets (never in Git), encrypted daily backups, and scheduled restore drills onto an isolated staging database.

## 3. Algerian Law 18-07 (Amended by Law 25-11 of July 24, 2025)

**Important Legal Distinctions:**
- **General Regime — Cross-Border Transfers (Title V, Articles 44–45):** Applies to private organizations and SaaS platforms. Transferring personal data outside Algeria generally requires prior **ANPDP authorization** and adequate protection in the destination state (Art. 44), subject to limited derogations (Art. 45, e.g., express consent). Unlawful transfer carries criminal penalties under Art. 67 (1 to 5 years imprisonment and 500,000 to 1,000,000 DZD fine).
- **General Regime — Law 25-11 Governance Additions (Title V):** Adds requirements for **DPO designation** (`art. 41 bis` / `41 bis 1`), a **Register of Processing Activities** (`art. 41 bis 2`, for both controller and processor), and an **Automated Log of Processing Operations** (`art. 41 bis 3`, directly supported by our append-only `audit_logs`).
- **Special Criminal-Law Regime (Title V bis, Articles 45 bis to 45 bis 14):** Introduced by Law 25-11 specifically for **competent authorities processing data for criminal prevention, detection, investigation, prosecution, and execution of sentences**.
- **Breach Notification Scope Caveat:** The **data protection impact assessment (`art. 45 bis 6`)** and **5-day breach notification rule (`art. 45 bis 8`)** appear inside **Title V bis** (law-enforcement processing), and legal commentators caution that their applicability to private-sector entities must be checked case by case against Official Gazette `JO n° 48`. We therefore **do not assume** it applies uniformly to private clinics; internally, our incident playbook targets immediate containment and legal/ANPDP review within 72 hours pending counsel verification.

## 4. Preliminary Data-Processing Inventory

| Processing Activity | Controller / Processor | Purpose | Legal Basis (to confirm) | Data Categories | Recipients | Retention (Proposed, to verify) | International Transfers |
|---|---|---|---|---|---|---|---|
| Patient admin & calendar | Clinic = Controller; SaaS = Processor | Manage profiles, scheduling, contact | Care performance / consent | Name, phone, address, visit dates | Clinic staff (RBAC) | Active + legal archive | None if local host; Art. 44/45 review if foreign host |
| Clinical & dental records | Clinic = Controller; SaaS = Processor | Diagnosis, treatment, prescriptions, scans | Health exception + explicit consent (Art. 18) | Medical history, odontogram, prescriptions, radiographs | Authorized Dentist only | Per Algerian medical-record law | **Never sent to LLMs**; host subject to Art. 44/45 review |
| Billing & cash register (DZD) | Clinic = Controller; SaaS = Processor | Invoices, cash/BaridiMob tracking | Tax/accounting legal obligation | Name, invoice, integer DZD amount, payment ref | Billing role, accountant | Per Algerian commercial/tax law | Same as host |
| AI FAQ & booking requests | Clinic = Controller; SaaS = Processor | Answer approved FAQs, collect generic slots | Explicit consent / pre-contractual request | Sanitized question text (no PII/health data) | External LLM API (anonymized only) | Short operational log (30–90 days) | Sanitized text leaves Algeria; confirm non-PII status |
| Official WhatsApp / IG / Messenger | Clinic = Controller; Meta = 3rd party/Processor | Patient replies, reminders, campaigns | Prior explicit consent (Art. 37 for marketing) | Phone/account ID, message text | Meta platforms, clinic secretary | Operational window + opt-out log | **Yes** — Meta servers outside Algeria (Art. 44/45 review) |
| Audit & operation logs | Clinic / SaaS | Accountability & security (`art. 41 bis 3`) | Legal compliance / legitimate interest | Actor ID, action, timestamp, IP | Clinic Admin, ANPDP on request | 1–5 years (to confirm) | Same as host |

## 5. Questions for an Algerian Legal Specialist

1. Does Law 25-11's **5-day breach notification (`art. 45 bis 8`)** and **impact assessment (`art. 45 bis 6`)** apply strictly to Title V bis criminal-law authorities or also to private healthcare processors?
2. What exact **ANPDP prior authorization** filings are required for the dental clinic (controller) and the SaaS platform (processor) handling sensitive health data?
3. What contractual/technical safeguards are required for **local Algerian hosting** vs. seeking **Article 44 authorization** for European hosting?
4. Do **Meta WhatsApp / Instagram / Messenger** messages require specific cross-border consent language or ANPDP authorization?
5. What are the statutory **retention periods** for dental records, radiographs, and DZD invoices in Algeria?
6. What are the exact **DPO designation** obligations for a small private dental clinic (and is a shared external DPO allowed across SaaS clinics)?
7. What exact Arabic/French **patient consent clauses** are needed for care, reminders, and marketing opt-in/opt-out?
