# 02 — Architecture Decision Records (ADRs)

## ADR-01: Modular Monolith Architecture
- **Decision:** Build a single Next.js (TypeScript) application organized into strict internal domain modules (`tenants`, `patients`, `appointments`, `billing`, `clinical`, `inventory`, `knowledge_base`, `ai_assistant`, `messaging`, `automation`, `reporting`).
- **Why:** Avoids microservice complexity for a beginner + AI coding agent, reduces hosting cost, speeds up testing, and keeps clear module boundaries if extraction is ever needed later.

## ADR-02: Provider-Agnostic Hosting
- **Decision:** Package the platform with Docker Compose (`app`, `postgres`, `minio`, `reverse-proxy`) using standard environment variables and S3-compatible storage interfaces.
- **Why:** Local Algerian hosting is **not automatically compliant** with Law 18-07/25-11, and European hosting is **not automatically prohibited** (cross-border transfers may be authorized under Article 44 or covered by Article 45 derogations). Keeping hosting portable avoids locking the product before legal review.
- **Rule:** Zero real patient data is loaded until legal and security reviews are complete.

## ADR-03: ORM Selection — Drizzle ORM (Chosen Over Prisma)

| Criterion | Drizzle ORM (Chosen) | Prisma |
|---|---|---|
| PostgreSQL RLS & `SET LOCAL` | Excellent — clean `db.transaction()` SQL wrapping | Possible, but requires raw SQL workarounds inside `$transaction` |
| Connection Pooling Safety | Explicit, lightweight SQL pool; clean with PgBouncer | Heavier engine layer and stricter pool settings |
| SQL Transparency (Beginner-Friendly) | Queries mirror readable SQL with full TypeScript safety | Hides generated SQL, making RLS/lock bugs harder to debug |
| Docker Size & Startup | Minimal footprint, no Rust query engine binary | Larger image and slower builds on budget VPS |
| Migrations | SQL-first migrations via `drizzle-kit` (reviewable diffs) | Convenient migrations, slightly friendlier GUI Studio |

- **Decision:** **Drizzle ORM** + `drizzle-kit` SQL migrations.
- **Enforcement:** All tenant queries must pass through a `withTenant(clinicId, fn)` helper that opens a transaction and binds `SET LOCAL app.current_clinic_id`.

## ADR-04: Arabic RTL & Multilingual Implementation Strategy
- **Decision:** Use `next-intl` supporting `ar`, `fr`, and `en`. Dynamically set `<html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'}>`.
- **CSS Rules:** Use Tailwind **logical properties only** (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`, `text-end`). Ban directional utilities (`ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`).
- **Typography & Data Formatting:** Pair `IBM Plex Sans Arabic` (or `Cairo`) with `Inter`. Render phone numbers, invoice IDs, and DZD integer totals inside `dir="ltr"` / `tabular-nums` spans so mixed Arabic/number lines stay readable.
- **Verification:** Run Playwright screenshot/layout assertions in both `ar` (RTL) and `fr` (LTR) on desktop and mobile.

## ADR-05: Integer DZD Financial Ledger & Transactional Numbering
- **Decision:** Store all DZD monetary amounts as **64-bit integers (`bigint`)** — never `float` or `double`.
- **Invoice Numbering:** Use a dedicated `clinic_invoice_sequences (clinic_id, fiscal_year, last_number)` table locked via `SELECT ... FOR UPDATE` inside the same database transaction as invoice creation.
- **Auditable Corrections:** Finalized invoices are **immutable**. Corrections are recorded strictly as linked **Credit Notes (`credit_notes`)** or reversal transactions with reason, approver, and audit log entry.

## ADR-06: Privacy-First AI Boundary (MVP)
- **Decision:** Never send patient names, phone numbers, medical histories, odontograms, radiographs, prescriptions, or identifiable health information to external LLM providers in the MVP.
- **Allowed LLM Input:** (1) approved clinic knowledge-base entries, (2) anonymized generic available time slots, and (3) sanitized user question text.
- **Pre-filter:** A deterministic sanitizer blocks phone numbers, email addresses, and obvious identity/medical tokens before any outbound LLM call and triggers immediate human escalation when medical keywords are detected.

## ADR-07: Pluggable Channel Adapter Pattern (Future Voice AI Ready)
- **Decision:** Define a single `MessageChannelAdapter` interface (`simulated`, `whatsapp`, `instagram`, `messenger`, and future `voice`).
- **Why:** Allows testing the unified inbox safely without Meta API access and enables plugging in a future Voice AI receptionist without rewriting booking, AI, or clinic logic.
