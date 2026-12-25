import { NextResponse } from 'next/server';
import { CSRF_COOKIE_NAME, generateCsrfToken } from '@/modules/auth/csrf';
import { withSecurityHeaders } from '@/modules/auth/http';
import { resolveClinicPrincipalFromRequest } from '@/modules/auth/request-context';
import { parseCookieHeader } from '@/modules/auth/session';

/**
 * GET /api/auth/session
 * Returns real session authentication state (fail-closed) and ensures a CSRF cookie exists.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const principal = await resolveClinicPrincipalFromRequest(request);
  const csrfSecret = process.env.CSRF_SECRET || process.env.SESSION_SECRET || '';
  const existingCsrf = parseCookieHeader(request.headers.get('cookie'), CSRF_COOKIE_NAME);
  const isProduction = process.env.NODE_ENV === 'production';
  const csrfReady = Boolean(existingCsrf || csrfSecret.length >= 16);

  const res = principal
    ? NextResponse.json(
        {
          authenticated: true,
          userId: principal.userId,
          clinicId: principal.clinicId,
          roles: principal.roles,
          mfaVerified: principal.mfaVerified,
          csrfReady,
        },
        { status: 200 },
      )
    : NextResponse.json({ authenticated: false, csrfReady }, { status: 401 });

  if (!existingCsrf && csrfSecret.length >= 16) {
    res.cookies.set(CSRF_COOKIE_NAME, generateCsrfToken(csrfSecret), {
      httpOnly: false,
      secure: isProduction,
      sameSite: 'lax',
      path: '/',
    });
  }

  return withSecurityHeaders(res);
}
