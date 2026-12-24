import type { SystemPermission } from '@/modules/auth/rbac';
import { CLINIC_ROUTES, PLATFORM_ROUTES } from './routes';

export interface NavItem {
  id: string;
  labelKey: string;
  href: string;
  requiredPermission?: SystemPermission;
}

export interface NavGroup {
  id: string;
  labelKey: string;
  items: readonly NavItem[];
}

export const CLINIC_NAV_GROUPS: readonly NavGroup[] = [
  {
    id: 'overview',
    labelKey: 'nav.groups.overview',
    items: [{ id: 'dashboard', labelKey: 'nav.items.dashboard', href: CLINIC_ROUTES.dashboard }],
  },
  {
    id: 'patients',
    labelKey: 'nav.groups.patients',
    items: [{ id: 'patients', labelKey: 'nav.items.patients', href: CLINIC_ROUTES.patients }],
  },
  {
    id: 'schedule',
    labelKey: 'nav.groups.schedule',
    items: [
      { id: 'appointments', labelKey: 'nav.items.appointments', href: CLINIC_ROUTES.appointments },
      { id: 'calendar', labelKey: 'nav.items.calendar', href: CLINIC_ROUTES.calendar },
    ],
  },
  {
    id: 'clinical',
    labelKey: 'nav.groups.clinical',
    items: [
      { id: 'clinical-records', labelKey: 'nav.items.clinicalRecords', href: CLINIC_ROUTES.clinicalRecords, requiredPermission: 'clinical.view' },
      { id: 'treatment-plans', labelKey: 'nav.items.treatmentPlans', href: CLINIC_ROUTES.treatmentPlans, requiredPermission: 'clinical.view' },
      { id: 'odontogram', labelKey: 'nav.items.odontogram', href: CLINIC_ROUTES.odontogram, requiredPermission: 'clinical.view' },
      { id: 'prescriptions', labelKey: 'nav.items.prescriptions', href: CLINIC_ROUTES.prescriptions, requiredPermission: 'clinical.view' },
      { id: 'documents', labelKey: 'nav.items.documents', href: CLINIC_ROUTES.documents, requiredPermission: 'documents.view' },
    ],
  },
  {
    id: 'finance',
    labelKey: 'nav.groups.finance',
    items: [
      { id: 'finance', labelKey: 'nav.items.finance', href: CLINIC_ROUTES.finance, requiredPermission: 'billing.view' },
      { id: 'invoices', labelKey: 'nav.items.invoices', href: CLINIC_ROUTES.invoices, requiredPermission: 'billing.view' },
      { id: 'payments', labelKey: 'nav.items.payments', href: CLINIC_ROUTES.payments, requiredPermission: 'billing.view' },
      { id: 'expenses', labelKey: 'nav.items.expenses', href: CLINIC_ROUTES.expenses, requiredPermission: 'billing.view' },
      { id: 'cash-register', labelKey: 'nav.items.cashRegister', href: CLINIC_ROUTES.cashRegister, requiredPermission: 'billing.record_payment' },
    ],
  },
  {
    id: 'inventory',
    labelKey: 'nav.groups.inventory',
    items: [{ id: 'inventory', labelKey: 'nav.items.inventory', href: CLINIC_ROUTES.inventory }],
  },
  {
    id: 'communications',
    labelKey: 'nav.groups.communications',
    items: [
      { id: 'inbox', labelKey: 'nav.items.inbox', href: CLINIC_ROUTES.inbox },
      { id: 'knowledge-base', labelKey: 'nav.items.knowledgeBase', href: CLINIC_ROUTES.knowledgeBase, requiredPermission: 'knowledge_base.edit' },
      { id: 'automations', labelKey: 'nav.items.automations', href: CLINIC_ROUTES.automations, requiredPermission: 'roles.manage' },
      { id: 'notifications', labelKey: 'nav.items.notifications', href: CLINIC_ROUTES.notifications },
    ],
  },
  {
    id: 'reports',
    labelKey: 'nav.groups.reports',
    items: [{ id: 'reports', labelKey: 'nav.items.reports', href: CLINIC_ROUTES.reports, requiredPermission: 'audit.view' }],
  },
  {
    id: 'settings',
    labelKey: 'nav.groups.settings',
    items: [
      { id: 'settings', labelKey: 'nav.items.settings', href: CLINIC_ROUTES.settings, requiredPermission: 'roles.manage' },
      { id: 'team', labelKey: 'nav.items.team', href: CLINIC_ROUTES.team, requiredPermission: 'users.manage' },
      { id: 'billing', labelKey: 'nav.items.billing', href: CLINIC_ROUTES.billing, requiredPermission: 'billing.view' },
    ],
  },
];

export const PLATFORM_NAV_GROUPS: readonly NavGroup[] = [
  {
    id: 'platform-overview',
    labelKey: 'platform.groups.overview',
    items: [{ id: 'platform', labelKey: 'platform.items.overview', href: PLATFORM_ROUTES.overview }],
  },
  {
    id: 'platform-clinics',
    labelKey: 'platform.groups.clinics',
    items: [
      { id: 'platform-clinics', labelKey: 'platform.items.clinics', href: PLATFORM_ROUTES.clinics },
      { id: 'platform-users', labelKey: 'platform.items.users', href: PLATFORM_ROUTES.users },
    ],
  },
  {
    id: 'platform-subscriptions',
    labelKey: 'platform.groups.subscriptions',
    items: [
      { id: 'platform-plans', labelKey: 'platform.items.plans', href: PLATFORM_ROUTES.plans },
      { id: 'platform-billing', labelKey: 'platform.items.billing', href: PLATFORM_ROUTES.billing },
      { id: 'platform-usage', labelKey: 'platform.items.usage', href: PLATFORM_ROUTES.usage },
    ],
  },
  {
    id: 'platform-audit',
    labelKey: 'platform.groups.audit',
    items: [
      { id: 'platform-audit-logs', labelKey: 'platform.items.auditLogs', href: PLATFORM_ROUTES.auditLogs },
      { id: 'platform-support', labelKey: 'platform.items.support', href: PLATFORM_ROUTES.support },
    ],
  },
];

/**
 * Filters clinic navigation groups using server-verified permissions.
 * Hidden navigation is UX only — never a substitute for server-side authorization.
 */
export function filterNavByPermissions(
  groups: readonly NavGroup[],
  grantedPermissions: ReadonlySet<string>,
): NavGroup[] {
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) => !item.requiredPermission || grantedPermissions.has(item.requiredPermission),
      ),
    }))
    .filter((group) => group.items.length > 0);
}

/**
 * Strictly denies platform navigation to any principal whose kind is not 'platform_admin'.
 */
export function filterPlatformNav(
  principalKind: 'clinic_user' | 'platform_admin' | 'anonymous',
): readonly NavGroup[] {
  if (principalKind !== 'platform_admin') return [];
  return PLATFORM_NAV_GROUPS;
}

export function translateNavGroups(
  groups: readonly NavGroup[],
  translate: (key: string) => string,
) {
  return groups.map((g) => ({
    id: g.id,
    label: translate(g.labelKey),
    items: g.items.map((item) => ({
      id: item.id,
      label: translate(item.labelKey),
      href: item.href,
    })),
  }));
}
