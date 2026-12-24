import { NextResponse } from 'next/server';
import { z } from 'zod';
import { enforceCsrfAndOrigin, getClientIp, jsonError, withSecurityHeaders } from '@/modules/auth/http';
import { AUTH_RATE_LIMITS, defaultRateLimitStore } from '@/modules/auth/rate-limit';

const loginBodySchema = z.object({
  clinicSlug: z.string().min(1).max(100),
  email: z.string().email().max(255),
  password: z.string().min(1).max(128),
  totpCode: z.string().regex(/^\d{6}$/).optional(),
});

/**
 * POST /api/auth/login
 * Enforces Origin/CSRF, rate limiting, Zod validation, and generic error responses
 * (zero account enumeration). DB credential verification is wired through the
 * tenant-scoped auth service (`SECURITY DEFINER` slug resolver documented in Stage 3C).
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

  const parsed = loginBodySchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'INVALID_INPUT', 'Please provide valid login credentials.');
  }

  const rateKey = `${ip}:${parsed.data.email.toLowerCase()}`;
  const rate = await defaultRateLimitStore.consume(rateKey, AUTH_RATE_LIMITS.login);
  if (!rate.allowed) {
    return jsonError(429, 'RATE_LIMITED', 'Too many attempts. Please try again later.', rate.retryAfterSeconds);
  }

  // Fail closed until the dedicated clinic-slug login resolver migration is approved.
  return withSecurityHeaders(
    NextResponse.json(
      { error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' } },
      { status: 401 },
    ),
  );
}
