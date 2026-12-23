import { z } from 'zod';

/**
 * Validated runtime environment configuration.
 * Fails fast on missing or invalid values without printing secret contents.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  APP_URL: z.string().url().default('http://localhost:3000'),
  DEFAULT_LOCALE: z.enum(['ar', 'fr', 'en']).default('fr'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 characters'),
  ENCRYPTION_KEY_BASE64: z.string().min(1, 'ENCRYPTION_KEY_BASE64 is required'),
  STORAGE_ENDPOINT: z.string().url(),
  STORAGE_REGION: z.string().default('auto'),
  STORAGE_BUCKET: z.string().min(1),
  STORAGE_ACCESS_KEY: z.string().min(1),
  STORAGE_SECRET_KEY: z.string().min(1),
  STORAGE_FORCE_PATH_STYLE: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  AI_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  AI_PROVIDER: z.enum(['none', 'openai', 'gemini', 'anthropic']).default('none'),
  WHATSAPP_MODE: z.enum(['simulated', 'official']).default('simulated'),
  INSTAGRAM_MODE: z.enum(['simulated', 'official']).default('simulated'),
  MESSENGER_MODE: z.enum(['simulated', 'official']).default('simulated'),
});

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (cachedEnv) return cachedEnv;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${missing}`);
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}
