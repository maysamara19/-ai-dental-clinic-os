# Stage 3F — Automations & Notifications

`src/modules/automations/service.ts` provides idempotent `background_jobs` enqueueing keyed by `(clinic_id, idempotency_key)`.
