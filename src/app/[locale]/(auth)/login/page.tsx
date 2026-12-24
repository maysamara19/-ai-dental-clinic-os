import Link from 'next/link';
import { LoginForm } from '@/components/auth/login-form';
import { getMessages, resolveLocale } from '@/i18n/request';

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
      <LoginForm
        locale={locale}
        labels={{
          clinicSlug: m.auth.clinicSlug,
          email: m.auth.email,
          password: m.auth.password,
          submitLogin: m.auth.submitLogin,
          invalidError: m.stage3e.loadError,
        }}
      />
      <div className="text-xs">
        <Link href={`/${locale}/forgot-password`} className="text-primary hover:underline">
          {m.auth.forgotLink}
        </Link>
      </div>
    </div>
  );
}
