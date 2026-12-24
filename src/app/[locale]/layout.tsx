import React from 'react';
import { notFound } from 'next/navigation';
import { getDirection } from '@/i18n/config';
import { isAppLocale } from '@/i18n/request';
import { LocaleDocumentSync } from '@/components/shell/locale-document-sync';

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isAppLocale(locale)) notFound();

  const dir = getDirection(locale);
  return (
    <div lang={locale} dir={dir} className="min-h-screen bg-background text-foreground">
      <LocaleDocumentSync locale={locale} dir={dir} />
      {children}
    </div>
  );
}
