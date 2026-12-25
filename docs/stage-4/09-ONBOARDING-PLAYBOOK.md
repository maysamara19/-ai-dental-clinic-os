# 09 — Repeatable 13-Step Customer Onboarding Playbook

**Zero-Shortcut Rule:** Never import real patient data through informal channels (WhatsApp, USB sticks, personal Gmail, unencrypted Excel).

---

## 1. The 13-Step Onboarding Workflow

| Step | Stage | Owner | Gate / Evidence Required |
|------|-------|-------|--------------------------|
| **1** | Lead qualification | Sales | SQL criteria (`4/5`) recorded in CRM |
| **2** | Product demo (synthetic data) | Sales / Product | 20-min demo on `cabinet-demo`; zero real patient data |
| **3** | Commercial proposal | Sales | Written integer DZD proposal separating setup, recurring, add-ons, third-party fees, taxes |
| **4** | Contract & legal documentation | Legal / Founder | Signed SaaS Master Agreement + DPA + Acceptable Use |
| **5** | Data-processing responsibilities | Legal / Clinic Owner | Confirmed Controller (clinic) vs. Processor (SaaS), retention rules, ANPDP status documented |
| **6** | Account & clinic creation | Ops | Isolated tenant provisioned (`FORCE RLS` verified), unique clinic slug, owner MFA/TOTP setup |
| **7** | Staff roles & permissions | Ops + Clinic Owner | Least-privilege RBAC accounts (`owner`, `dentist`, `receptionist`, `assistant`, `accountant`); no shared passwords |
| **8** | Service & pricing configuration | Clinic Manager + Ops | Procedure catalog in integer DZD, cash default enabled, optional BaridiMob/CIB flags set, editable KB initialized |
| **9** | Data import *(approved process only)* | Ops (under DPA) | Encrypted upload channel only, schema validation, row-count reconciliation, post-import temp file shred |
| **10** | Staff training | Customer Success | Role-based training completed (see `10-CUSTOMER-TRAINING-GUIDE.md`) |
| **11** | Acceptance checklist | Clinic Owner + CS | All items below signed off |
| **12** | Go-live approval | Founder + Clinic Owner | Written Go-Live Sign-Off recorded; legal gates verified closed |
| **13** | Post-onboarding support | Customer Success | Day 1, Day 7, Day 30 check-ins; transition to steady-state SLA |

---

## 2. Clinic Acceptance Checklist (Before Go-Live)

- [ ] Legal contract & DPA signed by authorized representative.
- [ ] Pre-launch regulatory/ANPDP clearance confirmed for real patient processing.
- [ ] Every staff member has an individual login and strong password (`argon2id`).
- [ ] Owner/admin account has TOTP MFA enabled.
- [ ] Cross-tenant isolation confirmed (`clinic_id` scoped).
- [ ] Service catalog & DZD pricing verified (integers only; zero decimals/errors).
- [ ] Default payment method verified as Cash (`Espèces / نقداً`); BaridiMob marked manual verification.
- [ ] Appointment overlap check tested.
- [ ] Prescription dentist-approval gate tested.
- [ ] Knowledge Base edited/tested (default sample questions deleted or replaced with clinic-approved answers).
- [ ] Backup & restore status healthy (`/api/health` and `/api/ready` green).
- [ ] Staff know how to log a support ticket and handle an internet outage.

---

## 3. Formal Customer Acceptance Record (Template)

- **Clinic Legal Name:** `___________________________`
- **Tenant Slug:** `___________________________`
- **Wilaya:** `___________________________`
- **Agreed Plan & Billing Cycle:** `___________________________`
- **Approved Go-Live Date:** `___________________________`
- **Clinic Signatory & Role:** `___________________________`
- **Onboarding Lead:** `___________________________`
- **Open Minor Notes (if any):** `___________________________`
