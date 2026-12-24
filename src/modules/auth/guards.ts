import { hasPermission, type SystemPermission } from './rbac';

export type ClinicRoleSlug = 'clinic_admin' | 'dentist' | 'secretary';

export const DEFAULT_ROLE_PERMISSIONS: Record<ClinicRoleSlug, readonly SystemPermission[]> = {
  clinic_admin: [
    'users.manage',
    'roles.manage',
    'audit.view',
    'clinical.view',
    'clinical.write',
    'documents.view',
    'documents.export',
    'billing.view',
    'billing.record_payment',
    'billing.verify_baridimob',
    'billing.issue_credit_note',
    'knowledge_base.edit',
    'patients.export',
  ],
  dentist: [
    'clinical.view',
    'clinical.write',
    'documents.view',
    'documents.export',
    'billing.view',
  ],
  secretary: [
    'billing.view',
    'billing.record_payment',
    'knowledge_base.edit',
  ],
};

export interface AuthenticatedClinicPrincipal {
  kind: 'clinic_user';
  userId: string;
  clinicId: string;
  sessionId: string;
  roles: readonly string[];
  permissions: ReadonlySet<string>;
  mfaVerified: boolean;
}

export interface AuthenticatedPlatformAdminPrincipal {
  kind: 'platform_admin';
  adminId: string;
  sessionId: string;
  role: 'super_admin' | 'support_admin';
  mfaVerified: boolean;
}

export class AuthorizationError extends Error {
  readonly statusCode: 401 | 403;
  readonly code: string;

  constructor(statusCode: 401 | 403, code: string, message: string) {
    super(message);
    this.name = 'AuthorizationError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function requireAuthenticatedUser(
  principal: AuthenticatedClinicPrincipal | null | undefined,
): AuthenticatedClinicPrincipal {
  if (!principal || principal.kind !== 'clinic_user' || !principal.userId || !principal.clinicId) {
    throw new AuthorizationError(401, 'UNAUTHENTICATED', 'Authentication required.');
  }
  return principal;
}

/**
 * Verifies that the authenticated clinic user belongs to the target clinic.
 * NEVER trusts a client-supplied clinic_id that disagrees with the server-verified session.
 */
export function requireClinicMembership(
  principal: AuthenticatedClinicPrincipal | null | undefined,
  requestedClinicId?: string | null,
): AuthenticatedClinicPrincipal {
  const authed = requireAuthenticatedUser(principal);
  if (requestedClinicId && requestedClinicId !== authed.clinicId) {
    throw new AuthorizationError(
      403,
      'TENANT_MISMATCH',
      'Forbidden: requested clinic does not match authenticated membership.',
    );
  }
  return authed;
}

/**
 * Deny-by-default server-side permission guard.
 */
export function requirePermission(
  principal: AuthenticatedClinicPrincipal | null | undefined,
  permission: SystemPermission,
): AuthenticatedClinicPrincipal {
  const authed = requireAuthenticatedUser(principal);
  if (!hasPermission(authed.permissions, permission)) {
    throw new AuthorizationError(
      403,
      'FORBIDDEN_PERMISSION',
      'Forbidden: insufficient permissions for this action.',
    );
  }
  return authed;
}

/**
 * Separate control-plane guard. Clinic Admins are ALWAYS rejected.
 * Mandatory TOTP verification is enforced for platform administrators.
 */
export function requirePlatformAdmin(
  principal: AuthenticatedClinicPrincipal | AuthenticatedPlatformAdminPrincipal | null | undefined,
  options?: { requireSuperAdmin?: boolean },
): AuthenticatedPlatformAdminPrincipal {
  if (!principal || principal.kind !== 'platform_admin') {
    throw new AuthorizationError(403, 'FORBIDDEN_PLATFORM', 'Platform administrator access required.');
  }
  if (!principal.mfaVerified) {
    throw new AuthorizationError(403, 'MFA_REQUIRED', 'Two-factor authentication is required.');
  }
  if (options?.requireSuperAdmin && principal.role !== 'super_admin') {
    throw new AuthorizationError(403, 'FORBIDDEN_SUPER_ADMIN', 'Super Admin privilege required.');
  }
  return principal;
}
