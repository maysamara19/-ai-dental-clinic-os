-- Rollback 0004: Restore DELETE privileges to app_user on clinical & consent tables

GRANT DELETE ON TABLE patient_consents TO app_user;
GRANT DELETE ON TABLE odontogram_entries TO app_user;
GRANT DELETE ON TABLE prescriptions TO app_user;
