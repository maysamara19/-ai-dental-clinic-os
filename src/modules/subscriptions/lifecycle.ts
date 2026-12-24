import { and, eq, sql } from 'drizzle-orm';
import { clinicUsageCounters } from '@/db/schema';
import type { TenantTransaction } from '@/db/tenant';
import { DomainError } from '@/lib/errors';
import {
  isSubscriptionOperational,
  type PlanLimits,
  type SubscriptionStatus,
} from './entitlements';

/**
 * Centralized Subscription Lifecycle State Machine.
 * All subscription transitions must be validated through this table.
 */
export const ALLOWED_SUBSCRIPTION_TRANSITIONS: Readonly<
  Record<SubscriptionStatus, readonly SubscriptionStatus[]>
> = {
  trial: ['active', 'grace_period', 'suspended', 'canceled', 'expired'],
  active: ['past_due', 'grace_period', 'suspended', 'canceled', 'expired'],
  past_due: ['active', 'grace_period', 'suspended', 'canceled', 'expired'],
  grace_period: ['active', 'suspended', 'canceled', 'expired'],
  suspended: ['active', 'canceled', 'expired'],
  canceled: ['active'],
  expired: ['active', 'trial'],
};

export function canTransitionSubscription(
  fromStatus: SubscriptionStatus,
  toStatus: SubscriptionStatus,
): boolean {
  if (fromStatus === toStatus) return false;
  return ALLOWED_SUBSCRIPTION_TRANSITIONS[fromStatus]?.includes(toStatus) ?? false;
}

export function assertSubscriptionTransition(
  fromStatus: SubscriptionStatus,
  toStatus: SubscriptionStatus,
): void {
  if (!canTransitionSubscription(fromStatus, toStatus)) {
    throw new DomainError(
      409,
      'INVALID_SUBSCRIPTION_TRANSITION',
      `Subscription transition from "${fromStatus}" to "${toStatus}" is not allowed.`,
    );
  }
}

export interface ExtendedPlanLimits extends PlanLimits {
  maxPatients?: number;
  maxAppointmentsMonthly?: number;
}

export interface QuotaCheckResult {
  allowed: boolean;
  reason?: string;
  current: number | string;
  limit: number | string;
}

export function evaluateUserQuota(
  status: SubscriptionStatus,
  maxUsers: number,
  currentActiveUsers: number,
): QuotaCheckResult {
  if (!isSubscriptionOperational(status)) {
    return { allowed: false, reason: `subscription_${status}`, current: currentActiveUsers, limit: maxUsers };
  }
  if (maxUsers > 0 && currentActiveUsers >= maxUsers) {
    return { allowed: false, reason: 'users_quota_exceeded', current: currentActiveUsers, limit: maxUsers };
  }
  return { allowed: true, current: currentActiveUsers, limit: maxUsers };
}

export function evaluatePatientQuota(
  status: SubscriptionStatus,
  maxPatients: number | undefined,
  currentPatients: number,
): QuotaCheckResult {
  if (!isSubscriptionOperational(status)) {
    return { allowed: false, reason: `subscription_${status}`, current: currentPatients, limit: maxPatients ?? 0 };
  }
  if (maxPatients && maxPatients > 0 && currentPatients >= maxPatients) {
    return { allowed: false, reason: 'patients_quota_exceeded', current: currentPatients, limit: maxPatients };
  }
  return { allowed: true, current: currentPatients, limit: maxPatients ?? 0 };
}

export function evaluateAppointmentQuota(
  status: SubscriptionStatus,
  maxAppointmentsMonthly: number | undefined,
  currentAppointments: number,
): QuotaCheckResult {
  if (!isSubscriptionOperational(status)) {
    return { allowed: false, reason: `subscription_${status}`, current: currentAppointments, limit: maxAppointmentsMonthly ?? 0 };
  }
  if (maxAppointmentsMonthly && maxAppointmentsMonthly > 0 && currentAppointments >= maxAppointmentsMonthly) {
    return {
      allowed: false,
      reason: 'appointments_monthly_quota_exceeded',
      current: currentAppointments,
      limit: maxAppointmentsMonthly,
    };
  }
  return { allowed: true, current: currentAppointments, limit: maxAppointmentsMonthly ?? 0 };
}

export function evaluateStorageQuota(
  status: SubscriptionStatus,
  maxStorageBytes: bigint,
  currentBytes: bigint,
  deltaBytes: bigint,
): QuotaCheckResult {
  if (!isSubscriptionOperational(status)) {
    return {
      allowed: false,
      reason: `subscription_${status}`,
      current: currentBytes.toString(),
      limit: maxStorageBytes.toString(),
    };
  }
  if (deltaBytes < 0n) {
    return { allowed: true, current: currentBytes.toString(), limit: maxStorageBytes.toString() };
  }
  if (maxStorageBytes > 0n && currentBytes + deltaBytes > maxStorageBytes) {
    return {
      allowed: false,
      reason: 'storage_quota_exceeded',
      current: currentBytes.toString(),
      limit: maxStorageBytes.toString(),
    };
  }
  return { allowed: true, current: currentBytes.toString(), limit: maxStorageBytes.toString() };
}

export function getCurrentPeriodMonth(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export type AtomicCounterMetric = 'patients_count' | 'appointments_count' | 'ai_turns_used' | 'messages_sent';

/**
 * Atomic upsert-increment for monthly clinic usage counters.
 * Prevents read-modify-write race conditions under concurrent requests.
 */
export async function incrementUsageCounterAtomic(
  tx: TenantTransaction,
  clinicId: string,
  metric: AtomicCounterMetric,
  delta: number = 1,
  periodMonth: string = getCurrentPeriodMonth(),
): Promise<void> {
  if (!Number.isInteger(delta) || delta === 0) return;

  await tx
    .insert(clinicUsageCounters)
    .values({
      clinicId,
      periodMonth,
      patientsCount: metric === 'patients_count' && delta > 0 ? delta : 0,
      appointmentsCount: metric === 'appointments_count' && delta > 0 ? delta : 0,
      aiTurnsUsed: metric === 'ai_turns_used' && delta > 0 ? delta : 0,
      messagesSent: metric === 'messages_sent' && delta > 0 ? delta : 0,
    })
    .onConflictDoUpdate({
      target: [clinicUsageCounters.clinicId, clinicUsageCounters.periodMonth],
      set:
        metric === 'patients_count'
          ? { patientsCount: sql`GREATEST(0, ${clinicUsageCounters.patientsCount} + ${delta})`, updatedAt: new Date() }
          : metric === 'appointments_count'
            ? { appointmentsCount: sql`GREATEST(0, ${clinicUsageCounters.appointmentsCount} + ${delta})`, updatedAt: new Date() }
            : metric === 'ai_turns_used'
              ? { aiTurnsUsed: sql`GREATEST(0, ${clinicUsageCounters.aiTurnsUsed} + ${delta})`, updatedAt: new Date() }
              : { messagesSent: sql`GREATEST(0, ${clinicUsageCounters.messagesSent} + ${delta})`, updatedAt: new Date() },
    });
}

export async function getClinicUsageSnapshot(
  tx: TenantTransaction,
  clinicId: string,
  periodMonth: string = getCurrentPeriodMonth(),
) {
  const [row] = await tx
    .select()
    .from(clinicUsageCounters)
    .where(and(eq(clinicUsageCounters.clinicId, clinicId), eq(clinicUsageCounters.periodMonth, periodMonth)))
    .limit(1);

  return {
    periodMonth,
    activeUsersCount: row?.activeUsersCount ?? 0,
    patientsCount: row?.patientsCount ?? 0,
    appointmentsCount: row?.appointmentsCount ?? 0,
    aiTurnsUsed: row?.aiTurnsUsed ?? 0,
    messagesSent: row?.messagesSent ?? 0,
    storageBytesUsed: (row?.storageBytesUsed ?? 0n).toString(),
  };
}
