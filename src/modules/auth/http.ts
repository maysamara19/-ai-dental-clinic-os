import { NextResponse } from 'next/server';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME, isStateChangingMethod, validateRequestOrigin, verifyCsrfToken } from './csrf';
import { parseCookieHeader } from './session';

export function getAllowedOrigins(): string[] {
  const configured = process.env.ALLOWED_ORIGINS?.split(',').map((s) => s.trim()).filter(Boolean) ?? [];
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl && !configured.includes(appUrl)) {
    configured.push(appUrl);
  }
  return configured.length > 0 ? configured : ['http://localhost:3000'];
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim().slice(0, 64) || 'unknown';
  }
  return request.headers.get('x-real-ip')?.trim().slice(0, 64) || 'unknown';
}

export function withSecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set('Cache-Control', 'no-store, max-age=0');
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  return response;
}

export function jsonError(status: number, code: string, message: string, retryAfterSeconds?: number): NextResponse {
  const res = NextResponse.json({ error: { code, message } }, { status });
  if (retryAfterSeconds && retryAfterSeconds > 0) {
    res.headers.set('Retry-After', String(retryAfterSeconds));
  }
  return withSecurityHeaders(res);
}

/**
 * Enforces Origin/Referer validation AND signed double-submit CSRF token check
 * for state-changing HTTP requests (`POST`, `PUT`, `PATCH`, `DELETE`).
 */
export function enforceCsrfAndOrigin(request: Request): NextResponse | null {
  if (!isStateChangingMethod(request.method)) return null;

  const originValid = validateRequestOrigin({
    originHeader: request.headers.get('origin'),
    refererHeader: request.headers.get('referer'),
    allowedOrigins: getAllowedOrigins(),
  });
  if (!originValid) {
    return jsonError(403, 'INVALID_ORIGIN', 'Request origin is not permitted.');
  }

  const secret = process.env.CSRF_SECRET || process.env.SESSION_SECRET || '';
  const cookieToken = parseCookieHeader(request.headers.get('cookie'), CSRF_COOKIE_NAME);
  const headerToken = request.headers.get(CSRF_HEADER_NAME);
  if (!verifyCsrfToken({ cookieToken, headerToken, secret })) {
    return jsonError(403, 'INVALID_CSRF_TOKEN', 'Missing or invalid CSRF token.');
  }

  return null;
}
