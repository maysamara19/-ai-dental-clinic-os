# Stage 3E — Usage Tracking & Quota Guards

- **Module:** `src/modules/subscriptions/lifecycle.ts`
- **API:** `GET /api/clinic/usage`
- **Counters (`clinic_usage_counters`):** `active_users_count`, `patients_count`, `appointments_count`, `ai_turns_used`, `messages_sent`, `storage_bytes_used`.
- **Atomic increments:** `incrementUsageCounterAtomic` uses PostgreSQL `INSERT ... ON CONFLICT DO UPDATE` with `GREATEST(0, ...)` to prevent race conditions.
