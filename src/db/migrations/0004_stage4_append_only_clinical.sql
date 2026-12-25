-- Migration 0004: Enforce append-only protection on clinical & consent records (Audit F6)
-- Prevents app_user from hard-deleting prescriptions, odontogram entries, or patient consents.

REVOKE DELETE ON TABLE patient_consents FROM app_user;
REVOKE DELETE ON TABLE odontogram_entries FROM app_user;
REVOKE DELETE ON TABLE prescriptions FROM app_user;
