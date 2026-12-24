import React from 'react';
import { AppShell } from '@/components/shell/app-shell';
import { translateNavGroups } from '@/lib/navigation';
import { resolveLocale, getMessages, t } from '@/i18n/request';
import { filterPlatformNav } from '@/lib/navigation';
import { ErrorState } from '@/components/ui/feedback';

/**
 * Platform Super Admin Control Plane Shell.
 * Strictly isolated from clinic users (including Clinic Admins).
 * Fails closed until a verified platform_admin session is resolved on the server.
 */
export default async function PlatformLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = resolveLocale(raw);
  const m = getMessages(locale);

  // Fail closed by default — never expose platform routes without verified platform_admin session.
  const principalKind: 'clinic_user' | 'platform_admin' | 'anonymous' = 'anonymous';
  const navGroups = filterPlatformNav(principalKind);

  if (navGroups.length === 0) {
    return (
      <main className="mx-auto max-w-xl p-6">
        <ErrorState title={m.states.unauthorizedTitle} description={m.states.unauthorizedDescription} />
      </main>
    );
  }

  return (
    <AppShell
      locale={locale}
      appName={m.app.name}
      contextLabel={m.platform.groups.overview}
      groups={translateNavGroups(navGroups, (key) => t(m, key))}
      openMenuLabel={m.common.openMenu}
      closeMenuLabel={m.common.closeMenu}
      navLabel={m.common.mainNav}
      breadcrumbLabel={m.common.breadcrumb}
      homeHref={`/${locale}/platform`}
      localeLabels={m.locale}
      themeLabels={m.theme}
    >
      {children}
    </AppShell>
  );
}
