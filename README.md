# AI Dental Clinic OS — Multi-Clinic SaaS

An AI-powered Dental Clinic Management and Front-Desk Automation SaaS platform designed for dental clinics in Algeria, starting with a pilot design for **Cabinet dentaire Dr Abderrezak Abdelghafour** (Sour El Ghozlane, Bouira).

> **Project Status: Phase 1.5 Complete — Ready for Local Environment Validation**
> Planning (Phase 0), foundation (Phase 1), and local-validation audit/guides (Phase 1.5) are complete. **Phase 2 has not started**, no business features exist, and no real patient data is used.

## Local Setup (Quick Start)

Full step-by-step instructions for Windows, macOS, and Linux are in [`docs/phase-1.5/01-LOCAL-SETUP-GUIDE.md`](docs/phase-1.5/01-LOCAL-SETUP-GUIDE.md).

```bash
# 1. Copy environment template and fill generated dev passwords
cp .env.example .env.local
# Generate values: openssl rand -base64 32

# 2. Install dependencies (Node.js 20 LTS recommended)
npm install

# 3. Start PostgreSQL 16 (bound strictly to 127.0.0.1:5432)
docker compose --env-file .env.local up -d postgres
docker compose ps

# 4. Run currently supported local checks
npm run typecheck
npm run format:check
npm test
```

## Documentation Index

### Phase 0 — Architecture & Governance (Source of Truth)
- [`docs/phase-0/01-PRD.md`](docs/phase-0/01-PRD.md) — Product vision, roles, modules, commercial scope (120,000 DZD setup & subscription tiers)
- [`docs/phase-0/02-ADRs.md`](docs/phase-0/02-ADRs.md) — Architecture Decision Records (Drizzle ORM, RTL/LTR, integer DZD, privacy-first AI, Voice AI readiness)
- [`docs/phase-0/03-ERD.md`](docs/phase-0/03-ERD.md) — Entity Relationship Diagram & PostgreSQL constraints
- [`docs/phase-0/04-SECURITY-AND-DATA-PROTECTION.md`](docs/phase-0/04-SECURITY-AND-DATA-PROTECTION.md) — RLS, RBAC, Law 18-07 / Law 25-11 analysis, Data-Processing Inventory
- [`docs/phase-0/05-RISK-REGISTER-AND-ROADMAP.md`](docs/phase-0/05-RISK-REGISTER-AND-ROADMAP.md) — Risk Register, MVP Acceptance Criteria, realistic roadmap

### Phase 1 — Environment & Project Foundation
- [`docs/phase-1/01-ENVIRONMENT-REPORT.md`](docs/phase-1/01-ENVIRONMENT-REPORT.md)
- [`docs/phase-1/02-PROJECT-STRUCTURE.md`](docs/phase-1/02-PROJECT-STRUCTURE.md)
- [`docs/phase-1/03-TECHNOLOGY-SETUP.md`](docs/phase-1/03-TECHNOLOGY-SETUP.md)
- [`docs/phase-1/04-SECURITY-FOUNDATION.md`](docs/phase-1/04-SECURITY-FOUNDATION.md)
- [`docs/phase-1/05-VERIFICATION-REPORT.md`](docs/phase-1/05-VERIFICATION-REPORT.md)
- [`docs/phase-1/06-NEXT-PHASE-READINESS.md`](docs/phase-1/06-NEXT-PHASE-READINESS.md)

### Phase 1.5 — Local Environment Validation
- [`docs/phase-1.5/01-LOCAL-SETUP-GUIDE.md`](docs/phase-1.5/01-LOCAL-SETUP-GUIDE.md) — Beginner-friendly OS-specific setup guide
- [`docs/phase-1.5/02-CONFIGURATION-AUDIT.md`](docs/phase-1.5/02-CONFIGURATION-AUDIT.md) — Config audit & fixed SQL bootstrap bugs
- [`docs/phase-1.5/03-VALIDATION-CHECKLIST.md`](docs/phase-1.5/03-VALIDATION-CHECKLIST.md) — Exact local validation commands & safety checklist
- [`docs/phase-1.5/04-KNOWN-ISSUES.md`](docs/phase-1.5/04-KNOWN-ISSUES.md) — Active known issues before Phase 2
