import { NextResponse } from 'next/server';
import { enforceCsrfAndOrigin, withSecurityHeaders } from '@/modules/auth/http';
import { buildClearedCookieOptions, CLINIC_SESSION_COOKIE_NAME } from '@/modules/auth/session';

/**
 * POST /api/auth/logout
 * Enforces Origin/CSRF and clears the HttpOnly session cookie.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const csrfError = enforceCsrfAndOrigin(request);
  if (csrfError) return csrfError;

  const isProduction = process.env.NODE_ENV === 'production';
  const res = NextResponse.json({ ok: true }, { status: 200 });
  res.cookies.set(CLINIC_SESSION_COOKIE_NAME, '', buildClearedCookieOptions(isProduction));
  return withSecurityHeaders(res);
}
