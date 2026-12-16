# 02 — Database Guide (88-Table MySQL Schema & Seed Data)

- **`database/schema.sql`**: Defines 88 InnoDB tables (`utf8mb4_unicode_ci`) with foreign keys and status indexes across RBAC, 54 African countries, ward needs assessments, 10-stage assistance requests, donations, pledges, delivery confirmations, volunteer assignments, schemes, safety reports, security alerts, POPIA data requests, and audit logs. It includes household support choices and safely applies the required indexes/column when re-imported.
- **`database/demo.sql`**: Seeds 4 roles, 8 permissions, 54 African countries, 6 resource categories (`food`, `clothing`, `school_supplies`, `hygiene`, `household`, `water`), 9 beneficiary groups, 9 institution types, sample household support preferences, and demo accounts (password: `Machete@15`).

The database folder contains only `schema.sql` and `demo.sql`. Import `schema.sql` first, followed by `demo.sql`.
