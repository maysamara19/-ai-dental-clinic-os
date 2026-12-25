import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { aiExecutionLogs, bookingRequests, knowledgeEntries } from '@/db/schema';
import { withTenant } from '@/db/tenant';
import { DomainError } from '@/lib/errors';
import { sanitizeForExternalAi } from '@/modules/ai-safety/sanitizer';
import { recordAuditEvent } from '@/modules/audit/logger';
import type { AuthenticatedClinicPrincipal } from '@/modules/auth/guards';

export const upsertKnowledgeEntrySchema = z.object({
  category: z.enum(['hours', 'services', 'prices', 'faq', 'policy', 'aftercare']),
  locale: z.enum(['ar', 'fr', 'en']).default('fr'),
  title: z.string().trim().min(2).max(160),
  content: z.string().trim().min(5).max(4000),
});

export const aiQuerySchema = z.object({
  message: z.string().trim().min(1).max(1000),
  locale: z.enum(['ar', 'fr', 'en']).default('fr'),
});

/**
 * Privacy-first administrative AI safety evaluation.
 * Medical symptoms, diagnosis, prescription, or dosage questions are ALWAYS
 * escalated to a human dentist without sending clinical data to external LLMs.
 */
export function evaluateAdministrativeAiRequest(message: string): {
  allowedForAdminAi: boolean;
  escalatedToHuman: boolean;
  reason?: string;
} {
  const check = sanitizeForExternalAi(message);
  if (check.requiresHumanEscalation) {
    return {
      allowedForAdminAi: false,
      escalatedToHuman: true,
      reason: check.escalationReason ?? 'medical_escalation_required',
    };
  }
  return {
    allowedForAdminAi: true,
    escalatedToHuman: false,
  };
}

export async function createKnowledgeDraft(
  principal: AuthenticatedClinicPrincipal,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  const input = upsertKnowledgeEntrySchema.parse(rawInput);

  return withTenant(principal.clinicId, async (tx) => {
    const [entry] = await tx
      .insert(knowledgeEntries)
      .values({
        clinicId: principal.clinicId,
        category: input.category,
        locale: input.locale,
        version: 1,
        title: input.title,
        content: input.content,
        isApproved: false,
      })
      .returning();

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'knowledge_base.draft_created',
      resourceType: 'knowledge_entry',
      resourceId: entry?.id ?? null,
      metadata: { category: input.category, locale: input.locale },
      ipAddress: ipAddress ?? null,
    });

    return entry;
  });
}

export async function approveKnowledgeEntry(
  principal: AuthenticatedClinicPrincipal,
  entryId: string,
  ipAddress?: string | null,
) {
  const id = z.string().uuid().parse(entryId);
  return withTenant(principal.clinicId, async (tx) => {
    const [updated] = await tx
      .update(knowledgeEntries)
      .set({ isApproved: true, approvedBy: principal.userId, updatedAt: new Date() })
      .where(and(eq(knowledgeEntries.id, id), eq(knowledgeEntries.clinicId, principal.clinicId)))
      .returning();
    if (!updated) throw new DomainError(404, 'KB_ENTRY_NOT_FOUND', 'Knowledge entry not found.');

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'knowledge_base.approved',
      resourceType: 'knowledge_entry',
      resourceId: id,
      metadata: { category: updated.category },
      ipAddress: ipAddress ?? null,
    });

    return updated;
  });
}

export async function createHumanApprovedBookingRequest(
  principal: AuthenticatedClinicPrincipal,
  input: { conversationId?: string; requestedStart?: Date; requestedNote?: string },
) {
  return withTenant(principal.clinicId, async (tx) => {
    const [req] = await tx
      .insert(bookingRequests)
      .values({
        clinicId: principal.clinicId,
        conversationId: input.conversationId ?? null,
        requestedStart: input.requestedStart ?? null,
        requestedNote: input.requestedNote?.slice(0, 300) ?? null,
        // Mandatory human approval: AI can NEVER confirm appointments autonomously.
        status: 'pending_human_approval',
      })
      .returning();

    await tx.insert(aiExecutionLogs).values({
      clinicId: principal.clinicId,
      provider: 'simulated_local_guard',
      action: 'booking_request_queued',
      escalatedToHuman: true,
    });

    return req;
  });
}

export async function listApprovedKnowledgeEntries(principal: AuthenticatedClinicPrincipal) {
  return withTenant(principal.clinicId, async (tx) =>
    tx
      .select()
      .from(knowledgeEntries)
      .where(and(eq(knowledgeEntries.clinicId, principal.clinicId), eq(knowledgeEntries.isApproved, true)))
      .orderBy(desc(knowledgeEntries.updatedAt))
      .limit(100),
  );
}

export async function deleteKnowledgeEntry(
  principal: AuthenticatedClinicPrincipal,
  entryId: string,
  ipAddress?: string | null,
) {
  const id = z.string().uuid().parse(entryId);
  return withTenant(principal.clinicId, async (tx) => {
    const [deleted] = await tx
      .delete(knowledgeEntries)
      .where(and(eq(knowledgeEntries.id, id), eq(knowledgeEntries.clinicId, principal.clinicId)))
      .returning({ id: knowledgeEntries.id, category: knowledgeEntries.category });
    if (!deleted) throw new DomainError(404, 'KB_ENTRY_NOT_FOUND', 'Knowledge entry not found.');

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'knowledge_base.deleted',
      resourceType: 'knowledge_entry',
      resourceId: id,
      metadata: { category: deleted.category },
      ipAddress: ipAddress ?? null,
    });

    return { deleted: true, id: deleted.id };
  });
}

export async function listAllKnowledgeEntries(principal: AuthenticatedClinicPrincipal) {
  return withTenant(principal.clinicId, async (tx) =>
    tx
      .select()
      .from(knowledgeEntries)
      .where(eq(knowledgeEntries.clinicId, principal.clinicId))
      .orderBy(desc(knowledgeEntries.updatedAt))
      .limit(100),
  );
}
