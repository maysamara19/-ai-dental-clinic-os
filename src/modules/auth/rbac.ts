/**
 * Role-Based Access Control (RBAC) helpers.
 * Permissions are always enforced server-side from verified session + DB lookups.
 */
export const SYSTEM_PERMISSIONS = [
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
] as const;

export type SystemPermission = (typeof SYSTEM_PERMISSIONS)[number];

export function hasPermission(
  grantedPermissions: ReadonlySet<string>,
  required: SystemPermission,
): boolean {
  return grantedPermissions.has(required);
}

export function assertPermission(
  grantedPermissions: ReadonlySet<string>,
  required: SystemPermission,
): void {
  if (!hasPermission(grantedPermissions, required)) {
    throw new Error(`Forbidden: missing required permission "${required}".`);
  }
}
