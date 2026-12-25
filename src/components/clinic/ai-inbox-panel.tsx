'use client';

import React, { useState } from 'react';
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
}

const DEFAULT_KB: KbEntry[] = [
  {
    id: 'kb-hours',
    topic: 'أوقات العمل / Horaires',
    keywords: ['وقت', 'ساع', 'مفتوح', 'horaire', 'ouvert', 'hours', 'open', 'وقتاش'],
    answer: 'العيادة مفتوحة من السبت إلى الخميس، من 09:00 إلى 17:00. (Cabinet ouvert du samedi au jeudi, 09h00–17h00.)',
  },
  {
    id: 'kb-price',
    topic: 'الأسعار / Tarifs',
    keywords: ['سعر', 'شحال', 'ثمن', 'prix', 'tarif', 'cost', 'combien', 'dzd'],
    answer: 'تنظيف الأسنان يبدأ من 4,000 دج، والفحص الأولي 1,500 دج. السعر النهائي يحدّده الطبيب بعد المعاينة.',
  },
  {
    id: 'kb-location',
    topic: 'العنوان / Adresse',
    keywords: ['وين', 'عنوان', 'موقع', 'adresse', 'ou', 'location', 'bouira'],
    answer: 'سور الغزلان، ولاية البويرة. (Sour El Ghozlane, Bouira.)',
  },
];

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

  function addKb(e: React.FormEvent) {
    e.preventDefault();
    if (!newTopic.trim() || !newAnswer.trim()) return;
    setKb((prev) => [
      ...prev,
      {
        id: `kb-${Date.now()}`,
        topic: newTopic.trim(),
        keywords: newTopic.toLowerCase().split(/\s+/).filter(Boolean),
        answer: newAnswer.trim(),
      },
    ]);
    setNewTopic('');
    setNewAnswer('');
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-foreground">
          {locale === 'fr' ? 'Boîte IA & Simulateur Omnicanal' : 'صندوق الرسائل الذكي ومحاكي AI Automation'}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {locale === 'fr'
            ? 'Mode simulation sécurisé — aucune note médicale n’est envoyée à un LLM externe. Toute réservation exige l’accord de la secrétaire.'
            : 'وضع محاكاة آمن (دارجة / عربية / فرنسية) — لا تُرسل أي ملاحظات طبية لـ LLM خارجي، وكل حجز يتطلب موافقة السكرتيرة.'}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="flex flex-col justify-between gap-3 p-4 lg:col-span-2">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <span className="font-semibold text-foreground">WhatsApp / Instagram / Messenger (Simulator)</span>
            <Badge>AI Guard ON</Badge>
          </div>
          <div className="max-h-[360px] space-y-2 overflow-y-auto py-1">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                  m.role === 'patient'
                    ? 'ms-auto bg-primary text-primary-foreground'
                    : 'me-auto border border-border bg-surface-muted text-foreground'
                }`}
              >
                <p>{m.text}</p>
                {m.needsApproval && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-border/60 pt-2">
                    {m.approvalStatus === 'pending' ? (
                      <>
                        <Button size="sm" onClick={() => setApproval(m.id, 'approved')}>
                          موافقة السكرتيرة
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setApproval(m.id, 'rejected')}>
                          رفض
                        </Button>
                      </>
                    ) : (
                      <Badge>{m.approvalStatus === 'approved' ? 'تم التأكيد' : 'مرفوض'}</Badge>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
          <form onSubmit={handleSend} className="flex gap-2">
            <Input
              className="flex-1"
              placeholder="جرّب: وقتاش راكم مفتوحين؟ / نحب موعد غدوة / عندي ألم"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <Button type="submit">إرسال</Button>
          </form>
        </Card>

        <div className="space-y-4">
          <Card className="space-y-3 p-4">
            <h2 className="text-sm font-semibold text-foreground">الأتمتة (Automations)</h2>
            <div className="space-y-2">
              {automations.map((auto) => (
                <label key={auto.id} className="flex items-center justify-between gap-2 text-xs text-foreground">
                  <span>{auto.label}</span>
                  <input
                    type="checkbox"
                    checked={auto.enabled}
                    onChange={() =>
                      setAutomations((prev) =>
                        prev.map((a) => (a.id === auto.id ? { ...a, enabled: !a.enabled } : a)),
                      )
                    }
                  />
                </label>
              ))}
            </div>
          </Card>

          <Card className="space-y-3 p-4">
            <h2 className="text-sm font-semibold text-foreground">قاعدة المعرفة (Knowledge Base)</h2>
            <ul className="space-y-2 text-xs">
              {kb.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-2 rounded border border-border p-2">
                  <div>
                    <p className="font-semibold text-foreground">{item.topic}</p>
                    <p className="text-muted">{item.answer}</p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => setKb((prev) => prev.filter((k) => k.id !== item.id))}
                  >
                    حذف
                  </Button>
                </li>
              ))}
            </ul>
            <form onSubmit={addKb} className="space-y-2">
              <Input placeholder="الموضوع / الكلمات" value={newTopic} onChange={(e) => setNewTopic(e.target.value)} />
              <Input placeholder="الجواب المعتمد" value={newAnswer} onChange={(e) => setNewAnswer(e.target.value)} />
              <Button type="submit" size="sm" variant="outline" className="w-full">
                إضافة لقاعدة المعرفة
              </Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}
