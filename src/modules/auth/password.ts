/**
 * Argon2id Password Hashing Foundation (NOT yet wired to HTTP login routes).
 *
 * OWASP recommended baseline for Argon2id:
 * - memoryCost: 19456 KiB (19 MiB)
 * - timeCost: 2 iterations
 * - parallelism: 1
 *
 * Install `argon2` (`npm install argon2`) when implementing Phase 3 auth routes.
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

/**
 * Validates that a candidate hash looks like an Argon2id encoded string
 * before persisting to `users.password_hash`.
 */
export function assertArgon2idHash(hash: string): void {
  if (!hash.startsWith('$argon2id$')) {
    throw new Error('Only Argon2id password hashes ($argon2id$...) are permitted.');
  }
}
