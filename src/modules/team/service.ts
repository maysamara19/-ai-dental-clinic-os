import crypto from 'node:crypto';
import { and, asc, desc, eq, ilike, isNull, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  clinicSubscriptions,
  roles,
  sessions,
  subscriptionPlans,
  teamInvitations,
  userRoles,
  users,
} from '@/db/schema';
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
  assertAssignableClinicRole,
  requireClinicAdminRole,
} from '@/modules/auth/clinic-access';
import type { AuthenticatedClinicPrincipal } from '@/modules/auth/guards';
import type { SubscriptionStatus } from '@/modules/subscriptions/entitlements';
import { evaluateUserQuota } from '@/modules/subscriptions/lifecycle';

export const teamListQuerySchema = paginationQuerySchema.extend({
  role: z.enum(['clinic_admin', 'dentist', 'secretary']).optional(),
  status: z.enum(['active', 'inactive']).optional(),
});

export const inviteTeamMemberSchema = z.object({
  email: z.string().trim().email().max(255),
  fullName: z.string().trim().min(2).max(160),
  roleSlug: z.string().trim().min(1).max(64),
});

export const updateTeamMemberSchema = z.object({
  roleSlug: z.string().trim().min(1).max(64).optional(),
  isActive: z.boolean().optional(),
  revokeSessions: z.boolean().optional(),
});

const TEAM_INVITE_TTL_MS = 72 * 60 * 60 * 1000;

export async function listTeamMembers(
  principal: AuthenticatedClinicPrincipal,
  rawQuery: Record<string, string | undefined>,
) {
  requireClinicAdminRole(principal);
  const query = teamListQuerySchema.parse(rawQuery);
  const offset = computeOffset(query.page, query.pageSize);

  return withTenant(principal.clinicId, async (tx) => {
    const conditions = [eq(users.clinicId, principal.clinicId)];
    if (query.status === 'active') conditions.push(eq(users.isActive, true));
    if (query.status === 'inactive') conditions.push(eq(users.isActive, false));
    if (query.search) {
      const pattern = `%${query.search}%`;
      conditions.push(or(ilike(users.fullName, pattern), ilike(users.email, pattern))!);
    }

    const sortCol = resolveSortColumn(
      {
        createdAt: users.createdAt,
        fullName: users.fullName,
        email: users.email,
      },
      query.sortBy,
      'createdAt',
    );
    const orderExpr = query.sortDir === 'asc' ? asc(sortCol) : desc(sortCol);

    const [countRow] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(users)
      .where(and(...conditions));

    const rows = await tx
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        isActive: users.isActive,
        totpEnabled: users.totpEnabled,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      })
      .from(users)
      .where(and(...conditions))
      .orderBy(orderExpr)
      .limit(query.pageSize)
      .offset(offset);

    const roleRows = await tx
      .select({
        userId: userRoles.userId,
        slug: roles.slug,
        name: roles.name,
      })
      .from(userRoles)
      .innerJoin(roles, and(eq(roles.id, userRoles.roleId), eq(roles.clinicId, principal.clinicId)))
      .where(eq(userRoles.clinicId, principal.clinicId));

    const rolesByUser = new Map<string, string[]>();
    for (const r of roleRows) {
      const list = rolesByUser.get(r.userId) ?? [];
      list.push(r.slug);
      rolesByUser.set(r.userId, list);
    }

    const items = rows
      .map((u) => ({
        ...u,
        roles: rolesByUser.get(u.id) ?? [],
      }))
      .filter((u) => (!query.role ? true : u.roles.includes(query.role)));

    const pendingInvites = await tx
      .select({
        id: teamInvitations.id,
        email: teamInvitations.email,
        fullName: teamInvitations.fullName,
        roleSlug: teamInvitations.roleSlug,
        expiresAt: teamInvitations.expiresAt,
        createdAt: teamInvitations.createdAt,
      })
      .from(teamInvitations)
      .where(
        and(
          eq(teamInvitations.clinicId, principal.clinicId),
          isNull(teamInvitations.acceptedAt),
          isNull(teamInvitations.revokedAt),
        ),
      )
      .orderBy(desc(teamInvitations.createdAt))
      .limit(50);

    return {
      items,
      pendingInvitations: pendingInvites,
      meta: buildPageMeta(countRow?.count ?? 0, query.page, query.pageSize),
    };
  });
}

export async function inviteTeamMember(
  principal: AuthenticatedClinicPrincipal,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  requireClinicAdminRole(principal);
  const input = inviteTeamMemberSchema.parse(rawInput);
  const roleSlug = assertAssignableClinicRole(input.roleSlug);
  const normalizedEmail = input.email.toLowerCase();

  return withTenant(principal.clinicId, async (tx) => {
    const [existingUser] = await tx
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.clinicId, principal.clinicId), eq(users.email, normalizedEmail)))
      .limit(1);

    if (existingUser) {
      throw new DomainError(409, 'MEMBER_ALREADY_EXISTS', 'A team member with this email already exists in this clinic.');
    }

    // Enforce plan maxUsers quota when an active subscription exists
    const [subRow] = await tx
      .select({
        status: clinicSubscriptions.status,
        maxUsers: subscriptionPlans.maxUsers,
      })
      .from(clinicSubscriptions)
      .innerJoin(subscriptionPlans, eq(subscriptionPlans.id, clinicSubscriptions.planId))
      .where(eq(clinicSubscriptions.clinicId, principal.clinicId))
      .orderBy(desc(clinicSubscriptions.createdAt))
      .limit(1);

    if (subRow) {
      const [activeRow] = await tx
        .select({ activeCount: sql<number>`count(*)::int` })
        .from(users)
        .where(and(eq(users.clinicId, principal.clinicId), eq(users.isActive, true)));

      const quota = evaluateUserQuota(subRow.status as SubscriptionStatus, subRow.maxUsers, activeRow?.activeCount ?? 0);
      if (!quota.allowed) {
        throw new DomainError(403, 'QUOTA_EXCEEDED', `Cannot invite member: ${quota.reason}.`);
      }
    }

    const rawToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
    const expiresAt = new Date(Date.now() + TEAM_INVITE_TTL_MS);

    const [created] = await tx
      .insert(teamInvitations)
      .values({
        clinicId: principal.clinicId,
        email: normalizedEmail,
        fullName: input.fullName,
        roleSlug,
        tokenHash,
        invitedByUserId: principal.userId,
        expiresAt,
      })
      .returning({
        id: teamInvitations.id,
        email: teamInvitations.email,
        fullName: teamInvitations.fullName,
        roleSlug: teamInvitations.roleSlug,
        expiresAt: teamInvitations.expiresAt,
        createdAt: teamInvitations.createdAt,
      });

    await recordAuditEvent(tx, {
      clinicId: principal.clinicId,
      actorUserId: principal.userId,
      action: 'team.member.invited',
      resourceType: 'team_invitation',
      resourceId: created?.id ?? null,
      metadata: { roleSlug },
      ipAddress: ipAddress ?? null,
    });

    // Production NEVER returns raw invitation tokens in API responses.
    // Delivery must occur via the configured email provider abstraction.
    return {
      invitation: created,
      deliveryMode: process.env.EMAIL_PROVIDER ? 'provider' : 'pending_email_provider',
    };
  });
}

export async function updateTeamMember(
  principal: AuthenticatedClinicPrincipal,
  memberUserId: string,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  requireClinicAdminRole(principal);
  const id = z.string().uuid().parse(memberUserId);
  const input = updateTeamMemberSchema.parse(rawInput);

  if (input.isActive === false && id === principal.userId) {
    throw new DomainError(400, 'CANNOT_DEACTIVATE_SELF', 'You cannot deactivate your own account.');
  }

  return withTenant(principal.clinicId, async (tx) => {
    const [member] = await tx
      .select({ id: users.id, isActive: users.isActive })
      .from(users)
      .where(and(eq(users.id, id), eq(users.clinicId, principal.clinicId)))
      .limit(1);

    if (!member) {
      throw new DomainError(404, 'MEMBER_NOT_FOUND', 'Team member not found in this clinic.');
    }

    const now = new Date();
    if (input.roleSlug !== undefined) {
      const roleSlug = assertAssignableClinicRole(input.roleSlug);
      const [targetRole] = await tx
        .select({ id: roles.id })
        .from(roles)
        .where(and(eq(roles.clinicId, principal.clinicId), eq(roles.slug, roleSlug)))
        .limit(1);

      if (!targetRole) {
        throw new DomainError(404, 'ROLE_NOT_FOUND', `Role "${roleSlug}" is not configured for this clinic.`);
      }

      await tx
        .delete(userRoles)
        .where(and(eq(userRoles.clinicId, principal.clinicId), eq(userRoles.userId, id)));

      await tx.insert(userRoles).values({
        clinicId: principal.clinicId,
        userId: id,
        roleId: targetRole.id,
        assignedByUserId: principal.userId,
      });

      await recordAuditEvent(tx, {
        clinicId: principal.clinicId,
        actorUserId: principal.userId,
        action: 'team.member.role_changed',
        resourceType: 'user',
        resourceId: id,
        metadata: { newRole: roleSlug },
        ipAddress: ipAddress ?? null,
      });
    }

    if (input.isActive !== undefined) {
      await tx
        .update(users)
        .set({ isActive: input.isActive, updatedAt: now })
        .where(and(eq(users.id, id), eq(users.clinicId, principal.clinicId)));

      await recordAuditEvent(tx, {
        clinicId: principal.clinicId,
        actorUserId: principal.userId,
        action: input.isActive ? 'team.member.activated' : 'team.member.deactivated',
        resourceType: 'user',
        resourceId: id,
        metadata: {},
        ipAddress: ipAddress ?? null,
      });
    }

    if (input.isActive === false || input.revokeSessions === true) {
      await tx
        .update(sessions)
        .set({ revokedAt: now })
        .where(
          and(
            eq(sessions.clinicId, principal.clinicId),
            eq(sessions.userId, id),
            isNull(sessions.revokedAt),
          ),
        );
    }

    const [updated] = await tx
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        isActive: users.isActive,
        totpEnabled: users.totpEnabled,
        updatedAt: users.updatedAt,
      })
      .from(users)
      .where(and(eq(users.id, id), eq(users.clinicId, principal.clinicId)))
      .limit(1);

    return updated;
  });
}
