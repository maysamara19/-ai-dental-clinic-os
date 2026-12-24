import { resolveLocale, getMessages } from '@/i18n/request';
import { Button, Input } from '@/components/ui/primitives';

export default async function ResetPasswordPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = resolveLocale(raw);
  const m = getMessages(locale);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-foreground">{m.auth.resetTitle}</h1>
      <form noValidate data-auth-wiring="pending-csrf-json" className="space-y-3">
        <Input name="token" label={m.auth.resetToken} required />
        <Input name="newPassword" type="password" label={m.auth.newPassword} autoComplete="new-password" required />
        <Button type="submit" disabled aria-disabled="true" className="w-full">{m.auth.submitReset}</Button>
      </form>
    </div>
  );
}
