import crypto from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { patientDocuments, patients } from '@/db/schema';
import { withTenant } from '@/db/tenant';
import { DomainError } from '@/lib/errors';
import { recordAuditEvent } from '@/modules/audit/logger';
import type { AuthenticatedClinicPrincipal } from '@/modules/auth/guards';

export const ALLOWED_DOCUMENT_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const MAX_DOCUMENT_BYTES = 15n * 1024n * 1024n; // 15 MiB

export const registerDocumentSchema = z.object({
  patientId: z.string().uuid(),
  mimeType: z.string().trim().toLowerCase(),
  byteSize: z.union([z.number().int().positive(), z.string().regex(/^\d+$/)]).transform((v) => BigInt(v)),
  sha256Checksum: z.string().regex(/^[a-fA-F0-9]{64}$/),
  docCategory: z.enum(['xray', 'consent', 'invoice', 'clinical', 'admin']),
});

/**
 * Generates a strictly tenant-scoped private object storage key.
 * Never trusts client-provided filenames or clinic IDs.
 */
export function buildPrivateStorageKey(clinicId: string, patientId: string, mimeType: string): string {
  const ext =
    mimeType === 'application/pdf'
      ? 'pdf'
      : mimeType === 'image/png'
        ? 'png'
        : mimeType === 'image/webp'
          ? 'webp'
          : 'jpg';
  return `clinics/${clinicId}/patients/${patientId}/${crypto.randomUUID()}.${ext}`;
}

export function validateDocumentUploadPolicy(mimeType: string, byteSize: bigint): void {
  if (!ALLOWED_DOCUMENT_MIMES.has(mimeType)) {
    throw new DomainError(400, 'UNSUPPORTED_MIME_TYPE', 'Unsupported document file type.');
  }
  if (byteSize <= 0n || byteSize > MAX_DOCUMENT_BYTES) {
    throw new DomainError(400, 'INVALID_FILE_SIZE', 'Document size exceeds the 15 MiB limit.');
  }
}

export async function registerPatientDocument(
  principal: AuthenticatedClinicPrincipal,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  const input = registerDocumentSchema.parse(rawInput);
  validateDocumentUploadPolicy(input.mimeType, input.byteSize);

  return withTenant(principal.clinicId, async (tx) => {
    const [patient] = await tx
      .select({ id: patients.id })
      .from(patients)
      .where(and(eq(patients.id, input.patientId), eq(patients.clinicId, principal.clinicId)))
      .limit(1);
    if (!patient) throw new DomainError(404, 'PATIENT_NOT_FOUND', 'Patient not found.');

    const storageKey = buildPrivateStorageKey(principal.clinicId, input.patientId, input.mimeType);

    const [doc] = await tx
      .insert(patientDocuments)
      .values({
        clinicId: principal.clinicId,
        patientId: input.patientId,
        storageKey,
        mimeType: input.mimeType,
        byteSize: input.byteSize,
        sha256Checksum: input.sha256Checksum.toLowerCase(),
        docCategory: input.docCategory,
        uploadedBy: principal.userId,
      })
      .returning();

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'document.registered',
      resourceType: 'patient_document',
      resourceId: doc?.id ?? null,
      metadata: {
        docCategory: input.docCategory,
        mimeType: input.mimeType,
        byteSize: input.byteSize.toString(),
      },
      ipAddress: ipAddress ?? null,
    });

    return doc ? { ...doc, byteSize: doc.byteSize.toString() } : null;
  });
}

export async function listPatientDocuments(
  principal: AuthenticatedClinicPrincipal,
  patientId: string,
) {
  const id = z.string().uuid().parse(patientId);
  return withTenant(principal.clinicId, async (tx) => {
    const rows = await tx
      .select({
        id: patientDocuments.id,
        docCategory: patientDocuments.docCategory,
        mimeType: patientDocuments.mimeType,
        byteSize: patientDocuments.byteSize,
        createdAt: patientDocuments.createdAt,
      })
      .from(patientDocuments)
      .where(and(eq(patientDocuments.clinicId, principal.clinicId), eq(patientDocuments.patientId, id)))
      .orderBy(desc(patientDocuments.createdAt))
      .limit(100);
    return rows.map((r) => ({ ...r, byteSize: r.byteSize.toString() }));
  });
}
