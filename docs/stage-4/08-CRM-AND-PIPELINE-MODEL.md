# 08 — CRM Data Model & Sales Pipeline

**Principle:** Lightweight, auditable, privacy-preserving. Store clinic business contact data only — **never store patient data in the CRM**.

---

## 1. Lead Database Schema (CSV / Spreadsheet / Future DB Table)

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `lead_id` | UUID / Slug | Yes | Unique internal identifier |
| `clinic_name` | Text | Yes | Legal or public clinic name |
| `wilaya` | Text | Yes | e.g., Bouira, Alger, Oran |
| `commune` | Text | No | e.g., Sour El Ghozlane |
| `segment` | Enum | Yes | `independent`, `multi_dentist`, `multi_branch` |
| `contact_name` | Text | Yes | Decision-maker or clinic manager |
| `contact_role` | Enum | Yes | `owner_dentist`, `manager`, `reception_lead` |
| `channel_source` | Enum | Yes | `direct_outreach`, `referral`, `community`, `partner`, `inbound` |
| `consent_to_contact` | Boolean | Yes | Must be `true` before outreach follow-ups |
| `preferred_language` | Enum | Yes | `ar`, `fr`, `en` |
| `dentist_count` | Integer | No | Helps classify plan tier |
| `chair_count` | Integer | No | Capacity sizing |
| `current_tools` | Text | No | Paper, Excel, WhatsApp, desktop app |
| `cash_payment_share_pct` | Integer | No | Self-reported `0–100` |
| `stage` | Enum | Yes | See pipeline stages below |
| `target_plan` | Enum | No | `starter`, `professional`, `premium`, `enterprise` |
| `est_mrr_dzd` | Integer | No | Integer DZD estimate (marked unconfirmed until signed) |
| `est_setup_dzd` | Integer | No | Integer DZD estimate |
| `next_action_date` | Date | No | ISO `YYYY-MM-DD` |
| `lost_or_blocked_reason` | Text | No | Price, legal gate, timing, missing feature, no fit |
| `created_at` | Timestamp | Yes | Audit date |

---

## 2. Sales Pipeline Stages & Exit Criteria

| Stage | Definition | Exit Criteria to Advance |
|-------|------------|--------------------------|
| `01_NEW_LEAD` | Clinic identified with public business info | Consent / polite intro completed |
| `02_CONTACTED` | First respectful outreach sent | Reply received |
| `03_DISCOVERY` | Discovery interview scheduled/completed | Pain + decision-maker + fit confirmed |
| `04_SQL` | Sales Qualified Lead (4/5 BANT-Dental) | Synthetic-data demo scheduled |
| `05_DEMO_COMPLETED` | 20-min demo run on `cabinet-demo` | Interest confirmed + pricing discussed |
| `06_PROPOSAL_SENT` | Written integer DZD proposal + draft DPA sent | Terms accepted in principle |
| `07_LEGAL_GATE` | Awaiting contract/DPA/ANPDP clearance | Signed agreement + preconditions green |
| `08_CLOSED_WON` | Signed contract + initial invoice issued | Handoff to 13-step onboarding |
| `09_CLOSED_LOST` | Declined / disqualified / postponed | Reason logged for product feedback |

---

## 3. Current Live Pipeline Status (Honest Snapshot)

- **Closed-Won Paying Clinics:** `0`
- **Signed Pilot Clinics:** `0` *(1 pilot candidate identified: Cabinet dentaire Dr Abderrezak Abdelghafour, Sour El Ghozlane, Bouira — **no signed agreement yet**)*
- **Active Paid MRR:** `0 DZD`
