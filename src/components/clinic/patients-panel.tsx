'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api-client';
import { Badge, Button, Card, Input } from '@/components/ui/primitives';
import { EmptyState, ErrorState, LoadingState, Pagination } from '@/components/ui/feedback';

export interface PatientsLabels {
  loading: string;
  authRequired: string;
  loadError: string;
  searchPlaceholder: string;
  noResults: string;
  previous: string;
  next: string;
  page: string;
  fullName: string;
  phone: string;
  email: string;
  consentStatus: string;
  status: string;
  active: string;
  archived: string;
  addPatient: string;
  archive: string;
  restore: string;
}

interface PatientRow {
  id: string;
  fullName: string;
  phoneE164: string | null;
  email: string | null;
  consentStatus: string;
  archived: boolean;
}

interface PatientsResponse {
  data: {
    items: PatientRow[];
    meta: { page: number; totalPages: number; total: number; hasNext: boolean; hasPrev: boolean };
  };
}

export function PatientsPanel({ labels }: { labels: PatientsLabels }) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<PatientRow[]>([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0, hasNext: false, hasPrev: false });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ page: String(page), pageSize: '20', status: 'all' });
    if (search.trim()) params.set('search', search.trim());
    const res = await apiFetch<PatientsResponse>(`/api/clinic/patients?${params.toString()}`);
    if (!res.ok) {
      setError(res.status === 401 ? labels.authRequired : labels.loadError);
      setLoading(false);
      return;
    }
    setItems(res.data.data.items);
    setMeta(res.data.data.meta);
    setLoading(false);
  }, [labels.authRequired, labels.loadError, page, search]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    const res = await apiFetch('/api/clinic/patients', {
      method: 'POST',
      body: JSON.stringify({
        fullName: newName.trim(),
        phoneE164: newPhone.trim() || null,
        consentStatus: 'pending',
      }),
    });
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    setNewName('');
    setNewPhone('');
    void load();
  }

  async function toggleArchive(patient: PatientRow) {
    const res = await apiFetch(`/api/clinic/patients/${patient.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ archived: !patient.archived }),
    });
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    void load();
  }

  return (
    <div className="space-y-4">
      {error && <ErrorState title={labels.loadError} description={error} />}

      <Card className="p-4">
        <form onSubmit={handleCreate} className="flex flex-col gap-3 sm:flex-row">
          <Input
            placeholder={labels.fullName}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
          />
          <Input
            placeholder={labels.phone}
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
          />
          <Button type="submit">{labels.addPatient}</Button>
        </form>
      </Card>

      <Input
        placeholder={labels.searchPlaceholder}
        value={search}
        onChange={(e) => {
          setPage(1);
          setSearch(e.target.value);
        }}
      />

      <Card className="overflow-x-auto p-0">
        {loading ? (
          <div className="p-4">
            <LoadingState label={labels.loading} />
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState title={labels.noResults} description={labels.searchPlaceholder} />
          </div>
        ) : (
          <table className="w-full text-start text-sm">
            <thead className="border-b border-border text-xs text-muted">
              <tr>
                <th className="px-4 py-3 text-start">{labels.fullName}</th>
                <th className="px-4 py-3 text-start">{labels.phone}</th>
                <th className="px-4 py-3 text-start">{labels.consentStatus}</th>
                <th className="px-4 py-3 text-start">{labels.status}</th>
                <th className="px-4 py-3 text-end" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-medium text-foreground">{p.fullName}</td>
                  <td className="px-4 py-3 text-muted">{p.phoneE164 ?? '—'}</td>
                  <td className="px-4 py-3">
                    <Badge tone={p.consentStatus === 'granted' ? 'success' : 'neutral'}>
                      {p.consentStatus}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={p.archived ? 'warning' : 'success'}>
                      {p.archived ? labels.archived : labels.active}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-end">
                    <Button variant="outline" size="sm" onClick={() => void toggleArchive(p)}>
                      {p.archived ? labels.restore : labels.archive}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>

      <Pagination
        page={meta.page}
        totalPages={meta.totalPages}
        prevLabel={labels.previous}
        nextLabel={labels.next}
        onChange={setPage}
      />
    </div>
  );
}
