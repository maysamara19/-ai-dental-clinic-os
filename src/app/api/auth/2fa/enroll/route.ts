import { NextResponse } from 'next/server';
import { enforceCsrfAndOrigin, getClientIp, jsonError } from '@/modules/auth/http';
import { AUTH_RATE_LIMITS, defaultRateLimitStore } from '@/modules/auth/rate-limit';

export async function POST(request: Request): Promise<NextResponse> {
  const csrfError = enforceCsrfAndOrigin(request);
  if (csrfError) return csrfError;

  const rate = await defaultRateLimitStore.consume(getClientIp(request), AUTH_RATE_LIMITS.sessionSensitive);
  if (!rate.allowed) {
    return jsonError(429, 'RATE_LIMITED', 'Too many requests. Please try again later.', rate.retryAfterSeconds);
  }

  return jsonError(401, 'UNAUTHENTICATED', 'Authentication required to enroll 2FA.');
}
