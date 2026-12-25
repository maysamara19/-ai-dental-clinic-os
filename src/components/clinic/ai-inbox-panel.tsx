'use client';

import React, { useEffect, useState } from 'react';
import { Badge, Button, Card, Input } from '@/components/ui/primitives';

interface ChatMessage {
  id: string;
  role: 'patient' | 'ai';
  text: string;
  channel: 'whatsapp' | 'instagram' | 'messenger';
  needsApproval?: boolean;
  approvalStatus?: 'pending' | 'approved' | 'rejected';
}

interface KbEntry {
  id: string;
  topic: string;
  keywords: string[];
  answer: string;
  isApproved?: boolean;
  persisted?: boolean;
}

interface ApiKbRow {
  id: string;
  title: string;
  content: string;
  isApproved: boolean;
}

const DEFAULT_KB: KbEntry[] = [
  {
    id: 'kb-hours',
    topic: 'أوقات العمل / Horaires',
    keywords: ['وقت', 'ساع', 'مفتوح', 'horaire', 'ouvert', 'hours', 'open', 'وقتاش'],
    answer: 'العيادة مفتوحة من السبت إلى الخميس، من 09:00 إلى 17:00. (Cabinet ouvert du samedi au jeudi, 09h00–17h00.)',
    isApproved: true,
  },
  {
    id: 'kb-price',
    topic: 'الأسعار / Tarifs',
    keywords: ['سعر', 'شحال', 'ثمن', 'prix', 'tarif', 'cost', 'combien', 'dzd'],
    answer: 'تنظيف الأسنان يبدأ من 4,000 دج، والفحص الأولي 1,500 دج. السعر النهائي يحدّده الطبيب بعد المعاينة.',
    isApproved: true,
  },
  {
    id: 'kb-location',
    topic: 'العنوان / Adresse',
    keywords: ['وين', 'عنوان', 'موقع', 'adresse', 'ou', 'location', 'bouira'],
    answer: 'سور الغزلان، ولاية البويرة. (Sour El Ghozlane, Bouira.)',
    isApproved: true,
  },
];

function extractKeywords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[\s,،./؟?!;:()]+/)
    .filter((w) => w.length >= 3)
    .slice(0, 12);
}

function generateSimulatedReply(input: string, kb: KbEntry[]): { text: string; needsApproval: boolean } {
  const q = input.toLowerCase();
  if (/(موعد|حجز|نحجز|rdv|rendez|book|appointment|أجل|نغير)/.test(q)) {
    return {
      text: 'فهمت طلبك للحجز! سجّلت طلب موعد مبدئي وأرسلته للسكرتيرة للموافقة النهائية قبل التأكيد. (Demande envoyée à la secrétaire pour validation.)',
      needsApproval: true,
    };
  }
  if (/(ألم|وجع|دواء|وصفة|مضاد|antibio|douleur|pain|prescri|dosage)/.test(q)) {
    return {
      text: 'حارس السلامة: لا يمكن للذكاء الاصطناعي تشخيص الحالة أو وصف دواء. تم تحويل سؤالك مباشرة إلى فريق العيادة البشري.',
      needsApproval: false,
    };
  }
  for (const entry of kb) {
    if (entry.keywords.some((k) => q.includes(k))) {
      return { text: entry.answer, needsApproval: false };
    }
  }
  return {
    text: 'شكراً لتواصلك! هذا رد محاكي من قاعدة المعرفة المعتمدة فقط. سيتواصل معك فريق الاستقبال قريباً.',
    needsApproval: false,
  };
}

export function AiInboxPanel({ locale }: { locale: 'ar' | 'fr' | 'en' }) {
  const [kb, setKb] = useState<KbEntry[]>(DEFAULT_KB);
  const [dbMode, setDbMode] = useState<'loading' | 'live' | 'demo'>('loading');
  const [kbBusy, setKbBusy] = useState(false);
  const [kbError, setKbError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'm-1',
      role: 'patient',
      channel: 'whatsapp',
      text: locale === 'fr' ? 'Bonjour, quel est le tarif du détartrage ?' : 'سلام، شحال سعر تنظيف الأسنان؟',
    },
    {
      id: 'm-2',
      role: 'ai',
      channel: 'whatsapp',
      text: DEFAULT_KB[1]?.answer ?? '',
    },
  ]);
  const [draft, setDraft] = useState('');
  const [newTopic, setNewTopic] = useState('');
  const [newAnswer, setNewAnswer] = useState('');
  const [automations, setAutomations] = useState([
    { id: 'auto-1', label: 'تذكير الموعد قبل 24 ساعة (Simulated)', enabled: true },
    { id: 'auto-2', label: 'متابعة الغياب (No-show follow-up)', enabled: true },
    { id: 'auto-3', label: 'رسالة رضا بعد الزيارة', enabled: false },
  ]);

  useEffect(() => {
    let active = true;
    fetch('/api/clinic/knowledge-base?includeDrafts=1', { credentials: 'include' })
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          setDbMode('demo');
          return;
        }
        const rows = (await res.json()) as ApiKbRow[];
        if (Array.isArray(rows)) {
          setDbMode('live');
          if (rows.length > 0) {
            setKb(
              rows.map((r) => ({
                id: r.id,
                topic: r.title,
                answer: r.content,
                keywords: extractKeywords(`${r.title} ${r.content}`),
                isApproved: r.isApproved,
                persisted: true,
              })),
            );
          }
        } else {
          setDbMode('demo');
        }
      })
      .catch(() => {
        if (active) setDbMode('demo');
      });
    return () => {
      active = false;
    };
  }, []);

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    const reply = generateSimulatedReply(text, kb);
    setMessages((prev) => [
      ...prev,
      { id: `p-${Date.now()}`, role: 'patient', channel: 'whatsapp', text },
      {
        id: `a-${Date.now() + 1}`,
        role: 'ai',
        channel: 'whatsapp',
        text: reply.text,
        needsApproval: reply.needsApproval,
        approvalStatus: reply.needsApproval ? 'pending' : undefined,
      },
    ]);
    setDraft('');
  }

  function setApproval(id: string, status: 'approved' | 'rejected') {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, approvalStatus: status } : m)));
  }

  async function addKb(e: React.FormEvent) {
    e.preventDefault();
    const title = newTopic.trim();
    const content = newAnswer.trim();
    if (title.length < 2 || content.length < 5) {
      setKbError('يرجى إدخال عنوان (حرفان+) وإجابة (5 أحرف+).');
      return;
    }
    setKbError(null);
    if (dbMode === 'live') {
      setKbBusy(true);
      try {
        const res = await fetch('/api/clinic/knowledge-base', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ category: 'faq', locale, title, content }),
        });
        if (!res.ok) throw new Error('Failed to save');
        const saved = (await res.json()) as ApiKbRow;
        setKb((prev) => [
          {
            id: saved.id,
            topic: saved.title,
            answer: saved.content,
            keywords: extractKeywords(`${saved.title} ${saved.content}`),
            isApproved: saved.isApproved,
            persisted: true,
          },
          ...prev.filter((item) => item.persisted),
        ]);
      } catch {
        setKbError('تعذر حفظ السؤال في قاعدة البيانات.');
      } finally {
        setKbBusy(false);
      }
    } else {
      setKb((prev) => [
        {
          id: `kb-${Date.now()}`,
          topic: title,
          answer: content,
          keywords: extractKeywords(`${title} ${content}`),
          isApproved: true,
          persisted: false,
        },
        ...prev,
      ]);
    }
    setNewTopic('');
    setNewAnswer('');
  }

  async function approveKb(entry: KbEntry) {
    if (!entry.persisted || dbMode !== 'live') return;
    setKbBusy(true);
    setKbError(null);
    try {
      const res = await fetch(`/api/clinic/knowledge-base/${entry.id}`, {
        method: 'PATCH',
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to approve');
      setKb((prev) => prev.map((k) => (k.id === entry.id ? { ...k, isApproved: true } : k)));
    } catch {
      setKbError('تعذر اعتماد السؤال.');
    } finally {
      setKbBusy(false);
    }
  }

  async function deleteKb(entry: KbEntry) {
    if (entry.persisted && dbMode === 'live') {
      setKbBusy(true);
      setKbError(null);
      try {
        const res = await fetch(`/api/clinic/knowledge-base/${entry.id}`, {
          method: 'DELETE',
          credentials: 'include',
        });
        if (!res.ok) throw new Error('Failed to delete');
      } catch {
        setKbError('تعذر حذف السؤال من قاعدة البيانات.');
        setKbBusy(false);
        return;
      } finally {
        setKbBusy(false);
      }
    }
    setKb((prev) => prev.filter((item) => item.id !== entry.id));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-slate-900">صندوق الرسائل وقاعدة المعرفة (AI)</h2>
        {dbMode === 'live' ? (
          <Badge tone="success">متصل بـ PostgreSQL (حفظ فعلي)</Badge>
        ) : dbMode === 'demo' ? (
          <Badge tone="warning">وضع العرض التجريبي (غير مسجّل الدخول)</Badge>
        ) : (
          <Badge tone="neutral">جاري التحقق من الاتصال...</Badge>
        )}
      </div>

      <Card className="p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold text-slate-900">محاكي الدارجة / العربية / الفرنسية</h3>
          <Badge tone="neutral">موافقة بشرية إلزامية للحجز</Badge>
        </div>
        <div className="mb-3 max-h-80 space-y-2 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3">
          {messages.map((m) => (
            <div key={m.id} className={m.role === 'patient' ? 'text-end' : 'text-start'}>
              <div
                className={
                  m.role === 'patient'
                    ? 'inline-block max-w-[85%] rounded-lg bg-sky-700 px-3 py-2 text-sm text-white'
                    : 'inline-block max-w-[85%] rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800'
                }
              >
                <p>{m.text}</p>
                {m.needsApproval && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {m.approvalStatus === 'pending' ? (
                      <>
                        <Button size="sm" onClick={() => setApproval(m.id, 'approved')}>
                          موافقة وتثبيت
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => setApproval(m.id, 'rejected')}>
                          رفض
                        </Button>
                      </>
                    ) : (
                      <Badge tone={m.approvalStatus === 'approved' ? 'success' : 'danger'}>
                        {m.approvalStatus === 'approved' ? 'تمت الموافقة' : 'مرفوض'}
                      </Badge>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
        <form onSubmit={handleSend} className="flex gap-2">
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="اكتب رسالة مريض للتجربة (مثال: نحجز موعد / شحال السعر؟ / عندي ألم)..."
          />
          <Button type="submit">إرسال</Button>
        </form>
      </Card>

      <Card className="p-4">
        <h3 className="mb-3 font-semibold text-slate-900">قاعدة المعرفة القابلة للتعديل والحذف</h3>
        {kbError && <p className="mb-2 text-sm text-red-700">{kbError}</p>}
        <form onSubmit={addKb} className="mb-4 grid gap-2 sm:grid-cols-3">
          <Input
            value={newTopic}
            onChange={(e) => setNewTopic(e.target.value)}
            placeholder="الموضوع (مثال: تقويم الأسنان)"
          />
          <Input
            value={newAnswer}
            onChange={(e) => setNewAnswer(e.target.value)}
            placeholder="الإجابة المعتمدة للعيادة..."
          />
          <Button type="submit" disabled={kbBusy}>
            {kbBusy ? 'جاري الحفظ...' : 'إضافة سؤال'}
          </Button>
        </form>
        <div className="space-y-2">
          {kb.length === 0 ? (
            <p className="text-sm text-slate-500">لا توجد أسئلة حالياً. أضف أول سؤال أعلاه.</p>
          ) : (
            kb.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-slate-200 p-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-slate-900">{item.topic}</span>
                    {item.persisted && (
                      <Badge tone={item.isApproved ? 'success' : 'warning'}>
                        {item.isApproved ? 'معتمد' : 'مسودة'}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-slate-600">{item.answer}</p>
                </div>
                <div className="flex items-center gap-2">
                  {item.persisted && !item.isApproved && (
                    <Button size="sm" onClick={() => approveKb(item)} disabled={kbBusy}>
                      اعتماد
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => deleteKb(item)}
                    disabled={kbBusy}
                  >
                    حذف
                  </Button>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      <Card className="p-4">
        <h3 className="mb-3 font-semibold text-slate-900">الأتمتة (Simulated Toggles)</h3>
        <div className="space-y-2">
          {automations.map((a) => (
            <label key={a.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
              <span className="text-sm text-slate-800">{a.label}</span>
              <input
                type="checkbox"
                checked={a.enabled}
                onChange={() =>
                  setAutomations((prev) =>
                    prev.map((x) => (x.id === a.id ? { ...x, enabled: !x.enabled } : x)),
                  )
                }
              />
            </label>
          ))}
        </div>
      </Card>
    </div>
  );
}
