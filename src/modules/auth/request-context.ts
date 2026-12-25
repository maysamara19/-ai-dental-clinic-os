import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { getDb } from '@/db';
import { getPlatformDb, isPlatformDatabaseConfigured } from '@/db/platform';
import {
  platformAdminSessions,
  platformAdmins,
  permissions,
  rolePermissions,
  roles,
  userRoles,
  users,
} from '@/db/schema';
import { withTenant } from '@/db/tenant';
import { DomainError } from '@/lib/errors';
import {
  AuthorizationError,
  type AuthenticatedClinicPrincipal,
  type AuthenticatedPlatformAdminPrincipal,
  requireAuthenticatedUser,
  requirePlatformAdmin,
} from './guards';
import { jsonError, withSecurityHeaders } from './http';
import {
  CLINIC_SESSION_COOKIE_NAME,
  PLATFORM_SESSION_COOKIE_NAME,
  hashSessionToken,
  isSessionActive,
  parseCookieHeader,
} from './session';

interface ResolvedClinicSessionRow {
  session_id: string;
  clinic_id: string;
  user_id: string;
  mfa_verified_at: string | Date | null;
  expires_at: string | Date;
  revoked_at: string | Date | null;
}

/**
 * Resolves an authenticated clinic principal from the opaque session cookie.
 * Uses the narrow SECURITY DEFINER function `resolve_clinic_session(token_hash)`
 * so `sessions` FORCE RLS is never weakened.
 *
 * Fail-closed: returns `null` if cookie is missing, invalid, expired, revoked,
 * or if the user account is inactive.
 */
export async function resolveClinicPrincipal(
  request: Request,
): Promise<AuthenticatedClinicPrincipal | null> {
  const rawToken = parseCookieHeader(request.headers.get('cookie'), CLINIC_SESSION_COOKIE_NAME);
  if (!rawToken || rawToken.length < 16) return null;

  const tokenHash = hashSessionToken(rawToken);
  try {
    const db = getDb();
    const res = await db.execute(sql`SELECT * FROM resolve_clinic_session(${tokenHash})`);
    const row = (res.rows[0] ?? null) as ResolvedClinicSessionRow | null;
    if (!row) return null;

    const expiresAt = new Date(row.expires_at);
    const revokedAt = row.revoked_at ? new Date(row.revoked_at) : null;
    if (!isSessionActive({ expiresAt, revokedAt })) return null;

    return await withTenant(row.clinic_id, async (tx) => {
      const [user] = await tx
        .select({
          id: users.id,
          clinicId: users.clinicId,
          isActive: users.isActive,
          totpEnabled: users.totpEnabled,
        })
        .from(users)
        .where(and(eq(users.id, row.user_id), eq(users.clinicId, row.clinic_id)))
        .limit(1);

      if (!user || !user.isActive) return null;
      if (user.totpEnabled && row.mfa_verified_at === null) return null;

      const assignedRoles = await tx
        .select({ roleId: roles.id, slug: roles.slug })
        .from(userRoles)
        .innerJoin(roles, and(eq(roles.id, userRoles.roleId), eq(roles.clinicId, row.clinic_id)))
        .where(and(eq(userRoles.userId, user.id), eq(userRoles.clinicId, row.clinic_id)));

      const roleIds = assignedRoles.map((r) => r.roleId);
      const grantedPermissions = new Set<string>();

      if (roleIds.length > 0) {
        const permRows = await tx
          .select({ code: permissions.code })
          .from(rolePermissions)
          .innerJoin(permissions, eq(permissions.id, rolePermissions.permissionId))
          .where(
            and(
              eq(rolePermissions.clinicId, row.clinic_id),
              inArray(rolePermissions.roleId, roleIds),
            ),
          );
        for (const p of permRows) {
          grantedPermissions.add(p.code);
        }
      }

      return {
        kind: 'clinic_user' as const,
        userId: user.id,
        clinicId: user.clinicId,
        sessionId: row.session_id,
        roles: assignedRoles.map((r) => r.slug),
        permissions: grantedPermissions,
        mfaVerified: row.mfa_verified_at !== null,
      };
    });
  } catch {
    return null;
  }
}

/**
 * Resolves an isolated platform administrator principal.
 * NEVER uses `app_user` (`DATABASE_URL`). Returns `null` if unconfigured or invalid.
 */
export async function resolvePlatformAdminPrincipal(
  request: Request,
): Promise<AuthenticatedPlatformAdminPrincipal | null> {
  if (!isPlatformDatabaseConfigured()) return null;

  const rawToken = parseCookieHeader(request.headers.get('cookie'), PLATFORM_SESSION_COOKIE_NAME);
  if (!rawToken || rawToken.length < 16) return null;

  const tokenHash = hashSessionToken(rawToken);
  try {
    const db = getPlatformDb();
    const [row] = await db
      .select({
        sessionId: platformAdminSessions.id,
        adminId: platformAdminSessions.adminId,
        expiresAt: platformAdminSessions.expiresAt,
        revokedAt: platformAdminSessions.revokedAt,
        mfaVerifiedAt: platformAdminSessions.mfaVerifiedAt,
        role: platformAdmins.role,
        isActive: platformAdmins.isActive,
      })
      .from(platformAdminSessions)
      .innerJoin(platformAdmins, eq(platformAdmins.id, platformAdminSessions.adminId))
      .where(
        and(
          eq(platformAdminSessions.tokenHash, tokenHash),
          isNull(platformAdminSessions.revokedAt),
        ),
      )
      .limit(1);

    if (!row || !row.isActive) return null;
    if (!isSessionActive({ expiresAt: row.expiresAt, revokedAt: row.revokedAt })) return null;
    if (row.role !== 'super_admin' && row.role !== 'support_admin') return null;

    return {
      kind: 'platform_admin',
      adminId: row.adminId,
      sessionId: row.sessionId,
      role: row.role,
      mfaVerified: Boolean(row.mfaVerifiedAt),
    };
  } catch {
    return null;
  }
}

export async function requireClinicApiPrincipal(
  request: Request,
): Promise<AuthenticatedClinicPrincipal> {
  const principal = await resolveClinicPrincipal(request);
  return requireAuthenticatedUser(principal);
}

export async function requirePlatformApiPrincipal(
  request: Request,
  options?: { requireSuperAdmin?: boolean },
): Promise<AuthenticatedPlatformAdminPrincipal> {
  if (!isPlatformDatabaseConfigured()) {
    throw new DomainError(
      503,
      'PLATFORM_DB_NOT_CONFIGURED',
      'Platform control-plane database is not configured.',
    );
  }
  const principal = await resolvePlatformAdminPrincipal(request);
  return requirePlatformAdmin(principal, options);
}

export function jsonOk<T>(data: T, status = 200): NextResponse {
  return withSecurityHeaders(NextResponse.json({ data }, { status }));
}

function getPgCode(err: unknown): string | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const e = err as { code?: unknown; cause?: { code?: unknown } };
  if (typeof e.code === 'string') return e.code;
  if (e.cause && typeof e.cause.code === 'string') return e.cause.code;
  return undefined;
}

/**
 * Maps typed authorization, domain, validation, and PostgreSQL errors into safe JSON responses.
 * Never exposes stack traces, SQL queries, or internal identifiers.
 */
export function handleApiError(err: unknown): NextResponse {
  if (err instanceof AuthorizationError) {
    return jsonError(err.statusCode, err.code, err.message);
  }
  if (err instanceof DomainError) {
    return jsonError(err.statusCode, err.code, err.message);
  }
  if (err instanceof ZodError) {
    const first = err.issues[0];
    const message = first ? `${first.path.join('.') || 'input'}: ${first.message}` : 'Invalid input payload.';
    return jsonError(400, 'VALIDATION_ERROR', message);
  }

  const pgCode = getPgCode(err);
  if (pgCode === '23P01') {
    return jsonError(409, 'APPOINTMENT_OVERLAP', 'The requested time slot conflicts with an existing active appointment.');
  }
  if (pgCode === '23505') {
    return jsonError(409, 'CONFLICT', 'A record with the same unique value already exists.');
  }
  if (pgCode === '23503') {
    return jsonError(400, 'INVALID_REFERENCE', 'A referenced record does not exist in this clinic.');
  }
  if (pgCode === '22P02') {
    return jsonError(400, 'INVALID_IDENTIFIER', 'One or more identifiers have an invalid format.');
  }

  return jsonError(500, 'INTERNAL_ERROR', 'An unexpected error occurred.');
}
