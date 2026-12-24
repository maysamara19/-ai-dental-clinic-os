import { ClinicDashboardPanel } from '@/components/clinic/clinic-dashboard-panel';
import { getMessages, resolveLocale, t } from '@/i18n/request';

export default async function DashboardPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const m = getMessages(resolveLocale(raw));
  const s = m.stage3e;
  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold text-foreground">{t(m, 'nav.items.dashboard')}</h1>
      <ClinicDashboardPanel
        labels={{
          loading: s.loading,
          authRequired: s.authRequired,
          loadError: s.loadError,
          activePatients: s.activePatients,
          newPatients: s.newPatients,
          todayAppointments: s.todayAppointments,
          upcomingAppointments: s.upcomingAppointments,
          canceledAppointments: s.canceledAppointments,
          completedAppointments: s.completedAppointments,
          teamMembers: s.teamMembers,
          recentActivity: s.recentActivity,
          noResults: s.noResults,
        }}
      />
    </section>
  );
}
