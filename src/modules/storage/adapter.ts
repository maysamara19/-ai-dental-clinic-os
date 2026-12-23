import crypto from 'node:crypto';
import { z } from 'zod';

/**
 * Private Object Storage Security Utilities.
 * Enforces tenant-scoped keys, MIME allow-lists, and byte-size caps.
 * Never expose public URLs for sensitive medical documents or radiographs.
 */

export const ALLOWED_DOCUMENT_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/dicom',
]);

export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024; // 20 MiB

const docKeyInputSchema = z.object({
  clinicId: z.string().uuid(),
  category: z.enum(['xray', 'consent', 'invoice', 'clinical', 'admin']),
  mimeType: z.string().min(1),
  byteSize: z.number().int().positive(),
});

const MIME_TO_EXT: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/dicom': 'dcm',
};

export function validateAndBuildStorageKey(input: z.infer<typeof docKeyInputSchema>): string {
  const valid = docKeyInputSchema.parse(input);
  if (!ALLOWED_DOCUMENT_MIMES.has(valid.mimeType)) {
    throw new Error(`Unsupported document MIME type: ${valid.mimeType}`);
  }
  if (valid.byteSize > MAX_DOCUMENT_BYTES) {
    throw new Error(`File exceeds maximum allowed size of ${MAX_DOCUMENT_BYTES} bytes`);
  }
  const ext = MIME_TO_EXT[valid.mimeType] ?? 'bin';
  return `clinics/${valid.clinicId}/${valid.category}/${crypto.randomUUID()}.${ext}`;
}
