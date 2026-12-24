/**
 * Pluggable Rate Limiter for auth, 2FA, password reset, and platform admin endpoints.
 *
 * Production note: `InMemorySlidingWindowStore` is for single-node dev/test only.
 * Configure a shared Redis or PostgreSQL store via `RateLimitStore` in multi-instance production.
 */
export interface RateLimitPolicy {
  name: string;
  maxAttempts: number;
  windowMs: number;
  blockDurationMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface RateLimitStore {
  consume(key: string, policy: RateLimitPolicy, nowMs?: number): Promise<RateLimitResult>;
  reset(key: string): Promise<void>;
}

export const AUTH_RATE_LIMITS = {
  login: {
    name: 'auth.login',
    maxAttempts: 5,
    windowMs: 15 * 60 * 1000,
    blockDurationMs: 15 * 60 * 1000,
  },
  platformAdminLogin: {
    name: 'platform.auth.login',
    maxAttempts: 3,
    windowMs: 15 * 60 * 1000,
    blockDurationMs: 30 * 60 * 1000,
  },
  totpVerify: {
    name: 'auth.totp',
    maxAttempts: 5,
    windowMs: 5 * 60 * 1000,
    blockDurationMs: 15 * 60 * 1000,
  },
  passwordReset: {
    name: 'auth.password_reset',
    maxAttempts: 3,
    windowMs: 60 * 60 * 1000,
    blockDurationMs: 60 * 60 * 1000,
  },
  sessionSensitive: {
    name: 'auth.session_sensitive',
    maxAttempts: 10,
    windowMs: 5 * 60 * 1000,
    blockDurationMs: 5 * 60 * 1000,
  },
} as const satisfies Record<string, RateLimitPolicy>;

interface BucketState {
  timestamps: number[];
  blockedUntilMs: number;
}

export class InMemorySlidingWindowStore implements RateLimitStore {
  private readonly buckets = new Map<string, BucketState>();

  async consume(key: string, policy: RateLimitPolicy, nowMs: number = Date.now()): Promise<RateLimitResult> {
    const bucketKey = `${policy.name}:${key}`;
    const existing = this.buckets.get(bucketKey) ?? { timestamps: [], blockedUntilMs: 0 };

    if (existing.blockedUntilMs > nowMs) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil((existing.blockedUntilMs - nowMs) / 1000)),
      };
    }

    const windowStart = nowMs - policy.windowMs;
    const recent = existing.timestamps.filter((ts) => ts > windowStart);
    recent.push(nowMs);

    if (recent.length > policy.maxAttempts) {
      const blockedUntilMs = nowMs + policy.blockDurationMs;
      this.buckets.set(bucketKey, { timestamps: recent, blockedUntilMs });
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil(policy.blockDurationMs / 1000)),
      };
    }

    this.buckets.set(bucketKey, { timestamps: recent, blockedUntilMs: 0 });
    return {
      allowed: true,
      remaining: Math.max(0, policy.maxAttempts - recent.length),
      retryAfterSeconds: 0,
    };
  }

  async reset(key: string): Promise<void> {
    for (const k of this.buckets.keys()) {
      if (k.endsWith(`:${key}`)) {
        this.buckets.delete(k);
      }
    }
  }
}

export const defaultRateLimitStore = new InMemorySlidingWindowStore();
