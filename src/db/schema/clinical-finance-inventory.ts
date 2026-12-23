import {
  bigint,
  boolean,
  check,
  date,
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
import { clinics, users } from './foundation';
import { patients } from './clinic-ops';

/** Clinical Records (Versioned / Immutable History) */
export const clinicalRecords = pgTable(
  'clinical_records',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id').notNull(),
    patientId: uuid('patient_id').notNull(),
    recordType: text('record_type').notNull(), // history | allergy | exam | note
    currentVersion: integer('current_version').notNull().default(1),
    authorId: uuid('author_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('clinical_records_clinic_id_uk').on(t.clinicId, t.id),
    foreignKey({
      name: 'clinical_records_clinic_patient_fk',
      columns: [t.clinicId, t.patientId],
      foreignColumns: [patients.clinicId, patients.id],
    }).onDelete('restrict'),
    foreignKey({
      name: 'clinical_records_clinic_author_fk',
      columns: [t.clinicId, t.authorId],
      foreignColumns: [users.clinicId, users.id],
    }).onDelete('restrict'),
  ],
);

export const clinicalRecordVersions = pgTable(
  'clinical_record_versions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id').notNull(),
    recordId: uuid('record_id').notNull(),
    versionNumber: integer('version_number').notNull(),
    payloadEncrypted: text('payload_encrypted').notNull(),
    editedBy: uuid('edited_by').notNull(),
    changeReason: text('change_reason').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('clinical_versions_record_ver_uk').on(t.recordId, t.versionNumber),
    foreignKey({
      name: 'clinical_versions_clinic_record_fk',
      columns: [t.clinicId, t.recordId],
      foreignColumns: [clinicalRecords.clinicId, clinicalRecords.id],
    }).onDelete('restrict'),
  ],
);

export const odontogramEntries = pgTable(
  'odontogram_entries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id').notNull(),
    patientId: uuid('patient_id').notNull(),
    toothNumberFdi: integer('tooth_number_fdi').notNull(),
    surface: text('surface'),
    condition: text('condition').notNull(),
    notes: text('notes'),
    recordedBy: uuid('recorded_by').notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: 'odontogram_clinic_patient_fk',
      columns: [t.clinicId, t.patientId],
      foreignColumns: [patients.clinicId, patients.id],
    }).onDelete('restrict'),
  ],
);

export const treatmentPlans = pgTable(
  'treatment_plans',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id').notNull(),
    patientId: uuid('patient_id').notNull(),
    doctorId: uuid('doctor_id').notNull(),
    title: text('title').notNull(),
    status: text('status').notNull().default('draft'),
    estimatedTotalDzd: bigint('estimated_total_dzd', { mode: 'bigint' }).notNull().default(0n),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('treatment_plans_clinic_id_uk').on(t.clinicId, t.id),
    foreignKey({
      name: 'treatment_plans_clinic_patient_fk',
      columns: [t.clinicId, t.patientId],
      foreignColumns: [patients.clinicId, patients.id],
    }).onDelete('restrict'),
  ],
);

export const treatmentSessions = pgTable(
  'treatment_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id').notNull(),
    planId: uuid('plan_id').notNull(),
    doctorId: uuid('doctor_id').notNull(),
    summary: text('summary').notNull(),
    performedAt: timestamp('performed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: 'treatment_sessions_clinic_plan_fk',
      columns: [t.clinicId, t.planId],
      foreignColumns: [treatmentPlans.clinicId, treatmentPlans.id],
    }).onDelete('restrict'),
  ],
);

export const prescriptions = pgTable(
  'prescriptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id').notNull(),
    patientId: uuid('patient_id').notNull(),
    doctorId: uuid('doctor_id').notNull(),
    itemsJson: jsonb('items_json').notNull(),
    approvedByDoctorAt: timestamp('approved_by_doctor_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: 'prescriptions_clinic_patient_fk',
      columns: [t.clinicId, t.patientId],
      foreignColumns: [patients.clinicId, patients.id],
    }).onDelete('restrict'),
  ],
);

export const patientDocuments = pgTable(
  'patient_documents',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id').notNull(),
    patientId: uuid('patient_id').notNull(),
    storageKey: text('storage_key').notNull(),
    mimeType: text('mime_type').notNull(),
    byteSize: bigint('byte_size', { mode: 'bigint' }).notNull(),
    sha256Checksum: text('sha256_checksum').notNull(),
    docCategory: text('doc_category').notNull(), // xray | consent | invoice | clinical | admin
    uploadedBy: uuid('uploaded_by').notNull(),
    retentionUntil: timestamp('retention_until', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('patient_documents_storage_key_uk').on(t.storageKey),
    foreignKey({
      name: 'patient_docs_clinic_patient_fk',
      columns: [t.clinicId, t.patientId],
      foreignColumns: [patients.clinicId, patients.id],
    }).onDelete('restrict'),
  ],
);

/** Financial Management (Integer DZD Only) */
export const clinicInvoiceSequences = pgTable(
  'clinic_invoice_sequences',
  {
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    fiscalYear: integer('fiscal_year').notNull(),
    lastNumber: bigint('last_number', { mode: 'bigint' }).notNull().default(0n),
  },
  (t) => [primaryKey({ columns: [t.clinicId, t.fiscalYear] })],
);

export const invoices = pgTable(
  'invoices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id').notNull(),
    patientId: uuid('patient_id').notNull(),
    invoiceNumber: text('invoice_number').notNull(),
    totalDzd: bigint('total_dzd', { mode: 'bigint' }).notNull(),
    status: text('status').notNull().default('issued'),
    issuedAt: timestamp('issued_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('invoices_clinic_id_uk').on(t.clinicId, t.id),
    uniqueIndex('invoices_clinic_number_uk').on(t.clinicId, t.invoiceNumber),
    foreignKey({
      name: 'invoices_clinic_patient_fk',
      columns: [t.clinicId, t.patientId],
      foreignColumns: [patients.clinicId, patients.id],
    }).onDelete('restrict'),
    check('invoices_total_nonneg_ck', sql`${t.totalDzd} >= 0`),
  ],
);

export const invoiceLines = pgTable(
  'invoice_lines',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id').notNull(),
    invoiceId: uuid('invoice_id').notNull(),
    label: text('label').notNull(),
    quantity: integer('quantity').notNull(),
    unitPriceDzd: bigint('unit_price_dzd', { mode: 'bigint' }).notNull(),
  },
  (t) => [
    foreignKey({
      name: 'invoice_lines_clinic_invoice_fk',
      columns: [t.clinicId, t.invoiceId],
      foreignColumns: [invoices.clinicId, invoices.id],
    }).onDelete('restrict'),
    check('invoice_lines_qty_pos_ck', sql`${t.quantity} > 0`),
    check('invoice_lines_price_nonneg_ck', sql`${t.unitPriceDzd} >= 0`),
  ],
);

export const payments = pgTable(
  'payments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id').notNull(),
    invoiceId: uuid('invoice_id').notNull(),
    amountDzd: bigint('amount_dzd', { mode: 'bigint' }).notNull(),
    method: text('method').notNull(), // cash | baridimob_manual | future_provider
    verificationStatus: text('verification_status').notNull().default('recorded'),
    verifiedBy: uuid('verified_by'),
    referenceCode: text('reference_code'),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: 'payments_clinic_invoice_fk',
      columns: [t.clinicId, t.invoiceId],
      foreignColumns: [invoices.clinicId, invoices.id],
    }).onDelete('restrict'),
    check('payments_amount_pos_ck', sql`${t.amountDzd} > 0`),
  ],
);

export const creditNotes = pgTable(
  'credit_notes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id').notNull(),
    invoiceId: uuid('invoice_id').notNull(),
    amountDzd: bigint('amount_dzd', { mode: 'bigint' }).notNull(),
    reason: text('reason').notNull(),
    approvedBy: uuid('approved_by').notNull(),
    issuedAt: timestamp('issued_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: 'credit_notes_clinic_invoice_fk',
      columns: [t.clinicId, t.invoiceId],
      foreignColumns: [invoices.clinicId, invoices.id],
    }).onDelete('restrict'),
    check('credit_notes_amount_pos_ck', sql`${t.amountDzd} > 0`),
  ],
);

export const expenses = pgTable(
  'expenses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    category: text('category').notNull(),
    description: text('description').notNull(),
    amountDzd: bigint('amount_dzd', { mode: 'bigint' }).notNull(),
    incurredOn: date('incurred_on').notNull(),
    recordedBy: uuid('recorded_by').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [check('expenses_amount_pos_ck', sql`${t.amountDzd} > 0`)],
);

export const cashRegisterSessions = pgTable(
  'cash_register_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    openedBy: uuid('opened_by').notNull(),
    closedBy: uuid('closed_by'),
    openingBalanceDzd: bigint('opening_balance_dzd', { mode: 'bigint' }).notNull().default(0n),
    closingBalanceDzd: bigint('closing_balance_dzd', { mode: 'bigint' }),
    expectedBalanceDzd: bigint('expected_balance_dzd', { mode: 'bigint' }),
    openedAt: timestamp('opened_at', { withTimezone: true }).notNull().defaultNow(),
    closedAt: timestamp('closed_at', { withTimezone: true }),
  },
  (t) => [index('cash_register_clinic_idx').on(t.clinicId)],
);

/** Inventory & Supplies */
export const suppliers = pgTable(
  'suppliers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    phone: text('phone'),
    email: text('email'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('suppliers_clinic_id_uk').on(t.clinicId, t.id)],
);

export const inventoryItems = pgTable(
  'inventory_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'restrict' }),
    category: text('category').notNull(),
    name: text('name').notNull(),
    sku: text('sku'),
    quantity: integer('quantity').notNull().default(0),
    minThreshold: integer('min_threshold').notNull().default(5),
    unitCostDzd: bigint('unit_cost_dzd', { mode: 'bigint' }).notNull().default(0n),
    expiryDate: date('expiry_date'),
    supplierId: uuid('supplier_id'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('inventory_items_clinic_id_uk').on(t.clinicId, t.id),
    check('inventory_qty_nonneg_ck', sql`${t.quantity} >= 0`),
    check('inventory_cost_nonneg_ck', sql`${t.unitCostDzd} >= 0`),
  ],
);

export const stockMovements = pgTable(
  'stock_movements',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    clinicId: uuid('clinic_id').notNull(),
    itemId: uuid('item_id').notNull(),
    deltaQuantity: integer('delta_quantity').notNull(),
    reason: text('reason').notNull(),
    actorUserId: uuid('actor_user_id').notNull(),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    foreignKey({
      name: 'stock_movements_clinic_item_fk',
      columns: [t.clinicId, t.itemId],
      foreignColumns: [inventoryItems.clinicId, inventoryItems.id],
    }).onDelete('restrict'),
  ],
);
