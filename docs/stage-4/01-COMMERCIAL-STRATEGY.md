# 01 — Commercial Strategy & Precondition Gate

**Project:** AI Dental Clinic OS  
**Stage:** Stage 4 — Commercial Launch, Customer Acquisition, SaaS Operations & Scalable Growth  
**Document Status:** DRAFT / PRE-LAUNCH GATE ACTIVE  
**Stage 4 Status:** `IN PROGRESS` (Commercial launch **BLOCKED** pending external gates)  
**Target Market:** Private dental clinics in Algeria (Beachhead: Bouira / Algiers corridor)  
**Long-Term Objective:** Build a valuable, independently operable, multi-tenant SaaS company transferable in a 100% ownership sale.

---

## 1. Mandatory Precondition Audit (Section 0 Gate)

Before launching commercially or onboarding real patient data, the seven mandatory preconditions were audited directly against repository evidence and live verification logs:

| # | Precondition | Status | Evidence / Blocker |
|---|--------------|--------|-------------------|
| 1 | Audit repository and previous stages | **PASS** | Phase 2 – Stage 3G audited on `main` (`https://github.com/maysamara19/-ai-dental-clinic-os`). Key commits: `6b71658` (3B), `f52ca6a` (3C), `57c71f3` (3D), `4dc4b23` (3E), `7f1ed83` (3F), `a3d8f2f` (argon2 hotfix), `05e08c7` (3G), CI fix (run `51614264249`). |
| 2 | Verify Stage 3G passed acceptance gate with actual evidence | **PARTIAL / BLOCKED** | Engineering CI passed GREEN (`actions/runs/51614264249`: `verify-migrations.mjs`, secret scan, `typecheck`, `lint`, `test`, PG 16 `FORCE RLS`, `build`, SBOM) and live isolated restore drill passed (`measured_rto_seconds=3s`, `55` public tables, `49` `FORCE RLS`, `app_user_bypassrls=false`). However, Stage 3G remains **`PARTIALLY COMPLETE`** due to open external gates below. |
| 3 | Verify staging deployment & DR tests | **PARTIAL** | Local/Codespaces isolated PG 16 restore drill PASSED (`3s` RTO, SHA-256 `1e5a36a18360d8334143d59d315b487bcbdb7500112dc47e77298db657489544`). Dedicated staging/production HTTPS host, Redis rate limiting (`REDIS_URL`), malware scanning, and staging load tests are **NOT yet deployed**. |
| 4 | Legal specialist review of Algerian data-protection & contracts | **OPEN / BLOCKED** | `docs/stage-3g/legal-drafts/01`–`09` drafted against Law No. 18-07 amended by Law No. 25-11 (24 July 2025, JO n° 48), all marked **DRAFT**. Qualified Algerian legal counsel has **NOT** signed off. |
| 5 | Product approved for intended data-processing activities | **OPEN / BLOCKED** | ANPDP filings, DPO designation assessment (arts. 41 bis / 41 bis 1), and cross-border transfer authorization (art. 44, if any foreign hosting/AI API is used) are **NOT** completed. |
| 6 | Explicit written consent from a pilot clinic | **OPEN / BLOCKED** | *Cabinet dentaire Dr Abderrezak Abdelghafour* (Sour El Ghozlane, Bouira) is the **reference pilot candidate only**. No signed pilot agreement or DPA exists yet. Do **NOT** claim as a paying customer or approved pilot partner. |
| 7 | Zero unresolved critical security or data-integrity issues | **PARTIAL** | Zero `BYPASSRLS` regressions; `verify-migrations.mjs` PASS. However, `npm audit --omit=dev --audit-level=high` reports advisories on `drizzle-orm <0.45.2` (High), `postcss <=8.5.22` (High), and `next-intl <=4.9.1` (Moderate) — currently visible via `continue-on-error: true` in CI. Five interactive UI panels (`odontogram`, `finance`, `prescriptions`, `appointments`, `ai-inbox`) currently use client-side demo state pending live API persistence. |

### Binding Go / No-Go Decision
- **Do NOT launch commercially.**
- **Do NOT onboard real patient data.**
- **Do NOT claim regulatory approval or ANPDP compliance.**
- **Do NOT fabricate customers, revenue, agreements, testimonials, or pilot results.**
- **Proceed in parallel** with safe, non-clinical Stage 4 commercial preparation: discovery scripts, pricing models, legal-ready onboarding templates, sales playbook, unit-economics calculators, and technical remediation planning.

---

## 2. Strategic Thesis (Why Algeria Dental First)

1. **Focused vertical wedge:** Start exclusively with private dental clinics in Algeria. Do not expand into general medical clinics, pharmacies, or other MENA/EU jurisdictions until Algerian dental achieves repeatable product-market fit, positive unit economics, and low churn.
2. **Real operational problem:** Most private dental clinics still rely on paper ledgers, WhatsApp/phone scheduling, unindexed radiographs/records, and manual cash reconciliation.
3. **Cash-first realism:** Algerian private dental clinics predominantly collect patient payments in **cash (`Espèces / نقداً`)**, with **BaridiMob**, **CIB / Edahabia**, and bank transfer as secondary optional methods. The product reflects this by defaulting to cash with manual verification tags for BaridiMob receipts.
4. **Exit-readiness from day one:** Every commercial workflow, tenant boundary (`FORCE RLS`), legal draft, and financial metric must be clean, auditable, and transferable without depending on the founder's personal phone or WhatsApp account.

---

## 3. Commercial Phasing Plan

| Phase | Entry Gate | Goal | Target Clinics | Real Patient Data? |
|-------|------------|------|----------------|--------------------|
| **Phase 4A — Pre-Launch Readiness** *(Current)* | Stage 3G engineering green | Close legal review, hosting, Redis, dependency upgrades, DB persistence for UI panels, and synthetic-data demos | 0 paying | **NO** |
| **Phase 4B — Controlled Design Pilot** | Signed Pilot Agreement + DPA + Legal sign-off + ANPDP filing + Staging live | Validate daily workflows, pricing willingness-to-pay, Darija/AR/FR UX, onboarding duration | 1–3 pilot clinics (candidate: Sour El Ghozlane, Bouira) | Only after legal/ANPDP gate |
| **Phase 4C — Early Commercial Launch** | Pilot acceptance report + billing lifecycle verified + SLA staffed | First paying customers in Bouira / Algiers corridor | 5–15 paying clinics | YES (approved clinics only) |
| **Phase 4D — Repeatable Growth** | Verified CAC payback, gross margin >= 60%, low churn | Referral engine, dental supplier partnerships, multi-branch upsell | 25–100+ paying clinics | YES |

---

## 4. Safe Immediate Next Steps (Unblocking Launch)

1. Engage Algerian legal counsel to finalize `docs/stage-3g/legal-drafts/01`–`09` and clarify ANPDP filing + hosting residency rules.
2. Select and provision staging/production HTTPS infrastructure (with encrypted backups, Redis rate limiting, and upload malware scanning).
3. Wire the 5 interactive demo panels (`odontogram`, `finance`, `prescriptions`, `appointments`, `ai-inbox`) to persistent PostgreSQL APIs and server-side PDF exports.
4. Create a tested, non-blind upgrade PR for `drizzle-orm`, `next-intl`, and `postcss` and re-run full CI + live RLS tests.
5. Run synthetic-data discovery demos (zero patient data) with 5–10 dental clinics to validate pricing and workflow priorities.
