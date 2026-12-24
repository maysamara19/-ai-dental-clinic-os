import Link from 'next/link';
import { resolveLocale, getMessages } from '@/i18n/request';
import { Button, Input } from '@/components/ui/primitives';

export default async function LoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = resolveLocale(raw);
  const m = getMessages(locale);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-foreground">{m.auth.loginTitle}</h1>
        <p className="mt-1 text-sm text-muted">{m.auth.loginSubtitle}</p>
      </div>
      <form noValidate data-auth-wiring="pending-csrf-json" className="space-y-3">
        <Input name="clinicSlug" label={m.auth.clinicSlug} autoComplete="organization" required />
        <Input name="email" type="email" label={m.auth.email} autoComplete="email" required />
        <Input name="password" type="password" label={m.auth.password} autoComplete="current-password" required />
        <Button type="submit" disabled aria-disabled="true" className="w-full">{m.auth.submitLogin}</Button>
      </form>
      <p className="text-xs text-muted">{m.auth.pendingNotice}</p>
      <div className="text-xs">
        <Link href={`/${locale}/forgot-password`} className="text-primary hover:underline">
          {m.auth.forgotLink}
        </Link>
      </div>
    </div>
  );
}
