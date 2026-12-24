import { PlatformDashboardPanel } from '@/components/platform/platform-dashboard-panel';
import { getMessages, resolveLocale, t } from '@/i18n/request';

export default async function PlatformOverviewPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const m = getMessages(resolveLocale(raw));
  const s = m.stage3e;
  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold text-foreground">{t(m, 'platform.items.overview')}</h1>
      <PlatformDashboardPanel
        labels={{
          loading: s.loading,
          authRequired: s.authRequired,
          loadError: s.loadError,
          totalClinics: s.totalClinics,
          activeClinics: s.activeClinics,
          trialClinics: s.trialClinics,
          suspendedClinics: s.suspendedClinics,
          expiringTrials: s.expiringTrials,
          paidRevenueDzd: s.paidRevenueDzd,
          recentActivity: s.recentActivity,
          noResults: s.noResults,
        }}
      />
    </section>
  );
}
