# 12 — Customer Success & Support Operations

**Honesty Rule:** Do **not** promise 24/7 enterprise SLAs before staffing supports it. Define realistic founder/small-team targets and expand as clinic count grows.

---

## 1. Support Channels & Hours *(Launch-Stage Realistic)*

- **Primary Channel:** In-app support ticket / structured email (searchable, auditable).
- **Urgent Escalation Channel:** Dedicated business phone/WhatsApp line for `P1` outages only (not founder personal WhatsApp).
- **Standard Support Hours (Algeria, UTC+1):** Sunday – Thursday, `09:00 – 17:00` *(Algerian business week)*.

---

## 2. Severity Levels & Realistic Response Targets

| Severity | Definition | First Response Target | Target Resolution / Workaround |
|----------|------------|-----------------------|-------------------------------|
| **P1 — Critical** | Entire clinic cannot access system, login broken, suspected data-integrity/security/tenant-isolation incident | `<= 2 hours` (urgent escalation) | `<= 8 hours` (immediate rollback/mitigation first) |
| **P2 — High** | Core module degraded (appointments, cash register, prescriptions) with no easy workaround | `<= 4 business hours` | `<= 1 business day` |
| **P3 — Normal** | Non-blocking bug, quota question, KB/UI guidance | `<= 1 business day` | `<= 3 business days` |
| **P4 — Request** | Feature suggestion, custom report request, cosmetic tweak | `<= 3 business days` | Logged in prioritized backlog |

---

## 3. Escalation & Incident Communication

1. **Triage:** Verify issue scope (single clinic vs. platform-wide). Never ask staff to share passwords or raw patient records.
2. **Security / Privacy Breach:** Immediately trigger incident response plan (`docs/stage-3g/`). Legal counsel evaluates **5-business-day ANPDP breach notification** requirement under Law 18-07 amended by Law 25-11.
3. **Transparent Status Updates:** Acknowledge, give expected next update time, confirm root cause & fix post-resolution.

---

## 4. Customer Success Cadence & Renewal Process

- **Day 7 post-go-live:** Verify reception + dentist comfort, fix friction points, check KB edits.
- **Day 30:** Review usage metrics (bookings, cash closes, support tickets) — identify underused features.
- **Day 60 / Quarterly (Premium/Enterprise):** Brief health review, collect structured feedback/CSAT.
- **Renewal (30 days before annual end):** Send usage summary + renewal invoice preview + any quota upgrade options.

---

## 5. Support & Success Metrics to Track

- Time to First Response (by severity).
- Time to Resolution (by severity).
- Support tickets per active clinic per month.
- Top 5 recurring issue categories (feeds Product backlog).
- Onboarding completion rate & median days from Signed → Go-Live.
- CSAT score (simple 1–5 post-ticket survey).
- Logo retention & gross/net revenue retention.
