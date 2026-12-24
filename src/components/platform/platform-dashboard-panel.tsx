'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api-client';
import { Card } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/feedback';

export interface PlatformDashboardLabels {
  loading: string;
  authRequired: string;
  loadError: string;
  totalClinics: string;
  activeClinics: string;
  trialClinics: string;
  suspendedClinics: string;
  expiringTrials: string;
  paidRevenueDzd: string;
  recentActivity: string;
  noResults: string;
}

interface PlatformDashboardData {
  metrics: {
    totalClinics: number;
    activeClinics: number;
    suspendedClinics: number;
    trialSubscriptions: number;
    activeSubscriptions: number;
    expiringTrials: number;
    paidRevenueDzd: string;
  };
  recentActivity: Array<{
    id: string;
    action: string;
    resourceType: string;
    occurredAt: string;
  }>;
}

export function PlatformDashboardPanel({ labels }: { labels: PlatformDashboardLabels }) {
  const [state, setState] = useState<
    | { kind: 'loading' }
    | { kind: 'error'; message: string }
    | { kind: 'ready'; payload: PlatformDashboardData }
  >({ kind: 'loading' });

  useEffect(() => {
    let active = true;
    apiFetch<{ data: PlatformDashboardData }>('/api/platform/dashboard').then((res) => {
      if (!active) return;
      if (!res.ok) {
        setState({
          kind: 'error',
          message: res.status === 401 || res.status === 403 ? labels.authRequired : res.error.message || labels.loadError,
        });
        return;
      }
      setState({ kind: 'ready', payload: res.data.data });
    });
    return () => {
      active = false;
    };
  }, [labels.authRequired, labels.loadError]);

  if (state.kind === 'loading') return <LoadingState label={labels.loading} />;
  if (state.kind === 'error') return <ErrorState title={labels.loadError} description={state.message} />;

  const m = state.payload.metrics;
  const kpis = [
    { label: labels.totalClinics, value: m.totalClinics },
    { label: labels.activeClinics, value: m.activeClinics },
    { label: labels.trialClinics, value: m.trialSubscriptions },
    { label: labels.suspendedClinics, value: m.suspendedClinics },
    { label: labels.expiringTrials, value: m.expiringTrials },
    { label: labels.paidRevenueDzd, value: `${m.paidRevenueDzd} DZD` },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map((item) => (
          <Card key={item.label} className="p-4">
            <p className="text-xs font-medium text-muted">{item.label}</p>
            <p className="mt-2 text-2xl font-bold text-foreground">{item.value}</p>
          </Card>
        ))}
      </div>

      <Card className="p-5">
        <h2 className="mb-3 text-base font-semibold text-foreground">{labels.recentActivity}</h2>
        {state.payload.recentActivity.length === 0 ? (
          <EmptyState title={labels.noResults} description={labels.recentActivity} />
        ) : (
          <ul className="divide-y divide-border">
            {state.payload.recentActivity.map((ev) => (
              <li key={ev.id} className="flex items-center justify-between py-2.5 text-sm">
                <span className="font-medium text-foreground">{ev.action}</span>
                <span className="text-xs text-muted">{new Date(ev.occurredAt).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
