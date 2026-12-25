import { and, eq, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/db';
import { sessions, users } from '@/db/schema';
import { withTenant } from '@/db/tenant';
import { recordAuditEvent } from '@/modules/audit/logger';
import { enforceCsrfAndOrigin, getClientIp, jsonError, withSecurityHeaders } from '@/modules/auth/http';
import { createDefaultPasswordHasher } from '@/modules/auth/password';
import { AUTH_RATE_LIMITS, defaultRateLimitStore } from '@/modules/auth/rate-limit';
import {
  CLINIC_SESSION_COOKIE_NAME,
  CLINIC_SESSION_TTL_MS,
  buildSessionCookieOptions,
  generateSessionToken,
} from '@/modules/auth/session';

const loginSchema = z.object({
  clinicSlug: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(128),
});

interface LoginLookupRow {
  clinic_id: string;
  clinic_is_active: boolean;
  user_id: string;
  password_hash: string;
  user_is_active: boolean;
  totp_enabled: boolean;
  failed_login_attempts: number;
  locked_until: string | Date | null;
}

/**
 * POST /api/auth/login
 * Live clinic authentication with CSRF, rate limiting, argon2 verification,
 * account lockout check, revocable SHA-256 hashed session persistence, and audit logging.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const csrfError = enforceCsrfAndOrigin(request);
  if (csrfError) return csrfError;

  const ip = getClientIp(request);
  let body: unknown;
  const accountKey = `acct:${parsed.data.clinicSlug.toLowerCase()}:${parsed.data.email.toLowerCase()}`;
  const acctRate = await defaultRateLimitStore.consume(accountKey, AUTH_RATE_LIMITS.login);
  if (!acctRate.allowed) {
    return jsonError(429, 'RATE_LIMITED', 'Too many login attempts. Please try again later.', acctRate.retryAfterSeconds);
  }

  try {
    body = await request.json();
  } catch {
    return jsonError(400, 'INVALID_JSON', 'Invalid request payload.');
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, 'INVALID_INPUT', 'Clinic identifier, email, and password are required.');
  }

  const rateKey = `clinic_login:${ip}:${parsed.data.clinicSlug.toLowerCase()}:${parsed.data.email.toLowerCase()}`;
  const rate = await defaultRateLimitStore.consume(rateKey, AUTH_RATE_LIMITS.login);
  if (!rate.allowed) {
    return jsonError(429, 'RATE_LIMITED', 'Too many login attempts. Please try again later.', rate.retryAfterSeconds);
  }

  try {
    const db = getDb();
    const lookupRes = await db.execute(
      sql`SELECT * FROM resolve_clinic_login(${parsed.data.clinicSlug}, ${parsed.data.email})`,
    );
    const row = (lookupRes.rows[0] ?? null) as LoginLookupRow | null;

    if (!row || !row.clinic_is_active || !row.user_is_active) {
      return jsonError(401, 'INVALID_CREDENTIALS', 'Invalid clinic, email, or password.');
    }

    if (row.locked_until && new Date(row.locked_until).getTime() > Date.now()) {
      return jsonError(423, 'ACCOUNT_LOCKED', 'Account is temporarily locked. Please try again later.');
    }

    if (row.password_hash.startsWith('!uninitialized:')) {
      return jsonError(401, 'INVALID_CREDENTIALS', 'Invalid clinic, email, or password.');
    }

    const passwordValid = await createDefaultPasswordHasher().verify(row.password_hash, parsed.data.password);
    if (!passwordValid) {
      await withTenant(row.clinic_id, async (tx) => {
        const nextAttempts = (row.failed_login_attempts ?? 0) + 1;
        const lockUntil = nextAttempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;
        await tx
          .update(users)
          .set({
            failedLoginAttempts: sql`${users.failedLoginAttempts} + 1`,
            ...(lockUntil ? { lockedUntil: lockUntil } : {}),
          })
          .where(and(eq(users.id, row.user_id), eq(users.clinicId, row.clinic_id)));
        await recordAuditEvent(tx, {
          clinicId: row.clinic_id,
          actorUserId: row.user_id,
          action: 'auth.login.failed',
          resourceType: 'user',
          resourceId: row.user_id,
          metadata: { locked: Boolean(lockUntil) },
          ipAddress: ip,
        });
      }).catch(() => undefined);
      return jsonError(401, 'INVALID_CREDENTIALS', 'Invalid clinic, email, or password.');
    }

    const { rawToken, tokenHash } = generateSessionToken();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + CLINIC_SESSION_TTL_MS);

    await withTenant(row.clinic_id, async (tx) => {
      if ((row.failed_login_attempts ?? 0) > 0 || row.locked_until) {
        await tx
          .update(users)
          .set({ failedLoginAttempts: 0, lockedUntil: null })
          .where(and(eq(users.id, row.user_id), eq(users.clinicId, row.clinic_id)));
      }
      await tx.insert(sessions).values({
        clinicId: row.clinic_id,
        userId: row.user_id,
        tokenHash,
        ipAddress: ip,
        userAgent: (request.headers.get('user-agent') ?? '').slice(0, 255) || null,
        expiresAt,
      });

      await recordAuditEvent(tx, {
        clinicId: row.clinic_id,
        actorUserId: row.user_id,
        action: 'auth.login.succeeded',
        resourceType: 'session',
        metadata: { totpEnabled: row.totp_enabled },
        ipAddress: ip,
      });
    });

    const isProduction = process.env.NODE_ENV === 'production';
    const res = NextResponse.json(
      {
        authenticated: true,
        totpRequired: row.totp_enabled,
      },
      { status: 200 },
    );

    res.cookies.set(
      CLINIC_SESSION_COOKIE_NAME,
      rawToken,
      buildSessionCookieOptions({ ttlMs: CLINIC_SESSION_TTL_MS, isProduction }),
    );
    return withSecurityHeaders(res);
  } catch (err) {
    console.error('[auth/login] unexpected error', err instanceof Error ? err.message : 'unknown');
    return jsonError(500, 'LOGIN_ERROR', 'Unable to process login request.');
  }
}
