# 13 — Business Metrics & Privacy-Preserving Analytics

**Zero-Fabrication Rule:** All live commercial values below are **`0` or `N/A`** because the product has **not** launched commercially yet.

---

## 1. Current Baseline Snapshot *(Pre-Launch — Actuals Only)*

| Metric | Current Actual | Status |
|--------|---------------|--------|
| **MRR (DZD)** | `0 DZD` | Pre-launch |
| **ARR (DZD)** | `0 DZD` | Pre-launch |
| **Collected Cash (DZD)** | `0 DZD` | Pre-launch |
| **Outstanding Receivables (DZD)** | `0 DZD` | Pre-launch |
| **Paying Clinics** | `0` | Pre-launch |
| **Signed Pilot Clinics** | `0` | 1 candidate identified (no signed agreement) |
| **Qualified Leads (SQL)** | `0` | Discovery not started |
| **Customer Interviews** | `0` | Script ready (`06-CUSTOMER-DISCOVERY-PLAN.md`) |
| **Logo Churn / NRR** | `N/A` | No active paying cohort |

---

## 2. Canonical SaaS Metric Definitions (For Live Tracking Post-Launch)

### Revenue Metrics *(Integer DZD)*
- **MRR:** Sum of active recurring monthly subscription fees (annual plans normalized as `floor(annual_fee / 12)` — excludes one-time setup fees and pass-through taxes).
- **ARR:** `MRR * 12`.
- **New MRR:** MRR from newly won clinics in the period.
- **Expansion MRR:** Upgrades + extra users/branches/packs.
- **Churned MRR:** MRR lost from cancellations or downgrades.
- **Collected Cash:** Verified settled cash/transfers (tracked separately from MRR).
- **Outstanding Receivables:** Issued unpaid invoices (aged `0–30`, `31–60`, `60+` days).

### Customer Metrics
- Leads → SQL → Demos → Trials → Paying Clinics → Active Clinics (`>= 1` login in last 7/30 days).
- **Customer Concentration:** `%` of MRR from the single largest clinic (flag risk if `> 25%` once `>= 5` clinics exist).
- **Logo Churn:** Churned clinics ÷ starting paying clinics.

### Product & Operational Metrics *(Privacy-Preserving)*
- WAU / MAU (count of distinct `user_id`s per clinic — **zero clinical content**).
- Feature adoption flags (`used_odontogram`, `used_cash_close`, `used_rx_approval`, `used_kb_edit`).
- Appointment workflow completion rate (scheduled → checked-in → completed/no-show).
- Failed API/job operations (`5xx` rate, `23P01` conflict rate, failed reminder rate).
- System availability (`GET /api/health` + `GET /api/ready` uptime).
- Support incidents per clinic.

---

## 3. Analytics Privacy Boundary

- **NEVER** send patient names, phone numbers, diagnoses, tooth notes, prescription contents, or free-text Darija chats into business analytics dashboards (BI / GA / spreadsheets).
- Use strictly aggregated integer counters per `tenant_id` and date bucket.
