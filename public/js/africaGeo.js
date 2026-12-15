/* ============================================================================
   Sisonke Community Network — Pan-African Countries, Languages & Geo Catalog
   All 54 African countries across 5 regions + UI language mapping + placement
   ============================================================================ */
(function () {
  'use strict';

  const COUNTRIES = [
    // North Africa
    { name: 'Algeria', iso: 'DZ', region: 'North Africa', official: ['Arabic', 'Tamazight (Berber)'], widely: ['Algerian Arabic', 'Kabyle', 'Chaoui', 'French'], uiLang: 'ar', lat: 36.7538, lng: 3.0588, provinces: ['Algiers', 'Oran', 'Constantine', 'Tizi Ouzou', 'Setif', 'Tamanrasset'] },
    { name: 'Egypt', iso: 'EG', region: 'North Africa', official: ['Arabic'], widely: ['Egyptian Arabic'], uiLang: 'ar', lat: 30.0444, lng: 31.2357, provinces: ['Cairo', 'Giza', 'Alexandria', 'Aswan', 'Luxor', 'Delta'] },
    { name: 'Libya', iso: 'LY', region: 'North Africa', official: ['Arabic'], widely: ['Libyan Arabic', 'Tamazight', 'Tuareg'], uiLang: 'ar', lat: 32.8872, lng: 13.1913, provinces: ['Tripoli', 'Benghazi', 'Misrata', 'Sebha'] },
    { name: 'Morocco', iso: 'MA', region: 'North Africa', official: ['Arabic', 'Tamazight'], widely: ['Darija', 'Tashelhit', 'Tarifit', 'French'], uiLang: 'ar', lat: 33.9716, lng: -6.8498, provinces: ['Casablanca-Settat', 'Rabat-Salé-Kénitra', 'Marrakesh-Safi', 'Fès-Meknès', 'Souss-Massa'] },
    { name: 'Sudan', iso: 'SD', region: 'North Africa', official: ['Arabic', 'English'], widely: ['Sudanese Arabic', 'Beja', 'Fur', 'Nubian'], uiLang: 'ar', lat: 15.5007, lng: 32.5599, provinces: ['Khartoum', 'Gezira', 'Darfur', 'Red Sea', 'Kordofan'] },
    { name: 'Tunisia', iso: 'TN', region: 'North Africa', official: ['Arabic'], widely: ['Tunisian Arabic', 'French'], uiLang: 'ar', lat: 36.8065, lng: 10.1815, provinces: ['Tunis', 'Sfax', 'Sousse', 'Kairouan', 'Gabès'] },

    // West Africa
    { name: 'Benin', iso: 'BJ', region: 'West Africa', official: ['French'], widely: ['Fon', 'Yoruba', 'Bariba'], uiLang: 'fr', lat: 6.4969, lng: 2.6289, provinces: ['Littoral', 'Atlantique', 'Ouémé', 'Borgou', 'Zou'] },
    { name: 'Burkina Faso', iso: 'BF', region: 'West Africa', official: ['Mooré', 'Dioula', 'Fulfulde', 'French (working)'], widely: ['Gourmanché'], uiLang: 'fr', lat: 12.3714, lng: -1.5197, provinces: ['Centre', 'Hauts-Bassins', 'Nord', 'Est', 'Sahel'] },
    { name: 'Cabo Verde', iso: 'CV', region: 'West Africa', official: ['Portuguese'], widely: ['Kriolu'], uiLang: 'pt', lat: 14.933, lng: -23.5133, provinces: ['Santiago', 'São Vicente', 'Santo Antão', 'Fogo'] },
    { name: "Côte d'Ivoire", iso: 'CI', region: 'West Africa', official: ['French'], widely: ['Dioula', 'Baoulé', 'Bété', 'Senufo'], uiLang: 'fr', lat: 5.36, lng: -4.0083, provinces: ['Abidjan', 'Yamoussoukro', 'Bouaké', 'Korhogo', 'San-Pédro'] },
    { name: 'Gambia', iso: 'GM', region: 'West Africa', official: ['English'], widely: ['Mandinka', 'Wolof', 'Fula', 'Jola'], uiLang: 'wo', lat: 13.4549, lng: -16.579, provinces: ['Banjul', 'Kanifing', 'West Coast', 'North Bank', 'Upper River'] },
    { name: 'Ghana', iso: 'GH', region: 'West Africa', official: ['English'], widely: ['Akan (Twi, Fante)', 'Ewe', 'Ga', 'Dagbani'], uiLang: 'ak', lat: 5.6037, lng: -0.187, provinces: ['Greater Accra', 'Ashanti', 'Northern', 'Volta', 'Western', 'Eastern'] },
    { name: 'Guinea', iso: 'GN', region: 'West Africa', official: ['French'], widely: ['Pular', 'Maninka', 'Susu'], uiLang: 'fr', lat: 9.6412, lng: -13.5784, provinces: ['Conakry', 'Kindia', 'Kankan', 'Labé', 'Nzérékoré'] },
    { name: 'Guinea-Bissau', iso: 'GW', region: 'West Africa', official: ['Portuguese'], widely: ['Kriol', 'Balanta', 'Fula', 'Mandinka'], uiLang: 'pt', lat: 11.8817, lng: -15.6178, provinces: ['Bissau', 'Bafatá', 'Gabú', 'Cacheu', 'Oio'] },
    { name: 'Liberia', iso: 'LR', region: 'West Africa', official: ['English'], widely: ['Kpelle', 'Bassa', 'Kru'], uiLang: 'en', lat: 6.3156, lng: -10.8074, provinces: ['Montserrado', 'Nimba', 'Bong', 'Lofa', 'Grand Bassa'] },
    { name: 'Mali', iso: 'ML', region: 'West Africa', official: ['13 national languages including Bambara', 'French (working)'], widely: ['Fula', 'Soninke', 'Songhai', 'Tamasheq'], uiLang: 'fr', lat: 12.6392, lng: -8.0029, provinces: ['Bamako', 'Sikasso', 'Mopti', 'Ségou', 'Kayes', 'Gao'] },
    { name: 'Mauritania', iso: 'MR', region: 'West Africa', official: ['Arabic'], widely: ['Hassaniya', 'Pulaar', 'Soninke', 'Wolof'], uiLang: 'ar', lat: 18.0735, lng: -15.9582, provinces: ['Nouakchott', 'Nouadhibou', 'Trarza', 'Brakna', 'Assaba'] },
    { name: 'Niger', iso: 'NE', region: 'West Africa', official: ['Hausa (national)', 'French & English (working)'], widely: ['Zarma-Songhai', 'Tamasheq', 'Fula', 'Kanuri'], uiLang: 'ha', lat: 13.5116, lng: 2.1254, provinces: ['Niamey', 'Zinder', 'Maradi', 'Tahoua', 'Agadez'] },
    { name: 'Nigeria', iso: 'NG', region: 'West Africa', official: ['English'], widely: ['Hausa', 'Yoruba', 'Igbo', 'Fulfulde', 'Kanuri', 'Nigerian Pidgin'], uiLang: 'yo', lat: 9.0765, lng: 7.3986, provinces: ['Lagos', 'Abuja (FCT)', 'Kano', 'Rivers', 'Oyo', 'Enugu', 'Kaduna'] },
    { name: 'Senegal', iso: 'SN', region: 'West Africa', official: ['French'], widely: ['Wolof', 'Pulaar', 'Serer', 'Jola'], uiLang: 'wo', lat: 14.7167, lng: -17.4677, provinces: ['Dakar', 'Thiès', 'Saint-Louis', 'Ziguinchor', 'Kaolack'] },
    { name: 'Sierra Leone', iso: 'SL', region: 'West Africa', official: ['English'], widely: ['Krio', 'Mende', 'Temne'], uiLang: 'en', lat: 8.4657, lng: -13.2317, provinces: ['Western Area', 'Northern', 'Southern', 'Eastern'] },
    { name: 'Togo', iso: 'TG', region: 'West Africa', official: ['French'], widely: ['Ewe', 'Kabiyè', 'Mina'], uiLang: 'fr', lat: 6.1725, lng: 1.2314, provinces: ['Maritime', 'Plateaux', 'Centrale', 'Kara', 'Savanes'] },

    // East Africa (15)
    { name: 'Burundi', iso: 'BI', region: 'East Africa', adminTerm: 'Province', subAdminTerm: 'Commune', official: ['Kirundi', 'French', 'English'], widely: ['Swahili'], uiLang: 'fr', lat: -3.3731, lng: 29.9189, provinces: ['Bujumbura', 'Gitega', 'Ngozi', 'Muyinga'] },
    { name: 'Comoros', iso: 'KM', region: 'East Africa', adminTerm: 'Autonomous Island', subAdminTerm: 'Prefecture', official: ['Comorian', 'Arabic', 'French'], widely: ['Comorian dialects'], uiLang: 'fr', lat: -11.7172, lng: 43.2473, provinces: ['Grande Comore', 'Anjouan', 'Mohéli'] },
    { name: 'Djibouti', iso: 'DJ', region: 'East Africa', adminTerm: 'Region', subAdminTerm: 'District', official: ['French', 'Arabic'], widely: ['Somali', 'Afar'], uiLang: 'fr', lat: 11.8251, lng: 42.5903, provinces: ['Djibouti City', 'Ali Sabieh', 'Tadjourah', 'Obock'] },
    { name: 'Eritrea', iso: 'ER', region: 'East Africa', adminTerm: 'Region (Zoba)', subAdminTerm: 'Sub-region', official: ['Tigrinya, Arabic & English (working)'], widely: ['Tigre', 'Saho', 'Afar'], uiLang: 'ti', lat: 15.3229, lng: 38.9251, provinces: ['Maekel', 'Anseba', 'Debub', 'Gash-Barka'] },
    { name: 'Ethiopia', iso: 'ET', region: 'East Africa', adminTerm: 'Region / Chartered City', subAdminTerm: 'Zone / Woreda', official: ['Amharic', 'Oromo', 'Somali', 'Tigrinya', 'Afar'], widely: ['Sidamo'], uiLang: 'am', lat: 9.032, lng: 38.7469, provinces: ['Addis Ababa', 'Oromia', 'Amhara', 'Tigray', 'Sidama', 'Somali'] },
    { name: 'Kenya', iso: 'KE', region: 'East Africa', adminTerm: 'County', subAdminTerm: 'Sub-County / Ward', official: ['English', 'Swahili'], widely: ['Kikuyu', 'Luhya', 'Luo', 'Kalenjin', 'Kamba'], uiLang: 'sw', lat: -1.2921, lng: 36.8219, provinces: ['Nairobi', 'Turkana', 'Mombasa', 'Kisumu', 'Nakuru', 'Kiambu'] },
    { name: 'Madagascar', iso: 'MG', region: 'East Africa', adminTerm: 'Region', subAdminTerm: 'District', official: ['Malagasy', 'French'], widely: ['Malagasy dialects'], uiLang: 'mg', lat: -18.8792, lng: 47.5079, provinces: ['Analamanga', 'Atsinanana', 'Vakinankaratra', 'Boeny'] },
    { name: 'Malawi', iso: 'MW', region: 'East Africa', adminTerm: 'Region', subAdminTerm: 'District', official: ['English', 'Chichewa (national)'], widely: ['Yao', 'Tumbuka', 'Lomwe'], uiLang: 'ny', lat: -13.9626, lng: 33.7741, provinces: ['Central (Lilongwe)', 'Southern (Blantyre)', 'Northern (Mzuzu)'] },
    { name: 'Mauritius', iso: 'MU', region: 'East Africa', adminTerm: 'District', subAdminTerm: 'Municipality', official: ['English & French (government)'], widely: ['Mauritian Creole', 'Bhojpuri'], uiLang: 'fr', lat: -20.1609, lng: 57.5012, provinces: ['Port Louis', 'Plaines Wilhems', 'Pamplemousses', 'Flacq'] },
    { name: 'Rwanda', iso: 'RW', region: 'East Africa', adminTerm: 'Province', subAdminTerm: 'District / Sector', official: ['Kinyarwanda', 'English', 'French', 'Swahili'], widely: [], uiLang: 'rw', lat: -1.9441, lng: 30.0619, provinces: ['Kigali', 'Northern', 'Southern', 'Eastern', 'Western'] },
    { name: 'Seychelles', iso: 'SC', region: 'East Africa', adminTerm: 'District', subAdminTerm: 'Sub-District', official: ['Seychellois Creole', 'English', 'French'], widely: [], uiLang: 'fr', lat: -4.6191, lng: 55.4513, provinces: ['Mahé', 'Praslin', 'La Digue'] },
    { name: 'Somalia', iso: 'SO', region: 'East Africa', adminTerm: 'Federal Member State', subAdminTerm: 'Region / District', official: ['Somali', 'Arabic'], widely: ['Maay', 'English', 'Italian'], uiLang: 'so', lat: 2.0469, lng: 45.3182, provinces: ['Banaadir', 'Woqooyi Galbeed', 'Bari', 'Bay', 'Lower Shabelle'] },
    { name: 'South Sudan', iso: 'SS', region: 'East Africa', adminTerm: 'State', subAdminTerm: 'County / Payam', official: ['English'], widely: ['Dinka', 'Nuer', 'Bari', 'Zande', 'Juba Arabic'], uiLang: 'en', lat: 4.8594, lng: 31.5713, provinces: ['Central Equatoria', 'Jonglei', 'Upper Nile', 'Unity', 'Warrap'] },
    { name: 'Tanzania', iso: 'TZ', region: 'East Africa', adminTerm: 'Region', subAdminTerm: 'District / Ward', official: ['Swahili', 'English'], widely: ['Sukuma', 'Chaga', 'Nyamwezi', 'Haya'], uiLang: 'sw', lat: -6.7924, lng: 39.2083, provinces: ['Dar es Salaam', 'Dodoma', 'Arusha', 'Mwanza', 'Zanzibar'] },
    { name: 'Uganda', iso: 'UG', region: 'East Africa', adminTerm: 'Region', subAdminTerm: 'District / Sub-County', official: ['English', 'Swahili'], widely: ['Luganda', 'Runyankole', 'Lusoga', 'Acholi'], uiLang: 'sw', lat: 0.3476, lng: 32.5825, provinces: ['Central (Kampala)', 'Western', 'Eastern', 'Northern'] },

    // Central Africa (9)
    { name: 'Angola', iso: 'AO', region: 'Central Africa', adminTerm: 'Province', subAdminTerm: 'Municipality', official: ['Portuguese'], widely: ['Umbundu', 'Kimbundu', 'Kikongo', 'Chokwe'], uiLang: 'pt', lat: -8.839, lng: 13.2894, provinces: ['Luanda', 'Huambo', 'Benguela', 'Huíla', 'Cabinda'] },
    { name: 'Cameroon', iso: 'CM', region: 'Central Africa', adminTerm: 'Region', subAdminTerm: 'Division / Subdivision', official: ['French', 'English'], widely: ['Cameroonian Pidgin', 'Fula', 'Ewondo'], uiLang: 'fr', lat: 3.848, lng: 11.5021, provinces: ['Centre', 'Littoral', 'West', 'North-West', 'Far North'] },
    { name: 'Central African Republic', iso: 'CF', region: 'Central Africa', adminTerm: 'Prefecture', subAdminTerm: 'Sub-Prefecture', official: ['French', 'Sango'], widely: ['Banda', 'Gbaya'], uiLang: 'fr', lat: 4.3947, lng: 18.5582, provinces: ['Bangui', 'Ombella-M’Poko', 'Ouaka', 'Ouham'] },
    { name: 'Chad', iso: 'TD', region: 'Central Africa', adminTerm: 'Province', subAdminTerm: 'Department', official: ['French', 'Arabic'], widely: ['Chadian Arabic', 'Sara', 'Kanembu'], uiLang: 'fr', lat: 12.1348, lng: 15.0557, provinces: ["N'Djamena", 'Logone Occidental', 'Moyen-Chari', 'Ouaddaï'] },
    { name: 'Democratic Republic of the Congo', iso: 'CD', region: 'Central Africa', adminTerm: 'Province', subAdminTerm: 'Territory / Commune', official: ['French', 'Lingala', 'Kikongo', 'Swahili', 'Tshiluba'], widely: [], uiLang: 'ln', lat: -4.4419, lng: 15.2663, provinces: ['Kinshasa', 'North Kivu', 'South Kivu', 'Haut-Katanga', 'Kasaï'] },
    { name: 'Equatorial Guinea', iso: 'GQ', region: 'Central Africa', adminTerm: 'Province', subAdminTerm: 'District', official: ['Spanish', 'French', 'Portuguese'], widely: ['Fang', 'Bubi'], uiLang: 'es', lat: 3.7504, lng: 8.7371, provinces: ['Bioko Norte', 'Litoral', 'Kié-Ntem', 'Wele-Nzas'] },
    { name: 'Gabon', iso: 'GA', region: 'Central Africa', adminTerm: 'Province', subAdminTerm: 'Department', official: ['French'], widely: ['Fang', 'Myene', 'Punu'], uiLang: 'fr', lat: 0.4162, lng: 9.4673, provinces: ['Estuaire', 'Haut-Ogooué', 'Ogooué-Maritime', 'Woleu-Ntem'] },
    { name: 'Republic of the Congo', iso: 'CG', region: 'Central Africa', adminTerm: 'Department', subAdminTerm: 'District', official: ['French'], widely: ['Lingala', 'Kituba', 'Teke'], uiLang: 'fr', lat: -4.2634, lng: 15.2429, provinces: ['Brazzaville', 'Pointe-Noire', 'Pool', 'Niari', 'Cuvette'] },
    { name: 'São Tomé and Príncipe', iso: 'ST', region: 'Central Africa', adminTerm: 'District / Autonomous Region', subAdminTerm: 'Locality', official: ['Portuguese'], widely: ['Forro', 'Angolar'], uiLang: 'pt', lat: 0.3365, lng: 6.7273, provinces: ['Água Grande', 'Mé-Zóchi', 'Cantagalo', 'Príncipe'] },

    // Southern Africa (8)
    { name: 'Botswana', iso: 'BW', region: 'Southern Africa', adminTerm: 'District', subAdminTerm: 'Sub-District / Ward', official: ['English', 'Setswana (national)'], widely: ['Kalanga'], uiLang: 'tn', lat: -24.6282, lng: 25.9231, provinces: ['South-East (Gaborone)', 'Central', 'North-West', 'Kweneng', 'Southern'] },
    { name: 'Eswatini', iso: 'SZ', region: 'Southern Africa', adminTerm: 'Region', subAdminTerm: 'Inkhundla', official: ['siSwati', 'English'], widely: ['Zulu'], uiLang: 'ss', lat: -26.3054, lng: 31.1367, provinces: ['Hhohho', 'Manzini', 'Lubombo', 'Shiselweni'] },
    { name: 'Lesotho', iso: 'LS', region: 'Southern Africa', adminTerm: 'District', subAdminTerm: 'Council / Ward', official: ['Sesotho', 'English'], widely: ['Zulu', 'Xhosa'], uiLang: 'st', lat: -29.3167, lng: 27.4833, provinces: ['Maseru', 'Leribe', 'Berea', 'Mafeteng', 'Mohale’s Hoek'] },
    { name: 'Mozambique', iso: 'MZ', region: 'Southern Africa', adminTerm: 'Province', subAdminTerm: 'District', official: ['Portuguese'], widely: ['Emakhuwa', 'Xichangana', 'Cisena'], uiLang: 'pt', lat: -25.9692, lng: 32.5732, provinces: ['Maputo', 'Gaza', 'Sofala', 'Nampula', 'Zambézia'] },
    { name: 'Namibia', iso: 'NA', region: 'Southern Africa', adminTerm: 'Region', subAdminTerm: 'Constituency', official: ['English'], widely: ['Oshiwambo', 'Nama/Damara', 'Afrikaans', 'German'], uiLang: 'af', lat: -22.5609, lng: 17.0658, provinces: ['Khomas', 'Erongo', 'Oshana', 'Ohangwena', 'Kavango East'] },
    { name: 'South Africa', iso: 'ZA', region: 'Southern Africa', adminTerm: 'Province', subAdminTerm: 'District / Municipality', official: ['English', 'Afrikaans', 'isiZulu', 'isiXhosa', 'Sepedi', 'Sesotho', 'Setswana', 'Xitsonga', 'siSwati', 'Tshivenḓa', 'isiNdebele', 'South African Sign Language'], widely: [], uiLang: 'en', lat: -25.7479, lng: 28.2293, provinces: ['Mpumalanga', 'Gauteng', 'Limpopo', 'KwaZulu-Natal', 'Eastern Cape', 'Western Cape', 'Free State', 'North West', 'Northern Cape'] },
    { name: 'Zambia', iso: 'ZM', region: 'Southern Africa', adminTerm: 'Province', subAdminTerm: 'District', official: ['English'], widely: ['Bemba', 'Nyanja', 'Tonga', 'Lozi'], uiLang: 'ny', lat: -15.3875, lng: 28.3228, provinces: ['Lusaka', 'Copperbelt', 'Southern', 'Eastern', 'Northern'] },
    { name: 'Zimbabwe', iso: 'ZW', region: 'Southern Africa', adminTerm: 'Province', subAdminTerm: 'District / Ward', official: ['16 official languages including English, Shona and Ndebele'], widely: ['Tonga', 'Kalanga'], uiLang: 'sn', lat: -17.8292, lng: 31.0522, provinces: ['Harare', 'Bulawayo', 'Manicaland', 'Mashonaland East', 'Matabeleland South'] },
  ];

  const REGIONS_ORDER = [
    'Southern Africa',
    'East Africa',
    'West Africa',
    'North Africa',
    'Central Africa',
  ];

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const ALIASES = {
    'dr congo': 'Democratic Republic of the Congo',
    drc: 'Democratic Republic of the Congo',
    'ivory coast': "Côte d'Ivoire",
    'cote d\'ivoire': "Côte d'Ivoire",
    'cote divoire': "Côte d'Ivoire",
    'cape verde': 'Cabo Verde',
    swaziland: 'Eswatini',
    za: 'South Africa',
    rsa: 'South Africa',
    ke: 'Kenya',
    ng: 'Nigeria',
    gh: 'Ghana',
    zw: 'Zimbabwe',
  };

  function getCountry(name) {
    const raw = String(name || '').trim();
    if (!raw) return COUNTRIES.find((c) => c.name === 'South Africa');
    const k = raw.toLowerCase();
    const aliasTarget = ALIASES[k];
    if (aliasTarget) {
      return COUNTRIES.find((c) => c.name === aliasTarget) || COUNTRIES.find((c) => c.name === 'South Africa');
    }
    const found = COUNTRIES.find((c) => c.name.toLowerCase() === k);
    if (found) return found;
    return {
      name: raw,
      iso: raw.slice(0, 2).toUpperCase() || 'AF',
      region: 'Custom / Other Country',
      adminTerm: 'Province / State / Region',
      subAdminTerm: 'District / Municipality',
      official: ['English'],
      widely: [],
      uiLang: 'en',
      lat: -1.2921,
      lng: 24.5,
      provinces: [],
    };
  }

  function getLocationSchema(name) {
    const c = getCountry(name);
    const idMap = {
      'South Africa': [
        { value: 'sa_id', label: 'South African ID / Smart ID' },
        { value: 'birth_certificate', label: 'Birth Certificate' },
        { value: 'passport', label: 'Passport Number' },
        { value: 'community_voucher', label: 'Ward / Community Voucher' },
      ],
      Nigeria: [
        { value: 'national_id', label: 'National Identification Number (NIN)' },
        { value: 'birth_certificate', label: 'NPC Birth Certificate' },
        { value: 'passport', label: 'Passport Number' },
        { value: 'community_voucher', label: 'Community / Ward Attestation' },
      ],
      Kenya: [
        { value: 'national_id', label: 'Kenya National ID / Maisha Namba' },
        { value: 'birth_certificate', label: 'Birth Certificate' },
        { value: 'passport', label: 'Passport Number' },
        { value: 'community_voucher', label: 'Chief / Ward Letter' },
      ],
      Ghana: [
        { value: 'national_id', label: 'Ghana Card (NIA)' },
        { value: 'birth_certificate', label: 'Birth Certificate' },
        { value: 'passport', label: 'Passport Number' },
        { value: 'community_voucher', label: 'Assembly / Community Voucher' },
      ],
    };
    const districtsMap = {
      'South Africa': {
        Mpumalanga: ['Ehlanzeni', 'Gert Sibande', 'Nkangala'],
        Gauteng: ['City of Johannesburg', 'City of Tshwane', 'Ekurhuleni', 'Sedibeng', 'West Rand'],
        Limpopo: ['Capricorn', 'Mopani', 'Sekhukhune', 'Vhembe', 'Waterberg'],
        'KwaZulu-Natal': ['eThekwini', 'uMgungundlovu', 'King Cetshwayo', 'Zululand', 'iLembe'],
      },
      Nigeria: { Lagos: ['Ikeja', 'Surulere', 'Eti-Osa', 'Alimosho'], 'Abuja (FCT)': ['AMAC', 'Bwari', 'Gwagwalada'] },
      Kenya: { Nairobi: ['Westlands', 'Kibra', 'Embakasi', 'Kasarani'], Mombasa: ['Mvita', 'Nyali', 'Kisauni'] },
      Ghana: { 'Greater Accra': ['Accra Metro', 'Tema Metro', 'Ga East'], Ashanti: ['Kumasi Metro', 'Adansi North'] },
    };
    return {
      country: c.name,
      region: c.region,
      adminTerm: c.adminTerm || 'Province / State / Region',
      subAdminTerm: c.subAdminTerm || 'District / Municipality',
      provinces: c.provinces || [],
      districts: districtsMap[c.name] || {},
      idTypes: idMap[c.name] || [
        { value: 'national_id', label: `${c.name} National ID` },
        { value: 'birth_certificate', label: 'Birth Certificate' },
        { value: 'passport', label: 'Passport Number' },
        { value: 'community_voucher', label: 'Community / Ward Attestation' },
      ],
    };
  }

  function buildCountryOptionsHtml(selected = 'South Africa', includeAllOption = false, includeManualOption = false) {
    const parts = [];
    const selLower = String(selected || '').trim().toLowerCase();
    if (includeAllOption) {
      parts.push(`<option value=""${!selLower ? ' selected' : ''}>All Countries</option>`);
    }
    let matchedKnown = false;
    for (const region of REGIONS_ORDER) {
      const list = COUNTRIES.filter((c) => c.region === region);
      if (!list.length) continue;
      parts.push(
        `<optgroup label="${esc(region)}">${list
          .map((c) => {
            const isSel = selLower && c.name.toLowerCase() === selLower;
            if (isSel) matchedKnown = true;
            return `<option value="${esc(c.name)}"${isSel ? ' selected' : ''}>${esc(c.name)}</option>`;
          })
          .join('')}</optgroup>`
      );
    }
    if (selLower && selLower !== '__other__' && !matchedKnown) {
      parts.push(`<optgroup label="Custom Country"><option value="${esc(String(selected).trim())}" selected>${esc(String(selected).trim())}</option></optgroup>`);
    }
    if (includeManualOption) {
      parts.push(`<option value="__other__"${selLower === '__other__' ? ' selected' : ''}>Other / Type Country Manually...</option>`);
    }
    return parts.join('');
  }

  function openAfricaExplorerModal(onPickCountry) {
    const core = window.SisonkeCore;
    if (!core?.openModal) return;

    const regionTabs = ['All Regions', ...REGIONS_ORDER]
      .map((r, i) => `<button type="button" class="scheme-tab${i === 0 ? ' is-active' : ''}" data-af-region="${esc(r)}">${esc(r)}</button>`)
      .join('');

    const html = `
      <div class="stack-sm">
        <p style="margin:0;font-size:0.84rem;color:var(--ink-muted)">
          Africa has ~2,000 living languages across 54 countries. Explore official &amp; widely spoken languages by country, or click to select a country and preview its interface language.
        </p>
        <div class="schemes-filter-bar" style="margin:4px 0">
          <input id="af-explorer-search" class="input" type="search" placeholder="Search country, language, or region..." style="flex:1;min-width:180px">
        </div>
        <div class="schemes-tabs" id="af-region-tabs">${regionTabs}</div>
        <div id="af-country-grid" class="af-country-grid" style="max-height:54vh;overflow:auto;display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:10px;padding-right:4px"></div>
      </div>
    `;
    core.openModal('African Countries & Languages Directory (54 Countries)', html);

    let activeRegion = 'All Regions';
    const searchEl = document.getElementById('af-explorer-search');
    const gridEl = document.getElementById('af-country-grid');

    function renderGrid() {
      const q = (searchEl?.value || '').trim().toLowerCase();
      const filtered = COUNTRIES.filter((c) => {
        if (activeRegion !== 'All Regions' && c.region !== activeRegion) return false;
        if (!q) return true;
        return `${c.name} ${c.region} ${c.official.join(' ')} ${c.widely.join(' ')}`.toLowerCase().includes(q);
      });

      gridEl.innerHTML = filtered
        .map(
          (c) => `
          <div class="af-country-card" style="padding:11px 12px;border-radius:12px;border:1px solid var(--border);background:var(--bg-canvas);display:grid;gap:5px">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
              <strong style="font-size:0.9rem">${esc(c.name)}</strong>
              <span class="scheme-badge" style="font-size:0.68rem">${esc(c.region)}</span>
            </div>
            <div style="font-size:0.76rem"><strong>Official:</strong> ${esc(c.official.join(', '))}</div>
            <div style="font-size:0.74rem;color:var(--ink-muted)"><strong>Widely spoken:</strong> ${esc(c.widely.length ? c.widely.join(', ') : 'See official languages')}</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">
              <button type="button" class="btn-subtle" data-af-pick-country="${esc(c.name)}" style="font-size:0.73rem;padding:4px 9px">Select Country</button>
              <button type="button" class="btn-subtle" data-af-pick-lang="${esc(c.uiLang)}" style="font-size:0.73rem;padding:4px 9px">Switch Language</button>
            </div>
          </div>`
        )
        .join('') || '<p class="meta-line">No countries matched your search.</p>';

      gridEl.querySelectorAll('[data-af-pick-country]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const name = btn.dataset.afPickCountry;
          if (typeof onPickCountry === 'function') onPickCountry(name);
          const regSelect = document.getElementById('reg-country-select');
          if (regSelect) {
            regSelect.value = name;
            regSelect.dispatchEvent(new Event('change', { bubbles: true }));
          }
          core.closeModal?.();
          core.toast?.(`Selected ${name}.`);
        });
      });

      gridEl.querySelectorAll('[data-af-pick-lang]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const code = btn.dataset.afPickLang;
          localStorage.setItem('sisonke_lang', code);
          document.querySelectorAll('[data-lang-picker]').forEach((el) => {
            el.value = code;
          });
          window.SisonkeI18n?.applyAll?.();
          window.SisonkeHub?.syncLanguageUI?.();
          core.toast?.(`Interface language updated (${code.toUpperCase()}).`);
        });
      });
    }

    document.getElementById('af-region-tabs')?.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-af-region]');
      if (!tab) return;
      activeRegion = tab.dataset.afRegion;
      document.querySelectorAll('#af-region-tabs [data-af-region]').forEach((b) => b.classList.toggle('is-active', b === tab));
      renderGrid();
    });
    searchEl?.addEventListener('input', renderGrid);
    renderGrid();
  }

  window.SisonkeAfrica = {
    COUNTRIES,
    REGIONS_ORDER,
    getCountry,
    getLocationSchema,
    buildCountryOptionsHtml,
    openExplorer: openAfricaExplorerModal,
  };
})();
