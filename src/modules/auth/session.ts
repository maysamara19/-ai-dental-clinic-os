import crypto from 'node:crypto';
import { timingSafeEqualHex } from './password';

export const CLINIC_SESSION_COOKIE_NAME = '__dental_session';
export const PLATFORM_SESSION_COOKIE_NAME = '__dental_platform_session';

export const CLINIC_SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
export const PLATFORM_SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours (shorter privileged TTL)

export interface SessionCookieOptions {
  httpOnly: true;
  secure: boolean;
  sameSite: 'lax' | 'strict';
  path: '/';
  maxAge: number;
  expires: Date;
}

/**
 * Cryptographic opaque session token helpers (zero external dependencies).
 * Only SHA-256 `tokenHash` is persisted in PostgreSQL `sessions.token_hash`.
 */
export function generateSessionToken(): { rawToken: string; tokenHash: string } {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashSessionToken(rawToken);
  return { rawToken, tokenHash };
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

export function verifySessionTokenHash(rawToken: string, storedHashHex: string): boolean {
  if (!rawToken || !storedHashHex) return false;
  const computed = hashSessionToken(rawToken);
  return timingSafeEqualHex(computed, storedHashHex);
}

export function isSessionActive(
  session: { expiresAt: Date; revokedAt: Date | null },
  now: Date = new Date(),
): boolean {
  return session.revokedAt === null && session.expiresAt.getTime() > now.getTime();
}

export function buildSessionCookieOptions(options: {
  ttlMs?: number;
  isProduction: boolean;
  sameSite?: 'lax' | 'strict';
  now?: Date;
}): SessionCookieOptions {
  const ttlMs = options.ttlMs ?? CLINIC_SESSION_TTL_MS;
  const now = options.now ?? new Date();
  return {
    httpOnly: true,
    secure: options.isProduction,
    sameSite: options.sameSite ?? 'lax',
    path: '/',
    maxAge: Math.floor(ttlMs / 1000),
    expires: new Date(now.getTime() + ttlMs),
  };
}

export function buildClearedCookieOptions(isProduction: boolean): SessionCookieOptions {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
    expires: new Date(0),
  };
}

/**
 * Rotates a session by generating a fresh opaque token and returning metadata
 * so callers can atomically revoke the old session ID and insert the new one.
 */
export function rotateSessionToken(
  ttlMs: number = CLINIC_SESSION_TTL_MS,
  now: Date = new Date(),
): { rawToken: string; tokenHash: string; expiresAt: Date } {
  const { rawToken, tokenHash } = generateSessionToken();
  return {
    rawToken,
    tokenHash,
    expiresAt: new Date(now.getTime() + ttlMs),
  };
}

/**
 * Extracts a single cookie value by name from an HTTP Cookie header.
 */
export function parseCookieHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === name) {
      const raw = pair.slice(idx + 1).trim();
      try {
        return decodeURIComponent(raw);
      } catch {
        return raw;
      }
    }
  }
  return null;
}
