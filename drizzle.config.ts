import { defineConfig } from 'drizzle-kit';

/**
 * Drizzle Kit runs migrations ONLY with the privileged migration_owner role.
 * Never use MIGRATION_DATABASE_URL in the running application server.
 */
export default defineConfig({
  schema: './src/db/schema/*.ts',
  out: './src/db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.MIGRATION_DATABASE_URL ?? '',
  },
  strict: true,
  verbose: true,
});
