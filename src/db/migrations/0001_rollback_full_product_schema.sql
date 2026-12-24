-- ==============================================================================
-- Rollback Script: 0001_rollback_full_product_schema.sql
-- WARNING: DESTRUCTIVE! Drops all 42 tables added in Stage 3B.
-- Run ONLY manually on non-production / disposable dev databases after explicit
-- approval and verified backup. Does NOT touch Phase 2 foundation tables.
-- ==============================================================================

BEGIN;

-- 4. AI, messaging & automation
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS ai_execution_logs;
DROP TABLE IF EXISTS background_jobs;
DROP TABLE IF EXISTS automation_workflows;
DROP TABLE IF EXISTS booking_requests;
DROP TABLE IF EXISTS knowledge_entries;
DROP TABLE IF EXISTS messages;
DROP TABLE IF EXISTS conversations;
DROP TABLE IF EXISTS channel_accounts;

-- 3. Inventory, finance, documents & clinical
DROP TABLE IF EXISTS stock_movements;
DROP TABLE IF EXISTS inventory_items;
DROP TABLE IF EXISTS suppliers;
DROP TABLE IF EXISTS cash_register_sessions;
DROP TABLE IF EXISTS expenses;
DROP TABLE IF EXISTS credit_notes;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS invoice_lines;
DROP TABLE IF EXISTS invoices;
DROP TABLE IF EXISTS clinic_invoice_sequences;
DROP TABLE IF EXISTS patient_documents;
DROP TABLE IF EXISTS prescriptions;
DROP TABLE IF EXISTS treatment_sessions;
DROP TABLE IF EXISTS treatment_plans;
DROP TABLE IF EXISTS odontogram_entries;
DROP TABLE IF EXISTS clinical_record_versions;
DROP TABLE IF EXISTS clinical_records;

-- 2. Clinic ops & appointments
DROP TABLE IF EXISTS waitlist_entries;
DROP TABLE IF EXISTS appointment_events;
DROP TABLE IF EXISTS appointments;
DROP TABLE IF EXISTS patient_consents;
DROP TABLE IF EXISTS patients;
DROP TABLE IF EXISTS staff_schedules;
DROP TABLE IF EXISTS treatment_rooms;
DROP TABLE IF EXISTS clinic_services;
DROP TABLE IF EXISTS clinic_settings;

-- 1. Platform control plane & SaaS billing
DROP TABLE IF EXISTS support_access_grants;
DROP TABLE IF EXISTS clinic_usage_counters;
DROP TABLE IF EXISTS subscription_invoices;
DROP TABLE IF EXISTS clinic_subscriptions;
DROP TABLE IF EXISTS subscription_plans;
DROP TABLE IF EXISTS platform_audit_logs;
DROP TABLE IF EXISTS platform_admins;

COMMIT;
