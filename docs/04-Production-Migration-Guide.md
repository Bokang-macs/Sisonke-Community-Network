# 04 — Production Migration Guide

1. Provision PHP 8.2+ with `pdo_mysql`, `curl`, `mbstring`, `openssl`, `json`.
2. Copy `.env.example` to `.env` and populate `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS`, `DB_PORT`, `SESSION_SECRET`, `ID_HASH_SECRET`, and optional `GOOGLE_MAPS_API_KEY` / `GEMINI_API_KEY`.
3. Import `database/schema.sql` then `database/demo.sql` (or replace demo passwords before public launch).
4. Ensure `.htaccess` blocks HTTP access to `.env`, `config/`, `includes/`, `services/`, `database/`, `storage/`, and `tests/`.
5. Verify `/sw.js` serves `Content-Type: application/javascript` with `Service-Worker-Allowed: /`.
