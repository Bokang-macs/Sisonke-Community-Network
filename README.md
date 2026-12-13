# Sisonke Community Network

*Together We Build Stronger Communities.*

Sisonke Community Network is an installable Progressive Web App (PWA) for community intelligence, verified public/NGO schemes discovery (SASSA, NSFAS, YES, SETA, NYDA, SEDA, school feeding, and municipal free basic services), transparent donor matching, volunteer field delivery confirmation, and AAA-governed resource distribution across Africa.

---

## Strict 4-Role Architecture & Isolation

Every user signs in under one of **4 strictly isolated roles**, enforced on both the server (RBAC + API guards + AAA audit logging of `authorization_denied`) and client workspace navigation:

1. **Community Member (`community_member`)**
   - **Capabilities**: Browse verified schemes & grant directories, check grant eligibility ("Am I Eligible?"), submit assistance requests, **confirm when help has been received**, file appeals or service complaints, apply to youth/skills opportunities, manage household & minor dependants, keep contact & settlement details up to date, and report scams or anyone demanding an application fee.
   - **Safeguards**: Truthful information pledge, zero application fees guarantee, and strict privacy isolation (only you can access your household and request history).

2. **Donor (`donor`)**
   - **Capabilities**: Search real-time community needs & campaigns, register donations or make pledges, track Admin review status (`Pending Admin Approval`, `Accepted`, `Rejected` with reason, `Delivered`, `Plan Changed`), **say early if plans change**, view aggregated **zero-PII Community Impact Stories**, view verified drop-off hubs, publish opportunities, and inspect Donor Dashboard D3 status bar & delivery line graphs.
   - **Safeguards**: Deliver pledged items on time and in safe, usable condition; never contact recipients privately (zero recipient PII exposed to donors).

3. **Volunteer (`volunteer`)**
   - **Capabilities**: View and claim community delivery tasks, track Admin claim status (`Pending Admin Approval`, `Assigned`, `Rejected` with reason, `Completed`, `Cannot Complete`), **confirm deliveries to communities**, **report early if unable to complete a task**, update skills & availability, inspect struggling wards, report child/field safety concerns, and view Volunteer Dashboard D3 task bar & delivery line graphs.
   - **Safeguards**: Protect people's personal information, never ask recipients for payment or favors, and escalate safety concerns (especially involving children).

4. **Platform Administrator (`platform_admin`)**
   - **Capabilities**: Unified **Approvals & Appeals Command** (nothing goes live before Admin Accept or Reject with written reasons across requests, donations, discover/workflow pledges, volunteer claims, opportunity posts, user verifications, community appeals, and scam/fee reports), **D3.js Donation Distribution Dashboard**, **Urgent Needs & Struggling Communities line graphs**, Resource Matching Engine, Identity & Household Verification Hub, Fraud & Cybersecurity Threat Intel, and **CSV, Excel (`.xlsx`), and watermarked PDF (with Sisonke logo)** exports.
   - **Strict Isolation**: Platform Administrators manage operations and governance **only** — Member-only pages (`Household`, `Schemes Directory`, `Eligibility Checker`, `Appeals`) and assistance request forms are strictly excluded from the Admin workspace and blocked (`403 Forbidden`) at the API layer.

---

## Two PHP Apps in This Repository

1. **Root app (PWA + PHP API)**  
   `index.php`, `public/` (client JS/CSS/PWA assets) and `api/` (PHP router and routes). Runs on XAMPP / Apache or any PHP 7.4+ / 8.x host. No Node.js, npm or build step is needed.
2. **Modular PHP 8.1+ / MySQL App (`/Sisonke Community Network/`)**  
   Structured for **XAMPP / Apache + MySQL** deployment with PDO prepared statements, CSRF guards, role-isolated portals (`actors/members`, `actors/volunteers`, `actors/donators`, `admin/`), consolidated schema in `database/schema.sql`, and mock/seed data in `database/seed_mock.sql`.

> **Production Recommendation:** Pick **one** stack when deploying for real users and use **MySQL over HTTPS** (`TRUST_HTTPS=1`, `DEMO_MODE=false`, and a strong `SESSION_SECRET`).

---

## Quick Start (PHP)

```bash
cp .env.example .env     # then fill in the values you need
php -S localhost:8000 -t . # quick local server (or copy the folder into XAMPP htdocs)
```

---

## Demo & XAMPP Test Accounts (`Machete@15`)

Password for **all** demo and XAMPP seeded accounts (override via `DEMO_SEED_PASSWORD`, or set `DEMO_MODE=false` to disable demo accounts): **`Machete@15`**

### Demo Accounts (`Machete@15`)

| Role | Email | Key Workflows |
| :--- | :--- | :--- |
| **Community Member** | `member.matsulu@sisonke.demo` | Schemes, eligibility checker, requests, confirm receipt, appeals, report scams/fees |
| **Donor** | `donor.ubuntu@sisonke.demo` | Search community needs, pledge/donate, plan-change notice, zero-PII impact stories, D3 charts |
| **Volunteer** | `volunteer.mbombela@sisonke.demo` | Claim & view tasks, confirm community deliveries, report unable early, child safety desk, D3 charts |
| **Platform Administrator** | `coordinator@sisonke.demo` | Admin Accept/Reject gatekeeper, D3 distribution & struggling-community line graphs, AAA audit, CSV/Excel/PDF exports |

### XAMPP MySQL Setup (`sisonke_community_network`)
1. Start Apache and MySQL in XAMPP Control Panel (defaults: host `127.0.0.1`, port `3306`, user `root`, blank password).
2. Open **phpMyAdmin** (`http://localhost/phpmyadmin`) → **Import** → select `database/schema.sql` (or `Sisonke Community Network/database/schema/schema.sql`) → **Go** to create the database and all tables.
3. Then click **Import** again → select `database/seed_mock.sql` (or `Sisonke Community Network/database/seeds/seed_mock.sql`) → **Go** to load all reference and mock data.
4. XAMPP test logins (password **`Machete@15`**): `admin@sisonke.test`, `thandi.member@sisonke.test`, `sipho.member@sisonke.test`, `lerato.member@sisonke.test`, `donor.ubuntu@sisonke.test`, `donor.machete@sisonke.test`, `kagiso.volunteer@sisonke.test`, `zanele.volunteer@sisonke.test`.

---

## Key Features & Safeguards

- **Authentication, Authorization & Accounting (AAA)**: Session cookies (`HttpOnly`, `SameSite`), CSRF tokens on state mutations, login rate limiting, bcrypt password hashing (`Machete@15` for seeded demo accounts), role-based view/API enforcement, and immutable audit trails logging `authorization_denied`, approvals, rejections, and exports.
- **Sticky Navigation & Light/Dark Mode**: Persistent sticky sidebar with role-contextual subtitles and a Light/Dark theme toggle directly beside **Sign out** (both desktop sidebar and mobile drawer), with high-contrast styling across all cards, charts, inputs, selects, and tables.
- **5-Step Guided Registration Wizard**: Supports 54 African countries, settlement auto-create / auto-join, minor (<18) guardian protection, strictly separated education & school-staff records, optional ID hashing, and anti-scam + POPIA consent locks.
- **D3.js Role Dashboards**:
  - **Admin**: Urgent Needs multi-series line graph, Struggling Communities gap vs. coverage line graph, Distribution Volume vs. 24h SLA turnaround bubble/bar charts.
  - **Donor**: Donation & Pledge Status bar graph + Monthly Pledged vs. Delivered line graph.
  - **Volunteer**: Task & Claim Status bar graph + Monthly Community Deliveries & Households Reached line graph.
- **15-Item Pagination**: Long lists and queues paginate cleanly at **15 items per page** (`Previous` / page numbers / `Next`).
- **Official Exports (CSV, Excel `.xlsx`, Watermarked PDF)**: Export reports strictly in **CSV**, **Excel (`.xlsx`)**, or **PDF** embedded with the official Sisonke logo and diagonal watermark (JSON export is disabled).
- **Installable PWA & Multilingual Accessibility**: Works offline for saved schemes (`sw.js`, `manifest.json`), supports 6 languages (English, isiZulu, Siswati, Xitsonga, Sepedi, Afrikaans), Data-Saver, Large Text, and High Contrast modes.
- **Gemini AI & Google Maps Grounding**: Grounded community intelligence assistant with prompt-injection & SA ID number filters, plus Maps pin verification.

---

## Key Environment Variables (`.env.example`)

- **Required in production:** `SESSION_SECRET`, `TRUST_HTTPS=1`, `DEMO_MODE=false`
- **Optional (graceful degradation if omitted):** `GEMINI_API_KEY`, `GEMINI_MODEL`, `GOOGLE_MAPS_API_KEY`, `DB_*` (MySQL/XAMPP), `BREVO_*` (email notifications), `VIRUSTOTAL_API_KEY`, `ABUSEIPDB_API_KEY`, `OTX_API_KEY`

## Roles, Pages and Approval Rules

| Role | Main pages | Responsibilities |
| :--- | :--- | :--- |
| Community member | Schemes, Eligibility, Assistance, Appeals, Safety | Be truthful, keep contacts current, confirm receipt, report scams and fee requests |
| Donor | Discover needs, Donations, Impact stories, Safety | Deliver on time, give safe items, report plan changes, no private contact with recipients |
| Volunteer | Assignments, Distributions, Safety | Finish tasks or report you cannot, protect data, never ask for payment, report child safety concerns |
| Administrator | Approvals, dashboards, verification, audit | Accept or reject with fair reasons |

- Requests and pledges start as pending until an administrator decides.
- A volunteer can confirm a workflow delivery only after an administrator assigns it to them.
- A member can confirm receipt only after help is allocated or delivered.
- **My responsibilities** (sidebar) shows each role's duties. Signing out clears cached API data on the device.
- Demo password: `Machete@15`. Set `DEMO_MODE=false` before real use.

## Known Limitations
- The admin needs timeline chart estimates earlier months from current totals; it is not real history.
- The PHP version in `Sisonke Community Network/` was not updated or tested in this pass.
