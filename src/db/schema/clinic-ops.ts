import {
  bigint,
  boolean,
  check,
  customType,
  date,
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

const tstzrange = customType<{ data: string }>({
  dataType() {
    return 'tstzrange';
  },
});

export const clinicSettings = pgTable('clinic_settings', {
  clinicId: uuid('clinic_id')
    .primaryKey()
    .references(() => clinics.id, { onDelete: 'restrict' }),
  logoStorageKey: text('logo_storage_key'),
  brandColorHex: text('brand_color_hex').default('#0f766e'),
  address: text('address'),
  city: text('city'),
  wilaya: text('wilaya'),
  commune: text('commune'),
  businessInfo: jsonb('business_info').notNull().default({}),
  phone: text('phone'),
  email: text('email'),
  timezone: text('timezone').notNull().default('Africa/Algiers'),
  currency: text('currency').notNull().default('DZD'),
  openingHours: jsonb('opening_hours').notNull().default({}),
  holidays: jsonb('holidays').notNull().default([]),
  bookingRules: jsonb('booking_rules').notNull().default({}),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const clinicServices = pgTable(
  'clinic_services',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    nameAr: text('name_ar').notNull(),
    nameFr: text('name_fr').notNull(),
    nameEn: text('name_en'),
    priceDzd: bigint('price_dzd', { mode: 'bigint' }).notNull(),
    durationMinutes: integer('duration_minutes').notNull().default(30),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('clinic_services_clinic_id_uk').on(t.clinicId, t.id),
    check('clinic_services_price_nonneg_ck', sql`${t.priceDzd} >= 0`),
    check('clinic_services_duration_pos_ck', sql`${t.durationMinutes} > 0`),
  ],
);

export const treatmentRooms = pgTable(
  'treatment_rooms',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    isActive: boolean('is_active').notNull().default(true),
  },
  (t) => [uniqueIndex('treatment_rooms_clinic_id_uk').on(t.clinicId, t.id)],
);

export const staffSchedules = pgTable(
  'staff_schedules',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id').notNull(),
    userId: uuid('user_id').notNull(),
    dayOfWeek: integer('day_of_week').notNull(), // 0=Sun .. 6=Sat
    startMinute: integer('start_minute').notNull(),
    endMinute: integer('end_minute').notNull(),
    breaks: jsonb('breaks').notNull().default([]),
  },
  (t) => [
    foreignKey({
      name: 'staff_schedules_clinic_user_fk',
      columns: [t.clinicId, t.userId],
      foreignColumns: [users.clinicId, users.id],
    }).onDelete('cascade'),
    check('staff_schedules_dow_ck', sql`${t.dayOfWeek} BETWEEN 0 AND 6`),
  ],
);

export const patients = pgTable(
  'patients',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    fullName: text('full_name').notNull(),
    phoneE164: text('phone_e164'),
    email: text('email'),
    birthDate: date('birth_date'),
    nationalIdEncrypted: text('national_id_encrypted'),
    emergencyContactName: text('emergency_contact_name'),
    emergencyContactPhone: text('emergency_contact_phone'),
    address: text('address'),
    consentStatus: text('consent_status').notNull().default('pending'),
    preferredLocale: text('preferred_locale').notNull().default('ar'),
    duplicateHash: text('duplicate_hash'),
    archived: boolean('archived').notNull().default(false),
    retentionUntil: timestamp('retention_until', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('patients_clinic_id_uk').on(t.clinicId, t.id),
    index('patients_clinic_name_idx').on(t.clinicId, t.fullName),
    index('patients_clinic_phone_idx').on(t.clinicId, t.phoneE164),
  ],
);

export const patientConsents = pgTable(
  'patient_consents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id').notNull(),
    patientId: uuid('patient_id').notNull(),
    purpose: text('purpose').notNull(), // care | reminders | marketing | cross_border
    channel: text('channel'),
    granted: boolean('granted').notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (t) => [
    foreignKey({
      name: 'patient_consents_clinic_patient_fk',
      columns: [t.clinicId, t.patientId],
      foreignColumns: [patients.clinicId, patients.id],
    }).onDelete('cascade'),
    index('patient_consents_clinic_patient_idx').on(t.clinicId, t.patientId),
  ],
);

export const appointments = pgTable(
  'appointments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id').notNull(),
    patientId: uuid('patient_id').notNull(),
    doctorId: uuid('doctor_id').notNull(),
    roomId: uuid('room_id'),
    serviceId: uuid('service_id'),
    slotRange: tstzrange('slot_range').notNull(),
    status: text('status').notNull().default('pending_approval'),
    sourceChannel: text('source_channel').notNull().default('staff'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('appointments_clinic_id_uk').on(t.clinicId, t.id),
    foreignKey({
      name: 'appointments_clinic_patient_fk',
      columns: [t.clinicId, t.patientId],
      foreignColumns: [patients.clinicId, patients.id],
    }).onDelete('restrict'),
    foreignKey({
      name: 'appointments_clinic_doctor_fk',
      columns: [t.clinicId, t.doctorId],
      foreignColumns: [users.clinicId, users.id],
    }).onDelete('restrict'),
    foreignKey({
      name: 'appointments_clinic_room_fk',
      columns: [t.clinicId, t.roomId],
      foreignColumns: [treatmentRooms.clinicId, treatmentRooms.id],
    }).onDelete('set null'),
    foreignKey({
      name: 'appointments_clinic_service_fk',
      columns: [t.clinicId, t.serviceId],
      foreignColumns: [clinicServices.clinicId, clinicServices.id],
    }).onDelete('set null'),
    check(
      'appointments_status_ck',
      sql`${t.status} IN ('pending_approval', 'scheduled', 'confirmed', 'checked_in', 'completed', 'canceled', 'no_show')`,
    ),
    index('appointments_clinic_doctor_idx').on(t.clinicId, t.doctorId),
  ],
);

export const appointmentEvents = pgTable(
  'appointment_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id').notNull(),
    appointmentId: uuid('appointment_id').notNull(),
    eventType: text('event_type').notNull(),
    actorUserId: uuid('actor_user_id'),
    metadata: jsonb('metadata').notNull().default({}),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: 'appt_events_clinic_appt_fk',
      columns: [t.clinicId, t.appointmentId],
      foreignColumns: [appointments.clinicId, appointments.id],
    }).onDelete('cascade'),
  ],
);

export const waitlistEntries = pgTable(
  'waitlist_entries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id').notNull(),
    patientId: uuid('patient_id').notNull(),
    preferredDoctorId: uuid('preferred_doctor_id'),
    preferredWindow: text('preferred_window'),
    status: text('status').notNull().default('waiting'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: 'waitlist_clinic_patient_fk',
      columns: [t.clinicId, t.patientId],
      foreignColumns: [patients.clinicId, patients.id],
    }).onDelete('cascade'),
  ],
);
