'use client';

import React, { useEffect, useState } from 'react';
import { Badge, Button, Card, Input, Select } from '@/components/ui/primitives';

interface PatientOpt { id: string; fullName: string; }
interface Summary { invoicedDzd: string; collectedDzd: string; outstandingDzd: string; expensesDzd: string; netProfitDzd: string; }
interface LocalTx { id: string; patient: string; label: string; amountDzd: number; method: 'cash' | 'baridimob_manual'; status: string; }

const DEMO_SUMMARY: Summary = { invoicedDzd: '18500', collectedDzd: '12500', outstandingDzd: '6000', expensesDzd: '3000', netProfitDzd: '9500' };

export function FinancePanel({ locale }: { locale: 'ar' | 'fr' | 'en' }) {
  void locale;
  const [mode, setMode] = useState<'loading' | 'live' | 'demo'>('loading');
  const [summary, setSummary] = useState<Summary>(DEMO_SUMMARY);
  const [patients, setPatients] = useState<PatientOpt[]>([]);
  const [patientId, setPatientId] = useState('');
  const [label, setLabel] = useState('تنظيف أسنان / Détartrage');
  const [amount, setAmount] = useState('4000');
  const [method, setMethod] = useState<'cash' | 'baridimob_manual'>('cash');
  const [lastInvoiceId, setLastInvoiceId] = useState('');
  const [refCode, setRefCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [txs, setTxs] = useState<LocalTx[]>([
    { id: 'tx-1', patient: 'مريض تجريبي', label: 'فحص أولي', amountDzd: 1500, method: 'cash', status: 'recorded' },
  ]);

  async function refreshLive() {
    const [sRes, pRes] = await Promise.all([
      fetch('/api/clinic/finance', { credentials: 'include' }),
      fetch('/api/clinic/patients?pageSize=50', { credentials: 'include' }),
    ]);
    if (!sRes.ok) { setMode('demo'); return; }
    setSummary((await sRes.json()) as Summary);
    if (pRes.ok) {
      const pJson = (await pRes.json()) as { items?: PatientOpt[] };
      const list = pJson.items ?? [];
      setPatients(list);
      if (list[0]?.id) setPatientId((prev) => prev || (list[0]?.id ?? ''));
    }
    setMode('live');
  }

  useEffect(() => {
    refreshLive().catch(() => setMode('demo'));
  }, []);

  async function submitInvoiceAndPay(e: React.FormEvent) {
    e.preventDefault();
    const amt = Math.trunc(Number(amount));
    if (!Number.isFinite(amt) || amt <= 0) { setMsg('أدخل مبلغاً صحيحاً بالدينار (بدون فواصل).'); return; }
    setMsg(null);
    if (mode === 'live') {
      if (!patientId) { setMsg('اختر مريضاً أولاً.'); return; }
      setBusy(true);
      try {
        const invRes = await fetch('/api/clinic/finance', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ patientId, lines: [{ label: label.trim() || 'علاج أسنان', quantity: 1, unitPriceDzd: amt }] }),
        });
        if (!invRes.ok) throw new Error('inv');
        const inv = (await invRes.json()) as { id: string; invoiceNumber: string };
        setLastInvoiceId(inv.id);
        const payRes = await fetch('/api/clinic/finance/payments', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ invoiceId: inv.id, amountDzd: amt, method, referenceCode: refCode.trim() || undefined }),
        });
        if (!payRes.ok) throw new Error('pay');
        await refreshLive();
        setMsg(`تم حفظ الفاتورة ${inv.invoiceNumber} والدفع (${method === 'cash' ? 'نقداً' : 'BaridiMob — بانتظار التحقق'}).`);
        setRefCode('');
      } catch {
        setMsg('تعذر الحفظ في قاعدة البيانات.');
      } finally {
        setBusy(false);
      }
    } else {
      setTxs((prev) => [{ id: `tx-${Date.now()}`, patient: 'مريض تجريبي', label, amountDzd: amt, method, status: method === 'cash' ? 'recorded' : 'pending_verification' }, ...prev]);
      setSummary((s) => ({
        ...s,
        invoicedDzd: String(Number(s.invoicedDzd) + amt),
        collectedDzd: method === 'cash' ? String(Number(s.collectedDzd) + amt) : s.collectedDzd,
      }));
      setMsg('تم التسجيل في الوضع التجريبي.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">المالية والصندوق (DZD)</h2>
        <div className="flex items-center gap-2">
          <Badge tone={mode === 'live' ? 'success' : mode === 'demo' ? 'warning' : 'neutral'}>
            {mode === 'live' ? 'متصل بـ PostgreSQL (حفظ فعلي)' : mode === 'demo' ? 'وضع العرض التجريبي' : 'جاري التحقق...'}
          </Badge>
          <Button size="sm" variant="secondary" onClick={() => window.print()}>طباعة / PDF</Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <Card className="p-3"><p className="text-xs text-slate-500">المفوتر</p><p className="text-lg font-bold">{summary.invoicedDzd} دج</p></Card>
        <Card className="p-3"><p className="text-xs text-slate-500">المحصّل</p><p className="text-lg font-bold text-emerald-700">{summary.collectedDzd} دج</p></Card>
        <Card className="p-3"><p className="text-xs text-slate-500">المتبقي</p><p className="text-lg font-bold text-amber-700">{summary.outstandingDzd} دج</p></Card>
        <Card className="p-3"><p className="text-xs text-slate-500">الصافي</p><p className="text-lg font-bold text-sky-700">{summary.netProfitDzd} دج</p></Card>
      </div>

      <Card className="p-4">
        <h3 className="mb-3 font-semibold text-slate-900">تسجيل فاتورة + دفع (نقداً افتراضياً)</h3>
        {msg && <p className="mb-2 text-sm text-sky-800">{msg}</p>}
        <form onSubmit={submitInvoiceAndPay} className="grid gap-3 sm:grid-cols-2">
          {mode === 'live' && (
            <Select label="المريض" value={patientId} onChange={(e) => setPatientId(e.target.value)}>
              <option value="">اختر مريضاً</option>
              {patients.map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}
            </Select>
          )}
          <Input label="الخدمة / البيان" value={label} onChange={(e) => setLabel(e.target.value)} />
          <Input label="المبلغ (دينار صحيح)" type="number" min="1" step="1" value={amount} onChange={(e) => setAmount(e.target.value)} />
          <Select label="طريقة الدفع" value={method} onChange={(e) => setMethod(e.target.value as 'cash' | 'baridimob_manual')}>
            <option value="cash">نقداً / Espèces (افتراضي)</option>
            <option value="baridimob_manual">BaridiMob (تحقق يدوي فقط)</option>
          </Select>
          {method === 'baridimob_manual' && (
            <Input label="مرجع التحويل (اختياري)" value={refCode} onChange={(e) => setRefCode(e.target.value)} />
          )}
          <div className="flex items-end"><Button type="submit" disabled={busy}>{busy ? 'جاري الحفظ...' : 'حفظ الفاتورة والدفع'}</Button></div>
        </form>
        {lastInvoiceId && <p className="mt-2 text-xs text-slate-500">آخر فاتورة محفوظة: {lastInvoiceId}</p>}
      </Card>

      {mode !== 'live' && (
        <Card className="p-4">
          <h3 className="mb-2 font-semibold text-slate-900">سجل تجريبي</h3>
          <div className="space-y-2">
            {txs.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded border border-slate-200 p-2 text-sm">
                <span>{t.label} — {t.amountDzd} دج</span>
                <Badge tone={t.status === 'recorded' ? 'success' : 'warning'}>{t.method === 'cash' ? 'نقداً' : 'BaridiMob يدوي'}</Badge>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
