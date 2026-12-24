import { NextResponse } from 'next/server';
import { z } from 'zod';
import { enforceCsrfAndOrigin, getClientIp, jsonError } from '@/modules/auth/http';
import { AUTH_RATE_LIMITS, defaultRateLimitStore } from '@/modules/auth/rate-limit';

const platformLoginSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(1).max(128),
  totpCode: z.string().regex(/^\d{6}$/, 'TOTP code is mandatory for platform administrators.'),
});

/**
 * POST /api/platform/auth/login
 * Completely isolated from clinic authentication.
 * Requires mandatory 6-digit TOTP and enforces stricter rate limiting.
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

  const parsed = platformLoginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'INVALID_INPUT', 'Valid credentials and 6-digit TOTP code are required.');
  }

  const rateKey = `platform:${ip}:${parsed.data.email.toLowerCase()}`;
  const rate = await defaultRateLimitStore.consume(rateKey, AUTH_RATE_LIMITS.platformAdminLogin);
  if (!rate.allowed) {
    return jsonError(429, 'RATE_LIMITED', 'Too many attempts. Please try again later.', rate.retryAfterSeconds);
  }

  // Never uses app_user for platform_admins access; requires isolated control-plane DB role.
  return jsonError(401, 'INVALID_CREDENTIALS', 'Invalid administrator credentials.');
}
