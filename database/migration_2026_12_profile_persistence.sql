-- Sisonke non-destructive production migration
-- Run after schema.sql. No DROP or destructive data operations are used.
SET NAMES utf8mb4;

-- Ensure the named primary administrator is active and verified.
UPDATE users
SET verification_status = 'verified', status = 'active', role_slug = 'platform_admin'
WHERE LOWER(email) = 'admin@sisonke.test';

-- Helpful lookup indexes; duplicate submissions remain protected by the API's
-- transaction-safe existence check so withdrawn applications can be resubmitted.
ALTER TABLE opportunity_applications
  ADD INDEX idx_opportunity_applications_user_status (opportunity_id, user_id, status);
ALTER TABLE assistance_requests
  ADD INDEX idx_assistance_requests_user (user_id, created_at);
