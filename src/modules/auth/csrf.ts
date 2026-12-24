import crypto from 'node:crypto';
import { timingSafeEqualHex } from './password';

export const CSRF_COOKIE_NAME = '__dental_csrf';
export const CSRF_HEADER_NAME = 'x-csrf-token';
const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function isStateChangingMethod(method: string): boolean {
  return STATE_CHANGING_METHODS.has(method.toUpperCase());
}

/**
 * Generates an HMAC-SHA256 signed CSRF token bound to a secret key.
 * Format: `<nonce_hex>.<hmac_hex>`
 */
export function generateCsrfToken(secret: string): string {
  if (!secret || secret.length < 16) {
    throw new Error('CSRF secret must be at least 16 characters.');
  }
  const nonce = crypto.randomBytes(24).toString('hex');
  const sig = crypto.createHmac('sha256', secret).update(nonce, 'utf8').digest('hex');
  return `${nonce}.${sig}`;
}

/**
 * Validates that the header CSRF token matches the cookie CSRF token AND
 * carries a valid HMAC-SHA256 signature from `secret` (constant-time).
 */
export function verifyCsrfToken(params: {
  cookieToken: string | null;
  headerToken: string | null;
  secret: string;
}): boolean {
  const { cookieToken, headerToken, secret } = params;
  if (!cookieToken || !headerToken || !secret || secret.length < 16) return false;
  if (!timingSafeEqualHex(cookieToken, headerToken)) return false;

  const parts = headerToken.split('.');
  if (parts.length !== 2) return false;
  const [nonce, sig] = parts;
  if (!nonce || !sig) return false;

  const expectedSig = crypto.createHmac('sha256', secret).update(nonce, 'utf8').digest('hex');
  return timingSafeEqualHex(sig, expectedSig);
}

/**
 * Validates `Origin` (or fallback `Referer`) against an explicit allowlist.
 * Fails closed when neither header is present on state-changing requests.
 */
export function validateRequestOrigin(params: {
  originHeader: string | null;
  refererHeader: string | null;
  allowedOrigins: readonly string[];
}): boolean {
  const normalizedAllowed = new Set(
    params.allowedOrigins.map((o) => {
      try {
        return new URL(o).origin;
      } catch {
        return o.replace(/\/+$/, '');
      }
    }),
  );

  if (params.originHeader) {
    try {
      return normalizedAllowed.has(new URL(params.originHeader).origin);
    } catch {
      return false;
    }
  }

  if (params.refererHeader) {
    try {
      return normalizedAllowed.has(new URL(params.refererHeader).origin);
    } catch {
      return false;
    }
  }

  return false;
}
