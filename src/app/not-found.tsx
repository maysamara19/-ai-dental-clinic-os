import Link from 'next/link';
import { DEFAULT_LOCALE } from '@/i18n/config';
import { getMessages } from '@/i18n/request';

export default function NotFoundPage() {
  const m = getMessages(DEFAULT_LOCALE);
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6 text-center">
      <div className="max-w-md space-y-3 rounded-lg border border-border bg-surface p-8 shadow-card">
        <h1 className="text-xl font-bold text-foreground">{m.states.notFoundTitle}</h1>
        <p className="text-sm text-muted">{m.states.notFoundDescription}</p>
        <Link href={`/${DEFAULT_LOCALE}/login`} className="inline-block rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
          {m.auth.loginTitle}
        </Link>
      </div>
    </main>
  );
}
