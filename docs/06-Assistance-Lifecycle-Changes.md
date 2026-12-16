# Assistance lifecycle changes

This update preserves the supplied project tree and adds a beneficiary verification step after delivery. The app still uses its existing PHP API, MySQL-backed application state, existing RBAC, notification service, and ordinary JavaScript frontend.

## What changed

- Removed the “Am I Eligible?” and “Needs & Safe Contact” entries from the workspace navigation. Existing application files and routes were retained.
- Page navigation now resets the document and workspace scroll positions to the top.
- Device location is requested on app use when browser geolocation is available. Browser denial is respected. Location capture uses a recent cached fix where available and does not wait for high-accuracy GPS.
- A delivery declaration no longer sets beneficiary confirmation or successful completion. The request becomes `AWAITING_CONFIRMATION` and the beneficiary receives an in-app notification.
- The beneficiary’s existing “Confirm Help Received” flow now requires a pending delivery for their own request. Full receipt becomes `CONFIRMED`; partial receipt becomes `PARTIALLY_RECEIVED`; non-receipt becomes `DISPUTED` and sends an administrator notification. Delivery details are retained for investigation.
- Added relational tables for beneficiary delivery confirmations and delivery investigations. The demo seed includes confirmed, awaiting confirmation, partial, and disputed examples.

## InfinityFree setup

1. Create/select the MySQL database in the InfinityFree control panel and import `database/schema.sql`, then `database/demo.sql` through its phpMyAdmin.
2. Copy `.env.infinityfree.example` to `.env`, enter your current DB password, and upload the full project tree into `htdocs`.
3. Open the app over HTTPS. Browser location sharing requires the site to be served securely and permission to be granted.

## Lifecycle smoke checks

1. Sign in as a member and submit a request. Confirm it appears in that member’s request list.
2. Sign in as an administrator and approve or reject the request; rejection requires a reason.
3. Approve a donor match and sign in as the donor to review the assigned item.
4. Sign in as an authorized volunteer and record delivery from Distribution Tracker. Verify the request remains awaiting beneficiary confirmation.
5. Sign in as the beneficiary and use “Confirm Help Received.” Test all, partial, and nothing received. Partial and non-receipt should alert the administrator; non-receipt should remain disputed.
6. As administrator, inspect the request, delivery, in-app notification, and audit event.

## Preserved project files

No existing files or folders were deleted or renamed. No Node.js backend, TypeScript, or new dependency was added. The provided archive contained no Node.js package manifest or TypeScript source files.
