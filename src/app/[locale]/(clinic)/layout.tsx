import React from 'react';
import { AppShell } from '@/components/shell/app-shell';
import { translateNavGroups } from '@/lib/navigation';
import { resolveLocale, getMessages, t } from '@/i18n/request';
import { CLINIC_NAV_GROUPS, filterNavByPermissions } from '@/lib/navigation';

/**
 * Clinic Application Shell Layout.
 *
 * SECURITY BOUNDARY: Replace `grantedPermissions` below with the server-verified
 * session permissions loaded by Stage 3C auth before exposing live patient data.
 * Hidden navigation is UX only — every API route & Server Action enforces RBAC + RLS.
 */
export default async function ClinicLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = resolveLocale(raw);
  const m = getMessages(locale);

  // Deny-by-default until live session verification is wired in Stage 3E.
  const grantedPermissions = new Set<string>();
  const visibleGroups = translateNavGroups(
    filterNavByPermissions(CLINIC_NAV_GROUPS, grantedPermissions),
    (key) => t(m, key),
  );

  return (
    <AppShell
      locale={locale}
      appName={m.app.name}
      contextLabel={m.app.clinicContext}
      groups={visibleGroups}
      openMenuLabel={m.common.openMenu}
      closeMenuLabel={m.common.closeMenu}
      navLabel={m.common.mainNav}
      breadcrumbLabel={m.common.breadcrumb}
      homeHref={`/${locale}/dashboard`}
      localeLabels={m.locale}
      themeLabels={m.theme}
    >
      {children}
    </AppShell>
  );
}
