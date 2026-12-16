/* ============================================================================
   Sisonke Community Network — All 11 Official Written South African Languages
   Whole-App Translator (EN, ZU, XH, AF, NSO, TN, ST, TS, SS, VE, NR)
   Translates every heading, subheading, navbar link, hero block, form label,
   button, placeholder, sidebar nav, map panel, footer, and workspace view.
   ============================================================================ */
(function () {
  'use strict';

  const origTextMap = new WeakMap();
  const origAttrMap = new WeakMap();
  let isApplying = false;
  let rafPending = false;

  const SA_LANG_CODES = ['en', 'zu', 'xh', 'af', 'nso', 'tn', 'st', 'ts', 'ss', 've', 'nr'];
  const PAN_LANG_CODES = ['fr', 'ar', 'pt', 'es', 'sw', 'am', 'ha', 'yo', 'ig', 'sn', 'ny', 'rw', 'so', 'om', 'ln', 'mg', 'wo', 'ak', 'ti'];
  const ALL_LANG_CODES = [...SA_LANG_CODES, ...PAN_LANG_CODES];

  // Columnar translation table keyed by canonical English string -> [zu, xh, af, nso, tn, st, ts, ss, ve, nr]
  const ROWS = {
    // Landing Navbar & Drawer
    'Sign In': ['Ngena', 'Ngena', 'Teken In', 'Tsena', 'Tsena', 'Kena', 'Nghena', 'Ngena', 'Dzhenani', 'Ngena'],
    'Create Account': ['Dala I-akhawunti', 'Yenza I-akhawunti', 'Skep Rekening', 'Hlola Akhaonto', 'Dira Akhaonto', 'Etsa Akhaonto', 'Endla Akhonto', 'Sungula I-akhawunti', 'Itani Akhaunthu', 'Enza I-akhawunti'],
    'How It Works': ['Kusebenza Kanjani', 'Isebenza Njani', 'Hoe Dit Werk', 'Ka Moo e Šomago ka Gona', 'Ka Moo e Dirang ka Teng', 'Kamoo e Sebetsang Kateng', 'Ndlela Leyi Yi Tirhaka Ha Yona', 'Kusebenta Kanjani', 'Zwi Shuma Hani', 'Isebenza Njani'],
    'About': ['Mayelana', 'Malunga', 'Oor Ons', 'Ka ga Rena', 'Ka ga Rona', 'Ka Rona', 'Mayelana', 'Mayelana', 'Nga Ha Riṋe', 'Mayelana'],
    'Contact': ['Xhumana', 'Qhagamshelana', 'Kontak', 'Ikgokaganye', 'Ikgolaganye', 'Ikopanye', 'Hlanganisa', 'Tsintsa', 'Khwamani', 'Thintana'],
    'Guided Tour': ['Uhambo Oluyalelwayo', 'Ukhenketho Olukhokelwayo', 'Begeleide Toer', 'Leeto la go Hlahla', 'Loeto lo lo Kaelwang', 'Leeto le Tataisoang', 'Riendzo Ro Lerisa', 'Luhambo Loluholwako', 'Lwendo lwo Sumbedzwaho', 'Ikhambo Elikhambisako'],
    'Menu': ['Imenyu', 'Imenyu', 'Kieslys', 'Menyu', 'Lenaneo', 'Lenaneo', 'Menyu', 'Imenyu', 'Menyu', 'Imenyu'],
    'Quick Navigation': ['Ukuzula Okusheshayo', 'Ukukhangela Okukhawulezayo', 'Vinnige Navigasie', 'Tshepedišo ya Ka pela', 'Tsamaiso e Bonako', 'Tataiso e Potlakileng', 'Ku Famba Hi Ku Hatlisa', 'Kuzula Lokusheshako', 'U Tshimbidza nga u Ṱavhanya', 'Ukukhamba Okurhabako'],
    'About Sisonke': ['Mayelana neSisonke', 'Malunga neSisonke', 'Oor Sisonke', 'Ka ga Sisonke', 'Ka ga Sisonke', 'Ka Sisonke', 'Mayelana na Sisonke', 'Mayelana neSisonke', 'Nga ha Sisonke', 'Mayelana neSisonke'],
    'Contact & Creator': ['Xhumana & Umdali', 'Qhagamshelana noMdali', 'Kontak & Skepper', 'Ikgokaganye & Mohlami', 'Ikgolaganye le Motlhami', 'Ikopanye le Moetsi', 'Vuxokoxoko & Muendli', 'Tsintsa & Umdali', 'Vhukwamani & Musiki', 'Thintana Nomenzi'],

    // Hero Showcase, Rotating Headlines & Capability Cards
    'LEARN · SHARE · GROW · IDENTIFY · MATCH · DELIVER': [
      'FUNDA · YABELA · KHULA · HLONZA · FANISA · DILIVA',
      'FUNDA · YABELANA · KHULA · CHONGA · FANISA · THUMELA',
      'LEER · DEEL · GROEI · IDENTIFISEER · PAS · LEWER AF',
      'ITHUTA · ABELANA · GOLA · HLOPHA · SWANELA · FIŠA',
      'ITHUTA · ABELANA · GOLA · LEMOGA · NYALANYA · ROMELA',
      'ITHUTA · ABELANA · HOLA · HLAWAYA · TSAMAISANA · ISA',
      'DYONDZA · AVELANA · KULA · HLANGANISA · RHUMA',
      'FUNDZA · YABELA · KHULA · HLONTA · FANISA · DILIVA',
      'GUDA · KOVHELANA · ALUWA · TOPODZA · PFANISA · ISANI',
      'FUNDA · YABELANA · KHULA · FUNDA · FANISA · THUMELA',
    ],
    'Unified community intelligence and accountable resource distribution connecting members, donors, volunteers, and platform administrators (including public oversight & reporting) across Africa.': [
      'Ubuhlakani bomphakathi obuhlangene nokwabiwa kwezinsiza okunokuziphendulela okuxhumanisa amalungu, abanikeli, amavolontiya, nabaphathi benkundla.',
      'Ubulumko boluntu obumanyeneyo nokwabiwa kwezibonelelo okunoxanduva okudibanisa amalungu, abanikeli, amavolontiya nabalawuli beqonga.',
      'Verenigde gemeenskapsintelligensie en verantwoordbare hulpbronverspreiding wat lede, skenkers, vrywilligers en platformadministrateurs verbind.',
      'Bohlale bja setšhaba bjo bo kopanego le kabo ya methopo yeo e ikarabelago ye e kgokaganyago maloko, bafani, baithaopi le balaodi ba sethala.',
      'Kitso e e kopaneng ya setshaba le kabo ya dithuso e e nang le maikarabelo e e golaganyang maloko, baabi, baithaopi le batsamaisi.',
      'Bohlale bo kopaneng ba setjhaba le kabo ya disebediswa e nang le boikarabello e kopanyang ditho, bafani, baithaopi le batsamaisi.',
      'Vutlhari bya muganga lebyi hlanganeke na ku avanyisa switirhisiwa hi ku tshembeka ku hlanganisa swirho, vanyikeri, vapfuni na vafambisi.',
      'Buhlakani bemphakatsi lobuhlangene kanye nekabiwa kwetinsita lokutiphendvulelako lokuhlanganisa emalunga, banikeli, emavolontiya nebaphatsi.',
      'Vhuṱali ho ṱanganaho ha tshitshavha na u kovhelwa ha zwishumiswa ho khwaṱhiswaho zwi ṱumanyaho miraḓo, vhaṋei, vhaḓiṋekedzi na vhalangi.',
      'Ilwazi lomphakathi elihlangeneko nokwabiwa kweensetjenziswa okuziphendulelako okuhlanganisa amalunga, abanikeli, amavolontiya nabalawuli.',
    ],
    'Every community seen, every resource tracked end-to-end.': [
      'Wonke umphakathi uyabonakala, zonke izinsiza zilandelelwa kusuka ekuqaleni kuze kube sekugcineni.',
      'Lonke uluntu luyabonwa, zonke izibonelelo zilandelwa ukusuka ekuqaleni ukuya esiphelweni.',
      'Elke gemeenskap word raakgesien, elke hulpbron word van begin tot einde nagespoor.',
      'Setšhaba se sengwe le se sengwe se a bonwa, methopo ka moka e a latelwa go tloga mathomong go fihla mafelelong.',
      'Setshaba sengwe le sengwe se a bonwa, thuso nngwe le nngwe e a latelwa go tloga kwa tshimologong go fitlha kwa bokhutlong.',
      'Setjhaba se seng le se seng se a bonwa, thuso e nngwe le e nngwe e a latelwa ho tloha qalong ho fihla qetellong.',
      'Vaaki hinkwavo va voniwa, switirhisiwa hinkwaswo swi landzeleriwa ku suka eku sunguleni ku ya emakumu.',
      'Wonkhe umphakatsi uyabonakala, tonkhe tinsita tilandzelelwa kusukela ekucaleni kuya ekugcineni.',
      'Tshitshavha tshiṅwe na tshiṅwe tshi a vhonwa, tshishumiswa tshiṅwe na tshiṅwe tshi a tevhelwa u bva mathomoni u swika magumoni.',
      'Woke umphakathi uyabonakala, zoke iinsetjenziswa zilandelwa ukusuka ekuthomeni kufikela ekugcineni.',
    ],
    'Every urgent food need mapped cleanly without exposing household PII.': [
      'Zonke izidingo zokudla eziphuthumayo ziboniswa ngokucacile ngaphandle kokudalula imininingwane yomndeni.',
      'Zonke iimfuno zokutya ezingxamisekileyo ziboniswa ngokucacileyo ngaphandle kokudiza iinkcukacha zekhaya.',
      'Elke dringende voedselbehoefte word duidelik gekarteer sonder om huishoudelike privaat inligting bloot te stel.',
      'Dinyakwa ka moka tša dijo tša tšhoganetšo di laetšwa gabotse ntle le go utolla dintlha tša lapa.',
      'Ditlhoko tsotlhe tsa dijo tse di potlakileng di bontshwa sentle kwantle ga go senola tshedimosetso ya lolwapa.',
      'Ditlhoko tsohle tsa dijo tse potlakileng di bontshwa hantle ntle le ho senola ditaba tsa lelapa.',
      'Swilaveko hinkwaswo swa swakudya swo hatlisa swi kombisiwa handle ko paluxa vuxokoxoko bya muti.',
      'Tonkhe tidzingo tekudla letiphutfumako tiboniswa kahle ngaphandle kwekudalula imininingwane yelikhaya.',
      'Zwiṱoḓea zwoṱhe zwa zwiḽiwa zwa tshiṱavhanya zwi sumbedzwa zwavhuḓi hu si na u bvisela khagala zwidodombedzwa zwa muṱa.',
      'Zoke iindingo zokudla eziphuthumako zitjengiswa kuhle ngaphandle kokudalula imininingwana yekhaya.',
    ],
    'Every verified donor contribution matched where families wait longest.': [
      'Wonke umnikelo oqinisekisiwe uhlanganiswa lapho imindeni ilinde isikhathi eside khona.',
      'Wonke umnikelo oqinisekisiweyo udityaniswa apho iintsapho zilinde khona ixesha elide.',
      'Elke geverifieerde skenking word gekoppel waar gesinne die langste wag.',
      'Mpho e nngwe le e nngwe ye e netefaditšwego e swantšhwa moo malapa a letilego kudu.',
      'Mpho nngwe le nngwe e e netefaditsweng e golaganngwa kwa malapa a letileng lobaka lo loleele teng.',
      'Mpho e nngwe le e nngwe e netefaditsweng e kopanngwa moo malapa a emetseng nako e telele.',
      'Munyikelo wun’wana na wun’wana lowu tiyisisiweke wu hlanganisiwa laha mindyangu yi rindzeke nkarhi wo leha.',
      'Wonkhe umnikelo locinisekisiwe uhlanganiswa lapho imindeni ilindze sikhatsi lesidze khona.',
      'Mpho iṅwe na iṅwe yo khwaṱhisedzwaho i ṱanganywa hune miṱa ya lindela tshifhinga tshilapfu.',
      'Woke umnikelo oqinisekisiweko uhlanganiswa lapho imindeni ilinde isikhathi eside khona.',
    ],
    'Every parcel followed from warehouse intake to ward delivery proof.': [
      'Wonke amaphasela alandelelwa kusuka endaweni yokugcina kuze kube ubufakazi bokulethwa ewadi.',
      'Yonke ipasile ilandelwa ukusuka kwindawo yokugcina ukuya kubungqina bokuhanjiswa kwiphande.',
      'Elke pakkie word gevolg vanaf pakhuisontvangs tot bewys van wyksaflewering.',
      'Phasela e nngwe le e nngwe e latelwa go tloga polokelong go fihla bohlatse bja kabo ka wateng.',
      'Phasela nngwe le nngwe e latelwa go tloga kwa polokelong go ya kwa bosuping jwa thomelo mo wateng.',
      'Phasela e nngwe le e nngwe e latelwa ho tloha polokelong ho fihla bopaking ba thomello.',
      'Phasela yin’wana na yin’wana yi landzeleriwa ku suka eka vuhlayiselo ku ya eka vumbhoni bya ku fikisiwa.',
      'Lonkhe liphasela lilandzelelwa kusukela endzaweni yekugcina kuya ebufakazini bekuhanjiswa.',
      'Phasela iṅwe na iṅwe i tevhelwa u bva vhulungoni u swika kha vhuṱanzi ha u iswa wadi.',
      'Loke iphasela lilandelwa ukusuka endaweni yokugcina ukuya ebufakazini bokulethwa ewadi.',
    ],
    'Together we build stronger, transparent, connected communities.': [
      'Ngokubambisana sakha imiphakathi enamandla, esobala, nexhumene.',
      'Kunye sakha uluntu olomeleleyo, oluselubala noludibeneyo.',
      'Saam bou ons sterker, deursigtige, verbonde gemeenskappe.',
      'Mmogo re aga ditšhaba tše maatla, tše bonalago le tše di kgokaganego.',
      'Mmogo re aga ditshaba tse di nonofileng, tse di bonalang le tse di golaganeng.',
      'Mmoho re haha ditjhaba tse matla, tse pepeneneng le tse hokahaneng.',
      'Kun’we hi aka miganga leyi tiyeke, leyi vonakaka no hlangana.',
      'Ngekubambisana sakha imiphakatsi lenemandla, lesobala nalexhumene.',
      'Roṱhe ri fhaṱa zwitshavha zwi re na maanḓa, zwi re khagala nahone zwo ṱumanaho.',
      'Ngokuhlanganyela sakha imiphakathi enamandla, ecacileko nehlangeneko.',
    ],

    'Pan-African Community Intelligence': [
      'Ubuhlakani Bomphakathi Base-Afrika', 'Ubulumko Boluntu Base-Afrika', 'Pan-Afrika Gemeenskapsintelligensie',
      'Bohlale bja Setšhaba bja Afrika', 'Kitso ya Setshaba ya Afrika', 'Bohlale ba Setjhaba ba Afrika',
      'Vutlhari bya Muganga bya Afrika', 'Buhlakani Bemphakatsi Base-Afrika', 'Vhuṱali ha Tshitshavha ha Afrika', 'Ilwazi Lomphakathi Le-Afrika',
    ],
    'POPIA Privacy Shield': [
      'Isivikelo Sobumfihlo se-POPIA', 'Ikhaka Labucala le-POPIA', 'POPIA Privaatheidskild',
      'Tšhireletšo ya Sephiri ya POPIA', 'Tshireletso ya Sephiri ya POPIA', 'Tshireletso ya Lekunutu ya POPIA',
      'Xisirhelelo xa Xihundla xa POPIA', 'Sivikelo Semfihlo se-POPIA', 'Tshireledzo ya Tshiphiri ya POPIA', 'Isivikelo Sobumfihlo se-POPIA',
    ],
    'Smart Resource Matching': [
      'Ukufanisa Kwezinsiza Okuhlakaniphile', 'Ukulungelelanisa Izibonelelo Okukrelekrele', 'Slim Hulpbronpassing',
      'Go Swantšha Methopo ka Bohlale', 'Go Nyalanya Dithuso ka Botlhale', 'Ho Kopanya Disebediswa ka Bohlale',
      'Ku Hlanganisa Switirhisiwa Lo Ku Tlhariheke', 'Kufanisa Tinsita Lokuhlakaniphile', 'U Pfanisa Zwishumiswa nga Vhuṱali', 'Ukulinganisa Iinsetjenziswa Okuhlakaniphileko',
    ],

    'Google Maps & Smart Matching': [
      'Amamephu Nokufanisa Okuhlakaniphile', 'Iimephu Nokulungelelanisa Okukrelekrele', 'Kaarte & Slim Passing',
      'Mmapa & go Swantšha mo go Bohlale', 'Mmapa le go Nyalanya ka Botlhale', 'Dimmapa le ho Kopanya ka Bohlale',
      'Mimepe & Ku Hlanganisa Lo Ku Tlhariheke', 'Emamephu & Kufanisa Lokuhlakaniphile', 'Mmapa & u Pfanisa nga Vhuṱali', 'Amamephu Nokufanisa Okuhlakaniphileko',
    ],
    'Maps verified food, clothing, and school supply needs without exposing household PII, and calculates transparent allocation matches for coordinator approval.': [
      'Ibonisa izidingo zokudla, izingubo nezinto zesikole eziqinisekisiwe ngaphandle kokudalula imininingwane yomndeni, bese ibala ukwabiwa okusobala.',
      'Ibonisa iimfuno zokutya, iimpahla nezixhobo zesikolo eziqinisekisiweyo ngaphandle kokudiza iinkcukacha zekhaya, ibale ukwabiwa okuselubala.',
      'Kapasiteite vir voedsel, klere en skoolbenodigdhede word sonder persoonlike data gekarteer, met deursigtige passingsberekeninge.',
      'E laetša dinyakwa tša dijo, diaparo le tša sekolo tše di netefaditšwego ntle le dintlha tša sephiri tša lapa, gomme e balela kabo ye e bonalago.',
      'E bontsha ditlhoko tsa dijo, diaparo le tsa sekolo tse di netefaditsweng kwantle ga tshedimosetso ya lolwapa, e balela kabo e e bonalang.',
      'E bontsha ditlhoko tsa dijo, diaparo le tsa sekolo tse netefaditsweng ntle le ditaba tsa lelapa, e bala kabo e pepeneneng.',
      'Yi komba swilaveko swa swakudya, swiambalo na swa xikolo leswi tiyisisiweke handle ka vuxokoxoko bya muti.',
      'Ibonisa tidzingo tekudla, tingubo netesikolo leticinisekisiwe ngaphandle kwemininingwane yelikhaya, ibale kwabiwa lokusobala.',
      'Zwi sumbedza zwiṱoḓea zwa zwiḽiwa, zwiambaro na tshikolo zwo khwaṱhisedzwaho hu si na zwidodombedzwa zwa muṱa.',
      'Itjengisa iindingo zokudla, izambatho nezesikolo eziqinisekisiweko ngaphandle kwemininingwana yekhaya, ibale ukwabiwa okucacileko.',
    ],
    'Strict Role Isolation & POPIA Shield': [
      'Ukwehlukaniswa Kwezindima & Isivikelo se-POPIA', 'Ukwahlulwa Kweendima & Ikhaka le-POPIA', 'Streng Rol-isolasie & POPIA-skild',
      'Karoganyo e Tiilego ya Mešomo & Tšhireletšo ya POPIA', 'Kgaoganyo e e Gagametseng ya Ditiro & POPIA', 'Karohanyo e Tiileng ya Mesebetsi & POPIA',
      'Ku Avanyisiwa Ka Mintirho & Xisirhelelo Xa POPIA', 'Kwehlukaniswa Kwetindzima & Sivikelo se-POPIA', 'U Fhambanywa ha Mishumo & POPIA', 'Ukuhlukaniswa Kwemisebenzi & Isivikelo se-POPIA',
    ],
    "Hardened CSRF cookie sessions, multi-step role onboarding, and personal workspace isolation so actors never access another person's private pages.": [
      'Ukuvikeleka okuqinile kwamakhukhi, ukungeniswa kwezindima ngezigaba, nokuhlukaniswa kwesikhala somuntu siqu ukuze abasebenzisi bangafinyeleli emakhasini ayimfihlo abanye.',
      'Iiseshini ezikhuselekileyo, ukungena ngeendima ezahlukeneyo nokwahlulwa kwendawo yomsebenzi ukuze kungabikho mntu ungena kwiphepha labucala lomnye.',
      'Verharde CSRF-sessies, meerstap-rolregistrasie en persoonlike werkspasie-isolasie sodat gebruikers nooit toegang tot iemand anders se privaat bladsye kry nie.',
      'Tšhireletšo e tiilego ya ditseno, karoganyo ya mešomo le lefelo la mošomo la motho ka noši gore yo mongwe a se tsene matlakaleng a sephiri a yo mongwe.',
      'Tshireletso e e nonofileng ya ditseno le kgaoganyo ya mafelo a tiro gore ope a se ka a tsena mo ditsebeng tsa sephiri tsa yo mongwe.',
      'Tshireletso e matla ya ditseno le karohanyo ya sebaka sa mosebetsi hore motho a se kene maqepheng a lekunutu a e mong.',
      'Vuhlayiseki lebyi tiyeke bya switirhisiwa na ku avanyisiwa ka ndzhawu ya ntirho ku sivela ku nghena eka matluka ya van’wana.',
      'Kuvikeleka lokucinile kweteseshini kanye nekwehlukaniswa kwesikhala semsebenti kute kungabi nemuntfu longena emakhasini emuntfu lomunye.',
      'Tsireledzo yo khwaṱhaho ya dzesheni na u fhambanywa ha tshikhala tsha mushumo uri hu si vhe na muthu a dzhenaho kha siaṱari ḽa muṅwe.',
      'Ukuvikeleka okuqinileko nokuhlukaniswa kwendawo yomsebenzi bona kungabi nomuntu ongena emakhasini omunye womuntu.',
    ],

    // Workspace Access Card & Forms
    'WORKSPACE ACCESS': [
      'UKUFINYELELA KUSIKHALA SOMSEBENZI', 'UKUFIKELELA KWINDAWO YOMSEBENZI', 'WERKSPASIE-TOEGANG',
      'TSENO YA LEFELO LA MOŠOMO', 'TSENO YA LEFELO LA TIRO', 'KENO YA SEBAKA SA MOSEBETSI',
      'KU NGHENA ENDHAWINI YA NTIRHO', 'KUFINYELELA ESIKHALENI SEMSEBENTI', 'U DZHENA KHA TSHIKHALA TSHA MUSHUMO', 'UKUNGENA ENDAWENI YOMSEBENZI',
    ],
    'Email Address': ['Ikheli Le-imeyili', 'Idilesi ye-Imeile', 'E-posadres', 'Aterese ya Imeile', 'Aterese ya Imeile', 'Aterese ya Imeile', 'Adirese ya Imeyili', 'Likheli Le-imeyili', 'Ḓiresi ya Imeili', 'Ikheli Le-imeyili'],
    'Password': ['Iphasiwedi', 'Igama Lokugqitha', 'Wagwoord', 'Lentšuphetišo', 'Lefokopheto', 'Phasewete', 'Rito-xihundla', 'Libito Lemfihlo', 'Phasiwede', 'Iphasiwedi'],
    'Enter your password': ['Faka iphasiwedi yakho', 'Faka igama lakho lokugqitha', 'Voer jou wagwoord in', 'Tsenya lentšuphetišo la gago', 'Tsenya lefokopheto la gago', 'Kenya phasewete ya hao', 'Nghenisa rito-xihundla', 'Faka libito lemphihlo', 'Dzhenisani phasiwede yaṋu', 'Faka iphasiwedi yakho'],
    'Sign In to Workspace': ['Ngena Esikhaleni Somsebenzi', 'Ngena kwiNdawo yoMsebenzi', 'Teken In by Werkspasie', 'Tsena Lefelong la Mošomo', 'Tsena mo Lefelong la Tiro', 'Kena Sebakeng sa Mosebetsi', 'Nghena eka Ntirho', 'Ngena Esikhaleni Semsebenti', 'Dzhenani kha Tshikhala tsha Mushumo', 'Ngena Endaweni Yomsebenzi'],
    'Need an account?': ['Udinga i-akhawunti?', 'Ufuna i-akhawunti?', 'Benodig jy ’n rekening?', 'O nyaka akhaonto?', 'A o tlhoka akhaonto?', 'Na o hloka akhaonto?', 'U lava akhonto?', 'Udzinga i-akhawunti?', 'Ni ṱoḓa akhaunthu?', 'Ufuna i-akhawunti?'],
    'Create Verified Account': ['Dala I-akhawunti Eqinisekisiwe', 'Yenza i-Akhawunti Eqinisekisiweyo', 'Skep Geverifieerde Rekening', 'Hlola Akhaonto ye e Netefaditšwego', 'Dira Akhaonto e e Netefaditsweng', 'Etsa Akhaonto e Netefaditsweng', 'Endla Akhonto Leyi Tiyisisiweke', 'Sungula I-akhawunti Lecinisekisiwe', 'Itani Akhaunthu yo Khwaṱhisedzwaho', 'Enza I-akhawunti Eqinisekisiweko'],
    'Anti-Scam & POPIA Protected': ['Kuvikelwe ku-Scam naku-POPIA', 'Ikhuselwe kuBuqhetseba ne-POPIA', 'Teen Bedrog & POPIA Beskerm', 'E Šireleditšwe go Bomenetša le POPIA', 'E Sireleditswe mo Bomenetseng le POPIA', 'E Sireleditswe kgahlanong le Bomenetsa & POPIA', 'Ku Sirheleriwile eka Vuxisi na POPIA', 'Kuvikelwe ku-Scam naku-POPIA', 'Yo Tsireledzwa kha Vhukwila & POPIA', 'Kuvikelwe eKukhwabaniseni ne-POPIA'],
    'Quick Demo Access (4 Roles)': ['Ukungena Okusheshayo Kwedemo', 'Ukungena Okukhawulezayo kweDemo', 'Vinnige Demo-toegang (4 Rolle)', 'Tseno ya Ka pela ya Demo', 'Tseno e Bonako ya Demo', 'Keno e Potlakileng ya Demo', 'Ku Nghena Hi Ku Hatlisa ka Demo', 'Kungena Lokusheshako Kwedemo', 'U Dzhena nga u Ṱavhanya ha Demo', 'Ukungena Okurhabako Kwedemo'],
    'Full Name': ['Igama Eligcwele', 'Igama Elipheleleyo', 'Volle Naam', 'Leina ka Botlalo', 'Leina le le Tletseng', 'Lebitso le Felletseng', 'Vito Hi Ku Hetiseka', 'Libito Leligcwele', 'Dzina nga Vhuḓalo', 'Igama Elizeleko'],
    'Password (8+ chars)': ['Iphasiwedi (izinhlamvu 8+)', 'Igama Lokugqitha (8+)', 'Wagwoord (8+ karakters)', 'Lentšuphetišo (8+)', 'Lefokopheto (8+)', 'Phasewete (8+)', 'Rito-xihundla (8+)', 'Libito Lemfihlo (8+)', 'Phasiwede (8+)', 'Iphasiwedi (8+)'],
    'Phone / Contact Number': ['Inombolo Yocingo', 'Inombolo Yomnxeba', 'Telefoon / Kontaknommer', 'Nomoro ya Mogala', 'Nomoro ya Mogala', 'Nomoro ya Mohala', 'Nomboro ya Riqingho', 'Inombolo Yelucingo', 'Nomboro ya Luṱingo', 'Inomboro Yomtata'],
    'Country': ['Izwe', 'Ilizwe', 'Land', 'Naga', 'Lefatshe', 'Naha', 'Tiko', 'Live', 'Shango', 'Inarha'],
    'Province / County / Region': ['Isifundazwe / Isifunda', 'Iphondo / Ummandla', 'Provinsie / Streek', 'Profense / Selete', 'Porofense / Kgaolo', 'Profense / Setereke', 'Xifundzha', 'Sifundza', 'Vundu / Tshiṱiriki', 'Isifunda'],
    'Account Role (Select an Option)': ['Indima Ye-akhawunti', 'Indima ye-Akhawunti', 'Rekeningrol (Kies ’n Opsie)', 'Karolo ya Akhaonto', 'Seabe sa Akhaonto', 'Karolo ya Akhaonto', 'Ntirho wa Akhonto', 'Indzima Ye-akhawunti', 'Mushumo wa Akhaunthu', 'Indima Ye-akhawunti'],
    'Choose your role...': ['Khetha indima yakho...', 'Khetha indima yakho...', 'Kies jou rol...', 'Kgetha karolo ya gago...', 'Tlhopha seabe sa gago...', 'Kgetha karolo ya hao...', 'Hlawula ntirho wa wena...', 'Khetsa indzima yakho...', 'Nangani mushumo waṋu...', 'Khetha indima yakho...'],
    'Community Member': ['Ilungu Lomphakathi', 'Ilungu Loluntu', 'Gemeenskapslid', 'Leloko la Setšhaba', 'Leloko la Setshaba', 'Setho sa Setjhaba', 'Xirho xa Muganga', 'Lilunga Lemphakatsi', 'Muraḓo wa Tshitshavha', 'Ilunga Lomphakathi'],
    'Donor': ['Umnikeli', 'Umnikeli', 'Skenker', 'Mofani', 'Moabi', 'Mofani', 'Munyikeri', 'Umnikeli', 'Muṋei', 'Umnikeli'],
    'Volunteer': ['Ivolontiya', 'Ivolontiya', 'Vrywilliger', 'Moithaopi', 'Moithaopi', 'Moithaopi', 'Mupfuni wo Tirhandzela', 'Livolontiya', 'Muḓiṋekedzi', 'Ivolontiya'],
    'Platform Admin': ['Umphathi Wenkundla', 'Umlawuli weQonga', 'Platform-administrateur', 'Molaodi wa Sethala', 'Motsamaisi wa Sethala', 'Motsamaisi wa Sethala', 'Mufambisi wa Pulatifomo', 'Umphatsi Wenkhundla', 'Mulangi wa Tshiteiṱi', 'Umlawuli Wenkundla'],
    'Quick Start — What brings you here?': ['Isiqalo Esisheshayo — Ulethelwa yini lapha?', 'Ukuqala Okukhawulezayo — Uze ngantoni?', 'Vinnige Begin — Wat bring jou hierheen?', 'Thomo ya Ka pela — O tlišwa ke eng mo?', 'Simolola — O tliswa ke eng fa?', 'Qalo e Potlakileng — O tlile ka eng?', 'Masungulo — U lava yini laha?', 'Kucala Lokusheshako — Uletfwa yini lapha?', 'U Thoma nga u Ṱavhanya — Ni ṱoḓani?', 'Ukuthoma Okurhabako — Uze ngani lapha?'],
    'I need help': ['Ngidinga usizo', 'Ndifuna uncedo', 'Ek het hulp nodig', 'Ke nyaka thušo', 'Ke tlhoka thuso', 'Ke hloka thuso', 'Ndzi lava mpfuno', 'Ngidzinga lusito', 'Ndi ṱoḓa thuso', 'Ngitlhoga isizo'],
    'Food, schemes & aid': ['Ukudla, izinhlelo & usizo', 'Ukutya, izikimu & uncedo', 'Kos, skemas & bystand', 'Dijo, mananeo & thušo', 'Dijo, mananeo & thuso', 'Dijo, mananeo & thuso', 'Swakudya, minongonoko & mpfuno', 'Kudla, tinhlelo & lusito', 'Zwiḽiwa, mbekanyo & thuso', 'Ukudla, amahlelo & isizo'],
    'I want to give': ['Ngifuna ukunikela', 'Ndifuna ukunikela', 'Ek wil gee', 'Ke nyaka go fa', 'Ke batla go aba', 'Ke batla ho fana', 'Ndzi lava ku nyikela', 'Ngifuna kunikela', 'Ndi ṱoḓa u ṋea', 'Ngifuna ukunikela'],
    'Donate & pledge': ['Nikela & thembisa', 'Nikela & thembisa', 'Skenk & beloof', 'Neela & tshepiša', 'Aba & solofetsa', 'Fana & tshepisa', 'Nyikela & tshembisa', 'Nikela & thembisa', 'Ṋeani & fhulufhedzisa', 'Nikela & thembisa'],
    'Deliver & support': ['Diliva & siza', 'Thumela & xhasa', 'Lewer af & ondersteun', 'Fiša & thekga', 'Romela & thusa', 'Isa & tshehetsa', 'Rhuma & seketela', 'Diliva & siza', 'Isani & tikedzani', 'Thumela & sekela'],
    'Anti-Scam Identity Verification': ['Ukuqinisekiswa Kobunikazi', 'Ukuqinisekiswa koBuni', 'Anti-Bedrog Identiteitsverifikasie', 'Netefatšo ya Boitsebišo', 'Netefatso ya Boitshupo', 'Netefatso ya Boitsebiso', 'Ku Tiyisisa Vuxokoxoko', 'Kucinisekiswa Kwebunikati', 'Khwaṱhisedzo ya Vhuṋe', 'Ukuqinisekiswa Kobunjalo'],
    'Confirm POPIA Consent to Proceed': ['Qinisekisa Imvume ye-POPIA Ukuze Uqhubeke', 'Qinisekisa Imvume ye-POPIA Ukuqhubeka', 'Bevestig POPIA-toestemming om Voort te Gaan', 'Netefatša Tumelelo ya POPIA go Tšwela Pele', 'Netefatsa Tumelelo ya POPIA go Tswelela', 'Netefatsa Tumello ya POPIA ho Tswela Pele', 'Tiyisisa Mpfumelelo wa POPIA ku Ya Emahlweni', 'Cinisekisa Imvume ye-POPIA Kute Uchubeke', 'Khwaṱhisedzani Thendelo ya POPIA u Bvela Phanḓa', 'Qinisekisa Imvume ye-POPIA Bona Uragele Phambili'],

    // Info Band & Footer
    '01 · COMMUNITY INTELLIGENCE': ['01 · UBUHLAKANI BOMPHAKATHI', '01 · UBULUMKO BOLUNTU', '01 · GEMEENSKAPSINTELLIGENSIE', '01 · BOHLALE BJA SETŠHABA', '01 · KITSO YA SETSHABA', '01 · BOHLALE BA SETJHABA', '01 · VUTLHARI BYA MUGANGA', '01 · BUHLAKANI BEMPHAKATSI', '01 · VHUṰALI HA TSHITSHAVHA', '01 · ILWAZI LOMPHAKATHI'],
    "Built for Africa's Frontline Support Ecosystem": [
      'Yakhelwe Uhlelo Losizo Lwase-Afrika Oluphambili', 'Yakhelwe Inkqubo yoXhaso yase-Afrika', 'Gebou vir Afrika se Voorste Ondersteuningsnetwerk',
      'E Hlametšwe Tshepedišo ya Thušo ya Afrika', 'E Agetswe Tsamaiso ya Thuso ya Afrika', 'E Hahetswe Tsamaiso ya Thuso ya Afrika',
      'Swi Endleriwe Xiyimo xa Mpfuno wa le Afrika', 'Yakhelwe Luhlelo Lwelusito Lwase-Afrika', 'Yo Fhaṱelwa Sisiteme ya Thuso ya Afrika', 'Yakhelwe Ihlelo Lesekelo Le-Afrika',
    ],
    '02 · SMART MATCHING & GEMINI AI': ['02 · UKUFANISA OKUHLAKANIPHILE NE-AI', '02 · UKULUNGELELANISA OKUKRELEKRELE NE-AI', '02 · SLIM PASSING & GEMINI KI', '02 · GO SWANTŠHA KA BOHLALE LE AI', '02 · GO NYALANYA KA BOTLHALE LE AI', '02 · HO KOPANYA KA BOHLALE LE AI', '02 · KU HLANGANISA LO KU TLHARIHEKE NA AI', '02 · KUFANISA LOKUHLAKANIPHILE NE-AI', '02 · U PFANISA NGA VHUṰALI NA AI', '02 · UKUFANISA OKUHLAKANIPHILEKO NE-AI'],
    'Verified Accountability & Live Maps': ['Ukuziphendulela Okuqinisekisiwe & Amamephu Abukhoma', 'Uxanduva Oluqinisekisiweyo & Iimephu', 'Geverifieerde Verantwoordbaarheid & Regstreekse Kaarte', 'Maikarabelo a Netefaditšwego & Mmapa wa Thwii', 'Maikarabelo a a Netefaditsweng & Mmapa', 'Boikarabello bo Netefaditsweng & Dimmapa', 'Vutihlamuleri Lebyi Tiyisisiweke & Mimepe', 'Kutiphendvulela Lokucinisekisiwe & Emamephu', 'Vhuḓifhinduleli ho Khwaṱhisedzwaho & Mmapa', 'Ukuziphendulela Okuqinisekisiweko & Amamephu'],
    '03 · PARTNERSHIPS & CREATOR': ['03 · UBUDLELWANO & UMDALI', '03 · UHLAKULO NOMDALI', '03 · VENNOOTSKAPPE & SKEPPER', '03 · TŠHOMIŠANO & MOHLAMI', '03 · TIRISANO & MOTLHAMI', '03 · TSEBELISANO & MOETSI', '03 · NTIRHISANO & MUENDLI', '03 · BUDLELWANO & UMDALI', '03 · VHUSHAKA & MUSIKI', '03 · UKUBAMBISANA & UMENZI'],
    'Connect With the Creator': ['Xhumana Nomdali', 'Qhagamshelana noMdali', 'Skakel Met die Skepper', 'Ikgokaganye le Mohlami', 'Ikgolaganye le Motlhami', 'Ikopanye le Moetsi', 'Hlangana na Muendli', 'Tsintsana Nemdali', 'Khwamani Musiki', 'Thintana Nomenzi'],
    'Platform & Governance': ['Inkundla Nokuphatha', 'Iqonga noLawulo', 'Platform & Bestuur', 'Sethala & Taolo', 'Sethala le Puso', 'Sethala le Puso', 'Pulatifomo & Vufambisi', 'Inkhundla & Kuphatsa', 'Tshiteiṱi & Vhulangi', 'Inkundla Nokulawula'],
    'About Sisonke Community Network': ['Mayelana neSisonke Community Network', 'Malunga neSisonke Community Network', 'Oor Sisonke Community Network', 'Ka ga Sisonke Community Network', 'Ka ga Sisonke Community Network', 'Ka Sisonke Community Network', 'Mayelana na Sisonke Community Network', 'Mayelana neSisonke Community Network', 'Nga ha Sisonke Community Network', 'Mayelana neSisonke Community Network'],
    'Contact & Partnerships': ['Ukuxhumana & Nobudlelwano', 'Uqhagamshelwano & Uhlakulo', 'Kontak & Vennootskappe', 'Dikgokagano & Tšhomišano', 'Dikgolagano le Tirisano', 'Dikgokahano le Tsebelisano', 'Vuxokoxoko & Ntirhisano', 'Kutsintsana & Budlelwano', 'Vhukwamani & Vhushaka', 'Ukuthintana & Ukubambisana'],
    'POPIA Data Rights': ['Amalungelo Edatha e-POPIA', 'Amalungelo eDatha ye-POPIA', 'POPIA Dataregte', 'Ditokelo tša Datha tša POPIA', 'Ditshwanelo tsa Tshedimosetso tsa POPIA', 'Ditokelo tsa Lintlha tsa POPIA', 'Timfanelo ta Vuxokoxoko ta POPIA', 'Emalungelo Edata e-POPIA', 'Pfanelo dza Data dza POPIA', 'Amalungelo Wedatha we-POPIA'],
    'Privacy & Page Isolation': ['Ubumfihlo & Nokuhlukaniswa Kwamakhasi', 'Ubumfihlo & Ukwahlulwa Kwamaphepha', 'Privaatheid & Bladsy-isolasie', 'Sephiri & Karoganyo ya Matlakala', 'Sephiri le Kgaoganyo ya Ditsebe', 'Lekunutu le Karohanyo ya Maqephe', 'Xihundla & Ku Avanyisiwa ka Matluka', 'Bumfihlo & Kwehlukaniswa Kwemakhasi', 'Tshiphiri & U Fhambanywa ha Masiaṱari', 'Ubumfihlo & Ukuhlukaniswa Kwamakhasi'],
    'Workspaces & Intelligence': ['Izikhala Zomsebenzi & Nobuhlakani', 'Iindawo Zomsebenzi & Ubulumko', 'Werkspasies & Intelligensie', 'Mafelo a Mošomo & Bohlale', 'Mafelo a Tiro le Kitso', 'Dibaka tsa Mosebetsi le Bohlale', 'Tindzhawu ta Ntirho & Vutlhari', 'Tikhala Temsebenti & Buhlakani', 'Zwikhala zwa Mushumo & Vhuṱali', 'Iindawo Zomsebenzi & Ilwazi'],
    'Community Overview': ['Uhlolojikelele Lomphakathi', 'Ushwankathelo Loluntu', 'Gemeenskapsoorsig', 'Kakaretšo ya Setšhaba', 'Kakaretso ya Setshaba', 'Kakaretso ya Setjhaba', 'Nkatsakanyo wa Muganga', 'Luhlolo Lemphakatsi', 'Tsumbedzo ya Tshitshavha', 'Ukubuyekezwa Komphakathi'],
    'My Profile & Activity': ['Iphrofayela Yami & Nomsebenzi', 'Iprofayile Yam & Umsebenzi', 'My Profiel & Aktiwiteit', 'Profaele ya Ka & Mošomo', 'Porofaele ya Me le Tiro', 'Profaele ya Ka le Mosebetsi', 'Phurofayili ya Mina & Ntirho', 'Iphrofayela Yami & Umsebenti', 'Phurofaiḽi Yanga & Mushumo', 'Iphrofayela Yami & Umsebenzi'],
    'Assistance Requests': ['Izicelo Zosizo', 'Izicelo Zoncedo', 'Hulpversoeke', 'Dikgopelo tša Thušo', 'Dikopo tsa Thuso', 'Dikopo tsa Thuso', 'Swikombelo swa Mpfuno', 'Ticelo Telusito', 'Khumbelo dza Thuso', 'Iimbawo Zesizo'],
    'Donations & Tracking': ['Iminikelo & Nokulandelela', 'Iminikelo & Ukulandelela', 'Skenkings & Nasporing', 'Dineelo & Tatedišo', 'Mpho le Tatediso', 'Dineelo le ho Latela', 'Minyikelo & Ku Landzelela', 'Iminikelo & Kulandzelela', 'Mpho & U Tevhela', 'Iminikelo & Ukulandela'],
    'AI Community Intelligence': ['Ubuhlakani Bomphakathi be-AI', 'Ubulumko Boluntu be-AI', 'KI Gemeenskapsintelligensie', 'Bohlale bja Setšhaba bja AI', 'Kitso ya Setshaba ya AI', 'Bohlale ba Setjhaba ba AI', 'Vutlhari bya Muganga bya AI', 'Buhlakani Bemphakatsi be-AI', 'Vhuṱali ha Tshitshavha ha AI', 'Ilwazi Lomphakathi le-AI'],
    'How We Serve Communities': ['Indlela Esisiza Ngayo Imiphakathi', 'Indlela Esilunceda Ngayo Uluntu', 'Hoe Ons Gemeenskappe Dien', 'Ka Moo re Thušago Ditšhaba', 'Ka Moo re Thusang Ditshaba', 'Kamoo re Sebeletsang Ditjhaba', 'Ndlela Leyi Hi Pfunaka Miganga', 'Indlela Lesisita Ngayo Imiphakatsi', 'Nḓila ine ra Shumedza Zwitshavha', 'Indlela Esisiza Ngayo Imiphakathi'],
    'Verified Needs Assessments': ['Ukuhlolwa Kwezidingo Okuqinisekisiwe', 'Uhlolo Lweemfuno Oluqinisekisiweyo', 'Geverifieerde Behoeftebepalings', 'Tlhahlobo ya Dinyakwa ye e Netefaditšwego', 'Tshekatsheko ya Ditlhoko e e Netefaditsweng', 'Tekolo ya Ditlhoko e Netefaditsweng', 'Nxopaxopo wa Swilaveko Lowu Tiyisisiweke', 'Kuhlola Tidzingo Lokucinisekisiwe', 'Ṱhoḓisiso dzo Khwaṱhisedzwaho dza Zwiṱoḓea', 'Ukuhlolwa Kweendingo Okuqinisekisiweko'],
    '6-Stage Delivery Tracking': ['Ukulandelela Ukulethwa Kwezigaba Eziyisi-6', 'Ukulandelela Ukuhanjiswa kweZigaba ezi-6', '6-Fase Afleweringsnasporing', 'Tatedišo ya Kabo ya Dikgato tše 6', 'Tatediso ya Thomelo ya Dikgato tse 6', 'Tatediso ya Thomello ya Mekgahlelo e 6', 'Ku Landzelela Ku Fikisiwa ka Swiyenge swa 6', 'Kulandzelela Kuletsa Kwetigaba Leti-6', 'U Tevhela U Iswa ha Maga a 6', 'Ukulandela Ukulethwa Kweengaba Ezi-6'],
    'Youth Opportunities Hub': ['Isikhungo Samathuba Entsha', 'IZiko laMathuba oLutsha', 'Jeuggeleenthede-sentrum', 'Senthara ya Menyetla ya Bafsa', 'Lefelo la Ditshono tsa Basha', 'Setsi sa Menyetla ya Batjha', 'Ndzhawu ya Mintirho ya Vantshwa', 'Sikhungo Sematfuba Elusha', 'Senthara ya Zwikhala zwa Vhaswa', 'Iziko Lamathuba Welutjha'],
    'Volunteer Skills Network': ['Inethiwekhi Yamakhono Amavolontiya', 'Uthungelwano Lwezakhono Zivolontiya', 'Vrywilliger Vaardigheidsnetwerk', 'Neteweke ya Mabokgoni a Baithaopi', 'Kgokagano ya Bokgoni jwa Baithaopi', 'Marangrang a Tsebo ya Baithaopi', 'Netiweke ya Vutshila bya Vapfuni', 'Inethiwekhi Yemakhono Emavolontiya', 'Nethiweke ya Zwikili zwa Vhaḓiṋekedzi', 'Inethiwekhi Yamakghono Wamavolontiya'],
    'COMMUNITY PRIVACY & PAGE ISOLATION GUARANTEE': [
      'ISIQINISEKISO SOBUMFIHLO BOMPHAKATHI NOKUHLUKANISWA KWAMAKHASI',
      'ISIQINISEKISO SOBUCALA BOLUNTU NOKWAHLULWA KWAMAPHEPHA',
      'GEMEENSKAPSPRIVAATHEID & BLADSY-ISOLASIE WAARBORG',
      'KGONTHIŠIŠO YA SEPHIRI SA SETŠHABA LE KAROGANYO YA MATLAKALA',
      'TIISO YA SEPHIRI SA SETSHABA LE KGAOGANYO YA DITSEBE',
      'TIISO YA LEKUNUTU LA SETJHABA LE KAROHANYO YA MAQEPHE',
      'XITIYISEKISO XA XIHUNDLA XA MUGANGA NA KU AVANYISIWA KA MATLUKA',
      'SICINISEKISO SEMFihlo SEMPHAKATSI NEKWEHLUKANISWA KWEMAKHASI',
      'KHWAṰHISEDZO YA TSHIPHIRI TSHA TSHITSHAVHA NA U FHAMBANYWA',
      'ISIQINISEKISO SOBUMFIHLO BOMPHAKATHI NOKWEHLUKANISWA KWAMAKHASI',
    ],
    '24/7 Community Intelligence · Transparent Resource Distribution': [
      'Ubuhlakani Bomphakathi 24/7 · Ukwabiwa Kwezinsiza Okusobala',
      'Ubulumko Boluntu 24/7 · Ukwabiwa Kwezibonelelo Okuselubala',
      '24/7 Gemeenskapsintelligensie · Deursigtige Hulpbronverspreiding',
      'Bohlale bja Setšhaba 24/7 · Kabo e Bonalago ya Methopo',
      'Kitso ya Setshaba 24/7 · Kabo e e Bonalang ya Dithuso',
      'Bohlale ba Setjhaba 24/7 · Kabo e Pepeneneng ya Disebediswa',
      'Vutlhari bya Muganga 24/7 · Ku Avelana ko Baseka',
      'Buhlakani Bemphakatsi 24/7 · Kwabiwa Lokusobala Kwetinsita',
      'Vhuṱali ha Tshitshavha 24/7 · U Kovhelwa ho Khagala',
      'Ilwazi Lomphakathi 24/7 · Ukwabiwa Okucacileko Kweensetjenziswa',
    ],

    // Workspace Sidebar, Filters & Header
    'Learn · Share · Grow': ['Funda · Yabela · Khula', 'Funda · Yabelana · Khula', 'Leer · Deel · Groei', 'Ithuta · Abelana · Gola', 'Ithuta · Abelana · Gola', 'Ithuta · Abelana · Hola', 'Dyondza · Avelana · Kula', 'Fundza · Yabela · Khula', 'Guda · Kovhelana · Aluwa', 'Funda · Yabelana · Khula'],
    'Switch Active Role': ['Shintsha Indima Esebenzayo', 'Tshintsha Indima Esebenzayo', 'Wissel Aktiewe Rol', 'Fetola Karolo ye e Šomago', 'Fetola Seabe se se Dirang', 'Fetola Karolo e Sebetsang', 'Cinca Ntirho Lowu Tirhaka', 'Gucula Indzima Lesebentako', 'Shandukisani Mushumo', 'Tjhugulula Indima Esebenzako'],
    'Dashboard': ['Ideshibhodi', 'Idashibhodi', 'Paneelbord', 'Tešepoto', 'Boto ya Taolo', 'Dashiboto', 'Daxibodo', 'Ideshibhodi', 'Dashibodo', 'Ideshibhodi'],
    'My Profile & Bio': ['Iphrofayela & Umlando Wami', 'Iprofayile & Imbali Yam', 'My Profiel & Bio', 'Profaele & Histori ya Ka', 'Porofaele & Botshelo jwa Me', 'Profaele & Pale ya Ka', 'Phurofayili & Matimu Ya Mina', 'Iphrofayela & Umlandvo Wami', 'Phurofaiḽi & Ḓivhazwakale', 'Iphrofayela & Umlando Wami'],
    'Schemes Directory': ['Uhla Lwezinhlelo', 'Uluhlu Lwezikimu', 'Skemas-gids', 'Lenaneo la Mananeo', 'Lenaneo la Mananeo', 'Lenaneo la Mananeo', 'Nxaxamelo wa Minongonoko', 'Luhla Lwetinhlelo', 'Mutevhe wa Mbekanyo', 'Irhelo Lamahlelo'],
    'Am I Eligible?': ['Ngiyafaneleka?', 'Ndifanelekile?', 'Kwalifiseer ek?', 'Ke a swanelega?', 'A ke a tshwanela?', 'Na ke a tshwaneleha?', 'Ndza faneleka?', 'Ngiyafaneleka?', 'Ndi a fanelea?', 'Ngiyafaneleka?'],
    'Discover Needs': ['Thola Izidingo', 'Fumana Iimfuno', 'Ontdek Behoeftes', 'Hwetša Dinyakwa', 'Bona Ditlhoko', 'Fumana Ditlhoko', 'Kuma Swilaveko', 'Tfola Tidzingo', 'Wanani Zwiṱoḓea', 'Fumana Iindingo'],
    'Communities & Needs': ['Imiphakathi & Izidingo', 'Uluntu & Iimfuno', 'Gemeenskappe & Behoeftes', 'Ditšhaba & Dinyakwa', 'Ditshaba & Ditlhoko', 'Ditjhaba & Ditlhoko', 'Miganga & Swilaveko', 'Imiphakatsi & Tidzingo', 'Zwitshavha & Zwiṱoḓea', 'Imiphakathi & Iindingo'],
    'Organisations & Hubs': ['Izinhlangano & Izikhungo', 'Imibutho & Amaziko', 'Organisasies & Sentrums', 'Mekgatlo & Diofisi', 'Mekgatlho & Mafelo', 'Mekgatlo & Ditsi', 'Tinhlengeletano & Tihofisi', 'Tinhlangano & Tikhungo', 'Dzangano & Zwikalo', 'Iinhlangano & Amaziko'],
    'Assistance Queue': ['Uluhlu Lwezicelo Zosizo', 'Uluhlu Lwezicelo Zoncedo', 'Hulpversoek-tou', 'Mothaladi wa Dikgopelo', 'Mola wa Dikopo tsa Thuso', 'Mola wa Dikopo tsa Thuso', 'Nxaxamelo wa Swikombelo', 'Luhla Lwetincwadzi Telusito', 'Mutevhe wa Khumbelo', 'Irhelo Leembawo Zesizo'],
    'Donations': ['Iminikelo', 'Iminikelo', 'Skenkings', 'Dineelo', 'Mpho', 'Dineelo', 'Minyikelo', 'Iminikelo', 'Mpho', 'Iminikelo'],
    'Resource Matching': ['Ukufanisa Kwezinsiza', 'Ukulungelelanisa Izibonelelo', 'Hulpbronpassing', 'Go Swantšha Methopo', 'Go Nyalanya Dithuso', 'Ho Kopanya Disebediswa', 'Ku Hlanganisa Switirhisiwa', 'Kufanisa Tinsita', 'U Pfanisa Zwishumiswa', 'Ukufanisa Iinsetjenziswa'],
    'Distributions': ['Ukusatshalaliswa', 'Ukwabiwa', 'Verspreidings', 'Kabo', 'Kabo', 'Kabo', 'Ku Avelana', 'Kusatjalaliswa', 'U Kovhela', 'Ukusatjalaliswa'],
    'Donation Distribution': ['Ukwabiwa Kweminikelo', 'Ukwabiwa Kweminikelo', 'Skenkingsverspreiding', 'Kabo ya Dineelo', 'Kabo ya Mpho', 'Kabo ya Dineelo', 'Ku Avelana ka Minyikelo', 'Kwabiwa Kweminikelo', 'U Kovhelwa ha Mpho', 'Ukwabiwa Kweminikelo'],
    'Opportunities Hub': ['Isikhungo Samathuba', 'IZiko laMathuba', 'Geleenthede-sentrum', 'Senthara ya Menyetla', 'Lefelo la Ditshono', 'Setsi sa Menyetla', 'Ndzhawu ya Mintirho', 'Sikhungo Sematfuba', 'Senthara ya Zwikhala', 'Iziko Lamathuba'],
    'Volunteers & Skills': ['Amavolontiya & Amakhono', 'Amavolontiya & Izakhono', 'Vrywilligers & Vaardighede', 'Baithaopi & Mabokgoni', 'Baithaopi & Bokgoni', 'Baithaopi & Tsebo', 'Vapfuni & Vutshila', 'Emavolontiya & Emakhono', 'Vhaḓiṋekedzi & Zwikili', 'Amavolontiya & Amakghono'],
    'Appeals & Fairness': ['Izikhalazo & Ubulungiswa', 'Izibheno & Ubulungisa', 'Appèlle & Billikheid', 'Boipiletšo & Toka', 'Boikuelo & Tshiamo', 'Boipiletso & Toka', 'Swikombelo swo Pfuxeta & Vululami', 'Tikhalo & Bulungiswa', 'Kumbelo & Vhulamukanyi', 'Iimbawo Zokubuyekeza & Ubulungiswa'],
    'Safety & Protection': ['Ukuphepha & Ukuvikelwa', 'Ukhuseleko & Ukhuselo', 'Veiligheid & Beskerming', 'Polokego & Tšhireletšo', 'Pabalesego & Tshireletso', 'Polokeho & Tshireletso', 'Vuhlayiseki & Nsirhelelo', 'Kuphepha & Kuvikeleka', 'Vhutsireledzi & Tsireledzo', 'Ukuphepha & Ukuvikeleka'],
    'Impact Analytics': ['Izibalo Zomthelela', 'Uhlalutyo Lwempembelelo', 'Impak-analise', 'Dipalopalo tša Khuetšo', 'Dipalopalo tsa Kuetso', 'Dipalopalo tsa Tšusumetso', 'Tinhlayo ta Mbuelo', 'Tibalo Temtselela', 'Mbalombalo dza Mvelelo', 'Iimbalobalo Zomthelela'],
    'Security & Threat Intel': ['Ezokuphepha & Ukusongela', 'Ukhuseleko & Izoyikiso', 'Sekuriteit & Bedreigings', 'Tšhireletšo & Ditšhošetšo', 'Tshireletso & Matshosetsi', 'Tshireletso & Matshosetsi', 'Vuhlayiseki & Tinhlaselo', 'Tekuphepha & Tinsongo', 'Vhutsireledzi & Khombo', 'Ukuphepha & Ukusongela'],
    'AI Intelligence': ['Ubuhlakani be-AI', 'Ubulumko be-AI', 'KI-intelligensie', 'Bohlale bja AI', 'Kitso ya AI', 'Bohlale ba AI', 'Vutlhari bya AI', 'Buhlakani be-AI', 'Vhuṱali ha AI', 'Ilwazi le-AI'],
    'Transparency & Audit': ['Ukungafihli & Ucwaningomabhuku', 'Ukungafihli & Uphicotho', 'Deursigtigheid & Oudit', 'Ponaletšo & Tlhahlobo', 'Ponaletso & Tlhatlhobo', 'Ponaletso & Hlahlobo', 'Ku Baseka & Nxopaxopo', 'Kungafihli & Lucwaningomabhuku', 'Vhungoho & U Ṱola', 'Ukungafihli & Ukuhlolwa'],
    'Settings & Preferences': ['Izilungiselelo & Okuthandwayo', 'Iisetingi & Iinketho', 'Instellings & Voorkeure', 'Dipeakanyo & Dikgetho', 'Dithulaganyo & Dikgetho', 'Ditlhophiso & Dikgetho', 'Malulamisele & Swilaveko', 'Tilungiselelo & Lokutsandvwako', 'Dzisetingi & Zwine na Zwi Funa', 'Izilungiselelo & Okuthandwako'],
    'Active Africa Network': ['Inethiwekhi Esebenzayo e-Afrika', 'Uthungelwano Olusebenzayo e-Afrika', 'Aktiewe Afrika-netwerk', 'Neteweke ye e Šomago ya Afrika', 'Kgokagano ya Afrika e e Dirang', 'Marangrang a Afrika a Sebetsang', 'Netiweke leyi Tirhaka eAfrika', 'Inethiwekhi Lesebentako e-Afrika', 'Nethiweke i Shumaho ya Afrika', 'Inethiwekhi Esebenzako e-Afrika'],
    'Live platform': ['Inkundla ebukhoma', 'Iqonga elisebenzayo', 'Regstreekse platform', 'Sethala se se šomago', 'Sethala se se tshelang', 'Sethala se phelang', 'Pulatifomo leyi tirhaka', 'Inkhundla lephilako', 'Tshiteiṱi tshi shumaho', 'Inkundla ebukhoma'],
    'Sign out': ['Phuma', 'Phuma', 'Teken uit', 'Tšwa', 'Tswa', 'Tswa', 'Huma', 'Phuma', 'Bva', 'Phuma'],

    'Search community, district or country': ['Sesha umphakathi, isifunda noma izwe', 'Khangela uluntu, isithili okanye ilizwe', 'Soek gemeenskap, distrik of land', 'Nyaka setšhaba, selete goba naga', 'Batla setshaba, kgaolo kgotsa lefatshe', 'Batla setjhaba, setereke kapa naha', 'Lava muganga, xifundzha kumbe tiko', 'Sesha umphakatsi, sifundza nome live', 'Ṱoḓani tshitshavha, tshiṱiriki kana shango', 'Funa umphakathi, isifunda namkha inarha'],
    'All Countries': ['Wonke Amazwe', 'Onke Amazwe', 'Alle Lande', 'Dinaga ka Moka', 'Mafatshe Otlhe', 'Dinaha Tsohle', 'Matiko Hinkwawo', 'Onkhe Emave', 'Mashango Oṱhe', 'Zoke Iinarha'],
    'All Urgency Levels': ['Wonke Amazinga Okuphuthuma', 'Onke Amanqanaba Ongxamiseko', 'Alle Dringendheidsvlakke', 'Maemo ka Moka a Tšhoganetšo', 'Maemo Otlhe a Potlako', 'Maemo Ohle a Potlako', 'Swiyimo Hinkwaswo swo Hatlisa', 'Onkhe Emazinga Ekuphutfuma', 'Miimo Yoṱhe ya Tshiṱavhanya', 'Woke Amazinga Wokuphuthuma'],
    'Red · Urgent Food Need': ['Okubomvu · Isidingo Sokudla Esiphuthumayo', 'Obomvu · Imfuno Yokutya Engxamisekileyo', 'Rooi · Dringende Voedselbehoefte', 'Khubedu · Dinyakwa tša Dijo tša Tšhoganetšo', 'Khubidu · Tlhoko e e Potlakileng ya Dijo', 'Khubedu · Tlhoko e Potlakileng ya Dijo', 'Bungani · Swakudya swo Hatlisa', 'Lobovu · Sidzingo Sekudla Lesiphutfumako', 'Tswuku · Ṱhoḓea ya Zwiḽiwa', 'Obomvu · Isidingo Sokudla Esiphuthumako'],
    'Orange · High Clothing Need': ['Owolintshi · Isidingo Sezingubo Esiphezulu', 'Orenji · Imfuno Yempahla Ephezulu', 'Oranje · Hoë Klerebehoefte', 'Namune · Dinyakwa tša Diaparo', 'Namune · Tlhoko ya Diaparo', 'Orentjhe · Tlhoko ya Diaparo', 'Orenji · Swiambalo swa Xihantla', 'Orenji · Sidzingo Setingubo Lesikhulu', 'Orenji · Ṱhoḓea ya Zwiambaro', 'Orenji · Isidingo Sezambatho'],
    'Yellow · Moderate Need': ['Ophuzi · Isidingo Esilinganiselwe', 'Mthubi · Imfuno Ephakathi', 'Geel · Matige Behoefte', 'Serolwana · Dinyakwa tše di Lekanetšego', 'Serolwana · Tlhoko e e Magareng', 'Tshetlha · Tlhoko e Lekaneng', 'Xitshopana · Xilaveko xa le Xikarhi', 'Lophuti · Sidzingo Lesilinganiselwe', 'Ṱaḓa · Ṱhoḓea ya Vhukati', 'Ophuzi · Isidingo Esilinganiselweko'],
    'Green · Recently Supported': ['Okuluhlaza · Kusandakusizwa', 'Luhlaza · Isandula Ukuxhaswa', 'Groen · Onlangs Ondersteun', 'Tala · Tše Thušitšwego Bjale', 'Tala · Tše Thusitsweng Bosheng', 'Tala · Tsa Thuswa Haufinyane', 'Rihlaza · Swi Pfuniweke Sweswinyana', 'Luhlata · Lokwandza Kusitwa', 'Dala · Zwo Thuswa Zwenezwino', 'Okuhlaza · Kusanda Kusizwa'],
    'All Communities': ['Yonke Imiphakathi', 'Lonke Uluntu', 'Alle Gemeenskappe', 'Ditšhaba ka Moka', 'Ditshaba Tsotlhe', 'Ditjhaba Tsohle', 'Miganga Hinkwayo', 'Yonke Imiphakatsi', 'Zwitshavha Zwoṱhe', 'Woke Umphakathi'],
    'Urgent Needs': ['Izidingo Eziphuthumayo', 'Iimfuno Ezingxamisekileyo', 'Dringende Behoeftes', 'Dinyakwa tša Tšhoganetšo', 'Ditlhoko tse di Potlakileng', 'Ditlhoko tse Potlakileng', 'Swilaveko swo Hatlisa', 'Tidzingo Letiphutfumako', 'Zwiṱoḓea zwa Tshiṱavhanya', 'Iindingo Eziphuthumako'],
    'Recently Supported': ['Okusandakusizwa', 'Esandula Ukuxhaswa', 'Onlangs Ondersteun', 'Tše Thušitšwego Bjale', 'Tše Thusitsweng Bosheng', 'Tse Thusitsweng Haufinyane', 'Swi Pfuniweke Sweswinyana', 'Lokwandza Kusitwa', 'Zwo Thuswa Zwenezwino', 'Okusanda Kusizwa'],
    'Request Assistance': ['Cela Usizo', 'Cela Uncedo', 'Vra Bystand', 'Kgopela Thušo', 'Kopa Thuso', 'Kopa Thuso', 'Kombela Mpfuno', 'Cela Lusito', 'Humbelani Thuso', 'Bawa Isizo'],
    'Live Notifications': ['Izaziso Ezibukhoma', 'Izaziso Eziphilayo', 'Regstreekse Kennisgewings', 'Ditsebišo tša Thwii', 'Dikitsiso tsa Nakwana', 'Ditsebiso tsa Hona Jwale', 'Switiviso swa Sweswi', 'Tatisiso Letiphilako', 'Nḓivhadzo dza Zwino', 'Iinthuthuko Ezibukhoma'],
    'Mark all read': ['Maka konke njengokufundiwe', 'Phawula zonke njengezifundiweyo', 'Merk alles as gelees', 'Swaya tšohle bjalo ka tše di badilwego', 'Tshwaya tsotlhe di badilwe', 'Tshwaya tsohle di badilwe', 'Fungha hinkwaswo swi hlayiwile', 'Maka konkhe njengekufundziwe', 'Swayani zwoṱhe zwo vhalwa', 'Tshwaya zoke njengezifundiweko'],
    'Community Intelligence Overview': ['Uhlolojikelele Lobuhlakani Bomphakathi', 'Ushwankathelo Lobulumko Boluntu', 'Oorsig van Gemeenskapsintelligensie', 'Kakaretšo ya Bohlale bja Setšhaba', 'Kakaretso ya Kitso ya Setshaba', 'Kakaretso ya Bohlale ba Setjhaba', 'Nkatsakanyo wa Vutlhari bya Muganga', 'Luhlolo Lwebuhlakani Bemphakatsi', 'Tsumbedzo ya Vhuṱali ha Tshitshavha', 'Ukubuyekezwa Kwelwazi Lomphakathi'],

    // Map Panel
    'Interactive JS Geo-Intelligence': ['Ubuhlakani Bemephu Obusebenzayo', 'Ubulumko beMephu obusebenzayo', 'Interaktiewe Geo-intelligensie', 'Mmapa wa Bohlale', 'Mmapa wa Kitso', 'Mmapa wa Bohlale', 'Mimepe ya Vutlhari', 'Buhlakani Bemephu', 'Mmapa wa Vhuṱali', 'Ilwazi Lemephu'],
    'Africa Relief & Hub Map': ['Imephu Yosizo Nezikhungo e-Afrika', 'IMephu yoNcedo neZiko e-Afrika', 'Afrika Hulp- & Sentrumkaart', 'Mmapa wa Thušo wa Afrika', 'Mmapa wa Thuso wa Afrika', 'Mmapa wa Thuso wa Afrika', 'Mmepe wa Mpfuno wa Afrika', 'Imephu Yelusito Netikhungo e-Afrika', 'Mmapa wa Thuso wa Afrika', 'Imephu Yesizo Neenziko e-Afrika'],
    'Approx. pins · No PII': ['Izikhonkwane ezilinganiselwe · Akukho PII', 'Iphini ezilinganiselweyo · Akukho PII', 'Benaderde penne · Geen PII', 'Dipini tša kgaufsi · Ga go na PII', 'Dipini tse di gaufi · Ga go na PII', 'Dipini tse haufi · Ha ho PII', 'Swipini swa le kusuhi · Ku hava PII', 'Tikhonkwane letilinganiselwe · Akukho PII', 'Phini dza tsini · A hu na PII', 'Iinthukulo ezilinganiselweko · Akukho PII'],
    'Identify city, ward, town, or hub...': ['Khomba idolobha, iwadi noma isikhungo...', 'Chonga isixeko, iwadi okanye iziko...', 'Identifiseer stad, wyk, dorp of sentrum...', 'Hwetša toropo, wate goba senthara...', 'Lemoga toropo, wate kgotsa lefelo...', 'Hlwaya toropo, wate kapa setsi...', 'Komba doroba, wadi kumbe hofisi...', 'Khomba lidolobha, liwadi nome sikhungo...', 'Topodzani ḓorobo, wadi kana senthara...', 'Khomba idorobha, iwadi namkha iziko...'],
    'Near Me': ['Eduze Kwami', 'Kufuphi Nam', 'Naby My', 'Kgauswi le Nna', 'Gaufi le Nna', 'Haufi le Nna', 'Ekusuhi Na Mina', 'Edvute Nami', 'Tsini na Nṋe', 'Eduze Kwami'],
    'Any distance': ['Noma yiliphi ibanga', 'Nawuphi na umgama', 'Enige afstand', 'Sekgala sefe goba sefe', 'Sekgala sengwe le sengwe', 'Bohole bofe kapa bofe', 'Mpfhuka wun’wana na wun’wana', 'Nobe nguliphi libanga', 'Vhukule vhuṅwe na vhuṅwe', 'Nanyana ngiliphi ibanga'],
    'All Layers': ['Zonke Izingqimba', 'Zonke Iileya', 'Alle Lae', 'Mekgwa ka Moka', 'Mekgwa Yotlhe', 'Dikarolo Tsohle', 'Swiavelo Hinkwaswo', 'Tonkhe Tingucuko', 'Zwikhethekanyo Zwoṱhe', 'Zoke Iingaba'],
    'Communities': ['Imiphakathi', 'Uluntu', 'Gemeenskappe', 'Ditšhaba', 'Ditshaba', 'Ditjhaba', 'Miganga', 'Imiphakatsi', 'Zwitshavha', 'Imiphakathi'],
    'Verified NGOs': ['Ama-NGO Aqinisekisiwe', 'Ii-NGO eziQinisekisiweyo', 'Geverifieerde NRO’s', 'Mekgatlo ye e Netefaditšwego', 'Mekgatlho e e Netefaditsweng', 'Mekgatlo e Netefaditsweng', 'Ti-NGO leti Tiyisisiweke', 'Ema-NGO Lacinisekisiwe', 'Dzangano dzo Khwaṱhisedzwaho', 'Ama-NGO Aqinisekisiweko'],
    'Drop-off Points': ['Izindawo Zokushiya', 'Iindawo Zokushiya', 'Aflaaipunte', 'Mafelo a go Tlogela', 'Mafelo a go Tlogela', 'Dibaka tsa ho Siya', 'Tindzhawu to Siya', 'Tindzawo Tekushiya', 'Fhethu ha u Sia', 'Iindawo Zokutjhiya'],
    'Dist. Depots': ['Izindawo Zokusabalalisa', 'Iindawo Zokuhambisa', 'Verspreidingsdepots', 'Mafelo a Kabo', 'Mafelo a Kabo', 'Dibaka tsa Kabo', 'Tindzhawu to Avela', 'Tindzawo Tekusabalalisa', 'Zwikalo zwa u Kovhela', 'Iindawo Zokusabalalisa'],
    'Tip: Click anywhere on the map to identify the place & nearest verified relief hub.': [
      'Ithiphu: Chofoza noma kuphi emephini ukuze ukhombe indawo nesikhungo sosizo esiseduze.',
      'Icebiso: Cofa naphi na emephini ukuchonga indawo neziko loncedo elikufuphi.',
      'Wenk: Klik enige plek op die kaart om die plek en naaste geverifieerde hulpsentrum te identifiseer.',
      'Keletšo: Kgotla kae goba kae mmapeng go hwetša lefelo le senthara ya thušo ya kgauswi.',
      'Kgakololo: Tobetsa gongwe le gongwe mo mmapeng go bona lefelo le setheo sa thuso se se gaufi.',
      'Keletso: Tobetsa kae kapa kae mmapeng ho fumana sebaka le setsi sa thuso se haufi.',
      'Xitsundzuxo: Tshikinya kun’wana na kun’wana eka mmepe ku kuma ndzhawu na hofisi ya le kusuhi.',
      'Lisu: Cofa nome kuphi emephini kute ukhombe indzawo nesikhungo selusito lesedvute.',
      'Tsivhudzo: Puṱedzani fhethu huṅwe na huṅwe kha mmapa u itela u topodza senthara ya tsini.',
      'Isiluleko: Gandelela nanyana kukuphi emephini bona ukhombe indawo neziko lesizo eliseduze.',
    ],
    'Select a community or organisation pin to inspect aggregated needs, distance, and drop-off details.': [
      'Khetha isikhonkwane somphakathi noma inhlangano ukuze uhlole izidingo, ibanga, nemininingwane yokushiya.',
      'Khetha iphini yoluntu okanye yombutho ukuhlola iimfuno, umgama neenkcukacha zokushiya.',
      'Kies ’n gemeenskaps- of organisasiepen om saamgevoegde behoeftes, afstand en aflaaibesonderhede te sien.',
      'Kgetha pini ya setšhaba goba mokgatlo go lekola dinyakwa, sekgala le dintlha tša go tlogela.',
      'Tlhopha pini ya setshaba kgotsa mokgatlho go sekaseka ditlhoko, sekgala le dintlha.',
      'Kgetha pini ya setjhaba kapa mokgatlo ho hlahloba ditlhoko, bohole le dintlha.',
      'Hlawula xipini xa muganga kumbe nhlengeletano ku kambela swilaveko na mpfhuka.',
      'Khetsa sikhonkwane semphakatsi nome inhlangano kute uhlole tidzingo, libanga nemininingwane.',
      'Nangani phini ya tshitshavha kana dzangano u itela u ṱola zwiṱoḓea na vhukule.',
      'Khetha ithukulo yomphakathi namkha yenhlangano bona uhlole iindingo nebanga.',
    ],
    'Urgent food': ['Ukudla okuphuthumayo', 'Ukutya okungxamisekileyo', 'Dringende kos', 'Dijo tša tšhoganetšo', 'Dijo tse di potlakileng', 'Dijo tse potlakileng', 'Swakudya swo hatlisa', 'Kudla lokuphutfumako', 'Zwiḽiwa zwa tshiṱavhanya', 'Ukudla okuphuthumako'],
    'High clothing': ['Izingubo ezidingeka kakhulu', 'Impahla efuneka kakhulu', 'Hoë klerebehoefte', 'Diaparo tša bohlokwa', 'Tlhoko e kgolo ya diaparo', 'Tlhoko e kgolo ya diaparo', 'Swiambalo swo hatlisa', 'Tingubo letidzingeka kakhulu', 'Zwiambaro zwi ṱoḓeaho nga maanda', 'Izambatho ezifuneka khulu'],
    'Moderate need': ['Isidingo esilinganiselwe', 'Imfuno ephakathi', 'Matige behoefte', 'Dinyakwa tše di lekanetšego', 'Tlhoko e e magareng', 'Tlhoko e lekaneng', 'Xilaveko xa le xikarhi', 'Sidzingo lesilinganiselwe', 'Ṱhoḓea ya vhukati', 'Isidingo esilinganiselweko'],
    'Supported': ['Kusiziwe', 'Kuxhasiwe', 'Ondersteun', 'Go thušitšwe', 'Go thusitswe', 'Ho thusitswe', 'Swi pfuniwile', 'Kusitiwe', 'Zwo thuswa', 'Kusiziwe'],
    'Verified NGO / Hub': ['I-NGO / Isikhungo Esiqinisekisiwe', 'I-NGO / Iziko Eliqinisekisiweyo', 'Geverifieerde NRO / Sentrum', 'Mokgatlo wo o Netefaditšwego', 'Mokgatlho o o Netefaditsweng', 'Mokgatlo o Netefaditsweng', 'NGO leyi Tiyisisiweke', 'I-NGO / Sikhungo Lesicinisekisiwe', 'NGO yo Khwaṱhisedzwaho', 'I-NGO / Iziko Eliqinisekisiweko'],
    'Drop-off / Depot': ['Indawo Yokushiya / Idipho', 'Indawo Yokushiya / Idipho', 'Aflaaipunt / Depot', 'Lefelo la go Tlogela / Dipho', 'Lefelo la go Tlogela / Dipho', 'Sebaka sa ho Siya / Dipho', 'Ndzhawu yo Siya / Dipho', 'Indzawo Yekushiya / Idipho', 'Fhethu ha u Sia / Dipho', 'Indawo Yokutjhiya / Idipho'],
    'Together We Build Stronger Communities': ['Ngokubambisana Sakha Imiphakathi Enamandla', 'Kunye Sakha Uluntu Olomeleleyo', 'Saam Bou Ons Sterker Gemeenskappe', 'Mmogo Re Aga Ditšhaba tše Maatla', 'Mmogo Re Aga Ditshaba tse di Nonofileng', 'Mmoho Re Haha Ditjhaba tse Matla', 'Kun’we Hi Aka Miganga Leyi Tiyeke', 'Ngekubambisana Sakha Imiphakatsi Lenemandla', 'Roṱhe Ri Fhaṱa Zwitshavha Zwi re na Maanḓa', 'Ngokuhlanganyela Sakha Imiphakathi Enamandla'],

    // Overview KPIs, Headings, Subheadings & View Headers
    'Registered communities': ['Imiphakathi ebhalisiwe', 'Uluntu olubhalisiweyo', 'Geregistreerde gemeenskappe', 'Ditšhaba tše di ngwadišitšwego', 'Ditshaba tse di kwadisitsweng', 'Ditjhaba tse ngodisitsweng', 'Miganga leyi tsarisiweke', 'Imiphakatsi lebhalisiwe', 'Zwitshavha zwo ṅwaliswaho', 'Imiphakathi etlolisiweko'],
    'Households needing support': ['Imindeni edinga usizo', 'Amakhaya afuna uncedo', 'Huishoudings wat hulp nodig het', 'Malapa a a nyakago thušo', 'Malapa a a tlhokang thuso', 'Malapa a hlokang thuso', 'Miti leyi lavaka mpfuno', 'Imindeni ledzinga lusito', 'Miṱa i ṱoḓaho thuso', 'Imindeni etlhoga isizo'],
    'Verified food parcels ready': ['Amaphasela okudla aqinisekisiwe alungele', 'Iipasile zokutya eziqinisekisiweyo zilungile', 'Geverifieerde kospakkies gereed', 'Diphasela tša dijo tše di netefaditšwego di lokile', 'Diphasela tsa dijo tse di netefaditsweng di siame', 'Diphasela tsa dijo tse netefaditsweng di lokile', 'Swiphasela swa swakudya leswi tiyisisiweke swi lunghekile', 'Emaphasela ekudla lacinisekisiwe alungele', 'Phasela dza zwiḽiwa dzo khwaṱhisedzwaho dzo luga', 'Iphasela zokudla eziqinisekisiweko zilungele'],
    'Remaining parcel shortage': ['Ukushoda kwamaphasela okusele', 'Ukunqongophala kweepasile ezishiyekileyo', 'Oorblywende pakkietekort', 'Tlhokego ya diphasela ye e šetšego', 'Tlhaelo ya diphasela e e setseng', 'Khaello ya diphasela e setseng', 'Ku pfumaleka ka swiphasela leswi saleke', 'Kushoda kwemaphasela lokusele', 'Ṱhahelelo ya phasela yo salaho', 'Ukutlhayela kwamaphasela okuseleko'],
    'My Isolated Personal Workspace': ['Isikhala Sami Somsebenzi Esihlukanisiwe', 'Indawo Yam Yomsebenzi Eyahluliweyo', 'My Geïsoleerde Persoonlike Werkspasie', 'Lefelo la Ka la Mošomo le le Aroganego', 'Lefelo la Me la Tiro le le Kgaogantsweng', 'Sebaka sa Ka sa Mosebetsi se Arohaneng', 'Ndzhawu ya Mina ya Ntirho leyi Avanyisiweke', 'Sikhala Sami Semsebenti Lesehlukanisiwe', 'Tshikhala Tshanga tsha Mushumo tsho Fhambanywaho', 'Indawo Yami Yomsebenzi Ehlukanisiweko'],
    'Open My Profile & Verification': ['Vula Iphrofayela & Ukuqinisekiswa', 'Vula Iprofayile & Uqinisekiso', 'Open My Profiel & Verifikasie', 'Bula Profaele & Netefatšo', 'Bula Porofaele & Netefatso', 'Bula Profaele & Netefatso', 'Pfula Phurofayili & Ku Tiyisisa', 'Vula Iphrofayela & Kucinisekiswa', 'Vulani Phurofaiḽi & Khwaṱhisedzo', 'Vula Iphrofayela & Ukuqinisekiswa'],
    'Priority Resource Matching Recommendation': ['Izincomo Zokufanisa Izinsiza Ezibalulekile', 'Iingcebiso Zokudibanisa Izibonelelo', 'Prioriteit Hulpbronpassing-aanbeveling', 'Keletšo ya go Swantšha Methopo', 'Kgakololo ya go Nyalanya Dithuso', 'Keletso ya ho Kopanya Disebediswa', 'Switsundzuxo swo Hlanganisa Switirhisiwa', 'Tincomo Tekufanisa Tinsita', 'Nyeletshedzo ya u Pfanisa Zwishumiswa', 'Iincomo Zokufanisa Iinsetjenziswa'],
    'Explainable matching · Coordinator review required before allocation': [
      'Ukufanisa okuchazekayo · Kudingeka ukubuyekezwa komxhumanisi ngaphambi kokwabiwa',
      'Ukulungelelanisa okuchazekayo · Uphononongo luyafuneka ngaphambi kokwabiwa',
      'Verklaarbare passing · Koördineerder-oorsig benodig voor toekenning',
      'Go swantšha mo go hlalošegago · Tlhahlobo ya molaodi e a nyakega pele ga kabo',
      'Go nyalanya go go tlhaloganyesegang · Tshekatsheko e a tlhokega pele ga kabo',
      'Ho kopanya ho hlalosang · Tshekatsheko ya mohokahanyi e hlokahala pele ho kabo',
      'Ku hlanganisa loku hlamuselekaka · Ku laviwa ku kambisisiwa emahlweni ka ku avela',
      'Kufanisa lokuchazekako · Kuhlolo kuyadzingeka ngembili kwekwabiwa',
      'U pfanisa hu ṱalutshedzeaho · U ṱoliwa hu a ṱoḓea phanḓa ha u kovhela',
      'Ukufanisa okucacako · Ukubuyekezwa kuyatlhogeka ngaphambi kokwabiwa',
    ],
    'Review Match': ['Buyekeza Ukufanisa', 'Phonononga Ukulungelelanisa', 'Hersien Passing', 'Hlahloba Tswantšho', 'Sekaseka Nyalanyo', 'Hlahloba Kopano', 'Kambisisa Ku Hlanganisa', 'Hlola Kufanisa', 'Ṱolani U Pfanisa', 'Buyekeza Ukufanisa'],
    'Inspect on map': ['Hlola emephini', 'Hlola emephini', 'Inspekteer op kaart', 'Lekola mmapeng', 'Tlhola mo mmapeng', 'Hlahloba mmapeng', 'Kambela eka mmepe', 'Hlola emephini', 'Ṱolani kha mmapa', 'Hlola emephini'],
    'Urgent food need': ['Isidingo sokudla esiphuthumayo', 'Imfuno yokutya engxamisekileyo', 'Dringende voedselbehoefte', 'Tlhokego ya dijo ya tšhoganetšo', 'Tlhoko ya dijo e e potlakileng', 'Tlhoko ya dijo e potlakileng', 'Swakudya swo hatlisa', 'Sidzingo sekudla lesiphutfumako', 'Ṱhoḓea ya zwiḽiwa ya tshiṱavhanya', 'Isidingo sokudla esiphuthumako'],
    'High clothing need': ['Isidingo sezingubo esiphezulu', 'Imfuno yempahla ephezulu', 'Hoë klerebehoefte', 'Tlhokego e kgolo ya diaparo', 'Tlhoko e kgolo ya diaparo', 'Tlhoko e kgolo ya diaparo', 'Swiambalo swo hatlisa', 'Sidzingo setingubo lesikhulu', 'Ṱhoḓea khulwane ya zwiambaro', 'Isidingo sezambatho esikhulu'],
    'Moderate need': ['Isidingo esilinganiselwe', 'Imfuno ephakathi', 'Matige behoefte', 'Tlhokego e lekanetšego', 'Tlhoko e e magareng', 'Tlhoko e lekaneng', 'Xilaveko xa le xikarhi', 'Sidzingo lesilinganiselwe', 'Ṱhoḓea ya vhukati', 'Isidingo esilinganiselweko'],
    'Recently supported': ['Kusandakusizwa', 'Isandula ukuxhaswa', 'Onlangs ondersteun', 'Go thušitšwe bjale', 'Go thusitswe bosheng', 'Ho thusitswe haufinyane', 'Swi pfuniwile sweswinyana', 'Kusandza kusitwa', 'Zwo thuswa zwenezwino', 'Kusanda kusizwa'],
    '4 Verified Roles · POPIA Protected': ['Izindima Ezi-4 Eziqinisekisiwe · POPIA', 'Iindima ezi-4 eziQinisekisiweyo · POPIA', '4 Geverifieerde Rolle · POPIA Beskerm', 'Mešomo e 4 ye e Netefaditšwego · POPIA', 'Ditiro tse 4 tse di Netefaditsweng · POPIA', 'Mesebetsi e 4 e Netefaditsweng · POPIA', 'Mintirho ya 4 leyi Tiyisisiweke · POPIA', 'Tindzima Leti-4 Leticinisekisiwe · POPIA', 'Mishumo ya 4 yo Khwaṱhisedzwaho · POPIA', 'Iindima Ezi-4 Eziqinisekisiweko · POPIA'],
    'Where Community Help Went (Aggregated · Zero Personal Details)': [
      'Lapho Usizo Lomphakathi Luye Khona (Akukho Mnininingwane Yomuntu)',
      'Apho Uncedo Loluntu Luye Khona (Akukho Nkcukacha Zomntu)',
      'Waar Gemeenskapshulp Gegaan Het (Geen Persoonlike Besonderhede)',
      'Moo Thušo ya Setšhaba e Ilego Gona (Ga go na Dintlha tša Motho)',
      'Kwa Thuso ya Setshaba e Ileng Teng (Ga go na Tshedimosetso ya Motho)',
      'Moo Thuso ya Setjhaba e Ileng Teng (Ha ho Ditaba tsa Motho)',
      'Laha Mpfuno wa Muganga Wu Yeke Kona (Ku Hava Vuxokoxoko bya Munhu)',
      'Lapho Lusito Lemphakatsi Luye Khona (Akukho Mininingwane)',
      'Hune Thuso ya Tshitshavha ya Ya Hone (A hu na Zwidodombedzwa)',
      'Lapho Isizo Lomphakathi Liye Khona (Akukho Mininingwana)',
    ],

    // Schemes, Eligibility, Appeals, D3 & Settings
    'Verified Schemes & Opportunities Directory': ['Uhla Lwezinhlelo Namathuba Aqinisekisiwe', 'Uluhlu Lwezikimu Namathuba Aqinisekisiweyo', 'Geverifieerde Skemas & Geleenthede-gids', 'Lenaneo la Mananeo a Netefaditšwego', 'Lenaneo la Mananeo a a Netefaditsweng', 'Lenaneo la Mananeo a Netefaditsweng', 'Nxaxamelo wa Minongonoko leyi Tiyisisiweke', 'Luhla Lwetinhlelo Leticinisekisiwe', 'Mutevhe wa Mbekanyo dzo Khwaṱhisedzwaho', 'Irhelo Lamahlelo Aqinisekisiweko'],
    'Official SASSA grants, NSFAS bursaries, YES & SETA learnerships, NYDA/SEDA business grants, school feeding, and municipal free basic services. Save items for offline access.': [
      'Izibonelelo ezisemthethweni ze-SASSA, imifundaze ye-NSFAS, izinhlelo ze-YES ne-SETA, izibonelelo zebhizinisi ze-NYDA/SEDA nokunye. Gcina okokusebenzisa ngaphandle kwe-inthanethi.',
      'Izibonelelo ezisemthethweni ze-SASSA, iibhasari ze-NSFAS, iiprogram ze-YES ne-SETA, izibonelelo ze-NYDA/SEDA nokunye. Gcina ukuze ujonge ngaphandle kwe-intanethi.',
      'Amptelike SASSA-toelaes, NSFAS-beurse, YES & SETA-leerlingskappe, NYDA/SEDA-besigheidstoelaes, skoolvoeding en munisipale dienste. Stoor vir vanlyn toegang.',
      'Thuša ya SASSA, dipasari tša NSFAS, mananeo a YES le SETA, thušo ya kgwebo ya NYDA/SEDA le ditirelo tša mmasepala. Boloka gore o kgone go šomiša ntle le inthanete.',
      'Dithuso tsa SASSA, dipasari tsa NSFAS, mananeo a YES le SETA, dithuso tsa kgwebo tsa NYDA/SEDA le ditirelo tsa mmasepala. Boloka go dirisa kwantle ga inthanete.',
      'Dithuso tsa SASSA, dibasari tsa NSFAS, mananeo a YES le SETA, dithuso tsa kgwebo tsa NYDA/SEDA le ditshebeletso tsa masepala. Boloka bakeng sa ho sebedisa ntle le inthanete.',
      'Mali ya SASSA, tibhasari ta NSFAS, minongonoko ya YES na SETA, mali ya mabindzu ya NYDA/SEDA na vukorhokeri bya masipala.',
      'Tibonelelo letisemtsetfweni te-SASSA, imifundzate ye-NSFAS, tinhlelo te-YES ne-SETA, netebhizinisi te-NYDA/SEDA. Gcina kute usebentise ngaphandle kwe-inthanethi.',
      'Mphiwa dza SASSA, basari dza NSFAS, mbekanyo dza YES na SETA, thuso ya mabindu ya NYDA/SEDA na tshumelo dza masipala.',
      'Izibonelelo ezisemthethweni ze-SASSA, imifundaze ye-NSFAS, amahlelo we-YES ne-SETA, izibonelelo zebhizinisi ze-NYDA/SEDA nokhunye.',
    ],
    'Am I Eligible? Checker': ['Hlola Ukufaneleka', 'Jonga Ukufaneleka', 'Kwalifiseer Ek?-toetser', 'Tekolo ya go Swanelega', 'Tshekatsheko ya Tshwanelo', 'Tekolo ya ho Tshwaneleha', 'Ku Kambela Ku Faneleka', 'Hlola Kufaneleka', 'Ṱolani U Fanelea', 'Hlola Ukufaneleka'],
    'Am I Eligible? — Quick Scheme Checker': ['Ngiyafaneleka? — Ukuhlolwa Okusheshayo', 'Ndifanelekile? — Uhlolo Olukhawulezayo', 'Kwalifiseer Ek? — Vinnige Skema-toetser', 'Ke a Swanelega? — Tekolo ya Ka pela', 'A Ke a Tshwanela? — Tshekatsheko', 'Na Ke a Tshwaneleha? — Tekolo', 'Ndza Faneleka? — Ku Kambela', 'Ngiyafaneleka? — Kuhlolwa Lokusheshako', 'Ndi a Fanelea? — U Ṱola', 'Ngiyafaneleka? — Ukuhlolwa Okurhabako'],
    'All Schemes': ['Zonke Izinhlelo', 'Zonke Izikimu', 'Alle Skemas', 'Mananeo ka Moka', 'Mananeo Otlhe', 'Mananeo Ohle', 'Minongonoko Hinkwayo', 'Tonkhe Tinhlelo', 'Mbekanyo Dzoṱhe', 'Woke Amahlelo'],
    'Food & Grants': ['Ukudla & Izibonelelo', 'Ukutya & Izibonelelo', 'Kos & Toelaes', 'Dijo & Thušo', 'Dijo & Dithuso', 'Dijo & Dithuso', 'Swakudya & Mali', 'Kudla & Tibonelelo', 'Zwiḽiwa & Mphiwa', 'Ukudla & Izibonelelo'],
    'Education': ['Imfundo', 'Imfundo', 'Onderwys', 'Thuto', 'Thuto', 'Thuto', 'Dyondzo', 'Imfundvo', 'Pfunzo', 'Ifundo'],
    'Work & Learnerships': ['Umsebenzi & Ukufunda', 'Umsebenzi & Uqeqesho', 'Werk & Leerlingskappe', 'Mošomo & Thuto', 'Tiro & Katiso', 'Mosebetsi & Koetliso', 'Ntirho & Vuleteri', 'Umsebenti & Kuceceshwa', 'Mushumo & U Gudiswa', 'Umsebenzi & Ukufunda'],
    'Business (NYDA/SEDA)': ['Ibhizinisi (NYDA/SEDA)', 'Ishishini (NYDA/SEDA)', 'Besigheid (NYDA/SEDA)', 'Kgwebo (NYDA/SEDA)', 'Kgwebo (NYDA/SEDA)', 'Kgwebo (NYDA/SEDA)', 'Bindzu (NYDA/SEDA)', 'Libhizinisi (NYDA/SEDA)', 'Bindu (NYDA/SEDA)', 'Ibhizinisi (NYDA/SEDA)'],
    'Municipal & Other': ['Masipala & Okunye', 'UMasipala & Okunye', 'Munisipaal & Ander', 'Mmasepala & Tše Dingwe', 'Mmasepala & Tse Dingwe', 'Masepala & Tse Ding', 'Masipala & Swin’wana', 'Masipala & Lokunye', 'Masipala & Zwiṅwe', 'Masipala & Okhunye'],
    'Saved Offline': ['Kugcinwe Ngaphandle Kwe-inthanethi', 'Igcinwe Ngaphandle Kwe-intanethi', 'Vanlyn Gestoor', 'Bolokilwe Ntle le Inthanete', 'Bolokilwe Kwantle ga Inthanete', 'Bolokilwe Ntle le Inthanete', 'Hlayisiwile Handle ka Inthanete', 'Kugcinwe Ngaphandle Kwe-inthanethi', 'Zwo Vhulungwa', 'Kubekiwe Ngaphandle Kwe-inthanethi'],
    'Save Offline': ['Gcina Ngaphandle Kwe-inthanethi', 'Gcina Ngaphandle Kwe-intanethi', 'Stoor Vanlyn', 'Boloka Ntle le Inthanete', 'Boloka Kwantle ga Inthanete', 'Boloka Ntle le Inthanete', 'Hlayisa Handle ka Inthanete', 'Gcina Ngaphandle Kwe-inthanethi', 'Vhulungani', 'Beka Ngaphandle Kwe-inthanethi'],
    'Official Website': ['Iwebhusayithi Esemthethweni', 'Iwebhusayithi Esemthethweni', 'Amptelike Webwerf', 'Webosaete ya Semmušo', 'Webosaete ya Semmuso', 'Webosaete ya Semmuso', 'Websayiti ya Ximfumo', 'Iwebhusayithi Lesemtsetfweni', 'Webusaithi ya Tshiimiswa', 'Iwebhusayithi Esemthethweni'],
    'Report Fake': ['Bika Inkohliso', 'Xela Ubuqhetseba', 'Rapporteer Bedrog', 'Bega Bomenetša', 'Bega Bomenetsa', 'Tlaleha Bomenetsa', 'Bika Vuxisi', 'Bika Inkohliso', 'Vhigani Vhukwila', 'Bika Ukukhwabanisa'],
    'Search': ['Sesha', 'Khangela', 'Soek', 'Nyaka', 'Batla', 'Batla', 'Lava', 'Sesha', 'Ṱoḓani', 'Funa'],
    'Your Age (years)': ['Iminyaka Yakho', 'Iminyaka Yakho', 'Jou Ouderdom (jare)', 'Mengwaga ya Gago', 'Dingwaga tsa Gago', 'Dilemo tsa Hao', 'Malembe ya Wena', 'Iminyaka Yakho', 'Miṅwaha yaṋu', 'Iminyaka Yakho'],
    'Monthly Household Income (ZAR)': ['Umholo Wenyanga Womndeni (ZAR)', 'Ingeniso Yekhaya Yenyanga (ZAR)', 'Maandelikse Huishoudelike Inkomste (ZAR)', 'Letseno la Kgwedi la Lapa (ZAR)', 'Lotseno lwa Kgwedi lwa Lolwapa (ZAR)', 'Lekeno la Kgwedi la Lelapa (ZAR)', 'Muholo wa N’hweti wa Muti (ZAR)', 'Umholo Wenyanga Welikhaya (ZAR)', 'Mbuelo ya Ṅwedzi ya Muṱa (ZAR)', 'Ingeniso Yenyanga Yekhaya (ZAR)'],
    'Employment Status': ['Isimo Somsebenzi', 'Isimo Somsebenzi', 'Indiensnemingstatus', 'Maemo a Mošomo', 'Maemo a Tiro', 'Boemo ba Mosebetsi', 'Xiyimo xa Ntirho', 'Simo Semsebenti', 'Tshiimo tsha Mushumo', 'Ubujamo Bomsebenzi'],
    'Children / Dependants in Care': ['Izingane / Abondliwa', 'Abantwana / Abaxhomekekileyo', 'Kinders / Afhanklikes in Sorg', 'Bana / Bao ba Hlokomelwago', 'Bana / Ba ba Tlhokomelwang', 'Bana / Ba Hlokomeloang', 'Vana / Lava Hlayisiwaka', 'Bantfwana / Labondliwako', 'Vhana / Vhane vha Ṱhogomelwa', 'Abantwana / Abondliwako'],
    'Province': ['Isifundazwe', 'Iphondo', 'Provinsie', 'Profense', 'Porofense', 'Profense', 'Xifundzha', 'Sifundza', 'Vundu', 'Isifunda'],
    'Check Matching Schemes': ['Hlola Izinhlelo Ezifanayo', 'Jonga Izikimu Ezifanayo', 'Toets Passende Skemas', 'Lekola Mananeo a a Swanago', 'Tlhola Mananeo a a Nyalanang', 'Hlahloba Mananeo a Tsamaelanang', 'Kambela Minongonoko leyi Fananaka', 'Hlola Tinhlelo Letifanako', 'Ṱolani Mbekanyo dzi Elanaho', 'Hlola Amahlelo Afanako'],
    'Fairness, Priority Formula & Appeals': ['Ubulungiswa, Indlela Yokubeka Phambili & Izikhalazo', 'Ubulungisa, Umgaqo & Izibheno', 'Billikheid, Prioriteitsformule & Appèlle', 'Toka, Mokgwa wa Pele & Boipiletšo', 'Tshiamo, Mokgwa & Boikuelo', 'Toka, Mokgwa & Boipiletso', 'Vululami & Swikombelo swo Pfuxeta', 'Bulungiswa & Tikhalo', 'Vhulamukanyi & Kumbelo', 'Ubulungiswa & Iimbawo Zokubuyekeza'],
    'Submit an Appeal or Complaint': ['Thumela Isikhalazo', 'Ngenisa Isibheno okanye Isikhalazo', 'Dien ’n Appèl of Klagte In', 'Romela Boipiletšo goba Ngongorego', 'Romela Boikuelo kgotsa Ngongorego', 'Romela Boipiletso kapa Tletlebo', 'Rhumela Xikombelo xo Pfuxeta', 'Tfumela Sikhalo', 'Rumelani Khumbelo kana Mbilaelelo', 'Thumela Isibawo Sokubuyekeza'],
    'Submit Appeal': ['Thumela Isikhalazo', 'Ngenisa Isibheno', 'Dien Appèl In', 'Romela Boipiletšo', 'Romela Boikuelo', 'Romela Boipiletso', 'Rhumela Xikombelo', 'Tfumela Sikhalo', 'Rumelani Khumbelo', 'Thumela Isibawo'],
    'My Submitted Appeals': ['Izikhalazo Zami Ezithunyelwe', 'Izibheno Zam Ezifakiweyo', 'My Ingediende Appèlle', 'Boipiletšo bja Ka', 'Boikuelo jwa Me', 'Boipiletso ba Ka', 'Swikombelo swa Mina', 'Tikhalo Tami', 'Khumbelo Dzanga', 'Iimbawo Zami Ezithunyelweko'],
    'All Community Appeals & Complaints': ['Zonke Izikhalazo Zomphakathi', 'Zonke Izibheno Zoluntu', 'Alle Gemeenskapsappèlle & Klagtes', 'Boipiletšo ka Moka bja Setšhaba', 'Boikuelo Jotlhe jwa Setshaba', 'Boipiletso Bohle ba Setjhaba', 'Swikombelo Hinkwaswo swa Muganga', 'Tonkhe Tikhalo Temphakatsi', 'Khumbelo Dzoṱhe dza Tshitshavha', 'Zoke Iimbawo Zomphakathi'],
    'Donation Distribution — Volume & Speed by Ward': [
      'Ukwabiwa Kweminikelo — Umthamo & Isivinini Ngewadi', 'Ukwabiwa Kweminikelo — Umthamo & Isantya ngeWadi', 'Skenkingsverspreiding — Volume & Spoed per Wyk',
      'Kabo ya Dineelo — Bophara & Lebelo ka Wate', 'Kabo ya Mpho — Bokima le Lobelo ka Wate', 'Kabo ya Dineelo — Bolumo le Lebelo ka Wate',
      'Ku Avelana ka Minyikelo — Mpimo & Rivilo hi Wadi', 'Kwabiwa Kweminikelo — Umtsamo & Kusheshe Ngewadi', 'U Kovhelwa ha Mpho — Vhuhulwane & Luvhilo nga Wadi', 'Ukwabiwa Kweminikelo — Umthamo & Ibelo Ngewadi',
    ],
    'Resource Volume by Community Ward': ['Umthamo Wezinsiza Ngewadi', 'Umthamo Wezibonelelo ngeWadi', 'Hulpbronvolume per Gemeenskapswyk', 'Bophara bja Methopo ka Wate', 'Bokima jwa Dithuso ka Wate', 'Bolumo ya Disebediswa ka Wate', 'Mpimo wa Switirhisiwa hi Wadi', 'Umtsamo Wetinsita Ngewadi', 'Vhuhulwane ha Zwishumiswa nga Wadi', 'Umthamo Weensetjenziswa Ngewadi'],
    'Distribution Speed vs. Volume': ['Isivinini Sokwabiwa vs. Umthamo', 'Isantya Sokwabiwa vs. Umthamo', 'Verspreidingspoed teenoor Volume', 'Lebelo la Kabo vs. Bophara', 'Lobelo lwa Kabo vs. Bokima', 'Lebelo la Kabo vs. Bolumo', 'Rivilo ra Ku Avela vs. Mpimo', 'Kusheshe Kwekwabiwa vs. Umtsamo', 'Luvhilo lwa u Kovhela vs. Vhuhulwane', 'Ibelo Lokwabiwa vs. Umthamo'],
    'Ward Turnaround Speed Ranking': ['Ukuhlelwa Kwesivinini Samawadi', 'Ukulandelelana Kwesantya seWadi', 'Wyk-omkeerspoed Ranglys', 'Lenaneo la Lebelo la Diwate', 'Tatelano ya Lobelo lwa Diwate', 'Lenaneo la Lebelo la Diwate', 'Nxaxamelo wa Rivilo ra Tiwadi', 'Luhla Lwekusheshe Kwemawadi', 'Mutevhe wa Luvhilo lwa Wadi', 'Irhelo Lebelo Lamawadi'],
    'Two-Stage Request Workflow & Dispatch Controls': ['Uhlelo Lwezicelo Lwezigaba Ezimbili', 'Inkqubo Yezicelo yeZigaba eziMbini', 'Twee-fase Versoekwerkvloei & Versendingbeheer', 'Tshepedišo ya Dikgato tše Pedi', 'Tsamaiso ya Dikgato tse Pedi', 'Tshebetso ya Mekgahlelo e Mebedi', 'Fambiselo ra Swiyenge Swimbirhi', 'Luhlelo Lwetigaba Letimbili', 'Tshikhala tsha Maga Mavhili', 'Ikambiso Leengaba Ezimbili'],
    'Confirmed Volunteer Deliveries (Live D3 Feed)': ['Ukulethwa Okuboniswe Ngamavolontiya', 'Ukuhanjiswa Okuqinisekisiweyo', 'Bevestigde Vrywilliger-aflewerings (Regstreeks)', 'Kabo ye e Netefaditšwego ya Baithaopi', 'Dithomelo tse di Netefaditsweng', 'Dithomello tse Netefaditsweng', 'Ku Fikisiwa loku Tiyisisiweke', 'Kuletsa Lokucinisekisiwe', 'U Iswa ho Khwaṱhisedzwaho', 'Ukulethwa Okuqinisekisiweko'],
    'Account Settings & Preferences': ['Izilungiselelo Ze-akhawunti & Okuthandwayo', 'Iisetingi ze-Akhawunti & Iinketho', 'Rekeninginstellings & Voorkeure', 'Dipeakanyo tša Akhaonto', 'Dithulaganyo tsa Akhaonto', 'Ditlhophiso tsa Akhaonto', 'Malulamisele ya Akhonto', 'Tilungiselelo Te-akhawunti', 'Dzisetingi dza Akhaunthu', 'Izilungiselelo Ze-akhawunti'],
    'Notification Preferences': ['Izilungiselelo Zezaziso', 'Iinketho Zezaziso', 'Kennisgewingvoorkeure', 'Dipeakanyo tša Ditsebišo', 'Dithulaganyo tsa Dikitsiso', 'Ditlhophiso tsa Ditsebiso', 'Malulamisele ya Switiviso', 'Tilungiselelo Tetatisiso', 'Zwine na Funa kha Nḓivhadzo', 'Izilungiselelo Zokutjheja'],
    'Privacy, POPIA & Quick Links': ['Ubumfihlo, POPIA & Izixhumanisi Ezisheshayo', 'Ubumfihlo, POPIA & Amakhonkco', 'Privaatheid, POPIA & Vinnige Skakels', 'Sephiri, POPIA & Dikgokagano', 'Sephiri, POPIA & Dikgolagano', 'Lekunutu, POPIA & Dihokelo', 'Xihundla, POPIA & Swihlanganisi', 'Bumfihlo, POPIA & Tihlanganisi', 'Tshiphiri, POPIA & Thumanyo', 'Ubumfihlo, POPIA & Iinthintano'],
    'Save Preferences': ['Gcina Okuthandwayo', 'Gcina Iinketho', 'Stoor Voorkeure', 'Boloka Dikgetho', 'Boloka Dikgetho', 'Boloka Dikgetho', 'Hlayisa Swilaveko', 'Gcina Lokutsandvwako', 'Vhulungani Zwikhethwa', 'Beka Okuthandwako'],
    'Edit Biography & Password': ['Hlela Umlando & Iphasiwedi', 'Hlela Imbali & Igama Lokugqitha', 'Wysig Biografie & Wagwoord', 'Fetola Histori & Lentšuphetišo', 'Fetola Botshelo & Lefokopheto', 'Fetola Pale & Phasewete', 'Lulamisa Matimu & Rito-xihundla', 'Hlela Umlandvo & Libito Lemfihlo', 'Lulamisa Ḓivhazwakale & Phasiwede', 'Hlela Umlando & Iphasiwedi'],
    'Replay Guided Tour': ['Phinda Uhambo Oluyalelwayo', 'Phinda Ukhenketho', 'Herhaal Begeleide Toer', 'Buelela Leeto la go Hlahla', 'Boela Loetong', 'Pheta Leeto le Tataisoang', 'Phinda Riendzo', 'Phindza Luhambo', 'Dovhololani Lwendo', 'Phinda Ikhambo'],
    'Open Safety Reporting': ['Vula Ukubika Kokuphepha', 'Vula Ukuxela Ukhuseleko', 'Open Veiligheidsrapportering', 'Bula Pego ya Polokego', 'Bula Pego ya Pabalesego', 'Bula Tlaleho ya Polokeho', 'Pfula Ku Bika Vuhlayiseki', 'Vula Kubika Kuphepha', 'Vulani U Vhiga Vhutsireledzi', 'Vula Ukubikwa Kokuphepha'],
    'Discover Verified Community Needs': ['Thola Izidingo Zomphakathi Eziqinisekisiwe', 'Fumana Iimfuno Zoluntu Eziqinisekisiweyo', 'Ontdek Geverifieerde Gemeenskapsbehoeftes', 'Hwetša Dinyakwa tše di Netefaditšwego', 'Bona Ditlhoko tse di Netefaditsweng', 'Fumana Ditlhoko tse Netefaditsweng', 'Kuma Swilaveko leswi Tiyisisiweke', 'Tfola Tidzingo Leticinisekisiwe', 'Wanani Zwiṱoḓea zwo Khwaṱhisedzwaho', 'Fumana Iindingo Eziqinisekisiweko'],
    'Recommended Community Needs': ['Izidingo Zomphakathi Ezinconywayo', 'Iimfuno Zoluntu Ezicetyiswayo', 'Aanbevole Gemeenskapsbehoeftes', 'Dinyakwa tše di Eletšwago', 'Ditlhoko tse di Kaelwang', 'Ditlhoko tse Kgothaletswang', 'Swilaveko leswi Tsundzuxiwaka', 'Tidzingo Letinconywayo', 'Zwiṱoḓea zwo Themendelwaho', 'Iindingo Zomphakathi Ezikhethwako'],
    'My Recorded Donation Pledges': ['Izithembiso Zami Zeminikelo', 'Izithembiso Zam Zeminikelo', 'My Aangetekende Skenkingsbeloftes', 'Dikholofetšo tša Ka tša Dineelo', 'Ditsholofetso tsa Me tsa Mpho', 'Ditshepiso tsa Ka tsa Dineelo', 'Switshembiso swa Mina swa Minyikelo', 'Titsembiso Tami Teminikelo', 'Mafulufhedziso Anga a Mpho', 'Iinthembiso Zami Zeminikelo'],
    'Submit a Community Safety Report': ['Thumela Umbiko Wokuphepha Komphakathi', 'Ngenisa Ingxelo Yokhuseleko Loluntu', 'Dien ’n Gemeenskapsveiligheidsverslag In', 'Romela Pego ya Polokego ya Setšhaba', 'Romela Pego ya Pabalesego ya Setshaba', 'Romela Tlaleho ya Polokeho ya Setjhaba', 'Rhumela Xiviko xa Vuhlayiseki bya Muganga', 'Tfumela Umbiko Wekuphepha', 'Rumelani Muvhigo wa Vhutsireledzi', 'Thumela Umbiko Wokuphepha Komphakathi'],
    'Immediate Danger? Call Emergency Services Immediately': ['Ingozi Esheshayo? Shayela Abosizo Oluphuthumayo', 'Ingozi Ngokukhawuleza? Tsalela Iinkonzo Zikaxakeka', 'Onmiddellike Gevaar? Skakel Nooddienste Dadelik', 'Kotsi ya Bjale? Letša Ditirelo tša Tšhoganetšo', 'Kotsi ya Potlako? Letsa Ditirelo tsa Tšhoganetso', 'Kotsi e Potlakileng? Letsa Ditshebeletso tsa Tšhoganetso', 'Khombo ra Sweswi? Fonela Mpfuno wo Hatlisa', 'Ingoti Lesheshako? Shayela Lusito Loluphutfumako', 'Khombo ya Zwino? Rwelani Tshumelo dza Tshiṱavhanya', 'Ingozi Ekhona Nje? Donsela Iinsiza Zokuphuthuma'],
    'Community Impact Analytics': ['Izibalo Zomthelela Womphakathi', 'Uhlalutyo Lwempembelelo Yoluntu', 'Gemeenskapsimpak-analise', 'Dipalopalo tša Khuetšo ya Setšhaba', 'Dipalopalo tsa Kuetso ya Setshaba', 'Dipalopalo tsa Tšusumetso ya Setjhaba', 'Tinhlayo ta Mbuelo wa Muganga', 'Tibalo Temtselela Wemphakatsi', 'Mbalombalo dza Mvelelo ya Tshitshavha', 'Iimbalobalo Zomthelela Womphakathi'],
    'Fraud Detection & Threat Intelligence': ['Ukuhlonza Ukukhwabanisa & Ukusongela', 'Ukufumanisa Ubuqhetseba & Izoyikiso', 'Bedrogopsporing & Bedreigingsintelligensie', 'Temogo ya Bomenetša & Ditšhošetšo', 'Temogo ya Bomenetsa & Matshosetsi', 'Temoho ya Bomenetsa & Matshosetsi', 'Ku Kuma Vuxisi & Tinhlaselo', 'Kuhlonza Inkohliso & Tinsongo', 'U Topodza Vhukwila & Khombo', 'Ukufumana Ukukhwabanisa & Ukusongela'],
    'Organisations, Collection Points & Depots': ['Izinhlangano, Izindawo Zokuqoqa & Amadipho', 'Imibutho, Iindawo Zokuqokelela & Iidipho', 'Organisasies, Insamelingspunte & Depots', 'Mekgatlo, Mafelo a Kgoboketšo & Dipho', 'Mekgatlho, Mafelo a Kgobokanyo & Dipho', 'Mekgatlo, Dibaka tsa Pokello & Dipho', 'Tinhlengeletano, Tindzhawu to Hlengeleta & Dipho', 'Tinhlangano, Tindzawo Tekubutsa & Emadipho', 'Dzangano, Fhethu ha u Kuvhanganya & Dipho', 'Iinhlangano, Iindawo Zokubuthelela & Amadipho'],
    'My Personal Profile (Strictly Private Page)': ['Iphrofayela Yami (Eyimfihlo)', 'Iprofayile Yam (Iphepha Labucala)', 'My Persoonlike Profiel (Streng Privaat)', 'Profaele ya Ka (Sephiri)', 'Porofaele ya Me (Sephiri)', 'Profaele ya Ka (Lekunutu)', 'Phurofayili ya Mina (Xihundla)', 'Iphrofayela Yami (Yemfihlo)', 'Phurofaiḽi Yanga (Tshiphiri)', 'Iphrofayela Yami (Yomuntu Mathupha)'],
    'Personal Biography & Community Profile': ['Umlando Wami & Iphrofayela Yomphakathi', 'Imbali Yam & Iprofayile Yoluntu', 'Persoonlike Biografie & Gemeenskapsprofiel', 'Histori ya Ka & Profaele ya Setšhaba', 'Botshelo jwa Me & Porofaele ya Setshaba', 'Pale ya Ka & Profaele ya Setjhaba', 'Matimu Ya Mina & Phurofayili ya Muganga', 'Umlandvo Wami & Iphrofayela Yemphakatsi', 'Ḓivhazwakale Yanga & Phurofaiḽi', 'Umlando Wami & Iphrofayela Yomphakathi'],
    'Account Security — Change Password': ['Ukuphepha Kwe-akhawunti — Shintsha Iphasiwedi', 'Ukhuseleko lwe-Akhawunti — Tshintsha Igama', 'Rekeningsekuriteit — Verander Wagwoord', 'Polokego ya Akhaonto — Fetola Lentšuphetišo', 'Pabalesego ya Akhaonto — Fetola Lefokopheto', 'Polokeho ya Akhaonto — Fetola Phasewete', 'Vuhlayiseki bya Akhonto — Cinca Rito-xihundla', 'Kuphepha Kwe-akhawunti — Gucula Libito Lemfihlo', 'Vhutsireledzi ha Akhaunthu — Shandukisani Phasiwede', 'Ukuphepha Kwe-akhawunti — Tjhugulula Iphasiwedi'],
    'Registered Community Profiles': ['Amaphrofayela Emiphakathi Abhalisiwe', 'Iiprofayile Zoluntu Ezibhalisiweyo', 'Geregistreerde Gemeenskapsprofiele', 'Diprofaele tša Ditšhaba tše di Ngwadišitšwego', 'Diporofaele tsa Ditshaba tse di Kwadisitsweng', 'Diprofaele tsa Ditjhaba tse Ngodisitsweng', 'Tiphurofayili ta Miganga leti Tsarisiweke', 'Emaphrofayela Emiphakatsi Labhalisiwe', 'Phurofaiḽi dza Zwitshavha zwo Ṅwaliswaho', 'Amaphrofayela Wemiphakathi Etlolisiweko'],
    'Smart Resource Matching Engine': ['Injini Yokufanisa Izinsiza', 'Injini Yokulungelelanisa Izibonelelo', 'Slim Hulpbronpassing-enjin', 'Entšene ya go Swantšha Methopo', 'Entšene ya go Nyalanya Dithuso', 'Entjene ya ho Kopanya Disebediswa', 'Njhini yo Hlanganisa Switirhisiwa', 'Injini Yekufanisa Tinsita', 'Inzhini ya u Pfanisa Zwishumiswa', 'Injini Yokufanisa Iinsetjenziswa'],
    'Approved Allocations Awaiting Delivery': ['Ukwabiwa Okugunyaziwe Okulinde Ukulethwa', 'Ulwabiwo Oluqinisekisiweyo Olulindele Ukuhanjiswa', 'Goedgekeurde Toekennings wat op Aflewering Wag', 'Kabo ye e Dumeletšwego ye e Letetšego go Fišwa', 'Kabo e e Dumeletsweng e e Letileng Thomelo', 'Kabo e Dumeletsweng e Emetseng Thomello', 'Ku Avela loku Pfumeleriweke loku Rindzeke', 'Kwabiwa Lokuvunyelwe Lokulindze Kuletswa', 'U Kovhelwa ho Tendelwaho hu Laho u Iswa', 'Ukwabiwa Okuvunyelweko Okulinde Ukulethwa'],
    'Completed Distribution & Impact Records': ['Amarekhodi Okusabalalisa Aphelile', 'Iirekhodi Zokuhanjiswa Ezigqityiweyo', 'Voltooide Verspreidings- & Impakrekords', 'Direkoto tša Kabo tše di Phethilwego', 'Direkoto tsa Kabo tse di Weditsweng', 'Direkoto tsa Kabo tse Phethilweng', 'Tirhekhodo ta Ku Avela leti Hetiweke', 'Emarekhodi Ekusabalalisa Laphelile', 'Rikhodo dza u Kovhela dzo Fhelaho', 'Amarekhodi Wokusabalalisa Aphelileko'],
    'Opportunities & Youth Empowerment Hub': ['Isikhungo Samathuba Entsha', 'IZiko laMathuba & Ukuxhotyiswa koLutsha', 'Geleenthede & Jeugbemagtigingsentrum', 'Senthara ya Menyetla ya Bafsa', 'Lefelo la Ditshono tsa Basha', 'Setsi sa Menyetla ya Batjha', 'Ndzhawu ya Mintirho ya Vantshwa', 'Sikhungo Sematfuba Elusha', 'Senthara ya Zwikhala zwa Vhaswa', 'Iziko Lamathuba Welutjha'],
    'Volunteer & Skills Marketplace': ['Imakethe Yamavolontiya Namakhono', 'Imarike Yamavolontiya Nezakhono', 'Vrywilliger & Vaardigheidsmark', 'Mmaraka wa Baithaopi le Mabokgoni', 'Mmaraka wa Baithaopi le Bokgoni', 'Mmaraka wa Baithaopi le Tsebo', 'Makete wa Vapfuni na Vutshila', 'Imakethe Yemavolontiya Nemakhono', 'Makete wa Vhaḓiṋekedzi na Zwikili', 'Imakethe Yamavolontiya Namakghono'],
    'Active Community Assignments': ['Imisebenzi Yomphakathi Esebenzayo', 'Imisebenzi Yoluntu Esebenzayo', 'Aktiewe Gemeenskapsopdragte', 'Mešomo ye e Šomago ya Setšhaba', 'Ditiro tse di Dirang tsa Setshaba', 'Mesebetsi e Sebetsang ya Setjhaba', 'Mintirho leyi Tirhaka ya Muganga', 'Imisebenti Yemphakatsi Lesebentako', 'Mishumo i Shumaho ya Tshitshavha', 'Imisebenzi Yomphakathi Esebenzako'],
    'AI Community Intelligence Assistant (Gemini)': ['Umsizi Wobuhlakani Bomphakathi be-AI', 'Umncedisi Wobulumko Boluntu be-AI', 'KI Gemeenskapsintelligensie-assistent', 'Mothuši wa Bohlale bja Setšhaba wa AI', 'Mothusi wa Kitso ya Setshaba wa AI', 'Mothusi wa Bohlale ba Setjhaba wa AI', 'Mupfuni wa Vutlhari bya Muganga wa AI', 'Lumsiti Webuhlakani Bemphakatsi be-AI', 'Mufarisi wa Vhuṱali ha Tshitshavha wa AI', 'Umsizi Welwazi Lomphakathi we-AI'],
    'Platform Transparency & Impact Summary': ['Ukungafihli Kwenkundla & Isifinyezo', 'Ukungafihli kweQonga & Ushwankathelo', 'Platformdeursigtigheid & Impakopsomming', 'Ponaletšo ya Sethala & Kakaretšo', 'Ponaletso ya Sethala & Kakaretso', 'Ponaletso ya Sethala & Kakaretso', 'Ku Baseka ka Pulatifomo & Nkatsakanyo', 'Kungafihli Kwenkhundla & Luhlolo', 'Vhungoho ha Tshiteiṱi & Tsumbedzo', 'Ukungafihli Kwenkundla & Isirhunyezo'],
    'Immutable Audit Log': ['Ilogi Yocwaningomabhuku Engaguquki', 'Ilogi yoPhicotho Engaguqukiyo', 'Onveranderlike Ouditlogboek', 'Loko ya Tlhahlobo ye e sa Fetogego', 'Loko ya Tlhatlhobo e e sa Fetogeng', 'Loko ya Hlahlobo e sa Fetolweng', 'Loko ya Nxopaxopo leyi nga Cinciki', 'Ilogi Yelucwaningomabhuku Lengagucuki', 'Logo ya u Ṱola i sa Shandukiswi', 'Ilogi Yokuhlola Engatjhugulukiko'],
    'Role-Isolated Workspace Summary': ['Isifinyezo Sesikhala Somsebenzi Ngokwezindima', 'Ushwankathelo Lwendawo Yomsebenzi ngeNdima', 'Rol-geïsoleerde Werkspasie-opsomming', 'Kakaretšo ya Lefelo la Mošomo', 'Kakaretso ya Lefelo la Tiro', 'Kakaretso ya Sebaka sa Mosebetsi', 'Nkatsakanyo wa Ndzhawu ya Ntirho', 'Luhlolo Lwesikhala Semsebenti', 'Tsumbedzo ya Tshikhala tsha Mushumo', 'Isirhunyezo Sendawo Yomsebenzi'],

    // Remaining Rotating Hero Headlines & Tags
    'Every youth learnership, bursary, and internship within reach.': [
      'Zonke izinhlelo zokufunda kwentsha, imifundaze namathuba omsebenzi eduze nawe.',
      'Lonke uqeqesho lolutsha, iibhasari namathuba omsebenzi kufuphi nawe.',
      'Elke jeugleerlingskap, beurs en internskap binne bereik.',
      'Thuto e nngwe le e nngwe ya bafsa, pasari le boithutelo mošomo di kgauswi.',
      'Katiso nngwe le nngwe ya basha, pasari le tiro di mo tshwanelong.',
      'Koetliso e nngwe le e nngwe ya batjha, basari le mosebetsi li fumaneha habonolo.',
      'Vuleteri hinkwabyo bya vantshwa, tibhasari na mintirho swi le kusuhi.',
      'Konkhe kuceceshwa kwelusha, imifundzate nematfuba emsebenti kusedvute.',
      'Mbekanyo yoṱhe ya vhaswa, basari na mushumo zwi tsini.',
      'Woke amathuba wokufunda kwelutjha, imifundaze nemisebenzi kuseduze.',
    ],
    'Every volunteer driver, educator, and mentor paired to local shortages.': [
      'Wonke umshayeli wevolontiya, uthisha nomeluleki uhlanganiswa nezidingo zendawo.',
      'Wonke umqhubi wevolontiya, umfundisi nomcebisi udityaniswa neentswelo zendawo.',
      'Elke vrywillige bestuurder, opvoeder en mentor gekoppel aan plaaslike tekorte.',
      'Mootledi yo mongwe le yo mongwe wa moithaopi, morutiši le mohlahli o kopanywa le tlhokego ya selegae.',
      'Mokgweetsi mongwe le mongwe wa moithaopi, morutabana le mogakolodi o golaganngwa le tlhaelo ya motse.',
      'Mokhanni e mong le e mong wa moithaopi, morupelli le moeletsi o kopanngwa le khaello ya motse.',
      'Muchayeri un’wana na un’wana wa mupfuni, mudyondzisi na mutsundzuxi va hlanganisiwa na swilaveko.',
      'Wonkhe umshayeli welivolontiya, thishela nemeluleki uhlanganiswa netidzingo tendzawo.',
      'Muotshili muṅwe na muṅwe wa muḓiṋekedzi, mudededzi na mueletshedzi u ṱanganywa na ṱhahelelo.',
      'Woke umtjhayeli wevolontiya, utitjhere nomeluleki uhlanganiswa nokutlhayela kwendawo.',
    ],
    'Every vulnerable ward prioritised using transparent, explainable scores.': [
      'Wonke amawadi asengcupheni abekwa phambili ngemiphumela ecacile nechazekayo.',
      'Onke amawadi asengozini abekwa phambili ngamanqaku acacileyo nachazekayo.',
      'Elke kwesbare wyk word geprioritiseer met deursigtige, verklaarbare tellings.',
      'Wate e nngwe le e nngwe ye e lego kotsing e bewa pele ka dintlha tše di bonalago.',
      'Wate nngwe le nngwe e e bokoa e bewa kwa pele ka dintlha tse di bonalang.',
      'Wate e nngwe le e nngwe e kotsing e behwa pele ka lintlha tse pepeneneng.',
      'Wadi yin’wana na yin’wana leyi nga ekhombyeni yi rhangisiwa emahlweni hi ndlela yo baseka.',
      'Wonkhe emawadi lasengcupheni abekwa embili ngemiphumela lecace kahle.',
      'Wadi iṅwe na iṅwe i re kha khombo i vhewa phanḓa nga tshikoro tshi re khagala.',
      'Woke amawadi asengozini abekwa phambili ngemiphumela ecacileko.',
    ],
    'Every member verified cleanly to stop scams before aid moves.': [
      'Wonke amalungu aqinisekiswa ngokuphepha ukuvimbela inkohliso ngaphambi kokuba usizo lusuke.',
      'Onke amalungu aqinisekiswa ngokucocekileyo ukuthintela ubuqhetseba phambi kokuba uncedo luhambe.',
      'Elke lid word skoon geverifieer om bedrog te stop voordat hulp beweeg.',
      'Leloko le lengwe le le lengwe le netefatšwa gabotse go thibela bomenetša pele thušo e sepela.',
      'Leloko lengwe le lengwe le netefadiwa sentle go thibela bomenetsa pele thuso e tsamaya.',
      'Setho se seng le se seng se netefatswa hantle ho thibela bomenetsa pele thuso e tsamaya.',
      'Xirho xin’wana na xin’wana xi tiyisisiwa ku sivela vuxisi loko mpfuno wu nga si famba.',
      'Wonkhe emalunga acinisekiswa kahle kuvikela inkohliso ngembili kwekutsi lusito luhambe.',
      'Muraḓo muṅwe na muṅwe u khwaṱhisedzwa u thivhela vhukwila phanḓa ha musi thuso i tshi tshimbila.',
      'Woke amalunga aqinisekiswa kuhle ukuvimbela ukukhwabanisa ngaphambi kobana isizo likhambe.',
    ],
    'Every Gemini AI brief grounded strictly in verified non-PII data.': [
      'Yonke imibiko ye-Gemini AI isekelwe kudatha eqinisekisiwe engenamininingwane yomuntu.',
      'Zonke iingxelo ze-Gemini AI zisekelwe kwidatha eqinisekisiweyo engenankcukacha zobuqu.',
      'Elke Gemini KI-opsomming is streng gegrond op geverifieerde nie-persoonlike data.',
      'Pego e nngwe le e nngwe ya Gemini AI e theilwe godimo ga datha ye e netefaditšwego ya go hloka PII.',
      'Pego nngwe le nngwe ya Gemini AI e theilwe mo tshedimosetsong e e netefaditsweng e e senang PII.',
      'Tlaleho e nngwe le e nngwe ya Gemini AI e itshetlehile hodima lintlha tse netefaditsweng.',
      'Xiviko xin’wana na xin’wana xa Gemini AI xi sekeriwe eka vuxokoxoko lebyi tiyisisiweke.',
      'Yonke imibiko ye-Gemini AI isekelwe kudatha lecinisekisiwe lengenamininingwane yemuntfu.',
      'Muvhigo muṅwe na muṅwe wa Gemini AI wo thewa kha data yo khwaṱhisedzwaho i si na PII.',
      'Yoke imibiko ye-Gemini AI isekelwe kudatha eqinisekisiweko enganamininingwana yomuntu.',
    ],
    'Every role isolated to the tools and pages meant for its mission.': [
      'Yonke indima ihlukaniselwe amathuluzi namakhasi ahloselwe umsebenzi wayo.',
      'Indima nganye yahlulelwe izixhobo namaphepha alungiselelwe injongo yayo.',
      'Elke rol is geïsoleer tot die gereedskap en bladsye wat vir sy missie bedoel is.',
      'Karolo e nngwe le e nngwe e arologantšwe go didirišwa le matlakala a mošomo wa yona.',
      'Seabe sengwe le sengwe se kgaogantswe go didirisiwa le ditsebe tsa tiro ya sona.',
      'Karolo e nngwe le e nngwe e arohantswe ho disebediswa le maqephe a mosebetsi wa yona.',
      'Ntirho wun’wana na wun’wana wu avanyisiwile eka matluka ya wona.',
      'Yonke indzima yehlukaniselwe emathuluzi nemakhasi emsebenti wayo.',
      'Mushumo muṅwe na muṅwe wo fhambanywa u ya nga masiaṱari awo.',
      'Yoke indima ihlukaniselwe amathuluzi namakhasi womsebenzi wayo.',
    ],
    'Every township and rural district given one voice in real time.': [
      'Wonke amalokishi nezifunda zasemakhaya zinikwa izwi elilodwa ngesikhathi sangempela.',
      'Zonke iilokishi neendawo zasemaphandleni zinikwa ilizwi elinye ngexesha lokwenyani.',
      'Elke township en landelike distrik kry een stem in reële tyd.',
      'Lekeišene le lengwe le le lengwe le selete sa magaeng di fiwa lentšu le tee ka nako ya gona bjale.',
      'Lekeišene lengwe le lengwe le kgaolo ya magae di fiwa lentswe le le lengwe ka bonako.',
      'Motse o mong le o mong le setereke sa mahaeng di fuwa lentswe le le lengwe ka nako ya nnete.',
      'Loxixi rin’wana na rin’wana na swifundzha swa le makaya swi nyikiwa rito rin’we.',
      'Wonke emalokishi netifundza tasemaphandleni tinikwa livi linye ngesikhatsi lesifanele.',
      'Lukesheni iṅwe na iṅwe na tshiṱiriki tsha mahayani zwi fhiwa ipfi ḽithihi nga tshifhinga tsha zwino.',
      'Woke amalokishi neendawo zamakhaya zinikelwa ilizwi linye ngesikhathi sangempela.',
    ],
    '6-Stage Accountability': ['Ukuziphendulela Kwezigaba Eziyisi-6', 'Uxanduva Lwezigaba Ezi-6', '6-Fase Verantwoordbaarheid', 'Maikarabelo a Dikgato tše 6', 'Maikarabelo a Dikgato tse 6', 'Boikarabello ba Mekgahlelo e 6', 'Vutihlamuleri bya Swiyenge swa 6', 'Kutiphendvulela Kwetigaba Leti-6', 'Vhuḓifhinduleli ha Maga a 6', 'Ukuziphendulela Kweengaba Ezi-6'],
    'Youth Empowerment Hub': ['Isikhungo Sokuhlonyiswa Kwentsha', 'IZiko Lokuxhotyiswa koLutsha', 'Jeugbemagtigingsentrum', 'Senthara ya Matlafatšo ya Bafsa', 'Lefelo la Nonotsho ya Basha', 'Setsi sa Matlafatso ya Batjha', 'Ndzhawu yo Nyika Matimba Vantshwa', 'Sikhungo Sekuphakamisa Lusha', 'Senthara ya u Khwaṱhisa Vhaswa', 'Iziko Lokuphakamisa Ilutjha'],
    'Skills & Logistics Network': ['Inethiwekhi Yamakhono & Nokuthutha', 'Uthungelwano Lwezakhono & Nothutho', 'Vaardigheids- & Logistieke Netwerk', 'Neteweke ya Mabokgoni le Dipalangwa', 'Kgokagano ya Bokgoni le Thomelo', 'Marangrang a Tsebo le Thomello', 'Netiweke ya Vutshila & Vutleketli', 'Inethiwekhi Yemakhono & Kutfutsa', 'Nethiweke ya Zwikili & Zwiendedzi', 'Inethiwekhi Yamakghono & Ukuthutha'],
    'Zero-Bias Prioritisation': ['Ukubeka Phambili Ngaphandle Kokucwasa', 'Ukubekwa Phambili Ngokungenamkhethe', 'Vooroordeelvrye Prioritisering', 'Go Bea Pele Ntle le Kgethollo', 'Go Beya Kwa Pele Kwantle ga Tlhaolele', 'Ho Beha Pele Ntle le Leeme', 'Ku Rhangisa Handle ka Xihlawuhlawu', 'Kubeka Embili Ngaphandle Kwekucwasa', 'U Vhea Phanḓa hu si na Tshiṱalula', 'Ukubeka Phambili Ngaphandle Kokukhetha'],
    'Anti-Scam Verification Desk': ['Ideski Lokuqinisekisa Lokuvimbela Inkohliso', 'Idesika yoQinisekiso lokuThintela Ubuqhetseba', 'Anti-Bedrog Verifikasie-lessenaar', 'Teseke ya Netefatšo kgahlanong le Bomenetša', 'Tafole ya Netefatso ya Bomenetsa', 'Tafole ya Netefatso kgahlanong le Bomenetsa', 'Desika yo Tiyisisa Vuxisi', 'Lidesiki Lekucinisekisa Kuvikela Inkohliso', 'Ḓesike ya Khwaṱhisedzo ya Vhukwila', 'Idesiki Yokuqinisekisa Yokuvimbela Ukukhwabanisa'],
    'Gemini Community Intelligence': ['Ubuhlakani Bomphakathi be-Gemini', 'Ubulumko Boluntu be-Gemini', 'Gemini Gemeenskapsintelligensie', 'Bohlale bja Setšhaba bja Gemini', 'Kitso ya Setshaba ya Gemini', 'Bohlale ba Setjhaba ba Gemini', 'Vutlhari bya Muganga bya Gemini', 'Buhlakani Bemphakatsi be-Gemini', 'Vhuṱali ha Tshitshavha ha Gemini', 'Ilwazi Lomphakathi le-Gemini'],
    'Strict Page Access Control': ['Ukulawulwa Okuqinile Kokufinyelela Emakhasini', 'Ulawulo Olungqongqo Lwamaphepha', 'Streng Bladsytoegangsbeheer', 'Taolo e Tiilego ya Matlakala', 'Taolo e e Gagametseng ya Ditsebe', 'Taolo e Tiileng ya Maqephe', 'Vulawuri Lebyi Tiyeke bya Matluka', 'Kulawulwa Lokucinile Kwemakhasi', 'Vhulangi ho Khwaṱhaho ha Masiaṱari', 'Ukulawulwa Okuqinileko Kwamakhasi'],
    'Live Interactive Relief Map': ['Imephu Yosizo Ebukhoma Esebenzayo', 'IMephu yoNcedo Esebenzayo', 'Regstreekse Interaktiewe Hulpkaart', 'Mmapa wa Thušo wa Thwii', 'Mmapa wa Thuso wa Nakwana', 'Mmapa wa Thuso o Sebetsang', 'Mmepe wa Mpfuno lowu Tirhaka', 'Imephu Yelusito Lesebentako', 'Mmapa wa Thuso u Shumaho', 'Imephu Yesizo Esebenzako'],

    // Landing Paragraphs, Registration Verification & Footer
    'Across provinces and districts, food parcels, winter clothing, school kits, and youth opportunities often miss the communities waiting longest. Sisonke unites community assessments, verified donations, and impact delivery in one accountable workspace.': [
      'Kuzo zonke izifundazwe nezifunda, amaphasela okudla, izingubo zasebusika, izinto zesikole namathuba entsha kuvame ukuphuthwa imiphakathi elinde isikhathi eside. I-Sisonke ihlanganisa ukuhlolwa komphakathi, iminikelo eqinisekisiwe nokulethwa komthelela endaweni eyodwa enokuziphendulela.',
      'Kuwo onke amaphondo nezithili, iipasile zokutya, iimpahla zasebusika, izixhobo zesikolo namathuba olutsha zihlala ziphoswa luluntu olulinde ixesha elide. ISisonke idibanisa uhlolo loluntu, iminikelo eqinisekisiweyo nokuhanjiswa kwindawo enye enoxanduva.',
      'Oor provinsies en distrikte heen mis kospakkies, winterklere, skoolpakkies en jeuggeleenthede dikwels die gemeenskappe wat die langste wag. Sisonke verenig gemeenskapsbepalings, geverifieerde skenkings en impakaflewering in een verantwoordbare werkspasie.',
      'Go ralala diprofense le dilete, diphasela tša dijo, diaparo tša marega, didirišwa tša sekolo le menyetla ya bafsa gantši di feta ditšhaba tše di letilego kudu. Sisonke e kopanya ditekolo tša setšhaba, dineelo tše di netefaditšwego le kabo ye e ikarabelago.',
      'Mo diporofenseng le dikgaolong, diphasela tsa dijo, diaparo tsa mariga, didirisiwa tsa sekolo le ditshono tsa basha gantsi di tlola ditshaba tse di letileng thata. Sisonke e kopanya ditshekatsheko tsa setshaba, dimpho tse di netefaditsweng le thomelo e e nang le maikarabelo.',
      'Ho pholletsa le diprofense le ditereke, diphasela tsa dijo, diaparo tsa mariha, disebediswa tsa sekolo le menyetla ya batjha hangata li fosa ditjhaba tse emetseng nako e telele. Sisonke e kopanya tekolo ya setjhaba, dineelo tse netefaditsweng le thomello sebakeng se le seng.',
      'Eka swifundzha hinkwaswo, swiphasela swa swakudya, swiambalo swa vuxika, switirhisiwa swa xikolo na mintirho ya vantshwa swi tala ku kayivela eka miganga leyi rindzeke nkarhi wo leha. Sisonke yi hlanganisa swikombelo, minyikelo leyi tiyisisiweke na ku fikisiwa.',
      'Kuto tonkhe tifundza netigodzi, emaphasela ekudla, tingubo tasebusika, tintfo tesikolo nematfuba elusha kuvame kuphutsa imiphakatsi lelindze sikhatsi lesidze. Sisonke ihlanganisa kuhlola kwemphakatsi, iminikelo lecinisekisiwe nekuhanjiswa endzaweni yinye.',
      'Kha mavundu na zwiṱiriki zwoṱhe, phasela dza zwiḽiwa, zwiambaro zwa vhuria, zwishumiswa zwa tshikolo na zwikhala zwa vhaswa zwi anzela u pfuka zwitshavha zwi lindelaho tshifhinga tshilapfu. Sisonke i ṱanganya ṱhoḓisiso, mpho dzo khwaṱhisedzwaho na u iswa ha thuso fhethu huthihi.',
      'Kizo zoke iinfunda neengodzi, iphasela zokudla, izambatho zobusika, iinsetjenziswa zesikolo namathuba welutjha zivame ukuphundwa yimiphakathi elinde isikhathi eside. I-Sisonke ihlanganisa ukuhlola komphakathi, iminikelo eqinisekisiweko nokulethwa endaweni yinye.',
    ],
    'Every donation receives a traceable reference number, human-in-the-loop smart matching explains prioritisation scores, and AI intelligence delivers transparent insights alongside live interactive JavaScript ward maps.': [
      'Wonke umnikelo uthola inombolo yereferensi elandelelekayo, ukufanisa okuhlakaniphile kuchaza amaphuzu okubeka phambili, kanti ubuhlakani be-AI buveza imininingwane ecacile kanye namamephu amawadi asebenzayo.',
      'Wonke umnikelo ufumana inombolo yereferensi elandelelekayo, ukulungelelanisa okukrelekrele kuchaza amanqaku okubeka phambili, kwaye ubulumko be-AI bunika ingcaciso ecacileyo kunye neemephu zamawadi.',
      'Elke skenking ontvang ’n naspoorbare verwysingsnommer, mens-geleide slim passing verduidelik prioriteitstellings, en KI-intelligensie lewer deursigtige insigte saam met interaktiewe wykskaarte.',
      'Mpho e nngwe le e nngwe e hwetša nomoro ya tšhupetšo ye e latelwago, tswantšho e bohlale e hlaloša dintlha tša pele, gomme AI e fana ka tshedimošo e bonalago gotee le mmapa wa diwate.',
      'Mpho nngwe le nngwe e amogela nomoro ya tshupetso e e latelwang, nyalanyo e e botlhale e tlhalosa dintlha tsa pele, mme AI e naya tshedimosetso e e bonalang le dimmapa tsa diwate.',
      'Mpho e nngwe le e nngwe e fumana nomoro ya tshupetso e latelehang, kopano e bohlale e hlalosa lintlha tsa pele, mme AI e fana ka tlhahisoleseling e pepeneneng le dimmapa tsa diwate.',
      'Munyikelo wun’wana na wun’wana wu kuma nomboro ya xitsundzuxo leyi landzelekaka, ku hlanganisa loku tlhariheke ku hlamusela swikoro, naswona AI yi nyika vuxokoxoko byo baseka na mimepe ya tiwadi.',
      'Wonkhe umnikelo utfola inombolo yereferensi lelandzelekako, kufanisa lokuhlakaniphile kuchaza emaphuzu ekubeka embili, futsi i-AI iniketa lwati lolusobala kanye nemamephu emawadi.',
      'Mpho iṅwe na iṅwe i wana nomboro ya referentsi i tevhelwaho, u pfanisa hu ṱalutshedza tshikoro tsha phanḓa, nahone AI i ṋea tsumbavhulayo yo khagala na mmapa wa wadi.',
      'Woke umnikelo uthola inombolo yereferensi elandelekako, ukufanisa okuhlakaniphileko kuhlathulula amaphuzu wokubeka phambili, begodu i-AI inikela ilwazi elicacileko namamephu wamawadi.',
    ],
    'Interested in partnering, deploying Sisonke for your community or NGO, or viewing the developer portfolio? Visit': [
      'Unentshisekelo yokusebenzisana, ukusetshenziswa kweSisonke emphakathini noma ku-NGO yakho, noma ukubuka iphothifoliyo yomthuthukisi? Vakashela',
      'Unomdla wokusebenzisana, ukusebenzisa iSisonke kuluntu okanye kwi-NGO yakho, okanye ukujonga iphothifoliyo yomphuhlisi? Ndwendwela',
      'Stel jy belang in vennootskap, om Sisonke vir jou gemeenskap of NRO te ontplooi, of die ontwikkelaar se portefeulje te sien? Besoek',
      'Na o kgahlegela tšhomišano, go šomiša Sisonke setšhabeng sa gago goba mokgatlong, goba go bona potefolio ya mohlabolli? Etela',
      'A o kgatlhegela tirisano, go dirisa Sisonke mo setshabeng sa gago kgotsa mokgatlhong, kgotsa go bona tiro ya motlhami? Etela',
      'Na o thahasella tsebelisano, ho sebedisa Sisonke setjhabeng kapa mokgatlong wa hao, kapa ho bona mosebetsi wa moetsi? Etela',
      'U tsakela ntirhisano, ku tirhisa Sisonke emugangeni wa wena kumbe NGO, kumbe ku vona phothifoliyo ya muendli? Endzela',
      'Unelutsi lwekusebentisana, kusebentisa Sisonke emphakatsini nome ku-NGO yakho, nome kubuka iphothifoliyo yemdali? Vakashela',
      'Ni na dzangalelo ḽa vhushaka, u shumisa Sisonke kha tshitshavha tshaṋu kana NGO, kana u vhona phothifoliyo ya musiki? Dalani',
      'Unokukuthabela ukubambisana, ukusebenzisa i-Sisonke emphakathini namkha ku-NGO yakho, namkha ukubona umsebenzi womenzi? Vakatjhela',
    ],
    'Enter 8+ chars': ['Faka izinhlamvu ezingu-8+', 'Faka oonobumba aba-8+', 'Voer 8+ karakters in', 'Tsenya ditlhaka tše 8+', 'Tsenya ditlhaka tse 8+', 'Kenya ditlhaku tse 8+', 'Nghenisa maletere ya 8+', 'Faka tinhlamvu leti-8+', 'Dzhenisani maḽeḓere a 8+', 'Faka iinhlamvu ezi-8+'],
    'Verification Document Type': ['Uhlobo Lwedokhumenti Yokuqinisekisa', 'Uhlobo Loxwebhu Loqinisekiso', 'Verifikasie-dokumenttipe', 'Mohuta wa Tokomane ya Netefatšo', 'Mofuta wa Tokomane ya Netefatso', 'Mofuta wa Tokomane ya Netefatso', 'Muxaka wa Papila ro Tiyisisa', 'Luhlobo Lwedokhumenti Yekucinisekisa', 'Lushaka lwa Ḽiṅwalo ḽa Khwaṱhisedzo', 'Umhlobo Wedokhumenti Yokuqinisekisa'],
    'National ID Number': ['Inombolo Kamazisi Kazwelonke', 'Inombolo Yesazisi Yesizwe', 'Nasionale ID-nommer', 'Nomoro ya Boitsebišo ya Bosetšhaba', 'Nomoro ya Boitshupo ya Bosetshaba', 'Nomoro ya Boitsebiso ya Naha', 'Nomboro ya Pasi ya Rixaka', 'Inombolo Yamatisi Yesive', 'Nomboro ya Ḽiṅwalo ḽa Vhuṋe', 'Inombolo Kamazisi Welizwe'],
    'Passport Number': ['Inombolo Yephasiphothi', 'Inombolo Yepaspoti', 'Paspoortnommer', 'Nomoro ya Pasepoto', 'Nomoro ya Pasepoto', 'Nomoro ya Pasepoto', 'Nomboro ya Pasipoto', 'Inombolo Yephasiphothi', 'Nomboro ya Phasipotho', 'Inombolo Yephasiphoti'],
    'Ward / Community Voucher': ['Ivawusha Yewadi / Yomphakathi', 'Ivawutsha yeWadi / yoLuntu', 'Wyk / Gemeenskapsbewys', 'Botšhara ya Wate / Setšhaba', 'Botšhara ya Wate / Setshaba', 'Voutjhara ya Wate / Setjhaba', 'Vawuchara ya Wadi / Muganga', 'Livawusha Lewadi / Lemphakatsi', 'Vautshara ya Wadi / Tshitshavha', 'Ivawutjha Yewadi / Yomphakathi'],
    'Last 4–6 Reference Digits': ['Izinombolo Zokugcina Ezingu-4–6', 'Amanani Okugqibela ama-4–6', 'Laaste 4–6 Verwysingsyfers', 'Dinomoro tša Mafelelo tše 4–6', 'Dipalo tsa Bofelo tse 4–6', 'Dinomoro tsa Qetello tse 4–6', 'Tinambara ta Makumu ta 4–6', 'Tinamba Tekugcina Leti-4–6', 'Nomboro dza U Fhedza dza 4–6', 'Iinomboro Zokugcina Ezi-4–6'],
    'Physical Area / Street / Ward': ['Indawo / Umgwaqo / Iwadi', 'Indawo / Isitrato / Iwadi', 'Fisiese Area / Straat / Wyk', 'Lefelo / Seterata / Wate', 'Lefelo / Mmila / Wate', 'Sebaka / Seterata / Wate', 'Ndzhawu / Xitarata / Wadi', 'Indzawo / Sitaladi / Liwadi', 'Fhethu / Tshiṱaraṱa / Wadi', 'Indawo / Isitrada / Iwadi'],
    'Local Reference Person (Optional at signup)': ['Umuntu Oqondene Nendawo (Ongakukhetha)', 'Umntu Wokujonga Wendawo (Ukuzikhethela)', 'Plaaslike Verwysingspersoon (Opsioneel)', 'Mothuši wa Selegae (Boikgethelo)', 'Motho wa Tšhupetso wa Gae (Boikgetho)', 'Motho wa Tšhupetso wa Motse (Boikgetho)', 'Munhu wa Xitsundzuxo wa Kaya (Ku tihlawulela)', 'Umuntfu Wendzawo (Lokutikhetsela)', 'Muthu wa Referentsi wa Tsini (Zwi a nangwa)', 'Umuntu Wendawo (Okuzikhethela)'],
    'Reference Phone (Optional at signup)': ['Ucingo Lwereferensi (Ongakukhetha)', 'Umnxeba Wokujonga (Ukuzikhethela)', 'Verwysingstelefoon (Opsioneel)', 'Mogala wa Tšhupetšo (Boikgethelo)', 'Mogala wa Tšhupetso (Boikgetho)', 'Mohala wa Tšhupetso (Boikgetho)', 'Riqingho ra Xitsundzuxo (Ku tihlawulela)', 'Lucingo Lwereferensi (Lokutikhetsela)', 'Luṱingo lwa Referentsi (Zwi a nangwa)', 'Umtata Wereferensi (Okuzikhethela)'],
    'I confirm my details are genuine and understand fraudulent or scam submissions lead to immediate suspension.': [
      'Ngiyaqinisekisa ukuthi imininingwane yami iyiqiniso futhi ngiyaqonda ukuthi inkohliso iholela ekumisweni ngokushesha.',
      'Ndiyaqinisekisa ukuba iinkcukacha zam zezokwenyani kwaye ubuqhetseba bukhokelela ekumisweni ngoko nangoko.',
      'Ek bevestig my besonderhede is eg en verstaan bedrog lei tot onmiddellike skorsing.',
      'Ke netefatša gore dintlha tša ka ke tša nnete le gore bomenetša bo iša go kgaotšweng ka pela.',
      'Ke netefatsa gore dintlha tsa me ke tsa nnete mme bomenetsa bo baka go kgaotswa ka bonako.',
      'Ke netefatsa hore lintlha tsa ka ke tsa nnete le hore bomenetsa bo lebisa ho emisweng hang-hang.',
      'Ndzi tiyisisa leswaku vuxokoxoko bya mina i bya ntiyiso naswona vuxisi byi tisa ku yimisiwa hi ku hatlisa.',
      'Ngiyacinisekisa kutsi imininingwane yami iliciniso nekutsi inkohliso ibangela kumiswa ngekushesha.',
      'Ndi khwaṱhisedza uri zwidodombedzwa zwanga ndi zwa vhukuma nahone vhukwila vhu vhanga u imiswa nga u ṱavhanya.',
      'Ngiyaqinisekisa bona imininingwana yami iliqiniso nokobana ukukhwabanisa kubangela ukujanyiswa msinyana.',
    ],
    'I consent to Sisonke Community Network POPIA data rules and private page isolation terms.': [
      'Ngiyavuma emithethweni yedatha ye-POPIA yeSisonke Community Network nakumigomo yokuhlukaniswa kwamakhasi.',
      'Ndiyavuma kwimithetho yedatha ye-POPIA yeSisonke Community Network nakwimiqathango yokwahlulwa kwamaphepha.',
      'Ek stem in tot Sisonke Community Network POPIA-datareëls en privaat bladsy-isolasievoorwaardes.',
      'Ke dumelana le melao ya datha ya POPIA ya Sisonke Community Network le dipeelo tša sephiri.',
      'Ke dumelana le melao ya tshedimosetso ya POPIA ya Sisonke Community Network le dipeelo tsa sephiri.',
      'Ke lumellana le melao ya lintlha ya POPIA ya Sisonke Community Network le dipehelo tsa lekunutu.',
      'Ndza pfumela eka milawu ya vuxokoxoko ya POPIA ya Sisonke Community Network na ku avanyisiwa ka matluka.',
      'Ngiyavuma emitsetfweni yedata ye-POPIA yeSisonke Community Network nekwehlukaniswa kwemakhasi.',
      'Ndi tendelana na milayo ya data ya POPIA ya Sisonke Community Network na u fhambanywa ha masiaṱari.',
      'Ngiyavuma emithethweni yedatha ye-POPIA ye-Sisonke Community Network nokuhlukaniswa kwamakhasi.',
    ],
    'Select role, confirm honesty pledge & POPIA to proceed': [
      'Khetha indima, qinisekisa ukwethembeka ne-POPIA ukuze uqhubeke',
      'Khetha indima, qinisekisa isifungo ne-POPIA ukuqhubeka',
      'Kies rol, bevestig eerlikheidsbelofte & POPIA om voort te gaan',
      'Kgetha karolo, netefatša boikano le POPIA go tšwela pele',
      'Tlhopha seabe, netefatsa boikano le POPIA go tswelela',
      'Kgetha karolo, netefatsa boikano le POPIA ho tswela pele',
      'Hlawula ntirho, tiyisisa xihlambanyo na POPIA ku ya emahlweni',
      'Khetsa indzima, cinisekisa setsembiso ne-POPIA kute uchubeke',
      'Nangani mushumo, khwaṱhisedzani vhufulufhedzei na POPIA u bvela phanḓa',
      'Khetha indima, qinisekisa isibopho ne-POPIA bona uragele phambili',
    ],
    'Select a role above to unlock your role-specific registration fields.': [
      'Khetha indima ngenhla ukuze uvule izinkambu zokubhalisa zendima yakho.',
      'Khetha indima apha ngasentla ukuze uvule iindawo zobhaliso zendima yakho.',
      'Kies ’n rol hierbo om jou rol-spesifieke registrasievelde te ontsluit.',
      'Kgetha karolo ka godimo go bula dikarolo tša boingwadišo tša karolo ya gago.',
      'Tlhopha seabe fa godimo go bula dikarolo tsa ikwadiso tsa seabe sa gago.',
      'Kgetha karolo ka hodimo ho bula dikarolo tsa boingodiso tsa karolo ya hao.',
      'Hlawula ntirho laha henhla ku pfula swiyenge swo tsarisa swa ntirho wa wena.',
      'Khetsa indzima ngenhla kute uvule tinkambu tekubhalisa tendzima yakho.',
      'Nangani mushumo afho nṱha u itela u vula zwipiḓa zwa u ṅwalisa zwa mushumo waṋu.',
      'Khetha indima ngehla bona uvule iinkambu zokutlolisa zendima yakho.',
    ],
    'Community Member Details': ['Imininingwane Yelungu Lomphakathi', 'Iinkcukacha Zelungu Loluntu', 'Gemeenskapslid-besonderhede', 'Dintlha tša Leloko la Setšhaba', 'Dintlha tsa Leloko la Setshaba', 'Lintlha tsa Setho sa Setjhaba', 'Vuxokoxoko bya Xirho xa Muganga', 'Imininingwane Yelilunga Lemphakatsi', 'Zwidodombedzwa zwa Muraḓo wa Tshitshavha', 'Imininingwana Yelunga Lomphakathi'],
    'Donor Profile Details': ['Imininingwane Yephrofayela Yomnikeli', 'Iinkcukacha Zeprofayile Yomnikeli', 'Skenkerprofiel-besonderhede', 'Dintlha tša Profaele ya Mofani', 'Dintlha tsa Porofaele ya Moabi', 'Lintlha tsa Profaele ya Mofani', 'Vuxokoxoko bya Phurofayili ya Munyikeri', 'Imininingwane Yephrofayela Yemnikeli', 'Zwidodombedzwa zwa Phurofaiḽi ya Muṋei', 'Imininingwana Yephrofayela Yomnikeli'],
    'Volunteer Skills & Availability': ['Amakhono & Nokutholakala Kwevolontiya', 'Izakhono & Ukufumaneka Kwevolontiya', 'Vrywilliger Vaardighede & Beskikbaarheid', 'Mabokgoni & go Hwetšagala ga Moithaopi', 'Bokgoni le go Bonala ga Moithaopi', 'Tsebo le ho Fumaneha ha Moithaopi', 'Vutshila na Nkarhi wa Mupfuni', 'Emakhono & Kutfolakala Kwelivolontiya', 'Zwikili & U Wanala ha Muḓiṋekedzi', 'Amakghono & Ukufumaneka Kwevolontiya'],
    'Together We Build Stronger Communities. Proactive community intelligence connecting vulnerable wards, verified donors, NGOs, and volunteers across Africa.': [
      'Ngokubambisana Sakha Imiphakathi Enamandla. Ubuhlakani bomphakathi obuxhumanisa amawadi asengcupheni, abanikeli abaqinisekisiwe, ama-NGO namavolontiya kulo lonke elase-Afrika.',
      'Kunye Sakha Uluntu Olomeleleyo. Ubulumko boluntu obuxhumanisa amaphande asengozini, abanikeli abaqinisekisiweyo, ii-NGO namavolontiya kwi-Afrika iphela.',
      'Saam Bou Ons Sterker Gemeenskappe. Proaktiewe gemeenskapsintelligensie wat kwesbare wyke, geverifieerde skenkers, NRO’s en vrywilligers regoor Afrika verbind.',
      'Mmogo Re Aga Ditšhaba tše Maatla. Bohlale bja setšhaba bjo bo kgokaganyago diwate tše di lego kotsing, bafani ba netefaditšwego, mekgatlo le baithaopi go ralala Afrika.',
      'Mmogo Re Aga Ditshaba tse di Nonofileng. Kitso ya setshaba e e golaganyang diwate tse di bokoa, baabi ba ba netefaditsweng le baithaopi mo Afrika.',
      'Mmoho Re Haha Ditjhaba tse Matla. Bohlale ba setjhaba bo kopanyang diwate tse kotsing, bafani ba netefaditsweng, mekgatlo le baithaopi ho pholletsa le Afrika.',
      'Kun’we Hi Aka Miganga Leyi Tiyeke. Vutlhari bya muganga lebyi hlanganisaka tiwadi leti nga ekhombyeni, vanyikeri lava tiyisisiweke na vapfuni eAfrika.',
      'Ngekubambisana Sakha Imiphakatsi Lenemandla. Buhlakani bemphakatsi lobuhlanganisa emawadi lasengcupheni, banikeli labacinisekisiwe nemavolontiya kulo lonkhe lase-Afrika.',
      'Roṱhe Ri Fhaṱa Zwitshavha Zwi re na Maanḓa. Vhuṱali ha tshitshavha vhu ṱumanyaho wadi dzi re kha khombo, vhaṋei vho khwaṱhisedzwaho na vhaḓiṋekedzi Afrika yoṱhe.',
      'Ngokuhlanganyela Sakha Imiphakathi Enamandla. Ilwazi lomphakathi elihlanganisa amawadi asengozini, abanikeli abaqinisekisiweko namavolontiya kiyo yoke i-Afrika.',
    ],
    "Community dignity comes first: urgent food needs, donations, and distribution impact are verified transparently without exposing vulnerable families' personal details, while strict ownership checks keep every user's personal page and submissions isolated.": [
      'Isithunzi somphakathi siza kuqala: izidingo zokudla eziphuthumayo, iminikelo nokulethwa kuqinisekiswa ngokusobala ngaphandle kokudalula imininingwane yemindeni, kanti ukuhlolwa okuqinile kugcina ikhasi lomsebenzisi ngamunye lihlukanisiwe.',
      'Isidima soluntu siza kuqala: iimfuno zokutya ezingxamisekileyo, iminikelo nempembelelo yokuhanjiswa ziqinisekiswa elubala ngaphandle kokudiza iinkcukacha zeentsapho, ngeli xesha ukhuselo lugcina iphepha lomntu ngamnye lahluliwe.',
      'Gemeenskapswaardigheid kom eerste: dringende voedselbehoeftes, skenkings en verspreidingsimpak word deursigtig geverifieer sonder om gesinne se persoonlike data bloot te stel, terwyl streng eienaarskapskontroles elke gebruiker se bladsy geïsoleer hou.',
      'Seriti sa setšhaba se tla pele: dinyakwa tša dijo tša tšhoganetšo, dineelo le kabo di netefatšwa ka ponaletšo ntle le go utolla dintlha tša malapa, mola taolo e tiilego e boloka letlakala la mošomiši le arogantšwe.',
      'Seriti sa setshaba se tla pele: ditlhoko tsa dijo tse di potlakileng, dimpho le kabo di netefadiwa ka ponaletso kwantle ga go senola tshedimosetso ya malapa, fa taolo e e tiileng e boloka tsebe ya modirisi e kgaogantswe.',
      'Seriti sa setjhaba se tla pele: ditlhoko tsa dijo tse potlakileng, dineelo le kabo di netefatswa pepeneneng ntle le ho senola ditaba tsa malapa, ha taolo e tiileng e boloka leqephe la mosebedisi le arohane.',
      'Xindzhuti xa muganga xi rhanga emahlweni: swilaveko swa swakudya swo hatlisa na minyikelo swi tiyisisiwa hi ku baseka handle ko paluxa vuxokoxoko bya mindyangu, kasi vulawuri byi hlayisa matluka ma avanyisiwile.',
      'Sitfunti semphakatsi sita kucala: tidzingo tekudla letiphutfumako, iminikelo nekuhanjiswa kucinisekiswa ngalokusobala ngaphandle kwekudalula imininingwane yemindeni, futsi likhasi lemuntfu ngamunye lihlukanisiwe.',
      'Tshirunzi tsha tshitshavha tshi ḓa phanḓa: zwiṱoḓea zwa zwiḽiwa zwa tshiṱavhanya na mpho zwi khwaṱhisedzwa khagala hu si na u bvisela khagala zwidodombedzwa zwa miṱa, ngeno siaṱari ḽa mushumisi ḽi tshi dzula ḽo fhambanywa.',
      'Isithunzi somphakathi siza phambili: iindingo zokudla eziphuthumako, iminikelo nokulethwa kuqinisekiswa ngokucacileko ngaphandle kokudalula imininingwana yemindeni, begodu ikhasi lomsebenzisi ngamunye lihlala lihlukanisiwe.',
    ],
    'Verified Food Relief': ['Usizo Lokudla Oluqinisekisiwe', 'Uncedo Lokutya Oluqinisekisiweyo', 'Geverifieerde Voedselhulp', 'Thušo ya Dijo ye e Netefaditšwego', 'Thuso ya Dijo e e Netefaditsweng', 'Thuso ya Dijo e Netefaditsweng', 'Mpfuno wa Swakudya lowu Tiyisisiweke', 'Lusito Lwekudla Lolucinisekisiwe', 'Thuso ya Zwiḽiwa yo Khwaṱhisedzwaho', 'Isizo Lokudla Eliqinisekisiweko'],
    'Interactive Ward Maps': ['Amamephu Amawadi Asebenzayo', 'Iimephu zeWadi Ezisebenzayo', 'Interaktiewe Wykskaarte', 'Dimmapa tša Diwate', 'Dimmapa tsa Diwate', 'Dimmapa tsa Diwate', 'Mimepe ya Tiwadi leyi Tirhaka', 'Emamephu Emawadi Lasebentako', 'Mmapa wa Wadi u Shumaho', 'Amamephu Wamawadi Asebenzako'],
    'Personal Page Isolation': ['Ukuhlukaniswa Kwamakhasi Omuntu', 'Ukwahlulwa Kwamaphepha Abucala', 'Persoonlike Bladsy-isolasie', 'Karoganyo ya Matlakala a Motho', 'Kgaoganyo ya Ditsebe tsa Motho', 'Karohanyo ya Maqephe a Motho', 'Ku Avanyisiwa ka Matluka ya Munhu', 'Kwehlukaniswa Kwemakhasi Emuntfu', 'U Fhambanywa ha Masiaṱari', 'Ukuhlukaniswa Kwamakhasi Womuntu'],
    'Youth Opportunities': ['Amathuba Entsha', 'Amathuba oLutsha', 'Jeuggeleenthede', 'Menyetla ya Bafsa', 'Ditshono tsa Basha', 'Menyetla ya Batjha', 'Mintirho ya Vantshwa', 'Ematfuba Elusha', 'Zwikhala zwa Vhaswa', 'Amathuba Welutjha'],
    'Designed and crafted by': ['Kwakhiwe futhi kwaklanywa ngu', 'Yenziwe kwaye yayilwa ngu', 'Ontwerp en gebou deur', 'E hlamilwe le go dirwa ke', 'E tlhamilwe le go dirwa ke', 'E qapilwe mme ya etswa ke', 'Swi endliwile no lulamisiwa hi', 'Kwakhiwe futsi kwaklanywa ngu', 'Yo sikwa na u vhumba nga', 'Kwakhiwe begodu kwatlanywa ngu'],
    '© 2026 Sisonke Community Network · Together We Build Stronger Communities': [
      '© 2026 Sisonke Community Network · Ngokubambisana Sakha Imiphakathi Enamandla',
      '© 2026 Sisonke Community Network · Kunye Sakha Uluntu Olomeleleyo',
      '© 2026 Sisonke Community Network · Saam Bou Ons Sterker Gemeenskappe',
      '© 2026 Sisonke Community Network · Mmogo Re Aga Ditšhaba tše Maatla',
      '© 2026 Sisonke Community Network · Mmogo Re Aga Ditshaba tse di Nonofileng',
      '© 2026 Sisonke Community Network · Mmoho Re Haha Ditjhaba tse Matla',
      '© 2026 Sisonke Community Network · Kun’we Hi Aka Miganga Leyi Tiyeke',
      '© 2026 Sisonke Community Network · Ngekubambisana Sakha Imiphakatsi Lenemandla',
      '© 2026 Sisonke Community Network · Roṱhe Ri Fhaṱa Zwitshavha Zwi re na Maanḓa',
      '© 2026 Sisonke Community Network · Ngokuhlanganyela Sakha Imiphakathi Enamandla',
    ],
    'Admin': ['Umphathi', 'Umlawuli', 'Admin', 'Molaodi', 'Motsamaisi', 'Motsamaisi', 'Mufambisi', 'Umphatsi', 'Mulangi', 'Umlawuli'],
    'Sign In to Admin Desk': ['Ngena Edesikini Lomphathi', 'Ngena kwiDesika yoMlawuli', 'Teken In by Admin-lessenaar', 'Tsena Tesekeng ya Molaodi', 'Tsena mo Tafoleng ya Motsamaisi', 'Kena Tafoleng ya Motsamaisi', 'Nghena eka Desika ya Mufambisi', 'Ngena Edesikini Lemuphatsi', 'Dzhenani kha Ḓesike ya Mulangi', 'Ngena Edesikini Lomlawuli'],
    'Got It': ['Ngiyezwa', 'Ndiyakuqonda', 'Ek Verstaan', 'Ke Kwešišitše', 'Ke Tlhalogantse', 'Ke Utlwisisa', 'Ndza Twisisa', 'Ngiyacondza', 'Ndo Zwi Pfesesa', 'Ngiyazwisisa'],

    // Workspace Controls, Matching Engine, Tour, Profile, Schemes & Appeals
    'Open this feature now →': ['Vula lesi sici manje →', 'Vula olu phawu ngoku →', 'Maak hierdie funksie nou oop →', 'Bula sebopego se bjale →', 'Bula karolo e jaanong →', 'Bula tshebetso ena jwale →', 'Pfula xiyenge lexi sweswi →', 'Vula lesici nyalo →', 'Vulani tshishumiswa itshi zwino →', 'Vula ikghono leli nje →'],
    '← Previous': ['← Okwedlule', '← Ngaphambili', '← Vorige', '← Ya go feta', '← E e fetileng', '← E fetileng', '← Leswi hundzeke', '← Lokwendzulile', '← Zwo fhelaho', '← Okudlulileko'],
    'Previous': ['Okwedlule', 'Ngaphambili', 'Vorige', 'Ya go feta', 'E e fetileng', 'E fetileng', 'Leswi hundzeke', 'Lokwendzulile', 'Zwo fhelaho', 'Okudlulileko'],
    'Next →': ['Okulandelayo →', 'Okulandelayo →', 'Volgende →', 'E latelago →', 'E e latelang →', 'E latelang →', 'Lexi landzelaka →', 'Lokulandzelako →', 'Tshi tevhelaho →', 'Okulandelako →'],
    'Next': ['Okulandelayo', 'Okulandelayo', 'Volgende', 'E latelago', 'E e latelang', 'E latelang', 'Lexi landzelaka', 'Lokulandzelako', 'Tshi tevhelaho', 'Okulandelako'],
    'Close Tour': ['Vala Uhambo', 'Vala Ukhenketho', 'Sluit Toer', 'Tswalela Leeto', 'Tswala Loeto', 'Kwala Leeto', 'Pfala Riendzo', 'Vala Luhambo', 'Valani Lwendo', 'Vala Ikhambo'],
    'Identified Place (Approximate)': ['Indawo Ekhonjiwe (Elilinganiselwe)', 'Indawo Echongiweyo', 'Geïdentifiseerde Plek (Benaderd)', 'Lefelo le le Hweditšwego', 'Lefelo le le Lemogilweng', 'Sebaka se Hlwailweng', 'Ndzhawu leyi Kombiweke', 'Indzawo Lekhonjiwe', 'Fhethu ho Topodzwaho', 'Indawo Ekhonjiweko'],
    'Search donor needs near here': ['Sesha izidingo zomnikeli eduze nalapha', 'Khangela iimfuno zomnikeli kufuphi apha', 'Soek skenkerbehoeftes naby hier', 'Nyaka dinyakwa tša mofani kgauswi le mo', 'Batla ditlhoko tsa moabi gaufi le fa', 'Batla ditlhoko tsa mofani haufi le mona', 'Lava swilaveko swa munyikeri ekusuhi', 'Sesha tidzingo temnikeli edvute nalapha', 'Ṱoḓani zwiṱoḓea zwa muṋei tsini', 'Funa iindingo zomnikeli eduze nalapha'],
    'Your Selected / Current Location': ['Indawo Yakho Ekhethiwe / Yamanje', 'Indawo Yakho Ekhethiweyo / Yangoku', 'Jou Geselekteerde / Huidige Ligging', 'Lefelo la Gago la Bjale', 'Lefelo la Gago la Gompieno', 'Sebaka sa Hao sa Hona Jwale', 'Ndzhawu ya Wena ya Sweswi', 'Indzawo Yakho Lenyalo', 'Fhethu haṋu ha Zwino', 'Indawo Yakho Ekhethiweko / Yanje'],
    'Minor Privacy Shield Active': ['Isivikelo Sobumfihlo Bezingane Siyasebenza', 'Ikhaka Labucala Labantwana Liyasebenza', 'Minderjarige Privaatheidskild Aktief', 'Tšhireletšo ya Sephiri sa Bana e a Šoma', 'Tshireletso ya Bana e a Dira', 'Tshireletso ya Bana e a Sebetsa', 'Xisirhelelo xa Vantshwa xi Tirha', 'Sivikelo Semfihlo Sebantfwana Siyasebenta', 'Tsireledzo ya Vhana i khou Shuma', 'Isivikelo Sobumfihlo Babantwana Siyasebenza'],
    'Save Biography & Profile': ['Gcina Umlando & Iphrofayela', 'Gcina Imbali & Iprofayile', 'Stoor Biografie & Profiel', 'Boloka Histori & Profaele', 'Boloka Botshelo & Porofaele', 'Boloka Pale & Profaele', 'Hlayisa Matimu & Phurofayili', 'Gcina Umlandvo & Iphrofayela', 'Vhulungani Ḓivhazwakale & Phurofaiḽi', 'Beka Umlando & Iphrofayela'],
    'Update Password': ['Buyekeza Iphasiwedi', 'Hlaziya Igama Lokugqitha', 'Werk Wagwoord Op', 'Mpshafatša Lentšuphetišo', 'Ntshwafatsa Lefokopheto', 'Ntjhafatsa Phasewete', 'Antswa Rito-xihundla', 'Buyeketa Libito Lemfihlo', 'Khwinifhadzani Phasiwede', 'Buyekeza Iphasiwedi'],
    'INTELLIGENT REAL-TIME MATCHING ENGINE': ['INJINI YOKUFANISA EHLAKANIPHILE NGESIKHATHI SANGEMPELA', 'INJINI YOKULUNGELELANISA NGEXESHA LOKWENYANI', 'INTELLIGENTE REËLE-TYD PASSING-ENJIN', 'ENTŠENE YA GO SWANTŠHA KA NAKO YA GONA BJALE', 'ENTŠENE YA NYALANYO YA NAKO YA TOTA', 'ENTJENE YA KOPANO YA NAKO YA NNETE', 'NJHINI YO HLANGANISA HI NKARHI WA SWESWI', 'INJINI YEKUFANISA NGESIKHATSI LESELE', 'INZHINI YA U PFANISA NGA TSHIFHINGA TSHA ZWINO', 'INJINI YOKUFANISA EHLAKANIPHILEKO NGESIKHATHI SANGEMPELA'],
    'Save Current Search': ['Gcina Ukusesha Kwamanje', 'Gcina Ukukhangela Kwangoku', 'Stoor Huidige Soektog', 'Boloka Nyako ya Bjale', 'Boloka Patlo ya Gompieno', 'Boloka Patlo ya Hona Jwale', 'Hlayisa Ku Lava ka Sweswi', 'Gcina Kusesha Kwanyalo', 'Vhulungani U Ṱoḓa ha Zwino', 'Beka Ukufuna Kwanje'],
    'Reset': ['Setha Kabusha', 'Cwangcisa kwakhona', 'Stel Terug', 'Beakanya gape', 'Simolola gape', 'Seta botjha', 'Tlhelela eku sunguleni', 'Seta kabusha', 'Dzudzanyani hafhu', 'Hlela kabutjha'],
    'Boys 13–20 · Clothing': ['Abafana 13–20 · Izingubo', 'Amakhwenkwe 13–20 · Impahla', 'Seuns 13–20 · Klere', 'Bašemane 13–20 · Diaparo', 'Basimane 13–20 · Diaparo', 'Bashemane 13–20 · Diaparo', 'Vafana 13–20 · Swiambalo', 'Bafana 13–20 · Tingubo', 'Vhatukana 13–20 · Zwiambaro', 'Abesana 13–20 · Izambatho'],
    'Girls 13–20 · Uniforms': ['Amantombazane 13–20 · Imifaniswano', 'Amantombazana 13–20 · Iyunifomu', 'Meisies 13–20 · Skooldrag', 'Basetsana 13–20 · Yunifomo', 'Basetsana 13–20 · Yunifomo', 'Banana 13–20 · Yunifomo', 'Vanhwanyana 13–20 · Yunifomo', 'Emantfombatana 13–20 · Emayunifomu', 'Vhasidzana 13–20 · Yunifomo', 'Abentazana 13–20 · Iyunifomu'],
    'Children · Food': ['Izingane · Ukudla', 'Abantwana · Ukutya', 'Kinders · Kos', 'Bana · Dijo', 'Bana · Dijo', 'Bana · Dijo', 'Vana · Swakudya', 'Bantfwana · Kudla', 'Vhana · Zwiḽiwa', 'Abantwana · Ukudla'],
    'Families · Groceries': ['Imindeni · Igrosa', 'Iintsapho · Igrosari', 'Gesinne · Kruideniersware', 'Malapa · Dijo tša Lapa', 'Malapa · Dijo tsa Lolwapa', 'Malapa · Dijo tsa Lelapa', 'Mindyangu · Swakudya', 'Imindeni · Igrosa', 'Miṱa · Zwiḽiwa', 'Imindeni · Igrosa'],
    'Students · Laptops': ['Abafundi · Amakhompuyutha', 'Abafundi · Iilaptop', 'Studente · Skootrekenaars', 'Baithuti · Dikhomphutha', 'Baithuti · Dikhomphutha', 'Baithuti · Dikhomphutha', 'Swichudeni · Tilaptop', 'Bafundzi · Emalaptop', 'Vhaḓivhi · Dziḽepuṱhopho', 'Abafundi · Amakhompyutha'],
    'Elderly · Blankets': ['Asebekhulile · Izingubo Zokulala', 'Abadala · Iingubo', 'Bejaardes · Komberse', 'Batšofadi · Mapai', 'Bagolo · Dikobo', 'Maqheku · Dikobo', 'Lavakulu · Minkumba', 'Labadzala · Emabhayi', 'Vhakalaha · Nguvho', 'Abadala · Iingubo Zokulala'],
    'Schools · Stationery': ['Izikole · Izinsiza Zokubhala', 'Izikolo · Izixhobo Zokubhala', 'Skole · Skryfbehoeftes', 'Dikolo · Didirišwa tša go Ngwala', 'Dikolo · Didirisiwa tsa go Kwala', 'Dikolo · Disebediswa tsa ho Ngola', 'Swikolo · Switirhisiwa swo Tsala', 'Tikolo · Tintfo Tekubhala', 'Zwikolo · Zwiṅwalisi', 'Iinkolo · Izinto Zokutlola'],
    'Pledge Donation': ['Thembisa Umnikelo', 'Thembisa Umnikelo', 'Beloof Skenking', 'Tshepiša Mpho', 'Solofetsa Mpho', 'Tshepisa Mpho', 'Tshembisa Munyikelo', 'Tsembisa Umnikelo', 'Fhulufhedzisani Mpho', 'Thembisa Umnikelo'],
    'View on Map': ['Buka Emephini', 'Jonga eMephini', 'Sien op Kaart', 'Bona Mmapeng', 'Bona mo Mmapeng', 'Sheba Mmapeng', 'Vona eka Mmepe', 'Buka Emephini', 'Vhonani kha Mmapa', 'Bona Emephini'],
    'Confirm Donation Pledge': ['Qinisekisa Isithembiso Somnikelo', 'Qinisekisa Isithembiso Somnikelo', 'Bevestig Skenkingsbelofte', 'Netefatša Kholofetšo ya Mpho', 'Netefatsa Tsholofetso ya Mpho', 'Netefatsa Tshepiso ya Mpho', 'Tiyisisa Xitshembiso xa Munyikelo', 'Cinisekisa Sitsembiso Semnikelo', 'Khwaṱhisedzani Fhulufhedziso ḽa Mpho', 'Qinisekisa Isithembiso Somnikelo'],
    'Open Verification & Role Settings': ['Vula Ukuqinisekiswa & Izindima', 'Vula Uqinisekiso & Iisetingi', 'Open Verifikasie & Rolinstellings', 'Bula Netefatšo & Dipeakanyo', 'Bula Netefatso & Dithulaganyo', 'Bula Netefatso & Ditlhophiso', 'Pfula Ku Tiyisisa & Malulamisele', 'Vula Kucinisekiswa & Tilungiselelo', 'Vulani Khwaṱhisedzo & Dzisetingi', 'Vula Ukuqinisekiswa & Iindima'],
    'Switch My Account Role': ['Shintsha Indima Ye-akhawunti Yami', 'Tshintsha Indima ye-Akhawunti Yam', 'Wissel My Rekeningrol', 'Fetola Karolo ya Akhaonto ya Ka', 'Fetola Seabe sa Akhaonto ya Me', 'Fetola Karolo ya Akhaonto ya Ka', 'Cinca Ntirho wa Akhonto ya Mina', 'Gucula Indzima Ye-akhawunti Yami', 'Shandukisani Mushumo wa Akhaunthu', 'Tjhugulula Indima Ye-akhawunti Yami'],
    'Switch Role': ['Shintsha Indima', 'Tshintsha Indima', 'Wissel Rol', 'Fetola Karolo', 'Fetola Seabe', 'Fetola Karolo', 'Cinca Ntirho', 'Gucula Indzima', 'Shandukisani Mushumo', 'Tjhugulula Indima'],
    'Save My Profile': ['Gcina Iphrofayela Yami', 'Gcina Iprofayile Yam', 'Stoor My Profiel', 'Boloka Profaele ya Ka', 'Boloka Porofaele ya Me', 'Boloka Profaele ya Ka', 'Hlayisa Phurofayili ya Mina', 'Gcina Iphrofayela Yami', 'Vhulungani Phurofaiḽi Yanga', 'Beka Iphrofayela Yami'],
    'Submit New Request': ['Thumela Isicelo Esisha', 'Ngenisa Isicelo Esitsha', 'Dien Nuwe Versoek In', 'Romela Kgopelo e Mpsha', 'Romela Kopo e Ntšha', 'Romela Kopo e Ntjha', 'Rhumela Xikombelo Xintshwa', 'Tfumela Sicelo Lesisha', 'Rumelani Khumbelo Ntswa', 'Thumela Isibawo Esitjha'],
    'Browse Opportunities': ['Phequlula Amathuba', 'Khangela Amathuba', 'Blaai deur Geleenthede', 'Lebelela Menyetla', 'Lebelela Ditshono', 'Sheba Menyetla', 'Languta Mintirho', 'Buka Ematfuba', 'Ṱolani Zwikhala', 'Hlola Amathuba'],
    'Register Donation': ['Bhalisa Umnikelo', 'Bhalisa Umnikelo', 'Registreer Skenking', 'Ngwadiša Mpho', 'Kwadisa Mpho', 'Ngolisa Mpho', 'Tsarisa Munyikelo', 'Bhalisa Umnikelo', 'Ṅwalisani Mpho', 'Tlolisa Umnikelo'],
    'Register Skills': ['Bhalisa Amakhono', 'Bhalisa Izakhono', 'Registreer Vaardighede', 'Ngwadiša Mabokgoni', 'Kwadisa Bokgoni', 'Ngolisa Tsebo', 'Tsarisa Vutshila', 'Bhalisa Emakhono', 'Ṅwalisani Zwikili', 'Tlolisa Amakghono'],
    'Browse Tasks': ['Phequlula Imisebenzi', 'Khangela Imisebenzi', 'Blaai deur Take', 'Lebelela Mešomo', 'Lebelela Ditiro', 'Sheba Mesebetsi', 'Languta Mintirho', 'Buka Imisebenti', 'Ṱolani Mishumo', 'Hlola Imisebenzi'],
    'Confirm Receipt': ['Qinisekisa Ukuthola', 'Qinisekisa Ukufumana', 'Bevestig Ontvangs', 'Netefatša Kamogelo', 'Netefatsa Kamogelo', 'Netefatsa Kamohelo', 'Tiyisisa Ku Amukela', 'Cinisekisa Kutfola', 'Khwaṱhisedzani U Ṱanganedza', 'Qinisekisa Ukufumana'],
    '+ Add Verified Scheme': ['+ Engeza Uhlelo Oluqinisekisiwe', '+ Yongeza Isikimu Esiqinisekisiweyo', '+ Voeg Geverifieerde Skema By', '+ Oketša Lenaneo le le Netefaditšwego', '+ Oketsa Lenaneo le le Netefaditsweng', '+ Kenya Lenaneo le Netefaditsweng', '+ Engetela Nongonoko lowu Tiyisisiweke', '+ Yengeta Luhlelo Lolucinisekisiwe', '+ Engedzani Mbekanyo yo Khwaṱhisedzwaho', '+ Engeza Ihlelo Eliqinisekisiweko'],
    'Publish Verified Scheme': ['Shicilela Uhlelo Oluqinisekisiwe', 'Papasha Isikimu Esiqinisekisiweyo', 'Publiseer Geverifieerde Skema', 'Phatlalatša Lenaneo', 'Phatlalatsa Lenaneo', 'Phallatsa Lenaneo', 'Kandziyisa Nongonoko', 'Shicilela Luhlelo', 'Phadzaladzani Mbekanyo', 'Memezela Ihlelo'],
    'Verified Official': ['Okusemthethweni Okuqinisekisiwe', 'Okusemthethweni Okuqinisekisiweyo', 'Geverifieerde Amptelik', 'Ya Semmušo ye e Netefaditšwego', 'Ya Semmuso e e Netefaditsweng', 'Ya Semmuso e Netefaditsweng', 'Ya Ximfumo leyi Tiyisisiweke', 'Lokusemtsetfweni Lokucinisekisiwe', 'Tsha Tshiimiswa tsho Khwaṱhisedzwaho', 'Okusemthethweni Okuqinisekisiweko'],
    'Submit Report': ['Thumela Umbiko', 'Ngenisa Ingxelo', 'Dien Verslag In', 'Romela Pego', 'Romela Pego', 'Romela Tlaleho', 'Rhumela Xiviko', 'Tfumela Umbiko', 'Rumelani Muvhigo', 'Thumela Umbiko'],
    'Uphold': ['Sekela', 'Xhasa', 'Handhaaf', 'Thekga', 'Tshegetsa', 'Tshehetsa', 'Seketela', 'Sekela', 'Tikedzani', 'Sekela'],
    'Decline': ['Yenqaba', 'Yala', 'Wys Af', 'Gana', 'Gana', 'Hana', 'Ala', 'Yenqaba', 'Hana', 'Yala'],
    'Role': ['Indima', 'Indima', 'Rol', 'Karolo', 'Seabe', 'Karolo', 'Ntirho', 'Indzima', 'Mushumo', 'Indima'],
    'Pending': ['Kulindile', 'Ilindile', 'Hangende', 'E Letile', 'E Letile', 'E Emetse', 'Ku Rindzele', 'Kulindzile', 'Zwo Lindela', 'Kulindile'],
    'Status': ['Isimo', 'Imeko', 'Status', 'Maemo', 'Maemo', 'Boemo', 'Xiyimo', 'Simo', 'Tshiimo', 'Ubujamo'],
    'Action': ['Isenzo', 'Isenzo', 'Aksie', 'Kgato', 'Kgato', 'Ketso', 'Go Endla', 'Sento', 'Nyito', 'Isenzo'],

    // Pan-African Country & Settlement Registration Fields
    'Country (54 African Nations)': [
      'Izwe (Amazwe angama-54 e-Afrika)', 'Ilizwe (Amazwe angama-54 e-Afrika)', 'Land (54 Afrika-nasies)',
      'Naga (Dinaga tše 54 tša Afrika)', 'Lefatshe (Dinaga tse 54 tsa Afrika)', 'Naha (Dinaha tse 54 tsa Afrika)',
      'Tiko (Matiko ya 54 ya Afrika)', 'Live (Emave langu-54 e-Afrika)', 'Shango (Mashango a 54 a Afrika)', 'Inarha (Iinarha ezi-54 ze-Afrika)',
    ],
    'District / Municipality': [
      'Isifunda / Umasipala', 'Isithili / Umasipala', 'Distrik / Munisipaliteit',
      'Selete / Masepala', 'Kgaolo / Mmasepala', 'Setereke / Masepala',
      'Xifundzhantsongo / Masipala', 'Sifundza / Masipala', 'Tshiṱiriki / Masipala', 'Isigaba / Umasipala',
    ],
    'Village / Township / Ward Name': [
      'Igama Lomuzi / Ilokishi / Iwadi', 'Igama leLali / iLokishi / iWadi', 'Dorp / Township / Wyk Naam',
      'Leina la Motse / Lokeišene / Wate', 'Leina la Motse / Lokeišene / Wate', 'Lebitso la Motse / Toropo / Wate',
      'Vito ra Muti / Lokixini / Wadi', 'Libito Lemuti / Lilokishi / Iwadi', 'Dzina ḽa Muḓi / Lokhishini / Wadi', 'Ibizo Lomuzi / Ilokitjhi / Iwadi',
    ],
    'Preferred Language / Dialect': [
      'Ulimi Oluthandwayo / Ulimi Lwesifunda', 'Ulwimi Olukhethwayo', 'Voorkeurtaal / Dialek',
      'Polelo ye e Kgethwago', 'Puo e e Tlhopiwang', 'Puo e Kgethoang',
      'Ririmi Leri Hlawuriweke', 'Lulwimi Lolukhetsiwako', 'Luambo lwo Nangiwaho', 'Ilimi Elikhethiweko',
    ],
    'Browse All 54 Countries & Languages': [
      'Phequlula Amazwe angama-54 & Izilimi', 'Khangela Amazwe angama-54 & Iilwimi', 'Blaai deur 54 Lande & Tale',
      'Lebelela Dinaga tše 54 & Dipolelo', 'Lebelela Dinaga tse 54 & Dipuo', 'Sheba Dinaha tse 54 & Dipuo',
      'Languta Matiko ya 54 & Tindzimi', 'Buka Emave langu-54 & Tilwimi', 'Ṱolani Mashango a 54 & Nyambo', 'Hlola Iinarha ezi-54 & Amalimi',
    ],
    'Your Village, Township, or Ward': [
      'Umuzi Wakho, Ilokishi, noma Iwadi', 'Ilali Yakho, iLokishi, okanye iWadi', 'Jou Dorp, Township of Wyk',
      'Motse wa Gago, Lokeišene, goba Wate', 'Motse wa Gago, Lokeišene, kgotsa Wate', 'Motse wa Hao, Toropo, kapa Wate',
      'Muti wa Wena, Lokixini, kumbe Wadi', 'Umuti Wakho, Lilokishi, noma Iwadi', 'Muḓi waṋu, Lokhishini, kana Wadi', 'Umuzi Wakho, Ilokitjhi, namkha Iwadi',
    ],
    'Village': ['Umuzi / Isigodi', 'Ilali', 'Dorp', 'Motse', 'Motse', 'Motse', 'Muti', 'Umuti', 'Muḓi', 'Umuzi'],
    'Township': ['Ilokishi', 'Ilokishi', 'Township', 'Lokeišene', 'Lokeišene', 'Toropo', 'Lokixini', 'Lilokishi', 'Lokhishini', 'Ilokitjhi'],
    'Ward': ['Iwadi', 'Iwadi', 'Wyk', 'Wate', 'Wate', 'Wate', 'Wadi', 'Iwadi', 'Wadi', 'Iwadi'],
    'Suburb': ['Indawo Yasedolobheni', 'Umhlaba Wasedolophini', 'Voorstad', 'Sebaka sa Toropo', 'Karolo ya Toropo', 'Setereke', 'Xidorobeni', 'Indzawo Yasedolobheni', 'Dhorobo', 'Indawo Yedorobheni'],
    'Settlement': ['Indawo Yokuhlala', 'Indawo Yokuhlala', 'Nedersetting', 'Bodulo', 'Bonno', 'Bodulo', 'Ndzhawu ya Vutshamo', 'Indzawo Yekuhlala', 'Vhudzulo', 'Indawo Yokuhlala'],
    'Pin GPS (Optional)': [
      'Khomba nge-GPS (Ngokuzithandela)', 'Phawula nge-GPS (Ngokuzithandela)', 'Merk GPS (Opsioneel)',
      'Swaya GPS (Boikgethelo)', 'Tshwaya GPS (Boitlhophelo)', 'Tshwaya GPS (Ka Boikgethelo)',
      'Fungha GPS (Ku Hlawula)', 'Khomba nge-GPS (Ngokutitsandzela)', 'Swayani GPS (Zwi si na Khombekedzo)', 'Tshwaya nge-GPS (Ngokuzikhethela)',
    ],
    'Official:': ['Okusemthethweni:', 'Okusemthethweni:', 'Amptelik:', 'Ya Semmušo:', 'Ya Semmuso:', 'Ya Semmuso:', 'Ya Ximfumo:', 'Lokusemtsetfweni:', 'Zwa Tshiimiswa:', 'Okusemthethweni:'],
    'Widely spoken:': ['Okukhulunywa kabanzi:', 'Ethethwa ngokubanzi:', 'Wyd gepraat:', 'Ye e Bolelwago Kudu:', 'E e Buiwang Thata:', 'E Buuoang Haholo:', 'Leri Vulavuriwaka:', 'Lokukhulunywa Kakhulu:', 'Zwi Ambiwaho Nga Maanda:', 'Okukhulunywa Khulu:'],
  };

  // Pan-African & Regional Languages translation table keyed by English -> { langCode: translated }
  const PAN_AFRICAN_ROWS = {
    'Sign In': {
      fr: 'Connexion', ar: 'تسجيل الدخول', pt: 'Entrar', es: 'Iniciar sesión', sw: 'Ingia',
      am: 'ግባ', ha: 'Shiga', yo: 'Wọlé', ig: 'Banye', sn: 'Pinda', ny: 'Lowani',
      rw: 'Injira', so: 'Soo gal', om: 'Seeni', ln: 'Kɔ́ta', mg: 'Hiditra', wo: 'Dugg', ak: 'Kɔ mu', ti: 'እቶ',
    },
    'Create Account': {
      fr: 'Créer un compte', ar: 'إنشاء حساب', pt: 'Criar conta', es: 'Crear cuenta', sw: 'Fungua Akaunti',
      am: 'መለያ ፍጠር', ha: 'Buɗe Asusu', yo: 'Ṣẹ̀dá Àkọọ́lẹ̀', ig: 'Mepụta Akaụntụ', sn: 'Gadzira Akaundi', ny: 'Pangani Akaunti',
      rw: 'Fungura Konti', so: 'Abuur Akoon', om: 'Herrega Bani', ln: 'Fungola Konte', mg: 'Hamorona Kaonty', wo: 'Ubbi Kont', ak: 'Bue Akawntu', ti: 'ሕሳብ ፍጠር',
    },
    'How It Works': {
      fr: 'Comment ça marche', ar: 'كيف يعمل', pt: 'Como funciona', es: 'Cómo funciona', sw: 'Inavyofanya Kazi',
      am: 'እንዴት ይሰራል', ha: 'Yadda Yake Aiki', yo: 'Bí Ó Ṣe Ń Ṣiṣẹ́', ig: 'Otu O Si Arụ Ọrụ', sn: 'Zvinoshanda Sei', ny: 'Momwe Zimagwirira Ntchito',
      rw: 'Uko Bikora', so: 'Sida ay u shaqeyso', om: 'Akkamitti Hojjeta', ln: 'Ndenge Esalaka', mg: 'Ny Fomba Fiasany', wo: 'Naka Luy Doxee', ak: 'Sɛnea Ɛyɛ Adwuma', ti: 'ከመይ ይሰርሕ',
    },
    'About': {
      fr: 'À propos', ar: 'حول المنصة', pt: 'Sobre', es: 'Acerca de', sw: 'Kuhusu',
      am: 'ስለ እኛ', ha: 'Game da Mu', yo: 'Nípa Wa', ig: 'Gbasara Anyị', sn: 'Pamusoro Pedu', ny: 'Zokhudza Ife',
      rw: 'Ibyerekeye', so: 'Ku saabsan', om: 'Waa’ee Keenya', ln: 'Na ntina ya biso', mg: 'Momba Anay', wo: 'Ci Mbirum', ak: 'Yɛn Ho Nsɛm', ti: 'ብዛዕባና',
    },
    'Contact': {
      fr: 'Contact', ar: 'اتصل بنا', pt: 'Contacto', es: 'Contacto', sw: 'Wasiliana',
      am: 'ያግኙን', ha: 'Tuntuɓi', yo: 'Kàn sí wa', ig: 'Kpọtụrụ Anyị', sn: 'Bata Nesu', ny: 'Lumikizanani Nafe',
      rw: 'Twandikire', so: 'La xiriir', om: 'Nu Quunnamaa', ln: 'Solola na biso', mg: 'Mifandraisa', wo: 'Jokkoo', ak: 'Frɛ Yɛn', ti: 'ርኸቡና',
    },
    'Guided Tour': {
      fr: 'Visite guidée', ar: 'جولة إرشادية', pt: 'Visita guiada', es: 'Visita guiada', sw: 'Ziara ya Mwongozo',
      am: 'የተመራ ጉብኝት', ha: 'Zagayen Jagora', yo: 'Ìrìn-àjò Àtọ́nisọ́nà', ig: 'Njem Nduzi', sn: 'Rwendo Rwekutungamirira', ny: 'Ulendo Wotsogolera',
      rw: 'Urugendo Ruyobowe', so: 'Socdaal Hagid', om: 'Daawwannaa Qajeelfamaa', ln: 'Mobembo ya Botambwisi', mg: 'Fitsidihana Tarihina', wo: 'Gëstu bu Gindiku', ak: 'Akwankyerɛ Nkyerɛkyerɛmu', ti: 'መምርሒ ዙረት',
    },
    'Every community seen, every resource tracked end-to-end.': {
      fr: 'Chaque communauté visible, chaque ressource suivie de bout en bout.',
      ar: 'كل مجتمع مرئي، وكل مورد متتبع من البداية إلى التسليم.',
      pt: 'Cada comunidade vista, cada recurso acompanhado de ponta a ponta.',
      es: 'Cada comunidad visible, cada recurso rastreado de principio a fin.',
      sw: 'Kila jamii inaonekana, kila rasilimali inafuatiliwa mwanzo hadi mwisho.',
      am: 'እያንዳንዱ ማህበረሰብ ይታያል፣ እያንዳንዱ ሀብት ከመጀመሪያ እስከ መጨረሻ ይከታተላል።',
      ha: 'Kowace al’umma ana ganinta, kowane tallafi ana bin diddiginsa tun daga farko har ƙarshe.',
      yo: 'Gbogbo àwùjọ ni a rí, gbogbo ohun ìní ni a tọ́pinpin láti ìbẹ̀rẹ̀ dé òpin.',
      ig: 'A na-ahụ obodo ọ bụla, a na-eso akụkụ enyemaka ọ bụla site na mmalite ruo n’ọgwụgwụ.',
      sn: 'Nharaunda yega yega inoonekwa, chishandiso chega chega chinoteverwa kubva pakutanga kusvika pakupedzisira.',
      ny: 'Mudzi uliwonse umawonedwa, chithandizo chilichonse chimalondolozedwa kuyambira pachiyambi mpaka kumapeto.',
      rw: 'Buri muryango uraboneka, buri nkunga ikurikiranwa kuva itangira kugeza isohojwe.',
      so: 'Bulsho kasta waa la arkaa, kheyraad kasta waa la daba-galaa bilow ilaa dhammaad.',
      om: 'Hawaasni hunduu ni argama, qabeenyi hunduu jalqaba irraa hanga dhumaatti ni hordofama.',
      ln: 'Mboka nyonso emonani, lisalisi nyonso elandami banda ebandeli kino suka.',
      mg: 'Hita avokoa ny vondrom-piarahamonina rehetra, arahina hatrany am-piandohana ka hatramin’ny farany ny fanampiana.',
      wo: 'Gox bu nekk gis nañu ko, ndimbal bu nekk topp nañu ko ba ci mujj gi.',
      ak: 'Mpɔtam biara da adi, mmoa biara di akyi fi mfiase kosi awiei.',
      ti: 'ነፍሲ ወከፍ ማሕበረሰብ ይርአ፣ ነፍሲ ወከፍ ሓገዝ ካብ መጀመርታ ክሳብ መወዳእታ ይከታተል።',
    },
    'Unified community intelligence and accountable resource distribution connecting members, donors, volunteers, and platform administrators (including public oversight & reporting) across Africa.': {
      fr: 'Intelligence communautaire unifiée et distribution transparente des ressources reliant membres, donateurs, bénévoles et administrateurs à travers toute l’Afrique.',
      ar: 'منظومة ذكاء مجتمعي موحدة وتوزيع شفاف للموارد يربط الأعضاء والمتبرعين والمتطوعين ومديري المنصة في جميع أنحاء أفريقيا.',
      pt: 'Inteligência comunitária unificada e distribuição responsável de recursos ligando membros, doadores, voluntários e administradores em toda a África.',
      es: 'Inteligencia comunitaria unificada y distribución responsable de recursos que conecta a miembros, donantes, voluntarios y administradores en toda África.',
      sw: 'Mfumo wa pamoja wa taarifa za jamii na usambazaji wa rasilimali unaounganisha wanachama, wafadhili, wajitolea na wasimamizi kote barani Afrika.',
      am: 'በመላው አፍሪካ አባላትን፣ ለጋሾችን፣ በጎ ፈቃደኞችን እና አስተዳዳሪዎችን የሚያገናኝ የተቀናጀ የማህበረሰብ መረጃ እና ግልጽ የሀብት ስርጭት።',
      ha: 'Hanyar haɗin gwiwa ta al’umma da rarraba tallafi cikin gaskiya da ke haɗa mambobi, masu ba da tallafi, masu aikin sa kai da shugabanni a faɗin Afirka.',
      yo: 'Ìmọ̀ àwùjọ tó wà níṣọ̀kan àti pínpín ohun èlò lọ́nà tó ṣe kedere láàárín àwọn ọmọ ẹgbẹ́, olùfúnni, olùyọ̀ǹda àti olùdarí káàkiri Áfíríkà.',
      ig: 'Ọgụgụ isi obodo jikọtara ọnụ na nkesa akụ na ụba doro anya na-ejikọ ndị otu, ndị na-enye onyinye, ndị ọrụ afọ ofufo na ndị nchịkwa n’Africa niile.',
      sn: 'Ruzivo rwenharaunda rwakabatana uye kugovewa kwezvinhu zvine hudzamu kunobatanidza nhengo, vapi, vazvipiri nevatariri muAfrica yose.',
      ny: 'Nzeru za m’madera zogwirizana ndi kugawa zothandizira mokhulupirika zomwe zimalumikiza mamembala, opereka, odzipereka ndi oyang’anira ku Africa konse.',
      rw: 'Ubukangurambaga bw’abaturage n’ikwirakwizwa ry’inkunga rinyuze mu mucyo rihuza abanyamuryango, abaterankunga, abakorerabushake n’abayobozi muri Afurika yose.',
      so: 'Xogta bulshada oo midaysan iyo qaybinta kheyraadka oo daah-furan taasoo isku xirta xubnaha, deeq-bixiyayaasha, mutadawiciinta iyo maamulayaasha Afrika oo dhan.',
      om: 'Beekumsa hawaasaa walitti hidhamee fi raabsa qabeenyaa itti gaafatamummaa qabu kan miseensota, arjoomtoota, tola ooltotaa fi bulchitoota Afrikaa guutuu walquunnamsiisu.',
      ln: 'Mayele ya mboka esangisami mpe bokaboli ya bisaleli na bosembo oyo esangisaka basangani, bapesi, basali ya bolingo malamu mpe bakambi na Afrika mobimba.',
      mg: 'Fahaizana iraisan’ny fiarahamonina sy fizarana loharanon-karena mangarahara mampifandray mpikambana, mpanome, mpilatsaka an-tsitrapo ary mpitantana manerana an’i Afrika.',
      wo: 'Xam-xamu gox yi boole ak séddoo gu leer guy lëkkale mbooloo mi, joxekat yi, jaaykat yi ak saytukatu plateforme bi ci Afrig gépp.',
      ak: 'Mpɔtam nyansa a wɔaka abom ne mmoa kyɛ a ɛda adi pefee a ɛka asɔremma, adɔefo, atuhoamafo ne ahwɛfo bom wɔ Afrika nyinaa.',
      ti: 'ኣብ መላእ ኣፍሪቃ ኣባላት፣ ለገስቲ፣ ወለንተኛታትን ኣመሓደርትን ዘራኽብ ሓባራዊ ሓበሬታ ማሕበረሰብን ግሉጽ ምክፍፋል ሓገዝን።',
    },
    'Sign In to Workspace': {
      fr: 'Se connecter à l’espace', ar: 'الدخول إلى مساحة العمل', pt: 'Entrar no Espaço', es: 'Entrar al Espacio', sw: 'Ingia Kazini',
      am: 'ወደ መስሪያ ቦታ ግባ', ha: 'Shiga Wurin Aiki', yo: 'Wọlé sí Ibùdó Iṣẹ́', ig: 'Banye n’Ọrụ', sn: 'Pinda Munzvimbo Yebasa', ny: 'Lowani m’Malo Ogwirira',
      rw: 'Injira mu Kazi', so: 'Gal Goobta Shaqada', om: 'Bakka Hojiitti Seeni', ln: 'Kɔ́ta na Esika ya Mosala', mg: 'Hiditra amin’ny Sehatra', wo: 'Dugg ci Kër Liggéey', ak: 'Kɔ Adwumabea', ti: 'ናብ መስርሒ ቦታ እቶ',
    },
    'Create Verified Account': {
      fr: 'Créer un compte vérifié', ar: 'إنشاء حساب موثق', pt: 'Criar Conta Verificada', es: 'Crear Cuenta Verificada', sw: 'Fungua Akaunti Iliyothibitishwa',
      am: 'የተረጋገጠ መለያ ፍጠር', ha: 'Buɗe Ingantaccen Asusu', yo: 'Ṣẹ̀dá Àkọọ́lẹ̀ Tí A Fọwọ́ Sí', ig: 'Mepụta Akaụntụ Enyochara', sn: 'Gadzira Akaundi Yakasimbiswa', ny: 'Pangani Akaunti Yotsimikizika',
      rw: 'Fungura Konti Yemewe', so: 'Abuur Akoon La Xaqiijiyay', om: 'Herrega Mirkaneeffame Bani', ln: 'Fungola Konte Endimami', mg: 'Hamorona Kaonty Voamarina', wo: 'Ubbi Kont bu Wóor', ak: 'Bue Akawntu a Wɔagye Atom', ti: 'ዝተረጋገጸ ሕሳብ ፍጠር',
    },
    'WORKSPACE ACCESS': {
      fr: 'ACCÈS À L’ESPACE', ar: 'الدخول إلى مساحة العمل', pt: 'ACESSO AO ESPAÇO', es: 'ACCESO AL ESPACIO', sw: 'UINGIAJI KAZINI',
      am: 'የመስሪያ ቦታ መዳረሻ', ha: 'SHIGA WURIN AIKI', yo: 'ÌWỌLÉ IBÙDÓ IṢẸ́', ig: 'NBANYE EBE ỌRỤ', sn: 'KUPINDA MUBASA', ny: 'KULOWA M’MALO OGWIRIRA',
      rw: 'KWINJIRA MU KAZI', so: 'GELITAANKA SHAQADA', om: 'SEENSA BAKKA HOJII', ln: 'KOKƆ́TA NA MOSALA', mg: 'FIDIRANA SEHATRA', wo: 'DUGG CI LIGGÉEY', ak: 'ADWUMABEA KWAN', ti: 'መእተዊ መስርሒ ቦታ',
    },
    'Email Address': {
      fr: 'Adresse e-mail', ar: 'البريد الإلكتروني', pt: 'Endereço de e-mail', es: 'Correo electrónico', sw: 'Barua pepe',
      am: 'ኢሜይል አድራሻ', ha: 'Adireshin Imel', yo: 'Àdírẹ́sì Ímẹ́èlì', ig: 'Adreesị Ozi-e', sn: 'Kero re-Email', ny: 'Imelo',
      rw: 'Imeri', so: 'Ciwaanka Email-ka', om: 'Teessoo Iimeelii', ln: 'Adɛlɛsi ya Imeyili', mg: 'Adiresy Mailaka', wo: 'Màkkaan Email', ak: 'Email Adrɛs', ti: 'ኣድራሻ ኢመይል',
    },
    'Password': {
      fr: 'Mot de passe', ar: 'كلمة المرور', pt: 'Palavra-passe', es: 'Contraseña', sw: 'Nenosiri',
      am: 'የይለፍ ቃል', ha: 'Kalmar Sirri', yo: 'Ọ̀rọ̀ Aṣínà', ig: 'Okwuntụghe', sn: 'Pasiwedhi', ny: 'Mawu Achinsinsi',
      rw: 'Ijambobanga', so: 'Erayga sirta', om: 'Jecha Icciitii', ln: 'Mot ya kokɔ́ta', mg: 'Tenyimiafina', wo: 'Baatu Jàll', ak: 'Ahintasɛm', ti: 'መሕለፊ ቃል',
    },
    'Full Name': {
      fr: 'Nom complet', ar: 'الاسم الكامل', pt: 'Nome completo', es: 'Nombre completo', sw: 'Jina kamili',
      am: 'ሙሉ ስም', ha: 'Cikakken Suna', yo: 'Orúkọ Kíkún', ig: 'Aha Zuru Ezu', sn: 'Zita Rizere', ny: 'Dzina Lonse',
      rw: 'Amazina yose', so: 'Magaca buuxa', om: 'Maqaa Guutuu', ln: 'Nkombo mobimba', mg: 'Anarana feno', wo: 'Tur wi', ak: 'Din Mũ', ti: 'ምሉእ ስም',
    },
    'Phone / Contact Number': {
      fr: 'Téléphone / Contact', ar: 'رقم الهاتف / التواصل', pt: 'Telefone / Contacto', es: 'Teléfono / Contacto', sw: 'Namba ya Simu',
      am: 'ስልክ ቁጥር', ha: 'Lambar Waya', yo: 'Nọ́mbà Fóònù', ig: 'Nọmba Ekwentị', sn: 'Nhamba yeFoni', ny: 'Nambala ya Foni',
      rw: 'Numero ya Telefone', so: 'Lambarka Telefoonka', om: 'Lakkoofsa Bilbilaa', ln: 'Nimero ya Telefɔni', mg: 'Laharan-telefaonina', wo: 'Nimero Telefon', ak: 'Tɛlɛfon Nɔma', ti: 'ቁጽሪ ስልኪ',
    },
    'Country (54 African Nations)': {
      fr: 'Pays (54 nations africaines)', ar: 'الدولة (54 دولة أفريقية)', pt: 'País (54 nações africanas)', es: 'País (54 naciones africanas)', sw: 'Nchi (Mataifa 54 ya Afrika)',
      am: 'ሀገር (54 የአፍሪካ ሀገራት)', ha: 'Ƙasa (Ƙasashen Afirka 54)', yo: 'Orílẹ̀-èdè (Orílẹ̀-èdè Áfíríkà 54)', ig: 'Mba (Mba 54 nke Africa)', sn: 'Nyika (Nyika 54 dzeAfrica)', ny: 'Dziko (Mayiko 54 a ku Africa)',
      rw: 'Igihugu (Ibihugu 54 bya Afurika)', so: 'Dal (54 Waddan oo Afrika ah)', om: 'Biyya (Biyyoota Afrikaa 54)', ln: 'Ekólo (Bikólo 54 ya Afrika)', mg: 'Firenena (Firenena 54 aty Afrika)', wo: 'Réew (54 Réewi Afrig)', ak: 'Ɔman (Afrika Aman 54)', ti: 'ሃገር (54 ሃገራት ኣፍሪቃ)',
    },
    'Province / County / Region': {
      fr: 'Province / Comté / Région', ar: 'المحافظة / الإقليم / الولاية', pt: 'Província / Condado / Região', es: 'Provincia / Condado / Región', sw: 'Mkoa / Kaunti / Jimbo',
      am: 'ክልል / ግዛት / ዞን', ha: 'Jiha / Lardi / Yanki', yo: 'Ìpínlẹ̀ / Agbègbè', ig: 'Steeti / Mpaghara', sn: 'Dunhu / Ruwa', ny: 'Chigawo / Boma',
      rw: 'Intara / Akarere', so: 'Gobol / Degmo', om: 'Naannoo / Godina', ln: 'Etúká / Eteni', mg: 'Faritra / Faritany', wo: 'Diiwaan / Gox', ak: 'Mantam / Kurow', ti: 'ዞባ / ክልል',
    },
    'District / Municipality': {
      fr: 'District / Municipalité', ar: 'الحي / البلدية / المقاطعة', pt: 'Distrito / Município', es: 'Distrito / Municipio', sw: 'Wilaya / Manispaa',
      am: 'ወረዳ / ማዘጋጃ ቤት', ha: 'Ƙaramar Hukuma / Gunduma', yo: 'Agbègbè Ìjọba Ìbílẹ̀', ig: 'Okpuru Ọchịchị', sn: 'Mudunhu / Kanzuru', ny: 'Boma / Mzinda',
      rw: 'Akarere / Umurenge', so: 'Degmo / Maamul', om: 'Aanaa / Bulchiinsa Magaalaa', ln: 'Distrike / Komini', mg: 'Distrika / Kaominina', wo: 'Dëkk / Komin', ak: 'Mansin / Mansini', ti: 'ንኡስ ዞባ / ምምሕዳር',
    },
    'Village / Township / Ward Name': {
      fr: 'Nom du village / quartier / commune', ar: 'اسم القرية / الحي / البلدة', pt: 'Nome da aldeia / bairro / vila', es: 'Nombre del pueblo / barrio / distrito', sw: 'Jina la Kijiji / Mtaa / Kata',
      am: 'የመንደር / ቀበሌ / ሰፈር ስም', ha: 'Sunan Ƙauye / Unguwa / Mazaba', yo: 'Orúkọ Abúlé / Àdúgbò / Wọ́ọ̀dù', ig: 'Aha Obodo / Ogbe / Wọọdụ', sn: 'Zita reMusha / Wadhini', ny: 'Dzina la Mudzi / Dera',
      rw: 'Izina ry’Umudugudu / Akagari', so: 'Magaca Tuulada / Xaafadda / Degmada', om: 'Maqaa Ganda / Aanaa', ln: 'Nkombo ya Mboka / Kartye', mg: 'Anaran’ny Tanàna / Fokontany', wo: 'Turu Dëkk / Gox', ak: 'Akuraa / Kurow Din', ti: 'ስም ዓዲ / ከባቢ / ወረዳ',
    },
    'Preferred Language / Dialect': {
      fr: 'Langue / Dialecte préféré', ar: 'اللغة / اللهجة المفضلة', pt: 'Idioma / Dialeto preferido', es: 'Idioma / Dialecto preferido', sw: 'Lugha / Lahaja Unayopendelea',
      am: 'ተመራጭ ቋንቋ / ቀበሌኛ', ha: 'Harshen da Aka Fi So', yo: 'Èdè Tí O Fẹ́ràn', ig: 'Asụsụ A Họọrọ', sn: 'Mutauro Unodiwa', ny: 'Chilankhulo Chomwe Mumakonda',
      rw: 'Ururimi Wifuza', so: 'Luuqadda la doorbidayo', om: 'Afaan Filatame', ln: 'Lokótá Olingi', mg: 'Fiteny Tianao', wo: 'Làkk wi Nga Tànn', ak: 'Kasa a Wopɛ', ti: 'ዝምረጽ ቋንቋ',
    },
    'Browse All 54 Countries & Languages': {
      fr: 'Explorer les 54 pays & langues', ar: 'تصفح جميع الـ 54 دولة واللغات', pt: 'Explorar os 54 países e idiomas', es: 'Explorar los 54 países e idiomas', sw: 'Vinjari Nchi 54 & Lugha Zote',
      am: 'ሁሉንም 54 ሀገራት እና ቋንቋዎች ይመልከቱ', ha: 'Duba Dukkan Ƙasashe 54 da Harsuna', yo: 'Ṣàwárí Gbogbo Orílẹ̀-èdè 54 & Èdè', ig: 'Chọgharịa Mba 54 & Asụsụ Niile', sn: 'Ongorora Nyika 54 & Mitauro', ny: 'Onani Mayiko Onse 54 & Zilankhulo',
      rw: 'Reba Ibihugu 54 n’Indimi Zose', so: 'Eeg 54 Waddan & Luuqadaha', om: 'Biyyoota 54 & Afaanota Ilaali', ln: 'Talá Bikólo 54 & Nkótá Nyonso', mg: 'Hijery ny Firenena 54 & Fiteny', wo: 'Seet 54 Réew yi ak Làkk yi', ak: 'Hwɛ Aman 54 ne Kasa Nyinaa', ti: 'ኩለን 54 ሃገራትን ቋንቋታትን ርኣዩ',
    },
    'Your Village, Township, or Ward': {
      fr: 'Votre village, quartier ou district', ar: 'قريتك أو حيك أو منطقتك', pt: 'Sua aldeia, bairro ou distrito', es: 'Tu pueblo, barrio o distrito', sw: 'Kijiji, Mtaa, au Kata Yako',
      am: 'መንደርዎ፣ ቀበሌዎ ወይም ሰፈርዎ', ha: 'Ƙauyenku, Unguwanku, ko Mazabarku', yo: 'Abúlé Rẹ, Àdúgbò, tàbí Wọ́ọ̀dù', ig: 'Obodo Gị, Ogbe, ma ọ bụ Wọọdụ', sn: 'Musha Wenyu, Lokesheni kana Wadhini', ny: 'Mudzi Wanu, Dera kapena Wodi',
      rw: 'Umudugudu, Akagari cyangwa Umurenge Wawe', so: 'Tuuladaada, Xaafaddaada, ama Degmadaada', om: 'Ganda Keessan ykn Naannoo Keessan', ln: 'Mboka na Yo, Kartye to Komini', mg: 'Tanànanao, Fokontany na Faritra', wo: 'Sa Dëkk walla Sa Gox', ak: 'Wo Akuraa anaa Wo Mpɔtam', ti: 'ዓድኹም፣ ከባቢኹም ወይ ወረዳኹም',
    },
    'Village': {
      fr: 'Village', ar: 'قرية', pt: 'Aldeia', es: 'Pueblo', sw: 'Kijiji', am: 'መንደር', ha: 'Ƙauye', yo: 'Abúlé', ig: 'Obodo nta',
      sn: 'Musha', ny: 'Mudzi', rw: 'Umudugudu', so: 'Tuulo', om: 'Ganda', ln: 'Mboka', mg: 'Tanàna', wo: 'Dëkk', ak: 'Akuraa', ti: 'ዓዲ',
    },
    'Township': {
      fr: 'Quartier', ar: 'حي شعبي', pt: 'Bairro', es: 'Barrio', sw: 'Mtaa', am: 'ሰፈር', ha: 'Unguwa', yo: 'Àdúgbò', ig: 'Ogbe',
      sn: 'Lokesheni', ny: 'Lokeshoni', rw: 'Umujyi muto', so: 'Xaafad', om: 'Magaalaa xiqqoo', ln: 'Kartye', mg: 'Tanàna an-drenivohitra', wo: 'Gox', ak: 'Kurowtia', ti: 'ከባቢ ከተማ',
    },
    'Ward': {
      fr: 'Circonscription / Ward', ar: 'دائرة / حي', pt: 'Distrito', es: 'Distrito', sw: 'Kata', am: 'ቀበሌ', ha: 'Mazaba', yo: 'Wọ́ọ̀dù', ig: 'Wọọdụ',
      sn: 'Wadhini', ny: 'Wodi', rw: 'Akagari', so: 'Waax / Degmo', om: 'Ganda bulchiinsaa', ln: 'Komini', mg: 'Fokontany', wo: 'Komin', ak: 'Mpɔtam', ti: 'ወረዳ',
    },
    'Suburb': {
      fr: 'Banlieue', ar: 'ضاحية', pt: 'Subúrbio', es: 'Suburbio', sw: 'Kitongoji', am: 'ዳርቻ', ha: 'Sabon Gari', yo: 'Ìlú Àárín', ig: 'Nso obodo',
      sn: 'Sabhabhu', ny: 'Dera', rw: 'Umuturirwa', so: 'Duleedka', om: 'Naannoo magaalaa', ln: 'Libándá ya mboka', mg: 'Ambanivohitra', wo: 'Bannliyyë', ak: 'Kurotia', ti: 'ወሰን ከተማ',
    },
    'Settlement': {
      fr: 'Localité', ar: 'تجمع سكني', pt: 'Assentamento', es: 'Asentamiento', sw: 'Makazi', am: 'ሰፈራ', ha: 'Matsuguni', yo: 'Ìbùgbé', ig: 'Ebe obibi',
      sn: 'Nzvimbo yekugara', ny: 'Malo okhala', rw: 'Umudugudu mushya', so: 'Degsiimo', om: 'Qubannaa', ln: 'Esika ya kofanda', mg: 'Toeram-ponenana', wo: 'Dëkkuwaay', ak: 'Atenae', ti: 'ሰፈራ',
    },
    'Pin GPS (Optional)': {
      fr: 'Épingler GPS (Optionnel)', ar: 'تحديد GPS (اختياري)', pt: 'Marcar GPS (Opcional)', es: 'Fijar GPS (Opcional)', sw: 'Weka GPS (Hiari)',
      am: 'GPS ምልክት ያድርጉ (አማራጭ)', ha: 'Sanya GPS (Na zaɓi)', yo: 'Fi GPS sí i (Àṣàyàn)', ig: 'Tinye GPS (Nhọrọ)', sn: 'Isa GPS (Sarudzo)', ny: 'Ikani GPS (Ngati mukufuna)',
      rw: 'Shyiraho GPS (Si itegeko)', so: 'Xidhi GPS (Ikhtiyaari)', om: 'GPS Mallatteessi (Filannoo)', ln: 'Tia GPS (Soki olingi)', mg: 'Mariho GPS (Safidy)', wo: 'Tàggal GPS (Bu la neexee)', ak: 'Hyɛ GPS (Sɛ wopɛ)', ti: 'GPS ኣመልክት (ኣማራጺ)',
    },
    'Account Role (Select an Option)': {
      fr: 'Rôle du compte (Sélectionner)', ar: 'دور الحساب (اختر خياراً)', pt: 'Função da conta (Selecionar)', es: 'Rol de la cuenta (Seleccionar)', sw: 'Wajibu wa Akaunti (Chagua)',
      am: 'የመለያ ሚና (ይምረጡ)', ha: 'Matsayin Asusu (Zaɓi)', yo: 'Ipa Àkọọ́lẹ̀ (Yan Ọ̀kan)', ig: 'Ọrụ Akaụntụ (Họrọ)', sn: 'Chinzvimbo cheAkaundi', ny: 'Udindo wa Akaunti',
      rw: 'Uruhare rwa Konti', so: 'Doorka Akoonka (Dooro)', om: 'Gahee Herregaa (Filadhu)', ln: 'Mosala ya Konte', mg: 'Andraikitry ny Kaonty', wo: 'Njëriñu Kont bi', ak: 'Akawntu Dwumadi', ti: 'ተራ ሕሳብ (ምረጹ)',
    },
    'Community Member': {
      fr: 'Membre de la communauté', ar: 'عضو مجتمع', pt: 'Membro da comunidade', es: 'Miembro de la comunidad', sw: 'Mwanajamii',
      am: 'የማህበረሰብ አባል', ha: 'Mamba na Al’umma', yo: 'Ọmọ Ẹgbẹ́ Àwùjọ', ig: 'Onye Otu Obodo', sn: 'Nhengo yeNharaunda', ny: 'Membala wa Mudzi',
      rw: 'Umuturage', so: 'Xubin Bulsho', om: 'Miseensa Hawaasaa', ln: 'Mwana ya Mboka', mg: 'Mpikambana', wo: 'Mbooloo mi', ak: 'Mpɔtam Nipa', ti: 'ኣባል ማሕበረሰብ',
    },
    'Donor': {
      fr: 'Donateur', ar: 'متبرع', pt: 'Doador', es: 'Donante', sw: 'Mfadhili',
      am: 'ለጋሽ', ha: 'Mai Ba da Tallafi', yo: 'Olùfúnni', ig: 'Onye Nnyemaka', sn: 'Mupi', ny: 'Wopereka',
      rw: 'Umuterankunga', so: 'Deeq-bixiye', om: 'Arjoomaa', ln: 'Mopesi ya Lisalisi', mg: 'Mpanome', wo: 'Joxekat', ak: 'Adɔeɛni', ti: 'ለጋሲ',
    },
    'Volunteer': {
      fr: 'Bénévole', ar: 'متطوع', pt: 'Voluntário', es: 'Voluntario', sw: 'Mtu wa Kujitolea',
      am: 'በጎ ፈቃደኛ', ha: 'Mai Aikin Sa Kai', yo: 'Olùyọ̀ǹda Ara Ẹni', ig: 'Onye Ọrụ Afọ Ofufo', sn: 'Muzvipiri', ny: 'Wodzipereka',
      rw: 'Umukorerabushake', so: 'Mutadawac', om: 'Tola Ooltota', ln: 'Mosali ya Bolingo Malamu', mg: 'Mpilatsaka an-tsitrapo', wo: 'Jaaykat bu Bëgg Liggéey', ak: 'Atuhoamani', ti: 'ወለንተኛ',
    },
    'Platform Admin': {
      fr: 'Administrateur', ar: 'مدير المنصة', pt: 'Administrador', es: 'Administrador', sw: 'Msimamizi',
      am: 'አስተዳዳሪ', ha: 'Shugaban Dandali', yo: 'Olùdarí', ig: 'Onye Nchịkwa', sn: 'Mutariri', ny: 'Woyang’anira',
      rw: 'Umuyobozi', so: 'Maamule', om: 'Bulchaa', ln: 'Mokambi', mg: 'Mpitantana', wo: 'Saytukat', ak: 'Ɔhwɛfo', ti: 'ኣመሓዳሪ',
    },
    'Quick Start — What brings you here?': {
      fr: 'Démarrage rapide — Quel est votre besoin ?', ar: 'بداية سريعة — كيف تود المشاركة؟', pt: 'Início rápido — O que procura?', es: 'Inicio rápido — ¿Qué te trae aquí?', sw: 'Mwanzo wa Haraka — Unahitaji nini?',
      am: 'ፈጣን ጅምር — ዛሬ ምን ይፈልጋሉ?', ha: 'Farko Mai Sauri — Me ke tafe da ku?', yo: 'Ìbẹ̀rẹ̀ Kíákíá — Kí ni o fẹ́ ṣe?', ig: 'Mmalite Ngwa Ngwa — Gịnị kpọtara gị?', sn: 'Kutanga Nekukurumidza — Munodei?', ny: 'Kuyamba Mwachangu — Mukufuna chiyani?',
      rw: 'Tangira Vuba — Uje gukora iki?', so: 'Bilow Degdeg ah — Maxaad u baahan tahay?', om: 'Jalqaba Ariifataa — Maal barbaaddu?', ln: 'Ebandeli ya Mbangu — Olingi nini?', mg: 'Fanombohana Haingana — Inona no ilainao?', wo: 'Tambali gu Gaaw — Lan la?', ak: 'Mfiase Ntɛm — Dɛn na wohia?', ti: 'ቅልጡፍ ጅማሮ — እንታይ ትደልዩ?',
    },
    'I need help': {
      fr: 'J’ai besoin d’aide', ar: 'أحتاج مساعدة', pt: 'Preciso de ajuda', es: 'Necesito ayuda', sw: 'Nahitaji msaada',
      am: 'እርዳታ እፈልጋለሁ', ha: 'Ina buƙatar taimako', yo: 'Mo nílò ìrànlọ́wọ́', ig: 'Achọrọ m enyemaka', sn: 'Ndinoda rubatsiro', ny: 'Ndikufuna thandizo',
      rw: 'Nkeneye ubufasha', so: 'Waxaan u baahanahay caawimo', om: 'Gargaarsa nan barbaada', ln: 'Nazali na mposa ya lisalisi', mg: 'Mila fanampiana aho', wo: 'Soxla naa ndimbal', ak: 'Mehia mmoa', ti: 'ሓገዝ የድልየኒ',
    },
    'I want to give': {
      fr: 'Je veux donner', ar: 'أريد التبرع', pt: 'Quero doar', es: 'Quiero donar', sw: 'Nataka kutoa msaada',
      am: 'መለገስ እፈልጋለሁ', ha: 'Ina son bayarwa', yo: 'Mo fẹ́ fúnni', ig: 'Achọrọ m inye onyinye', sn: 'Ndinoda kupa', ny: 'Ndikufuna kupereka',
      rw: 'Ndashaka gutanga', so: 'Waxaan rabaa inaan bixiyo', om: 'Kennuu nan barbaada', ln: 'Nalingi kopesa', mg: 'Te hanome aho', wo: 'Bëgg naa joxe', ak: 'Mepɛ sɛ mema', ti: 'ክልግስ እደሊ',
    },
    'Community Overview': {
      fr: 'Vue d’ensemble', ar: 'نظرة عامة على المجتمع', pt: 'Visão Geral', es: 'Resumen Comunitario', sw: 'Muhtasari wa Jamii',
      am: 'የማህበረሰብ አጠቃላይ እይታ', ha: 'Taƙaitaccen Bayanin Al’umma', yo: 'Àkópọ̀ Àwùjọ', ig: 'Nchịkọta Obodo', sn: 'Ongororo yeNharaunda', ny: 'Chidule cha Mudzi',
      rw: 'Incamake y’Umuryango', so: 'Guudmar Bulshada', om: 'Ilaalcha Waliigalaa', ln: 'Botali ya Mboka', mg: 'Topi-maso Fiarahamonina', wo: 'Xoolal Gox bi', ak: 'Mpɔtam Nsɛm', ti: 'ሓፈሻዊ ትዕዝብቲ',
    },
    'My Profile & Activity': {
      fr: 'Mon profil & activité', ar: 'ملفي الشخصي ونشاطي', pt: 'Meu Perfil e Atividade', es: 'Mi Perfil y Actividad', sw: 'Wasifu Wangu',
      am: 'የእኔ መገለጫ', ha: 'Bayanan Kaina', yo: 'Ìwé Àpèjúwe Mi', ig: 'Profaịlụ M', sn: 'Zviziviso Zvangu', ny: 'Mbiri Yanga',
      rw: 'Umwirondoro Wanjye', so: 'Xogtayda', om: 'Profaayila Koo', ln: 'Profil na Ngai', mg: 'Mombamomba Ahy', wo: 'Sama Profil', ak: 'Me Ho Nsɛm', ti: 'መግለጺየይን ንጥፈታተይን',
    },
    'Assistance Requests': {
      fr: 'Demandes d’aide', ar: 'طلبات المساعدة', pt: 'Pedidos de Ajuda', es: 'Solicitudes de Ayuda', sw: 'Maombi ya Msaada',
      am: 'የእርዳታ ጥያቄዎች', ha: 'Buƙatun Taimako', yo: 'Àwọn Ìbéèrè Ìrànlọ́wọ́', ig: 'Arịrịọ Enyemaka', sn: 'Zvikumbiro zveRubatsiro', ny: 'Mapempho a Thandizo',
      rw: 'Ubusabe bw’Ubufasha', so: 'Codsiyada Caawimada', om: 'Gaaffilee Gargaarsaa', ln: 'Bosɛngi ya Lisalisi', mg: 'Fangatahana Fanampiana', wo: 'Ñaani Ndimbal', ak: 'Mmoa Abisade', ti: 'ሕቶታት ሓገዝ',
    },
    'Donations & Tracking': {
      fr: 'Dons & suivi', ar: 'التبرعات والتتبع', pt: 'Doações e Rastreamento', es: 'Donaciones y Seguimiento', sw: 'Michango & Ufuatiliaji',
      am: 'ልገሳዎች እና ክትትል', ha: 'Gudummawa da Bin Diddigi', yo: 'Ìtọrẹ & Ìtọ́pinpin', ig: 'Onyinye & Nsoro', sn: 'Zvipo & Kutevera', ny: 'Zopereka & Kutsata',
      rw: 'Inkunga n’Ikurikirana', so: 'Deeqaha & Dabagalka', om: 'Arjooma & Hordoffii', ln: 'Mabonza & Bolandi', mg: 'Fanomezana & Fanaraha-maso', wo: 'Ndimbal & Topp', ak: 'Nkyɛ & Akyidi', ti: 'ወፈያታትን ክትትልን',
    },
    'Official:': {
      fr: 'Officiel :', ar: 'الرسمية:', pt: 'Oficial:', es: 'Oficial:', sw: 'Rasmi:', am: 'ይፋዊ:', ha: 'Na hukuma:',
      yo: 'Àjọ:', ig: 'Gọọmentị:', sn: 'Mutauro wehurumende:', ny: 'Zovomerezeka:', rw: 'Byemewe:', so: 'Rasmi:',
      om: 'Idilee:', ln: 'Ya Leta:', mg: 'Ofisialy:', wo: 'Làkku Liggéey:', ak: 'Aban deɛ:', ti: 'ወግዓዊ:',
    },
    'Widely spoken:': {
      fr: 'Couramment parlé :', ar: 'المتداولة:', pt: 'Muito falado:', es: 'Muy hablado:', sw: 'Inayozungumzwa sana:',
      am: 'በሰፊው የሚነገር:', ha: 'Ana yawan magana:', yo: 'Èdè tó gbajúmọ̀:', ig: 'A na-asụkarị:', sn: 'Inotaurwa zvikuru:',
      ny: 'Zolankhulidwa kwambiri:', rw: 'Ikoreshwa cyane:', so: 'Si ballaaran looga hadlo:', om: 'Bal’inaan kan dubbatamu:',
      ln: 'Elobamaka mingi:', mg: 'Fiteny be mpampiasa:', wo: 'Yi ñuy wax:', ak: 'Deɛ wɔka pa ara:', ti: 'ብሰፊሑ ዝዝረብ:',
    },
    'Pan-African Community Intelligence': {
      fr: 'Intelligence communautaire panafricaine', ar: 'الذكاء المجتمعي لعموم أفريقيا', pt: 'Inteligência Comunitária Pan-Africana', es: 'Inteligencia Comunitaria Panafricana', sw: 'Taarifa za Jamii Barani Afrika',
      am: 'ፓን-አፍሪካዊ የማህበረሰብ መረጃ', ha: 'Hanyar Al’ummar Afirka', yo: 'Ìmọ̀ Àwùjọ Áfíríkà', ig: 'Ọgụgụ Isi Obodo Africa', sn: 'Ruzivo rweNharaunda dzeAfrica', ny: 'Nzeru za Mudzi ku Africa',
      rw: 'Amakuru y’Abaturage muri Afurika', so: 'Xogta Bulshada Afrika', om: 'Odeeffannoo Hawaasa Afrikaa', ln: 'Mayele ya Mboka ya Afrika', mg: 'Fahaizana Iraisana aty Afrika', wo: 'Xam-xamu Afrig', ak: 'Afrika Mpɔtam Nyansa', ti: 'ፓን-ኣፍሪቃዊ ሓበሬታ ማሕበረሰብ',
    },
    'Together we build stronger, transparent, connected communities.': {
      fr: 'Ensemble, nous bâtissons des communautés plus fortes, transparentes et connectées.',
      ar: 'معاً نبني مجتمعات أقوى وأكثر شفافية وترابطاً.',
      pt: 'Juntos construímos comunidades mais fortes, transparentes e ligadas.',
      es: 'Juntos construimos comunidades más fuertes, transparentes y conectadas.',
      sw: 'Pamoja tunajenga jamii imara, zenye uwazi na zilizounganishwa.',
      am: 'በጋራ ጠንካራ፣ ግልጽ እና የተሳሰሩ ማህበረሰቦችን እንገነባለን።',
      ha: 'Tare muna gina al’ummomi masu ƙarfi, gaskiya da haɗin kai.',
      yo: 'Àpapọ̀ ni a fi ń kọ́ àwùjọ tó lágbára, tó ṣe kedere, tí ó sì ní ìsopọ̀.',
      ig: 'Ọnụ ka anyị na-ewu obodo siri ike, doro anya ma jikọta ọnụ.',
      sn: 'Pamwe chete tinovaka nharaunda dzakasimba, dzakajeka uye dzakabatana.',
      ny: 'Pamodzi timamanga midzi yolimba, yowonekera komanso yogwirizana.',
      rw: 'Hamwe twubaka imiryango ikomeye, ikorera mu mucyo kandi yishyize hamwe.',
      so: 'Wadajir waxaan u dhisnaa bulshooyin xooggan, daah-furan, oo isku xiran.',
      om: 'Waliin hawaasa cimaa, ifa ta’ee fi walitti hidhame ijaarra.',
      ln: 'Elongo tozali kotonga mboka ya makasi, ya polele mpe esangani.',
      mg: 'Miaraka isika manangana fiarahamonina matanjaka, mangarahara ary mifandray.',
      wo: 'Ndaje lañuy tabaxee gox yu dëgër, leer te lëkkalookoo.',
      ak: 'Yɛbom sisi mpɔtam a ɛyɛ den, ɛda adi na ɛka bom.',
      ti: 'ብሓባር ዝተራኸቡ፣ ግሉጻትን ሓያላትን ማሕበረሰባት ንሃንጽ።',
    },
    'Save My Profile': {
      fr: 'Enregistrer mon profil', ar: 'حفظ ملفي الشخصي', pt: 'Guardar meu perfil', es: 'Guardar mi perfil', sw: 'Hifadhi Wasifu Wangu',
      am: 'መገለጫዬን አስቀምጥ', ha: 'Ajiye Bayanaina', yo: 'Fipamọ́ Ìwé Àpèjúwe Mi', ig: 'Chekwaa Profaịlụ M', sn: 'Chengetedza Zviziviso', ny: 'Sungani Mbiri Yanga',
      rw: 'Bika Umwirondoro', so: 'Kaydi Xogtayda', om: 'Profaayila Koo Olkaa’i', ln: 'Bomba Profil na Ngai', mg: 'Tehirizo ny Mombamomba', wo: 'Denc Sama Profil', ak: 'Kora Me Ho Nsɛm', ti: 'መግለጺየይ ዓቅብ',
    },
    'Communities Directory': {
      fr: 'Répertoire des communautés', ar: 'دليل المجتمعات والقرى', pt: 'Diretório de Comunidades', es: 'Directorio de Comunidades', sw: 'Orodha ya Jamii',
      am: 'የማህበረሰቦች ማውጫ', ha: 'Jerin Al’ummomi', yo: 'Àtòjọ Àwọn Àwùjọ', ig: 'Ndekọ Obodo', sn: 'Zvinyorwa zveNharaunda', ny: 'Mndandanda wa Midzi',
      rw: 'Urutonde rw’Imiryango', so: 'Buugga Bulshooyinka', om: 'Galmee Hawaasaa', ln: 'Liste ya Bamboka', mg: 'Lisitry ny Fiarahamonina', wo: 'Limub Dëkk yi', ak: 'Mpɔtam Nwoma', ti: 'መዝገብ ማሕበረሰባት',
    },
  };

  // Build per-language lookup maps
  const DICT = {};
  for (let i = 1; i < ALL_LANG_CODES.length; i++) {
    DICT[ALL_LANG_CODES[i]] = {};
  }
  for (const [enText, arr] of Object.entries(ROWS)) {
    for (let i = 1; i < SA_LANG_CODES.length; i++) {
      const val = arr[i - 1];
      if (val) DICT[SA_LANG_CODES[i]][enText] = val;
    }
  }
  for (const [enText, langMap] of Object.entries(PAN_AFRICAN_ROWS)) {
    for (const [code, val] of Object.entries(langMap)) {
      if (DICT[code] && val) DICT[code][enText] = val;
    }
  }

  function getLang() {
    const saved = localStorage.getItem('sisonke_lang') || 'en';
    return saved === 'en' || DICT[saved] ? saved : 'en';
  }

  function translateString(raw, lang) {
    if (!raw || lang === 'en' || !DICT[lang]) return raw;
    const leadMatch = raw.match(/^\s*/);
    const trailMatch = raw.match(/\s*$/);
    const lead = leadMatch ? leadMatch[0] : '';
    const trail = trailMatch ? trailMatch[0] : '';
    const core = raw.replace(/\s+/g, ' ').trim();
    if (!core) return raw;

    const table = DICT[lang];
    if (table[core]) return `${lead}${table[core]}${trail}`;

    // Dynamic "Within X km" option labels
    const kmMatch = core.match(/^Within\s+(\d+)\s+km$/i);
    if (kmMatch) {
      const kmTpl = {
        zu: `Phakathi kwe-${kmMatch[1]} km`,
        xh: `Ngaphakathi kwe-${kmMatch[1]} km`,
        af: `Binne ${kmMatch[1]} km`,
        nso: `Ka gare ga ${kmMatch[1]} km`,
        tn: `Mo teng ga ${kmMatch[1]} km`,
        st: `Ka hare ho ${kmMatch[1]} km`,
        ts: `Endzeni ka ${kmMatch[1]} km`,
        ss: `Ngekhatsi kwe-${kmMatch[1]} km`,
        ve: `Nga ngomu ha ${kmMatch[1]} km`,
        nr: `Ngaphakathi kwe-${kmMatch[1]} km`,
        fr: `Dans un rayon de ${kmMatch[1]} km`,
        ar: `ضمن نطاق ${kmMatch[1]} كم`,
        pt: `Num raio de ${kmMatch[1]} km`,
        es: `Dentro de ${kmMatch[1]} km`,
        sw: `Ndani ya kilomita ${kmMatch[1]}`,
        am: `በ${kmMatch[1]} ኪ.ሜ ውስጥ`,
        ha: `Cikin kilomita ${kmMatch[1]}`,
        yo: `Nínú kìlómítà ${kmMatch[1]}`,
        ig: `N’ime kilomita ${kmMatch[1]}`,
        sn: `Mukati me-${kmMatch[1]} km`,
        ny: `Mkati mwa ${kmMatch[1]} km`,
        rw: `Mu birometero ${kmMatch[1]}`,
        so: `Gudaha ${kmMatch[1]} km`,
        om: `Kiiloo meetira ${kmMatch[1]} keessatti`,
        ln: `Na kati ya kilomɛtɛlɛ ${kmMatch[1]}`,
        mg: `Anatin’ny ${kmMatch[1]} km`,
        wo: `Ci biir ${kmMatch[1]} km`,
        ak: `Wɔ kilomita ${kmMatch[1]} mu`,
        ti: `ኣብ ውሽጢ ${kmMatch[1]} ኪ.ሜ`,
      };
      if (kmTpl[lang]) return `${lead}${kmTpl[lang]}${trail}`;
    }

    // Dynamic "X communities" sidebar counter
    const commCountMatch = core.match(/^(\d+)\s+communities$/i);
    if (commCountMatch) {
      const commWord = {
        zu: 'imiphakathi', xh: 'uluntu', af: 'gemeenskappe', nso: 'ditšhaba',
        tn: 'ditshaba', st: 'ditjhaba', ts: 'miganga', ss: 'imiphakatsi',
        ve: 'zwitshavha', nr: 'imiphakathi',
        fr: 'communautés', ar: 'مجتمعات', pt: 'comunidades', es: 'comunidades',
        sw: 'jamii', am: 'ማህበረሰቦች', ha: 'al’ummomi', yo: 'àwùjọ', ig: 'obodo',
        sn: 'nharaunda', ny: 'midzi', rw: 'imiryango', so: 'bulshooyin',
        om: 'hawaasa', ln: 'bamboka', mg: 'fiarahamonina', wo: 'gox', ak: 'mpɔtam', ti: 'ማሕበረሰባት',
      };
      if (commWord[lang]) return `${lead}${commCountMatch[1]} ${commWord[lang]}${trail}`;
    }

    // Dynamic count headings e.g. "Communities Requiring Visibility (4)"
    const parenMatch = core.match(/^(.+?)\s*\((\d+)\)$/);
    if (parenMatch) {
      const prefixTranslations = {
        'Communities Requiring Visibility': {
          zu: 'Imiphakathi Edinga Ukubonakala',
          xh: 'Uluntu Olufuna Ukubonakala',
          af: 'Gemeenskappe wat Sigbaarheid Benodig',
          nso: 'Ditšhaba tše di Nyakago Ponalo',
          tn: 'Ditshaba tse di Tlhokang go Bonwa',
          st: 'Ditjhaba tse Hlokang ho Bonwa',
          ts: 'Miganga Leyi Lavaka Ku Voniwa',
          ss: 'Imiphakatsi Ledzinga Kubonakala',
          ve: 'Zwitshavha Zwi Ṱoḓaho U Vhonwa',
          nr: 'Imiphakathi Etlhoga Ukubonakala',
        },
        'My Assistance Requests': {
          zu: 'Izicelo Zami Zosizo',
          xh: 'Izicelo Zam Zoncedo',
          af: 'My Hulpversoeke',
          nso: 'Dikgopelo tša Ka tša Thušo',
          tn: 'Dikopo tsa Me tsa Thuso',
          st: 'Dikopo tsa Ka tsa Thuso',
          ts: 'Swikombelo Swa Mina Swa Mpfuno',
          ss: 'Ticelo Tami Telusito',
          ve: 'Khumbelo Dzanga dza Thuso',
          nr: 'Iimbawo Zami Zesizo',
        },
        'My Opportunity Applications': {
          zu: 'Izicelo Zami Zamathuba',
          xh: 'Izicelo Zam Zamathuba',
          af: 'My Geleentheidsaansoeke',
          nso: 'Dikgopelo tša Ka tša Menyetla',
          tn: 'Dikopo tsa Me tsa Ditshono',
          st: 'Dikopo tsa Ka tsa Menyetla',
          ts: 'Swikombelo Swa Mina Swa Mintirho',
          ss: 'Ticelo Tami Tematfuba',
          ve: 'Khumbelo Dzanga dza Zwikhala',
          nr: 'Iimbawo Zami Zamathuba',
        },
      };
      const base = parenMatch[1].trim();
      if (prefixTranslations[base]?.[lang]) {
        return `${lead}${prefixTranslations[base][lang]} (${parenMatch[2]})${trail}`;
      }
      if (table[base]) {
        return `${lead}${table[base]} (${parenMatch[2]})${trail}`;
      }
    }

    // Dynamic hero counter "01 / 12 · Pan-African Community Intelligence"
    const heroCounter = core.match(/^(\d+\s*\/\s*\d+\s*·\s*)(.+)$/);
    if (heroCounter && table[heroCounter[2].trim()]) {
      return `${lead}${heroCounter[1]}${table[heroCounter[2].trim()]}${trail}`;
    }

    return raw;
  }

  function translateNodeTree(root, lang) {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    const textNodes = [];
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent) continue;
      if (parent.closest('script, style, code, [data-lang-picker], [data-no-i18n], .tabular')) continue;
      textNodes.push(node);
    }

    for (const tn of textNodes) {
      if (!origTextMap.has(tn)) {
        origTextMap.set(tn, tn.nodeValue);
      } else {
        const prevLang = tn.__sisonkeLang || 'en';
        const prevTranslated = translateString(origTextMap.get(tn), prevLang);
        if (tn.nodeValue !== prevTranslated && tn.nodeValue !== origTextMap.get(tn)) {
          origTextMap.set(tn, tn.nodeValue);
        }
      }
      const source = origTextMap.get(tn);
      const nextVal = lang === 'en' ? source : translateString(source, lang);
      if (tn.nodeValue !== nextVal) {
        tn.nodeValue = nextVal;
      }
      tn.__sisonkeLang = lang;
    }

    if (root.querySelectorAll) {
      const attrs = ['placeholder', 'title'];
      root.querySelectorAll('[placeholder], [title]').forEach((el) => {
        if (el.closest('[data-lang-picker], [data-no-i18n]')) return;
        let stored = origAttrMap.get(el);
        if (!stored) {
          stored = {};
          origAttrMap.set(el, stored);
        }
        for (const attr of attrs) {
          const cur = el.getAttribute(attr);
          if (cur == null) continue;
          if (!(attr in stored)) {
            stored[attr] = cur;
          } else {
            const prevTranslated = translateString(stored[attr], el.__sisonkeLang || 'en');
            if (cur !== prevTranslated && cur !== stored[attr]) {
              stored[attr] = cur;
            }
          }
          const next = lang === 'en' ? stored[attr] : translateString(stored[attr], lang);
          if (cur !== next) el.setAttribute(attr, next);
        }
        el.__sisonkeLang = lang;
      });
    }
  }

  function applyAll() {
    if (isApplying) return;
    isApplying = true;
    try {
      const lang = getLang();
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
      translateNodeTree(document.getElementById('auth-gate'), lang);
      translateNodeTree(document.getElementById('workspace'), lang);
      translateNodeTree(document.getElementById('action-modal'), lang);
    } finally {
      isApplying = false;
    }
  }

  function scheduleTranslate() {
    if (rafPending || isApplying) return;
    rafPending = true;
    window.requestAnimationFrame(() => {
      rafPending = false;
      applyAll();
    });
  }

  function bootObservers() {
    if (typeof window.MutationObserver === 'undefined') return;
    const targets = ['auth-gate', 'workspace', 'action-modal'];
    const observer = new window.MutationObserver(() => {
      // English is the source language: nothing to retranslate, so skip the full-tree walk.
      if (!isApplying && getLang() !== 'en') scheduleTranslate();
    });
    for (const id of targets) {
      const el = document.getElementById(id);
      if (el) {
        observer.observe(el, {
          childList: true,
          subtree: true,
          characterData: true,
          attributes: true,
          attributeFilter: ['hidden'],
        });
      }
    }
  }

  window.SisonkeI18n = {
    applyAll,
    scheduleTranslate,
    getLang,
    supportedLanguages: ALL_LANG_CODES,
  };

  document.addEventListener('DOMContentLoaded', () => {
    bootObservers();
    setTimeout(applyAll, 60);
  });
})();
