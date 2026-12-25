import { and, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { sessions } from '@/db/schema';
import { withTenant } from '@/db/tenant';
import { enforceCsrfAndOrigin, withSecurityHeaders } from '@/modules/auth/http';
import { resolveClinicPrincipalFromRequest } from '@/modules/auth/request-context';
import { buildClearedCookieOptions, CLINIC_SESSION_COOKIE_NAME } from '@/modules/auth/session';

/**
 * POST /api/auth/logout
 * Revokes the server-side session row in PostgreSQL and clears the HttpOnly cookie.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const csrfError = enforceCsrfAndOrigin(request);
  if (csrfError) return csrfError;

  const principal = await resolveClinicPrincipalFromRequest(request);
  if (principal) {
    await withTenant(principal.clinicId, async (tx) => {
      await tx
        .update(sessions)
        .set({ revokedAt: new Date() })
        .where(and(eq(sessions.id, principal.sessionId), eq(sessions.clinicId, principal.clinicId)));
    }).catch(() => undefined);
  }

  const isProduction = process.env.NODE_ENV === 'production';
  const res = NextResponse.json({ ok: true }, { status: 200 });
  res.cookies.set(CLINIC_SESSION_COOKIE_NAME, '', buildClearedCookieOptions(isProduction));
  return withSecurityHeaders(res);
}
