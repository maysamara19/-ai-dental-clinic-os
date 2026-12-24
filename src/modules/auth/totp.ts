import crypto from 'node:crypto';
import { timingSafeEqualHex } from './password';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const TOTP_PERIOD_SECONDS = 30;
const TOTP_DIGITS = 6;
const ENCRYPTION_ALGO = 'aes-256-gcm';

export function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

export function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/=+$/, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) {
      throw new Error('Invalid base32 character in TOTP secret.');
    }
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/**
 * Generates a 160-bit cryptographically random TOTP secret encoded in base32.
 */
export function generateTotpSecret(byteLength: number = 20): string {
  return base32Encode(crypto.randomBytes(byteLength));
}

export function buildOtpAuthUri(params: {
  issuer: string;
  accountLabel: string;
  secretBase32: string;
}): string {
  const label = `${encodeURIComponent(params.issuer)}:${encodeURIComponent(params.accountLabel)}`;
  const query = new URLSearchParams({
    secret: params.secretBase32,
    issuer: params.issuer,
    algorithm: 'SHA1',
    digits: String(TOTP_DIGITS),
    period: String(TOTP_PERIOD_SECONDS),
  });
  return `otpauth://totp/${label}?${query.toString()}`;
}

/**
 * Computes RFC 6238 TOTP 6-digit code for a given secret and unix timestamp.
 */
export function generateTotpCode(secretBase32: string, timestampMs: number = Date.now()): string {
  const key = base32Decode(secretBase32);
  const counter = Math.floor(timestampMs / 1000 / TOTP_PERIOD_SECONDS);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const binary =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);

  const otp = binary % 10 ** TOTP_DIGITS;
  return String(otp).padStart(TOTP_DIGITS, '0');
}

/**
 * Verifies a 6-digit TOTP code with ±`window` step drift tolerance and optional replay guard.
 * Returns the matched time step on success (so callers can persist `lastUsedStep` to block replay).
 */
export function verifyTotpCode(params: {
  secretBase32: string;
  code: string;
  timestampMs?: number;
  window?: number;
  lastUsedStep?: number | null;
}): { valid: true; step: number } | { valid: false } {
  if (!/^\d{6}$/.test(params.code)) return { valid: false };
  const nowMs = params.timestampMs ?? Date.now();
  const window = params.window ?? 1;
  const baseStep = Math.floor(nowMs / 1000 / TOTP_PERIOD_SECONDS);

  for (let delta = -window; delta <= window; delta += 1) {
    const step = baseStep + delta;
    if (params.lastUsedStep !== undefined && params.lastUsedStep !== null && step <= params.lastUsedStep) {
      continue;
    }
    const candidate = generateTotpCode(params.secretBase32, step * TOTP_PERIOD_SECONDS * 1000);
    if (timingSafeEqualHex(candidate, params.code)) {
      return { valid: true, step };
    }
  }
  return { valid: false };
}

function parseEncryptionKey(keyBase64: string): Buffer {
  const key = Buffer.from(keyBase64, 'base64');
  if (key.length !== 32) {
    throw new Error('ENCRYPTION_KEY_BASE64 must decode to exactly 32 bytes for AES-256-GCM.');
  }
  return key;
}

/**
 * Encrypts a TOTP secret using AES-256-GCM.
 * Format: `v1:<iv_base64>:<tag_base64>:<ciphertext_base64>`
 */
export function encryptTotpSecret(secretBase32: string, keyBase64: string): string {
  const key = parseEncryptionKey(keyBase64);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ENCRYPTION_ALGO, key, iv);
  const ciphertext = Buffer.concat([cipher.update(secretBase32, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}:${tag.toString('base64')}:${ciphertext.toString('base64')}`;
}

export function decryptTotpSecret(encryptedPayload: string, keyBase64: string): string {
  const parts = encryptedPayload.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('Malformed encrypted TOTP secret payload.');
  }
  const key = parseEncryptionKey(keyBase64);
  const iv = Buffer.from(parts[1]!, 'base64');
  const tag = Buffer.from(parts[2]!, 'base64');
  const ciphertext = Buffer.from(parts[3]!, 'base64');

  const decipher = crypto.createDecipheriv(ENCRYPTION_ALGO, key, iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plain.toString('utf8');
}

/**
 * Recovery codes: human-typable uppercase hex groups, stored ONLY as SHA-256 hashes.
 */
export function generateRecoveryCodes(count: number = 8): {
  plainCodes: string[];
  hashedCodes: string[];
} {
  const plainCodes: string[] = [];
  const hashedCodes: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const raw = crypto.randomBytes(5).toString('hex').toUpperCase();
    const formatted = `${raw.slice(0, 5)}-${raw.slice(5)}`;
    plainCodes.push(formatted);
    hashedCodes.push(hashRecoveryCode(formatted));
  }
  return { plainCodes, hashedCodes };
}

export function hashRecoveryCode(code: string): string {
  const normalized = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return crypto.createHash('sha256').update(`recovery:${normalized}`, 'utf8').digest('hex');
}

/**
 * Verifies a single-use recovery code against unused stored hashes.
 * Returns the remaining unused hashes if valid so callers can persist consumption atomically.
 */
export function verifyAndConsumeRecoveryCode(
  code: string,
  storedHashes: readonly string[],
): { valid: true; remainingHashes: string[] } | { valid: false } {
  const candidateHash = hashRecoveryCode(code);
  const matchIdx = storedHashes.findIndex((h) => timingSafeEqualHex(h, candidateHash));
  if (matchIdx === -1) return { valid: false };
  return {
    valid: true,
    remainingHashes: storedHashes.filter((_, idx) => idx !== matchIdx),
  };
}
