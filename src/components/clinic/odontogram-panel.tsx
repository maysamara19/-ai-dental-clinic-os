'use client';

import React, { useEffect, useState } from 'react';
import { Badge, Button, Card, Input, Select } from '@/components/ui/primitives';

type ToothCondition = 'healthy' | 'caries' | 'filled' | 'crown' | 'missing' | 'root_canal' | 'planned_treatment' | 'completed_treatment' | 'extraction_planned' | 'watch';
interface Opt { id: string; fullName: string; }
interface EntryRow { id: string; toothNumberFdi: number; condition: ToothCondition; notes: string | null; recordedAt: string; }

const ADULT_UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
const ADULT_LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
const PED_UPPER = [55, 54, 53, 52, 51, 61, 62, 63, 64, 65];
const PED_LOWER = [85, 84, 83, 82, 81, 71, 72, 73, 74, 75];

const COND_LABELS: Record<ToothCondition, string> = {
  healthy: 'سليم',
  caries: 'تسوس',
  filled: 'حشو',
  crown: 'تاج',
  missing: 'مفقود',
  root_canal: 'علاج جذور',
  planned_treatment: 'علاج مخطط',
  completed_treatment: 'علاج مكتمل',
  extraction_planned: 'قلع مخطط',
  watch: 'مراقبة',
};

const COND_COLORS: Record<ToothCondition, string> = {
  healthy: 'bg-white border-slate-300',
  caries: 'bg-red-100 border-red-400',
  filled: 'bg-sky-100 border-sky-400',
  crown: 'bg-amber-100 border-amber-400',
  missing: 'bg-slate-200 border-slate-400 text-slate-500',
  root_canal: 'bg-purple-100 border-purple-400',
  planned_treatment: 'bg-orange-100 border-orange-400',
  completed_treatment: 'bg-emerald-100 border-emerald-400',
  extraction_planned: 'bg-rose-200 border-rose-500',
  watch: 'bg-yellow-100 border-yellow-400',
};

export function OdontogramPanel({ locale }: { locale: 'ar' | 'fr' | 'en' }) {
  void locale;
  const [mode, setMode] = useState<'loading' | 'live' | 'demo'>('loading');
  const [patients, setPatients] = useState<Opt[]>([]);
  const [patientId, setPatientId] = useState('');
  const [dentition, setDentition] = useState<'adult' | 'pediatric'>('adult');
  const [selected, setSelected] = useState<number>(16);
  const [condition, setCondition] = useState<ToothCondition>('caries');
  const [notes, setNotes] = useState('');
  const [states, setStates] = useState<Record<number, ToothCondition>>({ 16: 'caries', 21: 'filled' });
  const [history, setHistory] = useState<EntryRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/clinic/patients?pageSize=50', { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) { setMode('demo'); return; }
        const json = (await res.json()) as { items?: Opt[] };
        const list = json.items ?? [];
        setPatients(list);
        if (list[0]?.id) setPatientId(list[0].id);
        setMode('live');
      })
      .catch(() => setMode('demo'));
  }, []);

  useEffect(() => {
    if (mode !== 'live' || !patientId) return;
    fetch(`/api/clinic/odontogram?patientId=${patientId}`, { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) return;
        const rows = (await res.json()) as EntryRow[];
        setHistory(rows);
        const map: Record<number, ToothCondition> = {};
        for (const r of [...rows].reverse()) map[r.toothNumberFdi] = r.condition;
        setStates(map);
      })
      .catch(() => undefined);
  }, [mode, patientId]);

  async function saveTooth(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (mode === 'live') {
      if (!patientId) { setMsg('اختر مريضاً أولاً.'); return; }
      setBusy(true);
      try {
        const res = await fetch('/api/clinic/odontogram', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ patientId, toothNumberFdi: selected, condition, notes: notes.trim() || undefined }),
        });
        if (!res.ok) throw new Error('odo');
        const created = (await res.json()) as EntryRow;
        setStates((prev) => ({ ...prev, [selected]: condition }));
        setHistory((prev) => [created, ...prev]);
        setNotes('');
        setMsg(`تم حفظ السن FDI ${selected} في PostgreSQL.`);
      } catch {
        setMsg('تعذر الحفظ (يتطلب صلاحية طبيب أسنان).');
      } finally {
        setBusy(false);
      }
    } else {
      setStates((prev) => ({ ...prev, [selected]: condition }));
      setHistory((prev) => [{ id: `d-${Date.now()}`, toothNumberFdi: selected, condition, notes: notes.trim() || null, recordedAt: new Date().toISOString() }, ...prev]);
      setNotes('');
      setMsg(`تم التحديث محلياً (السن ${selected}).`);
    }
  }

  const upper = dentition === 'adult' ? ADULT_UPPER : PED_UPPER;
  const lower = dentition === 'adult' ? ADULT_LOWER : PED_LOWER;

  function renderRow(list: number[]) {
    return (
      <div className="grid grid-cols-8 gap-1.5 lg:grid-cols-[repeat(16,minmax(0,1fr))]">
        {list.map((n) => {
          const c = states[n] ?? 'healthy';
          return (
            <button
              key={n}
              type="button"
              onClick={() => setSelected(n)}
              className={`rounded border px-1 py-2 text-center text-xs font-semibold ${COND_COLORS[c]} ${selected === n ? 'ring-2 ring-sky-600' : ''}`}
            >
              {n}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">مخطط الأسنان (FDI ISO 3950)</h2>
        <div className="flex items-center gap-2">
          <Badge tone={mode === 'live' ? 'success' : mode === 'demo' ? 'warning' : 'neutral'}>
            {mode === 'live' ? 'متصل بـ PostgreSQL (حفظ فعلي)' : mode === 'demo' ? 'وضع العرض التجريبي' : 'جاري التحقق...'}
          </Badge>
          <Button size="sm" variant={dentition === 'adult' ? 'primary' : 'secondary'} onClick={() => setDentition('adult')}>دائمة (11–48)</Button>
          <Button size="sm" variant={dentition === 'pediatric' ? 'primary' : 'secondary'} onClick={() => setDentition('pediatric')}>لبنية (51–85)</Button>
        </div>
      </div>

      {mode === 'live' && (
        <Card className="p-3">
          <Select label="المريض" value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            <option value="">اختر مريضاً</option>
            {patients.map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}
          </Select>
        </Card>
      )}

      <Card className="space-y-3 p-4">
        {renderRow(upper)}
        {renderRow(lower)}
      </Card>

      <Card className="p-4">
        <h3 className="mb-2 font-semibold text-slate-900">السن المحدد: FDI {selected}</h3>
        {msg && <p className="mb-2 text-sm text-sky-800">{msg}</p>}
        <form onSubmit={saveTooth} className="grid gap-3 sm:grid-cols-3">
          <Select label="الحالة" value={condition} onChange={(e) => setCondition(e.target.value as ToothCondition)}>
            {Object.entries(COND_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
          <Input label="ملاحظة (اختيارية)" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex items-end"><Button type="submit" disabled={busy}>{busy ? 'جاري الحفظ...' : 'حفظ الحالة'}</Button></div>
        </form>
      </Card>

      {history.length > 0 && (
        <Card className="p-4 space-y-1 text-sm">
          <h3 className="mb-2 font-semibold text-slate-900">السجل (Append-Only)</h3>
          {history.slice(0, 10).map((h) => (
            <div key={h.id} className="flex justify-between border-b border-slate-100 py-1">
              <span>سن {h.toothNumberFdi}: {COND_LABELS[h.condition]} {h.notes ? `— ${h.notes}` : ''}</span>
              <span className="text-xs text-slate-500">{new Date(h.recordedAt).toLocaleDateString()}</span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
