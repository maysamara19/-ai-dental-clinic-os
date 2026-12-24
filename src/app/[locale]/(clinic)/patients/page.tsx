import { PatientsPanel } from '@/components/clinic/patients-panel';
import { getMessages, resolveLocale, t } from '@/i18n/request';

export default async function PatientsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const m = getMessages(resolveLocale(raw));
  const s = m.stage3e;
  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold text-foreground">{t(m, 'nav.items.patients')}</h1>
      <PatientsPanel
        labels={{
          loading: s.loading,
          authRequired: s.authRequired,
          loadError: s.loadError,
          searchPlaceholder: s.searchPlaceholder,
          noResults: s.noResults,
          previous: s.previous,
          next: s.next,
          page: s.page,
          fullName: s.fullName,
          phone: s.phone,
          email: s.email,
          consentStatus: s.consentStatus,
          status: s.status,
          active: s.active,
          archived: s.archived,
          addPatient: s.addPatient,
          archive: s.archive,
          restore: s.restore,
        }}
      />
    </section>
  );
}
