import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { users } from '@/db/schema';
import { withTenant } from '@/db/tenant';
import { recordAuditEvent } from '@/modules/audit/logger';
import { enforceCsrfAndOrigin, getClientIp, jsonError, withSecurityHeaders } from '@/modules/auth/http';
import { AUTH_RATE_LIMITS, defaultRateLimitStore } from '@/modules/auth/rate-limit';
import { resolveClinicPrincipal } from '@/modules/auth/request-context';
import { buildOtpAuthUri, encryptTotpSecret, generateTotpSecret } from '@/modules/auth/totp';

export async function POST(request: Request): Promise<NextResponse> {
  const csrfError = enforceCsrfAndOrigin(request);
  if (csrfError) return csrfError;

  const rate = await defaultRateLimitStore.consume(getClientIp(request), AUTH_RATE_LIMITS.sessionSensitive);
  if (!rate.allowed) {
    return jsonError(429, 'RATE_LIMITED', 'Too many requests. Please try again later.', rate.retryAfterSeconds);
  }

  const principal = await resolveClinicPrincipal(request);
  if (!principal) {
    return jsonError(401, 'UNAUTHENTICATED', 'Authentication required to enroll 2FA.');
  }

  const encKey = process.env.ENCRYPTION_KEY ?? '';
  if (!encKey) {
    return jsonError(500, 'ENCRYPTION_NOT_CONFIGURED', 'Server encryption key is not configured.');
  }

  const secretBase32 = generateTotpSecret();
  const encrypted = encryptTotpSecret(secretBase32, encKey);

  const accountLabel = await withTenant(principal.clinicId, async (tx) => {
    const [u] = await tx
      .select({ email: users.email, totpEnabled: users.totpEnabled })
      .from(users)
      .where(and(eq(users.id, principal.userId), eq(users.clinicId, principal.clinicId)))
      .limit(1);
    if (!u) return null;
    if (u.totpEnabled) return 'ALREADY_ENABLED';

    await tx
      .update(users)
      .set({ totpSecretEncrypted: encrypted, totpEnabled: false })
      .where(and(eq(users.id, principal.userId), eq(users.clinicId, principal.clinicId)));

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'auth.2fa.enroll_started',
      resourceType: 'user',
      resourceId: principal.userId,
      ipAddress: getClientIp(request),
    });

    return u.email;
  });

  if (!accountLabel) return jsonError(404, 'USER_NOT_FOUND', 'User not found.');
  if (accountLabel === 'ALREADY_ENABLED') {
    return jsonError(409, 'TOTP_ALREADY_ENABLED', 'Two-factor authentication is already enabled.');
  }

  const otpauthUri = buildOtpAuthUri({
    issuer: 'AI Dental Clinic OS',
    accountLabel,
    secretBase32,
  });

  return withSecurityHeaders(NextResponse.json({ otpauthUri, secret: secretBase32 }, { status: 200 }));
}
