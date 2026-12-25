'use client';

import React, { useEffect, useState } from 'react';
import { Badge, Button, Card, Input, Select } from '@/components/ui/primitives';

interface Opt { id: string; fullName: string; }
interface RxItem { medication: string; dosage: string; frequency: string; duration: string; }
interface RxRow { id: string; patientId: string; itemsJson: RxItem[]; approvedByDoctorAt: string | null; }

export function PrescriptionsPanel({ locale }: { locale: 'ar' | 'fr' | 'en' }) {
  void locale;
  const [mode, setMode] = useState<'loading' | 'live' | 'demo'>('loading');
  const [patients, setPatients] = useState<Opt[]>([]);
  const [patientId, setPatientId] = useState('');
  const [rows, setRows] = useState<RxRow[]>([
    { id: 'rx-1', patientId: 'demo', itemsJson: [{ medication: 'Paracétamol', dosage: '500mg', frequency: '3x/يوم', duration: '3 أيام' }], approvedByDoctorAt: null },
  ]);
  const [medication, setMedication] = useState('');
  const [dosage, setDosage] = useState('500mg');
  const [frequency, setFrequency] = useState('3x/يوم');
  const [duration, setDuration] = useState('5 أيام');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function loadAll() {
    const [rRes, pRes] = await Promise.all([
      fetch('/api/clinic/prescriptions', { credentials: 'include' }),
      fetch('/api/clinic/patients?pageSize=50', { credentials: 'include' }),
    ]);
    if (!rRes.ok) { setMode('demo'); return; }
    setRows((await rRes.json()) as RxRow[]);
    if (pRes.ok) {
      const pJson = (await pRes.json()) as { items?: Opt[] };
      const list = pJson.items ?? [];
      setPatients(list);
      if (list[0]?.id) setPatientId((prev) => prev || (list[0]?.id ?? ''));
    }
    setMode('live');
  }

  useEffect(() => {
    loadAll().catch(() => setMode('demo'));
  }, []);

  async function createDraft(e: React.FormEvent) {
    e.preventDefault();
    if (!medication.trim()) return;
    setMsg(null);
    const items = [{ medication: medication.trim(), dosage: dosage.trim(), frequency: frequency.trim(), duration: duration.trim() }];
    if (mode === 'live') {
      if (!patientId) { setMsg('اختر مريضاً أولاً.'); return; }
      setBusy(true);
      try {
        const res = await fetch('/api/clinic/prescriptions', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ patientId, items }),
        });
        if (!res.ok) throw new Error('rx');
        await loadAll();
        setMsg('تم إنشاء مسودة الوصفة — بانتظار اعتماد الطبيب.');
      } catch {
        setMsg('تعذر الحفظ (يتطلب صلاحية طبيب أسنان).');
      } finally {
        setBusy(false);
      }
    } else {
      setRows((prev) => [{ id: `rx-${Date.now()}`, patientId: 'demo', itemsJson: items, approvedByDoctorAt: null }, ...prev]);
    }
    setMedication('');
  }

  async function approveRx(id: string) {
    if (mode === 'live') {
      const res = await fetch(`/api/clinic/prescriptions/${id}/approve`, { method: 'POST', credentials: 'include' });
      if (res.ok) await loadAll();
    } else {
      setRows((prev) => prev.map((r) => (r.id === id ? { ...r, approvedByDoctorAt: new Date().toISOString() } : r)));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">الوصفات الطبية (اعتماد الطبيب إلزامي)</h2>
        <div className="flex items-center gap-2">
          <Badge tone={mode === 'live' ? 'success' : mode === 'demo' ? 'warning' : 'neutral'}>
            {mode === 'live' ? 'متصل بـ PostgreSQL (حفظ فعلي)' : mode === 'demo' ? 'وضع العرض التجريبي' : 'جاري التحقق...'}
          </Badge>
          <Button size="sm" variant="secondary" onClick={() => window.print()}>طباعة / PDF</Button>
        </div>
      </div>

      <Card className="border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
        حارس السلامة: لا يقوم الذكاء الاصطناعي بوصف الأدوية تلقائياً. كل وصفة تتطلب موافقة الطبيب المرخّص.
      </Card>

      <Card className="p-4">
        {msg && <p className="mb-2 text-sm text-sky-800">{msg}</p>}
        <form onSubmit={createDraft} className="grid gap-3 sm:grid-cols-3">
          {mode === 'live' && (
            <Select label="المريض" value={patientId} onChange={(e) => setPatientId(e.target.value)}>
              <option value="">اختر مريضاً</option>
              {patients.map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}
            </Select>
          )}
          <Input label="الدواء" value={medication} onChange={(e) => setMedication(e.target.value)} placeholder="مثال: Amoxicilline" />
          <Input label="الجرعة" value={dosage} onChange={(e) => setDosage(e.target.value)} />
          <Input label="التكرار" value={frequency} onChange={(e) => setFrequency(e.target.value)} />
          <Input label="المدة" value={duration} onChange={(e) => setDuration(e.target.value)} />
          <div className="flex items-end"><Button type="submit" disabled={busy}>{busy ? 'جاري الحفظ...' : 'حفظ كمسودة'}</Button></div>
        </form>
      </Card>

      <Card className="p-4 space-y-2">
        {rows.length === 0 ? <p className="text-sm text-slate-500">لا توجد وصفات حالياً.</p> : rows.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-sm">
            <div>
              {(r.itemsJson ?? []).map((it, i) => (
                <p key={i} className="font-medium text-slate-900">{it.medication} — {it.dosage} ({it.frequency}، {it.duration})</p>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <Badge tone={r.approvedByDoctorAt ? 'success' : 'warning'}>{r.approvedByDoctorAt ? 'معتمدة من الطبيب' : 'مسودة'}</Badge>
              {!r.approvedByDoctorAt && <Button size="sm" onClick={() => approveRx(r.id)}>اعتماد الطبيب</Button>}
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}
