-- ============================================================================
-- Sisonke Community Network — demo.sql  (ALL demo and reference data, data only)
-- ============================================================================
-- Prerequisite : schema.sql imported into the same (selected) database.
-- Contains     : reference lookups (roles, permissions, countries, regions,
--                categories, institution types, beneficiary groups) and all demo
--                records for the four portals.
-- Demo login   : every account uses the password  Machete@15
--   Admin      : admin@sisonke.test
--   Members    : thandi.member@sisonke.test, sipho.member@sisonke.test,
--                lerato.member@sisonke.test, member@sisonke.test
--   Donors     : donor.ubuntu@sisonke.test, donor.machete@sisonke.test, donor@sisonke.test
--   Volunteers : kagiso.volunteer@sisonke.test, zanele.volunteer@sisonke.test, volunteer@sisonke.test
-- Demo data only: for a real launch, delete these records and change all passwords.
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;


-- ----------------------------------------------------------------------------
-- 1. Reference Lookup Seed Data (Roles, Permissions, Countries, Regions, Categories)
-- ----------------------------------------------------------------------------

INSERT INTO `roles` (`id`, `slug`, `label`) VALUES
(1, 'community_member', 'Member'),
(2, 'donor', 'Donor'),
(3, 'volunteer', 'Volunteer'),
(4, 'platform_admin', 'Administrator & Oversight')
ON DUPLICATE KEY UPDATE `label` = VALUES(`label`);

INSERT INTO `permissions` (`slug`, `description`) VALUES
('profile.manage', 'Update user profile, location, and biography'),
('requests.create', 'Submit community assistance requests'),
('requests.review_stage1', 'Perform Admin Stage 1 request verification'),
('requests.review_stage2', 'Perform Admin Stage 2 coordination & volunteer dispatch'),
('donations.pledge_immediate', 'Create immediate physical or monetary donation pledges'),
('deliveries.confirm', 'Confirm pickup and household delivery completion'),
('schemes.verify', 'Verify and manage community support schemes'),
('distribution.analytics', 'View D3.js ward resource distribution analytics')
ON DUPLICATE KEY UPDATE `description` = VALUES(`description`);

INSERT INTO `countries` (`id`, `iso_code`, `name`, `region_name`, `official_languages`, `widely_spoken_languages`) VALUES
(1, 'ZA', 'South Africa', 'Southern Africa', 'English, Afrikaans, isiZulu, isiXhosa, Sepedi, Sesotho, Setswana, Xitsonga, siSwati, Tshivenḓa, isiNdebele, South African Sign Language', ''),
(2, 'KE', 'Kenya', 'East Africa', 'English, Swahili', 'Kikuyu, Luhya, Luo, Kalenjin, Kamba'),
(3, 'NG', 'Nigeria', 'West Africa', 'English', 'Hausa, Yoruba, Igbo, Fulfulde, Kanuri, Nigerian Pidgin'),
(4, 'ZW', 'Zimbabwe', 'Southern Africa', '16 official languages including English, Shona and Ndebele', 'Tonga, Kalanga'),
(5, 'DZ', 'Algeria', 'North Africa', 'Arabic, Tamazight (Berber)', 'Algerian Arabic, Kabyle, Chaoui, French'),
(6, 'EG', 'Egypt', 'North Africa', 'Arabic', 'Egyptian Arabic'),
(7, 'LY', 'Libya', 'North Africa', 'Arabic', 'Libyan Arabic, Tamazight, Tuareg'),
(8, 'MA', 'Morocco', 'North Africa', 'Arabic, Tamazight', 'Darija, Tashelhit, Tarifit, French'),
(9, 'SD', 'Sudan', 'North Africa', 'Arabic, English', 'Sudanese Arabic, Beja, Fur, Nubian'),
(10, 'TN', 'Tunisia', 'North Africa', 'Arabic', 'Tunisian Arabic, French'),
(11, 'BJ', 'Benin', 'West Africa', 'French', 'Fon, Yoruba, Bariba'),
(12, 'BF', 'Burkina Faso', 'West Africa', 'National languages (Mooré, Dioula, Fulfulde); French (working)', 'Gourmanché'),
(13, 'CV', 'Cabo Verde', 'West Africa', 'Portuguese', 'Kriolu'),
(14, 'CI', 'Côte d''Ivoire', 'West Africa', 'French', 'Dioula, Baoulé, Bété, Senufo'),
(15, 'GM', 'Gambia', 'West Africa', 'English', 'Mandinka, Wolof, Fula, Jola'),
(16, 'GH', 'Ghana', 'West Africa', 'English', 'Akan (Twi, Fante), Ewe, Ga, Dagbani'),
(17, 'GN', 'Guinea', 'West Africa', 'French', 'Pular, Maninka, Susu'),
(18, 'GW', 'Guinea-Bissau', 'West Africa', 'Portuguese', 'Kriol, Balanta, Fula, Mandinka'),
(19, 'LR', 'Liberia', 'West Africa', 'English', 'Kpelle, Bassa, Kru'),
(20, 'ML', 'Mali', 'West Africa', '13 national languages including Bambara; French (working)', 'Fula, Soninke, Songhai, Tamasheq'),
(21, 'MR', 'Mauritania', 'West Africa', 'Arabic', 'Hassaniya, Pulaar, Soninke, Wolof'),
(22, 'NE', 'Niger', 'West Africa', 'Hausa (national); French and English (working)', 'Zarma-Songhai, Tamasheq, Fula, Kanuri'),
(23, 'SN', 'Senegal', 'West Africa', 'French', 'Wolof, Pulaar, Serer, Jola'),
(24, 'SL', 'Sierra Leone', 'West Africa', 'English', 'Krio, Mende, Temne'),
(25, 'TG', 'Togo', 'West Africa', 'French', 'Ewe, Kabiyè, Mina'),
(26, 'BI', 'Burundi', 'East Africa', 'Kirundi, French, English', 'Swahili'),
(27, 'KM', 'Comoros', 'East Africa', 'Comorian, Arabic, French', 'Comorian dialects'),
(28, 'DJ', 'Djibouti', 'East Africa', 'French, Arabic', 'Somali, Afar'),
(29, 'ER', 'Eritrea', 'East Africa', 'Tigrinya, Arabic, English (working)', 'Tigre, Saho, Afar'),
(30, 'ET', 'Ethiopia', 'East Africa', 'Amharic, Oromo, Somali, Tigrinya, Afar', 'Sidamo'),
(31, 'MG', 'Madagascar', 'East Africa', 'Malagasy, French', 'Malagasy dialects'),
(32, 'MU', 'Mauritius', 'East Africa', 'English, French (government)', 'Mauritian Creole, Bhojpuri'),
(33, 'RW', 'Rwanda', 'East Africa', 'Kinyarwanda, English, French, Swahili', ''),
(34, 'SC', 'Seychelles', 'East Africa', 'Seychellois Creole, English, French', ''),
(35, 'SO', 'Somalia', 'East Africa', 'Somali, Arabic', 'Maay, English, Italian'),
(36, 'SS', 'South Sudan', 'East Africa', 'English', 'Dinka, Nuer, Bari, Zande, Juba Arabic'),
(37, 'TZ', 'Tanzania', 'East Africa', 'Swahili, English', 'Sukuma, Chaga, Nyamwezi, Haya'),
(38, 'UG', 'Uganda', 'East Africa', 'English, Swahili', 'Luganda, Runyankole, Lusoga, Acholi'),
(39, 'AO', 'Angola', 'Central Africa', 'Portuguese', 'Umbundu, Kimbundu, Kikongo, Chokwe'),
(40, 'CM', 'Cameroon', 'Central Africa', 'French, English', 'Cameroonian Pidgin, Fula, Ewondo'),
(41, 'CF', 'Central African Republic', 'Central Africa', 'French, Sango', 'Banda, Gbaya'),
(42, 'TD', 'Chad', 'Central Africa', 'French, Arabic', 'Chadian Arabic, Sara, Kanembu'),
(43, 'CD', 'Democratic Republic of the Congo', 'Central Africa', 'French, Lingala, Kikongo, Swahili, Tshiluba', ''),
(44, 'GQ', 'Equatorial Guinea', 'Central Africa', 'Spanish, French, Portuguese', 'Fang, Bubi'),
(45, 'GA', 'Gabon', 'Central Africa', 'French', 'Fang, Myene, Punu'),
(46, 'CG', 'Republic of the Congo', 'Central Africa', 'French', 'Lingala, Kituba, Teke'),
(47, 'ST', 'São Tomé and Príncipe', 'Central Africa', 'Portuguese', 'Forro, Angolar'),
(48, 'BW', 'Botswana', 'Southern Africa', 'English, Setswana', 'Kalanga'),
(49, 'SZ', 'Eswatini', 'Southern Africa', 'siSwati, English', 'Zulu'),
(50, 'LS', 'Lesotho', 'Southern Africa', 'Sesotho, English', 'Zulu, Xhosa'),
(51, 'MW', 'Malawi', 'East Africa', 'English, Chichewa', 'Yao, Tumbuka, Lomwe'),
(52, 'MZ', 'Mozambique', 'Southern Africa', 'Portuguese', 'Emakhuwa, Xichangana, Cisena'),
(53, 'NA', 'Namibia', 'Southern Africa', 'English', 'Oshiwambo, Nama/Damara, Afrikaans, German'),
(54, 'ZM', 'Zambia', 'Southern Africa', 'English', 'Bemba, Nyanja, Tonga, Lozi')
ON DUPLICATE KEY UPDATE
  `name` = VALUES(`name`),
  `region_name` = VALUES(`region_name`),
  `official_languages` = VALUES(`official_languages`),
  `widely_spoken_languages` = VALUES(`widely_spoken_languages`);

INSERT INTO `regions` (`id`, `country_id`, `name`, `region_type`) VALUES
(1, 1, 'Gauteng', 'province'),
(2, 1, 'Western Cape', 'province'),
(3, 1, 'KwaZulu-Natal', 'province'),
(4, 1, 'Eastern Cape', 'province'),
(5, 1, 'Limpopo', 'province'),
(6, 1, 'Free State', 'province'),
(7, 2, 'Nairobi County', 'county'),
(8, 3, 'Lagos State', 'state')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

INSERT INTO `resource_categories` (`id`, `slug`, `name`, `unit_label`) VALUES
(1, 'food', 'Food Parcels & Groceries', 'parcels'),
(2, 'clothing', 'Clothes & Shoes', 'packs'),
(3, 'school_supplies', 'School Uniforms & Stationery', 'kits'),
(4, 'hygiene', 'Hygiene Products', 'packs'),
(5, 'household', 'Furniture & Household Essentials', 'items')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`), `unit_label` = VALUES(`unit_label`);

INSERT INTO `beneficiary_groups` (`slug`, `label`, `age_band`, `requires_minor_safeguard`) VALUES
('boys', 'Boys (Aggregated)', '13-20', 1),
('girls', 'Girls (Aggregated)', '13-20', 1),
('children', 'Children (Aggregated)', '6-12', 1),
('youth', 'Youth & Young Adults', '13-20', 1),
('students', 'Students & Learners', '13-20', 1),
('schools', 'Schools & ECD Centres', 'all_ages', 1),
('families', 'Families / Households', 'all_ages', 0),
('elderly', 'Elderly / Seniors', '60+', 0),
('general_community', 'General Community', 'all_ages', 0)
ON DUPLICATE KEY UPDATE `label` = VALUES(`label`);

INSERT INTO `institution_types` (`slug`, `category`, `label`) VALUES
('primary_school', 'primary', 'Primary School'),
('public_secondary', 'secondary', 'Public Secondary School'),
('private_secondary', 'secondary', 'Private Secondary School'),
('other_secondary', 'secondary', 'Other Recognised Secondary Institution'),
('university', 'tertiary', 'University'),
('college', 'tertiary', 'College'),
('tvet', 'tertiary', 'TVET Institution'),
('technical_institution', 'tertiary', 'Technical Institution'),
('other_tertiary', 'tertiary', 'Other Recognised Tertiary Institution')
ON DUPLICATE KEY UPDATE `label` = VALUES(`label`);

-- ----------------------------------------------------------------------------
-- 2. Test User Accounts across All 4 Roles
--    ALL passwords are: Machete@15
-- ----------------------------------------------------------------------------

INSERT INTO `users` (`id`, `full_name`, `email`, `password_hash`, `role_slug`, `country_name`, `province_name`, `ward_name`, `township_name`, `phone`, `profile_details`, `popia_consent`, `verification_status`, `status`) VALUES
(1, 'Nomsa Khumalo', 'admin@sisonke.test', '$2y$10$uQ/IbiW0WTGBg5.2maNeTu49IrP3ubT6OuoqSzsm9AfKxRJ4OdOLC', 'platform_admin', 'South Africa', 'Gauteng', 'Johannesburg Central', NULL, '+27 11 402 8810', JSON_OBJECT('department', 'National Coordination & Oversight', 'ward', 'Johannesburg Central'), 1, 'verified', 'active'),
(2, 'Thandi Mokoena', 'thandi.member@sisonke.test', '$2y$10$uQ/IbiW0WTGBg5.2maNeTu49IrP3ubT6OuoqSzsm9AfKxRJ4OdOLC', 'community_member', 'South Africa', 'Gauteng', 'Soweto Ward 33', 'Soweto', '+27 82 415 2291', JSON_OBJECT('household_size', 5, 'ward', 'Soweto Ward 33', 'language', 'isiZulu'), 1, 'verified', 'active'),
(3, 'Sipho Ndlovu', 'sipho.member@sisonke.test', '$2y$10$uQ/IbiW0WTGBg5.2maNeTu49IrP3ubT6OuoqSzsm9AfKxRJ4OdOLC', 'community_member', 'South Africa', 'Western Cape', 'Khayelitsha Ward 94', 'Khayelitsha', '+27 73 619 4012', JSON_OBJECT('household_size', 4, 'ward', 'Khayelitsha Ward 94', 'language', 'isiXhosa'), 1, 'verified', 'active'),
(4, 'Lerato Molefe', 'lerato.member@sisonke.test', '$2y$10$uQ/IbiW0WTGBg5.2maNeTu49IrP3ubT6OuoqSzsm9AfKxRJ4OdOLC', 'community_member', 'South Africa', 'KwaZulu-Natal', 'Umlazi Ward 81', 'Umlazi', '+27 78 332 9084', JSON_OBJECT('household_size', 6, 'ward', 'Umlazi Ward 81', 'language', 'isiZulu'), 1, 'verified', 'active'),
(5, 'Ubuntu Care Foundation', 'donor.ubuntu@sisonke.test', '$2y$10$uQ/IbiW0WTGBg5.2maNeTu49IrP3ubT6OuoqSzsm9AfKxRJ4OdOLC', 'donor', 'South Africa', 'Gauteng', NULL, NULL, '+27 10 555 0194', JSON_OBJECT('donor_type', 'Corporate & Foundation Partner', 'focus', 'Food security and youth education'), 1, 'verified', 'active'),
(6, 'Machete Relief Trust', 'donor.machete@sisonke.test', '$2y$10$uQ/IbiW0WTGBg5.2maNeTu49IrP3ubT6OuoqSzsm9AfKxRJ4OdOLC', 'donor', 'South Africa', 'Western Cape', NULL, NULL, '+27 21 555 0418', JSON_OBJECT('donor_type', 'Community Trust', 'focus', 'Winter blankets, boys 13-20 mentorship kits, and school packs'), 1, 'verified', 'active'),
(7, 'Kagiso Sithole', 'kagiso.volunteer@sisonke.test', '$2y$10$uQ/IbiW0WTGBg5.2maNeTu49IrP3ubT6OuoqSzsm9AfKxRJ4OdOLC', 'volunteer', 'South Africa', 'Gauteng', NULL, 'Alexandra', '+27 72 884 3109', JSON_OBJECT('vehicle', '1-Ton Bakkie', 'radius_km', 35), 1, 'verified', 'active'),
(8, 'Zanele Dlamini', 'zanele.volunteer@sisonke.test', '$2y$10$uQ/IbiW0WTGBg5.2maNeTu49IrP3ubT6OuoqSzsm9AfKxRJ4OdOLC', 'volunteer', 'South Africa', 'Western Cape', NULL, 'Khayelitsha', '+27 84 912 7734', JSON_OBJECT('vehicle', 'Hatchback', 'radius_km', 25), 1, 'verified', 'active'),
(9, 'Bongani Zwane', 'member@sisonke.test', '$2y$10$uQ/IbiW0WTGBg5.2maNeTu49IrP3ubT6OuoqSzsm9AfKxRJ4OdOLC', 'community_member', 'South Africa', 'Eastern Cape', 'Mdantsane Ward 14', 'Mdantsane', '+27 71 224 5509', JSON_OBJECT('household_size', 3, 'ward', 'Mdantsane Ward 14'), 1, 'verified', 'active'),
(10, 'Palesa Mabena', 'donor@sisonke.test', '$2y$10$uQ/IbiW0WTGBg5.2maNeTu49IrP3ubT6OuoqSzsm9AfKxRJ4OdOLC', 'donor', 'South Africa', 'Gauteng', NULL, NULL, '+27 83 701 4420', JSON_OBJECT('donor_type', 'Individual Donor'), 1, 'verified', 'active'),
(11, 'Tshepo Radebe', 'volunteer@sisonke.test', '$2y$10$uQ/IbiW0WTGBg5.2maNeTu49IrP3ubT6OuoqSzsm9AfKxRJ4OdOLC', 'volunteer', 'South Africa', 'KwaZulu-Natal', NULL, 'Umlazi', '+27 79 448 6123', JSON_OBJECT('vehicle', 'Panel Van'), 1, 'verified', 'active')
ON DUPLICATE KEY UPDATE
  `password_hash` = VALUES(`password_hash`),
  `role_slug` = VALUES(`role_slug`),
  `verification_status` = 'verified',
  `status` = 'active';

INSERT INTO `households` (`system_uid`, `head_user_id`, `country_name`, `province_region`, `district_name`, `community_name`, `household_size`, `adults_count`, `children_count`, `dependants_count`, `support_needs`, `needs_food_assistance`, `has_unemployed_members`, `has_students`) VALUES
('SNK-HH-000002', 2, 'South Africa', 'Gauteng', 'City of Johannesburg', 'Soweto Ward 33', 5, 2, 3, 3, 'food', 1, 0, 1),
('SNK-HH-000003', 3, 'South Africa', 'Western Cape', 'City of Cape Town', 'Khayelitsha Ward 94', 4, 2, 2, 2, 'clothing', 0, 1, 1),
('SNK-HH-000004', 4, 'South Africa', 'KwaZulu-Natal', 'eThekwini', 'Umlazi Ward 81', 6, 2, 4, 4, 'prefer_not_to_say', NULL, 0, 1),
('SNK-HH-000009', 9, 'South Africa', 'Eastern Cape', 'Buffalo City', 'Mdantsane Ward 14', 3, 2, 1, 1, 'other', 0, 0, 1)
ON DUPLICATE KEY UPDATE `support_needs` = VALUES(`support_needs`), `needs_food_assistance` = VALUES(`needs_food_assistance`), `household_size` = VALUES(`household_size`);

-- ----------------------------------------------------------------------------
-- 3. User Profiles & Biographies
-- ----------------------------------------------------------------------------

INSERT INTO `user_profiles` (`user_id`, `display_name`, `biography`, `general_location`, `age_band`, `is_minor_protected`, `interests_json`, `skills_json`, `community_involvement`, `organisation_affiliation`) VALUES
(1, 'Nomsa Khumalo (Platform Admin)', 'National relief coordinator overseeing two-stage verification, ward equity analytics, and anti-fraud safeguarding across South Africa.', 'Johannesburg, Gauteng', '36-59', 0, JSON_ARRAY('governance', 'logistics', 'data_transparency'), JSON_ARRAY('Supply Chain Auditing', 'POPIA Compliance', 'Ward Coordination'), '12 years coordinating municipal food banks and NGO emergency hubs.', 'Sisonke National Oversight Desk'),
(2, 'Thandi Mokoena', 'Mother of three and community kitchen volunteer in Soweto Ward 33. Passionate about after-school tutoring and ensuring elders receive warm meals.', 'Soweto Ward 33, Gauteng', '36-59', 0, JSON_ARRAY('food_security', 'youth_education', 'elders'), JSON_ARRAY('Community Cooking', 'Household Intake'), 'Organises weekend soup kitchen drives for 45 families in Orlando East.', 'Orlando East Mothers Circle'),
(3, 'Sipho Ndlovu', 'Youth robotics & carpentry mentor supporting teenage boys in Khayelitsha with school uniforms, exam prep, and SETA learnership applications.', 'Khayelitsha Ward 94, Western Cape', '21-35', 0, JSON_ARRAY('youth_mentorship', 'school_supplies', 'learnerships'), JSON_ARRAY('Carpentry', 'Youth Coaching', 'Digital Literacy'), 'Runs Saturday study circles for boys aged 13-20 at Khayelitsha Resource Hall.', 'Khayelitsha Youth Workshop'),
(4, 'Lerato Molefe', 'Early childhood educator helping single-parent households in Umlazi access sanitary packs, school shoes, and SASSA child support grants.', 'Umlazi Ward 81, KwaZulu-Natal', '21-35', 0, JSON_ARRAY('ecd', 'hygiene', 'education'), JSON_ARRAY('ECD Teaching', 'Grant Navigation'), 'Coordinates 3 ECD crèches and school uniform swap mornings.', 'Umlazi Bright Futures ECD'),
(5, 'Ubuntu Care Foundation', 'Registered philanthropic foundation partnering directly with verified community wards to deliver bulk maize meal, protein packs, and school stationery.', 'Sandton & Soweto, Gauteng', 'all_ages', 0, JSON_ARRAY('food', 'school_supplies', 'household'), JSON_ARRAY('Bulk Procurement', 'Cold-Chain Logistics'), 'Funded 1,800+ monthly family food hampers across Gauteng wards.', 'Ubuntu Care Foundation NPC'),
(6, 'Machete Relief Trust', 'Grassroots donor collective prioritising warm winter clothing, boys 13-20 sports and study kits, and rapid disaster relief across Western Cape and Gauteng.', 'Cape Town, Western Cape', 'all_ages', 0, JSON_ARRAY('clothing', 'school_uniforms', 'boys'), JSON_ARRAY('Direct Matching', 'Rapid Dispatch'), 'Matches community-verified pledges within 24 hours of Stage 1 admin clearance.', 'Machete Relief Trust'),
(7, 'Kagiso Sithole', 'Licensed Class B driver and logistics volunteer with a 1-ton bakkie covering Soweto, Alexandra, and Mamelodi distribution hubs.', 'Alexandra, Gauteng', '21-35', 0, JSON_ARRAY('logistics', 'food_delivery', 'mentorship'), JSON_ARRAY('Bakkie Logistics', 'Inventory Verification', 'First Aid Level 2'), 'Completed 28 ward drop-offs with zero damaged parcels.', 'Alexandra Community Drivers'),
(8, 'Zanele Dlamini', 'Registered nurse and community health volunteer assisting clinics and households in Khayelitsha and Mitchells Plain with hygiene and dignity packs.', 'Khayelitsha, Western Cape', '21-35', 0, JSON_ARRAY('hygiene', 'health_outreach', 'elderly_care'), JSON_ARRAY('Primary Healthcare', 'Dignity Pack Assembly', 'Translation (isiXhosa/English)'), 'Leads weekly wellness and hygiene pack drop-offs for elderly residents.', 'Cape Flats Health Volunteers')
ON DUPLICATE KEY UPDATE
  `biography` = VALUES(`biography`),
  `general_location` = VALUES(`general_location`);

-- ----------------------------------------------------------------------------
-- 4. Verified Organisations, Map Hubs, Communities & Needs Assessments
-- ----------------------------------------------------------------------------

INSERT INTO `organisations` (`id`, `name`, `org_type`, `registration_number`, `country_id`, `verified`, `owner_user_id`) VALUES
(1, 'Soweto Ubuntu Resource Hub', 'ngo', 'NPO-204-881', 1, 1, 1),
(2, 'Khayelitsha Youth & Boys Empowerment Trust', 'community_org', 'NPO-198-432', 1, 1, 3),
(3, 'Umlazi Family Care Network', 'charity', 'PBO-930054112', 1, 1, 4),
(4, 'Ubuntu Care Foundation NPC', 'business', 'NPC-2021-774102', 1, 1, 5)
ON DUPLICATE KEY UPDATE `verified` = 1;

INSERT INTO `organisation_locations` (`id`, `organisation_id`, `name`, `location_type`, `province`, `municipality`, `approximate_lat`, `approximate_lng`, `contact_summary`, `operating_hours`, `is_verified`, `privacy_restricted`) VALUES
(1, 1, 'Soweto Meadowlands Distribution Centre', 'distribution_centre', 'Gauteng', 'City of Johannesburg', -26.224800, 27.893500, 'Hub Coordinator: +27 11 402 8810', 'Mon–Sat 08:00–16:30', 1, 0),
(2, 1, 'Alexandra Ward 75 Collection Point', 'collection_point', 'Gauteng', 'City of Johannesburg', -26.103400, 28.098200, 'Drop-off Desk: alexhub@sisonke.test', 'Mon–Fri 08:30–16:00', 1, 0),
(3, 2, 'Khayelitsha Site C Youth & School Hub', 'verified_organisation', 'Western Cape', 'City of Cape Town', -34.034200, 18.654800, 'Youth Desk: +27 21 555 0418', 'Mon–Sat 09:00–17:00', 1, 0),
(4, 3, 'Umlazi V-Section Family Centre', 'community_project', 'KwaZulu-Natal', 'eThekwini', -29.967500, 30.892100, 'Centre Lead: +27 78 332 9084', 'Tue–Sat 08:00–15:30', 1, 0),
(5, 4, 'Mamelodi East Relief Depot', 'distribution_centre', 'Gauteng', 'City of Tshwane', -25.714500, 28.404100, 'Depot Desk: tshwane@sisonke.test', 'Mon–Fri 08:00–16:00', 1, 0),
(6, NULL, 'Mdantsane NU6 Community Hall', 'collection_point', 'Eastern Cape', 'Buffalo City', -32.948200, 27.768900, 'Ward Committee Desk: mdantsane@sisonke.test', 'Mon–Fri 09:00–15:00', 1, 0)
ON DUPLICATE KEY UPDATE `is_verified` = 1;

INSERT INTO `communities` (`id`, `name`, `country_id`, `region_id`, `district`, `ward_name`, `township_name`, `settlement_type`, `latitude`, `longitude`, `population_estimate`, `household_estimate`, `facilities_summary`, `support_status`, `created_by`) VALUES
(1, 'Soweto Ward 33 (Orlando East)', 1, 1, 'City of Johannesburg', 'Ward 33', 'Soweto', 'township', -26.2356000, 27.9175000, 48500, 12400, '2 primary schools, 1 clinic, 3 community kitchens', 'urgent_food', 2),
(2, 'Khayelitsha Ward 94 (Site C)', 1, 2, 'City of Cape Town', 'Ward 94', 'Khayelitsha', 'township', -34.0389000, 18.6621000, 56200, 14800, 'Youth hall, high school, mobile clinic', 'high_clothing', 3),
(3, 'Alexandra Ward 75', 1, 1, 'City of Johannesburg', 'Ward 75', 'Alexandra', 'township', -26.1039000, 28.0976000, 62000, 17500, 'Multipurpose centre, library, primary clinic', 'urgent_food', 1),
(4, 'Umlazi Ward 81 (V-Section)', 1, 3, 'eThekwini', 'Ward 81', 'Umlazi', 'township', -29.9688000, 30.8934000, 41200, 10600, '3 ECD centres, secondary school, community hall', 'moderate', 4),
(5, 'Mamelodi Ward 18', 1, 1, 'City of Tshwane', 'Ward 18', 'Mamelodi', 'township', -25.7121000, 28.3992000, 39800, 9800, 'Technical high school, community depot', 'recently_supported', 1),
(6, 'Mdantsane Ward 14', 1, 4, 'Buffalo City', 'Ward 14', 'Mdantsane', 'township', -32.9482000, 27.7689000, 33400, 8400, 'Community hall, clinic, 2 primary schools', 'moderate', 9)
ON DUPLICATE KEY UPDATE `support_status` = VALUES(`support_status`);

INSERT INTO `needs_assessments` (`id`, `community_id`, `submitted_by`, `food_need_households`, `clothing_need_households`, `school_supply_need`, `unemployment_severity`, `skills_need_summary`, `urgency_score`, `verification_status`) VALUES
(1, 1, 2, 340, 180, 210, 4, 'Urgent demand for monthly staple food hampers and boys 13-20 winter school jerseys.', 88, 'verified'),
(2, 2, 3, 290, 410, 320, 5, 'High winter rain damage requiring waterproof jackets, school shoes for boys 13-20, and digital study kits.', 92, 'verified'),
(3, 3, 1, 460, 230, 195, 5, 'Immediate food parcel relief for child-headed and elderly households.', 94, 'verified'),
(4, 4, 4, 175, 160, 260, 4, 'ECD hygiene packs, sanitary dignity kits, and Grade 8–12 stationery sets.', 76, 'verified')
ON DUPLICATE KEY UPDATE `urgency_score` = VALUES(`urgency_score`);

-- ----------------------------------------------------------------------------
-- 5. Assistance Requests (Across All 10-Stage Workflow States) + Admin Reviews
-- ----------------------------------------------------------------------------

INSERT INTO `assistance_requests` (`id`, `reference_number`, `community_id`, `user_id`, `category_id`, `title`, `category`, `ward_name`, `province`, `urgency`, `households_affected`, `quantity_requested`, `target_quantity`, `pledged_quantity`, `quantity_fulfilled`, `details`, `urgent`, `status`) VALUES
(1, 'REQ-2026-1001', 1, 2, 1, 'Emergency Family Food Parcels for Soweto Ward 33', 'food', 'Soweto Ward 33', 'Gauteng', 'critical', 85, 100, 100, 75, 50, '85 households impacted by winter utility costs need non-perishable maize, beans, cooking oil, and tinned protein.', 1, 'PARTIALLY_PLEDGED'),
(2, 'REQ-2026-1002', 2, 3, 2, 'Winter School Shoes & Jackets for Boys Ages 13-20', 'clothing', 'Khayelitsha Ward 94', 'Western Cape', 'high', 64, 80, 80, 80, 40, 'High-school boys aged 13-20 attending winter study sessions urgently need waterproof jackets and black school shoes.', 1, 'IN_TRANSIT'),
(3, 'REQ-2026-1003', 3, 2, 1, 'Elderly Nutrition & Warm Blankets — Alexandra Ward 75', 'food', 'Alexandra Ward 75', 'Gauteng', 'critical', 120, 120, 120, 40, 0, 'Senior pensioners waiting for delayed stipends need immediate food parcels and thick thermal blankets.', 1, 'APPROVED_OPEN_FOR_SUPPORT'),
(4, 'REQ-2026-1004', 4, 4, 4, 'School Dignity & Hygiene Packs for Umlazi Learners', 'hygiene', 'Umlazi Ward 81', 'KwaZulu-Natal', 'high', 95, 150, 150, 150, 150, 'Monthly sanitary towels, soap, toothpaste, and facecloth kits distributed across 3 Umlazi high schools.', 0, 'FULFILLED'),
(5, 'REQ-2026-1005', 6, 9, 3, 'Grade 10–12 Exam Stationery & Scientific Calculators', 'school_supplies', 'Mdantsane Ward 14', 'Eastern Cape', 'medium', 50, 60, 60, 0, 0, 'Matric preparation study group requesting scientific calculators, exam pads, and geometry sets.', 0, 'PENDING_ADMIN_REVIEW'),
(6, 'REQ-2026-1006', 5, 2, 5, 'Solar Study Lamps for Load-Shedding Homework', 'household', 'Mamelodi Ward 18', 'Gauteng', 'medium', 40, 40, 40, 40, 40, 'Rechargeable solar desk lamps delivered to Grade 11 and 12 learners without reliable evening lighting.', 0, 'DELIVERED'),
(7, 'REQ-2026-1007', 6, 9, 1, 'Food Parcels for Mdantsane Ward 14', 'food', 'Mdantsane Ward 14', 'Eastern Cape', 'high', 24, 30, 30, 30, 30, 'Verified food parcel distribution for households in Mdantsane Ward 14.', 0, 'FULFILLED')
ON DUPLICATE KEY UPDATE `status` = VALUES(`status`), `pledged_quantity` = VALUES(`pledged_quantity`);

INSERT INTO `request_reviews` (`id`, `request_id`, `admin_user_id`, `approval_stage`, `decision`, `previous_status`, `new_status`, `notes`) VALUES
(1, 1, 1, 'stage_1_verification', 'approved', 'PENDING_ADMIN_REVIEW', 'APPROVED_OPEN_FOR_SUPPORT', 'Verified against Soweto Ward 33 committee household roll. Opened to verified donors.'),
(2, 2, 1, 'stage_1_verification', 'approved', 'PENDING_ADMIN_REVIEW', 'APPROVED_OPEN_FOR_SUPPORT', 'Confirmed with Khayelitsha Youth Workshop & local school principal.'),
(3, 2, 1, 'stage_2_coordination', 'assigned_volunteer', 'FULLY_PLEDGED', 'IN_TRANSIT', 'Assigned Volunteer Zanele Dlamini for Site C pickup and distribution.'),
(4, 3, 1, 'stage_1_verification', 'approved', 'PENDING_ADMIN_REVIEW', 'APPROVED_OPEN_FOR_SUPPORT', 'Critical winter priority verified with Alexandra Ward 75 clinic nurse.'),
(5, 4, 1, 'stage_2_coordination', 'closed', 'DELIVERED', 'FULFILLED', 'All 150 hygiene packs confirmed received by Umlazi school coordinators.')
ON DUPLICATE KEY UPDATE `notes` = VALUES(`notes`);

INSERT INTO `request_status_history` (`id`, `request_id`, `actor_user_id`, `from_status`, `to_status`, `note`) VALUES
(1, 1, 2, 'DRAFT', 'PENDING_ADMIN_REVIEW', 'Submitted by Thandi Mokoena for Soweto Ward 33.'),
(2, 1, 1, 'PENDING_ADMIN_REVIEW', 'APPROVED_OPEN_FOR_SUPPORT', 'Stage 1 approved by Nomsa Khumalo.'),
(3, 1, 5, 'APPROVED_OPEN_FOR_SUPPORT', 'PARTIALLY_PLEDGED', 'Ubuntu Care Foundation pledged 75 of 100 parcels.'),
(4, 2, 1, 'PENDING_ADMIN_REVIEW', 'APPROVED_OPEN_FOR_SUPPORT', 'Stage 1 approved for Boys 13-20 winter campaign.'),
(5, 2, 6, 'APPROVED_OPEN_FOR_SUPPORT', 'FULLY_PLEDGED', 'Machete Relief Trust pledged all 80 jackets and shoe kits.'),
(6, 2, 8, 'VOLUNTEER_ASSIGNED', 'IN_TRANSIT', 'Volunteer Zanele Dlamini collected consignment in Cape Town.')
ON DUPLICATE KEY UPDATE `note` = VALUES(`note`);

-- ----------------------------------------------------------------------------
-- 6. Donor Campaigns, Donations, Pledges & Saved Searches
-- ----------------------------------------------------------------------------

INSERT INTO `donation_campaigns` (`id`, `community_id`, `organisation_id`, `assistance_request_id`, `title`, `description`, `category`, `beneficiary_group`, `age_band`, `province`, `municipality`, `target_quantity`, `pledged_quantity`, `fulfilled_quantity`, `beneficiary_count`, `urgency_level`, `is_verified`, `status`) VALUES
(1, 2, 2, 2, 'Boys Aged 13-20 Winter Uniforms, Boots & Study Packs', 'Verified campaign supporting 80 teenage boys aged 13-20 in Khayelitsha with waterproof winter jackets, sturdy school shoes, and maths stationery kits.', 'clothing', 'boys', '13-20', 'Western Cape', 'City of Cape Town', 80, 80, 40, 80, 'high', 1, 'active'),
(2, 1, 1, 1, 'Soweto Ward 33 Family Food Security Hampers', 'Monthly emergency nutrition parcels (10kg maize meal, rice, lentils, cooking oil, peanut butter) for 100 food-insecure families in Orlando East.', 'food', 'families', 'all_ages', 'Gauteng', 'City of Johannesburg', 100, 75, 50, 420, 'critical', 1, 'active'),
(3, 3, 1, 3, 'Alexandra Elderly Nutrition & Thermal Blanket Drive', 'Warm wool blankets and balanced food hampers for 120 senior pensioners across Alexandra Ward 75.', 'food', 'elderly', '60+', 'Gauteng', 'City of Johannesburg', 120, 40, 0, 120, 'critical', 1, 'active'),
(4, 4, 3, 4, 'Umlazi Girls & Teens Hygiene Dignity Packs', 'Sanitary towels, soap, roll-on, and washcloth kits supporting 150 high school learners in Umlazi Ward 81.', 'hygiene', 'girls', '13-20', 'KwaZulu-Natal', 'eThekwini', 150, 150, 150, 150, 'high', 1, 'completed'),
(5, 6, 2, 5, 'Mdantsane Youth Matric Stationery & Calculator Kits', 'Scientific calculators, exam pads, and past-paper booklets for 60 teenage boys and girls preparing for matric exams.', 'stationery', 'students', '13-20', 'Eastern Cape', 'Buffalo City', 60, 15, 0, 60, 'moderate', 1, 'active'),
(6, 5, 4, 6, 'Mamelodi Boys 13-20 Coding & Mentorship Refurbished Laptops', 'Refurbished study laptops and solar reading lamps for 40 teenage boys enrolled in Mamelodi weekend STEM clubs.', 'educational_materials', 'boys', '13-20', 'Gauteng', 'City of Tshwane', 40, 40, 40, 40, 'high', 1, 'funded')
ON DUPLICATE KEY UPDATE `pledged_quantity` = VALUES(`pledged_quantity`), `status` = VALUES(`status`);

INSERT INTO `donations` (`id`, `reference_number`, `donor_user_id`, `organisation_id`, `status`, `notes`) VALUES
(1, 'DON-2026-0001', 5, 4, 'in_distribution', '75 emergency family food parcels dispatched to Soweto Meadowlands hub.'),
(2, 'DON-2026-0002', 6, 2, 'in_distribution', '80 winter jackets and school shoe kits for boys 13-20 in Khayelitsha.'),
(3, 'DON-2026-0003', 10, 3, 'delivered', '150 school dignity hygiene packs delivered to Umlazi V-Section.')
ON DUPLICATE KEY UPDATE `status` = VALUES(`status`);

INSERT INTO `donation_items` (`id`, `donation_id`, `category_id`, `item_name`, `quantity_total`, `quantity_available`, `unit_label`) VALUES
(1, 1, 1, '25kg Family Food Hamper', 75, 25, 'parcels'),
(2, 2, 2, 'Boys 13-20 Winter Jacket & School Shoe Pack', 80, 40, 'packs'),
(3, 3, 4, 'Teen Dignity & Hygiene Kit', 150, 0, 'packs')
ON DUPLICATE KEY UPDATE `quantity_available` = VALUES(`quantity_available`);

INSERT INTO `donation_pledges` (`id`, `reference_number`, `donor_user_id`, `campaign_id`, `pledge_type`, `item_description`, `quantity`, `monetary_amount`, `currency_code`, `delivery_method`, `notes`, `status`) VALUES
(1, 'PLG-2026-A101', 5, 2, 'physical_goods', '75 Family Food Parcels (Maize, Rice, Beans, Oil)', 75, NULL, 'ZAR', 'Drop-off at Soweto Meadowlands Hub', 'Batch 1 of 50 already delivered; 25 scheduled Friday.', 'in_transit'),
(2, 'PLG-2026-B202', 6, 1, 'physical_goods', '80 Boys 13-20 Winter Jackets & School Shoes', 80, NULL, 'ZAR', 'Volunteer Pickup (Cape Town)', 'Matched to Khayelitsha Site C Youth Hub.', 'in_transit'),
(3, 'PLG-2026-C303', 5, 3, 'monetary', 'Elderly Thermal Blankets & Groceries Sponsorship', 40, 18000.00, 'ZAR', 'Verified Partner Procurement', 'Allocated for Alexandra Ward 75 seniors.', 'confirmed'),
(4, 'PLG-2026-D404', 10, 4, 'physical_goods', '150 Hygiene Dignity Packs', 150, NULL, 'ZAR', 'Delivered to Umlazi V-Section', 'Confirmed distributed to learners.', 'distributed'),
(5, 'PLG-2026-E505', 10, 5, 'physical_goods', 'Matric Exam Stationery & Calculator Kits', 5, NULL, 'ZAR', 'Drop-off at Buffalo City partner hub', 'Awaiting administrator review.', 'pending_admin')
ON DUPLICATE KEY UPDATE `status` = VALUES(`status`);

INSERT INTO `saved_searches` (`id`, `user_id`, `label`, `query_text`, `filters_json`) VALUES
(1, 6, 'Boys aged 13-20 urgent support', 'boys age 13-20 school clothing', JSON_OBJECT('group', 'boys', 'age_band', '13-20', 'verified_only', true)),
(2, 5, 'Gauteng critical food relief', 'food parcels Gauteng', JSON_OBJECT('category', 'food', 'province', 'Gauteng', 'urgency', 'critical'))
ON DUPLICATE KEY UPDATE `label` = VALUES(`label`);

INSERT INTO `followed_campaigns` (`user_id`, `campaign_id`) VALUES
(5, 2), (5, 3), (6, 1), (6, 5), (10, 4)
ON DUPLICATE KEY UPDATE `campaign_id` = VALUES(`campaign_id`);

-- ----------------------------------------------------------------------------
-- 7. Delivery Confirmations (Powers Admin D3.js Donation Distribution Dashboard)
-- ----------------------------------------------------------------------------

INSERT INTO `delivery_confirmations` (`id`, `reference_number`, `request_id`, `pledge_id`, `community_id`, `ward_name`, `category`, `volunteer_user_id`, `quantity_dispatched`, `quantity_delivered`, `households_reached`, `pledged_at`, `collected_at`, `delivered_at`, `turnaround_hours`, `status`, `volunteer_notes`, `member_confirmed`, `thank_you_message`) VALUES
(1, 'DEL-2026-001', 1, 1, 1, 'Soweto Ward 33', 'food', 7, 50, 50, 50, DATE_SUB(NOW(), INTERVAL 6 DAY), DATE_SUB(NOW(), INTERVAL 5 DAY), DATE_SUB(NOW(), INTERVAL 5 DAY) + INTERVAL 14 HOUR, 14.50, 'CONFIRMED', 'All 50 maize and protein parcels handed to Orlando East households.', 1, 'Thank you! All 50 families received their parcels before weekend.'),
(2, 'DEL-2026-002', 2, 2, 2, 'Khayelitsha Ward 94', 'clothing', 8, 40, 40, 38, DATE_SUB(NOW(), INTERVAL 4 DAY), DATE_SUB(NOW(), INTERVAL 3 DAY), DATE_SUB(NOW(), INTERVAL 3 DAY) + INTERVAL 18 HOUR, 18.25, 'AWAITING_BENEFICIARY_CONFIRMATION', 'First 40 boys winter jackets & school shoes delivered to Site C Hall.', 0, NULL),
(3, 'DEL-2026-003', 4, 4, 4, 'Umlazi Ward 81', 'hygiene', 11, 150, 150, 142, DATE_SUB(NOW(), INTERVAL 8 DAY), DATE_SUB(NOW(), INTERVAL 7 DAY), DATE_SUB(NOW(), INTERVAL 7 DAY) + INTERVAL 11 HOUR, 11.00, 'DISPUTED', 'Delivery reported; beneficiary reports non-receipt. Original delivery details retained.', 0, NULL),
(4, 'DEL-2026-004', 6, NULL, 5, 'Mamelodi Ward 18', 'household', 7, 40, 40, 40, DATE_SUB(NOW(), INTERVAL 10 DAY), DATE_SUB(NOW(), INTERVAL 9 DAY), DATE_SUB(NOW(), INTERVAL 9 DAY) + INTERVAL 16 HOUR, 16.00, 'CONFIRMED', '40 solar study lamps tested and handed to matric learners.', 1, 'Learners can now revise safely during evening outages.'),
(5, 'DEL-2026-005', 3, 3, 3, 'Alexandra Ward 75', 'food', 7, 45, 42, 42, DATE_SUB(NOW(), INTERVAL 2 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY), DATE_SUB(NOW(), INTERVAL 1 DAY) + INTERVAL 9 HOUR, 9.50, 'PARTIALLY_RECEIVED', '42 urgent elderly food hampers delivered; 3 not received.', 1, 'Thank you for the 42 received; following up on 3 missing.'),
(6, 'DEL-2026-006', NULL, NULL, 6, 'Mdantsane Ward 14', 'school_supplies', 11, 35, 35, 32, DATE_SUB(NOW(), INTERVAL 12 DAY), DATE_SUB(NOW(), INTERVAL 11 DAY), DATE_SUB(NOW(), INTERVAL 10 DAY), 26.40, 'DELIVERED', 'Stationery packs and study guides delivered to NU6 Community Hall.', 0, NULL),
(7, 'DEL-2026-007', 1, 1, 1, 'Soweto Ward 33', 'food', 7, 38, 38, 38, DATE_SUB(NOW(), INTERVAL 1 MONTH), DATE_SUB(NOW(), INTERVAL 1 MONTH), DATE_SUB(NOW(), INTERVAL 1 MONTH), 18.00, 'CONFIRMED', 'Historical beneficiary-confirmed food parcel distribution.', 1, 'Thank you for the food parcels.'),
(8, 'DEL-2026-008', 3, 3, 3, 'Alexandra Ward 75', 'food', 7, 31, 31, 31, DATE_SUB(NOW(), INTERVAL 2 MONTH), DATE_SUB(NOW(), INTERVAL 2 MONTH), DATE_SUB(NOW(), INTERVAL 2 MONTH), 21.00, 'CONFIRMED', 'Historical beneficiary-confirmed food parcel distribution.', 1, 'Thank you for supporting elders.'),
(9, 'DEL-2026-009', 1, 1, 1, 'Soweto Ward 33', 'food', 7, 42, 42, 42, DATE_SUB(NOW(), INTERVAL 3 MONTH), DATE_SUB(NOW(), INTERVAL 3 MONTH), DATE_SUB(NOW(), INTERVAL 3 MONTH), 16.00, 'CONFIRMED', 'Historical beneficiary-confirmed food parcel distribution.', 1, 'All parcels received.'),
(10, 'DEL-2026-010', 3, 3, 3, 'Alexandra Ward 75', 'food', 7, 26, 26, 26, DATE_SUB(NOW(), INTERVAL 4 MONTH), DATE_SUB(NOW(), INTERVAL 4 MONTH), DATE_SUB(NOW(), INTERVAL 4 MONTH), 24.00, 'CONFIRMED', 'Historical beneficiary-confirmed food parcel distribution.', 1, 'All parcels received.'),
(11, 'DEL-2026-011', 1, 1, 1, 'Soweto Ward 33', 'food', 7, 35, 35, 35, DATE_SUB(NOW(), INTERVAL 5 MONTH), DATE_SUB(NOW(), INTERVAL 5 MONTH), DATE_SUB(NOW(), INTERVAL 5 MONTH), 19.00, 'CONFIRMED', 'Historical beneficiary-confirmed food parcel distribution.', 1, 'All parcels received.'),
(12, 'DEL-2026-012', 3, 3, 3, 'Alexandra Ward 75', 'food', 7, 29, 29, 29, DATE_SUB(NOW(), INTERVAL 6 MONTH), DATE_SUB(NOW(), INTERVAL 6 MONTH), DATE_SUB(NOW(), INTERVAL 6 MONTH), 22.00, 'CONFIRMED', 'Historical beneficiary-confirmed food parcel distribution.', 1, 'All parcels received.'),
(13, 'DEL-2026-013', 7, NULL, 6, 'Mdantsane Ward 14', 'food', 11, 30, 30, 24, DATE_SUB(NOW(), INTERVAL 7 MONTH), DATE_SUB(NOW(), INTERVAL 7 MONTH), DATE_SUB(NOW(), INTERVAL 7 MONTH), 23.00, 'CONFIRMED', 'Food parcels verified as received in Mdantsane.', 1, 'All parcels received.')
ON DUPLICATE KEY UPDATE `quantity_delivered` = VALUES(`quantity_delivered`), `turnaround_hours` = VALUES(`turnaround_hours`), `status` = VALUES(`status`), `member_confirmed` = VALUES(`member_confirmed`), `thank_you_message` = VALUES(`thank_you_message`);

INSERT INTO `beneficiary_delivery_confirmations` (`delivery_id`, `request_id`, `beneficiary_user_id`, `response`, `expected_quantity`, `actual_quantity_received`, `feedback`) VALUES
(1, 1, 2, 'YES', 50, 50, 'All parcels received in good condition.'),
(5, 3, 2, 'PARTIALLY', 45, 42, 'Three hampers did not arrive; please follow up.'),
(4, 6, 2, 'YES', 40, 40, 'All study lamps were received.'),
(3, 4, 4, 'NO', 150, 0, 'The reported delivery did not reach our school.'),
(7, 1, 2, 'YES', 38, 38, 'All food parcels received.'),
(8, 3, 2, 'YES', 31, 31, 'All food parcels received.'),
(9, 1, 2, 'YES', 42, 42, 'All food parcels received.'),
(10, 3, 2, 'YES', 26, 26, 'All food parcels received.'),
(11, 1, 2, 'YES', 35, 35, 'All food parcels received.'),
(12, 3, 2, 'YES', 29, 29, 'All food parcels received.'),
(13, 7, 9, 'YES', 30, 30, 'All food parcels received.')
ON DUPLICATE KEY UPDATE `response` = VALUES(`response`), `actual_quantity_received` = VALUES(`actual_quantity_received`);

INSERT INTO `delivery_investigations` (`delivery_id`, `opened_by_user_id`, `reason`, `status`) VALUES
(3, 1, 'Beneficiary reported that the delivery was not received.', 'OPEN');

-- ----------------------------------------------------------------------------
-- 8. Volunteers, Skills, Availability, Assignments & Opportunities
-- ----------------------------------------------------------------------------

INSERT INTO `volunteers` (`user_id`, `skills`, `availability`, `preferred_region`, `completed_activities`) VALUES
(7, 'Bakkie Logistics, Supply Sorting, First Aid Level 2', 'Weekdays & Saturdays 07:00–17:00', 'Gauteng', 28),
(8, 'Primary Healthcare, Hygiene Distribution, isiXhosa Translation', 'Tue, Thu, Sat 08:00–16:00', 'Western Cape', 19),
(11, 'Panel Van Delivery, School Kit Assembly, Youth Coaching', 'Mon–Fri 09:00–17:00', 'KwaZulu-Natal', 14)
ON DUPLICATE KEY UPDATE `completed_activities` = VALUES(`completed_activities`);

INSERT INTO `volunteer_availability` (`id`, `user_id`, `day_of_week`, `time_window`, `has_transport`, `online_available`) VALUES
(1, 7, 'Monday', '08:00-16:00', 1, 0),
(2, 7, 'Wednesday', '08:00-16:00', 1, 1),
(3, 7, 'Saturday', '07:00-14:00', 1, 0),
(4, 8, 'Tuesday', '09:00-16:00', 1, 1),
(5, 8, 'Saturday', '08:00-15:00', 1, 0),
(6, 11, 'Thursday', '08:30-16:30', 1, 1)
ON DUPLICATE KEY UPDATE `time_window` = VALUES(`time_window`);

INSERT INTO `volunteer_assignments` (`id`, `volunteer_user_id`, `assigned_user_id`, `community_id`, `title`, `required_skill`, `status`) VALUES
(1, 7, 7, 1, 'Soweto Ward 33 Second Batch Food Parcel Drop-Off (25 Parcels)', 'Bakkie Logistics', 'assigned'),
(2, 8, 8, 2, 'Khayelitsha Site C Boys 13-20 Winter Jacket Fitting & Handover', 'Youth Coordination', 'assigned'),
(3, NULL, NULL, 3, 'Alexandra Ward 75 Elderly Blanket & Tea Pack Run', 'Vehicle & Heavy Lifting', 'open'),
(4, 11, 11, 4, 'Umlazi V-Section Hygiene Pack Verification', 'Community Outreach', 'completed')
ON DUPLICATE KEY UPDATE `status` = VALUES(`status`);

INSERT INTO `member_skills` (`id`, `user_id`, `skill_name`, `availability`, `general_area`) VALUES
(1, 2, 'Community Kitchen Catering (100+ meals)', 'Weekends', 'Soweto Ward 33'),
(2, 3, 'Carpentry & Maths Tutoring (Grades 8–12)', 'Saturdays 09:00–14:00', 'Khayelitsha Ward 94'),
(3, 4, 'Early Childhood Care & Grant Forms Assistance', 'Weekday afternoons', 'Umlazi Ward 81')
ON DUPLICATE KEY UPDATE `skill_name` = VALUES(`skill_name`);

INSERT INTO `opportunities` (`id`, `title`, `category`, `organisation_name`, `country_name`, `eligibility`, `closing_date`, `application_url`, `published_by`) VALUES
(1, 'Youth Community Logistics & Supply Chain Learnership (NQF Level 3)', 'learnership', 'Sisonke Logistics Partners', 'South Africa', 'South African youth aged 18–28 with Grade 11 or Matric.', DATE_ADD(CURDATE(), INTERVAL 45 DAY), 'https://www.sayouth.mobi', 1),
(2, 'Full-Stack Web & Community Tech Internship', 'digital_skills', 'Afrika Digital Commons', 'South Africa', 'Unemployed youth 18–35 with foundational coding interest.', DATE_ADD(CURDATE(), INTERVAL 60 DAY), 'https://www.yes4youth.co.za', 1),
(3, 'Khayelitsha Boys & Girls STEM Holiday Mentorship Bursary', 'bursary', 'Machete Relief Trust', 'South Africa', 'High school learners aged 13–20 from verified households.', DATE_ADD(CURDATE(), INTERVAL 30 DAY), 'https://www.nsfas.org.za', 1)
ON DUPLICATE KEY UPDATE `closing_date` = VALUES(`closing_date`);

INSERT INTO `opportunity_applications` (`id`, `opportunity_id`, `user_id`, `motivation`, `status`) VALUES
(1, 1, 7, 'Already driving community distribution runs across Alexandra and Soweto; keen to formalise NQF 3 supply chain certification.', 'shortlisted'),
(2, 2, 3, 'Mentoring youth in Khayelitsha and want to build community portals.', 'submitted')
ON DUPLICATE KEY UPDATE `status` = VALUES(`status`);

-- ----------------------------------------------------------------------------
-- 9. Schemes Directory, Saved Schemes, Appeals & Safety/Notifications/Audit Logs
-- ----------------------------------------------------------------------------

INSERT INTO `schemes` (`id`, `slug`, `name`, `provider`, `category`, `summary`, `eligibility_rules`, `min_age`, `max_age`, `max_monthly_income_zar`, `requires_unemployed`, `requires_dependants`, `requires_student`, `documents_needed`, `how_to_apply`, `deadline`, `region`, `nearest_office_hint`, `official_url`, `verified_org_badge`, `last_verified_at`, `created_by_user_id`, `status`) VALUES
(1, 'sassa-srd-grant', 'SASSA Social Relief of Distress (SRD R370 Grant)', 'South African Social Security Agency (SASSA)', 'food', 'Monthly emergency income support for unemployed adults aged 18–59 with little or no household income.', 'South African citizen, permanent resident, or special permit holder aged 18–59, unemployed and receiving no other UIF/NSFAS grant.', 18, 59, 624, 1, 0, 0, JSON_ARRAY('South African 13-digit ID or Asylum/Permit number', 'Active mobile phone number registered in your name', 'Bank account or cash-send collection details'), 'Apply online free at srd.sassa.gov.za or via WhatsApp 082 046 8553.', 'Open year-round', 'National (South Africa)', 'Nearest SASSA Local Office or Postbank Paypoint', 'https://srd.sassa.gov.za', 1, CURDATE(), 1, 'active'),
(2, 'sassa-child-support', 'SASSA Child Support & Care Dependency Grant', 'South African Social Security Agency (SASSA)', 'food', 'Monthly grant helping primary caregivers cover nutritious food, school clothes, and healthcare for children under 18.', 'Primary caregiver earning below the SASSA income threshold caring for a child under 18.', 18, NULL, 4400, 0, 1, 0, JSON_ARRAY('Caregiver SA ID book or Smart ID card', 'Child birth certificate (with ID number)', 'Proof of income or affidavit'), 'Visit your nearest SASSA office or apply on services.sassa.gov.za at no cost.', 'Open year-round', 'National (South Africa)', 'Soweto, Khayelitsha & Umlazi SASSA Service Centres', 'https://services.sassa.gov.za', 1, CURDATE(), 1, 'active'),
(3, 'nsfas-bursary', 'NSFAS Public University & TVET College Bursary', 'National Student Financial Aid Scheme', 'education', 'Full tuition, accommodation, transport, and learning material funding for South African students from households earning under R350,000/year.', 'SA citizen admitted or applying to a public university or TVET college with combined household income <= R350,000/year.', 16, 35, 29166, 0, 0, 1, JSON_ARRAY('Student ID / birth certificate', 'Parent/guardian ID & proof of income (or SASSA grant proof)', 'Signed consent form'), 'Create a free myNSFAS account at nsfas.org.za and upload supporting documents.', 'Annual Cycle (Oct–Jan)', 'National (South Africa)', 'Closest TVET College Financial Aid Desk or NYDA Centre', 'https://www.nsfas.org.za', 1, CURDATE(), 1, 'active'),
(4, 'yes4youth', 'YES (Youth Employment Service) 12-Month Paid Work Placement', 'Youth Employment Service (YES)', 'work', '12-month paid workplace experience placing unemployed young South Africans aged 18–34 into corporate and NGO partner roles.', 'Unemployed South African youth aged 18–34; priority for first-time work seekers.', 18, 34, 3500, 1, 0, 0, JSON_ARRAY('Valid South African ID', '1-page CV & active email/phone', 'Highest school certificate (Matric preferred)'), 'Register free on sayouth.mobi and yes4youth.co.za.', 'Rolling monthly intakes', 'National (South Africa)', 'SA Youth Mobility Centres & Public Libraries', 'https://www.sayouth.mobi', 1, CURDATE(), 1, 'active'),
(5, 'nyda-enterprise-grant', 'NYDA Youth Enterprise Grant & Business Mentorship', 'National Youth Development Agency', 'business', 'Non-repayable micro-grants (R1,000–R100,000), equipment vouchers, and mentorship for youth-owned community enterprises.', 'South African youth aged 18–35 operating or starting a viable micro-business.', 18, 35, 10000, 0, 0, 0, JSON_ARRAY('Valid SA ID', 'Simple 1-page business concept or CIPC registration', '3-month bank statement or quote for equipment'), 'Apply free via erp.nyda.gov.za or visit a regional NYDA branch.', 'Quarterly intakes', 'National (South Africa)', 'Johannesburg, Cape Town, Durban & East London NYDA Branches', 'https://www.nyda.gov.za', 1, CURDATE(), 1, 'active'),
(6, 'municipal-indigent-support', 'Municipal Indigent Free Basic Water, Electricity & Refuse Relief', 'Local Municipalities (COGTA)', 'other', 'Monthly free basic electricity (50 kWh), water (6 kl), and rates rebates for low-income households.', 'Registered residential account holder or occupant with combined household income under the municipal indigent threshold.', 18, NULL, 4600, 0, 0, 0, JSON_ARRAY('SA ID of household head & occupants', 'Municipal rates/prepaid meter number', 'Affidavit or SASSA card if unemployed'), 'Submit free at your nearest Municipal Customer Care Centre.', 'Open year-round', 'National (South Africa)', 'City of Johannesburg, Cape Town & eThekwini Walk-In Centres', 'https://www.gov.za/services', 1, CURDATE(), 1, 'active')
ON DUPLICATE KEY UPDATE `last_verified_at` = CURDATE(), `status` = 'active';

INSERT INTO `saved_schemes` (`user_id`, `scheme_id`) VALUES
(2, 1), (2, 2), (2, 6), (3, 3), (3, 4), (4, 2)
ON DUPLICATE KEY UPDATE `scheme_id` = VALUES(`scheme_id`);

INSERT INTO `request_appeals` (`id`, `reference_number`, `request_reference`, `user_id`, `appeal_type`, `reason`, `status`, `admin_response`, `reviewed_by_user_id`) VALUES
(1, 'APL-2026-001', 'REQ-2026-1003', 2, 'priority_review', 'Winter temperatures dropped below 2°C this week in Alexandra Ward 75; requesting elevation to critical dispatch queue.', 'upheld', 'Elevated to critical tier and paired with Machete Relief & Ubuntu Care Foundation blankets.', 1)
ON DUPLICATE KEY UPDATE `status` = VALUES(`status`);

INSERT INTO `safety_reports` (`id`, `reference_number`, `reporter_user_id`, `is_anonymous`, `category`, `incident_datetime`, `general_location`, `description`, `is_ongoing`, `immediate_danger`, `status`, `assigned_admin_id`) VALUES
(1, 'SAF-2026-0901', 2, 0, 'fraudulent_fee_solicitation', DATE_FORMAT(NOW(), '%Y-%m-%d 10:30'), 'Soweto Orlando East Taxi Rank', 'Suspicious flyer asking job seekers for a R150 admin fee to access free SASSA/YES forms. Reported for community warning.', 0, 0, 'under_review', 1)
ON DUPLICATE KEY UPDATE `status` = VALUES(`status`);

INSERT INTO `security_alerts` (`id`, `alert_type`, `risk_level`, `risk_score`, `title`, `description`, `related_user_id`, `indicator_value`, `status`, `assigned_admin_id`) VALUES
(1, 'suspicious_fee_link', 'medium', 58, 'Flagged Third-Party Form Fee Flyer Reported', 'Community member reported an offline flyer claiming an upfront R150 fee for free public grant schemes.', 2, 'SAF-2026-0901', 'investigating', 1)
ON DUPLICATE KEY UPDATE `status` = VALUES(`status`);

INSERT INTO `notifications` (`id`, `user_id`, `title`, `message`, `type`, `is_read`) VALUES
(1, 2, 'Pledge Matched to Soweto Ward 33', 'Ubuntu Care Foundation pledged 75 family food parcels for REQ-2026-1001. 50 parcels already delivered!', 'success', 0),
(2, 5, 'Delivery Confirmed in Soweto Ward 33', 'Volunteer Kagiso Sithole confirmed delivery of 50 food parcels (DEL-2026-001). Turnaround: 14.5 hrs.', 'info', 0),
(3, 7, 'New Ward Assignment Ready', 'Batch 2 (25 food parcels) is ready at Soweto Meadowlands Distribution Centre for REQ-2026-1001.', 'info', 0),
(4, 1, 'Pending Stage 1 Verification', 'New school supplies request REQ-2026-1005 from Mdantsane Ward 14 is awaiting Admin Stage 1 verification.', 'warning', 0)
ON DUPLICATE KEY UPDATE `message` = VALUES(`message`);

INSERT INTO `audit_logs` (`id`, `actor_user_id`, `action`, `details`, `ip_address`) VALUES
(1, 1, 'SEED_INITIALIZED', 'Loaded InfinityFree-ready demo dataset for sisonke_community_network across all 4 roles.', '127.0.0.1'),
(2, 1, 'REQUEST_STAGE1_APPROVED', 'Approved REQ-2026-1001 (Soweto Ward 33) and REQ-2026-1002 (Khayelitsha Ward 94).', '127.0.0.1'),
(3, 7, 'DELIVERY_CONFIRMED', 'Confirmed DEL-2026-001 (50 parcels, 50 households reached, 14.5h turnaround).', '127.0.0.1')
ON DUPLICATE KEY UPDATE `details` = VALUES(`details`);

INSERT INTO `user_activity_logs` (`id`, `user_id`, `action`, `metadata_json`, `ip_address`) VALUES
(1, 1, 'admin_dashboard_boot', JSON_OBJECT('details', 'Demo seed data ready for Donation Distribution D3 dashboard'), '127.0.0.1'),
(2, 6, 'saved_donor_search', JSON_OBJECT('details', 'Saved search: boys age 13-20 clothing and study packs'), '127.0.0.1')
ON DUPLICATE KEY UPDATE `action` = VALUES(`action`);

SET FOREIGN_KEY_CHECKS = 1;
