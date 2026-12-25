# 19 — Stage 4 Execution Roadmap (Next 90 Days)

**Current State:** Pre-launch preparation complete on paper; **external gates remain open**. Do **not** launch commercially or process real patient data until Gate 1–4 pass.

---

## Phase 1 (Days 1–30): Close Technical & Legal Blockers
- [ ] **Legal:** Engage Algerian legal counsel to finalize `docs/stage-3g/legal-drafts/01`–`09` and clarify ANPDP filing / DPO / hosting residency requirements.
- [ ] **Security PR:** Tested non-blind dependency upgrade PR for `drizzle-orm`, `next-intl`, and `postcss`; keep CI run green.
- [ ] **App Hardening:** Persist the 5 interactive demo panels (`odontogram`, `finance`, `prescriptions`, `appointments`, `ai-inbox`) to live PostgreSQL APIs; add server-side PDF exports.
- [ ] **Infra Hardening:** Select HTTPS staging/production host, configure managed Redis (`REDIS_URL`), object storage + upload malware scanning, transactional email, and run a staging load test.
- [ ] **Discovery (Zero Patient Data):** Run 5–10 structured interviews using `06-CUSTOMER-DISCOVERY-PLAN.md` and record real DZD price sensitivity & vendor quotes.

## Phase 2 (Days 31–60): Controlled Pilot Gate
- [ ] Verify written legal approval + required ANPDP filings.
- [ ] Obtain **signed written pilot agreement + DPA** from *Cabinet dentaire Dr Abderrezak Abdelghafour* (or another qualified clinic).
- [ ] Complete 13-step onboarding with staff training (`10-CUSTOMER-TRAINING-GUIDE.md`) and signed acceptance checklist.
- [ ] Measure real daily usage, support hours/clinic, AI/messaging unit costs, and cash reconciliation feedback.

## Phase 3 (Days 61–90): First Commercial Launch Decision
- [ ] Re-run unit-economics calculator with **real** invoices and measured support hours (`14-UNIT-ECONOMICS.md`).
- [ ] Lock validated integer DZD plans & setup fee structure.
- [ ] Convert pilot(s) or onboard first 3–5 paying clinics using sequential `INV-YYYY-NNNNNN` invoices and audited manual payment verification.
- [ ] Update `13-BUSINESS-METRICS.md` with **verified actuals only**.
