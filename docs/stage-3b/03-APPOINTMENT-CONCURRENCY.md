# 03 — Appointment Concurrency Protection

PostgreSQL enforces double-booking prevention directly at the database level via `btree_gist` + `tstzrange`:

```sql
CONSTRAINT appointments_no_double_booking EXCLUDE USING gist (
  clinic_id WITH =,
  doctor_id WITH =,
  slot_range WITH &&
) WHERE (status IN ('scheduled', 'confirmed', 'checked_in'))
```

- **Blocking statuses:** `scheduled`, `confirmed`, `checked_in`.
- **Non-blocking statuses:** `pending_approval`, `completed`, `canceled`, `no_show`.
- **Guarantee:** Even two simultaneous transactions on separate pooled connections cannot both commit overlapping slots for the same dentist inside the same clinic.
- **Isolation:** Different dentists or different clinics may book identical time ranges freely.
