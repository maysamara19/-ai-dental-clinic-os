'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api-client';
import { Badge, Button, Card, Input } from '@/components/ui/primitives';
import { ErrorState, LoadingState } from '@/components/ui/feedback';

export interface SettingsLabels {
  loading: string;
  authRequired: string;
  loadError: string;
  saveChanges: string;
  saved: string;
  currencyFixed: string;
  clinicName: string;
  wilaya: string;
  commune: string;
  address: string;
  phone: string;
  email: string;
  timezone: string;
}

interface ProfileData {
  name: string;
  wilaya: string | null;
  commune: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  timezone: string;
  currency: 'DZD';
}

export function ClinicSettingsPanel({ labels }: { labels: SettingsLabels }) {
  const [form, setForm] = useState<ProfileData | null>(null);
  const [status, setStatus] = useState<{ kind: 'loading' | 'idle' | 'saving' | 'saved' | 'error'; message?: string }>({
    kind: 'loading',
  });

  useEffect(() => {
    let active = true;
    apiFetch<{ data: ProfileData }>('/api/clinic/profile').then((res) => {
      if (!active) return;
      if (!res.ok) {
        setStatus({
          kind: 'error',
          message: res.status === 401 ? labels.authRequired : labels.loadError,
        });
        return;
      }
      setForm(res.data.data);
      setStatus({ kind: 'idle' });
    });
    return () => {
      active = false;
    };
  }, [labels.authRequired, labels.loadError]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setStatus({ kind: 'saving' });
    const res = await apiFetch<{ data: ProfileData }>('/api/clinic/profile', {
      method: 'PATCH',
      body: JSON.stringify({
        name: form.name,
        wilaya: form.wilaya || null,
        commune: form.commune || null,
        address: form.address || null,
        phone: form.phone || null,
        email: form.email || null,
        timezone: form.timezone,
      }),
    });
    if (!res.ok) {
      setStatus({ kind: 'error', message: res.error.message });
      return;
    }
    setForm(res.data.data);
    setStatus({ kind: 'saved', message: labels.saved });
  }

  if (status.kind === 'loading') return <LoadingState label={labels.loading} />;
  if (!form) return <ErrorState title={labels.loadError} description={status.message ?? labels.loadError} />;

  return (
    <Card className="p-6">
      <form onSubmit={onSubmit} className="space-y-4">
        {status.kind === 'saved' && (
          <div role="status">
            <Badge tone="success">{labels.saved}</Badge>
          </div>
        )}
        {status.kind === 'error' && status.message && (
          <ErrorState title={labels.loadError} description={status.message} />
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Input
            label={labels.clinicName}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <Input
            label={labels.phone}
            value={form.phone ?? ''}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
          />
          <Input
            label={labels.wilaya}
            value={form.wilaya ?? ''}
            onChange={(e) => setForm({ ...form, wilaya: e.target.value })}
          />
          <Input
            label={labels.commune}
            value={form.commune ?? ''}
            onChange={(e) => setForm({ ...form, commune: e.target.value })}
          />
          <div className="md:col-span-2">
            <Input
              label={labels.address}
              value={form.address ?? ''}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
            />
          </div>
          <Input
            label={labels.email}
            type="email"
            value={form.email ?? ''}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
          <Input
            label={labels.timezone}
            value={form.timezone}
            onChange={(e) => setForm({ ...form, timezone: e.target.value })}
          />
        </div>

        <p className="text-xs text-muted">{labels.currencyFixed}</p>
        <Button type="submit" disabled={status.kind === 'saving'}>
          {labels.saveChanges}
        </Button>
      </form>
    </Card>
  );
}
