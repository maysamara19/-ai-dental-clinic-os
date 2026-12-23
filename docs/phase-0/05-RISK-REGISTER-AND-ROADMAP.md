# 05 — Risk Register, Acceptance Criteria & Roadmap

## 1. Risk Register

| Risk | Severity | Likelihood | Mitigation Strategy |
|---|---|---|---|
| **Unlawful cross-border transfer (Law 18-07 Art. 44/67)** | Critical | Medium | Provider-agnostic Docker hosting, zero real patient data until legal sign-off, zero PII/health data sent to external LLMs, formal ANPDP review before pilot. |
| **Cross-tenant data leakage** | Critical | Low (with RLS) | Non-superuser `app_user`, `FORCE ROW LEVEL SECURITY`, `SET LOCAL` per transaction, automated CI isolation tests. |
| **AI hallucinates prices or gives medical advice** | High | Medium | Approved knowledge-base retrieval only, deterministic medical-keyword escalation, automated adversarial tests. |
| **WhatsApp number ban from unofficial tools** | High | High (if misused) | Official Meta Business Platform only; clearly labeled manual/simulated inbox until approved. |
| **Double booking or silent financial/clinical tampering** | High | Medium | PostgreSQL `EXCLUDE` slot constraint, `FOR UPDATE` invoice sequence lock, immutable audit/clinical version tables, credit notes only. |
| **Runaway AI / messaging bill** | Medium | Medium | Hard monthly token caps (80% warning / 100% fallback), clinic-owned Meta billing card recommended. |
| **Unusable backups during disaster** | High | Low–Medium | Daily encrypted backups + scheduled restore drills into a fresh staging database. |
| **Beginner scope creep / stalled build** | High | High | Strict phase gates; do not start the next phase until current tests pass. |

## 2. MVP Acceptance Criteria (Mandatory Tests)

A module is **not complete** until these checks pass:
1. **Cross-Tenant Isolation:** Running as `app_user` for Clinic A returns 0 rows and blocks writes to Clinic B even without `WHERE clinic_id`.
2. **RBAC Enforcement:** Secretary receives `403 Forbidden` on clinical edits, prescriptions, and unauthorized document exports.
3. **Double-Booking Prevention:** Two concurrent overlapping booking requests for the same doctor succeed for exactly one request.
4. **Financial Integrity:** Amounts are exact integer DZD (`bigint`); concurrent invoicing creates unique sequential numbers per clinic; finalized invoices cannot be edited/deleted (only credit notes).
5. **Immutable History:** `app_user` cannot `UPDATE` or `DELETE` `audit_logs` or `clinical_record_versions`.
6. **AI Privacy & Safety (Phase 2):** Outbound sanitizer blocks patient names, phone numbers, and health data; AI refuses missing prices and escalates medical questions.
7. **Consent & Opt-Out:** Reminders/marketing cannot queue without consent or after opt-out.
8. **Private Files:** Direct file URLs fail without a short-lived signed URL; signed URL generation logs an audit event.
9. **RTL & Multilingual:** Arabic (`dir="rtl"`), French, and English screens render cleanly on desktop and mobile.
10. **Verified Backup Restore:** Backup restores cleanly to an isolated database with matching row counts and invoice checksums.

## 3. Realistic Development Roadmap (Beginner + Google Gemini Helium)

| Stage | Goal | Realistic Estimate | Exit Gate |
|---|---|---|---|
| **Phase 0: Discovery & Docs** | Finalize PRD, ADRs, ERD, Security & Data Protection Plan, verify clinic info, initiate legal review. | 2–3 weeks | Explicit Phase 0 approval from you. |
| **Stage 1: Prototype (Synthetic Data)** | Clickable UI shell (Arabic RTL / French / English, light/dark, fake patients/calendar, mock inbox) to validate daily workflows. | 3–4 weeks | Clinic confirms screen flow. |
| **Stage 2: Core MVP (Phase 1)** | Docker Compose, Drizzle + PostgreSQL RLS, `app_user`, auth + 2FA, RBAC, patients, smart calendar, integer DZD billing + credit notes, private file storage, audit logs. | 8–12 weeks | All MVP acceptance tests pass automatically (synthetic data only). |
| **Stage 3: AI & Knowledge Base (Phase 2)** | Editable knowledge base, privacy-stripped LLM adapter, simulated unified inbox, booking requests, secretary approval, escalation. | 4–6 weeks | Adversarial price/medical/privacy tests pass. |
| **Stage 4: Pilot Readiness (Phase 3–4)** | Reminders/follow-ups, PDF invoices, expenses, odontogram, treatment plans, prescriptions, inventory + **completed ANPDP/legal review**. | 8–12 weeks | Controlled pilot at Dr. Abderrezak's clinic with verified backup restore drill. |
| **Stage 5: Production & Official Channels (Phase 5–6)** | Verified Meta WhatsApp/IG/Messenger APIs, public SEO website, multi-clinic admin, quotas/billing, monitoring, voice-AI spec. | 8–12 weeks | Ready to onboard clinic #2+. |

*Realistic total to a safe, legally reviewed first-clinic pilot:* **~6–8 months** part-time.

## 4. Live Phase Tracker

### Completed
- [x] Verified workspace environment (`node`, `npm`, `git`, `python3` available; `pnpm`, `docker` not installed in this VM).
- [x] Checked public MaWilaya reference listing (unverified phone/hours; no services/prices/socials).
- [x] Verified Law 18-07 / Law 25-11 cross-border & Title V bis distinctions.
- [x] Finalized Phase 0 documentation (`README.md` and `docs/phase-0/01`–`05`).

### Pending
- [ ] User approval of Phase 0 documentation.
- [ ] Real clinic operational details (verified phone/WhatsApp, hours, services, fixed prices, staff count).
- [ ] Legal review with an Algerian data-protection specialist (hosting & ANPDP questions).
- [ ] Verify local/VPS availability of Docker & PostgreSQL before Phase 1.

### Blocked / Deferred (Intentional)
- Application code (blocked until explicit Phase 0 approval).
- Real patient data (blocked until legal & security review).
- Official Meta WhatsApp/Instagram/Messenger APIs (deferred to Phase 5 after business verification).
- Direct BaridiMob API gateway & Voice AI telephony (not in MVP).
