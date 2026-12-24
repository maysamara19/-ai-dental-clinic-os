import { NextResponse } from 'next/server';
import { z } from 'zod';
import { enforceCsrfAndOrigin, getClientIp, jsonError } from '@/modules/auth/http';
import { validatePasswordStrength } from '@/modules/auth/password';
import { AUTH_RATE_LIMITS, defaultRateLimitStore } from '@/modules/auth/rate-limit';

const resetSchema = z.object({
  token: z.string().min(20).max(256),
  newPassword: z.string().min(1).max(128),
});

/**
 * POST /api/auth/password/reset
 * Validates CSRF, rate limit, token format, and password policy before DB verification.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const csrfError = enforceCsrfAndOrigin(request);
  if (csrfError) return csrfError;

  const rate = await defaultRateLimitStore.consume(getClientIp(request), AUTH_RATE_LIMITS.passwordReset);
  if (!rate.allowed) {
    return jsonError(429, 'RATE_LIMITED', 'Too many requests. Please try again later.', rate.retryAfterSeconds);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'INVALID_JSON', 'Invalid request payload.');
  }

  const parsed = resetSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'INVALID_INPUT', 'Invalid reset request.');
  }

  const strength = validatePasswordStrength(parsed.data.newPassword);
  if (!strength.ok) {
    return jsonError(400, 'WEAK_PASSWORD', strength.error);
  }

  // Fails closed until the reset token table + delivery adapter migration is approved.
  return jsonError(400, 'INVALID_OR_EXPIRED_TOKEN', 'This reset link is invalid or has expired.');
}
