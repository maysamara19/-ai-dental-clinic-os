# Stage 3E — Appointment Management Foundation

- **Service:** `src/modules/appointments/service.ts`
- **APIs:** `GET/POST /api/clinic/appointments`, `GET/PATCH /api/clinic/appointments/[id]`
- **Rules:** Validates patient & dentist membership in same clinic, dentist/admin role eligibility, duration bounds (`10`–`240` min), lifecycle transitions, and timezone-aware `tstzrange` (`Africa/Algiers`).
- **Concurrency:** Relies on PostgreSQL `EXCLUDE USING gist` constraint (`appointments_no_double_booking`); error `23P01` maps cleanly to HTTP `409 APPOINTMENT_OVERLAP`.
- **History:** Cancelled appointments preserved; all mutations write `appointment_events` and `audit_logs`.
