import { describe, expect, it } from 'vitest';
import { getOrCreateRequestId, sanitizeLogMeta } from '../../src/lib/logger';

describe('Stage 3G observability and log redaction', () => {
  it('redacts sensitive credentials, tokens, PII, and clinical free text', () => {
    const cleaned = sanitizeLogMeta({
      clinicId: 'clinic-123',
      password: 'PlainPassword123!',
      password_hash: '$argon2id$v=19$m=19456,t=2,p=1$secret',
      token: 'raw-session-token',
      csrf_token: 'abc.def',
      clinicalNotes: 'Patient reports acute pain on tooth 36',
      allergies: 'Penicillin',
      email: 'patient@example.dz',
      phone: '+213555010203',
      rip: '00799999000123456789',
      nested: {
        secret: 'top-secret',
        status: 'ok',
      },
    }) as Record<string, unknown>;

    expect(cleaned.clinicId).toBe('clinic-123');
    expect(cleaned.password).toBe('[REDACTED]');
    expect(cleaned.password_hash).toBe('[REDACTED]');
    expect(cleaned.token).toBe('[REDACTED]');
    expect(cleaned.csrf_token).toBe('[REDACTED]');
    expect(cleaned.clinicalNotes).toBe('[REDACTED]');
    expect(cleaned.allergies).toBe('[REDACTED]');
    expect(cleaned.email).toBe('[REDACTED]');
    expect(cleaned.phone).toBe('[REDACTED]');
    expect(cleaned.rip).toBe('[REDACTED]');
    expect((cleaned.nested as Record<string, unknown>).secret).toBe('[REDACTED]');
    expect((cleaned.nested as Record<string, unknown>).status).toBe('ok');
  });

  it('redacts oversized strings and standalone argon2id hashes', () => {
    expect(sanitizeLogMeta('$argon2id$v=19$m=19456,t=2,p=1$abc')).toBe('[REDACTED]');
    expect(sanitizeLogMeta('x'.repeat(600))).toBe('[REDACTED]');
  });

  it('preserves valid incoming x-request-id and generates UUID otherwise', () => {
    const valid = new Request('http://localhost:3000/api/health', {
      headers: { 'x-request-id': 'req_12345678_abcd' },
    });
    expect(getOrCreateRequestId(valid)).toBe('req_12345678_abcd');

    const invalid = new Request('http://localhost:3000/api/health', {
      headers: { 'x-request-id': 'bad id with spaces!!' },
    });
    expect(getOrCreateRequestId(invalid)).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
  });
});
