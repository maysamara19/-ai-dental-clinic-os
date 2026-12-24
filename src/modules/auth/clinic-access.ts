import { AuthorizationError, type AuthenticatedClinicPrincipal } from './guards';

/**
 * Stage 3E role-based access policy for operational clinic workflows.
 * Strictly layered on top of verified Stage 3C principals and permissions.
 */

export type ClinicAssignableRole = 'clinic_admin' | 'dentist' | 'secretary';

export const CLINIC_ASSIGNABLE_ROLES: readonly ClinicAssignableRole[] = [
  'clinic_admin',
  'dentist',
  'secretary',
] as const;

export function isClinicAdmin(principal: AuthenticatedClinicPrincipal): boolean {
  return principal.roles.includes('clinic_admin') || principal.permissions.has('users.manage');
}

export function isDentist(principal: AuthenticatedClinicPrincipal): boolean {
  return principal.roles.includes('dentist');
}

export function isSecretary(principal: AuthenticatedClinicPrincipal): boolean {
  return principal.roles.includes('secretary');
}

export function requireClinicAdminRole(principal: AuthenticatedClinicPrincipal): void {
  if (!isClinicAdmin(principal)) {
    throw new AuthorizationError(
      403,
      'FORBIDDEN_ROLE',
      'Clinic administrator privileges are required for this action.',
    );
  }
}

export function requirePatientReadAccess(principal: AuthenticatedClinicPrincipal): void {
  if (
    !principal.roles.includes('clinic_admin') &&
    !principal.roles.includes('dentist') &&
    !principal.roles.includes('secretary') &&
    !principal.permissions.has('clinical.view')
  ) {
    throw new AuthorizationError(403, 'FORBIDDEN_ROLE', 'Not authorized to view patients.');
  }
}

export function requirePatientWriteAccess(principal: AuthenticatedClinicPrincipal): void {
  if (
    !principal.roles.includes('clinic_admin') &&
    !principal.roles.includes('secretary') &&
    !principal.roles.includes('dentist')
  ) {
    throw new AuthorizationError(403, 'FORBIDDEN_ROLE', 'Not authorized to manage patients.');
  }
}

export function requirePatientArchiveAccess(principal: AuthenticatedClinicPrincipal): void {
  if (!isClinicAdmin(principal)) {
    throw new AuthorizationError(
      403,
      'FORBIDDEN_ROLE',
      'Only clinic administrators can archive or restore patients.',
    );
  }
}

export function requireAppointmentAccess(principal: AuthenticatedClinicPrincipal): void {
  if (
    !principal.roles.includes('clinic_admin') &&
    !principal.roles.includes('secretary') &&
    !principal.roles.includes('dentist')
  ) {
    throw new AuthorizationError(403, 'FORBIDDEN_ROLE', 'Not authorized to manage appointments.');
  }
}

export function assertAssignableClinicRole(roleSlug: string): ClinicAssignableRole {
  if (roleSlug === 'clinic_admin' || roleSlug === 'dentist' || roleSlug === 'secretary') {
    return roleSlug;
  }
  throw new AuthorizationError(
    403,
    'FORBIDDEN_ROLE_ASSIGNMENT',
    'Only clinic_admin, dentist, and secretary roles may be assigned within a clinic.',
  );
}
