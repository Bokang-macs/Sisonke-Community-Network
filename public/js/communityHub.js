/* ============================================================================
   Sisonke Community Network — Modular Community Hub
   - Installable PWA + In-App Install Prompt + iOS Safari Guide + Offline Banner
   - 6-Language Switcher (EN, isiZulu, Siswati, Xitsonga, Sepedi, Afrikaans)
   - Data-Saver Mode & Accessibility (Large Text, High Contrast)
   - Task-First Quick Actions & Simple 3-Way Sign-Up Intent ("Need Help / Give / Volunteer")
   - Verified Schemes & Opportunities Directory (SASSA, NSFAS, YES, SETA, NYDA, SEDA, Indigent)
   - "Am I Eligible?" Checker + Documents Checklist + Nearest Office Directions
   - Zero-PII Donor Impact ("Where Your Help Went") + Appeals & Priority Formula
   ============================================================================ */
(function () {
  'use strict';

  const core = () => window.SisonkeCore;
  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const OFFLINE_SCHEMES_KEY = 'sisonke_saved_schemes_offline_v1';

  // ---------------------------------------------------------------------------
  // 1. ALL 11 SOUTH AFRICAN LANGUAGES (EN, ZU, XH, AF, NSO, TN, ST, TS, SS, VE, NR)
  // ---------------------------------------------------------------------------
  const LANGS = {
    en: {
      label: 'English',
      quickTitle: 'What do you need today?',
      quickSub: 'Choose a task below in plain, simple steps.',
      findFood: 'Find food help',
      findFoodSub: 'Food parcels, kitchens & grants',
      findClothes: 'Find clothes',
      findClothesSub: 'Uniforms & winter warmth',
      findScheme: 'Find a scheme',
      findSchemeSub: 'SASSA, NSFAS, YES, NYDA',
      amIEligible: 'Am I eligible?',
      amIEligibleSub: 'Quick 1-minute checker',
      requestHelp: 'Request help',
      requestHelpSub: 'Submit a ward request',
      nearbyHelp: 'Nearby help',
      nearbyHelpSub: 'Hubs, hours & directions',
      antiScam: 'Free always: No legitimate government grant, bursary, learnership, or community scheme charges an application fee.',
      installApp: 'Install App',
      largeText: 'Large Text',
      offlineMsg: 'Offline Mode — Showing cached & saved schemes.',
    },
    zu: {
      label: 'isiZulu',
      quickTitle: 'Udinga usizo luni namuhla?',
      quickSub: 'Khetha isinyathelo esilula ngezansi.',
      findFood: 'Thola ukudla',
      findFoodSub: 'Amaphasela okudla no-SASSA',
      findClothes: 'Thola izingubo',
      findClothesSub: 'Imifaniswano nezingubo zasebusika',
      findScheme: 'Thola uhlelo',
      findSchemeSub: 'SASSA, NSFAS, YES, NYDA',
      amIEligible: 'Ngiyafaneleka?',
      amIEligibleSub: 'Hlola ngomzuzu owodwa',
      requestHelp: 'Cela usizo',
      requestHelpSub: 'Thumela isicelo sewadi',
      nearbyHelp: 'Usizo oluseduze',
      nearbyHelpSub: 'Izikhungo nezikhombisi-ndlela',
      antiScam: 'Kumahhala njalo: Alukho uhlelo lukahulumeni noma lomphakathi olukhokhisa imali yokufaka isicelo.',
      installApp: 'Faka Uhlelo',
      largeText: 'Amagama Amakhulu',
      offlineMsg: 'Awuxhunyiwe ku-inthanethi — Kuboniswa izinhlelo ezigciniwe.',
    },
    xh: {
      label: 'isiXhosa',
      quickTitle: 'Ufuna luphi uncedo namhlanje?',
      quickSub: 'Khetha umsebenzi olula apha ngezantsi.',
      findFood: 'Fumana ukutya',
      findFoodSub: 'Iipasile zokutya no-SASSA',
      findClothes: 'Fumana iimpahla',
      findClothesSub: 'Iimpahla zesikolo nezasebusika',
      findScheme: 'Fumana isikimu',
      findSchemeSub: 'SASSA, NSFAS, YES, NYDA',
      amIEligible: 'Ndifanelekile?',
      amIEligibleSub: 'Jonga ngomzuzu omnye',
      requestHelp: 'Cela uncedo',
      requestHelpSub: 'Thumela isicelo sewadi',
      nearbyHelp: 'Uncedo olukufuphi',
      nearbyHelpSub: 'Amaziko nezikhokelo',
      antiScam: 'Simahla rhoqo: Akukho sikimu sikarhulumente okanye somphakathi esibiza imali yesicelo.',
      installApp: 'Faka i-App',
      largeText: 'Amagama Amakhulu',
      offlineMsg: 'Awukho kwi-intanethi — Kuboniswa izikimu ezigciniweyo.',
    },
    af: {
      label: 'Afrikaans',
      quickTitle: 'Waarmee kan ons jou vandag help?',
      quickSub: 'Kies ’n eenvoudige opsie hieronder.',
      findFood: 'Kry koshulp',
      findFoodSub: 'Kospakkies, kombuise & SASSA',
      findClothes: 'Kry klere',
      findClothesSub: 'Skooldrag & winterklere',
      findScheme: 'Soek ’n skema',
      findSchemeSub: 'SASSA, NSFAS, YES, NYDA',
      amIEligible: 'Kwalifiseer ek?',
      amIEligibleSub: 'Vinnige 1-minuut toets',
      requestHelp: 'Vra vir hulp',
      requestHelpSub: 'Dien ’n wyks-versoek in',
      nearbyHelp: 'Hulp naby my',
      nearbyHelpSub: 'Sentrums, ure & aanwysings',
      antiScam: 'Altyd gratis: Geen wettige staatstoelaag, beurs of gemeenskapskema vra ’n aansoekfooi nie.',
      installApp: 'Installeer App',
      largeText: 'Groot Teks',
      offlineMsg: 'Vanlyn-modus — Wys gestoorde skemas.',
    },
    nso: {
      label: 'Sepedi',
      quickTitle: 'O nyaka thušo efe lehono?',
      quickSub: 'Kgetha mošomo o bonolo ka mo tlase.',
      findFood: 'Hwetša dijo',
      findFoodSub: 'Diphasela tša dijo le SASSA',
      findClothes: 'Hwetša diaparo',
      findClothesSub: 'Diaparo tša sekolo le marega',
      findScheme: 'Hwetša lenaneo',
      findSchemeSub: 'SASSA, NSFAS, YES, NYDA',
      amIEligible: 'Ke a swanelega?',
      amIEligibleSub: 'Lekola ka motsotso o tee',
      requestHelp: 'Kgopela thušo',
      requestHelpSub: 'Romela kgopelo ya wate',
      nearbyHelp: 'Thušo kgauswi',
      nearbyHelpSub: 'Diofisi le ditšhupetšo',
      antiScam: 'Ke mahala: Ga go na lenaneo la mmušo leo le lefišago tšhelete ya go dira kgopelo.',
      installApp: 'Tsenya App',
      largeText: 'Ditlhaka tše Kgolo',
      offlineMsg: 'Ga o inthaneteng — Go bontšhwa mananeo a bolokilwego.',
    },
    tn: {
      label: 'Setswana',
      quickTitle: 'O tlhoka thuso efe gompieno?',
      quickSub: 'Tlhopha tiro e e bonolo fa tlase.',
      findFood: 'Bona thuso ya dijo',
      findFoodSub: 'Diphasela tsa dijo le SASSA',
      findClothes: 'Bona diaparo',
      findClothesSub: 'Diaparo tsa sekolo le mariga',
      findScheme: 'Bona lenaneo',
      findSchemeSub: 'SASSA, NSFAS, YES, NYDA',
      amIEligible: 'A ke a tshwanela?',
      amIEligibleSub: 'Tlhola mo motsotsong o le mongwe',
      requestHelp: 'Kopa thuso',
      requestHelpSub: 'Romela kopo ya wate',
      nearbyHelp: 'Thuso e e gaufi',
      nearbyHelpSub: 'Mafelo, diura le dikaelo',
      antiScam: 'Mahala ka gale: Ga go na lenaneo la puso le le lopa madi a go dira kopo.',
      installApp: 'Tsenya App',
      largeText: 'Ditlhaka tse Dikgolo',
      offlineMsg: 'Ga o mo inthaneteng — Go bontshiwa mananeo a a bolokilweng.',
    },
    st: {
      label: 'Sesotho',
      quickTitle: 'O hloka thuso efe kajeno?',
      quickSub: 'Kgetha mosebetsi o bonolo ka tlase.',
      findFood: 'Fumana dijo',
      findFoodSub: 'Diphasela tsa dijo le SASSA',
      findClothes: 'Fumana diaparo',
      findClothesSub: 'Yunifomo le diaparo tsa mariha',
      findScheme: 'Fumana lenaneo',
      findSchemeSub: 'SASSA, NSFAS, YES, NYDA',
      amIEligible: 'Na ke a tshwaneleha?',
      amIEligibleSub: 'Hlahloba ka motsotso o le mong',
      requestHelp: 'Kopa thuso',
      requestHelpSub: 'Romela kopo ya wate',
      nearbyHelp: 'Thuso e haufi',
      nearbyHelpSub: 'Ditsi le tataiso',
      antiScam: 'Ke mahala kamehla: Ha ho lenaneo la mmuso le lefisang tjhelete ya ho etsa kopo.',
      installApp: 'Kenya App',
      largeText: 'Mongolo o Moholo',
      offlineMsg: 'Ha o inthaneteng — Ho bontshwa mananeo a bolokilweng.',
    },
    ts: {
      label: 'Xitsonga',
      quickTitle: 'U lava mpfuno wihi namuntlha?',
      quickSub: 'Hlawula leswi u swi lavaka laha hansi.',
      findFood: 'Kuma swakudya',
      findFoodSub: 'Swakudya na mpfuno wa SASSA',
      findClothes: 'Kuma swiambalo',
      findClothesSub: 'Swiambalo swa xikolo na vuxika',
      findScheme: 'Kuma nongonoko',
      findSchemeSub: 'SASSA, NSFAS, YES, NYDA',
      amIEligible: 'Ndza faneleka?',
      amIEligibleSub: 'Kambela hi minete yin’we',
      requestHelp: 'Kombela mpfuno',
      requestHelpSub: 'Rhumela xikombelo',
      nearbyHelp: 'Mpfuno ekusuhi',
      nearbyHelpSub: 'Tihofisi na swiletelo',
      antiScam: 'I mahala: Ku hava nongonoko wa mfumo lowu hakelisaka mali yo endla xikombelo.',
      installApp: 'Nghenisa App',
      largeText: 'Maletere Lamakulu',
      offlineMsg: 'A wu le ka inthanete — Ku kombisiwa minongonoko leyi hlayisiweke.',
    },
    ss: {
      label: 'siSwati',
      quickTitle: 'Udinga lusito luni lamuhla?',
      quickSub: 'Khetsa sinyatselo lesilula lapha ngentasi.',
      findFood: 'Tfola kudla',
      findFoodSub: 'Emaphasela ekudla na-SASSA',
      findClothes: 'Tfola tingubo',
      findClothesSub: 'Tingubo tesikolo netasebusika',
      findScheme: 'Tfola luhlelo',
      findSchemeSub: 'SASSA, NSFAS, YES, NYDA',
      amIEligible: 'Ngiyafaneleka?',
      amIEligibleSub: 'Hlola ngemzuzu munye',
      requestHelp: 'Cela lusito',
      requestHelpSub: 'Tfumela sicelo sewadi',
      nearbyHelp: 'Lusito lolusedvute',
      nearbyHelpSub: 'Tikhungo netindlela',
      antiScam: 'Kumahhala: Kute luhlelo lwahulumende lolubhadalisa imali yekufaka sicelo.',
      installApp: 'Faka i-App',
      largeText: 'Emagama Lamakhulu',
      offlineMsg: 'Awukho ku-inthanethi — Kuboniswa tinhlelo letigciniwe.',
    },
    ve: {
      label: 'Tshivenḓa',
      quickTitle: 'Ni khou ṱoḓa thuso ifhio ṋamusi?',
      quickSub: 'Nangani mushumo wo leluwaho afho fhasi.',
      findFood: 'Wanani zwiḽiwa',
      findFoodSub: 'Phasela dza zwiḽiwa na SASSA',
      findClothes: 'Wanani zwiambaro',
      findClothesSub: 'Yunifomo na zwiambaro zwa vhuria',
      findScheme: 'Wanani mbekanyamushumo',
      findSchemeSub: 'SASSA, NSFAS, YES, NYDA',
      amIEligible: 'Ndi a fanelea?',
      amIEligibleSub: 'Ṱolani nga munithi muthihi',
      requestHelp: 'Humbelani thuso',
      requestHelpSub: 'Rumelani khumbelo ya wadi',
      nearbyHelp: 'Thuso ya tsini',
      nearbyHelpSub: 'Zwikalo na tsumbavhulayo',
      antiScam: 'Ndi mahala tshifhinga tshoṱhe: A hu na mbekanyo ya muvhuso ine ya badelisa tshelede ya khumbelo.',
      installApp: 'Dzhenisani App',
      largeText: 'Maḽeḓere Mahulwane',
      offlineMsg: 'A ni ho kha inthanethe — Hu khou sumbedzwa mbekanyo dzo vhulungwaho.',
    },
    nr: {
      label: 'isiNdebele',
      quickTitle: 'Ufuna iliphi isizo namhlanjesi?',
      quickSub: 'Khetha igadango elilula ngenzasi.',
      findFood: 'Fumana ukudla',
      findFoodSub: 'Iphasela zokudla ne-SASSA',
      findClothes: 'Fumana izambatho',
      findClothesSub: 'Iyunifomu nezambatho zobusika',
      findScheme: 'Fumana ihlelo',
      findSchemeSub: 'SASSA, NSFAS, YES, NYDA',
      amIEligible: 'Ngiyafaneleka?',
      amIEligibleSub: 'Hlola ngomzuzu munye',
      requestHelp: 'Bawa isizo',
      requestHelpSub: 'Thumela isibawo sewadi',
      nearbyHelp: 'Isizo eliseduze',
      nearbyHelpSub: 'Amaziko neendlela',
      antiScam: 'Simahla soke isikhathi: Alikho ihlelo likarhulumende elibhadalisa imali yokubawa.',
      installApp: 'Faka i-App',
      largeText: 'Amagama Amakhulu',
      offlineMsg: 'Awukho ku-inthanethi — Kuboniswa amahlelo abekiweko.',
    },
    fr: {
      label: 'Français',
      quickTitle: 'De quoi avez-vous besoin aujourd’hui ?',
      quickSub: 'Choisissez une tâche ci-dessous en étapes simples.',
      findFood: 'Aide alimentaire',
      findFoodSub: 'Colis alimentaires & subventions',
      findClothes: 'Vêtements',
      findClothesSub: 'Uniformes scolaires & hiver',
      findScheme: 'Trouver un programme',
      findSchemeSub: 'SASSA, NSFAS, bourses & aide',
      amIEligible: 'Suis-je éligible ?',
      amIEligibleSub: 'Vérification rapide (1 min)',
      requestHelp: 'Demander de l’aide',
      requestHelpSub: 'Soumettre une demande locale',
      nearbyHelp: 'Aide à proximité',
      nearbyHelpSub: 'Centres, horaires & itinéraires',
      antiScam: 'Toujours gratuit : aucune bourse, subvention ou aide légitime ne facture de frais de dossier.',
      installApp: 'Installer l’app',
      largeText: 'Grand Texte',
      offlineMsg: 'Mode hors ligne — Programmes enregistrés affichés.',
    },
    ar: {
      label: 'العربية',
      quickTitle: 'بماذا تحتاج المساعدة اليوم؟',
      quickSub: 'اختر خدمة أدناه بخطوات بسيطة وواضحة.',
      findFood: 'المساعدة الغذائية',
      findFoodSub: 'طرود غذائية ومنح الدعم',
      findClothes: 'الملابس',
      findClothesSub: 'زي مدرسي وملابس شتوية',
      findScheme: 'ابحث عن برنامج',
      findSchemeSub: 'منح الدعم والتدريب والتمويل',
      amIEligible: 'هل أنا مؤهل؟',
      amIEligibleSub: 'فحص سريع في دقيقة واحدة',
      requestHelp: 'طلب مساعدة',
      requestHelpSub: 'إرسال طلب للحي أو القرية',
      nearbyHelp: 'مساعدة قريبة',
      nearbyHelpSub: 'المراكز وساعات العمل والاتجاهات',
      antiScam: 'مجاني دائماً: لا يفرض أي برنامج حكومي أو مجتمعي معتمد رسوماً على التقديم.',
      installApp: 'تثبيت التطبيق',
      largeText: 'نص كبير',
      offlineMsg: 'وضع عدم الاتصال — عرض البرامج المحفوظة.',
    },
    pt: {
      label: 'Português',
      quickTitle: 'Do que precisa hoje?',
      quickSub: 'Escolha uma tarefa abaixo em passos simples.',
      findFood: 'Ajuda alimentar',
      findFoodSub: 'Cestas básicas e subsídios',
      findClothes: 'Roupas e agasalhos',
      findClothesSub: 'Uniformes escolares e inverno',
      findScheme: 'Encontrar programa',
      findSchemeSub: 'Bolsas, formação e apoios',
      amIEligible: 'Sou elegível?',
      amIEligibleSub: 'Verificação rápida (1 minuto)',
      requestHelp: 'Pedir ajuda',
      requestHelpSub: 'Enviar pedido da comunidade',
      nearbyHelp: 'Apoio próximo',
      nearbyHelpSub: 'Centros, horários e direções',
      antiScam: 'Sempre gratuito: nenhum apoio público ou comunitário legítimo cobra taxa de inscrição.',
      installApp: 'Instalar App',
      largeText: 'Texto Grande',
      offlineMsg: 'Modo offline — A mostrar programas guardados.',
    },
    es: {
      label: 'Español',
      quickTitle: '¿Qué necesitas hoy?',
      quickSub: 'Elige una tarea abajo con pasos sencillos.',
      findFood: 'Ayuda alimentaria',
      findFoodSub: 'Despensas y subsidios',
      findClothes: 'Ropa y abrigo',
      findClothesSub: 'Uniformes y ropa de invierno',
      findScheme: 'Buscar programa',
      findSchemeSub: 'Becas, formación y ayudas',
      amIEligible: '¿Soy elegible?',
      amIEligibleSub: 'Comprobación rápida de 1 minuto',
      requestHelp: 'Solicitar ayuda',
      requestHelpSub: 'Enviar solicitud comunitaria',
      nearbyHelp: 'Ayuda cercana',
      nearbyHelpSub: 'Centros, horarios y rutas',
      antiScam: 'Siempre gratis: ningún programa público o comunitario legítimo cobra tarifa de solicitud.',
      installApp: 'Instalar App',
      largeText: 'Texto Grande',
      offlineMsg: 'Modo sin conexión — Mostrando programas guardados.',
    },
    sw: {
      label: 'Kiswahili',
      quickTitle: 'Unahitaji msaada gani leo?',
      quickSub: 'Chagua hatua rahisi hapa chini.',
      findFood: 'Pata chakula',
      findFoodSub: 'Vifurushi vya chakula na ruzuku',
      findClothes: 'Pata nguo',
      findClothesSub: 'Sare za shule na nguo za baridi',
      findScheme: 'Tafuta mpango',
      findSchemeSub: 'Ruzuku, ufadhili na fursa za vijana',
      amIEligible: 'Ninastahili?',
      amIEligibleSub: 'Ukaguzi wa haraka (dakika 1)',
      requestHelp: 'Omba msaada',
      requestHelpSub: 'Tuma ombi la mtaa au kijiji',
      nearbyHelp: 'Msaada ulio karibu',
      nearbyHelpSub: 'Vituo, saa na maelekezo',
      antiScam: 'Bure daima: Hakuna mpango halali wa serikali au jamii unaotoza ada ya maombi.',
      installApp: 'Sakinisha App',
      largeText: 'Maandishi Makubwa',
      offlineMsg: 'Nje ya mtandao — Mipango iliyohifadhiwa inaonyeshwa.',
    },
    am: {
      label: 'አማርኛ (Amharic)',
      quickTitle: 'ዛሬ ምን እርዳታ ይፈልጋሉ?',
      quickSub: 'ከዚህ በታች ቀላል ደረጃዎችን ይምረጡ።',
      findFood: 'የምግብ እርዳታ ያግኙ',
      findFoodSub: 'የምግብ እሽጎች እና ድጎማዎች',
      findClothes: 'ልብስ ያግኙ',
      findClothesSub: 'የትምህርት ቤት እና የክረምት ልብሶች',
      findScheme: 'መርሃ ግብር ይፈልጉ',
      findSchemeSub: 'የትምህርት እድሎች እና የወጣቶች ድጋፍ',
      amIEligible: 'ብቁ ነኝ?',
      amIEligibleSub: 'ፈጣን የ1 ደቂቃ ምርመራ',
      requestHelp: 'እርዳታ ይጠይቁ',
      requestHelpSub: 'የአካባቢ ጥያቄ ያስገቡ',
      nearbyHelp: 'በአቅራቢያ ያለ እርዳታ',
      nearbyHelpSub: 'ማዕከላት፣ ሰዓታት እና አቅጣጫዎች',
      antiScam: 'ሁልጊዜ ነፃ ነው፡ ማንኛውም ህጋዊ የመንግስት ወይም የማህበረሰብ ፕሮግራም የማመልከቻ ክፍያ አይጠይቅም።',
      installApp: 'መተግበሪያ ጫን',
      largeText: 'ትልቅ ጽሑፍ',
      offlineMsg: 'ከመስመር ውጭ — የተቀመጡ መርሃ ግብሮች እየታዩ ነው።',
    },
    ha: {
      label: 'Hausa',
      quickTitle: 'Wane taimako kuke buƙata yau?',
      quickSub: 'Zaɓi aiki a ƙasa cikin matakai masu sauƙi.',
      findFood: 'Nemo abinci',
      findFoodSub: 'Fakitin abinci da tallafi',
      findClothes: 'Nemo tufafi',
      findClothesSub: 'Unifom da rigunan sanyi',
      findScheme: 'Nemo shiri',
      findSchemeSub: 'Tallafi, guraben karatu da sana’a',
      amIEligible: 'Na cancanta?',
      amIEligibleSub: 'Bincike na minti 1',
      requestHelp: 'Nemi taimako',
      requestHelpSub: 'Aika buƙatar unguwa ko ƙauye',
      nearbyHelp: 'Taimako kusa da ni',
      nearbyHelpSub: 'Cibiyoyi, lokuta da kwatance',
      antiScam: 'Kyauta ne kullum: Babu wani halattaccen shirin gwamnati ko al’umma da ke karɓar kuɗin neman aiki.',
      installApp: 'Shigar da App',
      largeText: 'Babban Rubutu',
      offlineMsg: 'Ba a haɗa da intanet ba — Ana nuna shirye-shiryen da aka adana.',
    },
    yo: {
      label: 'Yorùbá',
      quickTitle: 'Ìrànlọ́wọ́ wo ni o nílò lónìí?',
      quickSub: 'Yan iṣẹ́ kan ní ìsàlẹ̀ ní ìgbésẹ̀ tó rọrùn.',
      findFood: 'Wá oúnjẹ',
      findFoodSub: 'Àpò oúnjẹ àti ìrànwọ́',
      findClothes: 'Wá aṣọ',
      findClothesSub: 'Aṣọ ilé-ìwé àti aṣọ òtútù',
      findScheme: 'Wá ètò ìrànwọ́',
      findSchemeSub: 'Ìrànwọ́ ẹ̀kọ́ àti iṣẹ́ ọ̀dọ́',
      amIEligible: 'Ṣé mo tóótun?',
      amIEligibleSub: 'Àyẹ̀wò kíákíá ní ìṣẹ́jú kan',
      requestHelp: 'Béèrè fún ìrànlọ́wọ́',
      requestHelpSub: 'Fi ìbéèrè àdúgbò ránṣẹ́',
      nearbyHelp: 'Ìrànlọ́wọ́ nítòsí',
      nearbyHelpSub: 'Àwọn ibùdó àti ìtọ́kasí ọ̀nà',
      antiScam: 'Ọ̀fẹ́ ni nígbà gbogbo: Kò sí ètò ìjọba tàbí àwùjọ tó nílò owó ìforúkọsílẹ̀.',
      installApp: 'Fi App sori ẹ̀rọ',
      largeText: 'Ọ̀rọ̀ Tó Tóbi',
      offlineMsg: 'Kò sí íńtánẹ́ẹ̀tì — Àwọn ètò tí a tọ́jú ni a ń fihàn.',
    },
    ig: {
      label: 'Igbo',
      quickTitle: 'Kedu enyemaka ị chọrọ taa?',
      quickSub: 'Họrọ ọrụ dị n’okpuru n’ụzọ dị mfe.',
      findFood: 'Chọta nri',
      findFoodSub: 'Ngwugwu nri na enyemaka',
      findClothes: 'Chọta uwe',
      findClothesSub: 'Uwe akwụkwọ na uwe oyi',
      findScheme: 'Chọta atụmatụ',
      findSchemeSub: 'Enyemaka, agụmakwụkwọ na ọzụzụ',
      amIEligible: 'M ruru eru?',
      amIEligibleSub: 'Nyocha ngwa ngwa n’otu nkeji',
      requestHelp: 'Rịọ enyemaka',
      requestHelpSub: 'Ziga arịrịọ obodo',
      nearbyHelp: 'Enyemaka dị nso',
      nearbyHelpSub: 'Ebe nkesa, oge na ntụziaka',
      antiScam: 'Ọ bụ n’efu mgbe niile: Onweghị atụmatụ gọọmentị ma ọ bụ obodo ziri ezi na-ana ego ntinye akwụkwọ.',
      installApp: 'Wụnye App',
      largeText: 'Mkpụrụ Okwu Ukwu',
      offlineMsg: 'Enweghị ịntanetị — Na-egosi atụmatụ echekwara.',
    },
    sn: {
      label: 'chiShona',
      quickTitle: 'Munoda rubatsiro rwei nhasi?',
      quickSub: 'Sarudzai danho riri nyore pazasi.',
      findFood: 'Wana chikafu',
      findFoodSub: 'Mapasuru echikafu nerubatsiro',
      findClothes: 'Wana mbatya',
      findClothesSub: 'Yunifomu nembatya dzechando',
      findScheme: 'Tsvaga chirongwa',
      findSchemeSub: 'Zvirongwa zverubatsiro nedzidzo',
      amIEligible: 'Ndakakodzera here?',
      amIEligibleSub: 'Ongororo yeminiti imwe',
      requestHelp: 'Kumbira rubatsiro',
      requestHelpSub: 'Tumira chikumbiro chenharaunda',
      nearbyHelp: 'Rubatsiro rwuri pedyo',
      nearbyHelpSub: 'Nzvimbo, maawa negwara',
      antiScam: 'Mahara nguva dzose: Hapana chirongwa chehurumende kana chenharaunda chinobhadharisa mari yekunyorera.',
      installApp: 'Isa App',
      largeText: 'Mashoko Makuru',
      offlineMsg: 'Hamuna indaneti — Zvirongwa zvakachengetwa zviri kuratidzwa.',
    },
    ny: {
      label: 'Chichewa',
      quickTitle: 'Mukufuna thandizo lanji lero?',
      quickSub: 'Sankhani ntchito yosavuta pansipa.',
      findFood: 'Pezani chakudya',
      findFoodSub: 'Zopereka za chakudya ndi thandizo',
      findClothes: 'Pezani zovala',
      findClothesSub: 'Zovala za sukulu ndi za nyengo yozizira',
      findScheme: 'Pezani dongosolo',
      findSchemeSub: 'Thandizo la maphunziro ndi achinyamata',
      amIEligible: 'Kodi ndine woyenera?',
      amIEligibleSub: 'Kuwunika kwa mphindi imodzi',
      requestHelp: 'Pemphani thandizo',
      requestHelpSub: 'Tumizani pempho la mudzi kapena dera',
      nearbyHelp: 'Thandizo lapafupi',
      nearbyHelpSub: 'Malo, nthawi ndi malangizo',
      antiScam: 'Zaulere nthawi zonse: Palibe dongosolo lovomerezeka lomwe limalipiritsa ndalama zofunsira.',
      installApp: 'Ikani App',
      largeText: 'Mawu Akulu',
      offlineMsg: 'Palibe intaneti — Kuwonetsa madongosolo osungidwa.',
    },
    rw: {
      label: 'Kinyarwanda',
      quickTitle: 'Ukeneye ubufasha ki uyu munsi?',
      quickSub: 'Hitamo igikorwa cyoroshye hasi.',
      findFood: 'Shaka ibiribwa',
      findFoodSub: 'Ibikoresho by’ibiribwa n’inkunga',
      findClothes: 'Shaka imyenda',
      findClothesSub: 'Imyenda y’ishuri n’iy’imbeho',
      findScheme: 'Shaka gahunda',
      findSchemeSub: 'Inkunga, buruse n’amahirwe y’urubyiruko',
      amIEligible: 'Ndabikwiye?',
      amIEligibleSub: 'Isuzuma ryihuse ry’umunota 1',
      requestHelp: 'Saba ubufasha',
      requestHelpSub: 'Ohereza ubusabe bw’umudugudu',
      nearbyHelp: 'Ubufasha hafi yawe',
      nearbyHelpSub: 'Ibigo, amasaha n’icyerekezo',
      antiScam: 'Ni ubuntu buri gihe: Nta gahunda yemewe yishyuza amafaranga yo gusaba ubufasha.',
      installApp: 'Shyiramo App',
      largeText: 'Inyandiko Nini',
      offlineMsg: 'Nta murongo wa interineti — Gahunda zabitswe ziragaragara.',
    },
    so: {
      label: 'Af-Soomaali',
      quickTitle: 'Caawimo noocee ah ayaad maanta u baahan tahay?',
      quickSub: 'Hoos ka dooro hawl fudud.',
      findFood: 'Hel caawimo cunto',
      findFoodSub: 'Xirmooyin cunto & kaalmo',
      findClothes: 'Hel dhar',
      findClothesSub: 'Labiska dugsiga & dharka qabowga',
      findScheme: 'Hel barnaamij',
      findSchemeSub: 'Deeqo waxbarasho & fursado dhallinyaro',
      amIEligible: 'Ma u qalmaa?',
      amIEligibleSub: 'Hubin degdeg ah (1 daqiiqo)',
      requestHelp: 'Codso caawimo',
      requestHelpSub: 'Dir codsiga degmada ama tuulada',
      nearbyHelp: 'Caawimo ku dhow',
      nearbyHelpSub: 'Xarumaha, saacadaha & tilmaamaha',
      antiScam: 'Had iyo jeer waa bilaash: Barnaamij sharci ah kama qaado khidmad codsi.',
      installApp: 'Ku rakib App-ka',
      largeText: 'Qoraal Weyn',
      offlineMsg: 'Khad la’aan — Waxaa muuqda barnaamijyada kaydsan.',
    },
    om: {
      label: 'Afaan Oromoo',
      quickTitle: 'Har’a gargaarsa akkamii barbaaddu?',
      quickSub: 'Tarkaanfii salphaa armaan gadii filadhaa.',
      findFood: 'Gargaarsa nyaataa argadhaa',
      findFoodSub: 'Paakeejii nyaataa fi deeggarsa',
      findClothes: 'Uffata argadhaa',
      findClothesSub: 'Yunifoormii fi uffata qorraa',
      findScheme: 'Sagantaa barbaadaa',
      findSchemeSub: 'Deeggarsa barnootaa fi carraa dargaggootaa',
      amIEligible: 'Nan ulaagaa guutaa?',
      amIEligibleSub: 'Qorannoo ariifataa daqiiqaa 1',
      requestHelp: 'Gargaarsa gaafadhaa',
      requestHelpSub: 'Gaaffii ganda ykn naannoo ergaa',
      nearbyHelp: 'Gargaarsa dhiyoo',
      nearbyHelpSub: 'Wiirtuuwwan, sa’aatii fi qajeelfama',
      antiScam: 'Yeroo hunda bilisa: Sagantaan seera qabeessi kaffaltii iyyannoo hin gaafatu.',
      installApp: 'App Fe’aa',
      largeText: 'Barreeffama Guddaa',
      offlineMsg: 'Intarneeta malee — Sagantaaleen kuufaman agarsiifamaa jiru.',
    },
    ln: {
      label: 'Lingála',
      quickTitle: 'Ozali na mposa ya lisalisi nini lelo?',
      quickSub: 'Pona mosala moko na nse na ndenge ya pɛtɛɛ.',
      findFood: 'Zwa bilei',
      findFoodSub: 'Bapakɛ ya bilei mpe lisalisi',
      findClothes: 'Zwa bilamba',
      findClothesSub: 'Bilamba ya kelasi mpe ya malili',
      findScheme: 'Luká programme',
      findSchemeSub: 'Lisalisi, bourse mpe misala ya bilenge',
      amIEligible: 'Nabongi?',
      amIEligibleSub: 'Botali ya mbangu na miniti 1',
      requestHelp: 'Sɛnga lisalisi',
      requestHelpSub: 'Tinda bosɛngi ya mboka to kartye',
      nearbyHelp: 'Lisalisi pene na yo',
      nearbyHelpSub: 'Bisika, bangonga mpe nzela',
      antiScam: 'Ofɛlɛ ntango nyonso: Programme moko te ya solo efutisaka mbongo mpo na kosɛnga.',
      installApp: 'Tia App',
      largeText: 'Makomi ya Minene',
      offlineMsg: 'Zanga internet — Ba programme oyo ebombami ezali komonana.',
    },
    mg: {
      label: 'Malagasy',
      quickTitle: 'Inona no fanampiana ilainao anio?',
      quickSub: 'Mifidiana dingana tsotra eto ambany.',
      findFood: 'Mitady sakafo',
      findFoodSub: 'Fonosana sakafo sy fanampiana',
      findClothes: 'Mitady fitafiana',
      findClothesSub: 'Akanjo fianarana sy ririnina',
      findScheme: 'Mitady fandaharana',
      findSchemeSub: 'Vatsim-pianarana sy fanohanana',
      amIEligible: 'Mendrika ve aho?',
      amIEligibleSub: 'Fitsapana haingana 1 minitra',
      requestHelp: 'Mangataka fanampiana',
      requestHelpSub: 'Mandefa fangatahana eny an-toerana',
      nearbyHelp: 'Fanampiana akaiky',
      nearbyHelpSub: 'Foibe, ora fisokafana sy lalana',
      antiScam: 'Maimaim-poana hatrany: Tsy misy fandaharana ara-dalàna mitaky saram-pisoratana anarana.',
      installApp: 'Hametraka App',
      largeText: 'Soratra Lehibe',
      offlineMsg: 'Tsy misy internet — Mampiseho fandaharana voatahiry.',
    },
    wo: {
      label: 'Wolof',
      quickTitle: 'Ban ndimbal nga soxla tey?',
      quickSub: 'Tannal benn liggéey ci suuf ci anam bu yomb.',
      findFood: 'Amal dund',
      findFoodSub: 'Ndimbalu dund ak bourse',
      findClothes: 'Amal yéré',
      findClothesSub: 'Yéré ekool ak yu sedd',
      findScheme: 'Wutal porogaraam',
      findSchemeSub: 'Ndimbal, njàng ak liggéeyu ndaw ñi',
      amIEligible: 'Ndax mat naa ko?',
      amIEligibleSub: 'Seet bu gaaw ci 1 simili',
      requestHelp: 'Ñaan ndimbal',
      requestHelpSub: 'Yónneel ñaan ci gox bi walla dëkk bi',
      nearbyHelp: 'Ndimbal ci wet gi',
      nearbyHelpSub: 'Bérab yi, waxtu yi ak yoon wi',
      antiScam: 'Neen la saa su nekk: Benn porogaraam bu dëggu du laaj xaalis ngir bindu.',
      installApp: 'Dugalal App bi',
      largeText: 'Mbind mu Mag',
      offlineMsg: 'Amul internet — Porogaraam yi ñu denc ñoo ngiy feeñ.',
    },
    ak: {
      label: 'Akan (Twi)',
      quickTitle: 'Mmoa bɛn na wohia nnɛ?',
      quickSub: 'Paw adwuma a ɛwɔ ase ha yi wɔ akwan mmerɛw so.',
      findFood: 'Hwehwɛ aduan mmoa',
      findFoodSub: 'Aduan nnɛɛma ne mmoa',
      findClothes: 'Hwehwɛ ntade',
      findClothesSub: 'Sukuu ntade ne awɔw bere ntade',
      findScheme: 'Hwehwɛ nhyehyɛe',
      findSchemeSub: 'Adesua ne mmabun mmoa nhyehyɛe',
      amIEligible: 'Mefata anaa?',
      amIEligibleSub: 'Ntɛm nhwehwɛmu simma 1',
      requestHelp: 'Bisa mmoa',
      requestHelpSub: 'Soma wo kurow anaa mpɔtam abisade',
      nearbyHelp: 'Mmoa a ɛbɛn me',
      nearbyHelpSub: 'Mmea, dɔnhwerew ne akwankyerɛ',
      antiScam: 'Ɛyɛ kwa daa: Aban anaa kuw nhyehyɛe pa biara nnye sika wɔ abisade ho.',
      installApp: 'Fa App no to hɔ',
      largeText: 'Nkyerɛwee Akɛse',
      offlineMsg: 'Intanɛt nni hɔ — Rekyerɛ nhyehyɛe a wɔakora.',
    },
    ti: {
      label: 'ትግርኛ (Tigrinya)',
      quickTitle: 'ሎሚ እንታይ ሓገዝ የድልየኩም?',
      quickSub: 'ኣብ ታሕቲ ቀሊል ስጉምቲ ምረጹ።',
      findFood: 'ሓገዝ መግቢ ርኸቡ',
      findFoodSub: 'ናይ መግቢ ሓገዛትን ደገፍን',
      findClothes: 'ክዳውንቲ ርኸቡ',
      findClothesSub: 'ናይ ቤት ትምህርትን ሓጋይን ክዳውንቲ',
      findScheme: 'መደብ ድለዩ',
      findSchemeSub: 'ናይ ትምህርቲ ዕድላትን ሓገዝ መንእሰያትን',
      amIEligible: 'ብቑዕ ድየ?',
      amIEligibleSub: 'ቅልጡፍ ናይ 1 ደቒቕ ምርመራ',
      requestHelp: 'ሓገዝ ሕተቱ',
      requestHelpSub: 'ናይ ከባቢ ሕቶ ልኣኹ',
      nearbyHelp: 'ቀረባ ሓገዝ',
      nearbyHelpSub: 'ማእከላት፣ ሰዓታትን ኣንፈታትን',
      antiScam: 'ኩሉ ግዜ ብናጻ እዩ፦ ዝኾነ ሕጋዊ መንግስታዊ ወይ ማሕበረሰባዊ መደብ ክፍሊት ኣይሓትትን።',
      installApp: 'ኣፕ ጸዓን',
      largeText: 'ዓቢ ጽሑፍ',
      offlineMsg: 'ካብ መስመር ወጻኢ — ዝተዓቀቡ መደባት ይርኣዩ ኣለዉ።',
    },
  };

  const SA_CODES = ['en', 'zu', 'xh', 'af', 'nso', 'tn', 'st', 'ts', 'ss', 've', 'nr'];
  const PAN_CODES = ['fr', 'ar', 'pt', 'es', 'sw', 'am', 'ha', 'yo', 'ig', 'sn', 'ny', 'rw', 'so', 'om', 'ln', 'mg', 'wo', 'ak', 'ti'];

  function getLang() {
    const saved = localStorage.getItem('sisonke_lang') || 'en';
    return LANGS[saved] ? saved : 'en';
  }
  function t(key) {
    const lang = getLang();
    return (LANGS[lang] && LANGS[lang][key]) || LANGS.en[key] || key;
  }

  // ---------------------------------------------------------------------------
  // 2. PREFERENCES: LARGE TEXT ONLY (Data Saver & High Contrast removed)
  // ---------------------------------------------------------------------------
  function applySavedPrefs() {
    const root = document.documentElement;
    delete root.dataset.saver;
    delete root.dataset.contrast;
    try {
      localStorage.removeItem('sisonke_data_saver');
      localStorage.removeItem('sisonke_high_contrast');
    } catch {}

    if (localStorage.getItem('sisonke_large_text') === '1') root.dataset.fontSize = 'large';
    else delete root.dataset.fontSize;
  }

  // ---------------------------------------------------------------------------
  // 3. PWA SERVICE WORKER, INSTALL PROMPT & OFFLINE BANNER
  // ---------------------------------------------------------------------------
  let deferredInstallPrompt = null;
  const isStandalone = () =>
    window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(window.navigator.userAgent || '');

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (!window.isSecureContext && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname)) return;
    const swUrl = window.SisonkeSwUrl ? window.SisonkeSwUrl() : '/sw.php';
    const swScope = window.SisonkeSwScope ? window.SisonkeSwScope() : ((window.__SISONKE_BASE__ || '') + '/');
    const doRegister = () =>
      navigator.serviceWorker
        .register(swUrl, { scope: swScope, updateViaCache: 'none' })
        .then((reg) => { window.__sisonkeSW = reg; return reg; })
        .catch((err) => console.warn('[Sisonke PWA] Service worker registration failed:', err));
    if (document.readyState === 'complete') doRegister();
    else window.addEventListener('load', doRegister, { once: true });
  }

  function showInstallFallbackModal(title, htmlBody) {
    const c = core();
    if (c?.openModal) {
      c.openModal(title, htmlBody);
      return;
    }
    let backdrop = document.getElementById('sisonke-install-modal');
    if (backdrop) backdrop.remove();
    backdrop = document.createElement('div');
    backdrop.id = 'sisonke-install-modal';
    backdrop.style.cssText = 'position:fixed;inset:0;z-index:10050;background:rgba(15,23,42,.62);display:flex;align-items:center;justify-content:center;padding:16px;';
    backdrop.innerHTML = `
      <div role="dialog" aria-modal="true" style="background:#fff;color:#1b2b28;max-width:440px;width:100%;border-radius:16px;padding:20px 22px;box-shadow:0 20px 50px rgba(0,0,0,.35);">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px;">
          <h3 style="margin:0;font-size:1.05rem;">${esc(title)}</h3>
          <button type="button" data-close-install="1" aria-label="Close" style="border:0;background:transparent;font-size:1.4rem;cursor:pointer;line-height:1;color:#475569;">&times;</button>
        </div>
        ${htmlBody}
        <button type="button" data-close-install="1" style="margin-top:12px;width:100%;padding:10px 14px;border:0;border-radius:10px;background:#2b4743;color:#fff;font-weight:700;cursor:pointer;">Got it</button>
      </div>`;
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop || e.target.closest('[data-close-install]')) backdrop.remove();
    });
    document.body.appendChild(backdrop);
  }

  function refreshInstallButtons() {
    const btns = document.querySelectorAll('[data-pwa-install]');
    const show = !isStandalone();
    btns.forEach((b) => {
      b.hidden = !show;
      b.textContent = isIOS() && !deferredInstallPrompt ? `${t('installApp')} (iOS)` : t('installApp');
    });
  }

  async function triggerPwaInstall() {
    if (deferredInstallPrompt) {
      const promptEvent = deferredInstallPrompt;
      deferredInstallPrompt = null;
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice?.outcome === 'accepted') {
          core()?.toast?.('Sisonke Community Network installed.');
          refreshInstallButtons();
          return;
        }
        refreshInstallButtons();
        return;
      } catch {
        refreshInstallButtons();
      }
    }

    if (isIOS()) {
      showInstallFallbackModal('Install on iPhone / iPad', `
        <div style="font-size:0.92rem;line-height:1.6">
          <p style="margin:0 0 8px">Add <strong>Sisonke Community Network</strong> to your Home Screen for fast, offline-ready access:</p>
          <ol style="margin:0 0 10px;padding-left:20px">
            <li>Tap the <strong>Share</strong> button in your Safari toolbar.</li>
            <li>Scroll down and tap <strong>Add to Home Screen</strong>.</li>
            <li>Tap <strong>Add</strong> in the top-right corner.</li>
          </ol>
        </div>`);
      return;
    }

    const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
    const inIframe = (() => { try { return window.self !== window.top; } catch { return true; } })();
    const notes = [];
    if (!window.isSecureContext && !isLocal) {
      notes.push('<p style="margin:0 0 10px;padding:10px;border-radius:10px;background:#fef3c7;color:#92400e;"><strong>Tip:</strong> Browsers only allow app downloads over trusted <strong>HTTPS</strong> or <strong>http://localhost</strong>. Switch to <code>https://</code> (or <code>http://localhost</code> in XAMPP) and refresh.</p>');
    }
    if (inIframe) {
      const fullUrl = esc(window.location.href);
      notes.push(`<p style="margin:0 0 10px;padding:10px;border-radius:10px;background:#e0f2fe;color:#075985;"><strong>Preview window:</strong> Browsers block the install prompt inside embedded frames. <a href="${fullUrl}" target="_blank" rel="noopener noreferrer" style="font-weight:700;color:#0369a1;text-decoration:underline;">Open Sisonke in a new tab</a> to install it.</p>`);
    }

    showInstallFallbackModal('Install Sisonke App', `
      <div style="font-size:0.92rem;line-height:1.6">
        ${notes.join('')}
        <p style="margin:0 0 8px">Install <strong>Sisonke Community Network</strong> as a standalone app:</p>
        <ul style="margin:0 0 10px;padding-left:20px">
          <li><strong>Chrome / Edge / Brave (Desktop):</strong> Click the <strong>Install</strong> icon in the address bar, or open menu (&#8942;) &rarr; <em>Save and share / Apps &rarr; Install Sisonke</em>.</li>
          <li><strong>Android Chrome:</strong> Tap menu (&#8942;) &rarr; <em>Install app</em> or <em>Add to Home screen</em>.</li>
          <li><strong>Firefox / Safari:</strong> Use the browser menu to add a shortcut to your dock or home screen.</li>
        </ul>
      </div>`);
  }

  function initOfflineBanner() {
    let banner = document.getElementById('sisonke-offline-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'sisonke-offline-banner';
      banner.className = 'offline-banner';
      banner.setAttribute('role', 'status');
      banner.setAttribute('aria-live', 'polite');
      banner.innerHTML = `<span class="offline-dot" aria-hidden="true"></span><span id="sisonke-offline-text"></span>`;
      document.body.appendChild(banner);
    }
    const sync = () => {
      const txt = document.getElementById('sisonke-offline-text');
      if (txt) txt.textContent = t('offlineMsg');
      banner.hidden = navigator.onLine !== false;
    };
    window.addEventListener('online', sync);
    window.addEventListener('offline', sync);
    sync();
  }

  // ---------------------------------------------------------------------------
  // 4. HEADER UTILITY CONTROLS (Language + Large Text + Install App)
  // ---------------------------------------------------------------------------
  function buildUtilityBar() {
    const bar = document.createElement('div');
    bar.className = 'sisonke-util-bar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Language and text size controls');

    const currentLang = getLang();
    const buildOpts = (codes) =>
      codes
        .filter((code) => LANGS[code])
        .map((code) => `<option value="${code}"${code === currentLang ? ' selected' : ''}>${esc(LANGS[code].label)}</option>`)
        .join('');
    const langOpts = `
      <optgroup label="South Africa (11 Official)">${buildOpts(SA_CODES)}</optgroup>
      <optgroup label="Pan-African & Regional Languages">${buildOpts(PAN_CODES)}</optgroup>
    `;

    const ltOn = localStorage.getItem('sisonke_large_text') === '1';

    bar.innerHTML = `
      <select class="util-lang-select" data-lang-picker="1" aria-label="Choose language">${langOpts}</select>
      <button type="button" class="util-chip-btn" data-toggle-large="1" aria-pressed="${ltOn}">${esc(t('largeText'))}</button>
      <button type="button" class="util-chip-btn pwa-install-cta" data-pwa-install="1" hidden>${esc(t('installApp'))}</button>
    `;

    bar.addEventListener('change', (e) => {
      const sel = e.target.closest('[data-lang-picker]');
      if (!sel) return;
      localStorage.setItem('sisonke_lang', sel.value);
      syncAllUtilBars();
      refreshDynamicTranslations();
    });

    bar.addEventListener('click', (e) => {
      if (e.target.closest('[data-toggle-large]')) {
        const next = localStorage.getItem('sisonke_large_text') === '1' ? '0' : '1';
        localStorage.setItem('sisonke_large_text', next);
        applySavedPrefs();
        syncAllUtilBars();
      } else if (e.target.closest('[data-pwa-install]')) {
        triggerPwaInstall();
      }
    });

    return bar;
  }

  function syncAllUtilBars() {
    const lang = getLang();
    const ltOn = localStorage.getItem('sisonke_large_text') === '1';
    document.querySelectorAll('[data-lang-picker]').forEach((el) => { el.value = lang; });
    document.querySelectorAll('[data-toggle-large]').forEach((el) => {
      el.setAttribute('aria-pressed', String(ltOn));
      el.textContent = t('largeText');
    });
    const offTxt = document.getElementById('sisonke-offline-text');
    if (offTxt) offTxt.textContent = t('offlineMsg');
    refreshInstallButtons();
  }

  function mountUtilityBars() {
    // Remove any previously mounted bars outside headers
    document.querySelectorAll('.sisonke-util-bar').forEach((el) => el.remove());

    const frontActions = document.querySelector('#auth-gate header.front-navbar .front-nav-actions');
    if (frontActions) {
      const themeBtn = frontActions.querySelector('[data-theme-toggle]');
      frontActions.insertBefore(buildUtilityBar(), themeBtn || frontActions.firstChild);
    }

    const wsHeaderActions = document.querySelector('#workspace header.top-control-card .top-control-actions');
    if (wsHeaderActions) {
      const themeBtn = wsHeaderActions.querySelector('[data-theme-toggle]');
      wsHeaderActions.insertBefore(buildUtilityBar(), themeBtn || wsHeaderActions.firstChild);
    }

    refreshInstallButtons();
  }

  // ---------------------------------------------------------------------------
  // 5. SIMPLE 3-CHOICE SIGN-UP INTENT ("Need Help / Give / Volunteer")
  // ---------------------------------------------------------------------------
  function injectSimpleSignupIntent() {
    const regForm = document.getElementById('register-form');
    if (!regForm || regForm.querySelector('.intent-picker')) return;
    const roleSelect = regForm.querySelector('select[name="role_slug"], select[name="role"]');
    if (!roleSelect) return;

    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div style="font-size:0.78rem;font-weight:700;margin-bottom:6px;opacity:0.9">Quick Start — What brings you here?</div>
      <div class="intent-picker" role="group" aria-label="Choose how you want to use Sisonke">
        <button type="button" class="intent-btn" data-pick-role="community_member">I need help<small>Food, schemes &amp; aid</small></button>
        <button type="button" class="intent-btn" data-pick-role="donor">I want to give<small>Donate &amp; pledge</small></button>
        <button type="button" class="intent-btn" data-pick-role="volunteer">Volunteer<small>Deliver &amp; support</small></button>
      </div>
      <div id="intent-picked-hint" class="meta-line" style="margin:6px 0 8px;font-weight:600" hidden></div>
    `;
    regForm.insertBefore(wrap, regForm.firstChild);

    wrap.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pick-role]');
      if (!btn) return;
      const val = btn.dataset.pickRole;
      roleSelect.value = val;
      roleSelect.dispatchEvent(new Event('change', { bubbles: true }));
      wrap.querySelectorAll('.intent-btn').forEach((b) => b.classList.toggle('is-selected', b === btn));
      const hint = wrap.querySelector('#intent-picked-hint');
      if (hint) {
        const labels = {
          community_member: 'Selected role: Community Member (pre-filled on Step 5)',
          donor: 'Selected role: Donor (pre-filled on Step 5)',
          volunteer: 'Selected role: Volunteer (pre-filled on Step 5)',
        };
        hint.textContent = labels[val] || '';
        hint.hidden = false;
      }
    });
  }

  // ---------------------------------------------------------------------------
  // 6. TASK-FIRST QUICK ACTION STRIP ON OVERVIEW (+ DONOR IMPACT & RECEIPT PROMPT)
  // ---------------------------------------------------------------------------
  function injectTaskHubOnOverview() {
    const c = core();
    if (!c?.state?.user) return;
    const overviewEl = document.getElementById('view-container') || document.getElementById('workspace-view');
    if (!overviewEl || c.state.view !== 'overview') return;

    const old = document.getElementById('sisonke-task-hub');
    if (old) old.remove();

    const role = c.state.user.role;
    const roleSubtitleMap = {
      platform_admin: 'Administrator Governance Command — approve/reject queues, manage wards, moderation, verification & exports',
      donor: 'Donor Impact Hub — search needs, make pledges, track Admin approvals & view zero-PII impact stories',
      volunteer: 'Volunteer Field Desk — inspect assigned tasks, confirm deliveries & protect people’s safety and privacy',
      community_member: t('quickSub'),
    };
    const roleBadgeMap = {
      platform_admin: 'Admin Operations · Zero Member Help Scope',
      donor: 'Verified Donor Workspace · Zero-PII Impact',
      volunteer: 'Verified Volunteer Dispatch · Safeguarding Active',
      community_member: 'Member Workspace · 100% Free Services',
    };

    let tilesHtml = '';
    if (role === 'platform_admin') {
      tilesHtml = `
        <button type="button" class="task-tile" data-hub-go="admin_approvals">
          <span class="task-tile-icon" aria-hidden="true">✓</span>
          <strong>Approvals &amp; Appeals Queue</strong>
          <span>Accept or reject requests, pledges &amp; claims</span>
        </button>
        <button type="button" class="task-tile" data-hub-go="matching">
          <span class="task-tile-icon" aria-hidden="true">M</span>
          <strong>Resource Matching Desk</strong>
          <span>Match verified donor stock to urgent needs</span>
        </button>
        <button type="button" class="task-tile" data-hub-go="distribution_dashboard">
          <span class="task-tile-icon" aria-hidden="true">D</span>
          <strong>Distribution &amp; Speed Flow</strong>
          <span>Track ward delivery SLA &amp; workflow stages</span>
        </button>
        <button type="button" class="task-tile" data-hub-go="notification_admin">
          <span class="task-tile-icon" aria-hidden="true">Q</span>
          <strong>Moderation &amp; Alerts Hub</strong>
          <span>Approve opportunity posts &amp; delivery logs</span>
        </button>
        <button type="button" class="task-tile" data-hub-go="identity_admin">
          <span class="task-tile-icon" aria-hidden="true">I</span>
          <strong>Identity &amp; Verification</strong>
          <span>Review KYC claims, guardians &amp; duplicates</span>
        </button>
        <button type="button" class="task-tile" data-hub-go="audit">
          <span class="task-tile-icon" aria-hidden="true">A</span>
          <strong>AAA Audit &amp; Exports</strong>
          <span>Download CSV, Excel &amp; watermarked PDF logs</span>
        </button>
      `;
    } else if (role === 'donor') {
      tilesHtml = `
        <button type="button" class="task-tile" data-hub-go="discover">
          <span class="task-tile-icon" aria-hidden="true">F</span>
          <strong>Search Community Needs</strong>
          <span>Filter verified campaigns &amp; pledge resources</span>
        </button>
        <button type="button" class="task-tile" data-hub-go="donations">
          <span class="task-tile-icon" aria-hidden="true">+</span>
          <strong>My Donations &amp; Status</strong>
          <span>Track pending/accepted status or report plan changes</span>
        </button>
        <button type="button" class="task-tile" data-hub-go="impact_stories">
          <span class="task-tile-icon" aria-hidden="true">★</span>
          <strong>Impact Stories (Zero-PII)</strong>
          <span>See ward outcomes without exposing personal data</span>
        </button>
        <button type="button" class="task-tile" data-hub-go="distributions">
          <span class="task-tile-icon" aria-hidden="true">D</span>
          <strong>Delivery Confirmations</strong>
          <span>Verify stock reached receiving wards safely</span>
        </button>
        <button type="button" class="task-tile" data-hub-go="organisations">
          <span class="task-tile-icon" aria-hidden="true">N</span>
          <strong>Verified Drop-Off Hubs</strong>
          <span>Find NGOs, depots &amp; school collection points</span>
        </button>
        <button type="button" class="task-tile" data-hub-go="safety">
          <span class="task-tile-icon" aria-hidden="true">S</span>
          <strong>Safeguarding Desk</strong>
          <span>Report suspicious links or fraudulent drives</span>
        </button>
      `;
    } else if (role === 'volunteer') {
      tilesHtml = `
        <button type="button" class="task-tile" data-hub-go="volunteers">
          <span class="task-tile-icon" aria-hidden="true">V</span>
          <strong>View Assigned Tasks</strong>
          <span>Claim tasks, check status &amp; report if unable</span>
        </button>
        <button type="button" class="task-tile" data-hub-go="distributions">
          <span class="task-tile-icon" aria-hidden="true">D</span>
          <strong>Confirm Community Deliveries</strong>
          <span>Record recipient handovers &amp; ward proofs</span>
        </button>
        <button type="button" class="task-tile" data-hub-go="communities">
          <span class="task-tile-icon" aria-hidden="true">W</span>
          <strong>Struggling Communities</strong>
          <span>Review underserved wards &amp; urgent gaps</span>
        </button>
        <button type="button" class="task-tile" data-hub-go="opportunities">
          <span class="task-tile-icon" aria-hidden="true">O</span>
          <strong>Volunteer Drives</strong>
          <span>Browse approved drives &amp; post events</span>
        </button>
        <button type="button" class="task-tile" data-hub-go="organisations">
          <span class="task-tile-icon" aria-hidden="true">N</span>
          <strong>Depot &amp; NGO Directory</strong>
          <span>Locate verified pickup &amp; handover points</span>
        </button>
        <button type="button" class="task-tile" data-hub-go="safety">
          <span class="task-tile-icon" aria-hidden="true">S</span>
          <strong>Report Safety / Child Concerns</strong>
          <span>Protect PII &amp; escalate safeguarding alerts</span>
        </button>
      `;
    } else {
      tilesHtml = `
        <button type="button" class="task-tile" data-hub-go="schemes">
          <span class="task-tile-icon" aria-hidden="true">S</span>
          <strong>${esc(t('findScheme'))}</strong>
          <span>${esc(t('findSchemeSub'))}</span>
        </button>
        <button type="button" class="task-tile" data-hub-go="eligibility">
          <span class="task-tile-icon" aria-hidden="true">?</span>
          <strong>${esc(t('amIEligible'))}</strong>
          <span>${esc(t('amIEligibleSub'))}</span>
        </button>
        <button type="button" class="task-tile" data-hub-go="assistance">
          <span class="task-tile-icon" aria-hidden="true">+</span>
          <strong>${esc(t('requestHelp'))}</strong>
          <span>Submit requests &amp; confirm when help is received</span>
        </button>
        <button type="button" class="task-tile" data-hub-go="appeals">
          <span class="task-tile-icon" aria-hidden="true">!</span>
          <strong>File Appeal / Complaint</strong>
          <span>Challenge rejections or delays transparently</span>
        </button>
        <button type="button" class="task-tile" data-hub-go="profile">
          <span class="task-tile-icon" aria-hidden="true">P</span>
          <strong>Keep Contact Info Updated</strong>
          <span>Update phone, settlement &amp; guardian info</span>
        </button>
        <button type="button" class="task-tile" data-hub-go="safety">
          <span class="task-tile-icon" aria-hidden="true">🛡</span>
          <strong>Report Scam / Fee Demand</strong>
          <span>Help is 100% free — report anyone asking for fees</span>
        </button>
      `;
    }

    const hub = document.createElement('section');
    hub.id = 'sisonke-task-hub';
    hub.className = 'task-hub-card';
    hub.setAttribute('aria-label', t('quickTitle'));
    hub.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;flex-wrap:wrap">
        <div>
          <h2 style="margin:0 0 2px;font-size:1.12rem">${esc(role === 'platform_admin' ? 'Administrator Operations Command' : t('quickTitle'))}</h2>
          <p class="muted" style="margin:0;font-size:0.84rem">${esc(roleSubtitleMap[role] || t('quickSub'))}</p>
        </div>
        <span class="verified-chip">${esc(roleBadgeMap[role] || 'POPIA Protected')}</span>
      </div>
      <div class="task-tile-grid">${tilesHtml}</div>
      <div id="sisonke-impact-strip" style="margin-top:12px"></div>
    `;

    hub.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-hub-go]');
      if (!btn) return;
      const target = btn.dataset.hubGo;
      if (btn.dataset.hubCat) {
        sessionStorage.setItem('sisonke_scheme_initial_cat', btn.dataset.hubCat);
      }
      if (c.state.user.allowed_views && !c.state.user.allowed_views.includes(target)) {
        c.switchView('overview');
        return;
      }
      c.switchView(target);
    });

    overviewEl.insertBefore(hub, overviewEl.firstChild);

    // Load zero-PII "Where Your Help Went" summary for Donors/Admins
    if (['donor', 'platform_admin'].includes(c.state.user.role)) {
      c.api('/api/donor/impact-stories').then((res) => {
        const strip = document.getElementById('sisonke-impact-strip');
        if (!strip || !res?.ok || !res.stories?.length) return;
        strip.innerHTML = `
          <div style="font-size:0.8rem;font-weight:700;margin-top:6px">Where Community Help Went (Aggregated · Zero Personal Details)</div>
          <div class="impact-story-list">
            ${res.stories.slice(0, 3).map((s) => `
              <div class="impact-story-item">
                <strong>${esc(s.ward_name)}, ${esc(s.province)}</strong>
                <div style="margin-top:2px">${esc(s.headline)}</div>
                <div class="muted" style="font-size:0.74rem;margin-top:4px">${esc(String(s.confirmed_receipts))} / ${esc(String(s.drops))} receipts confirmed</div>
              </div>
            `).join('')}
          </div>
        `;
      }).catch(() => undefined);
    }

    // Load prominent "Awaiting confirmation" alert for Members with Received all / Received some / Nothing arrived
    if (c.state.user.role === 'community_member') {
      c.api('/api/workflow/requests?status=AWAITING_CONFIRMATION,DELIVERED,PARTIALLY_FULFILLED').then((res) => {
        const strip = document.getElementById('sisonke-impact-strip');
        const mine = (res?.requests || []).filter((r) => r.created_by_id === c.state.user.id && !r.member_receipt_confirmed && Number(r.delivered_quantity || 0) > 0);
        if (!strip || !mine.length) return;
        const first = mine[0];
        strip.innerHTML = `
          <div class="anti-scam-banner" style="margin:8px 0 0;justify-content:space-between;flex-wrap:wrap;gap:8px">
            <span><strong>Awaiting confirmation:</strong> <strong>${esc(first.reference_number)}</strong> (${esc(String(first.delivered_quantity))} units marked delivered in ${esc(first.ward_name)}).</span>
            <div class="action-row-inline">
              <button type="button" class="btn-sm btn-gold" id="quick-confirm-all-btn">Received all</button>
              <button type="button" class="btn-sm btn-teal" id="quick-confirm-some-btn">Received some</button>
              <button type="button" class="btn-sm btn-subtle" id="quick-confirm-nothing-btn">Nothing arrived</button>
            </div>
          </div>
        `;
        document.getElementById('quick-confirm-all-btn')?.addEventListener('click', async () => {
          const out = await c.api(`/api/workflow/requests/${first.id}/confirm-receipt`, {
            method: 'POST',
            body: JSON.stringify({ outcome: 'all', quantity_received: first.delivered_quantity, thank_you_message: 'Received all items safely.' }),
          });
          if (out?.ok) {
            c.toast(`Thank you! ${first.reference_number} marked ${out.request.status}.`);
            strip.innerHTML = '';
          }
        });
        document.getElementById('quick-confirm-some-btn')?.addEventListener('click', () => {
          const maxSome = Math.max(1, Number(first.delivered_quantity || 1) - 1);
          c.openModal(
            `Received Some — ${first.reference_number}`,
            `<form class="stack-sm">
              <p class="meta-line" style="margin:0">${first.delivered_quantity} units were marked delivered. Enter how many arrived so the rest can reopen.</p>
              <label>Quantity Received (1 to ${maxSome})<input type="number" name="quantity_received" min="1" max="${maxSome}" value="1" required></label>
              <button type="submit" class="btn-gold">Confirm Partial Receipt</button>
            </form>`,
            async (data) => {
              const out = await c.api(`/api/workflow/requests/${first.id}/confirm-receipt`, {
                method: 'POST',
                body: JSON.stringify({ outcome: 'some', quantity_received: Number(data.quantity_received) }),
              });
              c.toast(`Recorded ${data.quantity_received} received; remaining units reopened.`);
              if (out?.ok) strip.innerHTML = '';
            }
          );
        });
        document.getElementById('quick-confirm-nothing-btn')?.addEventListener('click', async () => {
          const out = await c.api(`/api/workflow/requests/${first.id}/confirm-receipt`, {
            method: 'POST',
            body: JSON.stringify({ outcome: 'nothing', discrepancy_note: 'Nothing arrived yet.' }),
          });
          if (out?.ok) {
            c.toast('Administrator alerted to follow up.');
            strip.innerHTML = '';
          }
        });
      }).catch(() => undefined);
    }
  }

  function refreshDynamicTranslations() {
    const c = core();
    if (c?.state?.user && c.state.view === 'overview') {
      injectTaskHubOnOverview();
    }
    const banner = document.getElementById('schemes-antiscam-text');
    if (banner) banner.textContent = t('antiScam');
    if (window.SisonkeI18n?.applyAll) {
      window.SisonkeI18n.applyAll();
    }
  }

  // ---------------------------------------------------------------------------
  // 7. VIEW: VERIFIED SCHEMES & OPPORTUNITIES DIRECTORY (WITH OFFLINE CACHE)
  // ---------------------------------------------------------------------------
  function readOfflineSchemes() {
    try {
      return JSON.parse(localStorage.getItem(OFFLINE_SCHEMES_KEY) || '[]');
    } catch {
      return [];
    }
  }
  function saveOfflineScheme(scheme, add) {
    const list = readOfflineSchemes().filter((s) => s.id !== scheme.id);
    if (add) list.unshift(scheme);
    try {
      localStorage.setItem(OFFLINE_SCHEMES_KEY, JSON.stringify(list.slice(0, 40)));
    } catch {}
  }

  async function renderSchemesView(container) {
    const c = core();
    if (!c) return;
    const isAdmin = c.state.user?.role === 'platform_admin';
    const initialCat = sessionStorage.getItem('sisonke_scheme_initial_cat') || '';
    if (initialCat) sessionStorage.removeItem('sisonke_scheme_initial_cat');

    let activeCat = initialCat;
    let savedOnly = false;
    let page = 1;

    container.innerHTML = `<div id="schemes-view-root">
      <div class="anti-scam-banner" role="note">
        <span id="schemes-antiscam-text">${esc(t('antiScam'))}</span>
      </div>

      <div class="panel" style="margin-bottom:14px">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">
          <div>
            <h2 style="margin:0 0 4px">Verified Schemes &amp; Opportunities Directory</h2>
            <p class="muted" style="margin:0;font-size:0.85rem">Official SASSA grants, NSFAS bursaries, YES &amp; SETA learnerships, NYDA/SEDA business grants, school feeding, and municipal free basic services. Save items for offline access.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn-gold" id="schemes-go-elig">Am I Eligible? Checker</button>
            ${isAdmin ? '<button type="button" class="btn-secondary" id="schemes-toggle-add">+ Add Verified Scheme</button>' : ''}
          </div>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
          <input type="search" id="schemes-search" class="input" placeholder="Search SASSA, NSFAS, bursary, NYDA, water..." style="flex:1;min-width:210px">
          <input type="text" id="schemes-region" class="input" placeholder="Province / region (optional)" style="min-width:170px">
          <button type="button" class="btn-secondary" id="schemes-search-btn">Search</button>
        </div>

        <div class="schemes-tabs" id="schemes-tabs" style="margin-top:12px" role="tablist">
          <button type="button" class="scheme-tab${activeCat === '' ? ' is-active' : ''}" data-cat="">All Schemes</button>
          <button type="button" class="scheme-tab${activeCat === 'food' ? ' is-active' : ''}" data-cat="food">Food &amp; Grants</button>
          <button type="button" class="scheme-tab${activeCat === 'education' ? ' is-active' : ''}" data-cat="education">Education</button>
          <button type="button" class="scheme-tab${activeCat === 'work' ? ' is-active' : ''}" data-cat="work">Work &amp; Learnerships</button>
          <button type="button" class="scheme-tab${activeCat === 'business' ? ' is-active' : ''}" data-cat="business">Business (NYDA/SEDA)</button>
          <button type="button" class="scheme-tab${activeCat === 'other' ? ' is-active' : ''}" data-cat="other">Municipal &amp; Other</button>
          <button type="button" class="scheme-tab" data-saved="1">Saved Offline</button>
        </div>

        ${isAdmin ? `
        <form id="admin-add-scheme-form" hidden style="margin-top:14px;padding-top:14px;border-top:1px solid var(--border);display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:10px">
          <label>Scheme Name<input name="name" required class="input" placeholder="e.g. Provincial Bursary 2026"></label>
          <label>Provider / Dept.<input name="provider" required class="input" placeholder="e.g. Dept. of Education"></label>
          <label>Category
            <select name="category" class="input">
              <option value="food">Food &amp; Grants</option>
              <option value="education">Education</option>
              <option value="work">Work &amp; Learnerships</option>
              <option value="business">Business</option>
              <option value="other">Municipal &amp; Other</option>
            </select>
          </label>
          <label>Region<input name="region" class="input" value="National (South Africa)"></label>
          <label>Deadline<input name="deadline" class="input" value="Open year-round"></label>
          <label>Official Link (https://)<input name="official_url" type="url" required class="input" placeholder="https://..."></label>
          <label style="grid-column:1/-1">Short Summary<textarea name="summary" required class="input" rows="2"></textarea></label>
          <label style="grid-column:1/-1">Eligibility Rules<textarea name="eligibility_rules" required class="input" rows="2"></textarea></label>
          <label style="grid-column:1/-1">Documents Needed (comma-separated)<input name="documents_needed" class="input" placeholder="Valid SA ID, Proof of residence, Bank statement"></label>
          <label style="grid-column:1/-1">How to Apply<textarea name="how_to_apply" required class="input" rows="2"></textarea></label>
          <div style="grid-column:1/-1"><button type="submit" class="btn-gold">Publish Verified Scheme</button></div>
        </form>
        ` : ''}
      </div>

      <div id="schemes-grid" class="schemes-grid">Loading verified schemes...</div>
      <div id="schemes-pagination" class="pagination-bar"></div>
    </div>`;

    const grid = document.getElementById('schemes-grid');
    const pagEl = document.getElementById('schemes-pagination');
    let lastItems = [];

    function renderCards(items, pag) {
      lastItems = items;
      if (!items.length) {
        grid.innerHTML = `<div class="panel"><p class="muted" style="margin:0">No schemes matched your filter. Try clearing your search or switching category tabs.</p></div>`;
        pagEl.innerHTML = '';
        return;
      }
      grid.innerHTML = items.map((s) => `
        <article class="scheme-card">
          <div class="scheme-meta-row">
            <span class="scheme-cat-chip">${esc(s.category)}</span>
            ${s.verified_org_badge ? '<span class="verified-chip">Verified Official</span>' : ''}
            <span class="muted" style="margin-left:auto">Verified: <strong>${esc(s.last_verified_at)}</strong></span>
          </div>
          <h3 style="margin:0;font-size:1rem">${esc(s.name)}</h3>
          <div class="muted" style="font-size:0.8rem"><strong>Provider:</strong> ${esc(s.provider)} · ${esc(s.region)}</div>
          <p style="margin:0;font-size:0.84rem;line-height:1.45">${esc(s.summary)}</p>
          <div style="font-size:0.8rem"><strong>Who can apply:</strong> ${esc(s.eligibility_rules)}</div>
          <div style="font-size:0.8rem"><strong>Documents needed:</strong>
            <ul class="scheme-docs-list">${(s.documents_needed || []).map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
          </div>
          <div style="font-size:0.8rem"><strong>How to apply:</strong> ${esc(s.how_to_apply)}</div>
          <div style="font-size:0.78rem;color:var(--ink-muted)"><strong>Deadline:</strong> ${esc(s.deadline)}</div>
          <div class="scheme-free-note">${esc(s.application_fee_notice || 'FREE — No application fee.')}</div>
          <div class="scheme-actions">
            <a href="${esc(s.official_url)}" target="_blank" rel="noopener noreferrer" class="btn-sm btn-gold" style="text-decoration:none">Official Website</a>
            <button type="button" class="btn-sm btn-secondary" data-save-scheme="${s.id}">${s.is_saved ? 'Saved Offline' : 'Save Offline'}</button>
            <button type="button" class="btn-sm btn-secondary" data-report-scheme="${s.id}">Report Fake</button>
            ${isAdmin ? `<button type="button" class="btn-sm btn-secondary" data-verify-scheme="${s.id}">Re-Verify</button>` : ''}
          </div>
        </article>
      `).join('');

      if (pag && pag.total_pages > 1) {
        const pageButtons = Array.from({ length: pag.total_pages }, (_, idx) => {
          const n = idx + 1;
          return `<button type="button" class="page-btn ${n === pag.page ? 'is-active' : ''}" data-page="${n}">${n}</button>`;
        }).join('');
        pagEl.innerHTML = `
          <span class="pagination-meta">Page <strong>${pag.page}</strong> of <strong>${pag.total_pages}</strong> (${pag.total} schemes · 15 per page)</span>
          <div class="pagination-controls">
            <button type="button" class="page-btn" data-page="${pag.page - 1}" ${pag.page <= 1 ? 'disabled' : ''}>Previous</button>
            ${pageButtons}
            <button type="button" class="page-btn" data-page="${pag.page + 1}" ${pag.page >= pag.total_pages ? 'disabled' : ''}>Next</button>
          </div>
        `;
      } else {
        pagEl.innerHTML = pag ? `<span class="pagination-meta">Showing ${items.length} of ${pag.total} verified schemes (15 per page)</span>` : '';
      }
    }

    async function load() {
      if (savedOnly && navigator.onLine === false) {
        renderCards(readOfflineSchemes().map((s) => ({ ...s, is_saved: true })), null);
        return;
      }
      const params = new URLSearchParams({ page: String(page), limit: '15' });
      if (activeCat) params.set('category', activeCat);
      if (savedOnly) params.set('saved', '1');
      const q = document.getElementById('schemes-search')?.value.trim();
      const region = document.getElementById('schemes-region')?.value.trim();
      if (q) params.set('q', q);
      if (region) params.set('region', region);

      try {
        const res = await c.api(`/api/schemes?${params.toString()}`);
        if (res?.ok) renderCards(res.schemes || [], res.pagination);
        else grid.innerHTML = `<div class="panel"><p class="muted">${esc(res?.error || 'Could not load schemes.')}</p></div>`;
      } catch {
        const cached = readOfflineSchemes();
        renderCards(cached.map((s) => ({ ...s, is_saved: true })), null);
      }
    }

    const root = document.getElementById('schemes-view-root');
    root.addEventListener('click', async (e) => {
      if (e.target.closest('#schemes-go-elig')) {
        c.switchView('eligibility');
        return;
      }
      if (e.target.closest('#schemes-toggle-add')) {
        const f = document.getElementById('admin-add-scheme-form');
        if (f) f.hidden = !f.hidden;
        return;
      }
      if (e.target.closest('#schemes-search-btn')) {
        page = 1;
        load();
        return;
      }
      const tab = e.target.closest('.scheme-tab');
      if (tab) {
        root.querySelectorAll('.scheme-tab').forEach((b) => b.classList.remove('is-active'));
        tab.classList.add('is-active');
        savedOnly = tab.dataset.saved === '1';
        activeCat = savedOnly ? '' : (tab.dataset.cat || '');
        page = 1;
        load();
        return;
      }
      const pgBtn = e.target.closest('[data-page]');
      if (pgBtn && !pgBtn.disabled) {
        page = Number(pgBtn.dataset.page);
        load();
        return;
      }
      const saveBtn = e.target.closest('[data-save-scheme]');
      if (saveBtn) {
        const id = Number(saveBtn.dataset.saveScheme);
        const item = lastItems.find((x) => x.id === id);
        const out = await c.api(`/api/schemes/${id}/save`, { method: 'POST', body: '{}' });
        if (out?.ok) {
          if (item) saveOfflineScheme(item, out.saved);
          saveBtn.textContent = out.saved ? 'Saved Offline' : 'Save Offline';
          c.toast(out.saved ? 'Saved for offline viewing.' : 'Removed from saved list.');
        }
        return;
      }
      const verBtn = e.target.closest('[data-verify-scheme]');
      if (verBtn) {
        const id = Number(verBtn.dataset.verifyScheme);
        const out = await c.api(`/api/schemes/${id}/verify`, { method: 'PATCH', body: '{}' });
        if (out?.ok) {
          c.toast(`Re-verified (${out.scheme.last_verified_at}).`);
          load();
        }
        return;
      }
      const repBtn = e.target.closest('[data-report-scheme]');
      if (repBtn) {
        const id = Number(repBtn.dataset.reportScheme);
        const item = lastItems.find((x) => x.id === id);
        c.openModal(
          `Report Listing — ${esc(item?.name || 'Scheme')}`,
          `<form id="report-scheme-form" class="stack-sm">
            <p class="muted" style="margin:0;font-size:0.84rem">Help protect the community from scams, fake links, or illegal application fees.</p>
            <label>Reason
              <select name="reason" class="input" required>
                <option value="asked_for_fee">Asked for an application fee / bribe</option>
                <option value="fake_listing">Suspected fake or scam listing</option>
                <option value="outdated_info">Outdated deadline or amount</option>
                <option value="broken_link">Broken official website link</option>
                <option value="other">Other concern</option>
              </select>
            </label>
            <label>Details<textarea name="details" class="input" rows="3" required minlength="6" placeholder="Describe what happened or what looks wrong..."></textarea></label>
            <button type="submit" class="btn-gold">Submit Report</button>
          </form>`
        );
        document.getElementById('report-scheme-form')?.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const fd = new FormData(ev.target);
          const out = await c.api(`/api/schemes/${id}/report`, {
            method: 'POST',
            body: JSON.stringify({ reason: fd.get('reason'), details: fd.get('details') }),
          });
          if (out?.ok) {
            c.toast(out.message || 'Report submitted.');
            const m = document.getElementById('action-modal');
            if (m) m.hidden = true;
          } else {
            c.toast(out?.error || 'Could not submit report.', 'error');
          }
        });
      }
    });

    document.getElementById('admin-add-scheme-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const out = await c.api('/api/schemes', {
        method: 'POST',
        body: JSON.stringify(Object.fromEntries(fd.entries())),
      });
      if (out?.ok) {
        c.toast('Verified scheme published!');
        ev.target.reset();
        ev.target.hidden = true;
        load();
      } else {
        c.toast(out?.error || 'Could not publish scheme.', 'error');
      }
    });

    await load();
  }

  // ---------------------------------------------------------------------------
  // 8. VIEW: "AM I ELIGIBLE?" CHECKER
  // ---------------------------------------------------------------------------
  function renderEligibilityView(container) {
    const c = core();
    if (!c) return;

    container.innerHTML = `
      <div class="anti-scam-banner" role="note">${esc(t('antiScam'))}</div>
      <div class="panel" style="margin-bottom:16px">
        <h2 style="margin:0 0 4px">Am I Eligible? — Quick Scheme Checker</h2>
        <p class="muted" style="margin:0 0 14px;font-size:0.86rem">Answer 5 short questions (no ID number needed!) to see verified grants, bursaries, and programmes you may qualify for, what documents to bring, and your nearest office.</p>
        <form id="eligibility-form" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px">
          <label>Your Age (years)
            <input type="number" name="age" class="input" min="1" max="120" required value="24">
          </label>
          <label>Monthly Household Income (ZAR)
            <input type="number" name="monthly_income" class="input" min="0" max="1000000" required value="0" placeholder="e.g. 0 or 2500">
          </label>
          <label>Employment Status
            <select name="employment_status" class="input">
              <option value="unemployed">Unemployed</option>
              <option value="informal_low">Informal / part-time work</option>
              <option value="student">Student / school learner</option>
              <option value="employed">Employed</option>
              <option value="retired">Retired / senior</option>
            </select>
          </label>
          <label>Children / Dependants in Care
            <input type="number" name="dependants" class="input" min="0" max="30" value="1">
          </label>
          <label>Province
            <select name="province" class="input">
              <option value="Mpumalanga">Mpumalanga</option>
              <option value="Gauteng">Gauteng</option>
              <option value="KwaZulu-Natal">KwaZulu-Natal</option>
              <option value="Limpopo">Limpopo</option>
              <option value="Eastern Cape">Eastern Cape</option>
              <option value="Western Cape">Western Cape</option>
              <option value="Free State">Free State</option>
              <option value="North West">North West</option>
              <option value="Northern Cape">Northern Cape</option>
            </select>
          </label>
          <div style="display:flex;align-items:flex-end">
            <button type="submit" class="btn-gold" style="width:100%">Check Matching Schemes</button>
          </div>
        </form>
      </div>
      <div id="eligibility-results"></div>
    `;

    document.getElementById('eligibility-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const outEl = document.getElementById('eligibility-results');
      outEl.innerHTML = `<div class="panel"><p class="muted">Checking verified schemes...</p></div>`;
      const res = await c.api('/api/schemes/check-eligibility', {
        method: 'POST',
        body: JSON.stringify({
          age: Number(fd.get('age')),
          monthly_income: Number(fd.get('monthly_income')),
          employment_status: fd.get('employment_status'),
          dependants: Number(fd.get('dependants')),
          province: fd.get('province'),
        }),
      });
      if (!res?.ok) {
        outEl.innerHTML = `<div class="panel"><p class="muted">${esc(res?.error || 'Could not run checker.')}</p></div>`;
        return;
      }
      const mapsUrl = `https://www.openstreetmap.org/search?query=${encodeURIComponent(`SASSA office ${res.province} South Africa`)}`;
      outEl.innerHTML = `
        <div class="panel" style="margin-bottom:14px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
            <div>
              <h3 style="margin:0 0 2px">${res.matches.length} Potential Matching Programme(s)</h3>
              <div style="font-size:0.84rem"><strong>Nearest Regional Office:</strong> ${esc(res.nearest_office)}</div>
            </div>
            <a href="${esc(mapsUrl)}" target="_blank" rel="noopener noreferrer" class="btn-sm btn-secondary" style="text-decoration:none">Get Directions</a>
          </div>
          <p class="muted" style="margin:8px 0 0;font-size:0.78rem">${esc(res.disclaimer)}</p>
        </div>
        <div class="schemes-grid">
          ${res.matches.length ? res.matches.map((m) => `
            <article class="scheme-card">
              <div class="scheme-meta-row">
                <span class="scheme-cat-chip">${esc(m.category)}</span>
                <span class="verified-chip">Verified ${esc(m.last_verified_at)}</span>
              </div>
              <h3 style="margin:0;font-size:1rem">${esc(m.name)}</h3>
              <div class="muted" style="font-size:0.8rem">${esc(m.provider)}</div>
              <div style="font-size:0.8rem"><strong>Why it matched:</strong> ${esc((m.match_reasons || []).join(' · '))}</div>
              <div style="font-size:0.8rem"><strong>Documents to bring:</strong>
                <ul class="scheme-docs-list">${(m.documents_needed || []).map((d) => `<li>${esc(d)}</li>`).join('')}</ul>
              </div>
              <div style="font-size:0.8rem"><strong>How to apply:</strong> ${esc(m.how_to_apply)}</div>
              <div class="scheme-actions">
                <a href="${esc(m.official_url)}" target="_blank" rel="noopener noreferrer" class="btn-sm btn-gold" style="text-decoration:none">Apply on Official Site</a>
              </div>
            </article>
          `).join('') : '<div class="panel"><p class="muted">No direct automated match found — browse the full Schemes Directory or submit a community assistance request.</p></div>'}
        </div>
      `;
    });
  }

  // ---------------------------------------------------------------------------
  // 9. VIEW: APPEALS, FAIRNESS & TRANSPARENT MATCHING FORMULA
  // ---------------------------------------------------------------------------
  async function renderAppealsView(container) {
    const c = core();
    if (!c) return;
    const isAdmin = c.state.user?.role === 'platform_admin';

    container.innerHTML = `<div id="appeals-view-root">
      <div class="panel" style="margin-bottom:16px">
        <h2 style="margin:0 0 4px">Fairness, Priority Formula &amp; Appeals</h2>
        <p class="muted" style="margin:0;font-size:0.86rem">Every assistance request is prioritised using an open, explainable scoring formula. If a request is rejected or delayed, you have the right to see why and request a review.</p>
        <div id="matching-formula-box" style="margin-top:12px">Loading formula...</div>
      </div>

      <div class="panel" style="margin-bottom:16px">
        <h3 style="margin:0 0 8px">Submit an Appeal or Complaint</h3>
        <form id="appeal-submit-form" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">
          <label>Request Reference #
            <input name="request_reference" class="input" required placeholder="e.g. REQ-2026-0004">
          </label>
          <label>Type
            <select name="appeal_type" class="input">
              <option value="rejection_appeal">Appeal a Rejection</option>
              <option value="delay_complaint">Delivery / Review Delay</option>
              <option value="priority_review">Request Priority Score Review</option>
              <option value="service_complaint">Service / Conduct Complaint</option>
            </select>
          </label>
          <label style="grid-column:1/-1">Explanation / Reason
            <textarea name="reason" class="input" rows="3" required minlength="10" placeholder="Explain why you are requesting a review or what extra evidence you can share..."></textarea>
          </label>
          <div><button type="submit" class="btn-gold">Submit Appeal</button></div>
        </form>
      </div>

      <div class="panel">
        <h3 style="margin:0 0 8px">${isAdmin ? 'All Community Appeals & Complaints' : 'My Submitted Appeals'}</h3>
        <div id="appeals-table-wrap" class="table-wrap">Loading appeals...</div>
      </div>
    </div>`;

    let cachedAppeals = [];
    function paintAppealsTable() {
      const tWrap = document.getElementById('appeals-table-wrap');
      if (!tWrap) return;
      const pg = c.paginateList(cachedAppeals, 'appeals_list', 15);
      const rows = pg.slice.map((a) => `
          <tr>
            <td class="tabular"><strong>${esc(a.reference_number)}</strong></td>
            <td class="tabular">${esc(a.request_reference)}</td>
            <td>${esc(a.appeal_type.replace(/_/g, ' '))}</td>
            <td>${esc(a.reason)}${a.admin_response ? `<div class="muted" style="font-size:0.76rem;margin-top:3px"><strong>Admin response:</strong> ${esc(a.admin_response)}</div>` : ''}</td>
            <td><span class="badge">${esc(a.status.replace(/_/g, ' '))}</span></td>
            ${isAdmin ? `<td>${a.status === 'submitted' || a.status === 'under_review'
              ? `<button type="button" class="btn-sm btn-gold" data-resolve-appeal="${a.id}" data-outcome="upheld">Uphold</button>
                 <button type="button" class="btn-sm btn-secondary" data-resolve-appeal="${a.id}" data-outcome="declined">Decline</button>`
              : 'Reviewed'}</td>` : ''}
          </tr>
        `).join('');
      tWrap.innerHTML = `
        <table class="data-table">
          <thead><tr><th>Appeal #</th><th>Request #</th><th>Type</th><th>Reason &amp; Outcome</th><th>Status</th>${isAdmin ? '<th>Action</th>' : ''}</tr></thead>
          <tbody>${rows || `<tr><td colspan="${isAdmin ? 6 : 5}" class="muted">No appeals submitted yet.</td></tr>`}</tbody>
        </table>
        ${c.renderPaginationBar(pg, 'appeals_list')}
      `;
      c.bindPagination(tWrap, paintAppealsTable);
    }

    async function load() {
      const [fRes, aRes] = await Promise.all([c.api('/api/matching/formula'), c.api('/api/appeals?limit=150')]);
      const fBox = document.getElementById('matching-formula-box');
      if (fBox && fRes?.ok) {
        fBox.innerHTML = `
          <div class="impact-story-list">
            ${fRes.formula.weights.map((w) => `
              <div class="impact-story-item">
                <strong>${esc(w.factor)} (max ${esc(String(w.max_points))} pts)</strong>
                <div class="muted" style="font-size:0.78rem;margin-top:2px">${esc(w.detail)}</div>
              </div>
            `).join('')}
          </div>
          <p class="muted" style="font-size:0.78rem;margin:8px 0 0">${esc(fRes.formula.fairness_note)}</p>
        `;
      }
      if (aRes?.ok) {
        cachedAppeals = aRes.appeals || [];
        paintAppealsTable();
      }
    }

    document.getElementById('appeal-submit-form')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const out = await c.api('/api/appeals', {
        method: 'POST',
        body: JSON.stringify(Object.fromEntries(fd.entries())),
      });
      if (out?.ok) {
        c.toast(`Appeal ${out.appeal.reference_number} submitted for review.`);
        ev.target.reset();
        load();
      } else {
        c.toast(out?.error || 'Could not submit appeal.', 'error');
      }
    });

    document.getElementById('appeals-view-root')?.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-resolve-appeal]');
      if (!btn) return;
      const id = btn.dataset.resolveAppeal;
      const outcome = btn.dataset.outcome;
      const out = await c.api(`/api/appeals/${encodeURIComponent(id)}/resolve`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: outcome,
          admin_response: outcome === 'upheld'
            ? 'Appeal upheld — request queued for priority re-verification.'
            : 'Reviewed against policy criteria; original decision stands with written notes.',
        }),
      });
      if (out?.ok) {
        c.toast(`Appeal marked ${outcome}.`);
        load();
      } else {
        c.toast(out?.error || 'Could not update appeal.', 'error');
      }
    });

    await load();
  }

  // ---------------------------------------------------------------------------
  // 9B. VIEW: ZERO-PII DONOR IMPACT STORIES
  // ---------------------------------------------------------------------------
  async function renderImpactStoriesView(container) {
    const c = core();
    if (!c) return;
    container.innerHTML = `
      <div class="anti-scam-banner" role="note">
        <strong>Donor Impact &amp; Safeguarding Promise:</strong> Stories below show verified ward-level delivery outcomes with ZERO personal names, phone numbers, IDs, or household addresses. Contact recipients only through an approved connection.
      </div>
      <div class="panel" style="margin-bottom:16px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
          <div>
            <h2 style="margin:0 0 4px">Aggregated Community Impact Stories</h2>
            <p class="muted" style="margin:0;font-size:0.85rem">See how donations improved communities safely while keeping families’ identities protected.</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn-gold" id="impact-discover-btn">Search Urgent Needs</button>
            <button type="button" class="btn-secondary" id="impact-donations-btn">My Donations &amp; Status</button>
          </div>
        </div>
      </div>
      <div id="impact-stories-grid" class="impact-story-list">Loading community impact stories...</div>
    `;

    document.getElementById('impact-discover-btn')?.addEventListener('click', () => c.switchView('discover'));
    document.getElementById('impact-donations-btn')?.addEventListener('click', () => c.switchView('donations'));

    const grid = document.getElementById('impact-stories-grid');
    try {
      const res = await c.api('/api/donor/impact-stories');
      const stories = res?.stories || [];
      if (!stories.length) {
        grid.innerHTML = '<div class="panel"><p class="muted" style="margin:0">No aggregated delivery stories recorded yet. Once Admin approves pledges and volunteers confirm deliveries, ward stories appear here without any personal details.</p></div>';
        return;
      }
      grid.innerHTML = stories.map((s) => `
        <article class="impact-story-item">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
            <strong>${esc(s.ward_name)}, ${esc(s.province)}</strong>
            <span class="verified-chip">Zero-PII Verified Outcome</span>
          </div>
          <div style="margin-top:6px;font-size:0.9rem;line-height:1.45">${esc(s.headline)}</div>
          <div class="muted" style="font-size:0.78rem;margin-top:6px">
            Drops completed: <strong>${esc(String(s.drops))}</strong> · Member receipt confirmations: <strong>${esc(String(s.confirmed_receipts))}</strong>
          </div>
        </article>
      `).join('');
    } catch (err) {
      grid.innerHTML = `<div class="panel"><p class="muted">${esc(err?.message || 'Could not load impact stories.')}</p></div>`;
    }
  }

  // ---------------------------------------------------------------------------
  // 10. EXPORT & BOOT
  // ---------------------------------------------------------------------------
  function renderView(view, container) {
    if (view === 'schemes') return renderSchemesView(container);
    if (view === 'eligibility') return renderEligibilityView(container);
    if (view === 'appeals') return renderAppealsView(container);
    if (view === 'impact_stories') return renderImpactStoriesView(container);
  }

  window.SisonkeCommunityHub = {
    renderView,
    renderImpactStoriesView,
    injectTaskHubOnOverview,
    getLang,
    t,
  };

  window.SisonkeHub = {
    syncLanguageUI: () => {
      syncAllUtilBars();
      refreshDynamicTranslations();
    },
  };

  if (window.__sisonkeInstallEvt) deferredInstallPrompt = window.__sisonkeInstallEvt;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    window.__sisonkeInstallEvt = e;
    deferredInstallPrompt = e;
    refreshInstallButtons();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    refreshInstallButtons();
  });

  window.addEventListener('pageshow', refreshInstallButtons);

  applySavedPrefs();

  document.addEventListener('DOMContentLoaded', () => {
    registerServiceWorker();
    initOfflineBanner();
    mountUtilityBars();
    injectSimpleSignupIntent();

    // Observe overview view renders to inject the task-first hub strip automatically
    const ws = document.getElementById('workspace');
    if (ws && typeof window.MutationObserver !== 'undefined') {
      const obs = new window.MutationObserver(() => {
        if (!ws.hidden && core()?.state?.view === 'overview' && !document.getElementById('sisonke-task-hub')) {
          setTimeout(injectTaskHubOnOverview, 90);
        }
      });
      obs.observe(ws, { attributes: true, subtree: true, childList: true });
    }
  });
})();
