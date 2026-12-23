# 01 — Product Requirements Document (PRD)

**Product:** AI Dental Clinic OS — Multi-Clinic SaaS  
**Initial Reference Clinic:** Cabinet dentaire Dr Abderrezak Abdelghafour (`20 aout, Sour El-Ghozlane 10004, Bouira, Algérie`)  
**Public Reference Status:** MaWilaya listing only — phone (`+21326758601`) is flagged as unvalidated/shared, and hours (`Sat–Thu 08h00–16h00`, Fri closed) are unconfirmed. No services, prices, emails, website, or social accounts are verified.

## 1. Product Vision

A complete, multi-tenant **Dental Clinic Management and AI Automation SaaS** platform (not merely a chatbot). Every clinic operates as a fully isolated tenant with independent users, patients, medical records, appointments, DZD financial records, inventory, private documents, AI knowledge base, communication channels, reports, and settings.

## 2. Users & Role-Based Access Control (RBAC)

| Role | Default Access Scope | Explicit Restrictions |
|---|---|---|
| **Dentist / Doctor** | Clinical records, odontogram, treatment plans, prescriptions, radiographs, appointments, configurable financial/report access. | Cannot access other clinics' data; platform settings require Admin. |
| **Secretary / Receptionist** | Patient admin/contact profiles, smart calendar, booking approval queue, unified inbox, cash/BaridiMob payment recording. | No restricted clinical edits, no prescription creation, no medical file export unless explicitly granted. |
| **Clinic Administrator** | Clinic users, custom permissions, knowledge base, audit logs, clinic settings, usage quotas. | Administrative actions are audited; no cross-clinic visibility. |
| **Platform Super-Admin (Phase 6)** | Clinic onboarding, subscription plans, platform health monitoring. | No routine access to patient medical records without audited break-glass procedure. |

## 3. Product Modules

- **A. Patient Management:** Profiles, contact info, medical/dental history, visit & treatment history, private documents/radiographs, balances, follow-ups, search/filter, consent records.
- **B. Appointment Management:** Smart calendar, create/confirm/reschedule/cancel, strict double-booking prevention, statuses, doctor availability, reminders, missed-visit follow-up, secretary approval queue.
- **C. AI Communication Assistant & Unified Inbox:** Pluggable channel architecture for WhatsApp, Instagram, and Facebook Messenger (simulated/manual mode first until official Meta APIs are verified). Answers approved FAQs, clinic hours, location, and approved fixed prices; collects sanitized appointment requests; suggests generic slots; escalates medical questions immediately. **Never diagnoses, prescribes, recommends treatments, or invents prices/policies.**
- **D. Dynamic Knowledge Base:** Editable via dashboard without code changes (services, fixed prices, hours, location, FAQs, preparation instructions, doctor-approved aftercare, offers).
- **E. Follow-up Automation:** Configurable reminders, missed-visit follow-up, post-treatment messages, periodic checkups/cleanings. Marketing messages require **clinic approval + patient consent**, with opt-out and frequency caps.
- **F. Financial Management (DZD Only):** Cash and manually verified BaridiMob (no unverified gateway assumptions). Integer DZD amounts, transactional auto-numbered invoices, PDF/printable invoices, credit notes for corrections, daily cash register, expenses, categories, and reports.
- **G. Inventory (Phase 4):** Medical supplies, stock quantities, movements, low-stock alerts, purchases, suppliers, reports.
- **H. Dental Treatment Management (Phase 4):** Treatment plans, sessions, interactive odontogram, dental condition records, doctor-approved prescriptions (clinical tools only; no AI medical decisions).
- **I. Analytics & Reporting:** Appointments, new vs. returning patients, revenue/expenses, balances, acquisition channels, attendance, popular services, AI metrics. Daily/weekly/monthly PDF and Excel exports.
- **J. Reviews & Marketing (Phase 5):** Official API-only Google Reviews where eligible, approved marketing campaigns, patient consent, metrics.
- **K. Clinic Website (Phase 5):** Responsive, SEO-friendly website with clinic info, services, location, hours, contact, and appointment request form.
- **L. Future Voice AI (Architecture Ready Only):** No calling in MVP. Channel abstraction allows plugging in a voice receptionist later without rebuilding the app.

## 4. Languages & User Experience

- **Launch languages:** Arabic (RTL), French (LTR), English (LTR).
- **Future dialect support:** Algerian Darija and Tamazight require validation with real clinic samples before being advertised as supported.
- **UI design:** Hybrid professional medical + modern SaaS, Light & Dark mode, responsive (desktop/tablet/mobile), accessible forms, simple non-technical workflows.

## 5. Commercial Scope

| Component | Included | Excluded / Separate |
|---|---|---|
| **Setup Fee (120,000 DZD one-time)** | Deployment on chosen VPS/cloud, clinic tenant configuration, 1 responsive clinic website, import of clinic-supplied initial knowledge base, staff accounts + RBAC setup, Arabic/French/English onboarding training, and **1 month of technical support**. | Custom mobile apps, hardware/scanners/PCs, paper archive digitization, direct BaridiMob gateway integration, paid Meta ad spend, legal/ANPDP filing fees, and ongoing third-party usage. |
| **Monthly Subscription (Tiers)** | Platform access, security updates, encrypted backups, uptime monitoring, and explicit monthly caps on AI/messaging usage (soft alert at 80%, pause/manual fallback at 100%). | Overage usage beyond caps, custom feature development, and clinic-paid Meta message charges (recommended: clinic links its own Meta billing method). |

**Proposed Subscription Tiers (exact DZD pricing finalized after hosting quotes):**
1. **Starter:** Core clinic OS (patients, calendar, DZD billing, basic reports) — no automated AI usage.
2. **Pro:** Core + editable knowledge base + unified inbox (simulated or official) + capped monthly AI FAQ/booking turns + reminders.
3. **Clinic+:** Multi-doctor seats, expanded radiograph storage, higher AI quota, and priority support.

**Recurring Third-Party Cost Categories (Tracked Separately):**
- VPS / App + Database Hosting (depends on Algerian vs. foreign provider decision)
- Encrypted S3-compatible file storage & off-site backups
- Domain name, TLS certificates, transactional email
- LLM API token consumption (capped per clinic)
- Meta WhatsApp Business API delivery fees (Algeria mapped to "Rest of Africa" tier, updated Oct 1, 2026: `$0.0225` marketing, `$0.004` utility/authentication, `$0.004` service after first 1,000 free/month per number; patient-initiated inbound messages are free)
- Monitoring & error logging
