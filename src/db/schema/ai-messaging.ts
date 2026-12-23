import {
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
import { patients } from './clinic-ops';

export const channelAccounts = pgTable(
  'channel_accounts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    channel: text('channel').notNull(), // simulated | whatsapp | instagram | messenger | voice
    mode: text('mode').notNull().default('simulated'),
    externalAccountId: text('external_account_id'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('channel_mode_ck', sql`${t.mode} IN ('simulated', 'official')`),
    index('channel_accounts_clinic_idx').on(t.clinicId),
  ],
);

export const conversations = pgTable(
  'conversations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    patientId: uuid('patient_id'),
    channel: text('channel').notNull().default('simulated'),
    externalThreadId: text('external_thread_id'),
    assignedToUserId: uuid('assigned_to_user_id'),
    status: text('status').notNull().default('open'),
    tags: jsonb('tags').notNull().default([]),
    optedOut: boolean('opted_out').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('conversations_clinic_id_uk').on(t.clinicId, t.id),
    foreignKey({
      name: 'conversations_clinic_patient_fk',
      columns: [t.clinicId, t.patientId],
      foreignColumns: [patients.clinicId, patients.id],
    }).onDelete('set null'),
    index('conversations_clinic_status_idx').on(t.clinicId, t.status),
  ],
);

export const messages = pgTable(
  'messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id').notNull(),
    conversationId: uuid('conversation_id').notNull(),
    senderType: text('sender_type').notNull(), // patient | staff | ai | system | internal_note
    body: text('body').notNull(),
    deliveryStatus: text('delivery_status').notNull().default('stored'),
    sanitizedForAi: boolean('sanitized_for_ai').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: 'messages_clinic_conv_fk',
      columns: [t.clinicId, t.conversationId],
      foreignColumns: [conversations.clinicId, conversations.id],
    }).onDelete('cascade'),
    index('messages_clinic_conv_idx').on(t.clinicId, t.conversationId),
  ],
);

export const knowledgeEntries = pgTable(
  'knowledge_entries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    category: text('category').notNull(), // hours | services | prices | faq | policy | aftercare
    locale: text('locale').notNull().default('fr'),
    version: integer('version').notNull().default(1),
    title: text('title').notNull(),
    content: text('content').notNull(),
    isApproved: boolean('is_approved').notNull().default(false),
    approvedBy: uuid('approved_by'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('kb_locale_ck', sql`${t.locale} IN ('ar', 'fr', 'en')`),
    index('kb_clinic_approved_idx').on(t.clinicId, t.isApproved),
  ],
);

export const bookingRequests = pgTable(
  'booking_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id').notNull(),
    conversationId: uuid('conversation_id'),
    requestedStart: timestamp('requested_start', { withTimezone: true }),
    requestedNote: text('requested_note'),
    status: text('status').notNull().default('pending_human_approval'),
    reviewedBy: uuid('reviewed_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: 'booking_req_clinic_conv_fk',
      columns: [t.clinicId, t.conversationId],
      foreignColumns: [conversations.clinicId, conversations.id],
    }).onDelete('set null'),
    foreignKey({
      name: 'booking_req_clinic_reviewer_fk',
      columns: [t.clinicId, t.reviewedBy],
      foreignColumns: [users.clinicId, users.id],
    }).onDelete('set null'),
  ],
);

export const automationWorkflows = pgTable(
  'automation_workflows',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    workflowKey: text('workflow_key').notNull(), // reminder | missed_visit | recall | aftercare
    version: integer('version').notNull().default(1),
    isEnabled: boolean('is_enabled').notNull().default(false),
    config: jsonb('config').notNull().default({}),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('automation_clinic_key_uk').on(t.clinicId, t.workflowKey)],
);

export const backgroundJobs = pgTable(
  'background_jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    jobType: text('job_type').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    payload: jsonb('payload').notNull().default({}),
    status: text('status').notNull().default('queued'),
    attempts: integer('attempts').notNull().default(0),
    maxAttempts: integer('max_attempts').notNull().default(3),
    lastError: text('last_error'),
    runAt: timestamp('run_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('jobs_idempotency_uk').on(t.clinicId, t.idempotencyKey),
    index('jobs_status_run_at_idx').on(t.status, t.runAt),
  ],
);

export const aiExecutionLogs = pgTable(
  'ai_execution_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    provider: text('provider').notNull(),
    action: text('action').notNull(),
    inputTokens: integer('input_tokens').notNull().default(0),
    outputTokens: integer('output_tokens').notNull().default(0),
    escalatedToHuman: boolean('escalated_to_human').notNull().default(false),
    blockedReason: text('blocked_reason'),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('ai_logs_clinic_occurred_idx').on(t.clinicId, t.occurredAt)],
);

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    patientId: uuid('patient_id'),
    channel: text('channel').notNull(),
    category: text('category').notNull(), // reminder | confirmation | recall | marketing | system
    status: text('status').notNull().default('queued'),
    scheduledFor: timestamp('scheduled_for', { withTimezone: true }).notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('notifications_clinic_sched_idx').on(t.clinicId, t.scheduledFor)],
);
