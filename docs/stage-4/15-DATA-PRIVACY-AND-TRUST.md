# 15 — Customer Data Separation, Privacy & Trust Architecture

**Regulatory Context:** Law No. 18-07 (10 June 2018) as amended and supplemented by **Law No. 25-11** (24 July 2025, Official Gazette JO n° 48) — **pending formal Algerian legal counsel sign-off.**

---

## 1. Four-Layer Data Separation Model

| Data Layer | Examples | Access Scope | Allowed Uses | Forbidden Uses |
|------------|----------|--------------|--------------|----------------|
| **1. Customer Administrative Data** | Clinic name, billing contact, subscription plan, `INV-YYYY-NNNNNN` | SaaS Finance/Ops + Clinic Owner | Billing, support, contracts | Selling/sharing with third parties |
| **2. Patient Personal Information (PII)** | Name, phone, DOB, address | Clinic tenant only (`FORCE RLS`) | Scheduling, reminders, billing | Marketing, AI model training, demos |
| **3. Patient Clinical Information (Sensitive Health Data)** | Odontogram, notes, radiographs, prescriptions | Authorized clinic clinical roles only | Patient care inside clinic | BI analytics, marketing, AI training, support screenshots |
| **4. Platform Operational Analytics** | Anonymized feature counts, API latency, `5xx`, job counts | SaaS Engineering/Product | Reliability, capacity planning, product prioritization | Re-identifying patients |

---

## 2. Hard Privacy Prohibitions

- **NO** patient data used for marketing or case studies.
- **NO** patient data used for training foundation/third-party AI models.
- **NO** real patient records inside sales demos, screenshots, or staging seeds.
- **NO** cross-border transfer of patient data without legal verification and required **ANPDP prior authorization** (Law 18-07 art. 44).

---

## 3. Subprocessor Register (Template — Lock Before Production)

| Subprocessor Type | Purpose | Data Exposed | Hosting Country | Transfer Review |
|-------------------|---------|--------------|-----------------|-----------------|
| Cloud / VPS Hosting | App runtime + PostgreSQL 16 | All encrypted at rest/transit | *TBD (verify residency)* | Pending counsel |
| Encrypted Backup Storage | Off-site DR dumps | Encrypted DB dumps | *TBD* | Pending counsel |
| Transactional Email | Auth/reset/billing notices | Admin emails only | *TBD* | Pending counsel |
| Messaging BSP (WhatsApp/SMS) | Optional reminders | Phone + template msg | *TBD* | Pending counsel |
| LLM Provider *(optional)* | Controlled admin triage | Minimized prompt (no clinical IDs) | *TBD* | Pending counsel |

---

## 4. Export, Retention & Termination Rights

- **Right to Export:** Clinics can export administrative/patient/financial data in standard formats (CSV/JSON/PDF) — even while `SUSPENDED` or during the post-cancellation window (`>= 30 days`).
- **Right to Deletion:** After written closure and verified export confirmation, tenant data is deleted per contractual schedule and statutory Algerian accounting/medical retention rules confirmed by counsel (note: backup copies rotate out on encrypted retention schedule).
- **Security Controls Summary:** PostgreSQL 16 `FORCE RLS` (`49` tenant-scoped tables, `app_user NOBYPASSRLS`), `argon2id` passwords, CSRF Origin checks, TOTP MFA, audit logs, tested restore drill (`3s` RTO local drill). Remaining hardening open: Redis rate limiting, upload malware scanning, tested dependency upgrades.
