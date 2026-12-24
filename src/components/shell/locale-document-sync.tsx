'use client';

import { useEffect } from 'react';
import type { AppLocale } from '@/i18n/config';

/**
 * Synchronizes the document root <html lang dir> with the active [locale] segment
 * so Arabic RTL applies to scrollbars, portals, and assistive technology at root level.
 */
export function LocaleDocumentSync({ locale, dir }: { locale: AppLocale; dir: 'rtl' | 'ltr' }) {
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = dir;
  }, [locale, dir]);

  return null;
}
