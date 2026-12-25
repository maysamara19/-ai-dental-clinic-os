# 17 — Prioritized Growth Experiments & Product Feedback Loop

**Rule:** Run low-cost, measurable experiments **after** legal/staging gates allow. Never add features just because they are technically interesting.

---

## 1. Product Improvement Prioritization Score

Prioritize every feature/fix using a 1–5 weighted check:
1. **Security & Compliance Risk** *(Blocker override — fix P0 first)*
2. **Customer Impact** *(Hours saved or revenue protected)*
3. **Frequency of Problem** *(Daily > Weekly > Monthly)*
4. **Revenue Impact** *(Helps convert trial or prevent churn)*
5. **Development Cost** *(Effort / maintenance burden — lower is better)*

---

## 2. Initial Product-Led Experience (PLX) Backlog

| Item | Why It Matters | Status |
|------|----------------|--------|
| First-login guided setup checklist | Reduces abandonment during Day 1 | Planned |
| Empty states with single clear CTA | Prevents blank confusing screens | Planned |
| Wire 5 demo panels to live PostgreSQL APIs | Required before real clinic pilot | **P0 Blocker** |
| Friendly error recovery (AR/FR/EN) | Helps non-technical receptionists recover fast | Partial |
| In-app feedback button (no patient PII) | Captures friction at the moment it happens | Planned |
| Release notes banner (short AR/FR) | Shows product momentum | Planned |
| Simple CSAT prompt after ticket close | Measures support quality honestly | Planned |

---

## 3. Structured Growth Experiments (Post-Gate Backlog)

| Exp ID | Hypothesis | Channel / Method | Primary Metric | Guardrail |
|--------|------------|------------------|----------------|-----------|
| **G-01** | Offering a `20-min synthetic demo` converts higher than long PDF decks | Direct outreach / landing page | Demo booking rate | Zero unsolicited spam |
| **G-02** | Waiving setup fee on **annual prepay** increases close rate vs. `120,000 DZD` upfront | Pricing A/B during SQL calls | Proposal → Signed % | Cash collected & margin |
| **G-03** | Bilingual AR/FR checklist PDF ("Reduce Dental No-Shows") attracts warm inbound leads | Dental community content | Opt-in downloads → SQL | Educational, non-misleading |
| **G-04** | Referral credit (1 free month on Starter after referred clinic pays 2 months) drives word-of-mouth | Pilot/active clinic owners | Referrals per active clinic | Only after satisfied pilots |
| **G-05** | Partnering with 1 dental consumable distributor lowers CAC | Regional partnership test | SQLs per partner intro | Clear non-exclusive terms |
