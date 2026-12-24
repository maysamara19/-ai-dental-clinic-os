'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { AppLocale } from '@/i18n/config';
import type { NavGroup } from '@/lib/navigation';
import { Badge, Breadcrumbs, Button, Drawer } from '@/components/ui';
import { LanguageSwitcher } from './language-switcher';
import { ThemeSwitcher } from './theme-provider';

export interface AppShellProps {
  locale: AppLocale;
  appName: string;
  contextLabel: string;
  groups: readonly { id: string; label: string; items: readonly { id: string; label: string; href: string }[] }[];
  openMenuLabel: string;
  closeMenuLabel: string;
  navLabel?: string;
  breadcrumbLabel?: string;
  homeHref?: string;
  localeLabels: { label: string; ar: string; fr: string; en: string };
  themeLabels: { label: string; light: string; dark: string; system: string };
  children: React.ReactNode;
}

function SidebarContent({
  locale,
  appName,
  groups,
  navLabel,
  homeHref,
  onNavigate,
}: {
  locale: AppLocale;
  appName: string;
  groups: AppShellProps['groups'];
  navLabel: string;
  homeHref: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname() || '';
  return (
    <div className="flex h-full flex-col">
      <div className="mb-4 px-2">
        <Link href={homeHref} className="text-sm font-bold text-primary" onClick={onNavigate}>
          {appName}
        </Link>
      </div>
      <nav aria-label={navLabel} className="flex-1 space-y-5 overflow-y-auto px-1">
        {groups.map((group) => (
          <div key={group.id}>
            <p className="mb-1.5 px-2 text-xs font-semibold uppercase tracking-wide text-muted">
              {group.label}
            </p>
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const fullHref = `/${locale}${item.href}`;
                const active = pathname === fullHref || pathname.startsWith(`${fullHref}/`);
                return (
                  <li key={item.id}>
                    <Link
                      href={fullHref}
                      onClick={onNavigate}
                      className={`flex min-h-[38px] items-center rounded-md px-2.5 text-sm transition ${
                        active
                          ? 'bg-primary/15 font-semibold text-primary'
                          : 'text-foreground hover:bg-surface-muted'
                      }`}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}

export function AppShell({
  locale,
  appName,
  contextLabel,
  groups,
  openMenuLabel,
  closeMenuLabel,
  navLabel = 'Main navigation',
  breadcrumbLabel = 'Breadcrumb',
  homeHref,
  localeLabels,
  themeLabels,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop & tablet sidebar using logical border-e for RTL/LTR */}
      <aside className="hidden w-64 shrink-0 border-e border-border bg-surface p-4 md:block">
        <SidebarContent locale={locale} appName={appName} groups={groups} navLabel={navLabel} homeHref={homeHref ?? `/${locale}/dashboard`} />
      </aside>

      {/* Mobile navigation drawer */}
      <Drawer open={mobileOpen} title={appName} closeLabel={closeMenuLabel} onClose={() => setMobileOpen(false)}>
        <SidebarContent
          locale={locale}
          appName={appName}
          groups={groups}
          navLabel={navLabel}
          homeHref={homeHref ?? `/${locale}/dashboard`}
          onNavigate={() => setMobileOpen(false)}
        />
      </Drawer>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-sticky flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface px-4 py-2.5">
          <div className="flex items-center gap-2">
            <div className="md:hidden">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setMobileOpen((v) => !v)}
                aria-label={mobileOpen ? closeMenuLabel : openMenuLabel}
              >
                ☰
              </Button>
            </div>
            <Badge tone="primary">{contextLabel}</Badge>
          </div>
          <div className="flex items-center gap-2">
            <LanguageSwitcher currentLocale={locale} labels={localeLabels} />
            <ThemeSwitcher labels={themeLabels} />
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 md:p-6">
          <div className="mb-4">
            <Breadcrumbs ariaLabel={breadcrumbLabel} items={[{ label: appName, href: homeHref ?? `/${locale}/dashboard` }, { label: contextLabel }]} />
          </div>
          {children}
        </main>
      </div>
    </div>
  );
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
