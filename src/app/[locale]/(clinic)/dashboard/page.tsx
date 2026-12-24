import { resolveLocale, getMessages } from '@/i18n/request';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/primitives';
import { EmptyState } from '@/components/ui/feedback';

export default async function DashboardPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = resolveLocale(raw);
  const m = getMessages(locale);

  const kpis = [
    { key: 'appointments', label: m.dashboard.kpiAppointments, value: '—' },
    { key: 'patients', label: m.dashboard.kpiPatients, value: '—' },
    { key: 'revenue', label: m.dashboard.kpiRevenue, value: '—' },
    { key: 'pending', label: m.dashboard.kpiPending, value: '—' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">{m.dashboard.title}</h1>
        <p className="text-sm text-muted">{m.dashboard.subtitle}</p>
      </div>

      <section aria-label={m.dashboard.title} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <Card key={kpi.key}>
            <p className="text-xs font-medium text-muted">{kpi.label}</p>
            <p className="mt-2 text-2xl font-bold text-foreground">{kpi.value}</p>
          </Card>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{m.dashboard.todaySchedule}</CardTitle></CardHeader>
          <CardContent><EmptyState title={m.states.emptyTitle} description={m.states.emptyDescription} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{m.dashboard.recentActivity}</CardTitle></CardHeader>
          <CardContent><EmptyState title={m.states.emptyTitle} description={m.states.emptyDescription} /></CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>{m.dashboard.revenueSummary}</CardTitle></CardHeader>
          <CardContent><EmptyState title={m.states.emptyTitle} description={m.states.emptyDescription} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{m.dashboard.notifications}</CardTitle></CardHeader>
          <CardContent><EmptyState title={m.states.emptyTitle} description={m.states.emptyDescription} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>{m.dashboard.quickActions}</CardTitle></CardHeader>
          <CardContent><EmptyState title={m.states.emptyTitle} description={m.states.emptyDescription} /></CardContent>
        </Card>
      </div>
    </div>
  );
}
