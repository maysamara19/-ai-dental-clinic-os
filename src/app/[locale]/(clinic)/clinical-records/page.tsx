import { ModuleFoundationPage } from '@/components/shell/module-placeholder';
import { resolveLocale, getMessages, t } from '@/i18n/request';

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const m = getMessages(resolveLocale(raw));
  return <ModuleFoundationPage title={t(m, 'nav.items.clinicalRecords')} emptyTitle={m.states.emptyTitle} emptyDescription={m.states.emptyDescription} />;
}
