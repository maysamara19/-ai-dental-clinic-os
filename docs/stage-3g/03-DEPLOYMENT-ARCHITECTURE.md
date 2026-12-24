# 03 — Deployment Architecture & Environment Separation

## Environments
| Environment | Purpose | Database | Data Allowed | Hosting Status |
|---|---|---|---|---|
| Local Dev | Engineering & UI iteration | Local Docker PostgreSQL 16 | Synthetic only | Active (Codespaces / local) |
| Automated CI | PR & `main` validation | Ephemeral `postgres:16-alpine` | Synthetic only | Configured (`.github/workflows/ci.yml`) |
| Staging | Pre-release QA, restore drills, load tests | Isolated managed PostgreSQL 16 | Synthetic only | Not provisioned |
| Production | Real clinic operations | Dedicated managed PostgreSQL 16 | Real data **only after legal approval** | Blocked pending legal/residency review |

## Hosting Evaluation Criteria (Algeria Focus)
1. **Availability & latency from Algeria** (Bouira / Algiers broadband & 4G).
2. **Data residency under Law 18-07 / Law 25-11** (cross-border transfer requires prior ANPDP authorization under art. 44).
3. **PostgreSQL 16 support** (custom roles, `FORCE RLS`, exclusion constraints `btree_gist`).
4. **Encrypted backups & point-in-time recovery (PITR)**.
5. **Private object storage** (S3-compatible with tenant-scoped prefixes and signed URLs).
6. **Portability** (Dockerized Next.js + standard PostgreSQL 16 — no proprietary vendor lock-in).

**Legal Verification Questions Before Selecting a Provider:**
- Is the hosting provider located inside Algeria (local sovereign cloud) or abroad?
- If abroad, has ANPDP authorization been obtained under Article 44 of Law 18-07 (as amended by Law 25-11)?
- Does the provider sign a Data Processing Agreement with audit, localization, and reversibility clauses?
