import {
  bigint,
  boolean,
  check,
  foreignKey,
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
import { clinics, users } from './foundation';
import { clinicSubscriptions, platformAdmins, subscriptionInvoices, subscriptionPlans } from './saas';

/**
 * Stage 3E — Additive Operational Administration Tables
 * Paired with migration `0002_stage3e_operational_foundation.sql`.
 */

export const teamInvitations = pgTable(
  'team_invitations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    email: text('email').notNull(),
    fullName: text('full_name').notNull(),
    roleSlug: text('role_slug').notNull(),
    /** SHA-256 hash of single-use CSPRNG invitation token. Raw token is never stored. */
    tokenHash: text('token_hash').notNull(),
    invitedByUserId: uuid('invited_by_user_id'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('team_invitations_token_hash_uk').on(t.tokenHash),
    index('team_invitations_clinic_idx').on(t.clinicId),
    index('team_invitations_clinic_email_idx').on(t.clinicId, t.email),
    foreignKey({
      name: 'team_invitations_clinic_inviter_fk',
      columns: [t.clinicId, t.invitedByUserId],
      foreignColumns: [users.clinicId, users.id],
    }).onDelete('set null'),
    check(
      'team_invitations_role_slug_ck',
      sql`${t.roleSlug} IN ('clinic_admin', 'dentist', 'secretary')`,
    ),
  ],
);

export const platformAdminSessions = pgTable(
  'platform_admin_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    adminId: uuid('admin_id')
      .notNull()
      .references(() => platformAdmins.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    mfaVerifiedAt: timestamp('mfa_verified_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('platform_admin_sessions_token_hash_uk').on(t.tokenHash),
    index('platform_admin_sessions_admin_idx').on(t.adminId),
  ],
);

export const clinicOnboardingRequests = pgTable(
  'clinic_onboarding_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicName: text('clinic_name').notNull(),
    clinicSlug: text('clinic_slug').notNull(),
    wilaya: text('wilaya'),
    commune: text('commune'),
    adminFullName: text('admin_full_name').notNull(),
    adminEmail: text('admin_email').notNull(),
    requestedPlanId: uuid('requested_plan_id').references(() => subscriptionPlans.id, {
      onDelete: 'set null',
    }),
    status: text('status').notNull().default('pending'),
    provisionedClinicId: uuid('provisioned_clinic_id').references(() => clinics.id, {
      onDelete: 'set null',
    }),
    reviewedByAdminId: uuid('reviewed_by_admin_id').references(() => platformAdmins.id, {
      onDelete: 'set null',
    }),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('clinic_onboarding_slug_uk').on(t.clinicSlug),
    check(
      'clinic_onboarding_status_ck',
      sql`${t.status} IN ('pending', 'approved', 'provisioned', 'rejected')`,
    ),
  ],
);

export const subscriptionEvents = pgTable(
  'subscription_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    subscriptionId: uuid('subscription_id')
      .notNull()
      .references(() => clinicSubscriptions.id, { onDelete: 'restrict' }),
    fromStatus: text('from_status'),
    toStatus: text('to_status').notNull(),
    fromPlanId: uuid('from_plan_id').references(() => subscriptionPlans.id, {
      onDelete: 'set null',
    }),
    toPlanId: uuid('to_plan_id').references(() => subscriptionPlans.id, {
      onDelete: 'set null',
    }),
    actorAdminId: uuid('actor_admin_id').references(() => platformAdmins.id, {
      onDelete: 'set null',
    }),
    reason: text('reason'),
    metadata: jsonb('metadata').notNull().default({}),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('subscription_events_clinic_idx').on(t.clinicId, t.occurredAt),
    index('subscription_events_sub_idx').on(t.subscriptionId),
  ],
);

export const subscriptionPaymentRecords = pgTable(
  'subscription_payment_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    invoiceId: uuid('invoice_id')
      .notNull()
      .references(() => subscriptionInvoices.id, { onDelete: 'restrict' }),
    amountDzd: bigint('amount_dzd', { mode: 'bigint' }).notNull(),
    paymentMethod: text('payment_method').notNull(), // manual_bank | baridimob_manual | ccp_manual | cash
    externalReference: text('external_reference'),
    status: text('status').notNull().default('pending_verification'),
    recordedByAdminId: uuid('recorded_by_admin_id').references(() => platformAdmins.id, {
      onDelete: 'set null',
    }),
    verifiedByAdminId: uuid('verified_by_admin_id').references(() => platformAdmins.id, {
      onDelete: 'set null',
    }),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('sub_payment_records_clinic_idx').on(t.clinicId),
    index('sub_payment_records_invoice_idx').on(t.invoiceId),
    check('sub_payment_records_amount_pos_ck', sql`${t.amountDzd} > 0`),
    check(
      'sub_payment_records_status_ck',
      sql`${t.status} IN ('pending_verification', 'verified', 'rejected')`,
    ),
    check(
      'sub_payment_records_method_ck',
      sql`${t.paymentMethod} IN ('manual_bank', 'baridimob_manual', 'ccp_manual', 'cash')`,
    ),
  ],
);

export const stage3eSchemaFlags = {
  fixedCurrency: 'DZD',
  defaultTimezone: 'Africa/Algiers',
  teamInviteTtlHours: 72,
  baridimobApiVerified: false as boolean,
} as const;
