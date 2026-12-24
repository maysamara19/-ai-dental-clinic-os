'use client';

import React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { LOCALES, type AppLocale } from '@/i18n/config';

export function LanguageSwitcher({
  currentLocale,
  labels,
}: {
  currentLocale: AppLocale;
  labels: { label: string; ar: string; fr: string; en: string };
}) {
  const pathname = usePathname() || `/${currentLocale}/dashboard`;
  const router = useRouter();

  const onChange = (nextLocale: AppLocale) => {
    const segments = pathname.split('/');
    if (segments[1] && (LOCALES as readonly string[]).includes(segments[1])) {
      segments[1] = nextLocale;
    } else {
      segments.splice(1, 0, nextLocale);
    }
    try {
      document.cookie = `dental_os_locale=${nextLocale}; path=/; max-age=31536000; samesite=lax`;
    } catch {
      // ignore cookie write errors
    }
    const search = typeof window !== 'undefined' ? window.location.search : '';
    router.push((segments.join('/') || `/${nextLocale}/dashboard`) + search);
  };

  return (
    <label className="inline-flex items-center gap-1.5 text-xs text-muted">
      <span className="sr-only">{labels.label}</span>
      <select
        aria-label={labels.label}
        value={currentLocale}
        onChange={(e) => onChange(e.target.value as AppLocale)}
        className="min-h-[36px] rounded-md border border-border bg-surface px-2 py-1 text-xs text-foreground"
      >
        <option value="ar">{labels.ar}</option>
        <option value="fr">{labels.fr}</option>
        <option value="en">{labels.en}</option>
      </select>
    </label>
  );
}
