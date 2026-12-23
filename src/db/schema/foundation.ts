import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

/**
 * 1. clinics — Tenant Root Table
 * Protected by RLS on `id = current_setting('app.current_clinic_id', true)::uuid`.
 * `app_user` receives SELECT only; provisioning is restricted to migration_owner.
 */
export const clinics = pgTable(
  'clinics',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    defaultLocale: text('default_locale').notNull().default('fr'),
    planTier: text('plan_tier').notNull().default('starter'),
    aiMonthlyCap: integer('ai_monthly_cap').notNull().default(0),
    /** Integer DZD monthly price (never float). */
    monthlyPriceDzd: bigint('monthly_price_dzd', { mode: 'bigint' }).notNull().default(0n),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('clinics_slug_uk').on(table.slug),
    check('clinics_default_locale_ck', sql`${table.defaultLocale} IN ('ar', 'fr', 'en')`),
    check('clinics_monthly_price_nonneg_ck', sql`${table.monthlyPriceDzd} >= 0`),
    check('clinics_ai_cap_nonneg_ck', sql`${table.aiMonthlyCap} >= 0`),
  ],
);

/**
 * 2. permissions — Global Read-Only Permission Catalog
 * `app_user` has SELECT only.
 */
export const permissions = pgTable(
  'permissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull(),
    description: text('description').notNull(),
    isSystem: boolean('is_system').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('permissions_code_uk').on(table.code)],
);

/**
 * 3. roles — Clinic-Scoped Roles
 * Composite unique (clinic_id, id) allows tenant-aware composite foreign keys.
 */
export const roles = pgTable(
  'roles',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    description: text('description'),
    isSystem: boolean('is_system').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('roles_clinic_id_id_uk').on(table.clinicId, table.id),
    uniqueIndex('roles_clinic_id_slug_uk').on(table.clinicId, table.slug),
    index('roles_clinic_id_idx').on(table.clinicId),
  ],
);

/**
 * 4. users — Clinic-Scoped User Accounts
 * Composite unique (clinic_id, id) prevents cross-clinic role/session/audit links.
 * Never store plaintext passwords or raw TOTP secrets.
 */
export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    email: text('email').notNull(),
    fullName: text('full_name').notNull(),
    passwordHash: text('password_hash').notNull(),
    totpEnabled: boolean('totp_enabled').notNull().default(false),
    totpSecretEncrypted: text('totp_secret_encrypted'),
    isActive: boolean('is_active').notNull().default(true),
    failedLoginAttempts: integer('failed_login_attempts').notNull().default(0),
    lockedUntil: timestamp('locked_until', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('users_clinic_id_id_uk').on(table.clinicId, table.id),
    uniqueIndex('users_clinic_id_email_uk').on(table.clinicId, table.email),
    index('users_clinic_id_idx').on(table.clinicId),
    check('users_failed_attempts_nonneg_ck', sql`${table.failedLoginAttempts} >= 0`),
  ],
);

/**
 * 5. role_permissions — Clinic-Scoped Role-to-Permission Join Table
 */
export const rolePermissions = pgTable(
  'role_permissions',
  {
    clinicId: uuid('clinic_id').notNull(),
    roleId: uuid('role_id').notNull(),
    permissionId: uuid('permission_id')
      .notNull()
      .references(() => permissions.id, { onDelete: 'restrict' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.roleId, table.permissionId] }),
    foreignKey({
      name: 'role_permissions_clinic_role_fk',
      columns: [table.clinicId, table.roleId],
      foreignColumns: [roles.clinicId, roles.id],
    }).onDelete('cascade'),
    index('role_permissions_clinic_id_idx').on(table.clinicId),
  ],
);

/**
 * 6. user_roles — Clinic-Scoped User-to-Role Assignments
 * Composite FKs prevent assigning Clinic B's role to Clinic A's user.
 */
export const userRoles = pgTable(
  'user_roles',
  {
    clinicId: uuid('clinic_id').notNull(),
    userId: uuid('user_id').notNull(),
    roleId: uuid('role_id').notNull(),
    assignedByUserId: uuid('assigned_by_user_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.roleId] }),
    foreignKey({
      name: 'user_roles_clinic_user_fk',
      columns: [table.clinicId, table.userId],
      foreignColumns: [users.clinicId, users.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'user_roles_clinic_role_fk',
      columns: [table.clinicId, table.roleId],
      foreignColumns: [roles.clinicId, roles.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'user_roles_clinic_assigned_by_fk',
      columns: [table.clinicId, table.assignedByUserId],
      foreignColumns: [users.clinicId, users.id],
    }).onDelete('set null'),
    index('user_roles_clinic_id_idx').on(table.clinicId),
  ],
);

/**
 * 7. sessions — Server-Side Revocable Sessions
 * Only SHA-256 `token_hash` is persisted — never raw bearer/cookie tokens.
 */
export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id').notNull(),
    userId: uuid('user_id').notNull(),
    tokenHash: text('token_hash').notNull(),
    deviceLabel: text('device_label'),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    mfaVerifiedAt: timestamp('mfa_verified_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('sessions_token_hash_uk').on(table.tokenHash),
    foreignKey({
      name: 'sessions_clinic_user_fk',
      columns: [table.clinicId, table.userId],
      foreignColumns: [users.clinicId, users.id],
    }).onDelete('cascade'),
    index('sessions_clinic_user_idx').on(table.clinicId, table.userId),
    index('sessions_expires_at_idx').on(table.expiresAt),
  ],
);

/**
 * 8. audit_logs — Append-Only Tenant-Scoped Audit Trail
 * `app_user` gets SELECT and INSERT only (UPDATE/DELETE revoked).
 * Never store passwords, secrets, tokens, or identifiable patient medical details.
 */
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    actorUserId: uuid('actor_user_id'),
    action: text('action').notNull(),
    resourceType: text('resource_type').notNull(),
    resourceId: text('resource_id'),
    metadata: jsonb('metadata').notNull().default({}),
    ipAddress: text('ip_address'),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    foreignKey({
      name: 'audit_logs_clinic_actor_fk',
      columns: [table.clinicId, table.actorUserId],
      foreignColumns: [users.clinicId, users.id],
    }).onDelete('set null'),
    index('audit_logs_clinic_occurred_idx').on(table.clinicId, table.occurredAt),
    index('audit_logs_resource_idx').on(table.clinicId, table.resourceType, table.resourceId),
  ],
);
