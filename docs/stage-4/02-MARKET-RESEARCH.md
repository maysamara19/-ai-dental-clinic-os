# 02 — Structured Market Research (Algeria Dental Sector)

**Status:** Initial Desk Research Complete — **Zero Customer Interviews Conducted Yet**  
**Geographic Focus:** Algeria (private dental clinics)

---

## 1. Epistemic Classification Discipline

Every claim in this document is explicitly labeled:
- **[VERIFIED FACT]:** Directly supported by a dated, cited external source.
- **[SOURCE DISCREPANCY]:** Conflicting published figures requiring primary verification (e.g., CNOM / Ministry of Health registry or local discovery).
- **[ESTIMATE]:** Derived calculation with stated assumptions.
- **[HYPOTHESIS]:** Untested commercial assumption to validate through customer discovery interviews.

---

## 2. Market Size & Digital Payments Landscape

### A. Dental Clinics & Practitioners in Algeria
- **[SOURCE DISCREPANCY — VERIFIED SOURCES DISAGREE]** Published counts for Algeria's dental sector vary widely depending on year, public vs. private scope, and registry definition:
  - **TSA Algérie (15 June 2026):** Snippet cites approximately **1,900 dentists (`chirurgiens-dentistes`) and 1,670 registered dental clinics**, noting ~14% growth. *(Likely reflects a specific subset/recent registry definition rather than total nationwide practitioners; verify full article before using in investor decks.)*  
    Source: `https://www.tsa-algerie.com/comment-la-dentisterie-algerienne-est-devenue-une-industrie-de-centaines-de-millions-deuros/`
  - **Hospaccx Consulting (22 August 2022):** Reports **6,514 dental practices** among 23,000 private medical offices in Algeria.  
    Source: `https://hospaccxconsulting.com/healthcare-scenario-of-algeria/`
  - **UN Data / WHO (2007 historical baseline):** Recorded **11,010 dentistry personnel** nationwide.  
    Source: `https://data.un.org/Data.aspx?q=dentistry&d=WHO&f=MEASURE_CODE%3AHRH_21`
- **Commercial Planning Implication:** Do **not** quote a single unverified TAM number to investors or buyers. For conservative bottom-up planning, treat the addressable private clinic base as a **planning range of ~1,670 to 6,514 clinics** until verified against an official national registry (e.g., Ordre des Chirurgiens-Dentistes / Ministry of Health).

### B. Digital Payments & Algérie Poste Adoption
- **[VERIFIED FACT — Nov 2026]:** Digital payment infrastructure in Algeria has scaled rapidly:
  - **BaridiMob** surpassed **6 million subscribers**.
  - **ECCP** reached **12.47 million subscribers**.
  - Over **18 million Edahabia cards**, **11,000 TPE terminals**, **2,800 ATMs**, and **>30 million CCP accounts**.
  - Note: headline snippets also reference **391 billion transactions/value figure in 2026** — confirm exact unit (DZD vs. transaction count) before citing quantitatively.  
  Sources:
  - `https://algerie-eco.com/2026/11/21/algerie-poste-baridimob-depasse-les-six-millions-dabonnes/`
  - `https://lalgerieaujourdhui.dz/baridimob-depasse-les-six-millions-dabonnes/`
  - `https://aita.dz/algerie-poste/`
- **[HYPOTHESIS — Operational Reality]:** Despite widespread BaridiMob/Edahabia adoption among consumers, **independent Algerian dental clinics still primarily collect cash (`Espèces / نقداً`)** at the front desk, using BaridiMob/CIB/bank transfer only occasionally for deposits or large prosthetic/orthodontic installments. *(Consistent with founder/domain input; must be quantified across 10+ clinic interviews.)*

### C. Digital Presence & Patient Booking Habits
- **[VERIFIED FACT — Nov 2026]:** Public directory observations (*Algeria Dental Rating*) note that most listed Algerian dental clinics do not publish transparent treatment prices (`0/15` price transparency in sample listings) and commonly use **WhatsApp and French-language booking pages** (e.g., clinics in Bab Ezzouar/Algiers).  
  Source: `https://algeriadentalrating.com/`
- **[HYPOTHESIS]:** Patient inquiries arrive in a mix of **Algerian Darija (Arabic & Latin script), Modern Standard Arabic, and French**, frequently via **WhatsApp, Instagram DM, Facebook Messenger, and phone calls**.

---

## 3. Customer Segments

| Segment | Typical Profile | Primary Pains | Software Maturity | Priority |
|---------|----------------|---------------|-------------------|----------|
| **Independent single-dentist clinic** | 1 dentist, 1–2 chairs, 1 receptionist/assistant | Missed calls/messages, double-booked slots, cash ledger leaks, paper files | Low (paper / Excel / WhatsApp) | **P1 — Beachhead** |
| **Multi-dentist practice** | 2–5 dentists, 3–6 chairs, dedicated reception | Chair/dentist scheduling conflicts, practitioner splits, treatment plan follow-up, stockout surprises | Low to Medium (desktop apps or spreadsheets) | **P1 — Expansion** |
| **Multi-branch dental group** | 2+ locations, centralized owner/manager | No consolidated revenue view, inconsistent pricing/SOPs, staff permission gaps | Medium | **P2 — Enterprise** |

---

## 4. Common Objections & Adoption Barriers **[HYPOTHESES TO VALIDATE]**

1. **Data privacy & trust:** Fear of patient records leaking or being hosted abroad without ANPDP alignment.
2. **Staff digital literacy:** Receptionists accustomed to paper agendas or WhatsApp may resist complex UIs; Arabic/French/RTL clarity is critical.
3. **Internet reliability:** Concern that cloud-only software stalls during connectivity drops.
4. **Price sensitivity:** Preference for predictable DZD pricing (or one-time purchase mindset vs. monthly SaaS subscription).
5. **Migration friction:** Fear of re-typing hundreds of existing patient cards.
6. **Tax / invoicing formalities:** Concern around formal receipts vs. informal cash tracking.

---

## 5. Regulatory Context **[VERIFIED LAW REFERENCE — PENDING COUNSEL]**

- **Law No. 25-11** of 28 Moharram 1447 (**24 July 2025**, Official Gazette **JO n° 48**), amending and supplementing **Law No. 18-07** of 25 Ramadhan 1439 (**10 June 2018**) governs personal data protection in Algeria, including DPO obligations (arts. 41 bis / 41 bis 1), processing registers (art. 41 bis 2), automated operation logs (art. 41 bis 3), **5-business-day** breach notification to ANPDP, and prior authorization for cross-border transfers (art. 44).  
  Sources: `https://www.arpce.dz/en/pub/s5o2j6`, `https://www.arpce.dz/fr/pub/s5o2j6`, `https://natlex.ilo.org/dyn/natlex2/r/natlex/fe/details?p3_isn=118858`, `https://sofia-data.com/blog/gouvernance-donnees-algerie-loi-25-11-18-07/`, `https://amadadvisory.com/fr/publications/declaration-de-traitement/`.

---

## 6. Research Gaps (Action Items Before Pricing Lock)

1. Conduct **10–15 structured discovery interviews** across Bouira, Algiers, and at least one regional wilaya (zero conducted to date).
2. Verify exact competing software pricing in DZD (local desktop apps vs. cloud SaaS vs. generic booking tools).
3. Measure actual weekly message volume (WhatsApp/IG/Messenger) and SMS reminder costs from Algerian telecom/WhatsApp BSP providers.
4. Confirm exact unit of the 2026 Algérie Poste headline figure and verify nationwide private dental clinic counts from an official Algerian source.
