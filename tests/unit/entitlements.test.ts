import { describe, expect, it } from 'vitest';
import { evaluateAiQuota, isSubscriptionOperational } from '@/modules/subscriptions/entitlements';

const baseLimits = {
  maxUsers: 5,
  maxAiTurnsMonthly: 100,
  maxMessagesMonthly: 500,
  maxStorageBytes: 5n * 1024n * 1024n * 1024n,
};

describe('SaaS subscription entitlements', () => {
  it('allows trial, active, and grace_period only', () => {
    expect(isSubscriptionOperational('trial')).toBe(true);
    expect(isSubscriptionOperational('active')).toBe(true);
    expect(isSubscriptionOperational('grace_period')).toBe(true);
    expect(isSubscriptionOperational('suspended')).toBe(false);
    expect(isSubscriptionOperational('expired')).toBe(false);
  });

  it('triggers soft warning at 80% and blocks at 100%', () => {
    expect(
      evaluateAiQuota('active', baseLimits, {
        usersCount: 2,
        aiTurnsUsed: 80,
        messagesSent: 10,
        storageBytesUsed: 0n,
      }),
    ).toEqual({ allowed: true, softWarning: true });

    expect(
      evaluateAiQuota('active', baseLimits, {
        usersCount: 2,
        aiTurnsUsed: 100,
        messagesSent: 10,
        storageBytesUsed: 0n,
      }),
    ).toEqual({ allowed: false, softWarning: true, reason: 'ai_monthly_cap_reached' });
  });
});
