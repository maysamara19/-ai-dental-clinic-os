# 05 — Commercial Packaging, Pricing & Cost-Driver Calculator

**Currency Rule:** All financial values are **integer Algerian Dinars (`DZD`)** only. No floats.  
**Validation Status:** **HYPOTHESIS — NOT MARKET-VALIDATED.** Previously discussed `120,000 DZD` setup fee and all subscription tiers below must be tested in customer discovery interviews and pilot negotiations before locking public pricing.

---

## 1. Clear Separation of Commercial Charges

Every commercial proposal must separate five distinct line items so customers know exactly what they pay:
1. **One-Time Setup & Onboarding Fee** *(optional/tiered — hypothesis)*: account creation, roles, service catalog/DZD pricing setup, synthetic-to-approved migration guidance, staff training, and go-live checklist.
2. **Recurring SaaS Subscription** *(monthly or annual integer DZD)*: platform access, hosting, backups, updates, and included quotas.
3. **Optional Add-On Services**: extra users, extra branches, extra storage blocks, custom migration assistance, on-site training travel.
4. **Third-Party Provider Fees (pass-through or capped allowance)**: official Meta WhatsApp Business messaging fees, SMS gateway fees, paid external LLM tokens beyond quota, domain/email fees.
5. **Taxes & Applicable Charges**: applicable Algerian fiscal obligations (e.g., TVA/IFU/stamp duties) verified by an Algerian accountant according to the company's legal form and invoicing regime.

---

## 2. Proposed Subscription Tiers *(Hypotheses for Discovery Testing)*

| Feature / Quota | Starter | Professional | Premium | Multi-Branch / Enterprise |
|-----------------|---------|--------------|---------|---------------------------|
| **Target Clinic** | Solo dentist starting digital | Active 1–3 dentist clinic | High-volume clinic + AI triage | 2+ branches / dental group |
| **Monthly Price (DZD) [HYPOTHESIS]** | `12,000` | `22,000` | `38,000` | Custom (from `65,000`) |
| **Annual Price (DZD, ~2 months off) [HYPOTHESIS]** | `120,000` | `220,000` | `380,000` | Custom annual contract |
| **Included Branches** | `1` | `1` | `1` | `2` base (`+15,000` / extra branch) |
| **Included Staff Users** | `3` (1 dentist + 2 staff) | `7` | `15` | `25+` |
| **Active Patients (Soft/Hard Cap)** | `2,000` | `7,500` | `20,000` | Custom |
| **Monthly Appointments** | `400` | `1,500` | `4,000` | Custom |
| **Document / Image Storage** | `5 GB` | `20 GB` | `75 GB` | `200 GB+` |
| **Messaging Allowance (System Reminders)** | `300` msgs/mo | `1,200` msgs/mo | `3,500` msgs/mo | Custom capped bundle |
| **AI Assistant Usage (Admin Replies / Triage)** | `500` actions/mo | `2,000` actions/mo | `6,000` actions/mo | Custom capped bundle |
| **Reports & Exports** | Basic CSV + daily cash | Full finance, receivables, PDF | Executive KPIs + audit exports | Consolidated multi-branch BI |
| **Support Level** | Email/ticket (next business day) | Priority ticket + remote check-in | Priority WhatsApp/phone + quarterly review | Named contact + custom SLA |
| **Setup & Training Fee [HYPOTHESIS]** | `30,000` (remote) | `60,000` (remote/hybrid) | `120,000` (full deploy + 1 mo support) | Custom scoped SOW |

*Important note on the previously discussed **`120,000 DZD`** setup fee:* It is retained **only as a top-tier full-deployment hypothesis** (including 1 month dedicated technical support and assisted onboarding). For independent solo clinics, `120,000 DZD` upfront may create high friction — test **`30,000 DZD`**, **`60,000 DZD`**, **`120,000 DZD`**, and **waived setup with annual prepay** during discovery interviews.

---

## 3. Additional Usage Overage Rules *(No Unlimited Promises)*

Never promise "unlimited AI" or "unlimited messaging." Atomic quota enforcement protects gross margins:
- **Extra Staff User:** `+1,500 DZD / user / month`
- **Extra Storage Block (`10 GB`):** `+2,000 DZD / block / month`
- **Extra Messaging Pack (`500` messages):** Priced at `>= 1.5x` verified BSP/SMS unit cost (rounded up to nearest `100 DZD`)
- **Extra AI Pack (`1,000` actions):** Priced at `>= 2.0x` verified token + orchestration cost (rounded up to nearest `100 DZD`)
- **Hard-stop / grace behavior:** At `80%` quota alert clinic owner; at `100%` pause non-essential AI/messaging auto-sends (never block patient records, appointments, or cash ledger access).

---

## 4. Integer DZD Pricing & Margin Calculator Formula

Use this deterministic formula whenever updating plan prices after obtaining real vendor quotes:

```text
Monthly_Variable_Cost_DZD =
    Hosting_Share_Per_Clinic_DZD
  + DB_Backup_Share_Per_Clinic_DZD
  + (Storage_GB * Storage_Cost_Per_GB_DZD)
  + (Included_Messages * Verified_Msg_Unit_Cost_DZD)
  + (Included_AI_Actions * Verified_AI_Action_Cost_DZD)
  + Support_Labor_Allocation_DZD

Required_Min_Price_DZD (for Target_Gross_Margin_Pct = 65%) =
    ceil(Monthly_Variable_Cost_DZD / (1 - 0.65), nearest 100 DZD)
```

### Mandatory Pre-Launch Inputs to Populate with Real Quotes
1. Hosting + managed PostgreSQL 16 + Redis monthly invoice (in DZD equivalent using actual bank/legal FX rate).
2. Object storage cost per GB/month (including egress + encrypted backup copy).
3. Official Meta WhatsApp / BSP template message price per Algeria conversation.
4. Verified LLM API cost per 1,000 average Darija/AR/FR administrative turns (including retries and KB context tokens).
5. Average support hours per clinic per month measured during pilot.
