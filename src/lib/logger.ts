import crypto from 'node:crypto';

export type LogLevel = 'info' | 'warn' | 'error';

const REDACTED_KEYS = new Set([
  'password',
  'passwordhash',
  'password_hash',
  'token',
  'sessiontoken',
  'session_token',
  'tokenhash',
  'token_hash',
  'csrftoken',
  'csrf_token',
  'authorization',
  'cookie',
  'set-cookie',
  'secret',
  'apikey',
  'api_key',
  'totpsecret',
  'totp_secret',
  'recoverycode',
  'recovery_code',
  'clinicalnotes',
  'clinical_notes',
  'medicalhistory',
  'medical_history',
  'diagnosis',
  'allergies',
  'prescription',
  'cardnumber',
  'card_number',
  'cvv',
  'rip',
  'ccp',
  'email',
  'phone',
  'nationalid',
  'national_id',
]);

export function sanitizeLogMeta(value: unknown, depth = 0): unknown {
  if (depth > 4) return '[TRUNCATED]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    if (value.startsWith('$argon2id$') || value.length > 512) {
      return '[REDACTED]';
    }
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => sanitizeLogMeta(item, depth + 1));
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_KEYS.has(key.toLowerCase())) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = sanitizeLogMeta(val, depth + 1);
      }
    }
    return out;
  }
  return String(value);
}

export function getOrCreateRequestId(request?: Request): string {
  const incoming = request?.headers.get('x-request-id')?.trim();
  if (incoming && /^[A-Za-z0-9._-]{8,64}$/.test(incoming)) {
    return incoming;
  }
  return crypto.randomUUID();
}

export function logEvent(params: {
  level: LogLevel;
  event: string;
  requestId?: string;
  clinicId?: string;
  actorId?: string;
  durationMs?: number;
  meta?: Record<string, unknown>;
}): void {
  const payload: Record<string, unknown> = {
    ts: new Date().toISOString(),
    level: params.level,
    event: params.event,
    service: 'ai-dental-clinic-os',
  };
  if (params.requestId) payload.requestId = params.requestId;
  if (params.clinicId) payload.clinicId = params.clinicId;
  if (params.actorId) payload.actorId = params.actorId;
  if (typeof params.durationMs === 'number') payload.durationMs = params.durationMs;
  if (params.meta) payload.meta = sanitizeLogMeta(params.meta);

  const line = JSON.stringify(payload);
  if (params.level === 'error') {
    console.error(line);
  } else if (params.level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}
