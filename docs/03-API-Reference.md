# 03 — REST API Reference (`/api/*`)

All endpoints return JSON containing `{ "ok": true|false, ... }`. State-changing requests validate CSRF (`X-CSRF-Token`) and enforce session authentication & role permissions (`includes/rbac.php`).

## Core Endpoints
- `GET /api/health` — PHP runtime & database mode health check
- `POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`, `POST /api/auth/logout`
- `GET /api/dashboard` — Role-scoped KPIs, communities, requests, pledges, deliveries
- `GET /api/discover/search?q=...` & `GET /api/needs/search?q=...` — Shared-vocabulary weighted matching (`15..99`)
- `GET /api/geo/search?q=...`, `GET /api/geo/reverse?lat=...&lng=...`, `GET /api/maps/config` — Google Maps / OpenStreetMap Nominatim real geocoding
- `POST /api/safety/reports`, `POST /api/security/scan` — Fraud/scam reporting & threat screening
- `GET /api/admin/approvals`, `GET /api/admin/distribution-metrics`, `GET /api/audit/export` — Oversight & D3.js analytics
