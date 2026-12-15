<?php
declare(strict_types=1);

/**
 * Sisonke Community Network — Server-Side 11 Official SA Languages Pack
 * Supports: en, zu, xh, af, nso, tn, st, ts, ss, ve, nr
 */

function sisonke_supported_languages(): array
{
    return [
        'en' => 'English',
        'zu' => 'isiZulu',
        'xh' => 'isiXhosa',
        'af' => 'Afrikaans',
        'nso' => 'Sepedi',
        'tn' => 'Setswana',
        'st' => 'Sesotho',
        'ts' => 'Xitsonga',
        'ss' => 'Siswati',
        've' => 'Tshivenda',
        'nr' => 'isiNdebele',
    ];
}

function sisonke_current_lang(): string
{
    $allowed = sisonke_supported_languages();
    if (isset($_GET['lang']) && is_string($_GET['lang'])) {
        $candidate = strtolower(trim($_GET['lang']));
        if (isset($allowed[$candidate])) {
            if (session_status() === PHP_SESSION_ACTIVE) {
                $_SESSION['sisonke_lang'] = $candidate;
            }
            @setcookie('sisonke_lang', $candidate, [
                'expires' => time() + (86400 * 30),
                'path' => '/',
                'httponly' => true,
                'samesite' => 'Lax',
            ]);
            return $candidate;
        }
    }
    if (session_status() === PHP_SESSION_ACTIVE && isset($_SESSION['sisonke_lang']) && isset($allowed[$_SESSION['sisonke_lang']])) {
        return (string) $_SESSION['sisonke_lang'];
    }
    if (isset($_COOKIE['sisonke_lang']) && isset($allowed[(string) $_COOKIE['sisonke_lang']])) {
        return (string) $_COOKIE['sisonke_lang'];
    }
    return 'en';
}

function sisonke_lang_pack(string $lang): array
{
    static $packs = [
        'en' => [
            'sign_out' => 'Sign out',
            'open_workspace' => 'Open Full Workspace',
            'signed_in_as' => 'Signed in as',
            'forbidden_title' => 'Access Denied (403)',
            'forbidden_msg' => 'You do not have permission to access this resource. Please return to your authorized dashboard.',
            'return_dashboard' => 'Return to My Dashboard',
            'go_login' => 'Go to Sign In',
            'dashboard_admin' => 'Admin Dashboard',
            'dashboard_donor' => 'Donor Dashboard',
            'dashboard_volunteer' => 'Volunteer Dashboard',
            'dashboard_member' => 'Member Dashboard',
            'org_verification' => 'Organisation Verification',
            'free_notice' => 'All verified community support services are 100% free.',
        ],
        'zu' => [
            'sign_out' => 'Phuma',
            'open_workspace' => 'Vula Umsebenzi Ogcwele',
            'signed_in_as' => 'Ungene njengo',
            'forbidden_title' => 'Ukufinyelela Kuvinjelwe (403)',
            'forbidden_msg' => 'Awunayo imvume yokufinyelela kuleli khasi. Sicela ubuyele kudeshibhodi yakho egunyaziwe.',
            'return_dashboard' => 'Buyela Kudeshibhodi Yami',
            'go_login' => 'Iya Ekungeneni',
            'dashboard_admin' => 'Ideshibhodi Yomlawuli',
            'dashboard_donor' => 'Ideshibhodi Yomnikeli',
            'dashboard_volunteer' => 'Ideshibhodi Yovolontiya',
            'dashboard_member' => 'Ideshibhodi Yelungu',
            'org_verification' => 'Ukuqinisekiswa Kwezinhlangano',
            'free_notice' => 'Zonke izinsiza zomphakathi eziqinisekisiwe zimahhala ngo-100%.',
        ],
        'xh' => [
            'sign_out' => 'Phuma',
            'open_workspace' => 'Vula Indawo Yokusebenzela',
            'signed_in_as' => 'Ungene njengo',
            'forbidden_title' => 'Ufikelelo Lwalelwe (403)',
            'forbidden_msg' => 'Awunamvume yokungena kwesi sixhobo. Nceda ubuyele kwideshibhodi yakho egunyazisiweyo.',
            'return_dashboard' => 'Buyela Kwideshibhodi Yam',
            'go_login' => 'Yiya Ekungeneni',
            'dashboard_admin' => 'Ideshibhodi Yomlawuli',
            'dashboard_donor' => 'Ideshibhodi Yomnikeli',
            'dashboard_volunteer' => 'Ideshibhodi Yovolontiya',
            'dashboard_member' => 'Ideshibhodi Yelungu',
            'org_verification' => 'Ukuqinisekiswa Kwemibutho',
            'free_notice' => 'Zonke iinkonzo zoluntu eziqinisekisiweyo zimahla ngo-100%.',
        ],
        'af' => [
            'sign_out' => 'Teken uit',
            'open_workspace' => 'Maak Volle Werkspasie Oop',
            'signed_in_as' => 'Aangemeld as',
            'forbidden_title' => 'Toegang Geweier (403)',
            'forbidden_msg' => 'Jy het nie toestemming om toegang tot hierdie hulpbron te kry nie. Keer asseblief terug na jou gemagtigde paneelbord.',
            'return_dashboard' => 'Terug na My Paneelbord',
            'go_login' => 'Gaan na Aanmelding',
            'dashboard_admin' => 'Admin Paneelbord',
            'dashboard_donor' => 'Skenker Paneelbord',
            'dashboard_volunteer' => 'Vrywilliger Paneelbord',
            'dashboard_member' => 'Lid Paneelbord',
            'org_verification' => 'Organisasieverifikasie',
            'free_notice' => 'Alle geverifieerde gemeenskapsdienste is 100% gratis.',
        ],
        'nso' => [
            'sign_out' => 'Tšwa',
            'open_workspace' => 'Bula Lefelo la Mošomo',
            'signed_in_as' => 'O tsene bjalo ka',
            'forbidden_title' => 'Phihlelo e Gannwe (403)',
            'forbidden_msg' => 'Ga o na tumelelo ya go fihlelela letlakala le. Hle boela go dashboard ya gago ye e dumeletšwego.',
            'return_dashboard' => 'Boela go Dashboard ya Ka',
            'go_login' => 'Eya go Tsena',
            'dashboard_admin' => 'Dashboard ya Molaodi',
            'dashboard_donor' => 'Dashboard ya Monei',
            'dashboard_volunteer' => 'Dashboard ya Moithaopi',
            'dashboard_member' => 'Dashboard ya Leloko',
            'org_verification' => 'Tiišetšo ya Mekgatlo',
            'free_notice' => 'Ditirelo ka moka tše di tiišeleditšwego di mahala ka 100%.',
        ],
        'tn' => [
            'sign_out' => 'Tswa',
            'open_workspace' => 'Bula Lefelo la Tiro',
            'signed_in_as' => 'O tsene jaaka',
            'forbidden_title' => 'Tseleno e Gannwe (403)',
            'forbidden_msg' => 'Ga o na tetla ya go tsena mo tsebeng eno. Tsweetswee boela kwa dashboard ya gago e e dumeletsweng.',
            'return_dashboard' => 'Boela kwa Dashboard ya Me',
            'go_login' => 'Ya kwa Go Tseneng',
            'dashboard_admin' => 'Dashboard ya Molaodi',
            'dashboard_donor' => 'Dashboard ya Moabi',
            'dashboard_volunteer' => 'Dashboard ya Moithaopi',
            'dashboard_member' => 'Dashboard ya Leloko',
            'org_verification' => 'Netefatso ya Mekgatlho',
            'free_notice' => 'Ditirelo tsotlhe tse di netefaditsweng di mahala ka 100%.',
        ],
        'st' => [
            'sign_out' => 'Tswa',
            'open_workspace' => 'Bula Sebaka sa Mosebetsi',
            'signed_in_as' => 'O kene jwalo ka',
            'forbidden_title' => 'Phihlello e Hannwe (403)',
            'forbidden_msg' => 'Ha o na tumello ya ho fihlella leqephe lena. Ka kopo kgutlela ho dashboard ya hao e dumeletsweng.',
            'return_dashboard' => 'Kgutlela ho Dashboard ya Ka',
            'go_login' => 'Eya ho Ho Kena',
            'dashboard_admin' => 'Dashboard ya Molaodi',
            'dashboard_donor' => 'Dashboard ya Mofani',
            'dashboard_volunteer' => 'Dashboard ya Moithaopi',
            'dashboard_member' => 'Dashboard ya Setho',
            'org_verification' => 'Netefatso ya Mekgatlo',
            'free_notice' => 'Ditshebeletso kaofela tse netefaditsweng di mahala ka 100%.',
        ],
        'ts' => [
            'sign_out' => 'Huma',
            'open_workspace' => 'Pfula Ndhawu ya Ntirho',
            'signed_in_as' => 'U nghenile tanihi',
            'forbidden_title' => 'Ku Nghena ku Areriwile (403)',
            'forbidden_msg' => 'A wu na mpfumelelo wo nghena eka tluka leri. Hi kombela u tlhelela eka dashboard ya wena.',
            'return_dashboard' => 'Tlhelela eka Dashboard ya Mina',
            'go_login' => 'Yana eka Ku Nghena',
            'dashboard_admin' => 'Dashboard ya Mulawuri',
            'dashboard_donor' => 'Dashboard ya Mupfuni',
            'dashboard_volunteer' => 'Dashboard ya Mutirhi wa ku Tiyimela',
            'dashboard_member' => 'Dashboard ya Xirho',
            'org_verification' => 'Ku Tiyisisa Tinhlangano',
            'free_notice' => 'Vukorhokeri hinkwabyo bya mahala hi 100%.',
        ],
        'ss' => [
            'sign_out' => 'Phuma',
            'open_workspace' => 'Vula Indzawo Yemsebenti',
            'signed_in_as' => 'Ungene njengo',
            'forbidden_title' => 'Kufinyelela Kuvinjelwe (403)',
            'forbidden_msg' => 'Awunayo imvume yekungena kulokucuketfwe. Sicela ubuyele kudeshibhodi yakho legunyatiwe.',
            'return_dashboard' => 'Buyela Kudeshibhodi Yami',
            'go_login' => 'Iya Ekungeneni',
            'dashboard_admin' => 'Ideshibhodi Yemlawuli',
            'dashboard_donor' => 'Ideshibhodi Yemnikeli',
            'dashboard_volunteer' => 'Ideshibhodi Yevolontiya',
            'dashboard_member' => 'Ideshibhodi Yelilunga',
            'org_verification' => 'Kucinisekiswa Kwetinhlangano',
            'free_notice' => 'Tonkhe tinsita temphakatsi leticinisekisiwe timahhala nga-100%.',
        ],
        've' => [
            'sign_out' => 'Bva',
            'open_workspace' => 'Vula Fhethu ha Mushumo',
            'signed_in_as' => 'No dzhena sa',
            'forbidden_title' => 'U Dzhena ho Haneliwa (403)',
            'forbidden_msg' => 'A ni na thendelo ya u dzhena kha siaṱari iḽi. Ni humbelwa u humela kha dashboard yaṋu yo tendelwaho.',
            'return_dashboard' => 'Humela kha Dashboard Yanga',
            'go_login' => 'Iyani kha U Dzhena',
            'dashboard_admin' => 'Dashboard ya Mulangi',
            'dashboard_donor' => 'Dashboard ya Muṋei',
            'dashboard_volunteer' => 'Dashboard ya Muḓiṋekedzi',
            'dashboard_member' => 'Dashboard ya Muraḓo',
            'org_verification' => 'Khwaṱhisedzo ya Madzangano',
            'free_notice' => 'Tshumelo dzoṱhe dzo khwaṱhisedzwaho ndi mahala nga 100%.',
        ],
        'nr' => [
            'sign_out' => 'Phuma',
            'open_workspace' => 'Vula Indawo Yomsebenzi',
            'signed_in_as' => 'Ungene njengo',
            'forbidden_title' => 'Ukufikelela Kwalelwe (403)',
            'forbidden_msg' => 'Awunamvume yokungena ekhasineli. Sibawa ubuyele kudeshibhodi yakho egunyazisiweko.',
            'return_dashboard' => 'Buyela Kudeshibhodi Yami',
            'go_login' => 'Iya Ekungeneni',
            'dashboard_admin' => 'Ideshibhodi Yomlawuli',
            'dashboard_donor' => 'Ideshibhodi Yomnikeli',
            'dashboard_volunteer' => 'Ideshibhodi Yevolontiya',
            'dashboard_member' => 'Ideshibhodi Yelunga',
            'org_verification' => 'Ukuqinisekiswa Kweenhlangano',
            'free_notice' => 'Zoke iinsiza zomphakathi eziqinisekisiweko zimahala nge-100%.',
        ],
    ];
    return $packs[$lang] ?? $packs['en'];
}

function t(string $key, string $fallback = ''): string
{
    $lang = sisonke_current_lang();
    $pack = sisonke_lang_pack($lang);
    if (isset($pack[$key])) {
        return $pack[$key];
    }
    $en = sisonke_lang_pack('en');
    return $en[$key] ?? ($fallback !== '' ? $fallback : $key);
}
