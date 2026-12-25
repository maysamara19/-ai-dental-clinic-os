import { NextResponse } from 'next/server';
import { z } from 'zod';
import { enforceCsrfAndOrigin, getClientIp, jsonError, withSecurityHeaders } from '@/modules/auth/http';
import { AUTH_RATE_LIMITS, defaultRateLimitStore } from '@/modules/auth/rate-limit';

const forgotSchema = z.object({
  email: z.string().email().max(255),
});

/**
 * POST /api/auth/password/forgot
 * Always returns a generic 202 response so attackers cannot enumerate registered emails.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const csrfError = enforceCsrfAndOrigin(request);
  if (csrfError) return csrfError;

  const ip = getClientIp(request);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'INVALID_JSON', 'Invalid request payload.');
  }

  const parsed = forgotSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'INVALID_INPUT', 'Please provide a valid email address.');
  }

  const rate = await defaultRateLimitStore.consume(
    `${ip}:${parsed.data.email.toLowerCase()}`,
    AUTH_RATE_LIMITS.passwordReset,
  );
  if (!rate.allowed) {
    return jsonError(429, 'RATE_LIMITED', 'Too many requests. Please try again later.', rate.retryAfterSeconds);
  }

  return withSecurityHeaders(
    NextResponse.json(
      {
        ok: false,
        code: 'EMAIL_PROVIDER_NOT_CONFIGURED',
        message: 'Password reset by email is not yet enabled. Please ask your clinic administrator to reset your access.',
      },
      { status: 501 },
    ),
  );
}
