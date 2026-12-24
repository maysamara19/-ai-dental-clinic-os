# 13 — Pilot Operations & Feedback Register

## Success Metrics Template (Actual Values Only — Do Not Fabricate)
| Metric | Current Value | Target | Notes |
|---|---|---|---|
| Staff onboarding completion | Not started | 100% | Synthetic training first |
| Appointment workflow success | Not started | Tracked weekly | Monitor `23P01` conflict handling |
| Booking conflicts (double-books) | Not started | 0 | Enforced by PG exclusion constraint |
| Failed notifications | Not started | Tracked | Simulated mode initially |
| Support requests per week | Not started | Tracked | Categorized P1–P4 |
| System availability (`/api/ready`) | Not started | Tracked | Measured post-staging deploy |
| Data protection incidents | Not started | 0 | 5-business-day ANPDP assessment |

## Feedback & Issue Prioritization
- **P1 (Critical):** Security/tenant leak, data loss, outage — immediate halt & incident response.
- **P2 (High):** Broken core workflow (login, booking, billing) — fix within 24h.
- **P3 (Medium):** Usability friction or non-blocking bug — weekly patch.
- **P4 (Low):** Enhancement request — backlog for post-pilot roadmap.
