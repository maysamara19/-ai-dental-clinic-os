import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { sessions, users } from '@/db/schema';
import { withTenant } from '@/db/tenant';
import { recordAuditEvent } from '@/modules/audit/logger';
import { enforceCsrfAndOrigin, getClientIp, jsonError, withSecurityHeaders } from '@/modules/auth/http';
import { AUTH_RATE_LIMITS, defaultRateLimitStore } from '@/modules/auth/rate-limit';
import { resolveClinicPrincipal } from '@/modules/auth/request-context';
import { decryptTotpSecret, verifyTotpCode } from '@/modules/auth/totp';

const confirmSchema = z.object({
  totpCode: z.string().regex(/^\d{6}$/, 'A 6-digit TOTP code is required.'),
});

export async function POST(request: Request): Promise<NextResponse> {
  const csrfError = enforceCsrfAndOrigin(request);
  if (csrfError) return csrfError;

  const rate = await defaultRateLimitStore.consume(getClientIp(request), AUTH_RATE_LIMITS.totpVerify);
  if (!rate.allowed) {
    return jsonError(429, 'RATE_LIMITED', 'Too many attempts. Please try again later.', rate.retryAfterSeconds);
  }

  const principal = await resolveClinicPrincipal(request);
  if (!principal) {
    return jsonError(401, 'UNAUTHENTICATED', 'Authentication required to confirm 2FA.');
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'INVALID_JSON', 'Invalid request payload.');
  }

  const parsed = confirmSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'INVALID_INPUT', 'A valid 6-digit code is required.');
  }

  const encKey = process.env.ENCRYPTION_KEY ?? '';
  if (!encKey) {
    return jsonError(500, 'ENCRYPTION_NOT_CONFIGURED', 'Server encryption key is not configured.');
  }

  const result = await withTenant(principal.clinicId, async (tx) => {
    const [u] = await tx
      .select({ totpSecretEncrypted: users.totpSecretEncrypted })
      .from(users)
      .where(and(eq(users.id, principal.userId), eq(users.clinicId, principal.clinicId)))
      .limit(1);
    if (!u?.totpSecretEncrypted) return 'NO_ENROLLMENT';

    const secretBase32 = decryptTotpSecret(u.totpSecretEncrypted, encKey);
    const check = verifyTotpCode({ secretBase32, code: parsed.data.totpCode });
    if (!check.valid) return 'INVALID_CODE';

    const now = new Date();
    await tx
      .update(users)
      .set({ totpEnabled: true })
      .where(and(eq(users.id, principal.userId), eq(users.clinicId, principal.clinicId)));

    await tx
      .update(sessions)
      .set({ mfaVerifiedAt: now })
      .where(and(eq(sessions.id, principal.sessionId), eq(sessions.clinicId, principal.clinicId)));

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'auth.2fa.enabled',
      resourceType: 'user',
      resourceId: principal.userId,
      ipAddress: getClientIp(request),
    });

    return 'OK';
  });

  if (result === 'NO_ENROLLMENT') {
    return jsonError(400, 'TOTP_NOT_ENROLLED', 'Start 2FA enrollment before confirming.');
  }
  if (result === 'INVALID_CODE') {
    return jsonError(400, 'INVALID_TOTP_CODE', 'Invalid verification code.');
  }

  return withSecurityHeaders(NextResponse.json({ ok: true, totpEnabled: true }, { status: 200 }));
}
