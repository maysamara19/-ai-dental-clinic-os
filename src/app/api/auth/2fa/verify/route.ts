import { NextResponse } from 'next/server';
import { z } from 'zod';
import { enforceCsrfAndOrigin, getClientIp, jsonError } from '@/modules/auth/http';
import { AUTH_RATE_LIMITS, defaultRateLimitStore } from '@/modules/auth/rate-limit';

const verifySchema = z.object({
  code: z.string().min(6).max(32),
  isRecoveryCode: z.boolean().optional().default(false),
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

  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'INVALID_INPUT', 'Invalid verification code format.');
  }

  return jsonError(401, 'UNAUTHENTICATED', 'Authentication required to verify 2FA.');
}
