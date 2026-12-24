import { describe, expect, it } from 'vitest';
import {
  buildPageMeta,
  computeOffset,
  paginationQuerySchema,
  resolveSortColumn,
} from '@/lib/pagination';
import { sanitizeMetadata } from '@/modules/audit/logger';
import {
  assertAppointmentStatusTransition,
  validateAppointmentWindow,
} from '@/modules/appointments/service';
import {
  assertAssignableClinicRole,
  requirePatientArchiveAccess,
} from '@/modules/auth/clinic-access';
import { requirePlatformAdmin, type AuthenticatedClinicPrincipal } from '@/modules/auth/guards';
import {
  assertSubscriptionTransition,
  canTransitionSubscription,
  evaluateAppointmentQuota,
  evaluatePatientQuota,
  evaluateStorageQuota,
  evaluateUserQuota,
} from '@/modules/subscriptions/lifecycle';
import { integerDzdSchema } from '@/modules/platform/service';

const makeClinicPrincipal = (
  roles: string[],
  permissions: string[] = [],
): AuthenticatedClinicPrincipal => ({
  kind: 'clinic_user',
  userId: '11111111-1111-4111-8111-111111111111',
  clinicId: '22222222-2222-4222-8222-222222222222',
  sessionId: '33333333-3333-4333-8333-333333333333',
  roles,
  permissions: new Set(permissions),
  mfaVerified: false,
});

describe('Stage 3E — Subscription lifecycle & quota enforcement', () => {
  it('allows valid subscription transitions and rejects invalid ones', () => {
    expect(canTransitionSubscription('trial', 'active')).toBe(true);
    expect(canTransitionSubscription('active', 'grace_period')).toBe(true);
    expect(canTransitionSubscription('grace_period', 'suspended')).toBe(true);
    expect(canTransitionSubscription('suspended', 'active')).toBe(true);
    expect(canTransitionSubscription('canceled', 'trial')).toBe(false);
    expect(() => assertSubscriptionTransition('canceled', 'trial')).toThrow();
    expect(() => assertSubscriptionTransition('active', 'active')).toThrow();
  });

  it('enforces user, patient, appointment, and storage quotas strictly', () => {
    expect(evaluateUserQuota('active', 5, 4).allowed).toBe(true);
    expect(evaluateUserQuota('active', 5, 5).allowed).toBe(false);
    expect(evaluateUserQuota('suspended', 5, 1).allowed).toBe(false);

    expect(evaluatePatientQuota('trial', 100, 99).allowed).toBe(true);
    expect(evaluatePatientQuota('trial', 100, 100).allowed).toBe(false);

    expect(evaluateAppointmentQuota('active', 200, 200).allowed).toBe(false);
    expect(evaluateStorageQuota('active', 1024n, 900n, 100n).allowed).toBe(true);
    expect(evaluateStorageQuota('active', 1024n, 900n, 200n).allowed).toBe(false);
  });
});

describe('Stage 3E — RBAC & privilege escalation prevention', () => {
  it('blocks assigning super_admin or arbitrary roles within a clinic', () => {
    expect(assertAssignableClinicRole('clinic_admin')).toBe('clinic_admin');
    expect(assertAssignableClinicRole('dentist')).toBe('dentist');
    expect(assertAssignableClinicRole('secretary')).toBe('secretary');
    expect(() => assertAssignableClinicRole('super_admin')).toThrow();
    expect(() => assertAssignableClinicRole('owner')).toThrow();
  });

  it('rejects clinic admin from platform control plane', () => {
    const clinicAdmin = makeClinicPrincipal(['clinic_admin'], ['users.manage', 'roles.manage']);
    expect(() => requirePlatformAdmin(clinicAdmin)).toThrow();
  });

  it('prevents dentist and secretary from archiving patients', () => {
    const dentist = makeClinicPrincipal(['dentist'], ['clinical.view', 'clinical.write']);
    const secretary = makeClinicPrincipal(['secretary'], ['billing.view']);
    const admin = makeClinicPrincipal(['clinic_admin'], ['users.manage']);
    expect(() => requirePatientArchiveAccess(dentist)).toThrow();
    expect(() => requirePatientArchiveAccess(secretary)).toThrow();
    expect(() => requirePatientArchiveAccess(admin)).not.toThrow();
  });
});

describe('Stage 3E — Appointments, DZD financial integrity & pagination', () => {
  it('validates appointment duration bounds and lifecycle transitions', () => {
    const ok = validateAppointmentWindow('2026-12-25T09:00:00Z', '2026-12-25T09:30:00Z');
    expect(ok.durationMinutes).toBe(30);
    expect(() => validateAppointmentWindow('2026-12-25T09:00:00Z', '2026-12-25T09:05:00Z')).toThrow();
    expect(() => validateAppointmentWindow('2026-12-25T09:00:00Z', '2026-12-25T15:00:00Z')).toThrow();

    expect(() => assertAppointmentStatusTransition('scheduled', 'confirmed')).not.toThrow();
    expect(() => assertAppointmentStatusTransition('canceled', 'confirmed')).toThrow();
    expect(() => assertAppointmentStatusTransition('completed', 'canceled')).toThrow();
  });

  it('enforces integer-only DZD amounts (rejects floats and negatives)', () => {
    expect(integerDzdSchema.parse(120000)).toBe(120000n);
    expect(integerDzdSchema.parse('4500')).toBe(4500n);
    expect(() => integerDzdSchema.parse(120.5)).toThrow();
    expect(() => integerDzdSchema.parse(-100)).toThrow();
    expect(() => integerDzdSchema.parse('120.00')).toThrow();
  });

  it('bounds pagination and allow-lists sort columns', () => {
    const parsed = paginationQuerySchema.parse({ page: '2', pageSize: '25' });
    expect(computeOffset(parsed.page, parsed.pageSize)).toBe(25);
    expect(() => paginationQuerySchema.parse({ pageSize: '500' })).toThrow();

    const meta = buildPageMeta(51, 2, 25);
    expect(meta.totalPages).toBe(3);
    expect(meta.hasNext).toBe(true);
    expect(meta.hasPrev).toBe(true);

    const allow = { createdAt: 'created_at', fullName: 'full_name' } as const;
    expect(resolveSortColumn(allow, 'fullName', 'createdAt')).toBe('full_name');
    expect(resolveSortColumn(allow, 'drop_table', 'createdAt')).toBe('created_at');
  });

  it('redacts sensitive metadata keys in audit entries', () => {
    const clean = sanitizeMetadata({
      roleSlug: 'dentist',
      password: 'secret',
      token_hash: 'abcd',
      medical_history: 'private',
    });
    expect(clean.roleSlug).toBe('dentist');
    expect(clean.password).toBe('[REDACTED]');
    expect(clean.token_hash).toBe('[REDACTED]');
    expect(clean.medical_history).toBe('[REDACTED]');
  });
});
