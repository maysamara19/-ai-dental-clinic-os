# Stage 3E — Clinic Dashboard

- **Service:** `src/modules/dashboard/service.ts`
- **API:** `GET /api/clinic/dashboard`
- **UI:** `src/components/clinic/clinic-dashboard-panel.tsx` mounted on `/[locale]/dashboard`
- **Metrics:** Total active patients, new patients (30d), today's appointments (`Africa/Algiers` boundary), upcoming, completed, canceled, active team members, recent audit activity.
- **Integrity:** Strictly server-side tenant-scoped queries; zero invented revenue data.
