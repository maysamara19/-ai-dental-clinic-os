# 14 — Unit Economics Model & Sensitivity Framework

**Status:** **MODEL TEMPLATE — PENDING REAL VENDOR QUOTES & PILOT USAGE.**  
Do not treat placeholders as verified costs or realized margins. Every final figure must use verified invoices in **integer DZD**.

---

## 1. Per-Clinic Monthly Cost Stack

| Cost Component | Driver | Source Required Before Locking |
|----------------|--------|-------------------------------|
| **Hosting & Compute Share** | App containers / serverless / VPS divided by active clinics | Provider invoice (VPS/cloud) |
| **PostgreSQL 16 + Backups Share** | Managed DB + WAL/encrypted backup storage | Provider invoice |
| **Redis / Rate Limiting Share** | Managed Redis instance divided by clinics | Provider invoice |
| **Object Storage** | `GB` of radiographs/PDFs/attachments per clinic | Provider per-GB invoice |
| **Messaging Cost** | `messages` × verified WhatsApp BSP / SMS unit rate | Signed BSP / telecom tariff |
| **AI Cost** | `actions` × average input/output tokens × verified LLM API rate | LLM API billing console |
| **Observability / Email** | Logs, uptime monitor, transactional email share | Vendor invoices |
| **Support Labor Cost** | Avg support hours/clinic × loaded hourly rate (DZD) | Time tracking during pilot |

---

## 2. Core Unit Economics Formulas

```text
Gross_Profit_Per_Clinic_DZD = Plan_MRR_DZD - Total_Monthly_Variable_Cost_DZD
Gross_Margin_Pct            = (Gross_Profit_Per_Clinic_DZD / Plan_MRR_DZD) * 100

CAC_DZD = (Sales_Marketing_Spend + Demo_Time_Cost) / New_Paying_Clinics_Acquired
CAC_Payback_Months = CAC_DZD / Gross_Profit_Per_Clinic_DZD

Simple_LTV_DZD = Gross_Profit_Per_Clinic_DZD / Monthly_Logo_Churn_Rate
LTV_to_CAC = Simple_LTV_DZD / CAC_DZD
```

*Setup-fee treatment:* Report **Gross Margin & CAC Payback both with and without** one-time setup fees so acquirers can judge recurring software quality cleanly.

---

## 3. Sensitivity Checks to Run During Pilot

1. **High AI / Messaging Usage:** What happens to Professional/Premium gross margin if a clinic hits `100%` of its AI and messaging quota? *(Must stay `>= 60%` gross margin.)*
2. **FX Fluctuation:** If hosting/LLM APIs are billed in USD/EUR while revenue is in DZD, stress-test a `+20%` FX cost increase.
3. **Low Clinic Count:** Measure fixed platform base cost (`hosting + DB + Redis + backups`) break-even clinic count (`ceil(Fixed_Base_Cost_DZD / Avg_Contribution_Margin_DZD)`).
