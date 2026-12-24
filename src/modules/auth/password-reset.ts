import crypto from 'node:crypto';
import { timingSafeEqualHex } from './password';

export const DEFAULT_PASSWORD_RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes

export interface PasswordResetRecord {
  id: string;
  clinicId: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
}

/**
 * Provider-agnostic password reset delivery adapter.
 * No email provider is hard-coded; plug in a verified SMTP/API provider in production.
 */
export interface PasswordResetDeliveryAdapter {
  sendResetLink(params: { toEmail: string; resetToken: string; expiresAt: Date }): Promise<void>;
}

export class NoopPasswordResetDeliveryAdapter implements PasswordResetDeliveryAdapter {
  async sendResetLink(_params: { toEmail: string; resetToken: string; expiresAt: Date }): Promise<void> {
    // Intentionally does not log tokens or send unconfigured external emails.
  }
}

export function generatePasswordResetToken(
  ttlMs: number = DEFAULT_PASSWORD_RESET_TTL_MS,
  now: Date = new Date(),
): { rawToken: string; tokenHash: string; expiresAt: Date } {
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashPasswordResetToken(rawToken);
  return {
    rawToken,
    tokenHash,
    expiresAt: new Date(now.getTime() + ttlMs),
  };
}

export function hashPasswordResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(`pwd-reset:${rawToken}`, 'utf8').digest('hex');
}

export function verifyPasswordResetRecord(
  rawToken: string,
  record: PasswordResetRecord | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!record || !rawToken) return false;
  if (record.usedAt !== null) return false;
  if (record.expiresAt.getTime() <= now.getTime()) return false;
  return timingSafeEqualHex(hashPasswordResetToken(rawToken), record.tokenHash);
}
