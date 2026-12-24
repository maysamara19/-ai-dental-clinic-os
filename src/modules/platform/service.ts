import crypto from 'node:crypto';
import { and, desc, eq, ilike, lte, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { getPlatformDb } from '@/db/platform';
import {
  clinicOnboardingRequests,
  clinicSettings,
  clinicSubscriptions,
  clinicUsageCounters,
  clinics,
  platformAuditLogs,
  roles,
  subscriptionEvents,
  subscriptionInvoices,
  subscriptionPaymentRecords,
  subscriptionPlans,
  userRoles,
  users,
} from '@/db/schema';
import { DomainError } from '@/lib/errors';
import { buildPageMeta, computeOffset, paginationQuerySchema } from '@/lib/pagination';
import { sanitizeMetadata } from '@/modules/audit/logger';
import type { AuthenticatedPlatformAdminPrincipal } from '@/modules/auth/guards';
import type { SubscriptionStatus } from '@/modules/subscriptions/entitlements';
import {
  assertSubscriptionTransition,
  getCurrentPeriodMonth,
} from '@/modules/subscriptions/lifecycle';

/**
 * Isolated Platform Control Plane Services.
 * Every function runs strictly through `getPlatformDb()` (`PLATFORM_DATABASE_URL`)
 * and requires a verified `AuthenticatedPlatformAdminPrincipal` with MFA.
 */

export const integerDzdSchema = z
  .union([z.number().int().nonnegative(), z.string().regex(/^\d+$/)])
  .transform((v) => BigInt(v));

export const createClinicOnboardingSchema = z.object({
  clinicName: z.string().trim().min(2).max(160),
  clinicSlug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .min(3)
    .max(80),
  wilaya: z.string().trim().max(120).optional(),
  commune: z.string().trim().max(120).optional(),
  defaultLocale: z.enum(['ar', 'fr', 'en']).default('fr'),
  adminFullName: z.string().trim().min(2).max(160),
  adminEmail: z.string().trim().email().max(255),
  /** Pre-hashed password or empty placeholder requiring reset flow; never accept plaintext logs. */
  initialPasswordHash: z.string().min(20).max(255).optional(),
  planId: z.string().uuid(),
  trialDays: z.number().int().min(0).max(90).default(14),
});

export const updatePlatformClinicSchema = z.object({
  isActive: z.boolean(),
  reason: z.string().trim().min(3).max(300),
});

export const transitionSubscriptionSchema = z.object({
  toStatus: z.enum(['trial', 'active', 'past_due', 'grace_period', 'suspended', 'canceled', 'expired']).optional(),
  planId: z.string().uuid().optional(),
  reason: z.string().trim().min(3).max(300),
});

export const createSubscriptionInvoiceSchema = z.object({
  clinicId: z.string().uuid(),
  subscriptionId: z.string().uuid(),
  amountDzd: integerDzdSchema,
  notes: z.string().trim().max(300).optional(),
});

export const verifyManualPaymentSchema = z.object({
  externalReference: z.string().trim().min(2).max(120).optional(),
  notes: z.string().trim().max(300).optional(),
  decision: z.enum(['verified', 'rejected']).default('verified'),
});

async function recordPlatformAudit(
  db: ReturnType<typeof getPlatformDb>,
  params: {
    adminId: string;
    targetClinicId?: string | null;
    action: string;
    resourceType: string;
    resourceId?: string | null;
    metadata?: Record<string, unknown>;
    ipAddress?: string | null;
  },
) {
  await db.insert(platformAuditLogs).values({
    adminId: params.adminId,
    targetClinicId: params.targetClinicId ?? null,
    action: params.action,
    resourceType: params.resourceType,
    resourceId: params.resourceId ?? null,
    metadata: sanitizeMetadata(params.metadata ?? {}),
    ipAddress: params.ipAddress ?? null,
  });
}

export async function getPlatformDashboard() {
  const db = getPlatformDb();
  const in7Days = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const currentMonth = getCurrentPeriodMonth();

  const [totalClinicsRow] = await db
    .select({ totalClinics: sql<number>`count(*)::int` })
    .from(clinics);

  const [activeClinicsRow] = await db
    .select({ activeClinics: sql<number>`count(*)::int` })
    .from(clinics)
    .where(eq(clinics.isActive, true));

  const [suspendedClinicsRow] = await db
    .select({ suspendedClinics: sql<number>`count(*)::int` })
    .from(clinics)
    .where(eq(clinics.isActive, false));

  const [trialSubscriptionsRow] = await db
    .select({ trialSubscriptions: sql<number>`count(*)::int` })
    .from(clinicSubscriptions)
    .where(eq(clinicSubscriptions.status, 'trial'));

  const [activeSubscriptionsRow] = await db
    .select({ activeSubscriptions: sql<number>`count(*)::int` })
    .from(clinicSubscriptions)
    .where(eq(clinicSubscriptions.status, 'active'));

  const [expiringTrialsRow] = await db
    .select({ expiringTrials: sql<number>`count(*)::int` })
    .from(clinicSubscriptions)
    .where(
      and(
        eq(clinicSubscriptions.status, 'trial'),
        lte(clinicSubscriptions.trialEndsAt, in7Days),
      ),
    );

  const [paidRevenueDzdRow] = await db
    .select({ paidRevenueDzd: sql<string>`COALESCE(SUM(${subscriptionInvoices.amountDzd}), 0)::text` })
    .from(subscriptionInvoices)
    .where(eq(subscriptionInvoices.status, 'paid'));

  const [usageTotalsRow] = await db
    .select({
      monthAiTurns: sql<number>`COALESCE(SUM(${clinicUsageCounters.aiTurnsUsed}), 0)::int`,
      monthMessages: sql<number>`COALESCE(SUM(${clinicUsageCounters.messagesSent}), 0)::int`,
    })
    .from(clinicUsageCounters)
    .where(eq(clinicUsageCounters.periodMonth, currentMonth));

  const recentActivity = await db
    .select({
      id: platformAuditLogs.id,
      action: platformAuditLogs.action,
      resourceType: platformAuditLogs.resourceType,
      resourceId: platformAuditLogs.resourceId,
      targetClinicId: platformAuditLogs.targetClinicId,
      occurredAt: platformAuditLogs.occurredAt,
    })
    .from(platformAuditLogs)
    .orderBy(desc(platformAuditLogs.occurredAt))
    .limit(15);

  return {
    generatedAt: new Date().toISOString(),
    periodMonth: currentMonth,
    metrics: {
      totalClinics: totalClinicsRow?.totalClinics ?? 0,
      activeClinics: activeClinicsRow?.activeClinics ?? 0,
      suspendedClinics: suspendedClinicsRow?.suspendedClinics ?? 0,
      trialSubscriptions: trialSubscriptionsRow?.trialSubscriptions ?? 0,
      activeSubscriptions: activeSubscriptionsRow?.activeSubscriptions ?? 0,
      expiringTrials: expiringTrialsRow?.expiringTrials ?? 0,
      /** Strictly summed from verified/paid integer DZD invoice rows. */
      paidRevenueDzd: paidRevenueDzdRow?.paidRevenueDzd ?? '0',
      monthAiTurns: usageTotalsRow?.monthAiTurns ?? 0,
      monthMessages: usageTotalsRow?.monthMessages ?? 0,
    },
    recentActivity,
  };
}

export async function listPlatformClinics(rawQuery: Record<string, string | undefined>) {
  const db = getPlatformDb();
  const query = paginationQuerySchema.parse(rawQuery);
  const offset = computeOffset(query.page, query.pageSize);

  const conditions = [];
  if (query.search) {
    const pattern = `%${query.search}%`;
    conditions.push(or(ilike(clinics.name, pattern), ilike(clinics.slug, pattern))!);
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(clinics)
    .where(whereClause);

  const items = await db
    .select({
      id: clinics.id,
      name: clinics.name,
      slug: clinics.slug,
      defaultLocale: clinics.defaultLocale,
      planTier: clinics.planTier,
      isActive: clinics.isActive,
      createdAt: clinics.createdAt,
    })
    .from(clinics)
    .where(whereClause)
    .orderBy(desc(clinics.createdAt))
    .limit(query.pageSize)
    .offset(offset);

  return { items, meta: buildPageMeta(countRow?.count ?? 0, query.page, query.pageSize) };
}

/**
 * Transactional clinic onboarding:
 * Creates clinic, settings, system roles, initial Clinic Admin, trial subscription,
 * onboarding log, subscription event, and platform audit entry atomically.
 * Never activates a paid subscription without verified payment.
 */
export async function onboardClinicTransactional(
  principal: AuthenticatedPlatformAdminPrincipal,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  const db = getPlatformDb();
  const input = createClinicOnboardingSchema.parse(rawInput);

  return db.transaction(async (tx) => {
    const [plan] = await tx
      .select()
      .from(subscriptionPlans)
      .where(and(eq(subscriptionPlans.id, input.planId), eq(subscriptionPlans.isActive, true)))
      .limit(1);

    if (!plan) {
      throw new DomainError(404, 'PLAN_NOT_FOUND', 'Selected subscription plan does not exist or is inactive.');
    }

    const [dupClinic] = await tx
      .select({ id: clinics.id })
      .from(clinics)
      .where(eq(clinics.slug, input.clinicSlug))
      .limit(1);

    if (dupClinic) {
      throw new DomainError(409, 'CLINIC_SLUG_EXISTS', 'A clinic with this slug already exists.');
    }

    const [clinic] = await tx
      .insert(clinics)
      .values({
        name: input.clinicName,
        slug: input.clinicSlug,
        defaultLocale: input.defaultLocale,
        planTier: plan.code,
        aiMonthlyCap: plan.maxAiTurnsMonthly,
        monthlyPriceDzd: plan.monthlyPriceDzd,
        isActive: true,
      })
      .returning();

    if (!clinic) throw new DomainError(500, 'PROVISIONING_FAILED', 'Failed to create clinic.');

    await tx.insert(clinicSettings).values({
      clinicId: clinic.id,
      wilaya: input.wilaya ?? null,
      commune: input.commune ?? null,
      timezone: 'Africa/Algiers',
      currency: 'DZD',
      openingHours: {},
      businessInfo: {},
    });

    const roleDefs = [
      { slug: 'clinic_admin', name: 'Clinic Admin' },
      { slug: 'dentist', name: 'Dentist' },
      { slug: 'secretary', name: 'Secretary' },
    ];
    const insertedRoles = await tx
      .insert(roles)
      .values(
        roleDefs.map((r) => ({
          clinicId: clinic.id,
          slug: r.slug,
          name: r.name,
          isSystem: true,
        })),
      )
      .returning();

    const adminRole = insertedRoles.find((r) => r.slug === 'clinic_admin');
    if (!adminRole) throw new DomainError(500, 'ROLE_INIT_FAILED', 'Failed to initialize clinic roles.');

    // Unusable placeholder hash until admin completes password setup via reset link.
    const lockedHash =
      input.initialPasswordHash ??
      `!uninitialized:${crypto.randomBytes(24).toString('hex')}`;

    const [adminUser] = await tx
      .insert(users)
      .values({
        clinicId: clinic.id,
        email: input.adminEmail.toLowerCase(),
        fullName: input.adminFullName,
        passwordHash: lockedHash,
        isActive: true,
      })
      .returning({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
      });

    if (adminUser) {
      await tx.insert(userRoles).values({
        clinicId: clinic.id,
        userId: adminUser.id,
        roleId: adminRole.id,
      });
    }

    const now = new Date();
    const trialEndsAt = new Date(now.getTime() + input.trialDays * 24 * 60 * 60 * 1000);
    const [subscription] = await tx
      .insert(clinicSubscriptions)
      .values({
        clinicId: clinic.id,
        planId: plan.id,
        billingCycle: 'monthly',
        status: 'trial',
        trialEndsAt,
        currentPeriodStart: now,
        currentPeriodEnd: trialEndsAt,
      })
      .returning();

    if (subscription) {
      await tx.insert(subscriptionEvents).values({
        clinicId: clinic.id,
        subscriptionId: subscription.id,
        fromStatus: null,
        toStatus: 'trial',
        toPlanId: plan.id,
        actorAdminId: principal.adminId,
        reason: 'initial_clinic_onboarding',
      });
    }

    await tx.insert(clinicOnboardingRequests).values({
      clinicName: input.clinicName,
      clinicSlug: input.clinicSlug,
      wilaya: input.wilaya ?? null,
      commune: input.commune ?? null,
      adminFullName: input.adminFullName,
      adminEmail: input.adminEmail.toLowerCase(),
      requestedPlanId: plan.id,
      status: 'provisioned',
      provisionedClinicId: clinic.id,
      reviewedByAdminId: principal.adminId,
    });

    await tx.insert(platformAuditLogs).values({
      adminId: principal.adminId,
      targetClinicId: clinic.id,
      action: 'platform.clinic.onboarded',
      resourceType: 'clinic',
      resourceId: clinic.id,
      metadata: { planCode: plan.code, trialDays: input.trialDays },
      ipAddress: ipAddress ?? null,
    });

    return {
      clinic,
      initialAdmin: adminUser,
      subscription,
      onboardingStatus: 'provisioned' as const,
    };
  });
}

export async function updatePlatformClinicStatus(
  principal: AuthenticatedPlatformAdminPrincipal,
  clinicId: string,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  const db = getPlatformDb();
  const id = z.string().uuid().parse(clinicId);
  const input = updatePlatformClinicSchema.parse(rawInput);

  const [updated] = await db
    .update(clinics)
    .set({ isActive: input.isActive, updatedAt: new Date() })
    .where(eq(clinics.id, id))
    .returning({ id: clinics.id, name: clinics.name, isActive: clinics.isActive });

  if (!updated) throw new DomainError(404, 'CLINIC_NOT_FOUND', 'Clinic not found.');

  await recordPlatformAudit(db, {
    adminId: principal.adminId,
    targetClinicId: id,
    action: input.isActive ? 'platform.clinic.activated' : 'platform.clinic.suspended',
    resourceType: 'clinic',
    resourceId: id,
    metadata: { reason: input.reason },
    ipAddress,
  });

  return updated;
}

export async function listPlatformSubscriptions(rawQuery: Record<string, string | undefined>) {
  const db = getPlatformDb();
  const query = paginationQuerySchema.parse(rawQuery);
  const offset = computeOffset(query.page, query.pageSize);

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(clinicSubscriptions);

  const rows = await db
    .select({
      id: clinicSubscriptions.id,
      clinicId: clinicSubscriptions.clinicId,
      clinicName: clinics.name,
      planId: clinicSubscriptions.planId,
      planCode: subscriptionPlans.code,
      planName: subscriptionPlans.name,
      status: clinicSubscriptions.status,
      billingCycle: clinicSubscriptions.billingCycle,
      trialEndsAt: clinicSubscriptions.trialEndsAt,
      currentPeriodEnd: clinicSubscriptions.currentPeriodEnd,
      updatedAt: clinicSubscriptions.updatedAt,
    })
    .from(clinicSubscriptions)
    .innerJoin(clinics, eq(clinics.id, clinicSubscriptions.clinicId))
    .innerJoin(subscriptionPlans, eq(subscriptionPlans.id, clinicSubscriptions.planId))
    .orderBy(desc(clinicSubscriptions.updatedAt))
    .limit(query.pageSize)
    .offset(offset);

  return { items: rows, meta: buildPageMeta(countRow?.count ?? 0, query.page, query.pageSize) };
}

export async function transitionPlatformSubscription(
  principal: AuthenticatedPlatformAdminPrincipal,
  subscriptionId: string,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  const db = getPlatformDb();
  const id = z.string().uuid().parse(subscriptionId);
  const input = transitionSubscriptionSchema.parse(rawInput);

  if (!input.toStatus && !input.planId) {
    throw new DomainError(400, 'NO_CHANGE', 'Provide either a new status or a new planId.');
  }

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(clinicSubscriptions)
      .where(eq(clinicSubscriptions.id, id))
      .limit(1);

    if (!existing) throw new DomainError(404, 'SUBSCRIPTION_NOT_FOUND', 'Subscription not found.');

    const nextStatus = (input.toStatus ?? existing.status) as SubscriptionStatus;
    if (input.toStatus) {
      assertSubscriptionTransition(existing.status as SubscriptionStatus, nextStatus);
    }

    let nextPlanId = existing.planId;
    if (input.planId && input.planId !== existing.planId) {
      const [plan] = await tx
        .select()
        .from(subscriptionPlans)
        .where(and(eq(subscriptionPlans.id, input.planId), eq(subscriptionPlans.isActive, true)))
        .limit(1);
      if (!plan) throw new DomainError(404, 'PLAN_NOT_FOUND', 'Target plan not found or inactive.');
      nextPlanId = plan.id;
    }

    const now = new Date();
    const [updated] = await tx
      .update(clinicSubscriptions)
      .set({
        status: nextStatus,
        planId: nextPlanId,
        canceledAt: nextStatus === 'canceled' ? now : existing.canceledAt,
        updatedAt: now,
      })
      .where(eq(clinicSubscriptions.id, id))
      .returning();

    await tx.insert(subscriptionEvents).values({
      clinicId: existing.clinicId,
      subscriptionId: id,
      fromStatus: existing.status,
      toStatus: nextStatus,
      fromPlanId: existing.planId,
      toPlanId: nextPlanId,
      actorAdminId: principal.adminId,
      reason: input.reason,
    });

    await tx.insert(platformAuditLogs).values({
      adminId: principal.adminId,
      targetClinicId: existing.clinicId,
      action: 'platform.subscription.updated',
      resourceType: 'clinic_subscription',
      resourceId: id,
      metadata: {
        fromStatus: existing.status,
        toStatus: nextStatus,
        planChanged: nextPlanId !== existing.planId,
        reason: input.reason,
      },
      ipAddress: ipAddress ?? null,
    });

    return updated;
  });
}

export async function listPlatformBilling(rawQuery: Record<string, string | undefined>) {
  const db = getPlatformDb();
  const query = paginationQuerySchema.parse(rawQuery);
  const offset = computeOffset(query.page, query.pageSize);

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(subscriptionInvoices);

  const invoices = await db
    .select({
      id: subscriptionInvoices.id,
      clinicId: subscriptionInvoices.clinicId,
      clinicName: clinics.name,
      invoiceNumber: subscriptionInvoices.invoiceNumber,
      amountDzd: subscriptionInvoices.amountDzd,
      status: subscriptionInvoices.status,
      paymentMethod: subscriptionInvoices.paymentMethod,
      paymentReference: subscriptionInvoices.paymentReference,
      issuedAt: subscriptionInvoices.issuedAt,
      paidAt: subscriptionInvoices.paidAt,
    })
    .from(subscriptionInvoices)
    .innerJoin(clinics, eq(clinics.id, subscriptionInvoices.clinicId))
    .orderBy(desc(subscriptionInvoices.issuedAt))
    .limit(query.pageSize)
    .offset(offset);

  return {
    items: invoices.map((i) => ({ ...i, amountDzd: i.amountDzd.toString() })),
    meta: buildPageMeta(countRow?.count ?? 0, query.page, query.pageSize),
    invoicePdfStatus: 'integration_boundary_not_generated' as const,
  };
}

export async function createSubscriptionInvoice(
  principal: AuthenticatedPlatformAdminPrincipal,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  const db = getPlatformDb();
  const input = createSubscriptionInvoiceSchema.parse(rawInput);

  if (input.amountDzd <= 0n) {
    throw new DomainError(400, 'INVALID_AMOUNT', 'Invoice amount in DZD must be a positive integer.');
  }

  const invoiceNumber = `INV-${new Date().getUTCFullYear()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

  const [created] = await db
    .insert(subscriptionInvoices)
    .values({
      clinicId: input.clinicId,
      subscriptionId: input.subscriptionId,
      invoiceNumber,
      amountDzd: input.amountDzd,
      status: 'issued',
    })
    .returning();

  await recordPlatformAudit(db, {
    adminId: principal.adminId,
    targetClinicId: input.clinicId,
    action: 'platform.invoice.created',
    resourceType: 'subscription_invoice',
    resourceId: created?.id ?? null,
    metadata: { invoiceNumber, amountDzd: input.amountDzd.toString() },
    ipAddress,
  });

  return created ? { ...created, amountDzd: created.amountDzd.toString() } : null;
}

/**
 * Explicit, auditable manual payment verification (separated from invoice creation).
 * Never mutates already-verified payment records silently.
 */
export async function verifyManualPayment(
  principal: AuthenticatedPlatformAdminPrincipal,
  paymentOrInvoiceId: string,
  rawInput: unknown,
  ipAddress?: string | null,
) {
  const db = getPlatformDb();
  const id = z.string().uuid().parse(paymentOrInvoiceId);
  const input = verifyManualPaymentSchema.parse(rawInput);

  return db.transaction(async (tx) => {
    const [payment] = await tx
      .select()
      .from(subscriptionPaymentRecords)
      .where(eq(subscriptionPaymentRecords.id, id))
      .limit(1);

    if (!payment) {
      throw new DomainError(404, 'PAYMENT_RECORD_NOT_FOUND', 'Payment record not found.');
    }
    if (payment.status === 'verified') {
      throw new DomainError(409, 'PAYMENT_ALREADY_VERIFIED', 'Verified payments cannot be modified.');
    }

    const now = new Date();
    const [updatedPayment] = await tx
      .update(subscriptionPaymentRecords)
      .set({
        status: input.decision,
        verifiedByAdminId: principal.adminId,
        verifiedAt: now,
        externalReference: input.externalReference ?? payment.externalReference,
        notes: input.notes ?? payment.notes,
      })
      .where(eq(subscriptionPaymentRecords.id, id))
      .returning();

    if (input.decision === 'verified') {
      await tx
        .update(subscriptionInvoices)
        .set({
          status: 'paid',
          paidAt: now,
          paymentMethod: payment.paymentMethod,
          paymentReference: input.externalReference ?? payment.externalReference,
          verifiedByAdminId: principal.adminId,
        })
        .where(eq(subscriptionInvoices.id, payment.invoiceId));
    }

    await tx.insert(platformAuditLogs).values({
      adminId: principal.adminId,
      targetClinicId: payment.clinicId,
      action: input.decision === 'verified' ? 'platform.payment.verified' : 'platform.payment.rejected',
      resourceType: 'subscription_payment_record',
      resourceId: id,
      metadata: {
        invoiceId: payment.invoiceId,
        amountDzd: payment.amountDzd.toString(),
        paymentMethod: payment.paymentMethod,
      },
      ipAddress: ipAddress ?? null,
    });

    return updatedPayment
      ? { ...updatedPayment, amountDzd: updatedPayment.amountDzd.toString() }
      : null;
  });
}
