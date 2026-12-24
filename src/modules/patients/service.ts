import crypto from 'node:crypto';
import { and, asc, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { auditLogs, patientConsents, patients } from '@/db/schema';
import { withTenant } from '@/db/tenant';
import { DomainError } from '@/lib/errors';
import {
  buildPageMeta,
  computeOffset,
  paginationQuerySchema,
  resolveSortColumn,
} from '@/lib/pagination';
import { recordAuditEvent } from '@/modules/audit/logger';
import {
  requirePatientArchiveAccess,
  requirePatientReadAccess,
  requirePatientWriteAccess,
} from '@/modules/auth/clinic-access';
import type { AuthenticatedClinicPrincipal } from '@/modules/auth/guards';
import { incrementUsageCounterAtomic } from '@/modules/subscriptions/lifecycle';

export const patientListQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['active', 'archived', 'all']).default('active'),
  consentStatus: z.enum(['pending', 'granted', 'revoked']).optional(),
});

export const createPatientSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  phoneE164: z.string().trim().max(24).nullable().optional(),
  email: z.string().trim().email().max(255).nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  emergencyContactName: z.string().trim().max(160).nullable().optional(),
  emergencyContactPhone: z.string().trim().max(24).nullable().optional(),
  consentStatus: z.enum(['pending', 'granted', 'revoked']).default('pending'),
  preferredLocale: z.enum(['ar', 'fr', 'en']).default('ar'),
});

export const updatePatientSchema = createPatientSchema.partial().extend({
  archived: z.boolean().optional(),
});

function computeDuplicateHash(clinicId: string, fullName: string, phone: string | null | undefined): string {
  const normalized = `${clinicId}|${fullName.trim().toLowerCase()}|${(phone ?? '').replace(/\s+/g, '')}`;
  return crypto.createHash('sha256').update(normalized, 'utf8').digest('hex');
}

export async function listPatients(
  principal: AuthenticatedClinicPrincipal,
  rawQuery: Record<string, string | undefined>,
) {
  requirePatientReadAccess(principal);
  const query = patientListQuerySchema.parse(rawQuery);
  const offset = computeOffset(query.page, query.pageSize);

  return withTenant(principal.clinicId, async (tx) => {
    const conditions = [eq(patients.clinicId, principal.clinicId)];
    if (query.status === 'active') conditions.push(eq(patients.archived, false));
    if (query.status === 'archived') conditions.push(eq(patients.archived, true));
    if (query.consentStatus) conditions.push(eq(patients.consentStatus, query.consentStatus));
    if (query.search) {
      const pattern = `%${query.search}%`;
      conditions.push(
        or(
          ilike(patients.fullName, pattern),
          ilike(patients.phoneE164, pattern),
          ilike(patients.email, pattern),
        )!,
      );
    }

    const sortCol = resolveSortColumn(
      {
        createdAt: patients.createdAt,
        fullName: patients.fullName,
        updatedAt: patients.updatedAt,
      },
      query.sortBy,
      'createdAt',
    );
    const orderExpr = query.sortDir === 'asc' ? asc(sortCol) : desc(sortCol);

    const [countRow] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(patients)
      .where(and(...conditions));

    const items = await tx
      .select({
        id: patients.id,
        fullName: patients.fullName,
        birthDate: patients.birthDate,
        phoneE164: patients.phoneE164,
        email: patients.email,
        address: patients.address,
        emergencyContactName: patients.emergencyContactName,
        emergencyContactPhone: patients.emergencyContactPhone,
        consentStatus: patients.consentStatus,
        preferredLocale: patients.preferredLocale,
        archived: patients.archived,
        createdAt: patients.createdAt,
        updatedAt: patients.updatedAt,
      })
      .from(patients)
      .where(and(...conditions))
      .orderBy(orderExpr)
      .limit(query.pageSize)
      .offset(offset);

    return {
      items,
      meta: buildPageMeta(countRow?.count ?? 0, query.page, query.pageSize),
    };
  });
}

export async function getPatientById(
  principal: AuthenticatedClinicPrincipal,
  patientId: string,
) {
  requirePatientReadAccess(principal);
  const id = z.string().uuid().parse(patientId);

  return withTenant(principal.clinicId, async (tx) => {
    const [patient] = await tx
      .select({
        id: patients.id,
        fullName: patients.fullName,
        birthDate: patients.birthDate,
        phoneE164: patients.phoneE164,
        email: patients.email,
        address: patients.address,
        emergencyContactName: patients.emergencyContactName,
        emergencyContactPhone: patients.emergencyContactPhone,
        consentStatus: patients.consentStatus,
        preferredLocale: patients.preferredLocale,
        archived: patients.archived,
        createdAt: patients.createdAt,
        updatedAt: patients.updatedAt,
      })
      .from(patients)
      .where(and(eq(patients.id, id), eq(patients.clinicId, principal.clinicId)))
      .limit(1);

    if (!patient) {
      throw new DomainError(404, 'PATIENT_NOT_FOUND', 'Patient not found.');
    }

    const consents = await tx
      .select({
        id: patientConsents.id,
        purpose: patientConsents.purpose,
        channel: patientConsents.channel,
        granted: patientConsents.granted,
        recordedAt: patientConsents.recordedAt,
        revokedAt: patientConsents.revokedAt,
      })
      .from(patientConsents)
      .where(and(eq(patientConsents.clinicId, principal.clinicId), eq(patientConsents.patientId, id)))
      .orderBy(desc(patientConsents.recordedAt))
      .limit(20);

    const history = await tx
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        actorUserId: auditLogs.actorUserId,
        occurredAt: auditLogs.occurredAt,
      })
      .from(auditLogs)
      .where(
        and(
          eq(auditLogs.clinicId, principal.clinicId),
          eq(auditLogs.resourceType, 'patient'),
          eq(auditLogs.resourceId, id),
        ),
      )
      .orderBy(desc(auditLogs.occurredAt))
      .limit(20);

    return { patient, consents, administrativeHistory: history };
  });
}

export async function createPatient(
  principal: AuthenticatedClinicPrincipal,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  requirePatientWriteAccess(principal);
  const input = createPatientSchema.parse(rawInput);

  return withTenant(principal.clinicId, async (tx) => {
    const duplicateHash = computeDuplicateHash(principal.clinicId, input.fullName, input.phoneE164);

    const [created] = await tx
      .insert(patients)
      .values({
        clinicId: principal.clinicId,
        fullName: input.fullName,
        birthDate: input.birthDate ?? null,
        phoneE164: input.phoneE164 ?? null,
        email: input.email ? input.email.toLowerCase() : null,
        address: input.address ?? null,
        emergencyContactName: input.emergencyContactName ?? null,
        emergencyContactPhone: input.emergencyContactPhone ?? null,
        consentStatus: input.consentStatus,
        preferredLocale: input.preferredLocale,
        duplicateHash,
        archived: false,
      })
      .returning({
        id: patients.id,
        fullName: patients.fullName,
        birthDate: patients.birthDate,
        phoneE164: patients.phoneE164,
        email: patients.email,
        address: patients.address,
        emergencyContactName: patients.emergencyContactName,
        emergencyContactPhone: patients.emergencyContactPhone,
        consentStatus: patients.consentStatus,
        preferredLocale: patients.preferredLocale,
        archived: patients.archived,
        createdAt: patients.createdAt,
        updatedAt: patients.updatedAt,
      });

    if (created && input.consentStatus === 'granted') {
      await tx.insert(patientConsents).values({
        clinicId: principal.clinicId,
        patientId: created.id,
        purpose: 'care',
        channel: 'staff',
        granted: true,
      });
    }

    await incrementUsageCounterAtomic(tx, principal.clinicId, 'patients_count', 1);

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'patient.created',
      resourceType: 'patient',
      resourceId: created?.id ?? null,
      // Privacy: never log patient PII or clinical free text in audit metadata.
      metadata: { consentStatus: input.consentStatus },
      ipAddress: ipAddress ?? null,
    });

    return created;
  });
}

export async function updatePatient(
  principal: AuthenticatedClinicPrincipal,
  patientId: string,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  requirePatientWriteAccess(principal);
  const id = z.string().uuid().parse(patientId);
  const input = updatePatientSchema.parse(rawInput);

  if (input.archived !== undefined) {
    requirePatientArchiveAccess(principal);
  }

  return withTenant(principal.clinicId, async (tx) => {
    const [existing] = await tx
      .select({ id: patients.id, fullName: patients.fullName, phoneE164: patients.phoneE164 })
      .from(patients)
      .where(and(eq(patients.id, id), eq(patients.clinicId, principal.clinicId)))
      .limit(1);

    if (!existing) {
      throw new DomainError(404, 'PATIENT_NOT_FOUND', 'Patient not found.');
    }

    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (input.fullName !== undefined) patch.fullName = input.fullName;
    if (input.birthDate !== undefined) patch.birthDate = input.birthDate;
    if (input.phoneE164 !== undefined) patch.phoneE164 = input.phoneE164;
    if (input.email !== undefined) patch.email = input.email ? input.email.toLowerCase() : null;
    if (input.address !== undefined) patch.address = input.address;
    if (input.emergencyContactName !== undefined) patch.emergencyContactName = input.emergencyContactName;
    if (input.emergencyContactPhone !== undefined) patch.emergencyContactPhone = input.emergencyContactPhone;
    if (input.consentStatus !== undefined) patch.consentStatus = input.consentStatus;
    if (input.preferredLocale !== undefined) patch.preferredLocale = input.preferredLocale;
    if (input.archived !== undefined) patch.archived = input.archived;
    if (input.fullName !== undefined || input.phoneE164 !== undefined) {
      patch.duplicateHash = computeDuplicateHash(
        principal.clinicId,
        input.fullName ?? existing.fullName,
        input.phoneE164 !== undefined ? input.phoneE164 : existing.phoneE164,
      );
    }

    const [updated] = await tx
      .update(patients)
      .set(patch)
      .where(and(eq(patients.id, id), eq(patients.clinicId, principal.clinicId)))
      .returning({
        id: patients.id,
        fullName: patients.fullName,
        birthDate: patients.birthDate,
        phoneE164: patients.phoneE164,
        email: patients.email,
        address: patients.address,
        emergencyContactName: patients.emergencyContactName,
        emergencyContactPhone: patients.emergencyContactPhone,
        consentStatus: patients.consentStatus,
        preferredLocale: patients.preferredLocale,
        archived: patients.archived,
        createdAt: patients.createdAt,
        updatedAt: patients.updatedAt,
      });

    if (input.consentStatus === 'granted' || input.consentStatus === 'revoked') {
      await tx.insert(patientConsents).values({
        clinicId: principal.clinicId,
        patientId: id,
        purpose: 'care',
        channel: 'staff',
        granted: input.consentStatus === 'granted',
        revokedAt: input.consentStatus === 'revoked' ? new Date() : null,
      });
    }

    const action =
      input.archived === true
        ? 'patient.archived'
        : input.archived === false
          ? 'patient.restored'
          : 'patient.updated';

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action,
      resourceType: 'patient',
      resourceId: id,
      metadata: { updatedFields: Object.keys(input) },
      ipAddress: ipAddress ?? null,
    });

    return updated;
  });
}
