import { resolveLocale, getMessages } from '@/i18n/request';
import { Button, Input } from '@/components/ui/primitives';

export default async function TwoFactorPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = resolveLocale(raw);
  const m = getMessages(locale);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-foreground">{m.auth.twoFactorTitle}</h1>
        <p className="mt-1 text-sm text-muted">{m.auth.twoFactorSubtitle}</p>
      </div>
      <form noValidate data-auth-wiring="pending-csrf-json" className="space-y-3">
        <Input name="code" label={m.auth.totpCode} inputMode="numeric" required />
        <Button type="submit" disabled aria-disabled="true" className="w-full">{m.auth.submitTwoFactor}</Button>
      </form>
    </div>
  );
}
