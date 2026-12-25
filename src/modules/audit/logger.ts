import { z } from 'zod';
import { auditLogs } from '@/db/schema';
import type { TenantTransaction } from '@/db/tenant';

const FORBIDDEN_METADATA_KEYS = new Set([
  'password',
  'password_hash',
  'passwordHash',
  'token',
  'token_hash',
  'tokenHash',
  'secret',
  'totp_secret',
  'totpSecret',
  'totp_secret_encrypted',
  'recovery_code',
  'recoveryCode',
  'recovery_codes',
  'recoveryCodes',
  'recovery_code_hash',
  'reset_token',
  'resetToken',
  'csrf_token',
  'csrfToken',
  'api_key',
  'apiKey',
  'authorization',
  'cookie',
  'medical_history',
  'prescription',
]);

export function sanitizeMetadata(input: unknown): Record<string, unknown> {
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    return {};
  }
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (FORBIDDEN_METADATA_KEYS.has(key)) {
      clean[key] = '[REDACTED]';
    } else if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      clean[key] = sanitizeMetadata(value);
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

const auditEntrySchema = z.object({
  clinicId: z.string().uuid(),
  actorUserId: z.string().uuid().nullable().optional(),
  action: z.string().min(1).max(120),
  resourceType: z.string().min(1).max(80),
  resourceId: z.string().max(120).nullable().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  ipAddress: z.string().max(64).nullable().optional(),
});

export type AuditEntryInput = z.infer<typeof auditEntrySchema>;

/**
 * Inserts an append-only audit log row inside an active tenant transaction.
 * Automatically redacts sensitive keys from `metadata`.
 */
export async function recordAuditEvent(
  tx: TenantTransaction,
  input: AuditEntryInput,
): Promise<void> {
  const valid = auditEntrySchema.parse(input);
  await tx.insert(auditLogs).values({
    clinicId: valid.clinicId,
    actorUserId: valid.actorUserId ?? null,
    action: valid.action,
    resourceType: valid.resourceType,
    resourceId: valid.resourceId ?? null,
    metadata: sanitizeMetadata(valid.metadata ?? {}),
    ipAddress: valid.ipAddress ?? null,
  });
}
