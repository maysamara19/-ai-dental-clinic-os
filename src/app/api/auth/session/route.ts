import { NextResponse } from 'next/server';
import { CSRF_COOKIE_NAME, generateCsrfToken } from '@/modules/auth/csrf';
import { withSecurityHeaders } from '@/modules/auth/http';
import { CLINIC_SESSION_COOKIE_NAME, parseCookieHeader } from '@/modules/auth/session';

/**
 * GET /api/auth/session
 * Returns current session authentication state (fail-closed) and ensures a signed CSRF cookie exists.
 * Never returns raw session tokens.
 */
export async function GET(request: Request): Promise<NextResponse> {
  // Read cookie to verify presence; fails closed until live DB session validation is wired.
  const hasSessionCookie = Boolean(parseCookieHeader(request.headers.get('cookie'), CLINIC_SESSION_COOKIE_NAME));
  void hasSessionCookie;
  const csrfSecret = process.env.CSRF_SECRET || process.env.SESSION_SECRET || '';
  const existingCsrf = parseCookieHeader(request.headers.get('cookie'), CSRF_COOKIE_NAME);
  const isProduction = process.env.NODE_ENV === 'production';

  const res = NextResponse.json(
    { authenticated: false, csrfReady: Boolean(existingCsrf || csrfSecret.length >= 16) },
    { status: 401 },
  );

  if (!existingCsrf && csrfSecret.length >= 16) {
    res.cookies.set(CSRF_COOKIE_NAME, generateCsrfToken(csrfSecret), {
      httpOnly: false, // Readable by same-origin client to echo in x-csrf-token header
      secure: isProduction,
      sameSite: 'lax',
      path: '/',
    });
  }

  return withSecurityHeaders(res);
}
