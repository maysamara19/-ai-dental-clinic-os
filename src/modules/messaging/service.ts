import crypto from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { conversations, messages } from '@/db/schema';
import { withTenant } from '@/db/tenant';
import { DomainError } from '@/lib/errors';
import { recordAuditEvent } from '@/modules/audit/logger';
import type { AuthenticatedClinicPrincipal } from '@/modules/auth/guards';

/**
 * Constant-time HMAC-SHA256 webhook signature verifier.
 * Prevents webhook forgery and timing attacks.
 */
export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string,
): boolean {
  if (!signatureHeader || !secret || secret.length < 16) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody, 'utf8').digest('hex');
  const provided = signatureHeader.replace(/^sha256=/i, '').trim().toLowerCase();
  if (expected.length !== provided.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(provided, 'hex'));
  } catch {
    return false;
  }
}

export const postMessageSchema = z.object({
  conversationId: z.string().uuid(),
  senderType: z.enum(['staff', 'internal_note']),
  body: z.string().trim().min(1).max(2000),
});

export async function listConversations(principal: AuthenticatedClinicPrincipal) {
  return withTenant(principal.clinicId, async (tx) =>
    tx
      .select()
      .from(conversations)
      .where(eq(conversations.clinicId, principal.clinicId))
      .orderBy(desc(conversations.updatedAt))
      .limit(50),
  );
}

export async function postStaffMessage(
  principal: AuthenticatedClinicPrincipal,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  const input = postMessageSchema.parse(rawInput);

  return withTenant(principal.clinicId, async (tx) => {
    const [conv] = await tx
      .select()
      .from(conversations)
      .where(and(eq(conversations.id, input.conversationId), eq(conversations.clinicId, principal.clinicId)))
      .limit(1);
    if (!conv) throw new DomainError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found.');
    if (conv.optedOut && input.senderType !== 'internal_note') {
      throw new DomainError(409, 'CONTACT_OPTED_OUT', 'Cannot message a contact who opted out.');
    }

    const [msg] = await tx
      .insert(messages)
      .values({
        clinicId: principal.clinicId,
        conversationId: conv.id,
        senderType: input.senderType,
        body: input.body,
        // Live Meta delivery is simulated unless officially verified provider credentials exist.
        deliveryStatus: input.senderType === 'internal_note' ? 'internal' : 'simulated_stored',
      })
      .returning();

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'messaging.message.created',
      resourceType: 'conversation',
      resourceId: conv.id,
      metadata: { senderType: input.senderType, deliveryMode: 'simulated' },
      ipAddress: ipAddress ?? null,
    });

    return msg;
  });
}

export async function setConversationOptOut(
  principal: AuthenticatedClinicPrincipal,
  conversationId: string,
  optedOut: boolean,
) {
  const id = z.string().uuid().parse(conversationId);
  return withTenant(principal.clinicId, async (tx) => {
    const [updated] = await tx
      .update(conversations)
      .set({ optedOut, updatedAt: new Date() })
      .where(and(eq(conversations.id, id), eq(conversations.clinicId, principal.clinicId)))
      .returning();
    if (!updated) throw new DomainError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found.');
    return updated;
  });
}
