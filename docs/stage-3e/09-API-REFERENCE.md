# Stage 3E — API Reference

## Clinic Endpoints (Authenticated + Tenant-Scoped)
- `GET/PATCH /api/clinic/profile`
- `GET/POST /api/clinic/members`
- `PATCH /api/clinic/members/[id]`
- `GET/POST /api/clinic/patients`
- `GET/PATCH /api/clinic/patients/[id]`
- `GET/POST /api/clinic/appointments`
- `GET/PATCH /api/clinic/appointments/[id]`
- `GET /api/clinic/dashboard`
- `GET /api/clinic/subscription`
- `GET /api/clinic/usage`

## Platform Endpoints (Isolated Control Plane + MFA)
- `GET /api/platform/dashboard`
- `GET/POST /api/platform/clinics`
- `PATCH /api/platform/clinics/[id]`
- `GET /api/platform/subscriptions`
- `PATCH /api/platform/subscriptions/[id]`
- `GET/POST /api/platform/billing`
- `POST /api/platform/payments/[id]/verify`

All state-changing routes enforce Origin/Referer + signed double-submit CSRF tokens.
