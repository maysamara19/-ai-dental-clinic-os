import { ClinicSettingsPanel } from '@/components/clinic/clinic-settings-panel';
import { getMessages, resolveLocale, t } from '@/i18n/request';

export default async function SettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const m = getMessages(resolveLocale(raw));
  const s = m.stage3e;
  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold text-foreground">{t(m, 'nav.items.settings')}</h1>
      <ClinicSettingsPanel
        labels={{
          loading: s.loading,
          authRequired: s.authRequired,
          loadError: s.loadError,
          saveChanges: s.saveChanges,
          saved: s.saved,
          currencyFixed: s.currencyFixed,
          clinicName: s.clinicName,
          wilaya: s.wilaya,
          commune: s.commune,
          address: s.address,
          phone: s.phone,
          email: s.email,
          timezone: s.timezone,
        }}
      />
    </section>
  );
}
