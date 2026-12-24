# 14 — Incident Response Procedure

## Severity Levels
- **SEV-1 (Critical):** Suspected data breach, cross-tenant exposure, ransomware, or total outage.
- **SEV-2 (High):** Core workflow outage (login, appointments, finance) affecting clinic operations.
- **SEV-3 (Medium):** Degraded performance or isolated non-critical failure.

## Response Steps
1. **Detect & Triage:** Record UTC timestamp, request IDs, affected clinic(s), and severity.
2. **Contain:** Revoke compromised sessions/keys, pause affected integrations/webhooks, isolate failing node.
3. **Assess Legal Impact:** Determine whether personal/health data was accessed, altered, or exfiltrated. Under **Law 25-11**, prepare formal **ANPDP notification within 5 business days** if risk exists, and notify affected patients if risk to rights is high.
4. **Recover:** Restore from verified encrypted backup if needed; run `/api/ready` and RLS checks.
5. **Post-Incident Review:** Document root cause, timeline, corrective actions, and residual risk.
