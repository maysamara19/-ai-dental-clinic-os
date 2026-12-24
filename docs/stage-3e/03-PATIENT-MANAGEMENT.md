# Stage 3E — Patient Management Foundation

- **Service:** `src/modules/patients/service.ts`
- **APIs:** `GET/POST /api/clinic/patients`, `GET/PATCH /api/clinic/patients/[id]`
- **UI:** `src/components/clinic/patients-panel.tsx` mounted on `/[locale]/patients`
- **Features:** Create, read, edit, search, consent filter, server-side pagination, soft archive/restore (`clinic_admin` only), administrative history (`audit_logs`).
- **Privacy:** Zero clinical free text in logs, duplicate detection via SHA-256 hash, no hard deletes, zero external LLM transmission.
