import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  clinicalRecordVersions,
  clinicalRecords,
  odontogramEntries,
  patients,
  prescriptions,
  treatmentPlans,
  treatmentSessions,
} from '@/db/schema';
import { withTenant } from '@/db/tenant';
import { DomainError } from '@/lib/errors';
import { recordAuditEvent } from '@/modules/audit/logger';
import { AuthorizationError, type AuthenticatedClinicPrincipal } from '@/modules/auth/guards';

/**
 * FDI (ISO 3950) Standardized Dental Notation:
 * Adult permanent teeth: 11-18, 21-28, 31-38, 41-48
 * Pediatric primary teeth: 51-55, 61-65, 71-75, 81-85
 */
export function isValidFdiToothNumber(fdi: number): boolean {
  if (!Number.isInteger(fdi)) return false;
  const adult =
    (fdi >= 11 && fdi <= 18) ||
    (fdi >= 21 && fdi <= 28) ||
    (fdi >= 31 && fdi <= 38) ||
    (fdi >= 41 && fdi <= 48);
  const pediatric =
    (fdi >= 51 && fdi <= 55) ||
    (fdi >= 61 && fdi <= 65) ||
    (fdi >= 71 && fdi <= 75) ||
    (fdi >= 81 && fdi <= 85);
  return adult || pediatric;
}

export function requireDentistRole(principal: AuthenticatedClinicPrincipal): void {
  if (!principal.roles.includes('dentist') && !principal.roles.includes('clinic_admin')) {
    throw new AuthorizationError(
      403,
      'DENTIST_AUTHORIZATION_REQUIRED',
      'Only an authorized dentist may perform this clinical action.',
    );
  }
}

export const createClinicalRecordSchema = z.object({
  patientId: z.string().uuid(),
  recordType: z.enum(['history', 'allergy', 'exam', 'note']),
  payloadEncrypted: z.string().min(1).max(20_000),
  changeReason: z.string().trim().min(2).max(300).default('initial_entry'),
});

export const appendClinicalVersionSchema = z.object({
  payloadEncrypted: z.string().min(1).max(20_000),
  changeReason: z.string().trim().min(2).max(300),
});

export const createOdontogramEntrySchema = z.object({
  patientId: z.string().uuid(),
  toothNumberFdi: z.number().int().refine(isValidFdiToothNumber, {
    message: 'Must be a valid FDI (ISO 3950) adult or pediatric tooth number.',
  }),
  surface: z.enum(['mesial', 'distal', 'occlusal', 'buccal', 'lingual', 'incisal', 'full']).optional(),
  condition: z.enum([
    'healthy',
    'caries',
    'filled',
    'crown',
    'missing',
    'root_canal',
    'planned_treatment',
    'completed_treatment',
    'extraction_planned',
    'watch',
  ]),
  notes: z.string().trim().max(500).optional(),
});

export const createTreatmentPlanSchema = z.object({
  patientId: z.string().uuid(),
  title: z.string().trim().min(2).max(160),
  estimatedTotalDzd: z.union([z.number().int().nonnegative(), z.string().regex(/^\d+$/)]).transform((v) => BigInt(v)),
});

export const createPrescriptionSchema = z.object({
  patientId: z.string().uuid(),
  items: z
    .array(
      z.object({
        medication: z.string().trim().min(1).max(160),
        dosage: z.string().trim().min(1).max(120),
        frequency: z.string().trim().min(1).max(120),
        duration: z.string().trim().min(1).max(120),
      }),
    )
    .min(1)
    .max(20),
});

export async function createClinicalRecord(
  principal: AuthenticatedClinicPrincipal,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  requireDentistRole(principal);
  const input = createClinicalRecordSchema.parse(rawInput);

  return withTenant(principal.clinicId, async (tx) => {
    const [patient] = await tx
      .select({ id: patients.id })
      .from(patients)
      .where(and(eq(patients.id, input.patientId), eq(patients.clinicId, principal.clinicId)))
      .limit(1);
    if (!patient) throw new DomainError(404, 'PATIENT_NOT_FOUND', 'Patient not found.');

    const [record] = await tx
      .insert(clinicalRecords)
      .values({
        clinicId: principal.clinicId,
        patientId: input.patientId,
        recordType: input.recordType,
        currentVersion: 1,
        authorId: principal.userId,
      })
      .returning();

    if (!record) throw new DomainError(500, 'RECORD_CREATE_FAILED', 'Failed to create clinical record.');

    await tx.insert(clinicalRecordVersions).values({
      clinicId: principal.clinicId,
      recordId: record.id,
      versionNumber: 1,
      payloadEncrypted: input.payloadEncrypted,
      editedBy: principal.userId,
      changeReason: input.changeReason,
    });

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'clinical.record.created',
      resourceType: 'clinical_record',
      resourceId: record.id,
      // Privacy: NEVER log clinical free text or medical history in audit metadata.
      metadata: { recordType: input.recordType, version: 1 },
      ipAddress: ipAddress ?? null,
    });

    return record;
  });
}

export async function appendClinicalRecordVersion(
  principal: AuthenticatedClinicPrincipal,
  recordId: string,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  requireDentistRole(principal);
  const id = z.string().uuid().parse(recordId);
  const input = appendClinicalVersionSchema.parse(rawInput);

  return withTenant(principal.clinicId, async (tx) => {
    const [existing] = await tx
      .select()
      .from(clinicalRecords)
      .where(and(eq(clinicalRecords.id, id), eq(clinicalRecords.clinicId, principal.clinicId)))
      .limit(1);
    if (!existing) throw new DomainError(404, 'RECORD_NOT_FOUND', 'Clinical record not found.');

    const nextVersion = existing.currentVersion + 1;
    await tx.insert(clinicalRecordVersions).values({
      clinicId: principal.clinicId,
      recordId: id,
      versionNumber: nextVersion,
      payloadEncrypted: input.payloadEncrypted,
      editedBy: principal.userId,
      changeReason: input.changeReason,
    });

    await tx
      .update(clinicalRecords)
      .set({ currentVersion: nextVersion })
      .where(and(eq(clinicalRecords.id, id), eq(clinicalRecords.clinicId, principal.clinicId)));

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'clinical.record.version_appended',
      resourceType: 'clinical_record',
      resourceId: id,
      metadata: { version: nextVersion },
      ipAddress: ipAddress ?? null,
    });

    return { recordId: id, versionNumber: nextVersion };
  });
}

export async function addOdontogramEntry(
  principal: AuthenticatedClinicPrincipal,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  requireDentistRole(principal);
  const input = createOdontogramEntrySchema.parse(rawInput);

  return withTenant(principal.clinicId, async (tx) => {
    const [patient] = await tx
      .select({ id: patients.id })
      .from(patients)
      .where(and(eq(patients.id, input.patientId), eq(patients.clinicId, principal.clinicId)))
      .limit(1);
    if (!patient) throw new DomainError(404, 'PATIENT_NOT_FOUND', 'Patient not found.');

    // Append-only versioned entry: never silently overwrites historical tooth states.
    const [entry] = await tx
      .insert(odontogramEntries)
      .values({
        clinicId: principal.clinicId,
        patientId: input.patientId,
        toothNumberFdi: input.toothNumberFdi,
        surface: input.surface ?? null,
        condition: input.condition,
        notes: input.notes ?? null,
        recordedBy: principal.userId,
      })
      .returning();

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'odontogram.entry.recorded',
      resourceType: 'odontogram_entry',
      resourceId: entry?.id ?? null,
      metadata: { toothNumberFdi: input.toothNumberFdi, condition: input.condition },
      ipAddress: ipAddress ?? null,
    });

    return entry;
  });
}

export async function listPatientOdontogramHistory(
  principal: AuthenticatedClinicPrincipal,
  patientId: string,
) {
  requireDentistRole(principal);
  const id = z.string().uuid().parse(patientId);

  return withTenant(principal.clinicId, async (tx) =>
    tx
      .select()
      .from(odontogramEntries)
      .where(and(eq(odontogramEntries.clinicId, principal.clinicId), eq(odontogramEntries.patientId, id)))
      .orderBy(desc(odontogramEntries.recordedAt))
      .limit(500),
  );
}

export async function createTreatmentPlan(
  principal: AuthenticatedClinicPrincipal,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  requireDentistRole(principal);
  const input = createTreatmentPlanSchema.parse(rawInput);

  return withTenant(principal.clinicId, async (tx) => {
    const [plan] = await tx
      .insert(treatmentPlans)
      .values({
        clinicId: principal.clinicId,
        patientId: input.patientId,
        doctorId: principal.userId,
        title: input.title,
        status: 'draft',
        estimatedTotalDzd: input.estimatedTotalDzd,
      })
      .returning();

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'treatment_plan.created',
      resourceType: 'treatment_plan',
      resourceId: plan?.id ?? null,
      metadata: { estimatedTotalDzd: input.estimatedTotalDzd.toString() },
      ipAddress: ipAddress ?? null,
    });

    return plan ? { ...plan, estimatedTotalDzd: plan.estimatedTotalDzd.toString() } : null;
  });
}

export async function recordTreatmentSession(
  principal: AuthenticatedClinicPrincipal,
  planId: string,
  summary: string,
) {
  requireDentistRole(principal);
  const id = z.string().uuid().parse(planId);
  const cleanSummary = z.string().trim().min(2).max(1000).parse(summary);

  return withTenant(principal.clinicId, async (tx) => {
    const [session] = await tx
      .insert(treatmentSessions)
      .values({
        clinicId: principal.clinicId,
        planId: id,
        doctorId: principal.userId,
        summary: cleanSummary,
      })
      .returning();
    return session;
  });
}

export async function createPrescriptionDraft(
  principal: AuthenticatedClinicPrincipal,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  requireDentistRole(principal);
  const input = createPrescriptionSchema.parse(rawInput);

  return withTenant(principal.clinicId, async (tx) => {
    const [rx] = await tx
      .insert(prescriptions)
      .values({
        clinicId: principal.clinicId,
        patientId: input.patientId,
        doctorId: principal.userId,
        itemsJson: input.items,
        approvedByDoctorAt: null,
      })
      .returning();

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'prescription.draft_created',
      resourceType: 'prescription',
      resourceId: rx?.id ?? null,
      // Privacy: never log medication details in audit trail.
      metadata: { itemCount: input.items.length },
      ipAddress: ipAddress ?? null,
    });

    return rx;
  });
}

/**
 * Only an explicitly authorized dentist can approve and finalize a prescription.
 */
export async function approvePrescription(
  principal: AuthenticatedClinicPrincipal,
  prescriptionId: string,
  ipAddress?: string | null,
) {
  requireDentistRole(principal);
  const id = z.string().uuid().parse(prescriptionId);

  return withTenant(principal.clinicId, async (tx) => {
    const [existing] = await tx
      .select()
      .from(prescriptions)
      .where(and(eq(prescriptions.id, id), eq(prescriptions.clinicId, principal.clinicId)))
      .limit(1);

    if (!existing) throw new DomainError(404, 'PRESCRIPTION_NOT_FOUND', 'Prescription not found.');
    if (existing.approvedByDoctorAt) {
      throw new DomainError(409, 'PRESCRIPTION_ALREADY_APPROVED', 'Prescription is already finalized.');
    }

    const now = new Date();
    const [updated] = await tx
      .update(prescriptions)
      .set({ approvedByDoctorAt: now })
      .where(and(eq(prescriptions.id, id), eq(prescriptions.clinicId, principal.clinicId)))
      .returning();

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'prescription.approved',
      resourceType: 'prescription',
      resourceId: id,
      metadata: { approvedAt: now.toISOString() },
      ipAddress: ipAddress ?? null,
    });

    return updated;
  });
}

export async function listPrescriptions(
  principal: AuthenticatedClinicPrincipal,
  patientId?: string,
) {
  requireDentistRole(principal);
  const validPatientId = patientId ? z.string().uuid().parse(patientId) : null;

  return withTenant(principal.clinicId, async (tx) => {
    const cond = validPatientId
      ? and(eq(prescriptions.clinicId, principal.clinicId), eq(prescriptions.patientId, validPatientId))
      : eq(prescriptions.clinicId, principal.clinicId);

    return tx
      .select()
      .from(prescriptions)
      .where(cond)
      .orderBy(desc(prescriptions.createdAt))
      .limit(100);
  });
}
