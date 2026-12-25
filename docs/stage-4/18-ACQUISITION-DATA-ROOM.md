# 18 — Acquisition Readiness & Data Room Index (100% Exit Path)

**Long-Term Objective:** Build an independently operable, cleanly documented SaaS company ready for due diligence in a future **100% ownership sale**.  
**Current Valuation Statement:** **No valuation claimed.** Real valuation requires verified recurring revenue (ARR), retention, gross margin, IP clarity, and regulatory compliance.

---

## 1. Data Room Structure & Current Readiness

| Folder | Required Contents | Current Status |
|--------|-------------------|----------------|
| `01_CORPORATE_AND_IP` | Incorporation docs, cap table, IP assignment agreements, open-source license SBOM | **SBOM generated in CI**; corporate/IP assignment docs **PENDING** |
| `02_PRODUCT_AND_TECH` | Architecture docs, DB migrations (`0000`–`0003`), CI logs (`51614264249`), DR restore drill (`3s` RTO), runbooks | **IN PLACE** (`docs/phase-0`–`3g`) |
| `03_SECURITY_AND_COMPLIANCE` | `FORCE RLS` proof, `npm audit` remediation plan, Law 18-07/25-11 legal opinions, ANPDP filings, DPA templates | **DRAFTS ONLY** — legal sign-off & dependency PRs **PENDING** |
| `04_COMMERCIAL_AND_SALES` | Positioning, market research, pricing calculator, CRM, discovery findings, sales playbook | **PLAYBOOKS READY** — zero interviews/revenue yet |
| `05_FINANCIALS` | Monthly P&L, MRR/ARR cohorts, bank reconciliations, tax filings, DZD unit economics | **EMPTY / PRE-REVENUE (`0 DZD`)** |
| `06_CUSTOMERS_AND_CONTRACTS` | Signed pilot/SaaS agreements, DPAs, churn logs, CSAT history | **EMPTY (`0` signed clinics)** |
| `07_OPERATIONS` | Onboarding playbook, training guides, support SLA, subprocessor register, founder-independence SOPs | **TEMPLATES READY** |

---

## 2. Top 5 Buyer-Diligence Risks to Close Early

1. **Founder dependency:** Document every deployment, backup, support, and billing step so another operator can run the company.
2. **Unresolved IP / legal rights:** Ensure written IP ownership of all code, domains, brands, and designs in the legal entity.
3. **Data-protection exposure:** Obtain formal Algerian legal sign-off and ANPDP filings before scaling real patient data.
4. **Security debt:** Close `npm audit` advisories (`drizzle-orm`, `next-intl`, `postcss`), add Redis rate limiting, and add malware scanning.
5. **Revenue quality:** Prioritize clean recurring contracts, low concentration, sequential audited invoices, and real retention data over one-off custom work.
