import crypto from 'node:crypto';
import { z } from 'zod';

/**
 * Argon2id Password Hashing Service.
 *
 * OWASP recommended baseline for Argon2id:
 * - memoryCost: 19456 KiB (19 MiB)
 * - timeCost: 2 iterations
 * - parallelism: 1
 *
 * Uses the `argon2` package (`npm install argon2`) in Node.js runtimes.
 * Never store plaintext passwords or use weak hashes (MD5, SHA-1, plain SHA-256).
 */
export const ARGON2ID_CONFIG = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

export interface PasswordHasher {
  hash(plainPassword: string): Promise<string>;
  verify(passwordHash: string, plainPassword: string): Promise<boolean>;
}

export const passwordPolicySchema = z
  .string()
  .min(12, 'Password must be at least 12 characters long.')
  .max(128, 'Password must not exceed 128 characters.')
  .refine((v) => /[a-z]/.test(v), 'Password must include a lowercase letter.')
  .refine((v) => /[A-Z]/.test(v), 'Password must include an uppercase letter.')
  .refine((v) => /[0-9]/.test(v), 'Password must include a digit.');

export function validatePasswordStrength(plainPassword: string): { ok: true } | { ok: false; error: string } {
  const res = passwordPolicySchema.safeParse(plainPassword);
  if (res.success) return { ok: true };
  return { ok: false, error: res.error.issues[0]?.message ?? 'Invalid password.' };
}

/**
 * Validates that a candidate hash looks like an Argon2id encoded string
 * before persisting to `users.password_hash` or `platform_admins.password_hash`.
 */
export function assertArgon2idHash(hash: string): void {
  if (!hash.startsWith('$argon2id$')) {
    throw new Error('Only Argon2id password hashes ($argon2id$...) are permitted.');
  }
}

/**
 * Production Argon2id hasher backed by the `argon2` native module.
 * Lazily imports `argon2` so non-DB unit tests can run without native bindings.
 */
export class Argon2idPasswordHasher implements PasswordHasher {
  private async loadArgon2(): Promise<{
    argon2id: number;
    hash(password: string, options: { type: number; memoryCost: number; timeCost: number; parallelism: number }): Promise<string>;
    verify(hash: string, password: string): Promise<boolean>;
  }> {
    try {
      const specifier = 'argon2';
      const mod = await import(specifier);
      return mod as {
        argon2id: number;
        hash(password: string, options: { type: number; memoryCost: number; timeCost: number; parallelism: number }): Promise<string>;
        verify(hash: string, password: string): Promise<boolean>;
      };
    } catch {
      throw new Error(
        'The "argon2" package is required for live password hashing. Install it with: npm install argon2',
      );
    }
  }

  async hash(plainPassword: string): Promise<string> {
    const argon2 = await this.loadArgon2();
    const encoded = await argon2.hash(plainPassword, {
      type: argon2.argon2id,
      memoryCost: ARGON2ID_CONFIG.memoryCost,
      timeCost: ARGON2ID_CONFIG.timeCost,
      parallelism: ARGON2ID_CONFIG.parallelism,
    });
    assertArgon2idHash(encoded);
    return encoded;
  }

  async verify(passwordHash: string, plainPassword: string): Promise<boolean> {
    if (!passwordHash.startsWith('$argon2id$')) return false;
    const argon2 = await this.loadArgon2();
    try {
      return await argon2.verify(passwordHash, plainPassword);
    } catch {
      return false;
    }
  }
}

export function createDefaultPasswordHasher(): PasswordHasher {
  return new Argon2idPasswordHasher();
}

/**
 * Constant-time string comparison helper for tokens, digests, and codes.
 */
export function timingSafeEqualHex(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length || a.length === 0) {
    return false;
  }
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
