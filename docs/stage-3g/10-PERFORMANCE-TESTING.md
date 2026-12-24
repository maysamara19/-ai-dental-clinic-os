# 10 — Performance & Load Testing Plan

**Status:** `NOT TESTED` (no synthetic load test executed yet; zero fabricated numbers reported).

## Target Scenarios to Run in Staging (Synthetic Data Only)
1. Login & session validation (`POST /api/auth/login`, `GET /api/auth/session`).
2. Patient search & paginated listing (1,000 / 10,000 synthetic patients).
3. Concurrent appointment creation on same dentist/slot (verify SQLSTATE `23P01` exclusion constraint prevents double-booking).
4. Dashboard KPI queries (`clinic_usage_counters` vs aggregate queries).
5. Finance invoice numbering under concurrency (`clinic_invoice_sequences`).
6. Inventory stock decrements under concurrency (no negative stock races).
7. Cross-tenant isolation verification under concurrent mixed-clinic traffic.

## Metrics to Record (Actuals Only)
- p50 / p95 / p99 latency, error rate, DB pool saturation (`max: 10`), slow queries (`pg_stat_statements`), RSS memory, CPU.
