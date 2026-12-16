# Sisonke Community Network

*Together We Build Stronger Communities.*

Sisonke Community Network is an installable Progressive Web App (PWA) for community intelligence, verified public/NGO schemes discovery (SASSA, NSFAS, YES, SETA, NYDA, SEDA, school feeding, and municipal free basic services), transparent donor matching, volunteer field delivery confirmation, and AAA-governed resource distribution across Africa.

---

## Strict 4-Role Architecture & Isolation

Every user signs in under one of **4 strictly isolated roles**, enforced on both the server (RBAC + API guards + AAA audit logging of `authorization_denied`) and client workspace navigation:

1. **Community Member (`community_member`)**
   - **Capabilities**: Browse verified schemes & grant directories, submit assistance requests, **confirm when help has been received**, file appeals or service complaints, apply to youth/skills opportunities, manage household & minor dependants, keep contact & settlement details up to date, and report scams or anyone demanding an application fee. The separate eligibility checker and “Needs & Safe Contact” page are removed.
   - **Safeguards**: Truthful information pledge, zero application fees guarantee, and strict privacy isolation (only you can access your household and request history).

2. **Donor (`donor`)**
   - **Capabilities**: Search real-time community needs & campaigns, register donations or make pledges, track Admin review status (`Pending Admin Approval`, `Accepted`, `Rejected` with reason, `Delivered`, `Plan Changed`), **say early if plans change**, view aggregated **zero-PII Community Impact Stories**, view verified drop-off hubs, publish opportunities, and inspect Donor Dashboard D3 status bar & delivery line graphs.
   - **Safeguards**: Deliver pledged items on time and in safe, usable condition; never contact recipients privately (zero recipient PII exposed to donors).

3. **Volunteer (`volunteer`)**
   - **Capabilities**: View and claim community delivery tasks, track Admin claim status (`Pending Admin Approval`, `Assigned`, `Rejected` with reason, `Completed`, `Cannot Complete`), **confirm deliveries to communities**, **report early if unable to complete a task**, update skills & availability, inspect struggling wards, report child/field safety concerns, and view Volunteer Dashboard D3 task bar & delivery line graphs.
   - **Safeguards**: Protect people's personal information, never ask recipients for payment or favors, and escalate safety concerns (especially involving children).

4. **Platform Administrator (`platform_admin`)**
   - **Capabilities**: Unified **Approvals & Appeals Command** (nothing goes live before Admin Accept or Reject with written reasons across requests, donations, discover/workflow pledges, volunteer claims, opportunity posts, user verifications, community appeals, and scam/fee reports), **D3.js Donation Distribution Dashboard**, **Urgent Needs & Struggling Communities line graphs**, Resource Matching Engine, Identity & Household Verification Hub, Fraud & Cybersecurity Threat Intel, and **CSV, Excel (`.xlsx`), and watermarked PDF (with Sisonke logo)** exports.
   - **Strict Isolation**: Platform Administrators manage operations and governance **only** — Member-only pages (`Household`, `Schemes Directory`, `Appeals`) and assistance request forms are strictly excluded from the Admin workspace and blocked (`403 Forbidden`) at the API layer.

---

## Project Layout and Hosting

The deliverable is the complete PHP application tree: `index.php`, `api/`, `config/`, `includes/`, `actors/`, `admin/`, `public/`, `services/`, and `database/`. It uses PHP, PDO/MySQL, HTML, CSS, and ordinary JavaScript. It does not need Node.js, npm, TypeScript, or a build step.

Deployment target: **InfinityFree**, with the app files uploaded to `htdocs` and MySQL imported through the InfinityFree phpMyAdmin. See [DEPLOY.md](DEPLOY.md). The free hosting database is not remotely accessible from desktop database tools. Run and maintain the app with PHP; Node.js, npm, and a JavaScript build step are not required.

---

## Demo Accounts

The SQL demo seed contains demonstration accounts. Keep `DEMO_MODE=false` for a public deployment and change any demonstration passwords before using seeded accounts.

### Demo Accounts (`Machete@15`)

| Role | Email | Key Workflows |
| :--- | :--- | :--- |
| **Community Member** | `member.matsulu@sisonke.demo` | Schemes, requests, confirm receipt, appeals, report scams/fees |
| **Donor** | `donor.ubuntu@sisonke.demo` | Search community needs, pledge/donate, plan-change notice, zero-PII impact stories, D3 charts |
| **Volunteer** | `volunteer.mbombela@sisonke.demo` | Claim & view tasks, confirm community deliveries, report unable early, child safety desk, D3 charts |
| **Platform Administrator** | `coordinator@sisonke.demo` | Admin Accept/Reject gatekeeper, D3 distribution & struggling-community line graphs, AAA audit, CSV/Excel/PDF exports |

### InfinityFree Database Setup
1. Select the database listed in your InfinityFree control panel in phpMyAdmin.
2. Import `database/schema.sql`, then `database/demo.sql` into a clean database.
3. Copy `.env.infinityfree.example` to `.env`, add your current MySQL password and site URL, then upload all project files and folders to `htdocs`.
4. Review [DEPLOY.md](DEPLOY.md) before going live. Never upload a configured `.env` to a public file sharing service.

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
- **Optional (graceful degradation if omitted):** `GOOGLE_API_KEY` (or `GEMINI_API_KEY`), `GEMINI_MODEL` / `GEMINI_MODELS`, `GOOGLE_MAPS_API_KEY`, `BREVO_*` (email notifications), `VIRUSTOTAL_API_KEY`, `ABUSEIPDB_API_KEY`, `OTX_API_KEY`. Gemini calls run from PHP on the server; the browser never receives the key.

## Roles, Pages and Approval Rules

| Role | Main pages | Responsibilities |
| :--- | :--- | :--- |
| Community member | Schemes, Assistance, Appeals, Safety | Be truthful, keep contacts current, confirm receipt, report scams and fee requests |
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
