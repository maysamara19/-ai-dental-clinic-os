/**
 * Deterministic AI Privacy & Medical Escalation Guard.
 *
 * Enforces Master Prompt Section 14 critical safety rules:
 * - Zero patient phone numbers, emails, or clinical/medical terms reach external LLMs.
 * - Medical symptom, diagnosis, or prescription questions escalate immediately to a human.
 */

const PHONE_REGEX = /(?:\+?\d[\d\s\-()]{6,}\d)/g;
const EMAIL_REGEX = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;

const MEDICAL_ESCALATION_TERMS = [
  // French
  'douleur', 'douleur intense', 'saignement', 'infection', 'abcès', 'abces',
  'antibiotique', 'ordonnance', 'médicament', 'medicament', 'fièvre', 'fievre',
  'diagnostic', 'enflure', 'gonflement', 'allergie', 'grossesse', 'urgence',
  // English
  'pain', 'severe pain', 'bleeding', 'infection', 'abscess', 'antibiotic',
  'prescription', 'medication', 'fever', 'diagnosis', 'diagnose', 'swelling',
  'allergy', 'pregnant', 'emergency',
  // Arabic
  'ألم', 'وجع', 'نزيف', 'التهاب', 'خُرّاج', 'خراج', 'مضاد حيوي', 'وصفة',
  'دواء', 'حمى', 'سخانة', 'تشخيص', 'انتفاخ', 'حساسية', 'حامل', 'طوارئ',
];

export interface SanitizationResult {
  sanitizedText: string;
  hadPiiRemoved: boolean;
  requiresHumanEscalation: boolean;
  escalationReason: string | null;
}

export function sanitizeForExternalAi(rawText: string): SanitizationResult {
  const lower = rawText.toLowerCase();
  const matchedMedical = MEDICAL_ESCALATION_TERMS.find((term) => lower.includes(term.toLowerCase()));

  let hadPiiRemoved = false;
  const withoutEmail = rawText.replace(EMAIL_REGEX, () => {
    hadPiiRemoved = true;
    return '[EMAIL_REDACTED]';
  });
  const withoutPhone = withoutEmail.replace(PHONE_REGEX, () => {
    hadPiiRemoved = true;
    return '[PHONE_REDACTED]';
  });

  if (matchedMedical) {
    return {
      sanitizedText: withoutPhone,
      hadPiiRemoved,
      requiresHumanEscalation: true,
      escalationReason: 'medical_question_requires_human',
    };
  }

  return {
    sanitizedText: withoutPhone,
    hadPiiRemoved,
    requiresHumanEscalation: false,
    escalationReason: null,
  };
}
