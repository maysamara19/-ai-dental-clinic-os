# 07 — Sales Playbook (Discovery, Demo, Proposals & Objections)

**Operating Rule:** No unsolicited automated blasting. Respect privacy, consent, and Algerian marketing norms. **Zero fabricated leads or outreach claims.**

---

## 1. Approved Acquisition Channels

1. **Direct respectful clinic outreach:** Scheduled in-person or polite opt-in phone/WhatsApp inquiries referencing real operational value.
2. **Professional dentist referrals:** Word-of-mouth from satisfied pilot clinics (only **after** real pilot success and consent).
3. **Live synthetic-data demonstrations:** 20-minute interactive demos using strictly synthetic patients (`cabinet-demo`).
4. **Dental professional communities:** Educational content on clinic operations, no-show reduction, and cash reconciliation (no spam).
5. **Dental supplier / equipment partnerships:** Co-marketing with chair/consumable distributors once product-market fit is proven.

---

## 2. Qualification Criteria (BANT-Dental)

Qualify a clinic as **Sales Qualified Lead (SQL)** only if at least 4/5 hold:
- Active private dental clinic in Algeria (`>= 1` full-time dentist).
- Identifiable pain (missed messages, double bookings, cash/installment tracking, or paper chaos).
- Accessible decision-maker (owner-dentist or clinic manager).
- Staff member available to participate in 1–2 hours of onboarding.
- Willing to follow formal contract, DPA, and legal-gate timelines.

---

## 3. Discovery Call Script (15 Minutes)

1. **Opening (1 min):** Confirm permission and time. *"I'm building AI Dental Clinic OS specifically for Algerian dental clinics. Today isn't a sales push—I want to understand how you run scheduling, patient files, and cash tracking so we can see if it genuinely fits."*
2. **Pain Check (7 min):** Ask about booking channels, no-shows, partial payments/cash close, and repetitive Darija/AR/FR questions.
3. **Current Tools & Switching Cost (3 min):** Ask what worked or failed before.
4. **Fit Check & Next Step (4 min):** If pain matches, offer a 20-minute demo using **synthetic data** (no patient data required).

---

## 4. Product Demonstration Script (20 Minutes — Synthetic Data Only)

Always run demos on a clean **synthetic dataset (`cabinet-demo`)**. Never show real patient info.

1. **Opening Hook (2 min):** Show language switching (`AR` RTL / `FR` / `EN`) and clean sidebar.
2. **Appointments & Conflict Protection (4 min):** Create a booking and demonstrate double-booking prevention.
3. **Patient & Odontogram (4 min):** Open FDI ISO 3950 adult (`11–48`) & pediatric (`51–85`) tooth chart. *(Note honestly if DB persistence is pending release.)*
4. **Cash-First Finance in DZD (4 min):** Record a procedure paid in **cash (`Espèces`)**, then show optional secondary BaridiMob manual verification badge and receipt print view.
5. **Prescriptions & Dentist Approval Gate (3 min):** Show draft status → explicit dentist approval → print view + AI safety notice (never autonomous prescribing).
6. **AI Inbox & Editable Knowledge Base (3 min):** Test a Darija/AR/FR question, show human-approved booking card, and show adding/deleting clinic FAQ items.
7. **Close (2 min):** Recap matched pains, explain pre-launch/pilot preconditions honestly, and propose next step (pilot waitlist or proposal once gates clear).

---

## 5. Objection-Handling Guide

| Objection | Empathetic, Honest Response |
|-----------|-----------------------------|
| *"We're fine with paper and WhatsApp."* | "Many clinics start that way. The question is whether missed messages, double bookings, or evening cash reconciliation cost you time or patients. Want to compare for 15 minutes with synthetic data?" |
| *"Is patient data safe? What about Algerian law?"* | "We built tenant isolation directly into PostgreSQL (`FORCE RLS`) and drafted legal/DPA documents aligned to Law 18-07 / 25-11. We are completing formal Algerian legal counsel review before onboarding any real patient data." |
| *"What if the internet cuts out?"* | "A fair concern. Core cloud access needs connectivity, so we recommend a simple 4G backup hotspot for uninterrupted reception operations, and we keep daily printable schedules/receipts available." |
| *"Does it connect directly to BaridiMob automatically?"* | "No — we never claim unverified BaridiMob integrations. Cash (`Espèces`) is the default; BaridiMob/CIB transfers can be recorded and manually verified with an audit trail until an official approved API exists." |
| *"The price is too high."* | "Let's check whether the Starter tier or annual billing fits better, and compare the cost to even 2–3 recovered appointments or avoided cash discrepancies per month." |
| *"Can the AI diagnose or prescribe?"* | "No. AI only assists with administrative tasks and drafts under human review. Every booking and prescription requires explicit staff/dentist approval." |

---

## 6. Commercial Proposal Template Outline

1. Clinic profile & agreed goals (no revenue guarantees).
2. Selected plan, user/branch/storage/messaging/AI quotas.
3. Exact integer DZD breakdown: setup fee, recurring fee, add-ons, third-party fees, taxes/charges.
4. Onboarding schedule (13-step playbook) & acceptance checklist.
5. Legal/privacy prerequisites (signed contract, DPA, ANPDP gate confirmation).
6. Payment method & manual verification rules (no unverified auto-debit).
7. Data export & termination guarantee.
8. Signature blocks (clinic legal representative & SaaS entity).

---

## 7. Polite Follow-Up Templates (Opt-In Only)

- **Post-Demo (French/Arabic/English):** Thank them for the 20-minute demo, attach the 1-page summary + synthetic demo checklist, restate open legal gate status transparently, and propose one clear next step.
- **Gentle Check-In (7 days later):** Short 3-line check-in asking if any questions came up regarding workflows, pricing, or security review. Stop after 2 polite follow-ups if no interest.
