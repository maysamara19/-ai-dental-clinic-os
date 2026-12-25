# 03 — Product Positioning & Commercial Identity

**Product Name:** AI Dental Clinic OS  
**Category:** Multi-tenant Dental Clinic Operating System (Vertical SaaS)  
**Initial Market:** Private dental clinics in Algeria (AR / FR / EN, RTL-first)

---

## 1. Positioning Statement

> **For** private dental clinics in Algeria (independent dentists, multi-dentist practices, and multi-branch groups) **who** lose time, bookings, and cash visibility managing operations across paper agendas, WhatsApp chats, and disconnected spreadsheets, **AI Dental Clinic OS** is a **dental-clinic operating system** that unifies appointments, patient administration, dental charting (FDI ISO 3950 odontogram), cash-first DZD billing, prescriptions, inventory, operational reporting, and human-supervised administrative AI assistance. **Unlike** generic chatbots, social-media booking pages, or legacy single-PC desktop apps, it is built multi-tenant with PostgreSQL `FORCE RLS` isolation, Arabic/French/English interfaces, and strict human-approval gates before AI books appointments or issues clinical documents.

---

## 2. What the Product IS — and What It IS NOT

### It IS:
- A complete **administrative and operational OS** for dental clinics.
- **Appointment & chair scheduling** with database-level overlap prevention (`23P01` exclusion constraints).
- **Patient administration** with searchable profiles, history, documents, and consent records.
- **Dental charting (FDI ISO 3950 odontogram)** supporting adult (`11–48`) and pediatric (`51–85`) teeth *(currently interactive demo UI; DB persistence in roadmap)*.
- **Financial operations in integer DZD**, defaulting to **cash (`Espèces / نقداً`)** with secondary BaridiMob/CIB/Edahabia/bank transfer tracking, manual payment verification badges, invoices, and cash register summaries.
- **Human-approved prescription drafting** with dentist sign-off gate and print-ready layouts.
- **Clinic inventory & document organization** with low-stock alerts and role-based access.
- **Controlled administrative AI assistance** (Darija/AR/FR inbox simulation, editable Knowledge Base with delete/replace controls, human-in-the-loop booking cards, automation toggles).

### It IS NOT (Strict Guardrails):
- **NOT** a medical diagnosis tool.
- **NOT** an autonomous prescribing engine.
- **NOT** a replacement for a licensed dentist's clinical judgment.
- **NOT** a guaranteed revenue or patient-volume generator.
- **NOT** an automatic, unsupervised BaridiMob payment gateway (BaridiMob receipts are **manually verified** until an official approved API exists).
- **NOT** a general medical/hospital EHR outside dentistry.

---

## 3. Ideal Customer Profile (ICP)

| Dimension | Best-Fit ICP (Phase 4B–4C) | Poor-Fit (Defer / Disqualify) |
|-----------|---------------------------|-------------------------------|
| **Clinic type** | Private dental clinic (1–5 dentists, 1–6 chairs) | Public hospitals, non-dental medical practices |
| **Geography** | Bouira, Algiers, Blida, Tizi Ouzou, Oran, Constantine | Clinics outside Algeria (until legal/regulatory expansion) |
| **Current workflow** | Paper agenda + WhatsApp/Instagram inquiries + manual cash notebook | Clinics demanding free custom software or offline-only perpetual ownership |
| **Volume** | 10–60+ patient visits/day; high DM/call volume | Very low-volume part-time rooms (< 10 patients/week) |
| **Decision-maker** | Clinic owner-dentist willing to appoint a reception champion | No staff owner willing to complete onboarding |
| **Compliance posture** | Willing to sign DPA and restrict real patient data until gate clearance | Refuses basic access controls, password hygiene, or consent rules |

---

## 4. Core Value Pillars & Measurable Outcomes

1. **Operational Order:** Replace scattered notebooks and chat threads with one clinic workspace. *(Measure: % of appointments booked in-system; double-booking incidents = 0.)*
2. **Reduced Admin Workload:** Standardize appointment confirmations, follow-ups, and editable FAQ replies. *(Measure: reception hours saved/week; response time to inquiries — validated during pilot, never guaranteed pre-pilot.)*
3. **Cash & Revenue Visibility:** Track every procedure, partial payment, installment, and cash drawer close in exact integer DZD. *(Measure: daily cash-register reconciliation variance; outstanding receivables tracked.)*
4. **Trust & Control:** Staff roles/permissions, dentist-only prescription approval, audit logs, and strict tenant isolation (`FORCE RLS`). *(Measure: zero cross-tenant access events; 100% prescription approvals linked to dentist role.)*

---

## 5. Current Product Maturity Snapshot (Honest Disclosure)

| Module | Backend / Schema | UI Status | Commercial Readiness |
|--------|------------------|-----------|----------------------|
| Multi-tenant Auth, RBAC, CSRF, TOTP | Implemented & verified (`argon2`, RLS) | Implemented | **Ready for staging** (pending Redis rate limit) |
| PostgreSQL 16 + `FORCE RLS` (`55` tables, `49` RLS) | Verified in CI & `3s` restore drill | N/A | **Ready for staging** |
| Health / Ready / Structured Logger | Implemented (`src/lib/logger.ts`) | API only | **Ready for staging** |
| Odontogram, Finance, Prescriptions, Appointments, AI Inbox | Schema exists; partial API routes | **Interactive client-side demo panels** | **Needs DB persistence wiring before pilot** |
| Meta WhatsApp / IG / Messenger & Live LLM | Interfaces defined | Simulated in Darija/AR/FR simulator | **Needs approved BSP/API keys + legal transfer review** |
| Dependency Security (`npm audit`) | CI visible advisory | N/A | **Needs tested upgrade PR (`drizzle-orm`, `next-intl`, `postcss`)** |
