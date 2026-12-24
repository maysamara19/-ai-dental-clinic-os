import { resolveLocale, getMessages } from '@/i18n/request';
import { ErrorState } from '@/components/ui/feedback';

export default async function UnauthorizedPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = resolveLocale(raw);
  const m = getMessages(locale);

  return <ErrorState title={m.states.unauthorizedTitle} description={m.states.unauthorizedDescription} />;
}
