import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { backgroundJobs, notifications } from '@/db/schema';
import { withTenant } from '@/db/tenant';
import type { AuthenticatedClinicPrincipal } from '@/modules/auth/guards';

export const enqueueJobSchema = z.object({
  jobType: z.enum(['reminder', 'confirmation_request', 'missed_followup', 'recall', 'aftercare']),
  idempotencyKey: z.string().trim().min(4).max(160),
  payload: z.record(z.string(), z.unknown()).default({}),
  runAt: z.string().datetime({ offset: true }).optional(),
});

/**
 * Idempotent background job enqueueing.
 * Duplicate idempotency keys within the same clinic are safely ignored.
 */
export async function enqueueBackgroundJob(
  principal: AuthenticatedClinicPrincipal,
  rawInput: unknown,
) {
  const input = enqueueJobSchema.parse(rawInput);

  return withTenant(principal.clinicId, async (tx) => {
    const [existing] = await tx
      .select({ id: backgroundJobs.id, status: backgroundJobs.status })
      .from(backgroundJobs)
      .where(
        and(
          eq(backgroundJobs.clinicId, principal.clinicId),
          eq(backgroundJobs.idempotencyKey, input.idempotencyKey),
        ),
      )
      .limit(1);

    if (existing) {
      return { queued: false, duplicate: true, jobId: existing.id, status: existing.status };
    }

    const [created] = await tx
      .insert(backgroundJobs)
      .values({
        clinicId: principal.clinicId,
        jobType: input.jobType,
        idempotencyKey: input.idempotencyKey,
        payload: input.payload,
        status: 'queued',
        runAt: input.runAt ? new Date(input.runAt) : new Date(),
      })
      .returning();

    return { queued: true, duplicate: false, jobId: created?.id ?? null, status: 'queued' };
  });
}

export async function listQueuedNotifications(principal: AuthenticatedClinicPrincipal) {
  return withTenant(principal.clinicId, async (tx) =>
    tx
      .select()
      .from(notifications)
      .where(and(eq(notifications.clinicId, principal.clinicId), eq(notifications.status, 'queued')))
      .limit(100),
  );
}
