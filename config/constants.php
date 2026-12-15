<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Domain Constants & Shared Vocabulary
 * Enforces unified category/group taxonomy across forms, matching, and analytics.
 */

const SISONKE_ROLES = [
    'community_member' => [
        'slug' => 'community_member',
        'label' => 'Community Member',
        'portal' => '/actors/members/pages/dashboard.php',
        'legacy_aliases' => ['member', 'user', 'beneficiary'],
    ],
    'donor' => [
        'slug' => 'donor',
        'label' => 'Donor / Supporter',
        'portal' => '/actors/donators/pages/dashboard.php',
        'legacy_aliases' => ['donator', 'sponsor', 'partner'],
    ],
    'volunteer' => [
        'slug' => 'volunteer',
        'label' => 'Volunteer',
        'portal' => '/actors/volunteers/pages/dashboard.php',
        'legacy_aliases' => ['driver', 'coordinator_volunteer'],
    ],
    'platform_admin' => [
        'slug' => 'platform_admin',
        'label' => 'Administrator & Oversight',
        'portal' => '/admin/pages/dashboard.php',
        'legacy_aliases' => ['admin', 'administrator', 'super_admin', 'oversight'],
    ],
];

const SISONKE_CATEGORIES = [
    'food' => ['slug' => 'food', 'name' => 'Food Parcels & Groceries', 'unit_label' => 'parcels'],
    'clothing' => ['slug' => 'clothing', 'name' => 'Clothes & Shoes', 'unit_label' => 'packs'],
    'school_supplies' => ['slug' => 'school_supplies', 'name' => 'School Uniforms & Stationery', 'unit_label' => 'kits'],
    'hygiene' => ['slug' => 'hygiene', 'name' => 'Hygiene Products', 'unit_label' => 'packs'],
    'household' => ['slug' => 'household', 'name' => 'Furniture & Household Essentials', 'unit_label' => 'items'],
    'water' => ['slug' => 'water', 'name' => 'Clean Water & Borehole Support', 'unit_label' => 'litres'],
];

const SISONKE_CATEGORY_ALIASES = [
    'food' => 'food', 'groceries' => 'food', 'food_parcels' => 'food', 'nutrition' => 'food', 'meals' => 'food', 'maize' => 'food',
    'clothing' => 'clothing', 'clothes' => 'clothing', 'shoes' => 'clothing', 'boots' => 'clothing', 'jackets' => 'clothing', 'blankets' => 'clothing',
    'uniform' => 'school_supplies', 'uniforms' => 'school_supplies', 'school_uniform' => 'school_supplies', 'school_uniforms' => 'school_supplies',
    'school uniform' => 'school_supplies', 'school uniforms' => 'school_supplies', 'school_supplies' => 'school_supplies', 'school supplies' => 'school_supplies',
    'stationery' => 'school_supplies', 'educational_materials' => 'school_supplies', 'books' => 'school_supplies', 'calculators' => 'school_supplies',
    'hygiene' => 'hygiene', 'sanitary' => 'hygiene', 'dignity' => 'hygiene', 'soap' => 'hygiene', 'toiletries' => 'hygiene',
    'household' => 'household', 'furniture' => 'household', 'solar' => 'household', 'lamps' => 'household', 'mattress' => 'household',
    'water' => 'water', 'clean_water' => 'water', 'clean water' => 'water', 'borehole' => 'water', 'jerrycans' => 'water', 'hydration' => 'water',
];

const SISONKE_WORKFLOW_STAGES = [
    'DRAFT', 'PENDING_ADMIN_REVIEW', 'APPROVED_OPEN_FOR_SUPPORT', 'PARTIALLY_PLEDGED',
    'FULLY_PLEDGED', 'VOLUNTEER_ASSIGNED', 'IN_TRANSIT', 'DELIVERED', 'FULFILLED',
    'CLOSED', 'REJECTED', 'WITHDRAWN',
];

const SISONKE_BENEFICIARY_GROUPS = [
    'boys' => ['label' => 'Boys (Aggregated)', 'age_band' => '13-20'],
    'girls' => ['label' => 'Girls (Aggregated)', 'age_band' => '13-20'],
    'children' => ['label' => 'Children (Aggregated)', 'age_band' => '6-12'],
    'youth' => ['label' => 'Youth & Young Adults', 'age_band' => '13-20'],
    'students' => ['label' => 'Students & Learners', 'age_band' => '13-20'],
    'schools' => ['label' => 'Schools & ECD Centres', 'age_band' => 'all_ages'],
    'families' => ['label' => 'Families / Households', 'age_band' => 'all_ages'],
    'elderly' => ['label' => 'Elderly / Seniors', 'age_band' => '60+'],
    'general_community' => ['label' => 'General Community', 'age_band' => 'all_ages'],
];

const SISONKE_INSTITUTION_TYPES = [
    ['slug' => 'primary_school', 'category' => 'primary', 'label' => 'Primary School'],
    ['slug' => 'public_secondary', 'category' => 'secondary', 'label' => 'Public Secondary School'],
    ['slug' => 'private_secondary', 'category' => 'secondary', 'label' => 'Private Secondary School'],
    ['slug' => 'other_secondary', 'category' => 'secondary', 'label' => 'Other Recognised Secondary Institution'],
    ['slug' => 'university', 'category' => 'tertiary', 'label' => 'University'],
    ['slug' => 'college', 'category' => 'tertiary', 'label' => 'College'],
    ['slug' => 'tvet', 'category' => 'tertiary', 'label' => 'TVET Institution'],
    ['slug' => 'technical_institution', 'category' => 'tertiary', 'label' => 'Technical Institution'],
    ['slug' => 'other_tertiary', 'category' => 'tertiary', 'label' => 'Other Recognised Tertiary Institution'],
];

const SISONKE_AFRICAN_COUNTRIES = [
    ['iso' => 'DZ', 'name' => 'Algeria', 'region' => 'North Africa', 'lat' => 36.7538, 'lng' => 3.0588, 'division_label' => 'Wilaya'],
    ['iso' => 'AO', 'name' => 'Angola', 'region' => 'Central Africa', 'lat' => -8.8390, 'lng' => 13.2894, 'division_label' => 'Province'],
    ['iso' => 'BJ', 'name' => 'Benin', 'region' => 'West Africa', 'lat' => 6.4969, 'lng' => 2.6289, 'division_label' => 'Department'],
    ['iso' => 'BW', 'name' => 'Botswana', 'region' => 'Southern Africa', 'lat' => -24.6282, 'lng' => 25.9231, 'division_label' => 'District'],
    ['iso' => 'BF', 'name' => 'Burkina Faso', 'region' => 'West Africa', 'lat' => 12.3714, 'lng' => -1.5197, 'division_label' => 'Region'],
    ['iso' => 'BI', 'name' => 'Burundi', 'region' => 'East Africa', 'lat' => -3.3614, 'lng' => 29.3599, 'division_label' => 'Province'],
    ['iso' => 'CV', 'name' => 'Cabo Verde', 'region' => 'West Africa', 'lat' => 14.9331, 'lng' => -23.5133, 'division_label' => 'Municipality'],
    ['iso' => 'CM', 'name' => 'Cameroon', 'region' => 'Central Africa', 'lat' => 3.8480, 'lng' => 11.5021, 'division_label' => 'Region'],
    ['iso' => 'CF', 'name' => 'Central African Republic', 'region' => 'Central Africa', 'lat' => 4.3947, 'lng' => 18.5582, 'division_label' => 'Prefecture'],
    ['iso' => 'TD', 'name' => 'Chad', 'region' => 'Central Africa', 'lat' => 12.1348, 'lng' => 15.0557, 'division_label' => 'Province'],
    ['iso' => 'KM', 'name' => 'Comoros', 'region' => 'East Africa', 'lat' => -11.7172, 'lng' => 43.2473, 'division_label' => 'Island'],
    ['iso' => 'CD', 'name' => 'Democratic Republic of the Congo', 'region' => 'Central Africa', 'lat' => -4.4419, 'lng' => 15.2663, 'division_label' => 'Province'],
    ['iso' => 'CG', 'name' => 'Republic of the Congo', 'region' => 'Central Africa', 'lat' => -4.2634, 'lng' => 15.2429, 'division_label' => 'Department'],
    ['iso' => 'CI', 'name' => "Côte d'Ivoire", 'region' => 'West Africa', 'lat' => 5.3600, 'lng' => -4.0083, 'division_label' => 'District'],
    ['iso' => 'DJ', 'name' => 'Djibouti', 'region' => 'East Africa', 'lat' => 11.5721, 'lng' => 43.1456, 'division_label' => 'Region'],
    ['iso' => 'EG', 'name' => 'Egypt', 'region' => 'North Africa', 'lat' => 30.0444, 'lng' => 31.2357, 'division_label' => 'Governorate'],
    ['iso' => 'GQ', 'name' => 'Equatorial Guinea', 'region' => 'Central Africa', 'lat' => 3.7504, 'lng' => 8.7371, 'division_label' => 'Province'],
    ['iso' => 'ER', 'name' => 'Eritrea', 'region' => 'East Africa', 'lat' => 15.3229, 'lng' => 38.9251, 'division_label' => 'Region'],
    ['iso' => 'SZ', 'name' => 'Eswatini', 'region' => 'Southern Africa', 'lat' => -26.3054, 'lng' => 31.1367, 'division_label' => 'Region'],
    ['iso' => 'ET', 'name' => 'Ethiopia', 'region' => 'East Africa', 'lat' => 9.0320, 'lng' => 38.7469, 'division_label' => 'Region'],
    ['iso' => 'GA', 'name' => 'Gabon', 'region' => 'Central Africa', 'lat' => 0.4162, 'lng' => 9.4673, 'division_label' => 'Province'],
    ['iso' => 'GM', 'name' => 'Gambia', 'region' => 'West Africa', 'lat' => 13.4549, 'lng' => -16.5790, 'division_label' => 'Region'],
    ['iso' => 'GH', 'name' => 'Ghana', 'region' => 'West Africa', 'lat' => 5.6037, 'lng' => -0.1870, 'division_label' => 'Region'],
    ['iso' => 'GN', 'name' => 'Guinea', 'region' => 'West Africa', 'lat' => 9.6412, 'lng' => -13.5784, 'division_label' => 'Region'],
    ['iso' => 'GW', 'name' => 'Guinea-Bissau', 'region' => 'West Africa', 'lat' => 11.8817, 'lng' => -15.6178, 'division_label' => 'Region'],
    ['iso' => 'KE', 'name' => 'Kenya', 'region' => 'East Africa', 'lat' => -1.2921, 'lng' => 36.8219, 'division_label' => 'County'],
    ['iso' => 'LS', 'name' => 'Lesotho', 'region' => 'Southern Africa', 'lat' => -29.3167, 'lng' => 27.4833, 'division_label' => 'District'],
    ['iso' => 'LR', 'name' => 'Liberia', 'region' => 'West Africa', 'lat' => 6.2907, 'lng' => -10.7605, 'division_label' => 'County'],
    ['iso' => 'LY', 'name' => 'Libya', 'region' => 'North Africa', 'lat' => 32.8872, 'lng' => 13.1913, 'division_label' => 'District'],
    ['iso' => 'MG', 'name' => 'Madagascar', 'region' => 'East Africa', 'lat' => -18.8792, 'lng' => 47.5079, 'division_label' => 'Region'],
    ['iso' => 'MW', 'name' => 'Malawi', 'region' => 'East Africa', 'lat' => -13.9626, 'lng' => 33.7741, 'division_label' => 'District'],
    ['iso' => 'ML', 'name' => 'Mali', 'region' => 'West Africa', 'lat' => 12.6392, 'lng' => -8.0029, 'division_label' => 'Region'],
    ['iso' => 'MR', 'name' => 'Mauritania', 'region' => 'West Africa', 'lat' => 18.0735, 'lng' => -15.9582, 'division_label' => 'Wilaya'],
    ['iso' => 'MU', 'name' => 'Mauritius', 'region' => 'East Africa', 'lat' => -20.1609, 'lng' => 57.5012, 'division_label' => 'District'],
    ['iso' => 'MA', 'name' => 'Morocco', 'region' => 'North Africa', 'lat' => 33.9716, 'lng' => -6.8498, 'division_label' => 'Region'],
    ['iso' => 'MZ', 'name' => 'Mozambique', 'region' => 'Southern Africa', 'lat' => -25.9692, 'lng' => 32.5732, 'division_label' => 'Province'],
    ['iso' => 'NA', 'name' => 'Namibia', 'region' => 'Southern Africa', 'lat' => -22.5609, 'lng' => 17.0658, 'division_label' => 'Region'],
    ['iso' => 'NE', 'name' => 'Niger', 'region' => 'West Africa', 'lat' => 13.5116, 'lng' => 2.1254, 'division_label' => 'Region'],
    ['iso' => 'NG', 'name' => 'Nigeria', 'region' => 'West Africa', 'lat' => 6.5244, 'lng' => 3.3792, 'division_label' => 'State'],
    ['iso' => 'RW', 'name' => 'Rwanda', 'region' => 'East Africa', 'lat' => -1.9403, 'lng' => 29.8739, 'division_label' => 'Province'],
    ['iso' => 'ST', 'name' => 'São Tomé and Príncipe', 'region' => 'Central Africa', 'lat' => 0.3365, 'lng' => 6.7273, 'division_label' => 'District'],
    ['iso' => 'SN', 'name' => 'Senegal', 'region' => 'West Africa', 'lat' => 14.7167, 'lng' => -17.4677, 'division_label' => 'Region'],
    ['iso' => 'SC', 'name' => 'Seychelles', 'region' => 'East Africa', 'lat' => -4.6191, 'lng' => 55.4513, 'division_label' => 'District'],
    ['iso' => 'SL', 'name' => 'Sierra Leone', 'region' => 'West Africa', 'lat' => 8.4657, 'lng' => -13.2317, 'division_label' => 'Province'],
    ['iso' => 'SO', 'name' => 'Somalia', 'region' => 'East Africa', 'lat' => 2.0469, 'lng' => 45.3182, 'division_label' => 'Region'],
    ['iso' => 'ZA', 'name' => 'South Africa', 'region' => 'Southern Africa', 'lat' => -26.2041, 'lng' => 28.0473, 'division_label' => 'Province'],
    ['iso' => 'SS', 'name' => 'South Sudan', 'region' => 'East Africa', 'lat' => 4.8594, 'lng' => 31.5713, 'division_label' => 'State'],
    ['iso' => 'SD', 'name' => 'Sudan', 'region' => 'North Africa', 'lat' => 15.5007, 'lng' => 32.5599, 'division_label' => 'State'],
    ['iso' => 'TZ', 'name' => 'Tanzania', 'region' => 'East Africa', 'lat' => -6.7924, 'lng' => 39.2083, 'division_label' => 'Region'],
    ['iso' => 'TG', 'name' => 'Togo', 'region' => 'West Africa', 'lat' => 6.1319, 'lng' => 1.2228, 'division_label' => 'Region'],
    ['iso' => 'TN', 'name' => 'Tunisia', 'region' => 'North Africa', 'lat' => 36.8065, 'lng' => 10.1815, 'division_label' => 'Governorate'],
    ['iso' => 'UG', 'name' => 'Uganda', 'region' => 'East Africa', 'lat' => 0.3476, 'lng' => 32.5825, 'division_label' => 'District'],
    ['iso' => 'ZM', 'name' => 'Zambia', 'region' => 'Southern Africa', 'lat' => -15.3875, 'lng' => 28.3228, 'division_label' => 'Province'],
    ['iso' => 'ZW', 'name' => 'Zimbabwe', 'region' => 'Southern Africa', 'lat' => -17.8252, 'lng' => 31.0335, 'division_label' => 'Province'],
];

const SISONKE_REGIONAL_OFFICES = [
    ['name' => 'Soweto SASSA & Community Hub', 'province' => 'Gauteng', 'address' => 'Klipspruit Valley Rd, Orlando East, Soweto', 'hours' => 'Mon–Fri 07:30–16:00', 'lat' => -26.2356, 'lng' => 27.9175],
    ['name' => 'Johannesburg Central Municipal Service Centre', 'province' => 'Gauteng', 'address' => '158 Civic Blvd, Braamfontein, Johannesburg', 'hours' => 'Mon–Fri 08:00–15:30', 'lat' => -26.1929, 'lng' => 28.0341],
    ['name' => 'Khayelitsha Thusong Service Centre', 'province' => 'Western Cape', 'address' => 'Walter Sisulu Rd, Site C, Khayelitsha', 'hours' => 'Mon–Fri 08:00–16:00', 'lat' => -34.0342, 'lng' => 18.6548],
    ['name' => 'Umlazi Mega City Support & SASSA Desk', 'province' => 'KwaZulu-Natal', 'address' => '50 Griffiths Mxenge Hwy, Umlazi V-Section', 'hours' => 'Mon–Fri 08:00–15:30', 'lat' => -29.9675, 'lng' => 30.8921],
    ['name' => 'Mbombela Community Coordination Hub', 'province' => 'Mpumalanga', 'address' => 'Samora Machel Dr, Mbombela', 'hours' => 'Mon–Fri 08:00–16:00', 'lat' => -25.4753, 'lng' => 30.9694],
    ['name' => 'Mdantsane NU6 Community Service Centre', 'province' => 'Eastern Cape', 'address' => 'Billie Rd, Mdantsane NU6, Buffalo City', 'hours' => 'Mon–Fri 08:30–15:30', 'lat' => -32.9482, 'lng' => 27.7689],
];
