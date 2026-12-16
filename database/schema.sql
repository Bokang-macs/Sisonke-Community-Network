-- ============================================================================
-- Sisonke Community Network — schema.sql  (STRUCTURE ONLY: 88 tables, no data)
-- ============================================================================
-- Compatible with MySQL 8.0+ and MariaDB 10.4+ (including InfinityFree hosting).
-- Does NOT create or select a database, so it imports into whichever database
-- you have selected. Import order: 1) schema.sql   2) demo.sql
--
-- InfinityFree: select your database in phpMyAdmin, then import schema.sql
--               followed by demo.sql. Set the same database name in .env.
-- ============================================================================

SET NAMES utf8mb4;


-- ----------------------------------------------------------------------------
-- 1. Roles, Permissions & Pan-African Geographic Hierarchy
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `roles` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `slug` VARCHAR(40) NOT NULL UNIQUE,
  `label` VARCHAR(80) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `permissions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `slug` VARCHAR(60) NOT NULL UNIQUE,
  `description` VARCHAR(200) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `countries` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `iso_code` CHAR(2) NOT NULL UNIQUE,
  `name` VARCHAR(80) NOT NULL,
  `region_name` VARCHAR(60) NULL,
  `region_group` ENUM('North Africa','West Africa','Central Africa','East Africa','Southern Africa') NULL,
  `admin_level_label` VARCHAR(60) NOT NULL DEFAULT 'Province / Region',
  `sub_admin_level_label` VARCHAR(60) NOT NULL DEFAULT 'District / Municipality',
  `official_languages` TEXT NULL,
  `widely_spoken_languages` TEXT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `regions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `country_id` INT NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `region_type` ENUM('province','county','state','district') DEFAULT 'province',
  FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `administrative_regions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `country_id` INT NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `region_term` VARCHAR(60) NOT NULL DEFAULT 'Province',
  `code` VARCHAR(24) NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_admin_region` (`country_id`, `name`),
  FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `districts` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `country_id` INT NOT NULL,
  `administrative_region_id` INT NULL,
  `name` VARCHAR(120) NOT NULL,
  `district_term` VARCHAR(60) NOT NULL DEFAULT 'District',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_district` (`country_id`, `name`),
  FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`administrative_region_id`) REFERENCES `administrative_regions`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Users, Profiles, Organisations & Communities
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `system_uid` VARCHAR(32) NULL UNIQUE,
  `full_name` VARCHAR(120) NOT NULL,
  `first_name` VARCHAR(80) NULL,
  `middle_name` VARCHAR(80) NULL,
  `surname` VARCHAR(80) NULL,
  `email` VARCHAR(160) NOT NULL UNIQUE,
  `password_hash` VARCHAR(255) NOT NULL,
  `role_slug` ENUM('community_member','donor','volunteer','platform_admin') NOT NULL DEFAULT 'community_member',
  `jurisdiction_level` VARCHAR(64) NULL,
  `jurisdiction_area` VARCHAR(160) NULL,
  `country_name` VARCHAR(80) NOT NULL DEFAULT 'South Africa',
  `province_name` VARCHAR(100) NULL,
  `district_name` VARCHAR(120) NULL,
  `ward_name` VARCHAR(140) NULL,
  `township_name` VARCHAR(140) NULL,
  `village_name` VARCHAR(140) NULL,
  `settlement_type` ENUM('village','township','ward','suburb','settlement') NOT NULL DEFAULT 'village',
  `settlement_name` VARCHAR(160) NULL,
  `community_id` INT NULL,
  `preferred_language` VARCHAR(40) NULL,
  `phone` VARCHAR(40) NULL,
  `alt_phone` VARCHAR(40) NULL,
  `date_of_birth` DATE NULL,
  `gender` VARCHAR(40) NULL,
  `nationality` VARCHAR(80) NULL,
  `avatar_url` VARCHAR(500) NULL,
  `is_minor` TINYINT(1) NOT NULL DEFAULT 0,
  `account_privilege_tier` ENUM('minor_restricted','standard_adult','verified_adult','platform_admin') NOT NULL DEFAULT 'standard_adult',
  `life_statuses` JSON NULL,
  `education_role_type` ENUM('none','student_only','employee_only','both') NOT NULL DEFAULT 'none',
  `physical_address` VARCHAR(255) NULL,
  `gps_lat` DECIMAL(10,7) NULL,
  `gps_lng` DECIMAL(10,7) NULL,
  `verification_status` ENUM('unverified','pending_review','verified','rejected','requires_additional_info','flagged') NOT NULL DEFAULT 'pending_review',
  `profile_details` JSON NULL,
  `popia_consent` TINYINT(1) NOT NULL DEFAULT 0,
  `popia_consent_at` DATETIME NULL,
  `popia_policy_version` VARCHAR(20) NULL,
  `status` ENUM('active','suspended','deactivated') NOT NULL DEFAULT 'active',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_users_role` (`role_slug`, `status`),
  INDEX `idx_users_community` (`community_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_profiles` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL UNIQUE,
  `display_name` VARCHAR(120) NULL,
  `avatar_url` VARCHAR(500) NULL,
  `biography` TEXT NULL,
  `general_location` VARCHAR(160) NULL,
  `age_band` VARCHAR(32) NOT NULL DEFAULT 'unspecified',
  `is_minor_protected` TINYINT(1) NOT NULL DEFAULT 0,
  `interests_json` JSON NULL,
  `skills_json` JSON NULL,
  `community_involvement` TEXT NULL,
  `organisation_affiliation` VARCHAR(180) NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_profiles_location` (`general_location`),
  INDEX `idx_profiles_age_band` (`age_band`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `organisations` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(160) NOT NULL,
  `org_type` ENUM('ngo','charity','business','community_org') NOT NULL DEFAULT 'ngo',
  `registration_number` VARCHAR(80) NULL,
  `country_id` INT NOT NULL,
  `verified` TINYINT(1) NOT NULL DEFAULT 0,
  `owner_user_id` INT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`),
  FOREIGN KEY (`owner_user_id`) REFERENCES `users`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `organisation_locations` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `organisation_id` INT NULL,
  `name` VARCHAR(160) NOT NULL,
  `location_type` ENUM('verified_organisation','collection_point','distribution_centre','community_project') NOT NULL,
  `province` VARCHAR(100) NOT NULL,
  `municipality` VARCHAR(120) NOT NULL,
  `approximate_lat` DECIMAL(9,6) NOT NULL,
  `approximate_lng` DECIMAL(9,6) NOT NULL,
  `contact_summary` VARCHAR(200) NULL,
  `operating_hours` VARCHAR(140) NULL,
  `is_verified` TINYINT(1) NOT NULL DEFAULT 1,
  `privacy_restricted` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_org_locations_type` (`location_type`, `is_verified`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `communities` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(160) NOT NULL,
  `country_id` INT NOT NULL,
  `region_id` INT NOT NULL,
  `district` VARCHAR(120) NOT NULL,
  `ward_name` VARCHAR(140) NULL,
  `township_name` VARCHAR(140) NULL,
  `village_name` VARCHAR(140) NULL,
  `settlement_type` ENUM('village','township','ward','suburb','settlement') NOT NULL DEFAULT 'township',
  `latitude` DECIMAL(10,7) NULL,
  `longitude` DECIMAL(10,7) NULL,
  `population_estimate` INT NOT NULL DEFAULT 0,
  `household_estimate` INT NOT NULL DEFAULT 0,
  `facilities_summary` TEXT NULL,
  `support_status` ENUM('urgent_food','high_clothing','moderate','recently_supported') NOT NULL DEFAULT 'moderate',
  `last_supported_at` TIMESTAMP NULL,
  `created_by` INT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`country_id`) REFERENCES `countries`(`id`),
  FOREIGN KEY (`region_id`) REFERENCES `regions`(`id`),
  FOREIGN KEY (`created_by`) REFERENCES `users`(`id`),
  INDEX `idx_communities_status` (`support_status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `community_groups` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(140) NOT NULL,
  `category` VARCHAR(64) NOT NULL,
  `province` VARCHAR(100) NOT NULL,
  `description` TEXT NULL,
  `is_moderated` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `needs_assessments` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `community_id` INT NOT NULL,
  `submitted_by` INT NOT NULL,
  `food_need_households` INT NOT NULL DEFAULT 0,
  `clothing_need_households` INT NOT NULL DEFAULT 0,
  `school_supply_need` INT NOT NULL DEFAULT 0,
  `unemployment_severity` TINYINT NOT NULL DEFAULT 3,
  `skills_need_summary` TEXT NULL,
  `urgency_score` TINYINT NOT NULL DEFAULT 50,
  `verification_status` ENUM('pending','verified','rejected') NOT NULL DEFAULT 'pending',
  `assessed_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`community_id`) REFERENCES `communities`(`id`),
  FOREIGN KEY (`submitted_by`) REFERENCES `users`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Resources, Requests, Two-Stage Reviews, Campaigns & Donations
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `resource_categories` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `slug` VARCHAR(40) NOT NULL UNIQUE,
  `name` VARCHAR(80) NOT NULL,
  `unit_label` VARCHAR(40) NOT NULL DEFAULT 'units'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `beneficiary_groups` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `slug` VARCHAR(64) NOT NULL UNIQUE,
  `label` VARCHAR(120) NOT NULL,
  `age_band` VARCHAR(32) NOT NULL DEFAULT 'all_ages',
  `requires_minor_safeguard` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `assistance_requests` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `reference_number` VARCHAR(40) NULL UNIQUE,
  `community_id` INT NULL,
  `user_id` INT NOT NULL,
  `category_id` INT NULL,
  `title` VARCHAR(180) NULL,
  `category` VARCHAR(64) NOT NULL DEFAULT 'food',
  `ward_name` VARCHAR(140) NULL,
  `province` VARCHAR(100) NULL,
  `urgency` ENUM('low','medium','high','critical') NOT NULL DEFAULT 'medium',
  `households_affected` INT NOT NULL DEFAULT 1,
  `quantity_requested` INT NOT NULL DEFAULT 1,
  `target_quantity` INT NOT NULL DEFAULT 1,
  `pledged_quantity` INT NOT NULL DEFAULT 0,
  `quantity_fulfilled` INT NOT NULL DEFAULT 0,
  `details` TEXT NOT NULL,
  `urgent` TINYINT(1) NOT NULL DEFAULT 0,
  `status` VARCHAR(48) NOT NULL DEFAULT 'PENDING_ADMIN_REVIEW',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`community_id`) REFERENCES `communities`(`id`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`),
  FOREIGN KEY (`category_id`) REFERENCES `resource_categories`(`id`),
  INDEX `idx_requests_status` (`status`, `urgent`),
  INDEX `idx_assistance_requests_user` (`user_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `request_reviews` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `request_id` INT NOT NULL,
  `admin_user_id` INT NOT NULL,
  `approval_stage` ENUM('stage_1_verification','stage_2_coordination') NOT NULL,
  `decision` ENUM('approved','more_info_required','edited_approved','rejected','assigned_volunteer','closed') NOT NULL,
  `previous_status` VARCHAR(48) NOT NULL,
  `new_status` VARCHAR(48) NOT NULL,
  `notes` TEXT NULL,
  `rejection_reason` VARCHAR(500) NULL,
  `changes_json` JSON NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_reviews_request` (`request_id`, `approval_stage`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `request_status_history` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `request_id` INT NOT NULL,
  `actor_user_id` INT NULL,
  `from_status` VARCHAR(48) NOT NULL,
  `to_status` VARCHAR(48) NOT NULL,
  `note` VARCHAR(400) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_status_hist_req` (`request_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `donations` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `reference_number` VARCHAR(32) NOT NULL UNIQUE,
  `donor_user_id` INT NOT NULL,
  `organisation_id` INT NULL,
  `status` ENUM('registered','verified','matched','approved','in_distribution','delivered','impact_recorded') NOT NULL DEFAULT 'registered',
  `notes` TEXT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`donor_user_id`) REFERENCES `users`(`id`),
  FOREIGN KEY (`organisation_id`) REFERENCES `organisations`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `donation_items` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `donation_id` INT NOT NULL,
  `category_id` INT NOT NULL,
  `item_name` VARCHAR(160) NOT NULL,
  `quantity_total` INT NOT NULL,
  `quantity_available` INT NOT NULL,
  `unit_label` VARCHAR(40) NOT NULL DEFAULT 'units',
  FOREIGN KEY (`donation_id`) REFERENCES `donations`(`id`),
  FOREIGN KEY (`category_id`) REFERENCES `resource_categories`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `resource_allocations` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `donation_item_id` INT NOT NULL,
  `community_id` INT NOT NULL,
  `assistance_request_id` INT NULL,
  `quantity_allocated` INT NOT NULL,
  `match_score` DECIMAL(5,2) NOT NULL DEFAULT 0,
  `match_rationale` TEXT NOT NULL,
  `status` ENUM('recommended','approved','modified','rejected','delivered') NOT NULL DEFAULT 'recommended',
  `decided_by` INT NULL,
  `decided_at` TIMESTAMP NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`donation_item_id`) REFERENCES `donation_items`(`id`),
  FOREIGN KEY (`community_id`) REFERENCES `communities`(`id`),
  FOREIGN KEY (`assistance_request_id`) REFERENCES `assistance_requests`(`id`),
  FOREIGN KEY (`decided_by`) REFERENCES `users`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `distribution_records` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `allocation_id` INT NOT NULL,
  `organisation_id` INT NULL,
  `delivered_quantity` INT NOT NULL,
  `households_reached` INT NOT NULL DEFAULT 0,
  `confirmed_by` INT NOT NULL,
  `delivery_notes` TEXT NULL,
  `delivered_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`allocation_id`) REFERENCES `resource_allocations`(`id`),
  FOREIGN KEY (`organisation_id`) REFERENCES `organisations`(`id`),
  FOREIGN KEY (`confirmed_by`) REFERENCES `users`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `donation_campaigns` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `community_id` INT NOT NULL,
  `organisation_id` INT NULL,
  `assistance_request_id` INT NULL,
  `title` VARCHAR(180) NOT NULL,
  `description` TEXT NOT NULL,
  `category` VARCHAR(64) NOT NULL,
  `beneficiary_group` VARCHAR(64) NOT NULL DEFAULT 'general_community',
  `age_band` VARCHAR(32) NOT NULL DEFAULT 'all_ages',
  `province` VARCHAR(100) NOT NULL,
  `municipality` VARCHAR(120) NOT NULL,
  `target_quantity` INT UNSIGNED NOT NULL DEFAULT 1,
  `pledged_quantity` INT UNSIGNED NOT NULL DEFAULT 0,
  `fulfilled_quantity` INT UNSIGNED NOT NULL DEFAULT 0,
  `beneficiary_count` INT UNSIGNED NOT NULL DEFAULT 1,
  `urgency_level` ENUM('low','moderate','high','critical') NOT NULL DEFAULT 'moderate',
  `is_verified` TINYINT(1) NOT NULL DEFAULT 0,
  `status` ENUM('draft','active','funded','completed','closed') NOT NULL DEFAULT 'active',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_campaigns_search` (`category`, `beneficiary_group`, `age_band`, `province`, `status`),
  INDEX `idx_campaigns_urgency` (`urgency_level`, `is_verified`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `donation_pledges` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `reference_number` VARCHAR(40) NOT NULL UNIQUE,
  `donor_user_id` INT NOT NULL,
  `campaign_id` BIGINT UNSIGNED NOT NULL,
  `pledge_type` ENUM('physical_goods','monetary') NOT NULL DEFAULT 'physical_goods',
  `item_description` VARCHAR(200) NOT NULL,
  `quantity` INT UNSIGNED NOT NULL DEFAULT 1,
  `monetary_amount` DECIMAL(12,2) NULL,
  `currency_code` CHAR(3) NOT NULL DEFAULT 'ZAR',
  `delivery_method` VARCHAR(80) NULL,
  `notes` TEXT NULL,
  `status` ENUM('pending_admin','pledged','confirmed','in_transit','received','distributed','cancelled','rejected') NOT NULL DEFAULT 'pending_admin',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_pledges_donor` (`donor_user_id`, `created_at`),
  INDEX `idx_pledges_campaign` (`campaign_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `donation_pledges`
  MODIFY `status` ENUM('pending_admin','pledged','confirmed','in_transit','received','distributed','cancelled','rejected') NOT NULL DEFAULT 'pending_admin';

CREATE TABLE IF NOT EXISTS `donation_matching_records` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `donor_user_id` INT NULL,
  `donation_id` INT NULL,
  `campaign_id` BIGINT UNSIGNED NOT NULL,
  `match_score` TINYINT UNSIGNED NOT NULL,
  `explanation` VARCHAR(500) NOT NULL,
  `criteria_json` JSON NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `saved_searches` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `label` VARCHAR(120) NOT NULL,
  `query_text` VARCHAR(255) NULL,
  `filters_json` JSON NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_saved_searches_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `followed_campaigns` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `campaign_id` BIGINT UNSIGNED NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_user_campaign` (`user_id`, `campaign_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `delivery_confirmations` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `reference_number` VARCHAR(40) NOT NULL UNIQUE,
  `request_id` INT NULL,
  `pledge_id` BIGINT UNSIGNED NULL,
  `community_id` INT NOT NULL,
  `ward_name` VARCHAR(140) NOT NULL,
  `category` VARCHAR(64) NOT NULL,
  `volunteer_user_id` INT NULL,
  `quantity_dispatched` INT UNSIGNED NOT NULL DEFAULT 0,
  `quantity_delivered` INT UNSIGNED NOT NULL DEFAULT 0,
  `households_reached` INT UNSIGNED NOT NULL DEFAULT 0,
  `pledged_at` TIMESTAMP NULL,
  `collected_at` TIMESTAMP NULL,
  `delivered_at` TIMESTAMP NULL,
  `turnaround_hours` DECIMAL(8,2) NULL,
  `status` ENUM('PLEDGED','CONFIRMED','ACCEPTED','SCHEDULED','IN_TRANSIT','DELIVERED','AWAITING_BENEFICIARY_CONFIRMATION','PARTIALLY_RECEIVED','DISPUTED','VERIFIED','COMPLETED','CANCELLED') NOT NULL DEFAULT 'DELIVERED',
  `volunteer_notes` TEXT NULL,
  `member_confirmed` TINYINT(1) NOT NULL DEFAULT 0,
  `member_confirmed_at` TIMESTAMP NULL,
  `thank_you_message` VARCHAR(400) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_delivery_ward` (`ward_name`, `delivered_at`),
  INDEX `idx_delivery_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `delivery_confirmations`
  MODIFY `status` ENUM('PLEDGED','CONFIRMED','ACCEPTED','SCHEDULED','IN_TRANSIT','DELIVERED','AWAITING_BENEFICIARY_CONFIRMATION','PARTIALLY_RECEIVED','DISPUTED','VERIFIED','COMPLETED','CANCELLED') NOT NULL DEFAULT 'DELIVERED';

CREATE TABLE IF NOT EXISTS `beneficiary_delivery_confirmations` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `delivery_id` BIGINT UNSIGNED NOT NULL,
  `request_id` INT NOT NULL,
  `beneficiary_user_id` INT NOT NULL,
  `response` ENUM('YES','PARTIALLY','NO') NOT NULL,
  `expected_quantity` INT UNSIGNED NOT NULL,
  `actual_quantity_received` INT UNSIGNED NOT NULL,
  `feedback` TEXT NULL,
  `confirmed_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_beneficiary_delivery_confirmation` (`delivery_id`),
  INDEX `idx_beneficiary_confirmation_user` (`beneficiary_user_id`, `confirmed_at`),
  CONSTRAINT `fk_bdc_delivery` FOREIGN KEY (`delivery_id`) REFERENCES `delivery_confirmations`(`id`),
  CONSTRAINT `fk_bdc_request` FOREIGN KEY (`request_id`) REFERENCES `assistance_requests`(`id`),
  CONSTRAINT `fk_bdc_beneficiary` FOREIGN KEY (`beneficiary_user_id`) REFERENCES `users`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `delivery_investigations` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `delivery_id` BIGINT UNSIGNED NOT NULL,
  `opened_by_user_id` INT NOT NULL,
  `reason` TEXT NOT NULL,
  `outcome` TEXT NULL,
  `status` ENUM('OPEN','IN_PROGRESS','RESOLVED') NOT NULL DEFAULT 'OPEN',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `resolved_at` TIMESTAMP NULL,
  INDEX `idx_delivery_investigations_status` (`status`, `created_at`),
  CONSTRAINT `fk_di_delivery` FOREIGN KEY (`delivery_id`) REFERENCES `delivery_confirmations`(`id`),
  CONSTRAINT `fk_di_admin` FOREIGN KEY (`opened_by_user_id`) REFERENCES `users`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Volunteers, Skills & Legacy Opportunities
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `volunteers` (
  `user_id` INT PRIMARY KEY,
  `skills` VARCHAR(255) NOT NULL,
  `availability` VARCHAR(160) NOT NULL,
  `preferred_region` VARCHAR(100) NULL,
  `completed_activities` INT NOT NULL DEFAULT 0,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `volunteer_assignments` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `volunteer_user_id` INT NULL,
  `assigned_user_id` INT NULL,
  `community_id` INT NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `required_skill` VARCHAR(120) NOT NULL,
  `status` ENUM('open','assigned','completed') NOT NULL DEFAULT 'open',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`volunteer_user_id`) REFERENCES `users`(`id`),
  FOREIGN KEY (`assigned_user_id`) REFERENCES `users`(`id`),
  FOREIGN KEY (`community_id`) REFERENCES `communities`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `volunteer_availability` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `day_of_week` VARCHAR(24) NOT NULL,
  `time_window` VARCHAR(64) NOT NULL,
  `has_transport` TINYINT(1) NOT NULL DEFAULT 0,
  `online_available` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_vol_avail_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `member_skills` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `skill_name` VARCHAR(100) NOT NULL,
  `availability` VARCHAR(120) NULL,
  `general_area` VARCHAR(140) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_member_skills_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `opportunities` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `title` VARCHAR(160) NOT NULL,
  `category` ENUM('learnership','internship','scholarship','bursary','employment','digital_skills','entrepreneurship','youth_programme') NOT NULL,
  `organisation_name` VARCHAR(160) NOT NULL,
  `country_name` VARCHAR(80) NOT NULL DEFAULT 'South Africa',
  `eligibility` TEXT NOT NULL,
  `closing_date` DATE NOT NULL,
  `application_url` VARCHAR(255) NULL,
  `published_by` INT NOT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`published_by`) REFERENCES `users`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `opportunity_applications` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `opportunity_id` INT NOT NULL,
  `user_id` INT NOT NULL,
  `motivation` TEXT NULL,
  `status` ENUM('submitted','shortlisted','withdrawn') NOT NULL DEFAULT 'submitted',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`opportunity_id`) REFERENCES `opportunities`(`id`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`),
  INDEX `idx_opportunity_applications_user_status` (`opportunity_id`, `user_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Schemes Directory, Appeals, Matching Overrides & Stakeholder Exports
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `schemes` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `slug` VARCHAR(120) NOT NULL UNIQUE,
  `name` VARCHAR(180) NOT NULL,
  `provider` VARCHAR(160) NOT NULL,
  `category` ENUM('food', 'education', 'work', 'business', 'other') NOT NULL DEFAULT 'other',
  `summary` TEXT NOT NULL,
  `eligibility_rules` TEXT NOT NULL,
  `min_age` TINYINT UNSIGNED NULL,
  `max_age` TINYINT UNSIGNED NULL,
  `max_monthly_income_zar` INT UNSIGNED NULL,
  `requires_unemployed` TINYINT(1) NOT NULL DEFAULT 0,
  `requires_dependants` TINYINT(1) NOT NULL DEFAULT 0,
  `requires_student` TINYINT(1) NOT NULL DEFAULT 0,
  `documents_needed` JSON NOT NULL,
  `how_to_apply` TEXT NOT NULL,
  `deadline` VARCHAR(120) NOT NULL DEFAULT 'Open year-round',
  `region` VARCHAR(120) NOT NULL DEFAULT 'National (South Africa)',
  `nearest_office_hint` VARCHAR(200) NOT NULL DEFAULT '',
  `official_url` VARCHAR(300) NOT NULL,
  `application_fee_notice` VARCHAR(180) NOT NULL DEFAULT 'FREE — No legitimate scheme charges an application fee.',
  `verified_org_badge` TINYINT(1) NOT NULL DEFAULT 1,
  `last_verified_at` DATE NOT NULL,
  `created_by_user_id` INT NULL,
  `status` ENUM('active', 'flagged', 'archived') NOT NULL DEFAULT 'active',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_schemes_category` (`category`),
  INDEX `idx_schemes_region` (`region`),
  INDEX `idx_schemes_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `saved_schemes` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `scheme_id` INT UNSIGNED NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_user_scheme` (`user_id`, `scheme_id`),
  INDEX `idx_saved_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `scheme_reports` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `scheme_id` INT UNSIGNED NOT NULL,
  `reporter_user_id` INT NOT NULL,
  `reason` ENUM('fake_listing', 'asked_for_fee', 'outdated_info', 'broken_link', 'other') NOT NULL,
  `details` TEXT NOT NULL,
  `status` ENUM('open', 'reviewed', 'dismissed', 'action_taken') NOT NULL DEFAULT 'open',
  `reviewed_by_user_id` INT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_scheme_reports_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `request_appeals` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `reference_number` VARCHAR(32) NOT NULL UNIQUE,
  `request_reference` VARCHAR(40) NOT NULL,
  `user_id` INT NOT NULL,
  `appeal_type` ENUM('rejection_appeal', 'delay_complaint', 'priority_review', 'service_complaint') NOT NULL DEFAULT 'rejection_appeal',
  `reason` TEXT NOT NULL,
  `status` ENUM('submitted', 'under_review', 'upheld', 'resolved', 'declined') NOT NULL DEFAULT 'submitted',
  `admin_response` TEXT NULL,
  `reviewed_by_user_id` INT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_appeals_user` (`user_id`),
  INDEX `idx_appeals_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `matching_overrides` (
  `id` INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `request_reference` VARCHAR(40) NOT NULL,
  `original_score` DECIMAL(5,2) NOT NULL,
  `override_score` DECIMAL(5,2) NOT NULL,
  `override_reason` TEXT NOT NULL,
  `admin_user_id` INT NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_override_ref` (`request_reference`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `stakeholder_report_tokens` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `created_by_admin_id` INT NOT NULL,
  `stakeholder_name` VARCHAR(160) NOT NULL,
  `department_name` VARCHAR(180) NOT NULL,
  `token_hash` CHAR(64) NOT NULL UNIQUE,
  `scope_province` VARCHAR(100) NULL,
  `expires_at` TIMESTAMP NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Safety Reporting, Anti-Fraud, Threat Intelligence & Audit Logs
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `safety_reports` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `reference_number` VARCHAR(40) NOT NULL UNIQUE,
  `reporter_user_id` INT NULL,
  `is_anonymous` TINYINT(1) NOT NULL DEFAULT 0,
  `category` VARCHAR(80) NOT NULL,
  `incident_datetime` VARCHAR(64) NULL,
  `general_location` VARCHAR(200) NOT NULL,
  `description` TEXT NOT NULL,
  `is_ongoing` TINYINT(1) NOT NULL DEFAULT 0,
  `immediate_danger` TINYINT(1) NOT NULL DEFAULT 0,
  `vehicle_reg` VARCHAR(40) NULL,
  `vehicle_colour` VARCHAR(40) NULL,
  `vehicle_make_model` VARCHAR(100) NULL,
  `vehicle_type` VARCHAR(60) NULL,
  `vehicle_description` TEXT NULL,
  `person_description` TEXT NULL,
  `clothing_description` TEXT NULL,
  `direction_of_travel` VARCHAR(120) NULL,
  `other_observations` TEXT NULL,
  `status` ENUM('submitted','under_review','referred_to_authorities','info_required','resolved','closed') NOT NULL DEFAULT 'submitted',
  `assigned_admin_id` INT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_safety_status` (`status`, `immediate_danger`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `report_evidence_metadata` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `safety_report_id` BIGINT UNSIGNED NOT NULL,
  `evidence_label` VARCHAR(180) NOT NULL,
  `mime_type` VARCHAR(100) NULL,
  `sha256_hash` CHAR(64) NULL,
  `notes` VARCHAR(300) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_evidence_report` (`safety_report_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `investigation_records` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `target_type` ENUM('safety_report','security_alert') NOT NULL,
  `target_id` BIGINT UNSIGNED NOT NULL,
  `investigator_user_id` INT NOT NULL,
  `action_taken` VARCHAR(120) NOT NULL,
  `notes` TEXT NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_investigation_target` (`target_type`, `target_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `security_alerts` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `alert_type` VARCHAR(80) NOT NULL,
  `risk_level` ENUM('low','medium','high','critical') NOT NULL DEFAULT 'medium',
  `risk_score` TINYINT UNSIGNED NOT NULL DEFAULT 50,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NOT NULL,
  `related_user_id` INT NULL,
  `indicator_value` VARCHAR(500) NULL,
  `status` ENUM('open','investigating','escalated','resolved','dismissed') NOT NULL DEFAULT 'open',
  `assigned_admin_id` INT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_alerts_risk` (`risk_level`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `fraud_detection_events` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NULL,
  `event_type` VARCHAR(80) NOT NULL,
  `risk_level` ENUM('low','medium','high','critical') NOT NULL DEFAULT 'low',
  `risk_score` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `rules_triggered_json` JSON NULL,
  `ip_address` VARCHAR(64) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `threat_intelligence_scans` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `initiated_by_user_id` INT NOT NULL,
  `indicator_type` ENUM('url','ip','hash','file_content') NOT NULL,
  `indicator_value` VARCHAR(500) NOT NULL,
  `overall_verdict` ENUM('malicious','suspicious','clean','unknown','unable_to_scan') NOT NULL,
  `risk_level` ENUM('low','medium','high','critical') NOT NULL DEFAULT 'medium',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `threat_intelligence_results` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `scan_id` BIGINT UNSIGNED NOT NULL,
  `provider_name` VARCHAR(64) NOT NULL,
  `status` ENUM('malicious','suspicious','clean','unknown','unable_to_scan') NOT NULL,
  `detail` TEXT NOT NULL,
  `raw_json` JSON NULL,
  `checked_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_ti_results_scan` (`scan_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `file_hash_records` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `label` VARCHAR(180) NULL,
  `md5_hash` CHAR(32) NULL,
  `sha1_hash` CHAR(40) NULL,
  `sha256_hash` CHAR(64) NULL,
  `circl_known` TINYINT(1) NOT NULL DEFAULT 0,
  `verdict` VARCHAR(40) NOT NULL DEFAULT 'unknown',
  `source` VARCHAR(64) NOT NULL DEFAULT 'CIRCL Hashlookup',
  `checked_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_hash_sha256` (`sha256_hash`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notifications` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NULL,
  `title` VARCHAR(140) NULL,
  `message` VARCHAR(500) NOT NULL,
  `type` VARCHAR(32) NOT NULL DEFAULT 'info',
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `audit_logs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `actor_user_id` INT NULL,
  `action` VARCHAR(80) NOT NULL,
  `details` VARCHAR(255) NOT NULL,
  `ip_address` VARCHAR(45) NULL,
  `prev_hash` VARCHAR(64) NULL,
  `row_hash` VARCHAR(64) NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`actor_user_id`) REFERENCES `users`(`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_activity_logs` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NULL,
  `action` VARCHAR(100) NOT NULL,
  `metadata_json` JSON NULL,
  `ip_address` VARCHAR(64) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_activity_user` (`user_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 7. Protected Identity, Education, Employment, Households & Child Protection
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `user_identifiers` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `id_type` VARCHAR(50) NOT NULL,
  `id_hash` CHAR(64) NOT NULL,
  `id_masked` VARCHAR(24) NOT NULL,
  `issuing_country` VARCHAR(80) NOT NULL,
  `verification_status` ENUM('unverified','pending_verification','verified','rejected','requires_additional_info') NOT NULL DEFAULT 'pending_verification',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_identifier_hash` (`id_type`, `id_hash`),
  INDEX `idx_identifier_user` (`user_id`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `institution_types` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `slug` VARCHAR(48) NOT NULL UNIQUE,
  `category` ENUM('primary','secondary','tertiary') NOT NULL,
  `label` VARCHAR(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `institutions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `system_uid` VARCHAR(32) NOT NULL UNIQUE,
  `name` VARCHAR(180) NOT NULL,
  `institution_category` ENUM('primary','secondary','tertiary') NOT NULL,
  `institution_type_slug` VARCHAR(48) NOT NULL,
  `country_name` VARCHAR(80) NOT NULL,
  `province_region` VARCHAR(120) NULL,
  `district_name` VARCHAR(120) NULL,
  `town_name` VARCHAR(120) NULL,
  `campus` VARCHAR(120) NULL,
  `verification_status` ENUM('unverified','pending_verification','verified','rejected','requires_additional_info') NOT NULL DEFAULT 'unverified',
  `requested_by_user_id` INT NULL,
  `verified_by_admin_id` INT NULL,
  `review_notes` VARCHAR(255) NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_inst_search` (`country_name`, `institution_category`, `verification_status`),
  FOREIGN KEY (`requested_by_user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL,
  FOREIGN KEY (`verified_by_admin_id`) REFERENCES `users`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_education` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `institution_id` INT NULL,
  `institution_name` VARCHAR(180) NOT NULL,
  `education_category` ENUM('primary','secondary','tertiary') NOT NULL,
  `institution_type` VARCHAR(64) NOT NULL,
  `country_name` VARCHAR(80) NOT NULL,
  `province_region` VARCHAR(120) NULL,
  `district_name` VARCHAR(120) NULL,
  `town_name` VARCHAR(120) NULL,
  `campus` VARCHAR(120) NULL,
  `student_number` VARCHAR(64) NULL,
  `grade_or_year` VARCHAR(48) NULL,
  `qualification_or_course` VARCHAR(160) NULL,
  `faculty_or_department` VARCHAR(140) NULL,
  `academic_status` ENUM('enrolled','graduated','deferred','on_leave','part_time') NOT NULL DEFAULT 'enrolled',
  `verification_method` ENUM('student_id_number','institution_email','student_card','supporting_document','admin_verification') NOT NULL DEFAULT 'student_id_number',
  `verification_status` ENUM('unverified','pending_verification','verified','rejected','requires_additional_info') NOT NULL DEFAULT 'pending_verification',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_edu_user` (`user_id`),
  INDEX `idx_edu_student_num` (`institution_id`, `student_number`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`institution_id`) REFERENCES `institutions`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_employment` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `works_at_school` TINYINT(1) NOT NULL DEFAULT 0,
  `institution_id` INT NULL,
  `institution_name` VARCHAR(180) NOT NULL,
  `institution_category` VARCHAR(64) NOT NULL,
  `employment_category` ENUM('teacher','lecturer','school_administrator','principal','teaching_assistant','support_staff','security_personnel','cleaner','other_educational_employee','non_school_employed') NOT NULL DEFAULT 'other_educational_employee',
  `job_title` VARCHAR(120) NOT NULL,
  `department` VARCHAR(120) NULL,
  `employment_type` ENUM('full_time','part_time','contract','volunteer_staff') NOT NULL DEFAULT 'full_time',
  `country_name` VARCHAR(80) NOT NULL,
  `province_region` VARCHAR(120) NULL,
  `institution_address` VARCHAR(255) NULL,
  `verification_status` ENUM('unverified','pending_verification','verified','rejected','requires_additional_info') NOT NULL DEFAULT 'pending_verification',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_emp_user` (`user_id`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`institution_id`) REFERENCES `institutions`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `households` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `system_uid` VARCHAR(32) NOT NULL UNIQUE,
  `head_user_id` INT NOT NULL,
  `country_name` VARCHAR(80) NOT NULL,
  `province_region` VARCHAR(120) NULL,
  `district_name` VARCHAR(120) NULL,
  `community_name` VARCHAR(160) NULL,
  `household_size` INT NOT NULL DEFAULT 1,
  `adults_count` INT NOT NULL DEFAULT 1,
  `children_count` INT NOT NULL DEFAULT 0,
  `dependants_count` INT NOT NULL DEFAULT 0,
  `support_needs` ENUM('food','clothing','other','prefer_not_to_say') NOT NULL DEFAULT 'prefer_not_to_say',
  `needs_food_assistance` TINYINT(1) NULL,
  `has_unemployed_members` TINYINT(1) NULL,
  `has_students` TINYINT(1) NULL,
  `privacy_protected` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`head_user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Safely apply schema additions when this file is re-imported into an existing DB.
SET @sisonke_schema_ddl = IF((SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='assistance_requests' AND index_name='idx_assistance_requests_user')=0,'ALTER TABLE `assistance_requests` ADD INDEX `idx_assistance_requests_user` (`user_id`, `created_at`)','SELECT 1');
PREPARE sisonke_schema_stmt FROM @sisonke_schema_ddl;
EXECUTE sisonke_schema_stmt;
DEALLOCATE PREPARE sisonke_schema_stmt;
SET @sisonke_schema_ddl = IF((SELECT COUNT(*) FROM information_schema.statistics WHERE table_schema=DATABASE() AND table_name='opportunity_applications' AND index_name='idx_opportunity_applications_user_status')=0,'ALTER TABLE `opportunity_applications` ADD INDEX `idx_opportunity_applications_user_status` (`opportunity_id`, `user_id`, `status`)','SELECT 1');
PREPARE sisonke_schema_stmt FROM @sisonke_schema_ddl;
EXECUTE sisonke_schema_stmt;
DEALLOCATE PREPARE sisonke_schema_stmt;
SET @sisonke_schema_ddl = IF((SELECT COUNT(*) FROM information_schema.columns WHERE table_schema=DATABASE() AND table_name='households' AND column_name='support_needs')=0,'ALTER TABLE `households` ADD COLUMN `support_needs` ENUM(''food'',''clothing'',''other'',''prefer_not_to_say'') NOT NULL DEFAULT ''prefer_not_to_say'' AFTER `dependants_count`','SELECT 1');
PREPARE sisonke_schema_stmt FROM @sisonke_schema_ddl;
EXECUTE sisonke_schema_stmt;
DEALLOCATE PREPARE sisonke_schema_stmt;

CREATE TABLE IF NOT EXISTS `guardians` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NULL,
  `full_name` VARCHAR(140) NOT NULL,
  `contact_phone` VARCHAR(40) NULL,
  `contact_email` VARCHAR(160) NULL,
  `guardian_tier` ENUM('primary_guardian','secondary_guardian','parent','legal_guardian','caregiver') NOT NULL DEFAULT 'parent',
  `verification_status` ENUM('unverified','pending_verification','verified','rejected') NOT NULL DEFAULT 'pending_verification',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `child_profiles` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `system_uid` VARCHAR(32) NOT NULL UNIQUE,
  `household_id` INT NULL,
  `full_name` VARCHAR(140) NOT NULL,
  `date_of_birth` DATE NOT NULL,
  `gender` VARCHAR(40) NULL,
  `country_of_residence` VARCHAR(80) NOT NULL,
  `id_type` VARCHAR(50) NULL,
  `id_hash` CHAR(64) NULL,
  `id_masked` VARCHAR(24) NULL,
  `has_national_id` TINYINT(1) NOT NULL DEFAULT 0,
  `verification_method` ENUM('national_id','birth_certificate','guardian_attested','school_letter','admin_verified') NOT NULL DEFAULT 'guardian_attested',
  `verification_status` ENUM('unverified','pending_verification','verified','rejected','requires_additional_info') NOT NULL DEFAULT 'pending_verification',
  `school_status` ENUM('not_in_school','early_childhood','primary','secondary','special_education','other') NOT NULL DEFAULT 'primary',
  `school_name` VARCHAR(180) NULL,
  `school_category` VARCHAR(64) NULL,
  `grade` VARCHAR(40) NULL,
  `student_number` VARCHAR(64) NULL,
  `special_support_needs` TEXT NULL,
  `other_notes` TEXT NULL,
  `created_by_user_id` INT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_child_id_hash` (`country_of_residence`, `id_hash`),
  INDEX `idx_child_name_dob` (`country_of_residence`, `full_name`, `date_of_birth`),
  FOREIGN KEY (`household_id`) REFERENCES `households`(`id`) ON DELETE SET NULL,
  FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `guardian_relationships` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `child_id` INT NOT NULL,
  `guardian_id` INT NOT NULL,
  `minor_user_id` INT NULL,
  `relationship_type` ENUM('primary_guardian','secondary_guardian','parent','legal_guardian','caregiver') NOT NULL DEFAULT 'parent',
  `consent_confirmed` TINYINT(1) NOT NULL DEFAULT 0,
  `status` ENUM('active','pending_verification','transfer_requested','revoked') NOT NULL DEFAULT 'pending_verification',
  `change_history` JSON NULL,
  `authorized_by_admin_id` INT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_child_guardian` (`child_id`, `guardian_id`),
  FOREIGN KEY (`child_id`) REFERENCES `child_profiles`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`guardian_id`) REFERENCES `guardians`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`minor_user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL,
  FOREIGN KEY (`authorized_by_admin_id`) REFERENCES `users`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `household_members` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `household_id` INT NOT NULL,
  `user_id` INT NULL,
  `child_id` INT NULL,
  `member_role` ENUM('head','adult','minor_user','child_dependant','elder_dependant') NOT NULL DEFAULT 'adult',
  `relationship_label` VARCHAR(60) NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`household_id`) REFERENCES `households`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`child_id`) REFERENCES `child_profiles`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `identity_verifications` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `verification_type` VARCHAR(48) NOT NULL,
  `status` ENUM('unverified','pending_verification','verified','rejected','requires_additional_info') NOT NULL DEFAULT 'pending_verification',
  `evidence_summary` VARCHAR(255) NULL,
  `reviewed_by` INT NULL,
  `rejection_reason` TEXT NULL,
  `reviewed_at` TIMESTAMP NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `institution_verifications` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `institution_id` INT NOT NULL,
  `user_education_id` INT NULL,
  `verification_method` VARCHAR(48) NOT NULL,
  `status` ENUM('unverified','pending_verification','verified','rejected','requires_additional_info') NOT NULL DEFAULT 'pending_verification',
  `reviewed_by` INT NULL,
  `rejection_reason` TEXT NULL,
  `reviewed_at` TIMESTAMP NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`institution_id`) REFERENCES `institutions`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`user_education_id`) REFERENCES `user_education`(`id`) ON DELETE SET NULL,
  FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `employment_verifications` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_employment_id` INT NOT NULL,
  `status` ENUM('unverified','pending_verification','verified','rejected','requires_additional_info') NOT NULL DEFAULT 'pending_verification',
  `reviewed_by` INT NULL,
  `rejection_reason` TEXT NULL,
  `reviewed_at` TIMESTAMP NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_employment_id`) REFERENCES `user_employment`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `duplicate_identity_alerts` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `alert_type` ENUM('duplicate_email','duplicate_phone','duplicate_national_id','duplicate_student_number','duplicate_child_id','possible_child_match','possible_name_dob_match') NOT NULL,
  `target_entity` ENUM('user','child_profile','user_education') NOT NULL,
  `existing_entity_id` INT NULL,
  `attempted_by_user_id` INT NULL,
  `match_summary` VARCHAR(255) NOT NULL,
  `status` ENUM('open','under_review','resolved_distinct','merged_by_admin','dismissed') NOT NULL DEFAULT 'open',
  `reviewed_by` INT NULL,
  `resolution_notes` TEXT NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`reviewed_by`) REFERENCES `users`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 8. Settings, Privacy, Notification Preferences, Sessions & Activity
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `user_settings` (
  `user_id` INT PRIMARY KEY,
  `theme` ENUM('light','dark','system') NOT NULL DEFAULT 'light',
  `language_code` VARCHAR(16) NOT NULL DEFAULT 'en',
  `font_size` ENUM('normal','large') NOT NULL DEFAULT 'normal',
  `reduced_animations` TINYINT(1) NOT NULL DEFAULT 0,
  `two_factor_enabled` TINYINT(1) NOT NULL DEFAULT 0,
  `gps_assistance_enabled` TINYINT(1) NOT NULL DEFAULT 0,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_privacy_preferences` (
  `user_id` INT PRIMARY KEY,
  `allow_location_matching` TINYINT(1) NOT NULL DEFAULT 1,
  `allow_aggregated_donor_visibility` TINYINT(1) NOT NULL DEFAULT 1,
  `allow_institution_verification_contact` TINYINT(1) NOT NULL DEFAULT 1,
  `popia_data_export_requested_at` TIMESTAMP NULL,
  `account_deletion_requested_at` TIMESTAMP NULL,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notification_preferences` (
  `user_id` INT PRIMARY KEY,
  `email_notifications` TINYINT(1) NOT NULL DEFAULT 1,
  `sms_notifications` TINYINT(1) NOT NULL DEFAULT 0,
  `in_app_notifications` TINYINT(1) NOT NULL DEFAULT 1,
  `community_announcements` TINYINT(1) NOT NULL DEFAULT 1,
  `food_programme_alerts` TINYINT(1) NOT NULL DEFAULT 1,
  `donation_updates` TINYINT(1) NOT NULL DEFAULT 1,
  `volunteer_opportunities` TINYINT(1) NOT NULL DEFAULT 1,
  `application_updates` TINYINT(1) NOT NULL DEFAULT 1,
  `household_notifications` TINYINT(1) NOT NULL DEFAULT 1,
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_sessions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `session_token_id` VARCHAR(128) NOT NULL UNIQUE,
  `user_id` INT NOT NULL,
  `device_label` VARCHAR(160) NOT NULL,
  `ip_address` VARCHAR(45) NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `last_seen_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `account_activity_logs` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL,
  `activity_type` VARCHAR(64) NOT NULL,
  `summary` VARCHAR(255) NOT NULL,
  `ip_address` VARCHAR(45) NULL,
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_act_user` (`user_id`, `created_at`),
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 9. Opportunity Hub, Smart Matching, Translations & Real-Time Notifications
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `member_opportunity_preferences` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL UNIQUE,
  `matching_enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `preferred_categories_json` JSON NOT NULL,
  `education_level` VARCHAR(60) NULL,
  `grade_or_year` VARCHAR(60) NULL,
  `qualification` VARCHAR(160) NULL,
  `field_of_study` VARCHAR(140) NULL,
  `skills_json` JSON NULL,
  `work_experience_years` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `work_experience_summary` VARCHAR(400) NULL,
  `employment_status` VARCHAR(60) NULL,
  `preferred_job_types_json` JSON NULL,
  `preferred_country` VARCHAR(100) NULL,
  `preferred_province` VARCHAR(120) NULL,
  `preferred_district` VARCHAR(120) NULL,
  `preferred_community` VARCHAR(160) NULL,
  `clothing_size` VARCHAR(32) NULL,
  `shoe_size` VARCHAR(32) NULL,
  `uniform_size` VARCHAR(32) NULL,
  `other_assistance_notes` TEXT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_opp_pref_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_opp_pref_location` (`preferred_country`, `preferred_province`, `preferred_community`),
  INDEX `idx_opp_pref_sizes` (`clothing_size`, `shoe_size`),
  INDEX `idx_opp_pref_enabled` (`matching_enabled`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `opportunity_posts` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `reference_code` VARCHAR(40) NOT NULL UNIQUE,
  `author_user_id` INT NOT NULL,
  `author_role` ENUM('donor','volunteer','platform_admin') NOT NULL DEFAULT 'donor',
  `organisation_name` VARCHAR(160) NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `summary` VARCHAR(400) NOT NULL,
  `description` TEXT NOT NULL,
  `category` ENUM(
    'permanent_jobs','part_time_jobs','internships','learnerships',
    'bursaries_scholarships','educational_assistance','food_assistance',
    'clothing_shoes','school_uniforms','books_learning_materials',
    'volunteer_opportunities','skills_development_training',
    'household_assistance','community_events','other_community_support'
  ) NOT NULL DEFAULT 'other_community_support',
  `mandatory_requirements` TEXT NULL,
  `required_education_level` VARCHAR(60) NULL,
  `required_grade_or_year` VARCHAR(60) NULL,
  `required_field_of_study` VARCHAR(140) NULL,
  `required_skills_json` JSON NULL,
  `min_experience_years` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `job_type` VARCHAR(60) NULL,
  `clothing_sizes_json` JSON NULL,
  `shoe_sizes_json` JSON NULL,
  `min_age` TINYINT UNSIGNED NULL,
  `max_age` TINYINT UNSIGNED NULL,
  `minor_safe` TINYINT(1) NOT NULL DEFAULT 0,
  `location_scope` ENUM('community','district','province','country','remote','pan_african') NOT NULL DEFAULT 'country',
  `country_name` VARCHAR(100) NOT NULL DEFAULT 'South Africa',
  `province_name` VARCHAR(120) NULL,
  `district_name` VARCHAR(120) NULL,
  `community_name` VARCHAR(160) NULL,
  `published_contact_info` VARCHAR(240) NULL,
  `application_url` VARCHAR(300) NULL,
  `quantity_slots` INT UNSIGNED NOT NULL DEFAULT 1,
  `filled_slots` INT UNSIGNED NOT NULL DEFAULT 0,
  `closing_date` DATE NULL,
  `source_language` VARCHAR(24) NOT NULL DEFAULT 'en',
  `moderation_status` ENUM('draft','pending_review','approved','changes_requested','rejected','suspended','expired','archived') NOT NULL DEFAULT 'pending_review',
  `moderation_reason` VARCHAR(500) NULL,
  `reviewed_by_admin_id` INT NULL,
  `reviewed_at` TIMESTAMP NULL,
  `material_version` INT UNSIGNED NOT NULL DEFAULT 1,
  `suspicious_flags_json` JSON NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_opp_post_author` FOREIGN KEY (`author_user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_opp_posts_status_cat` (`moderation_status`, `category`, `closing_date`),
  INDEX `idx_opp_posts_geo` (`country_name`, `province_name`, `community_name`),
  INDEX `idx_opp_posts_author` (`author_user_id`, `moderation_status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `opportunity_post_translations` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `post_id` BIGINT UNSIGNED NOT NULL,
  `target_language` VARCHAR(24) NOT NULL,
  `material_version` INT UNSIGNED NOT NULL DEFAULT 1,
  `translated_title` VARCHAR(220) NOT NULL,
  `translated_summary` VARCHAR(450) NOT NULL,
  `translated_description` TEXT NOT NULL,
  `translated_requirements` TEXT NULL,
  `provider` VARCHAR(40) NOT NULL DEFAULT 'gemini',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_post_trans_post` FOREIGN KEY (`post_id`) REFERENCES `opportunity_posts`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `uq_post_lang_ver` (`post_id`, `target_language`, `material_version`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `opportunity_post_enquiries` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `post_id` BIGINT UNSIGNED NOT NULL,
  `sender_user_id` INT NOT NULL,
  `enquiry_type` ENUM('enquiry','application','interest') NOT NULL DEFAULT 'enquiry',
  `message` TEXT NOT NULL,
  `status` ENUM('open','responded','filled','withdrawn') NOT NULL DEFAULT 'open',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_enq_post` FOREIGN KEY (`post_id`) REFERENCES `opportunity_posts`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_enq_user` FOREIGN KEY (`sender_user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_enq_post` (`post_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `opportunity_post_reports` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `post_id` BIGINT UNSIGNED NOT NULL,
  `reporter_user_id` INT NOT NULL,
  `reason` ENUM('irrelevant_spam','asked_for_fee','scam_suspicious','expired_closed','inappropriate_minor_risk','other') NOT NULL,
  `details` TEXT NOT NULL,
  `status` ENUM('open','under_review','resolved_removed','dismissed') NOT NULL DEFAULT 'open',
  `reviewed_by_admin_id` INT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_rep_post` FOREIGN KEY (`post_id`) REFERENCES `opportunity_posts`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_rep_user` FOREIGN KEY (`reporter_user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_post_reports_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `opportunity_matches` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `post_id` BIGINT UNSIGNED NOT NULL,
  `user_id` INT NOT NULL,
  `material_version` INT UNSIGNED NOT NULL DEFAULT 1,
  `match_score` TINYINT UNSIGNED NOT NULL,
  `match_tier` ENUM('strong','good','possible') NOT NULL,
  `reasons_json` JSON NOT NULL,
  `mandatory_checks_passed` TINYINT(1) NOT NULL DEFAULT 1,
  `disclaimer` VARCHAR(255) NOT NULL DEFAULT 'Relevance indicator only — not a guarantee of selection or eligibility.',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_match_post` FOREIGN KEY (`post_id`) REFERENCES `opportunity_posts`(`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_match_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `uq_member_post_version` (`user_id`, `post_id`, `material_version`),
  INDEX `idx_matches_post_score` (`post_id`, `match_score` DESC),
  INDEX `idx_matches_user` (`user_id`, `created_at` DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_notifications` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NULL,
  `target_role` VARCHAR(40) NULL,
  `related_post_id` BIGINT UNSIGNED NULL,
  `material_version` INT UNSIGNED NOT NULL DEFAULT 1,
  `category_group` ENUM('jobs','education','clothing','food','volunteer','other','system') NOT NULL DEFAULT 'other',
  `notification_type` VARCHAR(64) NOT NULL DEFAULT 'opportunity_match',
  `title` VARCHAR(180) NOT NULL,
  `message` VARCHAR(500) NOT NULL,
  `match_score` TINYINT UNSIGNED NULL,
  `match_tier` ENUM('strong','good','possible') NULL,
  `link_view` VARCHAR(64) NOT NULL DEFAULT 'opportunities',
  `link_url` VARCHAR(255) NULL,
  `dedup_key` VARCHAR(120) NULL,
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `is_archived` TINYINT(1) NOT NULL DEFAULT 0,
  `read_at` TIMESTAMP NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT `fk_notif_post` FOREIGN KEY (`related_post_id`) REFERENCES `opportunity_posts`(`id`) ON DELETE SET NULL,
  UNIQUE KEY `uq_user_notif_dedup` (`user_id`, `dedup_key`),
  INDEX `idx_user_notif_inbox` (`user_id`, `is_archived`, `is_read`, `created_at` DESC),
  INDEX `idx_user_notif_cat` (`user_id`, `category_group`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `user_notification_channel_prefs` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL UNIQUE,
  `in_app_enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `email_enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `push_enabled` TINYINT(1) NOT NULL DEFAULT 0,
  `sms_future_consent` TINYINT(1) NOT NULL DEFAULT 0,
  `whatsapp_future_consent` TINYINT(1) NOT NULL DEFAULT 0,
  `notify_jobs` TINYINT(1) NOT NULL DEFAULT 1,
  `notify_education` TINYINT(1) NOT NULL DEFAULT 1,
  `notify_clothing` TINYINT(1) NOT NULL DEFAULT 1,
  `notify_food` TINYINT(1) NOT NULL DEFAULT 1,
  `notify_volunteer` TINYINT(1) NOT NULL DEFAULT 1,
  `notify_other` TINYINT(1) NOT NULL DEFAULT 1,
  `push_subscription_json` JSON NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `fk_npref_user` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notification_templates` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `template_key` VARCHAR(64) NOT NULL UNIQUE,
  `label` VARCHAR(120) NOT NULL,
  `category_group` VARCHAR(40) NOT NULL,
  `subject_template` VARCHAR(200) NOT NULL,
  `body_template` VARCHAR(500) NOT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `updated_by_admin_id` INT NULL,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notification_queue` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `post_id` BIGINT UNSIGNED NOT NULL,
  `material_version` INT UNSIGNED NOT NULL DEFAULT 1,
  `triggered_by_admin_id` INT NULL,
  `status` ENUM('queued','processing','completed','failed') NOT NULL DEFAULT 'queued',
  `total_candidates` INT UNSIGNED NOT NULL DEFAULT 0,
  `matched_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `notifications_created` INT UNSIGNED NOT NULL DEFAULT 0,
  `error_message` VARCHAR(500) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `completed_at` TIMESTAMP NULL,
  INDEX `idx_nqueue_status` (`status`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `notification_delivery_logs` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `notification_id` BIGINT UNSIGNED NULL,
  `post_id` BIGINT UNSIGNED NULL,
  `user_id` INT NOT NULL,
  `channel` ENUM('in_app','email','push','sms_future') NOT NULL,
  `status` ENUM('queued','sent','delivered','retrying','failed','skipped_disabled','skipped_unverified','skipped_future_phase') NOT NULL,
  `attempt_count` TINYINT UNSIGNED NOT NULL DEFAULT 1,
  `provider` VARCHAR(64) NOT NULL DEFAULT 'sisonke_internal',
  `error_detail` VARCHAR(500) NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `idx_deliv_post_chan` (`post_id`, `channel`, `status`),
  INDEX `idx_deliv_user` (`user_id`, `created_at` DESC)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 10. AI Intelligence, Fraud, Matching, Forecasting & Usage Telemetry
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `ai_request_logs` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NULL,
  `role_slug` VARCHAR(40) NOT NULL DEFAULT 'guest',
  `feature_key` VARCHAR(80) NOT NULL,
  `model_name` VARCHAR(80) NOT NULL,
  `status` ENUM('success', 'cached', 'unavailable', 'rate_limited', 'error') NOT NULL DEFAULT 'success',
  `latency_ms` INT UNSIGNED NOT NULL DEFAULT 0,
  `input_tokens` INT UNSIGNED NOT NULL DEFAULT 0,
  `output_tokens` INT UNSIGNED NOT NULL DEFAULT 0,
  `total_tokens` INT UNSIGNED NOT NULL DEFAULT 0,
  `error_code` VARCHAR(80) NULL,
  `retention_expires_at` DATETIME NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_ai_logs_feature_created` (`feature_key`, `created_at`),
  INDEX `idx_ai_logs_user_created` (`user_id`, `created_at`),
  INDEX `idx_ai_logs_retention` (`retention_expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ai_moderation_analyses` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `post_id` BIGINT UNSIGNED NOT NULL,
  `material_version` INT UNSIGNED NOT NULL DEFAULT 1,
  `outcome` ENUM('looks_complete', 'missing_information', 'needs_clarification', 'suspicious_investigate', 'potential_policy_violation') NOT NULL,
  `summary` TEXT NOT NULL,
  `missing_fields_json` JSON NULL,
  `contradictions_json` JSON NULL,
  `safety_flags_json` JSON NULL,
  `risk_classification` ENUM('low_risk', 'needs_review', 'suspicious', 'high_risk') NOT NULL DEFAULT 'low_risk',
  `risk_score` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `model_name` VARCHAR(80) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_ai_mod_post_ver` (`post_id`, `material_version`),
  INDEX `idx_ai_mod_outcome` (`outcome`, `risk_classification`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ai_fraud_assessments` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `target_type` ENUM('opportunity_post', 'url', 'message', 'organisation', 'volunteer_post') NOT NULL,
  `target_id` BIGINT UNSIGNED NULL,
  `risk_classification` ENUM('low_risk', 'needs_review', 'suspicious', 'high_risk') NOT NULL,
  `risk_score` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `explanation` TEXT NOT NULL,
  `indicators_json` JSON NULL,
  `recommended_action` VARCHAR(255) NOT NULL,
  `virustotal_status` VARCHAR(40) NULL,
  `openphish_status` VARCHAR(40) NULL,
  `reviewed_by_admin_id` INT NULL,
  `admin_decision` VARCHAR(80) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_ai_fraud_target` (`target_type`, `target_id`),
  INDEX `idx_ai_fraud_risk` (`risk_classification`, `risk_score`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ai_semantic_matches` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `post_id` BIGINT UNSIGNED NOT NULL,
  `pseudonymous_member_ref` VARCHAR(40) NOT NULL,
  `material_version` INT UNSIGNED NOT NULL DEFAULT 1,
  `deterministic_score` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `semantic_score` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `combined_score` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `reasons_json` JSON NOT NULL,
  `conditions_satisfied_json` JSON NOT NULL,
  `missing_requirements_json` JSON NOT NULL,
  `concerns_json` JSON NOT NULL,
  `recommended_next_action` VARCHAR(255) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_ai_sem_match` (`post_id`, `pseudonymous_member_ref`, `material_version`),
  INDEX `idx_ai_sem_score` (`post_id`, `combined_score`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ai_needs_forecasts` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `scope_region` VARCHAR(160) NOT NULL,
  `data_start_date` DATE NOT NULL,
  `data_end_date` DATE NOT NULL,
  `record_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `historical_facts_json` JSON NOT NULL,
  `estimated_future_demand_json` JSON NOT NULL,
  `confidence_level` ENUM('low', 'moderate', 'high') NOT NULL DEFAULT 'low',
  `uncertainty_note` TEXT NOT NULL,
  `interventions_json` JSON NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_ai_forecast_region` (`scope_region`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ai_generated_reports` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `admin_user_id` INT NOT NULL,
  `query_text` VARCHAR(500) NOT NULL,
  `report_title` VARCHAR(200) NOT NULL,
  `reporting_period` VARCHAR(120) NOT NULL,
  `record_count` INT UNSIGNED NOT NULL DEFAULT 0,
  `written_summary` TEXT NOT NULL,
  `tables_json` JSON NOT NULL,
  `chart_series_json` JSON NOT NULL,
  `trends_json` JSON NOT NULL,
  `recommendations_json` JSON NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_ai_reports_admin` (`admin_user_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ai_translations_cache` (
  `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  `entity_type` ENUM('opportunity_post', 'notification', 'help_guide', 'announcement', 'guidance') NOT NULL,
  `entity_id` VARCHAR(80) NOT NULL,
  `material_version` INT UNSIGNED NOT NULL DEFAULT 1,
  `target_language` VARCHAR(24) NOT NULL,
  `translated_payload_json` JSON NOT NULL,
  `preserved_facts_json` JSON NULL,
  `verification_notice` VARCHAR(255) NOT NULL,
  `provider` VARCHAR(40) NOT NULL DEFAULT 'gemini',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `uq_ai_trans_cache` (`entity_type`, `entity_id`, `material_version`, `target_language`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 11. Security Hardening: Login Brute-Force Throttling & Private File Uploads
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `login_attempts` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `email` VARCHAR(190) NOT NULL,
  `ip` VARCHAR(45) NOT NULL,
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_login_attempts_email_created` (`email`, `created_at`),
  INDEX `idx_login_attempts_ip_created` (`ip`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `file_uploads` (
  `id` VARCHAR(40) PRIMARY KEY,
  `owner_user_id` INT NOT NULL,
  `original_name` VARCHAR(200) NOT NULL,
  `stored_name` VARCHAR(120) NOT NULL,
  `mime_type` VARCHAR(80) NOT NULL,
  `size_bytes` INT UNSIGNED NOT NULL,
  `category` VARCHAR(60) NOT NULL DEFAULT 'proof_of_need',
  `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `idx_file_uploads_owner` (`owner_user_id`, `created_at`),
  CONSTRAINT `fk_file_uploads_owner` FOREIGN KEY (`owner_user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- Live application data (the running app reads and writes this row)
CREATE TABLE IF NOT EXISTS app_state (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  state_json LONGTEXT NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
