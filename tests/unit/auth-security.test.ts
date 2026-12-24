import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  buildClearedCookieOptions,
  buildSessionCookieOptions,
  generateSessionToken,
  hashSessionToken,
  isSessionActive,
  parseCookieHeader,
  rotateSessionToken,
  verifySessionTokenHash,
} from '@/modules/auth/session';
import { generateCsrfToken, validateRequestOrigin, verifyCsrfToken } from '@/modules/auth/csrf';
import { AUTH_RATE_LIMITS, InMemorySlidingWindowStore } from '@/modules/auth/rate-limit';
import {
  buildOtpAuthUri,
  decryptTotpSecret,
  encryptTotpSecret,
  generateRecoveryCodes,
  generateTotpCode,
  generateTotpSecret,
  verifyAndConsumeRecoveryCode,
  verifyTotpCode,
} from '@/modules/auth/totp';
import {
  AuthorizationError,
  DEFAULT_ROLE_PERMISSIONS,
  requireClinicMembership,
  requirePermission,
  requirePlatformAdmin,
  type AuthenticatedClinicPrincipal,
  type AuthenticatedPlatformAdminPrincipal,
} from '@/modules/auth/guards';
import {
  generatePasswordResetToken,
  verifyPasswordResetRecord,
} from '@/modules/auth/password-reset';
import { validatePasswordStrength } from '@/modules/auth/password';
import { sanitizeMetadata } from '@/modules/audit/logger';

describe('Stage 3C — Authentication & Session Security', () => {
  it('generates opaque session tokens, hashes them, and verifies in constant time', () => {
    const { rawToken, tokenHash } = generateSessionToken();
    expect(rawToken.length).toBeGreaterThanOrEqual(40);
    expect(tokenHash).toBe(hashSessionToken(rawToken));
    expect(tokenHash).not.toContain(rawToken);
    expect(verifySessionTokenHash(rawToken, tokenHash)).toBe(true);
    expect(verifySessionTokenHash(`${rawToken}x`, tokenHash)).toBe(false);
  });

  it('enforces session expiration, revocation, rotation, and HttpOnly cookie flags', () => {
    const now = new Date('2026-12-24T10:00:00Z');
    expect(isSessionActive({ expiresAt: new Date('2026-12-24T11:00:00Z'), revokedAt: null }, now)).toBe(true);
    expect(isSessionActive({ expiresAt: new Date('2026-12-24T09:59:59Z'), revokedAt: null }, now)).toBe(false);
    expect(isSessionActive({ expiresAt: new Date('2026-12-24T11:00:00Z'), revokedAt: now }, now)).toBe(false);

    const rotated = rotateSessionToken(3600_000, now);
    expect(rotated.tokenHash).toBe(hashSessionToken(rotated.rawToken));
    expect(rotated.expiresAt.getTime()).toBe(now.getTime() + 3600_000);

    const cookie = buildSessionCookieOptions({ isProduction: true, now });
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.secure).toBe(true);
    expect(cookie.sameSite).toBe('lax');
    expect(cookie.path).toBe('/');
    expect(buildClearedCookieOptions(true).maxAge).toBe(0);
    expect(parseCookieHeader('a=1; __dental_session=tok123; b=2', '__dental_session')).toBe('tok123');
  });

  it('enforces password strength policy', () => {
    expect(validatePasswordStrength('short1A').ok).toBe(false);
    expect(validatePasswordStrength('alllowercase1234').ok).toBe(false);
    expect(validatePasswordStrength('StrongClinicPass2026').ok).toBe(true);
  });
});

describe('Stage 3C — CSRF & Origin Validation', () => {
  const secret = 'test-csrf-secret-key-at-least-32-chars!!';

  it('accepts matching signed CSRF tokens and rejects missing/tampered tokens', () => {
    const token = generateCsrfToken(secret);
    expect(verifyCsrfToken({ cookieToken: token, headerToken: token, secret })).toBe(true);
    expect(verifyCsrfToken({ cookieToken: token, headerToken: null, secret })).toBe(false);
    expect(verifyCsrfToken({ cookieToken: token, headerToken: `${token}0`, secret })).toBe(false);
    expect(verifyCsrfToken({ cookieToken: token, headerToken: token, secret: 'wrong-secret-key-value' })).toBe(false);
  });

  it('validates Origin/Referer strictly against allowlist and fails closed', () => {
    const allowed = ['https://app.dental-os.dz'];
    expect(validateRequestOrigin({ originHeader: 'https://app.dental-os.dz', refererHeader: null, allowedOrigins: allowed })).toBe(true);
    expect(validateRequestOrigin({ originHeader: 'https://evil.example', refererHeader: null, allowedOrigins: allowed })).toBe(false);
    expect(validateRequestOrigin({ originHeader: null, refererHeader: 'https://app.dental-os.dz/login', allowedOrigins: allowed })).toBe(true);
    expect(validateRequestOrigin({ originHeader: null, refererHeader: null, allowedOrigins: allowed })).toBe(false);
  });
});

describe('Stage 3C — Rate Limiting', () => {
  it('blocks requests exceeding threshold and recovers after block window', async () => {
    const store = new InMemorySlidingWindowStore();
    const policy = AUTH_RATE_LIMITS.login;
    const t0 = 1_700_000_000_000;

    for (let i = 0; i < policy.maxAttempts; i += 1) {
      const r = await store.consume('ip:user', policy, t0 + i * 1000);
      expect(r.allowed).toBe(true);
    }

    const blocked = await store.consume('ip:user', policy, t0 + 6000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    const afterBlock = await store.consume('ip:user', policy, t0 + policy.windowMs + policy.blockDurationMs + 1000);
    expect(afterBlock.allowed).toBe(true);
  });
});

describe('Stage 3C — TOTP, Encryption & Recovery Codes', () => {
  const keyBase64 = crypto.randomBytes(32).toString('base64');

  it('generates otpauth URI, verifies valid TOTP, rejects invalid/replayed codes', () => {
    const secret = generateTotpSecret();
    const uri = buildOtpAuthUri({ issuer: 'DentalOS', accountLabel: 'dr@example.test', secretBase32: secret });
    expect(uri).toContain('otpauth://totp/');
    expect(uri).toContain(`secret=${secret}`);

    const nowMs = 1_735_000_000_000;
    const code = generateTotpCode(secret, nowMs);
    const valid = verifyTotpCode({ secretBase32: secret, code, timestampMs: nowMs });
    expect(valid.valid).toBe(true);

    if (valid.valid) {
      const replay = verifyTotpCode({
        secretBase32: secret,
        code,
        timestampMs: nowMs,
        lastUsedStep: valid.step,
      });
      expect(replay.valid).toBe(false);
    }

    expect(verifyTotpCode({ secretBase32: secret, code: '000000', timestampMs: nowMs }).valid).toBe(false);
    expect(verifyTotpCode({ secretBase32: secret, code, timestampMs: nowMs + 10 * 60_000 }).valid).toBe(false);
  });

  it('encrypts TOTP secrets with AES-256-GCM and rejects tampering', () => {
    const secret = generateTotpSecret();
    const encrypted = encryptTotpSecret(secret, keyBase64);
    expect(encrypted).not.toContain(secret);
    expect(decryptTotpSecret(encrypted, keyBase64)).toBe(secret);

    const tampered = `${encrypted.slice(0, -2)}AA`;
    expect(() => decryptTotpSecret(tampered, keyBase64)).toThrow();
  });

  it('stores hashed recovery codes and enforces single-use consumption', () => {
    const { plainCodes, hashedCodes } = generateRecoveryCodes(4);
    expect(plainCodes).toHaveLength(4);
    expect(hashedCodes[0]).not.toBe(plainCodes[0]);

    const first = verifyAndConsumeRecoveryCode(plainCodes[0]!, hashedCodes);
    expect(first.valid).toBe(true);
    if (first.valid) {
      expect(first.remainingHashes).toHaveLength(3);
      const reuse = verifyAndConsumeRecoveryCode(plainCodes[0]!, first.remainingHashes);
      expect(reuse.valid).toBe(false);
    }
  });
});

describe('Stage 3C — RBAC, Multi-Tenant & Platform Admin Isolation', () => {
  const secretary: AuthenticatedClinicPrincipal = {
    kind: 'clinic_user',
    userId: '11111111-1111-4111-8111-111111111111',
    clinicId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    sessionId: '22222222-2222-4222-8222-222222222222',
    roles: ['secretary'],
    permissions: new Set(DEFAULT_ROLE_PERMISSIONS.secretary),
    mfaVerified: false,
  };

  const clinicAdmin: AuthenticatedClinicPrincipal = {
    ...secretary,
    roles: ['clinic_admin'],
    permissions: new Set(DEFAULT_ROLE_PERMISSIONS.clinic_admin),
    mfaVerified: true,
  };

  const platformAdmin: AuthenticatedPlatformAdminPrincipal = {
    kind: 'platform_admin',
    adminId: '33333333-3333-4333-8333-333333333333',
    sessionId: '44444444-4444-4444-8444-444444444444',
    role: 'super_admin',
    mfaVerified: true,
  };

  it('denies missing permission and prevents cross-tenant clinic_id spoofing', () => {
    expect(() => requirePermission(secretary, 'billing.record_payment')).not.toThrow();
    expect(() => requirePermission(secretary, 'clinical.write')).toThrow(AuthorizationError);
    expect(() => requireClinicMembership(secretary, secretary.clinicId)).not.toThrow();
    expect(() => requireClinicMembership(secretary, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')).toThrow(AuthorizationError);
  });

  it('blocks Clinic Admin from Platform Admin control plane and requires MFA', () => {
    expect(() => requirePlatformAdmin(clinicAdmin)).toThrow(AuthorizationError);
    expect(() => requirePlatformAdmin({ ...platformAdmin, mfaVerified: false })).toThrow(AuthorizationError);
    expect(() => requirePlatformAdmin(platformAdmin, { requireSuperAdmin: true })).not.toThrow();
  });
});

describe('Stage 3C — Password Reset & Audit Redaction', () => {
  it('validates single-use, short-lived password reset tokens', () => {
    const now = new Date('2026-12-24T10:00:00Z');
    const { rawToken, tokenHash, expiresAt } = generatePasswordResetToken(30 * 60_000, now);
    const record = {
      id: 'r1',
      clinicId: 'c1',
      userId: 'u1',
      tokenHash,
      expiresAt,
      usedAt: null,
    };

    expect(verifyPasswordResetRecord(rawToken, record, now)).toBe(true);
    expect(verifyPasswordResetRecord(rawToken, { ...record, usedAt: now }, now)).toBe(false);
    expect(verifyPasswordResetRecord(rawToken, record, new Date(now.getTime() + 31 * 60_000))).toBe(false);
  });

  it('redacts passwords, tokens, TOTP secrets, recovery codes, and reset tokens from audit logs', () => {
    const clean = sanitizeMetadata({
      action: 'login',
      password: 'secret-password',
      totpSecret: 'BASE32SECRET',
      recoveryCode: 'ABCDE-12345',
      resetToken: 'raw-reset-token',
      csrfToken: 'raw-csrf',
      nested: { session_id: 'ok', apiKey: 'sk-test' },
    });
    expect(clean.action).toBe('login');
    expect(clean.password).toBe('[REDACTED]');
    expect(clean.totpSecret).toBe('[REDACTED]');
    expect(clean.recoveryCode).toBe('[REDACTED]');
    expect(clean.resetToken).toBe('[REDACTED]');
    expect(clean.csrfToken).toBe('[REDACTED]');
    expect((clean.nested as Record<string, unknown>).apiKey).toBe('[REDACTED]');
  });
});
