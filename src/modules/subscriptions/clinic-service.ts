import { desc, eq } from 'drizzle-orm';
import {
  clinicSubscriptions,
  subscriptionEvents,
  subscriptionInvoices,
  subscriptionPlans,
} from '@/db/schema';
import { withTenant } from '@/db/tenant';
import type { AuthenticatedClinicPrincipal } from '@/modules/auth/guards';
import { getClinicUsageSnapshot } from './lifecycle';

/**
 * Read-only subscription and usage views for clinic users.
 * Clinics CANNOT mutate plan, status, invoices, or payment verification state.
 */
export async function getClinicSubscriptionOverview(principal: AuthenticatedClinicPrincipal) {
  return withTenant(principal.clinicId, async (tx) => {
    const [current] = await tx
      .select({
        id: clinicSubscriptions.id,
        billingCycle: clinicSubscriptions.billingCycle,
        status: clinicSubscriptions.status,
        trialEndsAt: clinicSubscriptions.trialEndsAt,
        currentPeriodStart: clinicSubscriptions.currentPeriodStart,
        currentPeriodEnd: clinicSubscriptions.currentPeriodEnd,
        graceEndsAt: clinicSubscriptions.graceEndsAt,
        canceledAt: clinicSubscriptions.canceledAt,
        plan: {
          id: subscriptionPlans.id,
          code: subscriptionPlans.code,
          name: subscriptionPlans.name,
          monthlyPriceDzd: subscriptionPlans.monthlyPriceDzd,
          annualPriceDzd: subscriptionPlans.annualPriceDzd,
          maxUsers: subscriptionPlans.maxUsers,
          maxStorageBytes: subscriptionPlans.maxStorageBytes,
          maxAiTurnsMonthly: subscriptionPlans.maxAiTurnsMonthly,
          maxMessagesMonthly: subscriptionPlans.maxMessagesMonthly,
          entitlements: subscriptionPlans.entitlements,
        },
      })
      .from(clinicSubscriptions)
      .innerJoin(subscriptionPlans, eq(subscriptionPlans.id, clinicSubscriptions.planId))
      .where(eq(clinicSubscriptions.clinicId, principal.clinicId))
      .orderBy(desc(clinicSubscriptions.createdAt))
      .limit(1);

    const history = await tx
      .select({
        id: subscriptionEvents.id,
        fromStatus: subscriptionEvents.fromStatus,
        toStatus: subscriptionEvents.toStatus,
        reason: subscriptionEvents.reason,
        occurredAt: subscriptionEvents.occurredAt,
      })
      .from(subscriptionEvents)
      .where(eq(subscriptionEvents.clinicId, principal.clinicId))
      .orderBy(desc(subscriptionEvents.occurredAt))
      .limit(20);

    const invoices = await tx
      .select({
        id: subscriptionInvoices.id,
        invoiceNumber: subscriptionInvoices.invoiceNumber,
        amountDzd: subscriptionInvoices.amountDzd,
        status: subscriptionInvoices.status,
        paymentMethod: subscriptionInvoices.paymentMethod,
        issuedAt: subscriptionInvoices.issuedAt,
        paidAt: subscriptionInvoices.paidAt,
      })
      .from(subscriptionInvoices)
      .where(eq(subscriptionInvoices.clinicId, principal.clinicId))
      .orderBy(desc(subscriptionInvoices.issuedAt))
      .limit(20);

    const availablePlans = await tx
      .select({
        id: subscriptionPlans.id,
        code: subscriptionPlans.code,
        name: subscriptionPlans.name,
        monthlyPriceDzd: subscriptionPlans.monthlyPriceDzd,
        annualPriceDzd: subscriptionPlans.annualPriceDzd,
        maxUsers: subscriptionPlans.maxUsers,
        maxStorageBytes: subscriptionPlans.maxStorageBytes,
        maxAiTurnsMonthly: subscriptionPlans.maxAiTurnsMonthly,
        maxMessagesMonthly: subscriptionPlans.maxMessagesMonthly,
        entitlements: subscriptionPlans.entitlements,
      })
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.isActive, true));

    return {
      subscription: current
        ? {
            ...current,
            plan: {
              ...current.plan,
              monthlyPriceDzd: current.plan.monthlyPriceDzd.toString(),
              annualPriceDzd: current.plan.annualPriceDzd.toString(),
              maxStorageBytes: current.plan.maxStorageBytes.toString(),
            },
          }
        : null,
      history,
      invoices: invoices.map((inv) => ({
        ...inv,
        amountDzd: inv.amountDzd.toString(),
      })),
      availablePlans: availablePlans.map((p) => ({
        ...p,
        monthlyPriceDzd: p.monthlyPriceDzd.toString(),
        annualPriceDzd: p.annualPriceDzd.toString(),
        maxStorageBytes: p.maxStorageBytes.toString(),
      })),
    };
  });
}

export async function getClinicUsageOverview(
  principal: AuthenticatedClinicPrincipal,
  periodMonth?: string,
) {
  return withTenant(principal.clinicId, async (tx) => {
    const usage = await getClinicUsageSnapshot(tx, principal.clinicId, periodMonth);

    const [sub] = await tx
      .select({
        status: clinicSubscriptions.status,
        maxUsers: subscriptionPlans.maxUsers,
        maxStorageBytes: subscriptionPlans.maxStorageBytes,
        maxAiTurnsMonthly: subscriptionPlans.maxAiTurnsMonthly,
        maxMessagesMonthly: subscriptionPlans.maxMessagesMonthly,
      })
      .from(clinicSubscriptions)
      .innerJoin(subscriptionPlans, eq(subscriptionPlans.id, clinicSubscriptions.planId))
      .where(eq(clinicSubscriptions.clinicId, principal.clinicId))
      .orderBy(desc(clinicSubscriptions.createdAt))
      .limit(1);

    return {
      usage,
      limits: sub
        ? {
            subscriptionStatus: sub.status,
            maxUsers: sub.maxUsers,
            maxStorageBytes: sub.maxStorageBytes.toString(),
            maxAiTurnsMonthly: sub.maxAiTurnsMonthly,
            maxMessagesMonthly: sub.maxMessagesMonthly,
          }
        : null,
    };
  });
}
