'use client';

import React, { useEffect, useState } from 'react';
import { Badge, Button, Card, Input, Select } from '@/components/ui/primitives';

interface Opt { id: string; fullName: string; }
interface Appt { id: string; patientName: string; doctorName: string; startTime: string; endTime: string; status: string; }

export function AppointmentsPanel({ locale }: { locale: 'ar' | 'fr' | 'en' }) {
  void locale;
  const [mode, setMode] = useState<'loading' | 'live' | 'demo'>('loading');
  const [items, setItems] = useState<Appt[]>([
    { id: 'd-1', patientName: 'مريض تجريبي', doctorName: 'د. العيادة', startTime: '2026-12-26T09:00:00+01:00', endTime: '2026-12-26T09:30:00+01:00', status: 'scheduled' },
  ]);
  const [patients, setPatients] = useState<Opt[]>([]);
  const [doctors, setDoctors] = useState<Opt[]>([]);
  const [patientId, setPatientId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState('2026-12-26');
  const [startHHMM, setStartHHMM] = useState('10:00');
  const [durationMin, setDurationMin] = useState('30');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function loadAll() {
    const [aRes, pRes, mRes] = await Promise.all([
      fetch('/api/clinic/appointments?pageSize=50', { credentials: 'include' }),
      fetch('/api/clinic/patients?pageSize=50', { credentials: 'include' }),
      fetch('/api/clinic/members?pageSize=50', { credentials: 'include' }),
    ]);
    if (!aRes.ok) { setMode('demo'); return; }
    const aJson = (await aRes.json()) as { items?: Appt[] };
    setItems(aJson.items ?? []);
    if (pRes.ok) {
      const pJson = (await pRes.json()) as { items?: Opt[] };
      const list = pJson.items ?? [];
      setPatients(list);
      if (list[0]?.id) setPatientId((prev) => prev || (list[0]?.id ?? ''));
    }
    if (mRes.ok) {
      const mJson = (await mRes.json()) as { items?: Opt[] };
      const list = mJson.items ?? [];
      setDoctors(list);
      if (list[0]?.id) setDoctorId((prev) => prev || (list[0]?.id ?? ''));
    }
    setMode('live');
  }

  useEffect(() => {
    loadAll().catch(() => setMode('demo'));
  }, []);

  async function createAppt(e: React.FormEvent) {
    e.preventDefault();
    const start = new Date(`${date}T${startHHMM}:00+01:00`);
    const end = new Date(start.getTime() + Number(durationMin) * 60_000);
    setMsg(null);
    if (mode === 'live') {
      if (!patientId || !doctorId) { setMsg('اختر المريض والطبيب.'); return; }
      setBusy(true);
      try {
        const res = await fetch('/api/clinic/appointments', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ patientId, doctorId, startTime: start.toISOString(), endTime: end.toISOString(), status: 'scheduled' }),
        });
        if (res.status === 409) { setMsg('⚠️ تعارض موعد (23P01): هذا التوقيت محجوز مسبقاً لنفس الطبيب.'); return; }
        if (!res.ok) throw new Error('fail');
        await loadAll();
        setMsg('تم حفظ الموعد في PostgreSQL.');
      } catch {
        setMsg('تعذر حفظ الموعد.');
      } finally {
        setBusy(false);
      }
    } else {
      setItems((prev) => [{ id: `d-${Date.now()}`, patientName: 'مريض تجريبي', doctorName: 'د. العيادة', startTime: start.toISOString(), endTime: end.toISOString(), status: 'scheduled' }, ...prev]);
      setMsg('تمت الإضافة في الوضع التجريبي.');
    }
  }

  async function updateStatus(id: string, status: string) {
    if (mode === 'live') {
      const res = await fetch(`/api/clinic/appointments/${id}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.ok) await loadAll();
    } else {
      setItems((prev) => prev.map((a) => (a.id === id ? { ...a, status } : a)));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">المواعيد (حماية 23P01 ضد التعارض)</h2>
        <Badge tone={mode === 'live' ? 'success' : mode === 'demo' ? 'warning' : 'neutral'}>
          {mode === 'live' ? 'متصل بـ PostgreSQL (حفظ فعلي)' : mode === 'demo' ? 'وضع العرض التجريبي' : 'جاري التحقق...'}
        </Badge>
      </div>

      <Card className="p-4">
        {msg && <p className="mb-2 text-sm text-sky-800">{msg}</p>}
        <form onSubmit={createAppt} className="grid gap-3 sm:grid-cols-3">
          {mode === 'live' && (
            <>
              <Select label="المريض" value={patientId} onChange={(e) => setPatientId(e.target.value)}>
                <option value="">اختر مريضاً</option>
                {patients.map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}
              </Select>
              <Select label="الطبيب" value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
                <option value="">اختر طبيباً</option>
                {doctors.map((d) => <option key={d.id} value={d.id}>{d.fullName}</option>)}
              </Select>
            </>
          )}
          <Input label="التاريخ" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <Input label="الوقت" type="time" value={startHHMM} onChange={(e) => setStartHHMM(e.target.value)} />
          <Select label="المدة" value={durationMin} onChange={(e) => setDurationMin(e.target.value)}>
            <option value="15">15 دقيقة</option>
            <option value="30">30 دقيقة</option>
            <option value="45">45 دقيقة</option>
            <option value="60">60 دقيقة</option>
          </Select>
          <div className="flex items-end"><Button type="submit" disabled={busy}>{busy ? 'جاري الحفظ...' : 'حجز موعد'}</Button></div>
        </form>
      </Card>

      <Card className="p-4">
        <div className="space-y-2">
          {items.length === 0 ? <p className="text-sm text-slate-500">لا توجد مواعيد حالياً.</p> : items.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-sm">
              <div>
                <p className="font-medium text-slate-900">{a.patientName} — {a.doctorName}</p>
                <p className="text-xs text-slate-500">{new Date(a.startTime).toLocaleString()}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={a.status === 'confirmed' || a.status === 'completed' ? 'success' : a.status === 'canceled' ? 'danger' : 'warning'}>{a.status}</Badge>
                {a.status === 'scheduled' && <Button size="sm" onClick={() => updateStatus(a.id, 'confirmed')}>تأكيد</Button>}
                {a.status !== 'canceled' && a.status !== 'completed' && <Button size="sm" variant="secondary" onClick={() => updateStatus(a.id, 'canceled')}>إلغاء</Button>}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
