# 16 — Scalability & Infrastructure Capacity Plan

**Engineering Philosophy:** Avoid premature microservices, Kubernetes, or expensive multi-region clusters. Scale a clean modular Next.js 15 + PostgreSQL 16 monolith using **measured thresholds**.

---

## 1. Current Baseline Architecture

- **Web/API:** Next.js 15 App Router (single deployable service).
- **Database:** PostgreSQL 16 with `FORCE RLS` (`55` public tables, `49` tenant-scoped, `app_user NOBYPASSRLS`).
- **Verified Recovery Baseline:** Local isolated PG 16 restore drill measured **`3s` RTO** (synthetic/empty seed scale).
- **Missing Before Production:** Managed Redis (`REDIS_URL` for rate limiting & distributed locks), object storage + malware scanning, external uptime alerting, staging load test.

---

## 2. Growth Stages & Measured Scaling Thresholds

| Clinic Scale | Recommended Stack | Trigger to Upgrade to Next Tier |
|--------------|-------------------|---------------------------------|
| **1–25 clinics** *(Launch)* | 1 app instance + managed PG 16 (2 vCPU / 4 GB) + small Redis + S3-compatible storage + nightly encrypted backups | CPU `> 65%` sustained, p95 API latency `> 500ms`, or DB storage `> 70%` |
| **25–150 clinics** *(Growth)* | 2 stateless app instances behind HTTPS LB + PG 16 (4 vCPU / 8–16 GB) + PgBouncer connection pooling + dedicated worker process for reminders/PDFs | Queue lag `> 5 min`, backup restore RTO `> 30 min`, or DB IOPS saturation |
| **150–500 clinics** *(Scale)* | Auto-scaled app tier + PG 16 HA primary/standby + read replica for heavy analytics/exports + CDN for static assets | Single-DB write saturation or regional latency SLA requirements |

---

## 3. Capacity Drivers to Benchmark in Staging Load Test

1. **Tenant Isolation Under Load:** Concurrent cross-tenant reads/writes verifying zero `SET LOCAL app.tenant_id` leaks under connection pooling (`PgBouncer` transaction mode safety check!).
2. **Storage Growth:** Average radiograph/PDF size × visits/month × clinics → model 12-month object storage cost.
3. **Background Jobs:** Reminder burst capacity (e.g., 50 clinics sending 09:00 reminders simultaneously) with idempotency and rate limits.
4. **Messaging Throughput:** Meta BSP tier rate limits & retry backoff.
5. **Support Workload:** Target `< 1` hour founder/support burden per clinic/month after onboarding; track ticket ratio to decide when to hire Support #1.
