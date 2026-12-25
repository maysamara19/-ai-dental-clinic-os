# 11 — Billing & Subscription Lifecycle Operations

**Currency Rule:** All subscription, invoice, credit, and tax values are stored and calculated in **integer DZD**.  
**Payment Integrity Rule:** **No unverified BaridiMob automatic integration is claimed.** Manual payment verification is explicitly labeled and audited.

---

## 1. Complete Subscription Lifecycle State Machine

```text
TRIAL ──(paid)──▶ ACTIVE ──(missed due date)──▶ GRACE_PERIOD (7 days)
  │                 │                                  │
  │(expired)        │(cancel req)                      │(unpaid)
  ▼                 ▼                                  ▼
EXPIRED         CANCELLED                          SUSPENDED (read-only export)
  │                 │                                  │
  └────(reactivate)─┴────────────(payment verified)────┴──▶ ACTIVE
```

| State | Platform Access | Data Export | Quotas / AI / Messaging |
|-------|-----------------|-------------|-------------------------|
| `TRIAL` | Full demo/sandbox or approved pilot | Allowed | Strict trial caps |
| `ACTIVE` | Full contracted plan | Allowed | Plan quotas enforced atomically |
| `GRACE_PERIOD` | Full core clinic ops + banner reminder | Allowed | AI/messaging capped; core unaffected |
| `SUSPENDED` | **Read-only** (never hold patient records hostage) | **Allowed** | All outbound AI/messaging paused |
| `CANCELLED` | Active until end of paid period, then read-only window | **Allowed (30+ days)** | Paused at period end |
| `EXPIRED` | Read-only export window | **Allowed** | Paused |
| `REACTIVATION` | Restored to `ACTIVE` after verified payment & audit log | Allowed | Plan quotas reset |

---

## 2. Invoicing, Numbering & Integer DZD Safety

1. **Sequential gap-free numbering:** Format `INV-YYYY-NNNNNN` (database sequence inside transaction; never rely on random strings).
2. **Immutable issued invoices:** Corrections require a linked **credit note (`CN-YYYY-NNNNNN`)** — never overwrite paid invoice rows.
3. **Integer-safe DZD arithmetic:** Store `amount_dzd`, `tax_dzd`, `total_dzd`, `discount_dzd` as PostgreSQL `BIGINT`/`INTEGER` (zero floating-point math).
4. **Clear separation:** Line items distinguish setup fees, recurring subscription, add-ons, third-party pass-throughs, and applicable taxes.
5. **Accessible receipts:** Clinic owners can download/view invoices and payment confirmations from Billing settings.

---

## 3. Manual Payment Verification Workflow *(Cash / BaridiMob / Bank Transfer)*

Until an official, approved payment-provider API (with signed merchant contract and official docs) is integrated:
1. Clinic transfers funds or pays cash against invoice `INV-YYYY-NNNNNN`.
2. Clinic uploads reference number / receipt proof (scanned/sanitized; stored privately).
3. Finance admin verifies receipt in bank/CCP/cash ledger **outside** the app.
4. Admin marks invoice `PAID_MANUALLY_VERIFIED` with mandatory fields: `verified_by_user_id`, `verified_at`, `payment_method` (`cash`, `bank_transfer`, `baridimob_manual`, `cib_manual`), `external_reference`, and `notes`.
5. Immutable event written to `subscription_events` / audit log.

---

## 4. Failed Payments & Quota Enforcement

- **Grace reminders:** Automated notice at `Due - 3 days`, `Due Day`, `Due + 3 days`, `Due + 6 days` before suspension.
- **Atomic quota enforcement:** Increment usage counters inside PostgreSQL transactions (`UPDATE ... WHERE used < limit RETURNING used`) to prevent race-condition overages on AI/messaging.
- **Future payment-gateway gate:** Any future Edahabia/CIB/SATIM/BaridiMob integration requires verified official documentation, sandbox testing, webhook signature verification, idempotency keys, and legal/merchant approval.
