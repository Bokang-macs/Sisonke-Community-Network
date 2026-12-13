# 05 — Security & POPIA Compliance

- **Zero Household PII Exposure**: Public maps and donor impact views expose only ward-level aggregated counts and non-PII summaries.
- **ID Hashing**: Raw national IDs are HMAC-SHA256 hashed (`sisonke_hash_id()`) using `ID_HASH_SECRET`.
- **Admin Isolation**: `/admin/*` pages strictly require `platform_admin` role (`sisonke_require_portal_role(['platform_admin'])`).
- **SSRF Protection**: `sisonke_validate_outbound_url()` blocks loopback, private RFC1918, link-local, and cloud metadata IPs on all outbound curl calls.
- **Threat Feed Honesty**: Unavailable threat intelligence providers return `status: 'unavailable'`, never `'clean'`.
- **CSRF & Cookies**: HttpOnly `SameSite=Lax` cookies (`Secure` on HTTPS) + constant-time `hash_equals` CSRF checks.
