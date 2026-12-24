# Stage 3E — Subscriptions & Billing Foundation

- **Lifecycle:** `src/modules/subscriptions/lifecycle.ts` (`ALLOWED_SUBSCRIPTION_TRANSITIONS`, `assertSubscriptionTransition`).
- **Clinic read-only view:** `src/modules/subscriptions/clinic-service.ts` (`GET /api/clinic/subscription`).
- **Platform APIs:** `GET /api/platform/subscriptions`, `PATCH /api/platform/subscriptions/[id]`, `GET/POST /api/platform/billing`, `POST /api/platform/payments/[id]/verify`.
- **Financial integrity:** All DZD amounts use integer `bigint` (`integerDzdSchema` rejects floats/negatives). Manual payment verification (`subscription_payment_records`) is strictly separated from invoice creation; verified payments cannot be modified.
- **Boundaries:** BaridiMob API integration NOT claimed (manual verification only). Invoice PDF generation documented as integration boundary.
