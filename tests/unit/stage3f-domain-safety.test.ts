import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { evaluateAdministrativeAiRequest } from '@/modules/ai-assistant/service';
import type { AuthenticatedClinicPrincipal } from '@/modules/auth/guards';
import { isValidFdiToothNumber, requireDentistRole } from '@/modules/clinical/service';
import { buildPrivateStorageKey, validateDocumentUploadPolicy } from '@/modules/documents/service';
import { computeInvoiceTotalDzd, dzdAmountSchema, formatInvoiceNumber } from '@/modules/finance/service';
import { verifyWebhookSignature } from '@/modules/messaging/service';

const makePrincipal = (roles: string[]): AuthenticatedClinicPrincipal => ({
  kind: 'clinic_user',
  userId: '11111111-1111-4111-8111-111111111111',
  clinicId: '22222222-2222-4222-8222-222222222222',
  sessionId: '33333333-3333-4333-8333-333333333333',
  roles,
  permissions: new Set(),
  mfaVerified: false,
});

describe('Stage 3F — Clinical & Odontogram safety', () => {
  it('validates standardized FDI adult and pediatric tooth numbers', () => {
    expect(isValidFdiToothNumber(11)).toBe(true);
    expect(isValidFdiToothNumber(48)).toBe(true);
    expect(isValidFdiToothNumber(51)).toBe(true);
    expect(isValidFdiToothNumber(85)).toBe(true);
    expect(isValidFdiToothNumber(19)).toBe(false);
    expect(isValidFdiToothNumber(99)).toBe(false);
    expect(isValidFdiToothNumber(0)).toBe(false);
  });

  it('blocks secretaries from clinical records and prescription approvals', () => {
    expect(() => requireDentistRole(makePrincipal(['secretary']))).toThrow();
    expect(() => requireDentistRole(makePrincipal(['dentist']))).not.toThrow();
  });
});

describe('Stage 3F — Integer DZD Finance integrity', () => {
  it('computes integer invoice totals and formats sequential numbers', () => {
    expect(
      computeInvoiceTotalDzd([
        { quantity: 2, unitPriceDzd: 3500n },
        { quantity: 1, unitPriceDzd: 12000n },
      ]),
    ).toBe(19000n);
    expect(formatInvoiceNumber(2026, 42n)).toBe('FAC-2026-000042');
    expect(() => dzdAmountSchema.parse(150.5)).toThrow();
  });
});

describe('Stage 3F — Private documents, Webhook HMAC & AI safety', () => {
  it('enforces MIME allow-list, size limit, and tenant-scoped private storage keys', () => {
    const key = buildPrivateStorageKey('clinic-a', 'patient-1', 'application/pdf');
    expect(key.startsWith('clinics/clinic-a/patients/patient-1/')).toBe(true);
    expect(key.endsWith('.pdf')).toBe(true);
    expect(() => validateDocumentUploadPolicy('application/x-msdownload', 100n)).toThrow();
    expect(() => validateDocumentUploadPolicy('application/pdf', 20n * 1024n * 1024n)).toThrow();
  });

  it('verifies HMAC-SHA256 webhook signatures in constant time', () => {
    const secret = 'test-webhook-secret-123456';
    const body = '{"event":"message"}';
    const sig = 'sha256=' + crypto.createHmac('sha256', secret).update(body).digest('hex');
    expect(verifyWebhookSignature(body, sig, secret)).toBe(true);
    expect(verifyWebhookSignature(body, 'sha256=' + '0'.repeat(64), secret)).toBe(false);
    expect(verifyWebhookSignature(body, sig, 'short')).toBe(false);
  });

  it('escalates medical questions to human staff and allows pure administrative queries', () => {
    expect(evaluateAdministrativeAiRequest('What are your opening hours?').allowedForAdminAi).toBe(true);
    expect(evaluateAdministrativeAiRequest('J ai une douleur intense et fièvre').escalatedToHuman).toBe(true);
    expect(evaluateAdministrativeAiRequest('أحتاج وصفة لمضاد حيوي').escalatedToHuman).toBe(true);
  });
});
