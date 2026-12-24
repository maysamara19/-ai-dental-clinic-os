# 11 — Legal & Data-Protection Readiness (Algeria)

> **DISCLAIMER:** Prepared strictly for review by a qualified Algerian legal specialist. This document is **NOT** legal advice and does **NOT** claim ANPDP approval or legal compliance.

## Governing Framework (Verified Authoritative Sources)
- **Law No. 18-07** of 25 Ramadhan 1439 (10 June 2018) on the protection of natural persons in the processing of personal data.
- **Law No. 25-11** of 28 Moharram 1447 (24 July 2025, Official Gazette **JO n° 48**), amending and supplementing Law No. 18-07.

## Key Obligations Checklist (For Legal Counsel Verification)
1. **Sensitive / Health Data:** Dental clinical records, diagnoses, allergies, and prescriptions constitute sensitive health data. Verify lawful basis (explicit patient consent / statutory medical exception) and whether prior **ANPDP authorization** is required (Law 18-07 arts. 12, 18, 21).
2. **DPO Designation (Law 25-11, arts. 41 bis / 41 bis 1):** Appoint a Data Protection Officer based on professional qualities and notify contact details to the ANPDP (mandatory for entities processing sensitive health data).
3. **Register of Processing Activities (art. 41 bis 2):** Maintain written/electronic register for both **controller** (clinic) and **processor** (SaaS provider).
4. **Automated Log of Operations (art. 41 bis 3):** Maintain timestamped technical logs of collection, consultation, modification, communication, erasure/destruction (mapped to PostgreSQL `audit_logs` — verify retention & export format for ANPDP inspection).
5. **Breach Notification (Law 25-11):** Notify ANPDP within **5 business days (5 jours ouvrés)** of a breach presenting a risk to individuals, and notify affected individuals directly where risk to rights is high.
6. **Cross-Border Transfers (Law 18-07 art. 44):** Transferring personal data outside Algeria requires prior ANPDP authorization (silent refusal after 2 months, renewable once, art. 20). Confirm hosting residency and whether any external LLM/email/messaging provider triggers a transfer.
7. **DPIA:** Complete a Data Protection Impact Assessment before processing real patient health data or enabling automated profiling/AI.
8. **Draft Legal Pack:** See `docs/stage-3g/legal-drafts/01` through `09` (all marked DRAFT pending specialist review).
