/**
 * SaaS Subscription Lifecycle & Usage Quota Guards.
 * Keeps AI/message/storage usage strictly bounded per clinic subscription plan.
 */

export type SubscriptionStatus =
  | 'trial'
  | 'active'
  | 'past_due'
  | 'grace_period'
  | 'suspended'
  | 'canceled'
  | 'expired';

export interface PlanLimits {
  maxUsers: number;
  maxAiTurnsMonthly: number;
  maxMessagesMonthly: number;
  maxStorageBytes: bigint;
}

export interface UsageSnapshot {
  usersCount: number;
  aiTurnsUsed: number;
  messagesSent: number;
  storageBytesUsed: bigint;
}

export function isSubscriptionOperational(status: SubscriptionStatus): boolean {
  return status === 'trial' || status === 'active' || status === 'grace_period';
}

export function evaluateAiQuota(
  status: SubscriptionStatus,
  limits: PlanLimits,
  usage: UsageSnapshot,
): { allowed: boolean; softWarning: boolean; reason?: string } {
  if (!isSubscriptionOperational(status)) {
    return { allowed: false, softWarning: false, reason: `subscription_${status}` };
  }
  if (limits.maxAiTurnsMonthly <= 0) {
    return { allowed: false, softWarning: false, reason: 'ai_not_included_in_plan' };
  }
  if (usage.aiTurnsUsed >= limits.maxAiTurnsMonthly) {
    return { allowed: false, softWarning: true, reason: 'ai_monthly_cap_reached' };
  }
  const ratio = usage.aiTurnsUsed / limits.maxAiTurnsMonthly;
  return { allowed: true, softWarning: ratio >= 0.8 };
}
