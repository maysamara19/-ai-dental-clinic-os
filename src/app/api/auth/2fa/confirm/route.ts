import { NextResponse } from 'next/server';
import { z } from 'zod';
import { enforceCsrfAndOrigin, getClientIp, jsonError } from '@/modules/auth/http';
import { AUTH_RATE_LIMITS, defaultRateLimitStore } from '@/modules/auth/rate-limit';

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

  return jsonError(401, 'UNAUTHENTICATED', 'Authentication required to confirm 2FA.');
}
