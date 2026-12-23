import { describe, expect, it } from 'vitest';
import { sanitizeForExternalAi } from '@/modules/ai-safety/sanitizer';

describe('AI privacy sanitizer and medical escalation gate', () => {
  it('redacts phone numbers and email addresses before external LLM calls', () => {
    const res = sanitizeForExternalAi(
      'Bonjour, mon numero est +213 550 12 34 56 et email test@example.com',
    );
    expect(res.hadPiiRemoved).toBe(true);
    expect(res.sanitizedText).not.toContain('550 12 34 56');
    expect(res.sanitizedText).not.toContain('test@example.com');
    expect(res.requiresHumanEscalation).toBe(false);
  });

  it('escalates medical questions in French, English, and Arabic', () => {
    expect(sanitizeForExternalAi("J'ai une douleur intense").requiresHumanEscalation).toBe(true);
    expect(sanitizeForExternalAi('Do I need an antibiotic?').requiresHumanEscalation).toBe(true);
    expect(sanitizeForExternalAi('عندي ألم شديد ونزيف').requiresHumanEscalation).toBe(true);
  });

  it('allows benign administrative FAQ questions', () => {
    const res = sanitizeForExternalAi('Quels sont vos horaires douverture ?');
    expect(res.hadPiiRemoved).toBe(false);
    expect(res.requiresHumanEscalation).toBe(false);
  });
});
