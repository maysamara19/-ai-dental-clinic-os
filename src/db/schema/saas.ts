import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { clinics } from './foundation';

/**
 * Platform Super Admin & Commercial SaaS Control Plane
 * Separate from clinic-level `users` and `roles`.
 */
export const platformAdmins = pgTable(
  'platform_admins',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    email: text('email').notNull(),
    fullName: text('full_name').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: text('role').notNull().default('support_admin'),
    totpEnabled: boolean('totp_enabled').notNull().default(false),
    totpSecretEncrypted: text('totp_secret_encrypted'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('platform_admins_email_uk').on(t.email),
    check('platform_admins_role_ck', sql`${t.role} IN ('super_admin', 'support_admin')`),
  ],
);

export const platformAuditLogs = pgTable(
  'platform_audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    adminId: uuid('admin_id').references(() => platformAdmins.id, { onDelete: 'set null' }),
    targetClinicId: uuid('target_clinic_id').references(() => clinics.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    resourceType: text('resource_type').notNull(),
    resourceId: text('resource_id'),
    metadata: jsonb('metadata').notNull().default({}),
    ipAddress: text('ip_address'),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('platform_audit_occurred_idx').on(t.occurredAt)],
);

export const subscriptionPlans = pgTable(
  'subscription_plans',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull(),
    name: text('name').notNull(),
    monthlyPriceDzd: bigint('monthly_price_dzd', { mode: 'bigint' }).notNull(),
    annualPriceDzd: bigint('annual_price_dzd', { mode: 'bigint' }).notNull(),
    maxUsers: integer('max_users').notNull(),
    maxStorageBytes: bigint('max_storage_bytes', { mode: 'bigint' }).notNull(),
    maxAiTurnsMonthly: integer('max_ai_turns_monthly').notNull(),
    maxMessagesMonthly: integer('max_messages_monthly').notNull(),
    entitlements: jsonb('entitlements').notNull().default({}),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('subscription_plans_code_uk').on(t.code),
    check('sub_plans_monthly_nonneg_ck', sql`${t.monthlyPriceDzd} >= 0`),
    check('sub_plans_annual_nonneg_ck', sql`${t.annualPriceDzd} >= 0`),
  ],
);

export const clinicSubscriptions = pgTable(
  'clinic_subscriptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    planId: uuid('plan_id')
      .notNull()
      .references(() => subscriptionPlans.id, { onDelete: 'restrict' }),
    billingCycle: text('billing_cycle').notNull().default('monthly'),
    status: text('status').notNull().default('trial'),
    trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }),
    currentPeriodStart: timestamp('current_period_start', { withTimezone: true }).notNull(),
    currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }).notNull(),
    graceEndsAt: timestamp('grace_ends_at', { withTimezone: true }),
    canceledAt: timestamp('canceled_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('clinic_subscriptions_clinic_idx').on(t.clinicId),
    check('clinic_sub_cycle_ck', sql`${t.billingCycle} IN ('monthly', 'annual')`),
    check(
      'clinic_sub_status_ck',
      sql`${t.status} IN ('trial', 'active', 'past_due', 'grace_period', 'suspended', 'canceled', 'expired')`,
    ),
  ],
);

export const subscriptionInvoices = pgTable(
  'subscription_invoices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    subscriptionId: uuid('subscription_id')
      .notNull()
      .references(() => clinicSubscriptions.id, { onDelete: 'restrict' }),
    invoiceNumber: text('invoice_number').notNull(),
    amountDzd: bigint('amount_dzd', { mode: 'bigint' }).notNull(),
    status: text('status').notNull().default('issued'),
    paymentMethod: text('payment_method'),
    paymentReference: text('payment_reference'),
    verifiedByAdminId: uuid('verified_by_admin_id').references(() => platformAdmins.id, {
      onDelete: 'set null',
    }),
    issuedAt: timestamp('issued_at', { withTimezone: true }).notNull().defaultNow(),
    paidAt: timestamp('paid_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('subscription_invoices_number_uk').on(t.invoiceNumber),
    index('subscription_invoices_clinic_idx').on(t.clinicId),
    check('sub_invoices_amount_nonneg_ck', sql`${t.amountDzd} >= 0`),
    check('sub_invoices_status_ck', sql`${t.status} IN ('issued', 'paid', 'overdue', 'void')`),
  ],
);

export const clinicUsageCounters = pgTable(
  'clinic_usage_counters',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    periodMonth: text('period_month').notNull(), // YYYY-MM
    activeUsersCount: integer('active_users_count').notNull().default(0),
    patientsCount: integer('patients_count').notNull().default(0),
    appointmentsCount: integer('appointments_count').notNull().default(0),
    aiTurnsUsed: integer('ai_turns_used').notNull().default(0),
    messagesSent: integer('messages_sent').notNull().default(0),
    storageBytesUsed: bigint('storage_bytes_used', { mode: 'bigint' }).notNull().default(0n),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('clinic_usage_period_uk').on(t.clinicId, t.periodMonth)],
);

/**
 * Explicit time-limited support access grants.
 * Zero silent tenant-data bypass for Super Admins.
 */
export const supportAccessGrants = pgTable(
  'support_access_grants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    adminId: uuid('admin_id')
      .notNull()
      .references(() => platformAdmins.id, { onDelete: 'restrict' }),
    reason: text('reason').notNull(),
    scope: text('scope').notNull().default('read_metadata'),
    authorizedByClinicUserId: uuid('authorized_by_clinic_user_id'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('support_grants_clinic_idx').on(t.clinicId)],
);
