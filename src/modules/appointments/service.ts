import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { appointmentEvents, appointments, patients, roles, userRoles, users } from '@/db/schema';
import { withTenant } from '@/db/tenant';
import { DomainError } from '@/lib/errors';
import { buildPageMeta, computeOffset, paginationQuerySchema } from '@/lib/pagination';
import { recordAuditEvent } from '@/modules/audit/logger';
import { requireAppointmentAccess } from '@/modules/auth/clinic-access';
import type { AuthenticatedClinicPrincipal } from '@/modules/auth/guards';
import { incrementUsageCounterAtomic } from '@/modules/subscriptions/lifecycle';

export const APPOINTMENT_STATUSES = [
  'pending_approval',
  'scheduled',
  'confirmed',
  'checked_in',
  'completed',
  'canceled',
  'no_show',
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const ALLOWED_APPOINTMENT_TRANSITIONS: Readonly<
  Record<AppointmentStatus, readonly AppointmentStatus[]>
> = {
  pending_approval: ['scheduled', 'confirmed', 'canceled'],
  scheduled: ['confirmed', 'checked_in', 'completed', 'canceled', 'no_show'],
  confirmed: ['checked_in', 'completed', 'canceled', 'no_show'],
  checked_in: ['completed', 'canceled', 'no_show'],
  completed: [],
  canceled: [],
  no_show: [],
};

export function assertAppointmentStatusTransition(
  from: AppointmentStatus,
  to: AppointmentStatus,
): void {
  if (from === to) return;
  if (!ALLOWED_APPOINTMENT_TRANSITIONS[from]?.includes(to)) {
    throw new DomainError(
      409,
      'INVALID_APPOINTMENT_TRANSITION',
      `Cannot transition appointment from "${from}" to "${to}".`,
    );
  }
}

export const appointmentListQuerySchema = paginationQuerySchema.extend({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  doctorId: z.string().uuid().optional(),
  status: z.enum(APPOINTMENT_STATUSES).optional(),
});

export const createAppointmentSchema = z.object({
  patientId: z.string().uuid(),
  doctorId: z.string().uuid(),
  roomId: z.string().uuid().nullable().optional(),
  serviceId: z.string().uuid().nullable().optional(),
  startTime: z.string().datetime({ offset: true }),
  endTime: z.string().datetime({ offset: true }),
  status: z.enum(['pending_approval', 'scheduled', 'confirmed']).default('scheduled'),
  sourceChannel: z.enum(['staff', 'web', 'whatsapp', 'instagram', 'messenger']).default('staff'),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const updateAppointmentSchema = z.object({
  startTime: z.string().datetime({ offset: true }).optional(),
  endTime: z.string().datetime({ offset: true }).optional(),
  status: z.enum(APPOINTMENT_STATUSES).optional(),
  roomId: z.string().uuid().nullable().optional(),
  serviceId: z.string().uuid().nullable().optional(),
  notes: z.string().trim().max(500).nullable().optional(),
});

export const MIN_APPOINTMENT_MINUTES = 10;
export const MAX_APPOINTMENT_MINUTES = 240;

export function validateAppointmentWindow(startIso: string, endIso: string): {
  start: Date;
  end: Date;
  durationMinutes: number;
} {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new DomainError(400, 'INVALID_TIME_RANGE', 'Start and end times must be valid ISO timestamps.');
  }
  const durationMinutes = (end.getTime() - start.getTime()) / 60_000;
  if (durationMinutes < MIN_APPOINTMENT_MINUTES || durationMinutes > MAX_APPOINTMENT_MINUTES) {
    throw new DomainError(
      400,
      'INVALID_DURATION',
      `Appointment duration must be between ${MIN_APPOINTMENT_MINUTES} and ${MAX_APPOINTMENT_MINUTES} minutes.`,
    );
  }
  return { start, end, durationMinutes };
}

function toPgTstzRange(start: Date, end: Date): string {
  return `[${start.toISOString()},${end.toISOString()})`;
}

export async function listAppointments(
  principal: AuthenticatedClinicPrincipal,
  rawQuery: Record<string, string | undefined>,
) {
  requireAppointmentAccess(principal);
  const query = appointmentListQuerySchema.parse(rawQuery);
  const offset = computeOffset(query.page, query.pageSize);

  return withTenant(principal.clinicId, async (tx) => {
    const conditions = [eq(appointments.clinicId, principal.clinicId)];
    if (query.doctorId) conditions.push(eq(appointments.doctorId, query.doctorId));
    if (query.status) conditions.push(eq(appointments.status, query.status));
    if (query.date) {
      conditions.push(
        sql`lower(${appointments.slotRange}) >= (${query.date}::date AT TIME ZONE 'Africa/Algiers')`,
      );
      conditions.push(
        sql`lower(${appointments.slotRange}) < ((${query.date}::date + 1) AT TIME ZONE 'Africa/Algiers')`,
      );
    }

    const [countRow] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(appointments)
      .where(and(...conditions));

    const orderExpr =
      query.sortDir === 'asc'
        ? asc(sql`lower(${appointments.slotRange})`)
        : desc(sql`lower(${appointments.slotRange})`);

    const rows = await tx
      .select({
        id: appointments.id,
        patientId: appointments.patientId,
        patientName: patients.fullName,
        doctorId: appointments.doctorId,
        doctorName: users.fullName,
        roomId: appointments.roomId,
        serviceId: appointments.serviceId,
        startTime: sql<string>`lower(${appointments.slotRange})::text`,
        endTime: sql<string>`upper(${appointments.slotRange})::text`,
        status: appointments.status,
        sourceChannel: appointments.sourceChannel,
        notes: appointments.notes,
        createdAt: appointments.createdAt,
        updatedAt: appointments.updatedAt,
      })
      .from(appointments)
      .innerJoin(patients, and(eq(patients.id, appointments.patientId), eq(patients.clinicId, principal.clinicId)))
      .innerJoin(users, and(eq(users.id, appointments.doctorId), eq(users.clinicId, principal.clinicId)))
      .where(and(...conditions))
      .orderBy(orderExpr)
      .limit(query.pageSize)
      .offset(offset);

    return {
      items: rows,
      meta: buildPageMeta(countRow?.count ?? 0, query.page, query.pageSize),
    };
  });
}

export async function getAppointmentById(
  principal: AuthenticatedClinicPrincipal,
  appointmentId: string,
) {
  requireAppointmentAccess(principal);
  const id = z.string().uuid().parse(appointmentId);

  return withTenant(principal.clinicId, async (tx) => {
    const [row] = await tx
      .select({
        id: appointments.id,
        patientId: appointments.patientId,
        patientName: patients.fullName,
        doctorId: appointments.doctorId,
        doctorName: users.fullName,
        roomId: appointments.roomId,
        serviceId: appointments.serviceId,
        startTime: sql<string>`lower(${appointments.slotRange})::text`,
        endTime: sql<string>`upper(${appointments.slotRange})::text`,
        status: appointments.status,
        sourceChannel: appointments.sourceChannel,
        notes: appointments.notes,
        createdAt: appointments.createdAt,
        updatedAt: appointments.updatedAt,
      })
      .from(appointments)
      .innerJoin(patients, and(eq(patients.id, appointments.patientId), eq(patients.clinicId, principal.clinicId)))
      .innerJoin(users, and(eq(users.id, appointments.doctorId), eq(users.clinicId, principal.clinicId)))
      .where(and(eq(appointments.id, id), eq(appointments.clinicId, principal.clinicId)))
      .limit(1);

    if (!row) {
      throw new DomainError(404, 'APPOINTMENT_NOT_FOUND', 'Appointment not found.');
    }

    const events = await tx
      .select({
        id: appointmentEvents.id,
        eventType: appointmentEvents.eventType,
        actorUserId: appointmentEvents.actorUserId,
        metadata: appointmentEvents.metadata,
        occurredAt: appointmentEvents.occurredAt,
      })
      .from(appointmentEvents)
      .where(
        and(
          eq(appointmentEvents.clinicId, principal.clinicId),
          eq(appointmentEvents.appointmentId, id),
        ),
      )
      .orderBy(desc(appointmentEvents.occurredAt));

    return { appointment: row, events };
  });
}

export async function createAppointment(
  principal: AuthenticatedClinicPrincipal,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  requireAppointmentAccess(principal);
  const input = createAppointmentSchema.parse(rawInput);
  const { start, end, durationMinutes } = validateAppointmentWindow(input.startTime, input.endTime);

  return withTenant(principal.clinicId, async (tx) => {
    // 1. Validate patient belongs to this clinic and is active
    const [patient] = await tx
      .select({ id: patients.id, archived: patients.archived })
      .from(patients)
      .where(and(eq(patients.id, input.patientId), eq(patients.clinicId, principal.clinicId)))
      .limit(1);

    if (!patient) {
      throw new DomainError(404, 'PATIENT_NOT_FOUND', 'Patient does not belong to this clinic.');
    }
    if (patient.archived) {
      throw new DomainError(409, 'PATIENT_ARCHIVED', 'Cannot schedule an appointment for an archived patient.');
    }

    // 2. Validate doctor belongs to this clinic, is active, and holds dentist/clinic_admin role
    const doctorRows = await tx
      .select({
        id: users.id,
        isActive: users.isActive,
        roleSlug: roles.slug,
      })
      .from(users)
      .innerJoin(userRoles, and(eq(userRoles.userId, users.id), eq(userRoles.clinicId, principal.clinicId)))
      .innerJoin(roles, and(eq(roles.id, userRoles.roleId), eq(roles.clinicId, principal.clinicId)))
      .where(and(eq(users.id, input.doctorId), eq(users.clinicId, principal.clinicId)));

    if (doctorRows.length === 0 || !doctorRows[0]?.isActive) {
      throw new DomainError(404, 'DOCTOR_NOT_FOUND', 'Doctor is not an active member of this clinic.');
    }
    const isEligibleDoctor = doctorRows.some((r) => r.roleSlug === 'dentist' || r.roleSlug === 'clinic_admin');
    if (!isEligibleDoctor) {
      throw new DomainError(400, 'INVALID_DOCTOR_ROLE', 'Assigned practitioner must hold the dentist role.');
    }

    // 3. Insert relies on PostgreSQL EXCLUDE USING gist (`appointments_no_double_booking`)
    // as final concurrency-safe authority (23P01 mapped to HTTP 409).
    const [created] = await tx
      .insert(appointments)
      .values({
        clinicId: principal.clinicId,
        patientId: input.patientId,
        doctorId: input.doctorId,
        roomId: input.roomId ?? null,
        serviceId: input.serviceId ?? null,
        slotRange: toPgTstzRange(start, end),
        status: input.status,
        sourceChannel: input.sourceChannel,
        notes: input.notes ?? null,
      })
      .returning({
        id: appointments.id,
        patientId: appointments.patientId,
        doctorId: appointments.doctorId,
        startTime: sql<string>`lower(${appointments.slotRange})::text`,
        endTime: sql<string>`upper(${appointments.slotRange})::text`,
        status: appointments.status,
        sourceChannel: appointments.sourceChannel,
        createdAt: appointments.createdAt,
      });

    if (created) {
      await tx.insert(appointmentEvents).values({
        clinicId: principal.clinicId,
        appointmentId: created.id,
        eventType: 'created',
        actorUserId: principal.userId,
        metadata: { status: input.status, durationMinutes },
      });
    }

    await incrementUsageCounterAtomic(tx, principal.clinicId, 'appointments_count', 1);

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'appointment.created',
      resourceType: 'appointment',
      resourceId: created?.id ?? null,
      metadata: { status: input.status, durationMinutes },
      ipAddress: ipAddress ?? null,
    });

    return created;
  });
}

export async function updateAppointment(
  principal: AuthenticatedClinicPrincipal,
  appointmentId: string,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  requireAppointmentAccess(principal);
  const id = z.string().uuid().parse(appointmentId);
  const input = updateAppointmentSchema.parse(rawInput);

  return withTenant(principal.clinicId, async (tx) => {
    const [existing] = await tx
      .select({
        id: appointments.id,
        status: appointments.status,
        startTime: sql<string>`lower(${appointments.slotRange})::text`,
        endTime: sql<string>`upper(${appointments.slotRange})::text`,
      })
      .from(appointments)
      .where(and(eq(appointments.id, id), eq(appointments.clinicId, principal.clinicId)))
      .limit(1);

    if (!existing) {
      throw new DomainError(404, 'APPOINTMENT_NOT_FOUND', 'Appointment not found.');
    }

    if (input.status !== undefined) {
      assertAppointmentStatusTransition(existing.status as AppointmentStatus, input.status);
    }

    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (input.startTime !== undefined || input.endTime !== undefined) {
      const nextStart = input.startTime ?? new Date(existing.startTime).toISOString();
      const nextEnd = input.endTime ?? new Date(existing.endTime).toISOString();
      const { start, end } = validateAppointmentWindow(nextStart, nextEnd);
      patch.slotRange = toPgTstzRange(start, end);
    }
    if (input.status !== undefined) patch.status = input.status;
    if (input.roomId !== undefined) patch.roomId = input.roomId;
    if (input.serviceId !== undefined) patch.serviceId = input.serviceId;
    if (input.notes !== undefined) patch.notes = input.notes;

    const [updated] = await tx
      .update(appointments)
      .set(patch)
      .where(and(eq(appointments.id, id), eq(appointments.clinicId, principal.clinicId)))
      .returning({
        id: appointments.id,
        patientId: appointments.patientId,
        doctorId: appointments.doctorId,
        startTime: sql<string>`lower(${appointments.slotRange})::text`,
        endTime: sql<string>`upper(${appointments.slotRange})::text`,
        status: appointments.status,
        notes: appointments.notes,
        updatedAt: appointments.updatedAt,
      });

    await tx.insert(appointmentEvents).values({
      clinicId: principal.clinicId,
      appointmentId: id,
      eventType: input.status ? `status_${input.status}` : 'updated',
      actorUserId: principal.userId,
      metadata: {
        fromStatus: existing.status,
        toStatus: input.status ?? existing.status,
      },
    });

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: input.status === 'canceled' ? 'appointment.canceled' : 'appointment.updated',
      resourceType: 'appointment',
      resourceId: id,
      metadata: {
        fromStatus: existing.status,
        toStatus: input.status ?? existing.status,
      },
      ipAddress: ipAddress ?? null,
    });

    return updated;
  });
}
