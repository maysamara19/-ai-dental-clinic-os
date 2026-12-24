import crypto from 'node:crypto';
import { z } from 'zod';

export const ARGON2ID_CONFIG = {
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

export interface PasswordHasher {
  hash(plainPassword: string): Promise<string>;
  verify(passwordHash: string, plainPassword: string): Promise<boolean>;
}

interface Argon2Module {
  argon2id: number;
  hash(
    password: string,
    options: { type: number; memoryCost: number; timeCost: number; parallelism: number },
  ): Promise<string>;
  verify(hash: string, password: string): Promise<boolean>;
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

export function assertArgon2idHash(hash: string): void {
  if (!hash.startsWith('$argon2id$')) {
    throw new Error('Only Argon2id password hashes ($argon2id$...) are permitted.');
  }
}

export class Argon2idPasswordHasher implements PasswordHasher {
  private async loadArgon2(): Promise<Argon2Module> {
    try {
      const raw = (await import('argon2')) as unknown as Partial<Argon2Module> & {
        default?: Partial<Argon2Module>;
      };
      const candidate = typeof raw.verify === 'function' ? raw : raw.default;
      if (
        !candidate ||
        typeof candidate.verify !== 'function' ||
        typeof candidate.hash !== 'function' ||
        typeof candidate.argon2id !== 'number'
      ) {
        throw new Error('Invalid argon2 exports.');
      }
      return candidate as Argon2Module;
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

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length || a.length === 0) {
    return false;
  }
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
