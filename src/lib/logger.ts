/**
 * Structured JSON logger with automatic redaction for sensitive keys.
 * Never log passwords, tokens, session cookies, API keys, or patient medical data.
 */
const REDACTED_KEYS = new Set([
  'password',
  'password_hash',
  'token',
  'secret',
  'authorization',
  'cookie',
  'api_key',
  'apiKey',
  'sessionSecret',
  'encryptionKey',
  'phone',
  'phone_e164',
  'medical_history',
  'prescription',
]);

function redact(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(redact);

  const output: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    output[key] = REDACTED_KEYS.has(key) ? '[REDACTED]' : redact(val);
  }
  return output;
}

type LogLevel = 'info' | 'warn' | 'error';

function writeLog(level: LogLevel, message: string, context?: Record<string, unknown>): void {
  const entry = {
    ts: new Date().toISOString(),
    level,
    message,
    ...(context ? { context: redact(context) } : {}),
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (message: string, context?: Record<string, unknown>) => writeLog('info', message, context),
  warn: (message: string, context?: Record<string, unknown>) => writeLog('warn', message, context),
  error: (message: string, context?: Record<string, unknown>) => writeLog('error', message, context),
};
