/* =========================================================
   آبادینو | رابط کاربری جامع با دکمه‌های شیشه‌ای SVG، ۵ سازه جدید، کشاورزی و نیروی کار (village-hud.js)
   - دکمه‌های شیشه‌ای براق با آیکون‌های وکتور اختصاصی (SVG) بدون ایموجی در منوی انتخاب سازه
   - رفع کامل باگ پرش منوی پایین صفحه + حذف عدد سکه از روی دکمه ارتقا
   - اضافه شدن سرای بناها (کارگران ساخت‌وساز با افزایش ظرفیت هم‌زمان و سرعت ساخت)
   - یکپارچه‌سازی ظاهر شیشه‌ای در کل پنجره‌ها، نوار وضعیت و نوارهای شفاف منابع (سطح، سکه، آب، نفت، انبار)
   - قرار گرفتن «تنظیمات و منو» بالاتر از «استخدام و نیروی کار» + مسجد جامع سومین سازه ضروری + حذف تکرار داروغه‌خانه
   ========================================================= */

window.ABADINO_VILLAGE_HUD = (() => {
  // پاکسازی خودکار داده‌های تست سنگین قبلی برای بازگشت به حالت عادی و شروع آموزش
  try {
    const _rawB = localStorage.getItem("abadino_placed_buildings_v1") || "";
    if (_rawB.includes('"st_plaza"') || _rawB.includes('"stb_0"')) {
      localStorage.removeItem("abadino_placed_buildings_v1");
      localStorage.removeItem("abadino_plaza_ring_channels_v1");
      localStorage.removeItem("abadino_main_road_channels_v1");
      localStorage.removeItem("abadino_tutorial_v2");
      localStorage.setItem("abadino_zero_lock_v1", "1");
    }
  } catch (e) {}
  let hudRoot = null, styleEl = null, popoverEl = null, toastEl = null, toastTimer = null;
  let unsubEco = null, fallbackTickTimer = null, visibilitySyncTimer = null, workTimerInterval = null;
  let isDrawerOpen = false, activePopover = null, callbacks = {}, lastSavedTimeStr = "", isModalLocked = false, activeAccountKey = null;
  let drawerOutsideHandler = null;
  let zeroStartLocked = true;
  let selectedBuildingId = null;
  let lastBuildCat = (() => { try { return localStorage.getItem("abadino_last_build_cat_v1") || "public"; } catch (e) { return "public"; } })();

  const toFa = s => String(s).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);
  const fmtNum = n => toFa(Number(n || 0).toLocaleString("en-US"));

  const STORAGE_KEYS_TO_RESET = [
    "abadino_full_save_v1", "abadino_caravans_v1", "abadino_incoming_caravans_v1", "abadino_caravan_perm_v1",
    "abadino_neighbors_v1", "abadino_tutorial_seen_v1", "abadino_bug_reports",
    "abadino_economy_v1", "abadino_economy_v2", "abadino_economy_state",
    "abadino_village_save", "abadino_zero_lock_v1", "abadino_divan_v1",
    "abadino_placed_buildings_v1", "abadino_rocks_v1",
    "abadino_plaza_ring_channels_v1", "abadino_main_road_channels_v1",
    "abadino_village_active_session_v1", "abadino_farm_crops_v1", "abadino_workforce_v1",
    "abadino_tutorial_v2", "abadino_chronicle_v1"
  ];

  const ICON_BY_TYPE = {
    central_plaza: "⛲",
    small_plaza: "⛲",
    mosque: "🕌",
    water_well: "🪣",
    ab_anbar: "🏺",
    windcatcher: "🌬️",
    farm: "🌾",
    threshing_floor: "⚙️",
    warehouse: "📦",
    qanat_mother_well: "💧",
    qanat_outlet: "💧",
    darol_hokomeh: "🏰",
    noble_house: "🏛️",
    house: "🏠",
    builders_hall: "🔨",
    darugheh: "🛡️",
    fortress: "🏯",
    caravanserai: "🐫",
    chapar: "🐎",
    bathhouse: "🛁",
    windmill: "🌀",
    watermill: "🌊",
    pigeon_tower: "🕊️",
    livestock_pen: "🐄",
    stable: "🐎",
    hay_barn: "🌾",
    granary: "🧺",
    bazaar: "🏪",
    blacksmith: "⚒️",
    bakery: "🥖",
    zurkhaneh: "💪",
    maktab: "📖",
    chaykhaneh: "☕",
    hosseiniyeh: "🏴",
    saqakhaneh: "🚰",
    coop: "🐔",
    woodcutter: "🪓",
    fishery: "🎣",
    brickworks: "🧱",
    stone_quarry: "⛏️",
    tileworks: "💠",
    weaving_workshop: "🧵",
    silk_farm: "🐛",
    silk_reeling: "🕸️",
    dyehouse: "🎨",
    rosewater_workshop: "🌹",
    carpet_workshop: "🧶",
    handicrafts_workshop: "🏺",
    souvenir_workshop: "🎁",
    coppersmith: "⚱️",
    pottery: "🫖",
    stone_paving: "🪨",
    city_wall: "🧱",
    city_gate: "⛩️",
    watchtower: "🗼",
    decor_tree: "🌲",
    decor_flowerbed: "🌺",
    decor_bench: "🪑",
    decor_fountain: "⛲",
    decor_lamp: "🏮",
    kababi: "🍢",
    yakhchal: "❄️",
    small_mosque: "🕌",
    darolshafa: "🏥",
    pharmacy: "🌿",
    library: "📚",
    observatory: "🔭",
    dokan: "🏪",
    timcheh: "🏛️",
    mint: "🪙",
    treasury_house: "💰",
    divan_house: "📜",
    court_house: "⚖️",
    tax_office: "🧾",
    post_office: "✉️",
    gov_guesthouse: "🏨",
    cemetery: "🪦",
    ghassalkhaneh: "🚿",
    felt_workshop: "🧶",
    woodturning: "🪵",
    saddlery: "🐎",
    basketry: "🧺",
    tannery: "🧥",
    soap_workshop: "🧼",
    candle_workshop: "🕯️",
    lime_kiln: "🔥",
    harness_workshop: "⛓️",
    royal_menagerie: "🦁",
    persian_garden: "🌳",
    pleasure_garden: "🌺",
    wrestling_arena: "🤼",
    horse_racing: "🏇",
    naqqalkhaneh: "🎭"
  };

  // آیکون‌های وکتور اختصاصی (SVG) با سایه و درخشش برای دکمه‌های شیشه‌ای منوی انتخاب
  const ACTION_SVGS = {
    info: `<svg viewBox="0 0 44 44" class="ab-svg-ico"><defs><linearGradient id="gInfo" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#bae6fd"/><stop offset="45%" stop-color="#0ea5e9"/><stop offset="100%" stop-color="#0369a1"/></linearGradient></defs><circle cx="22" cy="22" r="17" fill="url(#gInfo)" stroke="#e0f2fe" stroke-width="2.4"/><path d="M12 14 Q22 7 32 14" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2.2" stroke-linecap="round"/><circle cx="22" cy="14" r="2.7" fill="#ffffff"/><rect x="19.4" y="19.5" width="5.2" height="12.5" rx="2.6" fill="#ffffff"/></svg>`,
    upgrade: `<svg viewBox="0 0 44 44" class="ab-svg-ico"><defs><linearGradient id="gWood" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#78350f"/></linearGradient><linearGradient id="gSteel" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f8fafc"/><stop offset="45%" stop-color="#94a3b8"/><stop offset="100%" stop-color="#334155"/></linearGradient></defs><g transform="rotate(-40 22 22)"><rect x="19" y="15" width="6" height="23" rx="3" fill="url(#gWood)" stroke="#451a03" stroke-width="1.6"/><path d="M9 7 L35 7 C37 7 38 9 37 12 L34 17 C33 18.5 31 19 29 19 L15 19 C13 19 11 18.5 10 17 L7 12 C6 9 7 7 9 7 Z" fill="url(#gSteel)" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/><line x1="12" y1="10.5" x2="32" y2="10.5" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity="0.75"/></g></svg>`,
    move: `<svg viewBox="0 0 44 44" class="ab-svg-ico"><defs><linearGradient id="gMove" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#86efac"/><stop offset="50%" stop-color="#22c55e"/><stop offset="100%" stop-color="#15803d"/></linearGradient></defs><path d="M22 4 L28 11 H24.5 V19.5 H33 V16 L40 22 L33 28 V24.5 H24.5 V33 H28 L22 40 L16 33 H19.5 V24.5 H11 V28 L4 22 L11 16 V19.5 H19.5 V11 H16 Z" fill="url(#gMove)" stroke="#f0fdf4" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
    trash: `<svg viewBox="0 0 44 44" class="ab-svg-ico"><defs><linearGradient id="gDel" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fca5a5"/><stop offset="45%" stop-color="#ef4444"/><stop offset="100%" stop-color="#991b1b"/></linearGradient></defs><rect x="16" y="7" width="12" height="4" rx="2" fill="#fecaca" stroke="#7f1d1d" stroke-width="1.4"/><rect x="9" y="11" width="26" height="4.5" rx="2.2" fill="url(#gDel)" stroke="#fee2e2" stroke-width="1.6"/><path d="M12.5 16.5 L14.5 36 C14.7 37.5 16 38.5 17.5 38.5 H26.5 C28 38.5 29.3 37.5 29.5 36 L31.5 16.5 Z" fill="url(#gDel)" stroke="#fee2e2" stroke-width="1.8" stroke-linejoin="round"/><line x1="18.5" y1="21" x2="19.2" y2="33.5" stroke="#fee2e2" stroke-width="2" stroke-linecap="round"/><line x1="25.5" y1="21" x2="24.8" y2="33.5" stroke="#fee2e2" stroke-width="2" stroke-linecap="round"/></svg>`,
    bolt: `<svg viewBox="0 0 44 44" class="ab-svg-ico"><defs><linearGradient id="gBolt" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#facc15"/><stop offset="100%" stop-color="#ca8a04"/></linearGradient></defs><polygon points="24,4 10,24 21,24 18,40 34,19 23,19" fill="url(#gBolt)" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/></svg>`,
    crown: `<svg viewBox="0 0 44 44" class="ab-svg-ico"><defs><linearGradient id="gCrown" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fef9c3"/><stop offset="50%" stop-color="#eab308"/><stop offset="100%" stop-color="#a16207"/></linearGradient></defs><path d="M7 33 L5 14 L15 21 L22 9 L29 21 L39 14 L37 33 Z" fill="url(#gCrown)" stroke="#fffbeb" stroke-width="2" stroke-linejoin="round"/><rect x="8" y="34" width="28" height="4" rx="2" fill="#fde047" stroke="#78350f" stroke-width="1.4"/></svg>`,
    water: `<svg viewBox="0 0 44 44" class="ab-svg-ico"><defs><linearGradient id="gWat" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#e0f2fe"/><stop offset="45%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0284c7"/></linearGradient></defs><path d="M22 5 C22 5 9 20 9 27.5 A13 13 0 0 0 35 27.5 C35 20 22 5 22 5 Z" fill="url(#gWat)" stroke="#ffffff" stroke-width="2.2"/></svg>`,
    plant: `<svg viewBox="0 0 44 44" class="ab-svg-ico"><path d="M22 36 V18" stroke="#86efac" stroke-width="3.2" stroke-linecap="round"/><path d="M22 22 C13 22 9 14 11 9 C18 9 22 14 22 22 Z" fill="#4ade80" stroke="#f0fdf4" stroke-width="1.8"/><path d="M22 18 C31 18 35 11 33 6 C26 6 22 11 22 18 Z" fill="#22c55e" stroke="#f0fdf4" stroke-width="1.8"/></svg>`,
    harvest: `<svg viewBox="0 0 44 44" class="ab-svg-ico"><path d="M12 34 L21 25" stroke="#d97706" stroke-width="4.2" stroke-linecap="round"/><path d="M20 26 C30 24 35 15 31 7 C26 11 20 14 13 15" fill="none" stroke="#e2e8f0" stroke-width="3.8" stroke-linecap="round"/></svg>`,
    thresh: `<svg viewBox="0 0 44 44" class="ab-svg-ico"><circle cx="22" cy="22" r="11" fill="none" stroke="#facc15" stroke-width="4.5" stroke-dasharray="6 4"/><circle cx="22" cy="22" r="5" fill="#fef08a" stroke="#78350f" stroke-width="1.8"/></svg>`,
    roadDel: `<svg viewBox="0 0 44 44" class="ab-svg-ico"><path d="M14 8 L9 36 H35 L30 8 Z" fill="#7f1d1d" stroke="#fca5a5" stroke-width="2" stroke-linejoin="round"/><line x1="22" y1="12" x2="22" y2="32" stroke="#fecaca" stroke-width="2.4" stroke-dasharray="4 4"/></svg>`
  };

  const BUILDING_DESCRIPTIONS = {
    central_plaza: "قلب تپنده و نقطه آغاز آبادی است. جاده اصلی کاروان‌ها را به دو مسیر مجزا تقسیم می‌کند و محل گردهمایی، استراحت و گفت‌وگوی اهالی است.",
    small_plaza: "میدانچه‌ای دنج و باصفا برای محله‌های مسکونی که با حوضچه و درختان سرو، آرامش و رضایت ساکنان اطراف را بالا می‌برد.",
    darol_hokomeh: "مرکز فرماندهی، دیوان کدخدا و خزانه اصلی آبادی است. ارتقای آن سقف خزانه، ظرفیت انبار و توان مدیریتی شما را افزایش می‌دهد.",
    mosque: "کانون معنوی و فرهنگی آبادی که دقیقاً قرینه دارالحکومه بنا می‌شود. ساخت و ارتقای آن رضایت عمومی را به شکل چشمگیری بالا می‌برد و صدای اذان را در آبادی طنین‌انداز می‌کند.",
    water_well: "منبع تأمین آب آشامیدنی محله‌هاست. هر سازه‌ای که در دایره پوشش چاه قرار گیرد به آب دسترسی خواهد داشت و با ارتقای چاه، شعاع پوشش آن گسترده‌تر می‌شود.",
    ab_anbar: "آب‌انبار سنتی با گنبد خشتی و بادگیرهای خنک‌کننده که آب را برای روزهای سخت ذخیره می‌کند. در دوران خشکسالی که چاه‌ها و رودخانه خشک می‌شوند، تنها منبع پایدار آب آبادی است.",
    warehouse: "انبار مستحکم آذوقه و مصالح با سقف طاق‌آهنگ برای نگهداری چوب، خشت، نان و محصولات کشاورزی. ساخت و ارتقای آن ظرفیت ذخیره‌سازی کل آبادی را بالا می‌برد.",
    windcatcher: "بادگیر اصیل ایرانی برای تهویه طبیعی و خنک کردن فضای داخلی خانه‌ها و محله؛ با هدایت نسیم به سرداب و حوضچه، گرما را می‌شکند و رضایت مردم را افزایش می‌دهد.",
    qanat_mother_well: "نقطه آغاز شبکه قنات است و تنها در نوار قهوه‌ای کوهپایه حفر می‌شود تا آب سفره‌های زیرزمینی کوهستان را به سمت آبادی هدایت کند.",
    qanat_channel: "میله‌چاه و رشته زیرزمینی قنات است که فقط در محدوده کوهپایه قهوه‌ای و متصل به مادرچاه یا ادامه قنات حفر می‌شود تا آب را به سمت پایین‌دست هدایت کند.",
    qanat_outlet: "دهانه خروج آب قنات روی سطح زمین که شبیه یک قطعه راه قابل رفت‌وآمد طراحی شده تا با اتصال راه و جوی آب به آن، آب گوارای قنات در کل آبادی جاری شود.",
    water_channel: "جوی آب جاری در دو لبه داخلی راه‌ها که فقط در صورت اتصال به رودخانه، مظهر قنات فعال یا ادامه یک جوی آب‌دار قابل ساخت است.",
    farm: "زمین کشاورزی سنتی با ابعاد کاملاً دلخواه (مربع یا مستطیل). با فعال‌سازی جوی آبیاری و انتخاب محصول سازگار با اقلیم استان خود، بیشترین برداشت را خواهید داشت.",
    farm_irrigation: "جوی آبیاری سنتی دور محدوده مزرعه که با یک کلیک روی مزرعه فعال می‌شود و آب را از شبکه جوی آبادی، رودخانه یا قنات به کشتزار می‌رساند.",
    threshing_floor: "محل سنتی جمع‌آوری بافه‌های برداشت‌شده و جداسازی دانه از خوشه (خرمن‌کوبی) با چوم چرخان تا محصول نهایی آماده انبار و تجارت شود.",
    house: "مسکن ساده و کاه‌گلی اقشار زحمتکش و عادی آبادی است. ساخت خانه‌های خشتی پایه جمعیت شما را می‌سازد و پیش‌نیاز باز شدن خانه‌های اعیانی است.",
    noble_house: "عمارت سنگی و آجری مجلل ویژه بازرگانان و ثروتمندان آبادی است. جمعیت بیشتر و مالیات بالاتری دارد، اما برای ساخت هر عمارت اعیانی باید حداقل ۳ خانه خشتی در آبادی داشته باشید.",
    road_small: "کوچه خاکی برای متصل کردن خانه‌ها و سازه‌ها به شبکه راه اصلی. هم در زمین اصلی و هم در کوهپایه قابل ساخت است و قابلیت نصب جوی آب جاری دارد.",
    road_big: "جاده عریض و استاندارد برای مسیرهای اصلی، اتصال به رودخانه یا مظهر قنات و تردد کاروان‌ها که قابلیت نصب جوی آب جاری در دو لبه داخلی خود را دارد.",
    builders_hall: "کارگاه و اقامتگاه اختصاصی استادکاران و بناهای ساخت‌وساز آبادی است (کاملاً مجزا از خانه‌های مسکونی و کارگران استخدامی). با ساخت هر سرای بناها، تعداد بناهای هم‌زمان شما افزایش می‌یابد تا چند سازه را هم‌زمان بسازید و با ارتقای آن، سرعت ساخت‌وساز کل آبادی بیشتر می‌شود.",
    darugheh: "مرکز استقرار داروغه، گزمه و مأموران انتظامی آبادی است. وجود داروغه‌خانه امنیت راه‌ها و محله‌ها را تضمین می‌کند، از ناآرامی و دزدی جلوگیری می‌نماید و رضایت و آرامش اهالی را بالا می‌برد.",
    fortress: "دژ مستحکم سنگی و پناهگاه امن اهالی آبادی هنگام هجوم راهزنان و خطرات بیرونی است. قلعه آبادی بالاترین استحکام دفاعی را دارد و با برج‌های دیده‌بانی و حصار کنگره‌دار، امنیت کل آبادی را تثبیت می‌کند.",
    caravanserai: "مهمانسرای باشکوه چهارایوانی با حجره‌های استراحت و صحن مرکزی وسیع برای اقامت کاروان‌های تجاری، مسافران و شترهاست. کاروانسرا ضمن رونق بخشیدن به دادوستد، درآمد سکه و اعتبار تجاری آبادی را افزایش می‌دهد.",
    chapar: "ایستگاه پستی و حکومتی ویژه تعویض اسب‌های تازه‌نفس و استراحت چاپارها و پیک‌های نامه‌رسان است. حضور اسب‌ها و شترهای چاپار در این مرکز، ارتباط با آبادی‌های همسایه و تردد کاروان‌ها را سریع‌تر می‌کند.",
    bathhouse: "حمام عمومی سنتی با گنبدهای نورگیر شیشه‌ای (گلجام) که بهداشت، سلامت و رضایت اهالی آبادی را به‌طور چشمگیری افزایش می‌دهد.",
    windmill: "آسباد اصیل ایرانی با پره‌های چرخان عمودی که با نیروی باد، گندم و جو مزارع را آرد می‌کند.",
    watermill: "آسیاب آبی سنتی که در کنار رودخانه، مظهر قنات یا جوی آب بنا می‌شود و با چرخش چرخ‌آب، غلات را آسیاب می‌کند.",
    pigeon_tower: "برج کبوتر سنتی ایرانی برای نگهداری کبوترها و جمع‌آوری کود غنی جهت تقویت خاک و افزایش محصول مزارع.",
    livestock_pen: "آغل عمومی نگهداری و پرورش گاو و گوسفند برای تأمین گوشت و لبنیات اهالی آبادی.",
    stable: "طویله مسقف برای نگهداری اسب، الاغ و چهارپایان بارکش آبادی.",
    hay_barn: "کاه‌انبار اختصاصی با نشانه کاه طلایی برای ذخیره کاه و علوفه دام‌ها در فصل‌های سرد.",
    granary: "انبار غله اختصاصی برای نگهداری امن گندم، جو و محصولات برداشت‌شده از خرمنگاه.",
    bazaar: "بازارچه سرپوشیده مستطیلی با حجره‌های رنگارنگ برای خریدوفروش محصولات و کالاهای روزمره مردم.",
    blacksmith: "کارگاه آهنگری با کوره و سندان برای ساخت و تعمیر ابزارهای فلزی، کشاورزی و ساختمانی.",
    bakery: "نانوایی عمومی با تنور گنبدی برای پخت نان تازه و تأمین غذای روزانه اهالی محله.",
    zurkhaneh: "زورخانه سنتی ایرانی برای ورزش‌های پهلوانی، تقویت روحیه جوانمردی و افزایش نشاط عمومی.",
    maktab: "مکتب‌خانه سنتی برای آموزش خواندن، نوشتن و آداب به کودکان و نوجوانان آبادی.",
    chaykhaneh: "چای‌خانه سنتی با تخت‌های فرش‌شده و سماور برای استراحت، گفت‌وگو و همبستگی اهالی.",
    hosseiniyeh: "حسینیه و تکیه سنتی برای برگزاری آیین‌ها و گردهمایی‌های مذهبی اهالی آبادی.",
    saqakhaneh: "سقاخانه کاشی‌کاری‌شده با سنگاب آب گوارا برای دسترسی سریع رهگذران و مردم به آب آشامیدنی.",
    coop: "مرغداری سرپوشیده و بسته (۲×۳) برای پرورش طیور و تأمین تخم‌مرغ و گوشت سفید آبادی.",
    woodcutter: "کلبه و کارگاه هیزم‌شکن که فقط در جنگل (سمت جنوب رودخانه) قابل ساخت است. با قطع اصولی درختان جنگل، چوب و الوار موردنیاز ساخت‌وساز و گرمایش آبادی را به‌طور پیوسته تأمین می‌کند.",
    fishery: "کلبه صیادی و توربافی سنتی که فقط روی زمین خشکِ ساحلِ چسبیده به رودخانه بنا می‌شود. صیادان با قایق و تور از رودخانه ماهی تازه صید کرده و ذخیره غذایی آبادی را غنی می‌کنند.",
    brickworks: "کارگاه خشت‌مالی و کوره آجرپزی برای تولید خشت خام و آجر پخته باکیفیت. برای ساخت‌وساز و ارتقای عمارت‌ها، حصارها و بناهای سطح بالا ضروری است.",
    stone_quarry: "معدن استخراج سنگ کوهستان که فقط در اولین ردیف چسبیده به دامنه کوه (بالای کوهپایه) ساخته می‌شود. سنگ‌های تراش‌خورده موردنیاز قلعه، داروغه‌خانه و بناهای مستحکم را تولید می‌کند.",
    tileworks: "کارگاه سنتی کاشی‌پزی که هم کاشی‌های ساده برای بناهای معمولی و هم کاشی‌های فیروزه‌ای و لاجوردی ممتاز تولید می‌کند؛ کاشی‌های باکیفیت ارزش تجاری و قیمت فروش بسیار بالاتری در تجارت با کاروان‌ها دارند.",
    weaving_workshop: "کارگاه بافندگی سنتی با دستگاه‌های پارچه‌بافی چوبی که از پنبه، پشم و نخ، پارچه‌های دستباف و پوشاک موردنیاز اهالی و بازارچه را تولید می‌کند.",
    silk_farm: "تلمبار و کارگاه پرورش کرم ابریشم با برگ توت تازه که پیله‌های سفید و مرغوب ابریشم تولید می‌کند؛ ماده اولیه اصلی برای کارگاه ابریشم‌کشی است.",
    silk_reeling: "کارگاه ابریشم‌کشی با دیگ‌های آب گرم و چرخ‌های نخ‌ریسی که پیله‌های تولیدشده را باز کرده و به نخ ابریشم خام و گران‌بها برای قالی‌بافی و تجارت جاده ابریشم تبدیل می‌کند.",
    dyehouse: "رنگرزخانه سنتی با خم‌های رنگ طبیعی (روناس، نیل، زعفران و پوست گردو) که نخ‌های پشمی، پنبه‌ای و ابریشمی را رنگ‌آمیزی کرده و ارزش قالی و پارچه‌های آبادی را چند برابر می‌کند.",
    rosewater_workshop: "کارگاه سنتی گلاب‌گیری با دیگ‌های مسی تقطیر که از گل‌های محمدی، گلاب ناب و عرقیات گیاهی تولید می‌کند و هم برای مصرف محلی و هم فروش پرسود به کاروان‌ها کاربرد دارد.",
    carpet_workshop: "کارگاه قالی‌بافی ایرانی (۴×۳) که با استفاده از نخ‌های رنگ‌شده و ابریشم، قالی‌های دستباف نفیس تولید می‌کند؛ یکی از ارزشمندترین کالاهای صادراتی آبادی در مسیر راه ابریشم است.",
    handicrafts_workshop: "کارگاه صنایع دستی (میناکاری، خاتم‌کاری و قلم‌زنی) برای ساخت آثار هنری ظریف که هم اعتبار فرهنگی آبادی را بالا می‌برد و هم با قیمت عالی به بازرگانان فروخته می‌شود.",
    souvenir_workshop: "کارگاه تولید سوغات و شیرینی‌های سنتی ویژه اقلیم و استان هر آبادی؛ هر آبادی مطابق منطقه جغرافیایی خود سوغات اصیل همان خطه را تولید و به مسافران و کاروان‌ها عرضه می‌کند.",
    coppersmith: "کارگاه مسگری با کوره و چکش‌کاری سنتی برای ساخت دیگ، سینی، ابریق و ظروف مسی بادوام که در بازارچه و خانه‌های اهالی کاربرد فراوان دارد.",
    pottery: "کارگاه سفالگری و کوزه‌گری با چرخ سفالگری و کوره لعاب که انواع کوزه، خمره نگهداری آب و ظروف سفالی لعاب‌دار تولید می‌کند.",
    stone_paving: "سنگ‌فرش سنتی که روی راه‌های خاکی موجود کشیده می‌شود (به‌صورت تکی یا مبدا تا مقصد) و بدون هیچ تداخلی با جوی‌های آب، زیبایی و شکوه کوچه‌ها را دوچندان می‌کند.",
    city_wall: "دیوار بزرگ و مستحکم خشتی با کنگره‌های دفاعی که مثل راه (مبدا تا مقصد) دور تا دور آبادی کشیده می‌شود و به‌راحتی به دو طرف دروازه بزرگ می‌چسبد.",
    city_gate: "دروازه بزرگ خشتی شهر با دو لت به عرض کل ۶ خانه (هم‌عرض جاده اصلی)، سردر بلند، دو برج دیده‌بانی همراه با نگهبان و دو خانه دیوار آماده در دو طرف برای اتصال بی‌تداخل دیوارها.",
    watchtower: "برج دیده‌بانی مرتفع خشتی همراه با نگهبان برای دیدبانی و مراقبت از اطراف آبادی.",
    decor_tree: "درخت سرو سنتی با باغچه خشتی برای سرسبزی و طراوت کوچه‌ها و محله‌ها.",
    decor_flowerbed: "باغچه گل‌های رنگارنگ برای زیباسازی حاشیه راه‌ها و میدانچه‌ها.",
    decor_bench: "سکو و نیمکت استراحت برای آسایش رهگذران و اهالی آبادی.",
    decor_fountain: "حوضچه و فواره کوچک تزئینی با آب متحرک.",
    decor_lamp: "چراغ‌پایه و مشعل سنتی ایرانی برای روشنایی گرم کوچه‌ها و محله‌ها در شب.",
    kababi: "کبابی سنتی خشتی با منقل زغالی گداخته، دود خوش‌عطر کباب و تخت چوبی برای پذیرایی از اهالی و مسافران.",
    yakhchal: "یخچال خشتی اصیل ایرانی با گنبد مخروطی پلکانی، دیوار سایه‌انداز بلند و حوضچه یخ‌گیری برای ذخیره یخ در تابستان.",
    small_mosque: "مسجد محله تمام‌خشتی (کوچک‌تر از مسجد جامع) با یک مناره، حوض وضو و جاکفشی برای آرامش و عبادت ساکنان محله.",
    darolshafa: "دارالشفا و مرکز درمانی خشتی آبادی برای مداوای بیماران و افزایش سلامت و رضایت عمومی.",
    pharmacy: "داروخانه سنتی و عطاری برای نگهداری و عرضه داروهای گیاهی و نسخه‌های حکیمان.",
    library: "کتابخانه خشتی آبادی برای نگهداری نسخه‌های خطی، دیوان اشعار و ارتقای دانش اهالی.",
    observatory: "رصدخانه خشتی با حلقه نجومی ذات‌الحلق چرخان برای رصد ستارگان، تقویم‌نگاری و شکوه علمی آبادی.",
    dokan: "دکان کوچک خشتی محلی برای فروش مایحتاج روزانه ساکنان کوچه‌ها.",
    timcheh: "تیمچه سرپوشیده و باشکوه خشتی با حوض مرکزی ویژه حجره‌داران، بازرگانان و تجارت فرش و ابریشم.",
    mint: "ضرابخانه حکومتی برای ضرب سکه‌های رسمی آبادی؛ نیازمند استخدام استادکاران ضراب برای افزایش درآمد خزانه.",
    treasury_house: "خزانه‌خانه مستحکم برای نگهداری سکه، درآمد و دارایی‌های حکومت و افزایش سقف خزانه.",
    divan_house: "دیوان‌خانه برای رسیدگی به امور اداری، ثبت اسناد و مکاتبات حکومتی.",
    court_house: "محکمه (دارالقضا) برای رسیدگی به اختلافات و دعاوی مردم و برقراری عدالت در آبادی.",
    tax_office: "دفتر مالیات برای ثبت دقیق و دریافت منظم مالیات و عوارض آبادی.",
    post_office: "پست‌خانه برای دریافت، ثبت و توزیع نامه‌ها و بسته‌های اهالی و همسایگان.",
    gov_guesthouse: "مهمان‌سرای حکومتی برای اقامت مأموران، سفیران و مهمانان ویژه حکومتی.",
    cemetery: "گورستان آرام و محصور خشتی با درختان سرو برای دفن درگذشتگان آبادی.",
    ghassalkhaneh: "غسال‌خانه سنتی برای شست‌وشو و آماده‌سازی اموات با حفظ حرمت.",
    felt_workshop: "کارگاه نمدمالی برای تولید زیرانداز، پوشش و محصولات نمدی گرم و بادوام.",
    woodturning: "کارگاه خراطی با چرخ خراطی برای ساخت ظروف، پایه‌ها و وسایل چوبی ظریف.",
    saddlery: "کارگاه زین‌سازی برای ساخت زین و تجهیزات چرمی اسب و الاغ.",
    basketry: "کارگاه سبدبافی برای بافت سبدهای حصیری از شاخه و الیاف گیاهی.",
    tannery: "کارگاه دباغی پوست برای آماده‌سازی پوست دام جهت تولید محصولات چرمی.",
    soap_workshop: "کارگاه صابون‌پزی سنتی برای تولید صابون‌های گیاهی و بهداشتی.",
    candle_workshop: "کارگاه شمع‌سازی برای تولید شمع مومی جهت روشنایی خانه‌ها و شبستان‌ها.",
    lime_kiln: "کوره آهک‌پزی خشتی برای تولید آهک و ساروج موردنیاز در ساخت‌وسازهای مستحکم.",
    harness_workshop: "کارگاه یراق‌سازی برای ساخت دهنه، رکاب، قفل و یراق‌آلات فلزی اسب و دروازه‌ها.",
    royal_menagerie: "وحش سلطنتی با جایگاه‌های باز و حیوانات وحشی باکیفیت (شیر، آهو و طاووس) برای شکوه و بازدید اهالی.",
    persian_garden: "باغ ایرانی (چهارباغ) با کوشک خشتی مرکزی، جوی‌های متقاطع آب، سروهای بلند و حوض فواره‌دار.",
    pleasure_garden: "باغ تفرج سرسبز با حوض فواره‌دار برای گردش، استراحت و نشاط خانواده‌ها.",
    wrestling_arena: "میدان کشتی سنتی با گود خاکی و سکوهای تماشاچیان برای برگزاری مسابقات پهلوانی.",
    horse_racing: "میدان اسب‌دوانی با پیست بیضی، جایگاه تماشاچیان و مسابقه زنده اسب‌سواران.",
    naqqalkhaneh: "نقال‌خانه سنتی برای اجرای داستان‌های حماسی، شاهنامه‌خوانی و نشاط فرهنگی مردم."
  };

  const PROVINCE_SOUVENIRS = {
    "قم": "سوهان عسلی و سوهان لقمه",
    "اصفهان": "گز آردی، پولکی و نبات",
    "یزد": "قطاب، باقلوا و پشمک یزدی",
    "کرمان": "کلمپه، کماچ سهن و قاووت",
    "خراسان رضوی": "زعفران ممتاز، زرشک و نبات",
    "فارس": "مسقطی لاری، یوخه و کلوچه شیرازی",
    "آذربایجان شرقی": "قرابیه، نوقا و اریس تبریز",
    "آذربایجان غربی": "نقل بیدمشک و حلوای گردو ارومیه",
    "گیلان": "کلوچه فومن و رشته خوشکار",
    "مازندران": "پشت‌زیک، کماج و آغوزنون",
    "همدان": "کماج، انگشت‌پیچ و حلوا لوزی",
    "قزوین": "باقلوای لوزی و شیرینی قزوین",
    "کرمانشاه": "نان برنجی، کاک و نان خرمایی",
    "سمنان": "کماچ، شیرمال و نان گولاچ",
    "خوزستان": "کلوچه خرمایی و حلوا ارده شوشتر",
    "بوشهر": "رنگینک، حلوا مسقطی و خرما",
    "گلستان": "حلوای آماج و نان پادرازی",
    "کردستان": "کنجد عسلی و بادام سوخته",
    "لرستان": "کاک، برساق و سغدو",
    "زنجان": "چاقو، چاروق و نان چایی",
    "اردبیل": "حلوای سیاه و عسل سبلان",
    "چهارمحال و بختیاری": "گز بلداجی و عسل کوهستان",
    "خراسان جنوبی": "زرشک، عناب و زعفران قائنات",
    "خراسان شمالی": "شکرپنیر بجنورد و قره قروت",
    "مرکزی": "فتیر، گوشفیل و جوزقند",
    "ایلام": "بژی برساق و کله‌کنجی",
    "هرمزگان": "حلوا، خرما و مهیاوه",
    "سیستان و بلوچستان": "لندو، کلوچه خرمایی و سوزن‌دوزی",
    "کهگیلویه و بویراحمد": "حلوای محلی و روغن حیوانی",
    "البرز": "شیرینی سنتی و عسل طالقان",
    "تهران": "سوهان عسلی و شیرینی سنتی ری"
  };

  function getProvinceSouvenirName(prov) {
    const p = String(prov || "").trim();
    if (!p) return "شیرینی و سوغات سنتی محلی";
    for (const [k, v] of Object.entries(PROVINCE_SOUVENIRS)) {
      if (p.includes(k) || k.includes(p)) return v;
    }
    return "شیرینی و سوغات اصیل محلی";
  }

  const DAROL_LEVEL_SPECS = [
    { lvl: 1,  buildSec: 0,      coinsCap: 5000,     storageCap: 500,    hp: 2000,  builders: 0, reqCoins: 0,       reqWood: 0,     reqBrick: 0,     visual: "بنای اولیه ارگ با حصار کاه‌گلی، سردر قوسی، ۴ دروازه با نگهبان و ۴ برج پرچم‌دار", feature: "باز شدن دیوان کدخدا و کاروان‌سرا" },
    { lvl: 2,  buildSec: 120,    coinsCap: 15000,    storageCap: 1200,   hp: 3200,  builders: 0, reqCoins: 2500,    reqWood: 80,    reqBrick: 100,   visual: "آبادانی چهارباغ حیاط و کاشت سروهای کهن در چهار باغچه", feature: "افزایش سقف خزانه و انبار برای شروع ساخت خانه‌ها" },
    { lvl: 3,  buildSec: 300,    coinsCap: 35000,    storageCap: 2500,   hp: 4800,  builders: 0, reqCoins: 8000,    reqWood: 200,   reqBrick: 260,   visual: "تقویت دیوارهای حصار ارگ", feature: "تقویت استحکام دفاعی و باز شدن ظرفیت نیروی دوم دیوان" },
    { lvl: 4,  buildSec: 900,    coinsCap: 75000,    storageCap: 5000,   hp: 6800,  builders: 0, reqCoins: 20000,   reqWood: 450,   reqBrick: 600,   visual: "کاشی‌کاری فیروزه‌ای بر سردر قوسی دروازه‌ها و ساخت طبقه دوم عمارت", feature: "افزایش ظرفیت خزانه، انبار و شکوه ارگ" },
    { lvl: 5,  buildSec: 1800,   coinsCap: 150000,   storageCap: 10000,  hp: 9500,  builders: 0, reqCoins: 45000,   reqWood: 900,   reqBrick: 1200,  visual: "تکمیل تالار طبقه دوم با پنجره‌های ارسی", feature: "افزایش درآمد مالیاتی و اعتبار آبادی در تجارت" },
    { lvl: 6,  buildSec: 3600,   coinsCap: 300000,   storageCap: 20000,  hp: 13000, builders: 0, reqCoins: 90000,   reqWood: 1800,  reqBrick: 2400,  visual: "افزایش ارتفاع حصار و شکوه بنا", feature: "افزایش رضایت عمومی و ظرفیت ذخیره‌سازی انبار" },
    { lvl: 7,  buildSec: 7200,   coinsCap: 550000,   storageCap: 35000,  hp: 17500, builders: 0, reqCoins: 180000,  reqWood: 3200,  reqBrick: 4500,  visual: "افروختن مشعل‌های نگهبانی روی ۴ برج گوشه و افزایش ارتفاع برج‌ها", feature: "افزایش شکوه و امنیت مرکز حکومت" },
    { lvl: 8,  buildSec: 14400,  coinsCap: 950000,   storageCap: 55000,  hp: 23000, builders: 0, reqCoins: 350000,  reqWood: 5500,  reqBrick: 7500,  visual: "برافراشتن گنبد فیروزه‌ای بر فراز عمارت", feature: "افزایش چشمگیر شکوه و جذب کاروان‌های راه دور" },
    { lvl: 9,  buildSec: 28800,  coinsCap: 1600000,  storageCap: 85000,  hp: 29000, builders: 0, reqCoins: 650000,  reqWood: 9000,  reqBrick: 12000, visual: "گسترش تالار شاه‌نشین بالا", feature: "گسترش ظرفیت تجارت کلان و بازارچه محلی" },
    { lvl: 10, buildSec: 43200,  coinsCap: 2600000,  storageCap: 130000, hp: 36000, builders: 1, reqCoins: 1100000, reqWood: 15000, reqBrick: 20000, visual: "تاج طلایی برج‌ها، قاب طلایی سردر و افزایش ارتفاع حصار", feature: "+۱ بنای جدید برای ساخت‌وساز هم‌زمان" },
    { lvl: 11, buildSec: 64800,  coinsCap: 4000000,  storageCap: 185000, hp: 43000, builders: 1, reqCoins: 1800000, reqWood: 22000, reqBrick: 30000, visual: "تزئینات حوض هشت‌ضلعی وسط حیاط چهارباغ", feature: "افزایش پایدار رضایت اهالی و رونق محله‌ها" },
    { lvl: 12, buildSec: 86400,  coinsCap: 6000000,  storageCap: 250000, hp: 50000, builders: 1, reqCoins: 2800000, reqWood: 32000, reqBrick: 44000, visual: "زرین شدن ۶ ستون ایوان و سنگ‌فرش روشن حیاط", feature: "کاهش هزینه‌های تجارت و افزایش ظرفیت خزانه" },
    { lvl: 13, buildSec: 129600, coinsCap: 8500000,  storageCap: 330000, hp: 56000, builders: 1, reqCoins: 4200000, reqWood: 46000, reqBrick: 62000, visual: "تبدیل گنبد به گنبد زرین", feature: "بالاترین سطح شکوه حکومتی" },
    { lvl: 14, buildSec: 172800, coinsCap: 11500000, storageCap: 410000, hp: 61000, builders: 1, reqCoins: 6500000, reqWood: 65000, reqBrick: 88000, visual: "تزئینات زرین حصار و عمارت", feature: "بالاترین سطح امنیت و اعتبار در میان آبادی‌ها" },
    { lvl: 15, buildSec: 259200, coinsCap: 15000000, storageCap: 500000, hp: 65000, builders: 2, reqCoins: 9500000, reqWood: 90000, reqBrick: 120000, visual: "شکوه نهایی ارگ دارالحکومه با سنگ‌فرش روشن", feature: "+۱ بنای نهایی (سقف ۶ بنا) و تکمیل ارگ" }
  ];

  const PLAZA_LEVEL_SPECS = [
    { lvl: 1, buildSec: 12, hp: 1500, reqCoins: 0,    reqWood: 0,   reqBrick: 0,   visual: "میدان دایره‌ای خشت و سنگ با حوض مرکزی، ۴ ورودی پله‌دار، نیمکت و باغچه", feature: "مرکزیت آبادی، تقسیم جاده اصلی به دو مسیر و باز شدن دارالحکومه" },
    { lvl: 2, buildSec: 45, hp: 2600, reqCoins: 1800, reqWood: 120, reqBrick: 180, visual: "افزودن فواره فیروزه‌ای حوض، فانوس‌های ورودی و درختان سرو بیشتر", feature: "افزایش رضایت عمومی اهالی و شکوه ورودی آبادی" },
    { lvl: 3, buildSec: 90, hp: 4200, reqCoins: 4500, reqWood: 280, reqBrick: 420, visual: "سنگ‌فرش روشن، تاج زرین فواره و محوطه‌سازی کامل میدان مرکزی", feature: "بالاترین سطح زیبایی و جذابیت برای کاروان‌های عبوری" }
  ];

  const SMALL_PLAZA_SPECS = [
    { lvl: 1, buildSec: 30, hp: 700,  reqCoins: 250,  reqWood: 30,  reqBrick: 50,  visual: "میدان کوچک دایره‌ای با حوضچه وسط، باغچه و نیمکت", feature: "زیباسازی محله‌ها و افزایش رضایت خانه‌های اطراف" },
    { lvl: 2, buildSec: 35, hp: 1200, reqCoins: 800,  reqWood: 80,  reqBrick: 120, visual: "حوضچه فیروزه‌ای با فواره مرکزی و سروهای بلندتر", feature: "رونق بیشتر محله" },
    { lvl: 3, buildSec: 65, hp: 1800, reqCoins: 1900, reqWood: 160, reqBrick: 240, visual: "سنگ‌فرش روشن، تاج زرین فواره و چراغ‌های شبانه", feature: "حداکثر رضایت محیطی در محله" }
  ];

  const MOSQUE_LEVEL_SPECS = [
    { lvl: 1, buildSec: 480, hp: 2400, reqCoins: 1200, reqWood: 180, reqBrick: 280, visual: "مسجد جامع کاه‌گلی با سردر قوسی، صحن، حوض وضو، شبستان و دو مناره بلند", feature: "افزایش چشمگیر رضایت مردم و پخش اذان در آبادی" },
    { lvl: 2, buildSec: 1800, hp: 3800, reqCoins: 3500, reqWood: 380, reqBrick: 550, visual: "کاشی‌کاری فیروزه‌ای گنبد، سردر ورودی و افزودن باغچه‌های صحن", feature: "افزایش شکوه معنوی و اعتبار آبادی" },
    { lvl: 3, buildSec: 5400, hp: 5600, reqCoins: 7500, reqWood: 720, reqBrick: 980, visual: "تاج زرین گنبد، فانوس‌های شبانه دور حوض و فواره صحن", feature: "بالاترین سطح آرامش و رضایت عمومی" }
  ];

  const WELL_LEVEL_SPECS = [
    { lvl: 1, buildSec: 30, hp: 450,  radiusLabel: "محله کوچک",   reqCoins: 120,  reqWood: 25,  reqBrick: 30,  visual: "چاه آب سنتی سنگی با چرخ‌چاه و سطل چوبی", feature: "تأمین آب برای خانه‌های مجاور در شعاع پوشش" },
    { lvl: 2, buildSec: 30, hp: 800,  radiusLabel: "محله متوسط",  reqCoins: 450,  reqWood: 60,  reqBrick: 80,  visual: "افزودن سایه‌بان کاه‌گلی و کوزه‌های سفالی کنار چاه", feature: "دو برابر شدن شعاع پوشش آب‌رسانی در محله" },
    { lvl: 3, buildSec: 60, hp: 1200, radiusLabel: "محله گسترده", reqCoins: 1100, reqWood: 120, reqBrick: 160, visual: "دورچینی فیروزه‌ای، تاج طلایی و فانوس شبانه", feature: "حداکثر شعاع پوشش آب‌رسانی برای کل محله" }
  ];

  const AB_ANBAR_SPECS = [
    { lvl: 1, buildSec: 90,  hp: 1200, waterCapAdd: 150, radiusLabel: "محله بزرگ (فعال در خشکسالی)", reqCoins: 450,  reqWood: 70,  reqBrick: 120, visual: "آب‌انبار سنتی با گنبد تخم‌مرغی، سردر طاق‌دار پاشیر، سنگاب و ۲ بادگیر", feature: "ذخیره آب خنک و تأمین پایدار آب محله حتی هنگام خشکسالی" },
    { lvl: 2, buildSec: 60,  hp: 2100, waterCapAdd: 350, radiusLabel: "چند محله (فعال در خشکسالی)",  reqCoins: 1400, reqWood: 160, reqBrick: 280, visual: "افزودن ۴ بادگیر بلند با کتیبه فیروزه‌ای و طوقه کاشی‌کاری", feature: "گسترش چشمگیر شعاع آب‌رسانی و ظرفیت ذخیره آب" },
    { lvl: 3, buildSec: 120, hp: 3200, waterCapAdd: 700, radiusLabel: "بخش وسیعی از آبادی",         reqCoins: 3400, reqWood: 320, reqBrick: 560, visual: "گنبد آجری فاخر، تاج زرین بادگیرها و سردر طلایی پاشیر", feature: "حداکثر ظرفیت ذخیره آب و مصونیت محله‌ها در برابر خشکسالی" }
  ];

  const WINDCATCHER_SPECS = [
    { lvl: 1, buildSec: 30, hp: 650,  radiusLabel: "محله کوچک",   reqCoins: 280,  reqWood: 40,  reqBrick: 65,  visual: "بادگیر چهارطرفه کاه‌گلی اصیل با چوب‌بست‌های سنتی، دهانه‌های عمودی و حوضچه سرداب", feature: "تهویه طبیعی و خنک کردن فضای خانه‌های اطراف" },
    { lvl: 2, buildSec: 45, hp: 1150, radiusLabel: "محله متوسط",  reqCoins: 950,  reqWood: 105, reqBrick: 170, visual: "برج بلند آجری سبک کاشان با تالار پنجره ارسی، کاشی فیروزه‌ای و دهانه‌های متعدد", feature: "گسترش چشمگیر شعاع خنک‌سازی و افزایش رضایت محله" },
    { lvl: 3, buildSec: 95, hp: 1850, radiusLabel: "محله گسترده", reqCoins: 2400, reqWood: 220, reqBrick: 360, visual: "بادگیر باشکوه هشت‌وجهی دوطبقه (الهام‌گرفته از باغ دولت‌آباد یزد) با گنبدک فیروزه‌ای و فانوس‌ها", feature: "بالاترین قدرت تهویه و شکوه معماری ایرانی در آبادی" }
  ];

  const THRESHING_FLOOR_SPECS = [
    { lvl: 1, buildSec: 60, hp: 700,  speedLabel: "سرعت پایه (۱ کارگر)",      reqCoins: 240,  reqWood: 45,  reqBrick: 40,  visual: "کف دایره‌ای کوبیده و صاف با دیوارک خشتی و چوم چرخان خرمن‌کوب", feature: "جداسازی دانه از خوشه برای غلات و پنبه" },
    { lvl: 2, buildSec: 45, hp: 1250, speedLabel: "۳۵٪ سریع‌تر (تا ۲ کارگر)", reqCoins: 820,  reqWood: 115, reqBrick: 110, visual: "افزودن سایه‌بان کاه‌گلی، دورچینی سنگی و انبار غله", feature: "افزایش سرعت خرمن‌کوبی و ظرفیت استخدام کارگر دوم" },
    { lvl: 3, buildSec: 90, hp: 2000, speedLabel: "۸۰٪ سریع‌تر (تا ۳ کارگر)", reqCoins: 2100, reqWood: 240, reqBrick: 260, visual: "چوم دوطرفه، انبارک طاق‌دار آجری با تزئین فیروزه‌ای و تاج طلایی", feature: "حداکثر سرعت جداسازی دانه و ظرفیت ۳ کارگر خرمن‌کوب" }
  ];

  const FARM_LEVEL_SPECS = [
    { lvl: 1, buildSec: 0,  hp: 500,  yieldLabel: "بازده پایه (۱ کشاورز)",        reqCoins: 0,    reqWood: 0,   reqBrick: 0,   visual: "زمین شخم‌خورده با مرزبندی خاکی و مترسک چوبی سنتی", feature: "کشت محصولات متناسب با اقلیم و قابلیت نصب جوی آبیاری" },
    { lvl: 2, buildSec: 35, hp: 900,  yieldLabel: "+۲۵٪ محصول و سرعت (۲ کشاورز)", reqCoins: 650,  reqWood: 90,  reqBrick: 90,  visual: "مرزبندی سنگی مستحکم، تیرک‌های گوشه و قفسه ابزار کشاورزی", feature: "افزایش محصول برداشت‌شده و ظرفیت استخدام کشاورز دوم" },
    { lvl: 3, buildSec: 75, hp: 1500, yieldLabel: "+۵۵٪ محصول و سرعت (۳ کشاورز)", reqCoins: 1750, reqWood: 210, reqBrick: 220, visual: "مرزبندی آجری، اتاقک نگهبان مزرعه و دریچه‌های فیروزه‌ای آبیاری", feature: "حداکثر بهره‌وری زمین و ظرفیت استخدام ۳ کشاورز" }
  ];

  const WAREHOUSE_SPECS = [
    { lvl: 1, buildSec: 60,  hp: 1100, storageAdd: 400,  reqCoins: 350,  reqWood: 85,  reqBrick: 90,  visual: "انبار مستحکم سنگی-کاه‌گلی با سقف سه‌طاق آهنگ، سایه‌بان چوبی و بارانداز", feature: "افزایش سقف ذخیره‌سازی انبار به میزان ۴۰۰ واحد" },
    { lvl: 2, buildSec: 55,  hp: 1900, storageAdd: 1000, reqCoins: 1200, reqWood: 210, reqBrick: 240, visual: "افزایش ارتفاع تالار، نورگیرهای فیروزه‌ای و اتاقک سرانباردار روی بام", feature: "افزایش سقف ذخیره‌سازی انبار به میزان ۱٬۰۰۰ واحد" },
    { lvl: 3, buildSec: 110, hp: 2900, storageAdd: 2200, reqCoins: 3000, reqWood: 420, reqBrick: 480, visual: "سردر طلایی، تاج‌های زرین و بیشترین ظرفیت بارانداز", feature: "افزایش سقف ذخیره‌سازی انبار به میزان ۲٬۲۰۰ واحد" }
  ];

  const QANAT_MOTHER_WELL_SPECS = [
    { lvl: 1, buildSec: 120, hp: 800,  reqCoins: 300,  reqWood: 50,  reqBrick: 60,  visual: "مادرچاه سنگی-کاه‌گلی در کوهپایه با چرخ‌چاه بزرگ مقنی‌ها و دلو", feature: "آغاز حفر رشته قنات از سفره‌های زیرزمینی کوهپایه" },
    { lvl: 2, buildSec: 45, hp: 1300, reqCoins: 900,  reqWood: 120, reqBrick: 150, visual: "طوقه آجری تقویت‌شده و سایه‌بان کاه‌گلی روی چرخ‌چاه", feature: "افزایش دبی و پایداری آب قنات" },
    { lvl: 3, buildSec: 90, hp: 2000, reqCoins: 2200, reqWood: 240, reqBrick: 300, visual: "مادرچاه عمیق و مستحکم با فانوس نگهبانی شبانه", feature: "حداکثر آبدهی سفره زیرزمینی" }
  ];

  const QANAT_OUTLET_SPECS = [
    { lvl: 1, buildSec: 0,  hp: 500,  reqCoins: 180,  reqWood: 25,  reqBrick: 45,  visual: "دهانه سنگی جمع‌وجور روی مسیر راه با آب جاری و پل چوبی قابل تردد", feature: "خروج آب قنات روی سطح برای تغذیه شبکه جوی‌های آبادی" },
    { lvl: 2, buildSec: 25, hp: 900,  reqCoins: 600,  reqWood: 70,  reqBrick: 110, visual: "سنگ‌چینی آجری تقویت‌شده دهانه با ستونک‌های سنگی", feature: "افزایش فشار آب در جوی‌های متصل" },
    { lvl: 3, buildSec: 50, hp: 1400, reqCoins: 1500, reqWood: 140, reqBrick: 220, visual: "مظهر قنات کاشی‌کاری‌شده فیروزه‌ای با تاج طلایی", feature: "حداکثر بهره‌وری شبکه آبرسانی قنات" }
  ];

  const HOUSE_LEVEL_SPECS = [
    { lvl: 1, buildSec: 30, popCap: 6,  hp: 400,  reqCoins: 150,  reqWood: 25,  reqBrick: 35,  visual: "خانه خشتی یک‌طبقه کاه‌گلی با حیاط، در چوبی و گنبد گلی", feature: "افزایش ظرفیت سکونت آبادی به میزان ۶ نفر" },
    { lvl: 2, buildSec: 45, popCap: 12, hp: 750,  reqCoins: 650,  reqWood: 80,  reqBrick: 110, visual: "افزودن ایوان کاه‌گلی، حوضچه فیروزه‌ای و دو باغچه در حیاط", feature: "افزایش ظرفیت سکونت به ۱۲ نفر و بالا رفتن رضایت محله" },
    { lvl: 3, buildSec: 90, popCap: 20, hp: 1200, reqCoins: 1800, reqWood: 190, reqBrick: 260, visual: "ساخت بالاخانه (طبقه دوم) و بادگیر سنتی روی پشت‌بام", feature: "حداکثر ظرفیت سکونت (۲۰ نفر) و افزایش درآمد مالیاتی" }
  ];

  const NOBLE_HOUSE_SPECS = [
    { lvl: 1, buildSec: 1800, popCap: 14, hp: 900,  reqCoins: 3000, reqWood: 450, reqBrick: 700, visual: "عمارت اعیانی سنگی و آجری با سردر فیروزه‌ای، ایوان ستون‌دار و حوض", feature: "افزایش ظرفیت سکونت به ۱۴ نفر و مالیات بالاتر" },
    { lvl: 2, buildSec: 2700, popCap: 26, hp: 1600, reqCoins: 2200, reqWood: 240, reqBrick: 340, visual: "ستون‌های زرین ایوان و سروهای بلند حیاط", feature: "افزایش ظرفیت سکونت به ۲۶ نفر و رونق محله" },
    { lvl: 3, buildSec: 3600, popCap: 42, hp: 2600, reqCoins: 5500, reqWood: 520, reqBrick: 720, visual: "ساخت طبقه دوم شاه‌نشین با گنبد فیروزه‌ای", feature: "حداکثر ظرفیت سکونت (۴۲ نفر) و بالاترین درآمد مالیاتی" }
  ];

  // ۵ سازه جدید
  const BUILDERS_HALL_SPECS = [
    { lvl: 1, buildSec: 90,   hp: 850,  buildersAdd: 1, reqCoins: 350,  reqWood: 60,  reqBrick: 70,  visual: "کارگاه چوبی-خشتی استادکاران با داربست، الوار و ابزار بنایی", feature: "+۱ بنای هم‌زمان برای ساخت‌وساز" },
    { lvl: 2, buildSec: 300,  hp: 1450, buildersAdd: 2, reqCoins: 1200, reqWood: 160, reqBrick: 190, visual: "سقف کاشی فیروزه‌ای، انبار ابزار و داربست‌های تقویت‌شده", feature: "+۲ بنای هم‌زمان (۱ بنای جدید)" },
    { lvl: 3, buildSec: 900,  hp: 2300, buildersAdd: 3, reqCoins: 2900, reqWood: 340, reqBrick: 410, visual: "کارگاه سنگی-آجری باشکوه با سردر طلایی و پرچم استادکاران", feature: "+۳ بنای هم‌زمان (حداکثر ظرفیت سرای بناها)" }
  ];

  const DARUGHEH_SPECS = [
    { lvl: 1, buildSec: 300,  hp: 2200, securityLabel: "امنیت محله (+۸٪ رضایت)",   reqCoins: 850,  reqWood: 110, reqBrick: 160, visual: "حیاط انتظامی، سردر مستحکم، ۲ برج دیده‌بانی و پرچم داروغه", feature: "برقراری نظم محله‌ها و افزایش امنیت و رضایت اهالی" },
    { lvl: 2, buildSec: 1200, hp: 3600, securityLabel: "امنیت گسترده (+۱۴٪ رضایت)", reqCoins: 2400, reqWood: 260, reqBrick: 380, visual: "دیوارهای کنگره‌دار، سردر فیروزه‌ای و برجک‌های تقویت‌شده", feature: "پوشش امنیتی چند محله و جلوگیری از ناآرامی" },
    { lvl: 3, buildSec: 3600, hp: 5400, securityLabel: "امنیت کامل (+۲۰٪ رضایت)",   reqCoins: 5600, reqWood: 540, reqBrick: 760, visual: "تاج‌های زرین برج‌ها و حصار بلند انتظامی", feature: "بالاترین سطح نظم، امنیت و آرامش در آبادی" }
  ];

  const FORTRESS_SPECS = [
    { lvl: 1, buildSec: 480,  hp: 5500, defenseLabel: "پناهگاه ۸۰ نفر",  reqCoins: 1800, reqWood: 240, reqBrick: 380, visual: "دژ سنگی مستحکم با ۴ برج گوشه، دیوار کنگره‌دار و ارگ مرکزی", feature: "پناهگاه امن مردم هنگام خطر و دفاع پایه آبادی" },
    { lvl: 2, buildSec: 2700, hp: 9200, defenseLabel: "پناهگاه ۱۸۰ نفر", reqCoins: 4800, reqWood: 520, reqBrick: 820, visual: "افزایش ارتفاع باروها، برج‌های بلندتر و تقویت دروازه", feature: "افزایش چشمگیر استحکام دفاعی و ظرفیت پناهگاه" },
    { lvl: 3, buildSec: 7200, hp: 14500, defenseLabel: "پناهگاه ۳۵۰ نفر", reqCoins: 11000, reqWood: 1100, reqBrick: 1650, visual: "قلعه باشکوه با کلاهک‌های زرین برج‌ها و ارگ بلند پرچم‌دار", feature: "بالاترین استحکام دفاعی و مصونیت کامل اهالی آبادی" }
  ];

  const CARAVANSERAI_SPECS = [
    { lvl: 1, buildSec: 360,  hp: 2600, tradeLabel: "+۱۵٪ سود تجارت", reqCoins: 1500, reqWood: 220, reqBrick: 320, visual: "کاروانسرای چهارایوانی با حجره‌های دور صحن و شترهای کاروان", feature: "اسکان کاروان‌های عبوری و افزایش درآمد سکه از تجارت" },
    { lvl: 2, buildSec: 1800, hp: 4200, tradeLabel: "+۳۰٪ سود تجارت", reqCoins: 4200, reqWood: 480, reqBrick: 680, visual: "افزودن حوض فیروزه‌ای وسط صحن، سردر کاشی‌کاری و کاروان‌های بیشتر", feature: "جذب کاروان‌های راه دور و رونق بازارچه آبادی" },
    { lvl: 3, buildSec: 5400, hp: 6400, tradeLabel: "+۵۰٪ سود تجارت", reqCoins: 9200, reqWood: 950, reqBrick: 1350, visual: "کاروانسرای شاهی با سردر بلند، پرچم طلایی و ظرفیت کامل حجره‌ها", feature: "بالاترین سود تجاری و اعتبار آبادی در مسیر جاده ابریشم" }
  ];

  const CHAPAR_SPECS = [
    { lvl: 1, buildSec: 240,  hp: 1400, speedLabel: "+۲۰٪ سرعت پیک و کاروان", reqCoins: 750,  reqWood: 110, reqBrick: 130, visual: "ساختمان چاپارخانه با اصطبل مسقف، اسب‌های تازه‌نفس و شتر چاپار", feature: "تعویض اسب پیک‌های حکومتی و تسریع ارتباط با همسایگان" },
    { lvl: 2, buildSec: 900,  hp: 2300, speedLabel: "+۴۰٪ سرعت پیک و کاروان", reqCoins: 2100, reqWood: 240, reqBrick: 310, visual: "گسترش اصطبل و تقویت ساختمان اصلی چاپارخانه", feature: "سرعت بالاتر اعزام کاروان‌ها و دریافت اخبار" },
    { lvl: 3, buildSec: 2700, hp: 3500, speedLabel: "+۶۵٪ سرعت پیک و کاروان", reqCoins: 4900, reqWood: 480, reqBrick: 620, visual: "چاپارخانه شاهی با تزئینات طلایی و پرچم پیک حکومتی", feature: "سریع‌ترین شبکه پستی و تجاری در منطقه" }
  ];

  const REGIONAL_TRADE_CITIES = [
    { id: "city_khorasan", name: "نیشابور و خراسان", specialty: "زعفران، گندم و فیروزه" },
    { id: "city_north", name: "رشت و گیلان", specialty: "برنج، چای و ابریشم" },
    { id: "city_south_sea", name: "بوشهر و خوزستان", specialty: "خرما، نیشکر و نفت" },
    { id: "city_center", name: "یزد، کرمان و اصفهان", specialty: "پسته، انار و سفال" },
    { id: "city_west", name: "تبریز و همدان", specialty: "انگور، گردو و سیب کوهستانی" }
  ];

  const CARAVAN_ORDER_OPTIONS = [
    { id: "ord_wood_50", label: "سفارش ۵۰ واحد چوب و الوار" },
    { id: "ord_brick_50", label: "سفارش ۵۰ واحد خشت و آجر" },
    { id: "ord_food_60", label: "سفارش ۶۰ واحد گندم و نان" },
    { id: "ord_oil_40", label: "سفارش ۴۰ بشکه نفت" }
  ];

  const PETITION_TEMPLATES = [
    { author: "🥖 استاد باقر (نانوای محله)", text: "«کدخدا به سلامت باد! اگر در مزارع گندم بکاریم و بافه‌ها را به خرمنگاه بفرستیم، نان کل آبادی تأمین می‌شود.»" },
    { author: "💧 کربلایی یونس (قنات‌دار آبادی)", text: "«کدخدا جان، برای آبیاری مزارع اول جوی آب را از رودخانه یا مظهر قنات تا کنار کشتزار بیاورید و سپس جوی آبیاری مزرعه را فعال کنید.»" },
    { author: "🔨 استاد مرتضی (معمار سرای بناها)", text: "«با ساخت سرای بناها و ارتقای آن، می‌توانیم چند سازه را هم‌زمان و بسیار سریع‌تر بسازیم!»" }
  ];

  const BUILD_TIME_BY_TYPE = {
    // 10.1 پایه
    central_plaza: 0, darol_hokomeh: 0, mosque: 480, house: 30, water_well: 30, farm: 0,
    warehouse: 60, windcatcher: 30, small_plaza: 30, saqakhaneh: 20, dokan: 30, woodcutter: 40, fishery: 40,
    // 10.2 تولیدی و خدماتی
    threshing_floor: 60, ab_anbar: 90, bakery: 60, blacksmith: 90, hay_barn: 60, granary: 60,
    pigeon_tower: 60, coop: 90, livestock_pen: 90, stable: 90, small_mosque: 120, bathhouse: 240,
    zurkhaneh: 300, maktab: 180, chaykhaneh: 180, hosseiniyeh: 360, windmill: 180, watermill: 240,
    darugheh: 300, fortress: 480, caravanserai: 360, chapar: 240, bazaar: 300, yakhchal: 180,
    darolshafa: 240, library: 180, watchtower: 90,
    // 10.3 کارگاه‌های صنعتی
    tileworks: 900, weaving_workshop: 600, silk_farm: 900, silk_reeling: 900, dyehouse: 720,
    rosewater_workshop: 900, carpet_workshop: 1200, handicrafts_workshop: 720, souvenir_workshop: 600,
    coppersmith: 600, pottery: 600, felt_workshop: 600, woodturning: 600, saddlery: 600,
    basketry: 600, tannery: 600, soap_workshop: 600, candle_workshop: 600, lime_kiln: 720,
    harness_workshop: 600, brickworks: 600, stone_quarry: 600,
    // 10.4 اداری، تجاری و رفاهی
    mint: 1500, treasury_house: 1800, divan_house: 900, court_house: 720, tax_office: 600,
    post_office: 600, gov_guesthouse: 900, timcheh: 1500, observatory: 1200, persian_garden: 1800,
    pleasure_garden: 1200, wrestling_arena: 1200, horse_racing: 1800, naqqalkhaneh: 900,
    royal_menagerie: 1800, cemetery: 60, ghassalkhaneh: 60, kababi: 600, noble_house: 1800,
    oil_refinery: 900, oil_storage: 600
  };

  const BUILDING_L1_COSTS = {
    central_plaza:        { coins: 0,    wood: 0,   brick: 0 },
    darol_hokomeh:        { coins: 0,    wood: 0,   brick: 0 },
    mosque:               { coins: 1200, wood: 180, brick: 280 },
    house:                { coins: 150,  wood: 25,  brick: 35 },
    water_well:           { coins: 120,  wood: 25,  brick: 30 },
    farm:                 { coins: 100,  wood: 0,   brick: 0 },
    warehouse:            { coins: 350,  wood: 85,  brick: 90 },
    windcatcher:          { coins: 280,  wood: 40,  brick: 65 },
    small_plaza:          { coins: 250,  wood: 30,  brick: 50 },
    saqakhaneh:           { coins: 80,   wood: 15,  brick: 20 },
    dokan:                { coins: 120,  wood: 20,  brick: 30 },
    woodcutter:           { coins: 150,  wood: 20,  brick: 10 },
    fishery:              { coins: 180,  wood: 30,  brick: 20 },
    threshing_floor:      { coins: 240,  wood: 45,  brick: 40 },
    ab_anbar:             { coins: 450,  wood: 70,  brick: 120 },
    bakery:               { coins: 400,  wood: 60,  brick: 90 },
    blacksmith:           { coins: 500,  wood: 70,  brick: 110 },
    hay_barn:             { coins: 250,  wood: 40,  brick: 30 },
    granary:              { coins: 300,  wood: 50,  brick: 60 },
    pigeon_tower:         { coins: 200,  wood: 30,  brick: 40 },
    coop:                 { coins: 300,  wood: 40,  brick: 50 },
    livestock_pen:        { coins: 500,  wood: 80,  brick: 90 },
    stable:               { coins: 450,  wood: 70,  brick: 80 },
    small_mosque:         { coins: 700,  wood: 100, brick: 150 },
    bathhouse:            { coins: 800,  wood: 120, brick: 200 },
    zurkhaneh:            { coins: 900,  wood: 120, brick: 180 },
    maktab:               { coins: 600,  wood: 80,  brick: 120 },
    chaykhaneh:           { coins: 500,  wood: 70,  brick: 100 },
    hosseiniyeh:          { coins: 1100, wood: 150, brick: 220 },
    windmill:             { coins: 450,  wood: 70,  brick: 60 },
    watermill:            { coins: 500,  wood: 80,  brick: 80 },
    darugheh:             { coins: 850,  wood: 110, brick: 160 },
    fortress:             { coins: 1800, wood: 240, brick: 380 },
    caravanserai:         { coins: 1500, wood: 220, brick: 320 },
    chapar:               { coins: 750,  wood: 110, brick: 130 },
    bazaar:               { coins: 900,  wood: 120, brick: 200 },
    yakhchal:             { coins: 400,  wood: 60,  brick: 90 },
    darolshafa:           { coins: 700,  wood: 100, brick: 140 },
    library:              { coins: 650,  wood: 90,  brick: 130 },
    builders_hall:        { coins: 350,  wood: 60,  brick: 70 },
    qanat_mother_well:    { coins: 300,  wood: 50,  brick: 60 },
    qanat_outlet:         { coins: 180,  wood: 25,  brick: 45 },
    tileworks:            { coins: 400,  wood: 60,  brick: 90 },
    weaving_workshop:     { coins: 350,  wood: 50,  brick: 80 },
    silk_farm:            { coins: 450,  wood: 60,  brick: 80 },
    silk_reeling:         { coins: 500,  wood: 70,  brick: 90 },
    dyehouse:             { coins: 450,  wood: 60,  brick: 100 },
    rosewater_workshop:   { coins: 550,  wood: 80,  brick: 110 },
    carpet_workshop:      { coins: 800,  wood: 110, brick: 160 },
    handicrafts_workshop: { coins: 600,  wood: 80,  brick: 120 },
    souvenir_workshop:    { coins: 400,  wood: 50,  brick: 80 },
    coppersmith:          { coins: 350,  wood: 50,  brick: 80 },
    pottery:              { coins: 300,  wood: 40,  brick: 70 },
    felt_workshop:        { coins: 300,  wood: 40,  brick: 60 },
    woodturning:          { coins: 350,  wood: 50,  brick: 60 },
    saddlery:             { coins: 400,  wood: 60,  brick: 80 },
    basketry:             { coins: 250,  wood: 30,  brick: 50 },
    tannery:              { coins: 350,  wood: 40,  brick: 80 },
    soap_workshop:        { coins: 300,  wood: 40,  brick: 60 },
    candle_workshop:      { coins: 250,  wood: 30,  brick: 50 },
    lime_kiln:            { coins: 400,  wood: 50,  brick: 80 },
    harness_workshop:     { coins: 300,  wood: 40,  brick: 60 },
    brickworks:           { coins: 300,  wood: 40,  brick: 60 },
    stone_quarry:         { coins: 400,  wood: 60,  brick: 80 },
    mint:                 { coins: 1200, wood: 160, brick: 250 },
    treasury_house:       { coins: 1400, wood: 200, brick: 300 },
    divan_house:          { coins: 900,  wood: 120, brick: 180 },
    court_house:          { coins: 800,  wood: 110, brick: 160 },
    tax_office:           { coins: 750,  wood: 100, brick: 150 },
    post_office:          { coins: 600,  wood: 80,  brick: 120 },
    gov_guesthouse:       { coins: 1000, wood: 140, brick: 200 },
    timcheh:              { coins: 1300, wood: 180, brick: 280 },
    observatory:          { coins: 1100, wood: 150, brick: 220 },
    persian_garden:       { coins: 1800, wood: 240, brick: 360 },
    pleasure_garden:      { coins: 1200, wood: 160, brick: 240 },
    wrestling_arena:      { coins: 1000, wood: 140, brick: 200 },
    horse_racing:         { coins: 2200, wood: 300, brick: 460 },
    naqqalkhaneh:         { coins: 800,  wood: 110, brick: 160 },
    royal_menagerie:      { coins: 2500, wood: 340, brick: 520 },
    cemetery:             { coins: 300,  wood: 40,  brick: 60 },
    ghassalkhaneh:        { coins: 250,  wood: 30,  brick: 50 },
    kababi:               { coins: 350,  wood: 50,  brick: 70 },
    noble_house:          { coins: 3000, wood: 450, brick: 700 },
    oil_refinery:         { coins: 900,  wood: 120, brick: 160 },
    oil_storage:          { coins: 500,  wood: 70,  brick: 100 },
    watchtower:           { coins: 420,  wood: 60,  brick: 110 },
    city_gate:            { coins: 1600, wood: 220, brick: 480 }
  };

  const TEST_FREE_BUILD = true;
  function trySpendL1Cost(type) {
    if (TEST_FREE_BUILD) return { ok: true };
    if (isTutorialActive() && (type === "central_plaza" || type === "darol_hokomeh" || type === "mosque")) return { ok: true };
    const cost = BUILDING_L1_COSTS[type];
    if (!cost || (!cost.coins && !cost.wood && !cost.brick)) return { ok: true };
    const eco = window.ABADINO_ECONOMY?.getState?.();
    if (!eco) return { ok: true };
    eco.storage = eco.storage || { wood: 0, brick: 0, food: 0 };
    const c = Number(eco.coins || 0), w = Number(eco.storage.wood || 0), b = Number(eco.storage.brick || 0);
    if (c < (cost.coins || 0) || w < (cost.wood || 0) || b < (cost.brick || 0)) {
      return { ok: false, reason: `منابع کافی نیست! نیاز: 🪙 ${fmtNum(cost.coins || 0)} • 🪵 ${fmtNum(cost.wood || 0)} • 🧱 ${fmtNum(cost.brick || 0)}` };
    }
    eco.coins = Math.max(0, c - (cost.coins || 0));
    eco.storage.wood = Math.max(0, w - (cost.wood || 0));
    eco.storage.brick = Math.max(0, b - (cost.brick || 0));
    window.ABADINO_ECONOMY?.save?.();
    return { ok: true };
  }

  function getTierBuildSec(type, fallback = 60) {
    return Object.prototype.hasOwnProperty.call(BUILD_TIME_BY_TYPE, type) ? BUILD_TIME_BY_TYPE[type] : fallback;
  }

  function formatDuration(sec) {
    const s = Math.max(0, Math.ceil(sec));
    if (s === 0) return "آنی";
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    if (h > 0) return m > 0 ? `${toFa(h)} ساعت و ${toFa(m)} دقیقه` : `${toFa(h)} ساعت`;
    if (m > 0) return r > 0 ? `${toFa(m)} دقیقه و ${toFa(r)} ثانیه` : `${toFa(m)} دقیقه`;
    return `${toFa(r)} ثانیه`;
  }

  function getIranianDateInfo() {
    const eco = window.ABADINO_ECONOMY;
    const dateStr = eco?.getDateString ? toFa(eco.getDateString()) : "۱ فروردین ۱۲۸۰";
    const season = eco?.getCurrentSeason ? eco.getCurrentSeason() : { icon: "🌸", name: "بهار", bonusLabel: "+۲۰٪" };
    return { formatted: dateStr, season, occasion: { title: `فصل ${season.icon || ""} ${season.name} (بونوس کشاورزی: ${season.bonusLabel || "۱.۰"})` } };
  }

  const SVG_ICONS = {
    starLevel: `<svg viewBox="0 0 44 44" style="filter:drop-shadow(0 3px 3px rgba(0,0,0,0.75));"><defs><linearGradient id="abStar3D" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f0f9ff"/><stop offset="38%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0369a1"/></linearGradient></defs><polygon points="22,4 28,15.5 41,17.5 31.5,26.8 33.8,39.8 22,33.5 10.2,39.8 12.5,26.8 3,17.5 16,15.5" fill="#075985" transform="translate(0,2.2)"/><polygon points="22,2 28,13.5 41,15.5 31.5,24.8 33.8,37.8 22,31.5 10.2,37.8 12.5,24.8 3,15.5 16,13.5" fill="url(#abStar3D)" stroke="#ffffff" stroke-width="2" stroke-linejoin="round"/><polygon points="22,6 25.5,14 18.5,14" fill="rgba(255,255,255,0.68)"/></svg>`,
    coin: `<svg viewBox="0 0 44 44" style="filter:drop-shadow(0 3px 3px rgba(0,0,0,0.75));"><defs><radialGradient id="abCoin3D" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#fefce8"/><stop offset="45%" stop-color="#facc15"/><stop offset="100%" stop-color="#a16207"/></radialGradient></defs><ellipse cx="22" cy="24.5" rx="17" ry="15.5" fill="#713f12"/><circle cx="22" cy="21" r="16.5" fill="url(#abCoin3D)" stroke="#fef08a" stroke-width="2.2"/><circle cx="22" cy="21" r="11.5" fill="none" stroke="#854d0e" stroke-width="1.8"/><ellipse cx="16" cy="14" rx="5" ry="2.5" transform="rotate(-25 16 14)" fill="rgba(255,255,255,0.68)"/></svg>`,
    waterDrop: `<svg viewBox="0 0 44 44" style="filter:drop-shadow(0 3px 3px rgba(0,0,0,0.75));"><defs><radialGradient id="abWat3D" cx="35%" cy="35%" r="70%"><stop offset="0%" stop-color="#f0f9ff"/><stop offset="45%" stop-color="#0ea5e9"/><stop offset="100%" stop-color="#0c4a6e"/></radialGradient></defs><path d="M22 4 C22 4 7 20 7 27.5 A15 15 0 0 0 37 27.5 C37 20 22 4 22 4 Z" fill="url(#abWat3D)" stroke="#e0f2fe" stroke-width="2"/><ellipse cx="16" cy="23" rx="3.2" ry="6" transform="rotate(18 16 23)" fill="rgba(255,255,255,0.62)"/></svg>`,
    oilDrop: `<svg viewBox="0 0 44 44" style="filter:drop-shadow(0 3px 3px rgba(0,0,0,0.75));"><defs><radialGradient id="abOil3D" cx="35%" cy="35%" r="70%"><stop offset="0%" stop-color="#a8a29e"/><stop offset="40%" stop-color="#292524"/><stop offset="100%" stop-color="#09090b"/></radialGradient></defs><path d="M22 4 C22 4 7.5 20 7.5 27.5 A14.5 14.5 0 0 0 36.5 27.5 C36.5 20 22 4 22 4 Z" fill="url(#abOil3D)" stroke="#d6d3d1" stroke-width="2"/><ellipse cx="16.5" cy="23" rx="2.8" ry="5.5" transform="rotate(18 16.5 23)" fill="rgba(255,255,255,0.42)"/></svg>`,
    warehouse: `<svg viewBox="0 0 44 44" style="filter:drop-shadow(0 3px 3px rgba(0,0,0,0.75));"><polygon points="22,4 38,12.5 22,21 6,12.5" fill="#fde68a" stroke="#78350f" stroke-width="1.5"/><polygon points="6,12.5 22,21 22,39 6,30.5" fill="#d97706" stroke="#78350f" stroke-width="1.5"/><polygon points="38,12.5 22,21 22,39 38,30.5" fill="#92400e" stroke="#451a03" stroke-width="1.5"/></svg>`,
    pop: `<svg viewBox="0 0 34 34" style="filter:drop-shadow(0 2px 2px rgba(0,0,0,0.7));"><defs><radialGradient id="abPopH" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#fef9c3"/><stop offset="100%" stop-color="#d97706"/></radialGradient></defs><circle cx="12" cy="11" r="5" fill="url(#abPopH)" stroke="#fffbeb" stroke-width="1.4"/><path d="M3.5 28 C3.5 20 20.5 20 20.5 28 Z" fill="#f59e0b" stroke="#fef3c7" stroke-width="1.5"/><circle cx="23" cy="13" r="4" fill="url(#abPopH)" stroke="#fffbeb" stroke-width="1.2"/><path d="M16.5 28 C16.5 21.5 29.5 21.5 29.5 28 Z" fill="#b45309" stroke="#fef3c7" stroke-width="1.3"/></svg>`,
    worker: `<svg viewBox="0 0 34 34" style="filter:drop-shadow(0 2px 2px rgba(0,0,0,0.7));"><g transform="rotate(-38 17 17)"><rect x="14.5" y="13" width="5" height="17" rx="2.4" fill="#d97706" stroke="#451a03" stroke-width="1.3"/><rect x="7" y="6" width="20" height="8.5" rx="3" fill="#e2e8f0" stroke="#ffffff" stroke-width="1.4"/><line x1="9" y1="8.5" x2="25" y2="8.5" stroke="#94a3b8" stroke-width="1.4"/></g></svg>`,
    happy: `<svg viewBox="0 0 34 34" style="filter:drop-shadow(0 2px 2px rgba(0,0,0,0.7));"><defs><radialGradient id="abHap3D" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#bbf7d0"/><stop offset="45%" stop-color="#22c55e"/><stop offset="100%" stop-color="#15803d"/></radialGradient></defs><circle cx="17" cy="17" r="13.5" fill="url(#abHap3D)" stroke="#f0fdf4" stroke-width="2"/><circle cx="12" cy="13.5" r="2" fill="#14532d"/><circle cx="22" cy="13.5" r="2" fill="#14532d"/><path d="M11 20 Q17 26 23 20" fill="none" stroke="#14532d" stroke-width="2.4" stroke-linecap="round"/></svg>`,
    calendar: `<svg viewBox="0 0 34 34" style="filter:drop-shadow(0 2px 2px rgba(0,0,0,0.7));"><rect x="4" y="7" width="26" height="22" rx="5" fill="#fef3c7" stroke="#78350f" stroke-width="1.8"/><rect x="4" y="7" width="26" height="7.5" rx="4" fill="#d97706"/><circle cx="11" cy="6" r="2" fill="#facc15"/><circle cx="23" cy="6" r="2" fill="#facc15"/><rect x="9" y="18" width="5" height="5" rx="1.2" fill="#b45309"/><rect x="19" y="18" width="5" height="5" rx="1.2" fill="#0ea5e9"/></svg>`,
    buildHammer: `<svg viewBox="0 0 36 36" style="width:22px;height:22px;filter:drop-shadow(0 2px 2px rgba(0,0,0,0.6));"><g transform="rotate(-36 18 18)"><rect x="15" y="13" width="6" height="20" rx="2.8" fill="#78350f" stroke="#fef3c7" stroke-width="1.2"/><path d="M6 6 H30 C32 6 32 14 29 15 H7 C4 14 4 6 6 6 Z" fill="#f8fafc" stroke="#475569" stroke-width="1.4"/></g></svg>`,
    drawerSettings: `<svg viewBox="0 0 28 28" width="18" height="18"><circle cx="14" cy="14" r="9.5" fill="none" stroke="#38bdf8" stroke-width="3.2" stroke-dasharray="4 2.5"/><circle cx="14" cy="14" r="4" fill="#bae6fd"/></svg>`,
    drawerWorkforce: `<svg viewBox="0 0 28 28" width="18" height="18"><circle cx="14" cy="9.5" r="4.5" fill="#e9d5ff"/><path d="M5.5 23.5 C5.5 16.5 22.5 16.5 22.5 23.5 Z" fill="#a855f7"/></svg>`,
    drawerDivan: `<svg viewBox="0 0 28 28" width="18" height="18"><rect x="6" y="4" width="16" height="20" rx="3" fill="#fde047" stroke="#92400e" stroke-width="1.6"/><line x1="9.5" y1="10" x2="18.5" y2="10" stroke="#78350f" stroke-width="2" stroke-linecap="round"/><line x1="9.5" y1="15" x2="18.5" y2="15" stroke="#78350f" stroke-width="2" stroke-linecap="round"/></svg>`,
    drawerCaravan: `<svg viewBox="0 0 28 28" width="18" height="18"><circle cx="14" cy="14" r="10" fill="#fb923c" stroke="#ffedd5" stroke-width="1.6"/><polygon points="14,7 19,14 14,21 9,14" fill="#fff7ed"/></svg>`,
    drawerVillages: `<svg viewBox="0 0 28 28" width="18" height="18"><polygon points="14,4 24,13 21,13 21,23 7,23 7,13 4,13" fill="#4ade80" stroke="#f0fdf4" stroke-width="1.5"/></svg>`,
    drawerReset: `<svg viewBox="0 0 28 28" width="18" height="18"><path d="M21 14 A7 7 0 1 1 18.5 8.5" fill="none" stroke="#f87171" stroke-width="2.6" stroke-linecap="round"/><polygon points="21,4 22,10.5 16,9.5" fill="#fca5a5"/></svg>`,
    crownLogo: `<svg viewBox="0 0 28 28" width="16" height="16"><path d="M4 21 L3 9 L9.5 14 L14 6 L18.5 14 L25 9 L24 21 Z" fill="#facc15" stroke="#fffbeb" stroke-width="1.4" stroke-linejoin="round"/></svg>`
  };

  function getZeroStartState() {
    return { level: 1, xp: 0, xpNext: 200, coins: 1500, coinsCap: 5000, water: 50, waterCap: 100, fuel: 0, fuelCap: 200, storage: { wood: 200, brick: 200, food: 50 }, storageCap: 500, population: 0, populationCap: 0, buildersTotal: 1, buildersBusy: 0, guards: 0, satisfaction: 75, taxRate: 10, seasonIndex: 0, buildings: [] };
  }

  function loadZeroLockFlag() { try { zeroStartLocked = localStorage.getItem("abadino_zero_lock_v1") !== "0"; } catch (e) { zeroStartLocked = true; } }
  function saveZeroLockFlag(locked) { zeroStartLocked = Boolean(locked); try { localStorage.setItem("abadino_zero_lock_v1", zeroStartLocked ? "1" : "0"); } catch (e) {} }
  function forceEconomyToZero(st) { if (st && typeof st === "object") Object.assign(st, getZeroStartState()); }
  function getPlacedBuildings() { if (window.ABADINO_VILLAGE_ENGINE?.getSavedBuildings) return window.ABADINO_VILLAGE_ENGINE.getSavedBuildings(); try { const l = JSON.parse(localStorage.getItem("abadino_placed_buildings_v1") || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function getNonRoadPlacedBuildings() { if (window.ABADINO_VILLAGE_ENGINE?.getNonRoadBuildings) return window.ABADINO_VILLAGE_ENGINE.getNonRoadBuildings(); return getPlacedBuildings(); }
  function hasVillageStarted(stInput = null) { const st = stInput || getSafeEconomyState(); return !zeroStartLocked && Array.isArray(st.buildings) && st.buildings.length > 0; }
  function getPlayerProvince() { return callbacks?.playerData?.province || ""; }

  function getBuildSpeedMultiplier() {
    return window.ABADINO_ECONOMY?.getBuildingBonusMultiplier ? window.ABADINO_ECONOMY.getBuildingBonusMultiplier("buildSpeed") : 1;
  }

  function getEffectiveBuildSec(baseSec) {
    const s = Number(baseSec || 0);
    if (s <= 0) return 0;
    return Math.max(3, Math.round(s / getBuildSpeedMultiplier()));
  }

  function recalcCapsFromBuildings(placed) {
    let popCap = 0, coinsCap = 5000, storageCap = 500, waterCap = 100, fuelCap = 200;
    let plazaBuilders = 1, darolBuilders = 0, hallBuilders = 0;
    const now = Date.now();
    placed.forEach(b => {
      const isBuildingInitial = b.workMode === "build" && b.buildEndAt && b.buildEndAt > now;
      if (b.type === "darol_hokomeh") {
        const lvl = Math.max(1, Math.min(15, Number(b.level) || 1));
        const spec = DAROL_LEVEL_SPECS[lvl - 1];
        coinsCap = spec.coinsCap; storageCap += spec.storageCap - 500;
        darolBuilders = lvl >= 15 ? 2 : (lvl >= 10 ? 1 : 0);
      } else if (b.type === "central_plaza") {
        plazaBuilders = 1;
      } else if (b.type === "builders_hall" && !isBuildingInitial) {
        const lvl = Math.max(1, Math.min(3, Number(b.level) || 1));
        hallBuilders = Math.max(hallBuilders, lvl);
      } else if (b.type === "house" && !isBuildingInitial) {
        popCap += HOUSE_LEVEL_SPECS[Math.max(0, Math.min(2, (b.level || 1) - 1))].popCap;
      } else if (b.type === "noble_house" && !isBuildingInitial) {
        popCap += NOBLE_HOUSE_SPECS[Math.max(0, Math.min(2, (b.level || 1) - 1))].popCap;
      } else if (b.type === "warehouse" && !isBuildingInitial) {
        storageCap += WAREHOUSE_SPECS[Math.max(0, Math.min(2, (b.level || 1) - 1))].storageAdd;
      } else if (b.type === "ab_anbar" && !isBuildingInitial) {
        waterCap += AB_ANBAR_SPECS[Math.max(0, Math.min(2, (b.level || 1) - 1))].waterCapAdd;
      } else if (b.type === "granary" && !isBuildingInitial) {
        storageCap += 200 * Math.max(1, Math.min(3, Number(b.level) || 1));
      } else if (b.type === "mint" && !isBuildingInitial) {
        coinsCap += 500 * Math.max(1, Math.min(3, Number(b.level) || 1));
      } else if (b.type === "treasury_house" && !isBuildingInitial) {
        coinsCap += 1000 * Math.max(1, Math.min(3, Number(b.level) || 1));
      } else if (b.type === "oil_storage" && !isBuildingInitial) {
        fuelCap += 200 * Math.max(1, Math.min(3, Number(b.level) || 1));
      }
    });
    return { popCap, coinsCap, storageCap, waterCap, fuelCap, buildersTotal: Math.min(6, plazaBuilders + hallBuilders + darolBuilders) };
  }

  function computeNeighborhoodMetrics(st) {
    const started = hasVillageStarted(st);
    const food = Number((st.storage && st.storage.food) || 0), water = Number(st.water || 0), taxRate = Number(st.taxRate ?? 10);
    const breadStatus = food > 10 ? { label: "کافی (+۸)", ok: true } : { label: "کمبود غذا", ok: false };
    const waterStatus = water > 15 ? { label: "کافی (+۸)", ok: true } : { label: "کمبود آب", ok: false };
    const taxDiff = -(taxRate - 10);
    const taxStatus = taxRate <= 10
      ? { label: `منصفانه (${toFa(taxRate)}٪ • ${taxDiff >= 0 ? "+" : ""}${toFa(taxDiff)})`, ok: true }
      : { label: `سنگین (${toFa(taxRate)}٪ • ${toFa(taxDiff)})`, ok: false };
    const bd = window.ABADINO_ECONOMY?.getSatisfactionBreakdown
      ? window.ABADINO_ECONOMY.getSatisfactionBreakdown()
      : { base: 72, buildings: 0, resources: (food > 10 && water > 15) ? 8 : -25, tax: taxDiff, total: 75 };
    return { breadStatus, waterStatus, taxStatus, breakdown: bd, satisfaction: !started ? 75 : bd.total };
  }

  function unlockProgressAndApplyDelta(delta = {}, forceUnlock = false) {
    const eco = window.ABADINO_ECONOMY, raw = (eco && typeof eco.getState === "function" && eco.getState()) || getZeroStartState();
    const placed = getNonRoadPlacedBuildings(), caps = recalcCapsFromBuildings(placed);
    const st = Object.assign(getZeroStartState(), raw, { storage: Object.assign({ wood: 0, brick: 0, food: 0 }, raw.storage || {}), buildings: placed, coinsCap: caps.coinsCap, storageCap: caps.storageCap, waterCap: caps.waterCap, fuelCap: caps.fuelCap, populationCap: caps.popCap, buildersTotal: caps.buildersTotal });
    if (!forceUnlock && !hasVillageStarted(st)) return st;
    saveZeroLockFlag(false);
    if (typeof delta.coins === "number") st.coins = Math.max(0, (Number(st.coins) || 0) + delta.coins);
    if (typeof delta.xp === "number") {
      st.xp = Math.max(0, (Number(st.xp) || 0) + delta.xp);
      while (st.xp >= Math.max(100, Number(st.xpNext) || 100)) { st.xp -= Math.max(100, Number(st.xpNext) || 100); st.level = (Number(st.level) || 1) + 1; }
    }
    if (st.populationCap > 0 && st.population < st.populationCap) st.population = Math.min(st.populationCap, Math.max(st.population, Math.ceil(st.populationCap * 0.5)));
    st.satisfaction = computeNeighborhoodMetrics(st).satisfaction;
    if (eco?.getState()) Object.assign(eco.getState(), st);
    performFullSave(); renderHUD(st); return st;
  }

  function getSafeEconomyState() {
    if (zeroStartLocked) return getZeroStartState();
    const eco = window.ABADINO_ECONOMY, st = (eco && typeof eco.getState === "function" && eco.getState()) || getZeroStartState();
    const placed = getNonRoadPlacedBuildings();
    if (placed.length === 0 && getPlacedBuildings().length === 0) return getZeroStartState();
    const caps = recalcCapsFromBuildings(placed), now = Date.now();
    const merged = Object.assign(getZeroStartState(), st, { storage: Object.assign({ wood: 0, brick: 0, food: 0 }, st.storage || {}), buildings: placed, coinsCap: caps.coinsCap, storageCap: caps.storageCap, waterCap: caps.waterCap, fuelCap: caps.fuelCap, populationCap: caps.popCap, buildersTotal: caps.buildersTotal, buildersBusy: placed.filter(b => b.buildEndAt && b.buildEndAt > now).length });
    merged.satisfaction = computeNeighborhoodMetrics(merged).satisfaction;
    return merged;
  }

  function purgeAllStoredProgress() {
    _divanMemCache = null; _neighborsMemCache = null;
    try {
      STORAGE_KEYS_TO_RESET.forEach(k => localStorage.removeItem(k));
      try { sessionStorage.removeItem("abadino_village_active_session_v1"); } catch (e) {}
      Object.keys(localStorage).forEach(key => { if (key.startsWith("abadino_eco") || key.startsWith("abadino_save") || key.startsWith("abadino_player_") || key.startsWith("abadino_placed_") || key.startsWith("abadino_divan") || key.startsWith("abadino_rocks") || key.startsWith("abadino_plaza_") || key.startsWith("abadino_main_road_")) localStorage.removeItem(key); });
    } catch (e) {}
  }

  function resetAccountProgress(playerData = null, opts = {}) {
    purgeAllStoredProgress(); saveZeroLockFlag(true); lastSavedTimeStr = "";
    try { window.ABADINO_FARMING?.resetAll?.(); } catch (e) {}
    try { window.ABADINO_WORKFORCE?.resetAll?.(); } catch (e) {}
    const eco = window.ABADINO_ECONOMY;
    if (eco) { if (typeof eco.reset === "function") eco.reset(playerData || {}); const st = eco.getState ? eco.getState() : null; if (st) { forceEconomyToZero(st); eco.save?.(); } }
    window.ABADINO_VILLAGE?.cancelBuildingPlacement?.();
    window.ABADINO_VILLAGE?.setBuildings?.([]);
    hideBuildingActionBar();
    hudRoot?.querySelector("#ab-place-bar")?.classList.add("ab-hidden");
    hudRoot?.querySelector("#ab-build-dock")?.classList.remove("ab-hidden");
    updateActiveWorkBanner(); renderHUD(getZeroStartState()); setTimeout(syncTutorialFlow, 220);
    if (!opts || !opts.skipCloudClear) {
      window.ABADINO_CLOUD?.clearCloudVillage?.(false);
    }
  }

  function getCaravanPermissions() { try { const s = JSON.parse(localStorage.getItem("abadino_caravan_perm_v1") || "null"); if (s && typeof s === "object") return s; } catch (e) {} return { allowLodgingProfit: true }; }
  function saveCaravanPermissions(p) { try { localStorage.setItem("abadino_caravan_perm_v1", JSON.stringify(p)); } catch (e) {} }

  function performFullSave(opts = {}) {
    try {
      const stateToSave = getSafeEconomyState();
      if (window.ABADINO_ECONOMY?.getState()) { if (!hasVillageStarted(stateToSave)) forceEconomyToZero(window.ABADINO_ECONOMY.getState()); else Object.assign(window.ABADINO_ECONOMY.getState(), stateToSave); window.ABADINO_ECONOMY.save?.(); }
      const now = new Date(); lastSavedTimeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const lightEco = Object.assign({}, stateToSave, { buildings: [] });
      localStorage.setItem("abadino_full_save_v1", JSON.stringify({ savedAt: now.toISOString(), savedTimeStr: lastSavedTimeStr, accountKey: activeAccountKey, zeroStartLocked, economy: lightEco }));
      if (!opts || !opts.skipCloud) {
        if (opts && opts.immediateCloud) window.ABADINO_CLOUD?.saveNow?.(false);
        else window.ABADINO_CLOUD?.scheduleSave?.(4000);
      }
      return true;
    } catch (e) { return false; }
  }

  function loadLastSaveMeta() { try { const snap = JSON.parse(localStorage.getItem("abadino_full_save_v1") || "null"); if (snap && snap.savedTimeStr) lastSavedTimeStr = snap.savedTimeStr; } catch (e) {} }
  function syncHudVisibilityWithVillageStage() { if (!hudRoot) return; const stage = document.getElementById("stage-village"); hudRoot.style.display = stage && stage.classList.contains("hidden") ? "none" : "block"; }

  function updateActiveWorkBanner() {
    if (!hudRoot) return;
    let banner = hudRoot.querySelector("#ab-work-banner");
    const placed = getNonRoadPlacedBuildings(), now = Date.now(), actives = placed.filter(b => b.buildEndAt && b.buildEndAt > now);
    if (!actives.length) { if (banner) banner.classList.add("ab-hidden"); return; }
    const active = actives[0];
    if (!banner) {
      banner = document.createElement("div"); banner.id = "ab-work-banner"; banner.className = "ab-ptr";
      banner.style.cssText = "position:fixed;bottom:76px;right:14px;z-index:260;display:flex;align-items:center;gap:8px;padding:8px 11px;border-radius:14px;background:linear-gradient(180deg,rgba(26,28,38,0.78),rgba(12,13,18,0.86));border:1.5px solid rgba(250,204,21,0.72);box-shadow:0 8px 20px rgba(0,0,0,0.6);color:#fff8e7;font-size:11px;";
      hudRoot.appendChild(banner);
    }
    const remSec = Math.max(0, (active.buildEndAt - now) / 1000);
    const extraCount = actives.length > 1 ? ` (+${toFa(actives.length - 1)} کار دیگر)` : "";
    const label = active.workMode === "upgrade" ? `ارتقای ${active.name} به سطح ${toFa(active.targetLevel)}${extraCount}` : `در حال ساخت ${active.name}${extraCount}`;
    banner.innerHTML = `<div><div style="font-weight:900;color:#fde68a;">${label}</div><div style="font-size:10px;color:#cbd5e1;">زمان باقی‌مانده: ${formatDuration(remSec)}</div></div><button class="ab-btn-gold" id="ab-work-skip" style="padding:5px 9px;font-size:10px;">⚡ اتمام فوری</button>`;
    banner.classList.remove("ab-hidden");
    banner.querySelector("#ab-work-skip").onclick = () => window.ABADINO_VILLAGE?.finishBuildingWorkNow?.(active.id);
  }

  function onBuildingWorkFinished(bld) {
    if (!bld) return;
    const isUp = Number(bld.level || 1) > 1;
    unlockProgressAndApplyDelta({ xp: 30 }, true); updateActiveWorkBanner();
    if (isUp) {
      notify({
        type: "upgrade_done",
        level: "medium",
        icon: "⬆️",
        title: `${bld.name || "سازه"} به سطح ${toFa(bld.level || 1)} ارتقا یافت`,
        details: "کارایی و امکانات جدید این سازه فعال شدند."
      });
    }
    if (selectedBuildingId === bld.id) showBuildingActionBar(bld);
    const modalEl = hudRoot?.querySelector("#ab-modal-bg");
    if (modalEl && !modalEl.classList.contains("ab-hidden")) {
      const t = modalEl.querySelector(".ab-modal-title");
      if (t && t.textContent.includes(bld.name || "سازه")) showBuildingInspectCard(bld);
    }
  }

  function onDroughtIncoming(etaLabel = "۲ دقیقه") {
    notify({
      type: "drought_incoming",
      level: "critical",
      icon: "☀️",
      title: `خشکسالی در راه! (${etaLabel})`,
      details: "چاه‌ها و رودخانه به‌زودی خشک می‌شوند؛ آب‌انبارها را پر و آماده کنید.",
      actionLabel: "پر کردن آب‌انبار",
      onAction: () => openBuildModal("climate")
    });
  }

  function onDroughtChange(active) {
    if (active) {
      notify({
        type: "drought_active",
        level: "critical",
        icon: "☀️",
        title: "خشکسالی آغاز شد!",
        details: "چاه‌ها و رودخانه خشک شدند؛ فقط آب‌انبارها آبادی را نجات می‌دهند.",
        actionLabel: "پر کردن آب‌انبار",
        onAction: () => openBuildModal("climate")
      });
    } else {
      notify({
        type: "drought_end",
        level: "medium",
        icon: "🌧️",
        title: "پایان خشکسالی",
        details: "باران بارید و آب به چاه‌ها، مزارع و رودخانه بازگشت!"
      });
    }
  }

  function onSeasonChange(season) {
    if (!season) return;
    notify({
      type: "season_change",
      level: "medium",
      icon: season.icon || "🗓️",
      title: `فصل ${season.name} آغاز شد`,
      details: `تأثیر فصلی بر کشاورزی: ${season.bonusLabel || "۱.۰"}`
    });
  }

  function onPopulationLeave(remainingPop, sat, loss = 1) {
    notify({
      type: "pop_leave",
      level: "critical",
      icon: "🚪",
      title: `کاهش جمعیت آبادی (−${toFa(loss)} نفر)!`,
      details: `به دلیل رضایت زیر ۳۰٪ (${toFa(sat)}٪) برای ۲ روز متوالی، ${toFa(loss)} نفر آبادی را ترک کردند. جمعیت فعلی: ${toFa(remainingPop)}`,
      actionLabel: "دیوان کدخدا",
      onAction: () => openDivanModal("decrees")
    });
  }

  function onFoodSupplyLowAlert(foodProd = 0, foodNeed = 0) {
    notify({
      type: "food_supply_low",
      level: "high",
      icon: "🌾",
      title: "هشدار قحطی — کمبود تولید غذا!",
      details: `تولید غذای آبادی (${toFa(foodProd)}/دقیقه) کمتر از ۵۰٪ نیاز مردم (${toFa(foodNeed)}/دقیقه) است. مزرعه بکارید یا از بازارچه غذا بخرید.`,
      actionLabel: "ساخت مزرعه",
      onAction: () => openBuildModal("farming")
    });
  }

  function onCriticalHouseEvacuation(criticalCount = 1, remainingPop = 0) {
    notify({
      type: "house_evac",
      level: "critical",
      icon: "🏚️",
      title: "تخلیه خانه به دلیل کمبود خدمات!",
      details: `${toFa(criticalCount)} خانه زیر ۴۰٪ پوشش خدمات دارد و ۱ نفر آبادی را ترک کرد (جمعیت: ${toFa(remainingPop)}). آب، امنیت، معنویت و پاکیزگی نزدیک خانه‌ها بسازید.`,
      actionLabel: "ساخت خدمات",
      onAction: () => openBuildModal("culture")
    });
  }

  function onWorkersUnpaid(totalWage) {
    notify({
      type: "workers_unpaid",
      level: "critical",
      icon: "🪙",
      title: "کمبود سکه برای دستمزد!",
      details: `خزانه برای پرداخت دستمزد کارگران (${fmtNum(totalWage)} سکه) کافی نیست.`,
      actionLabel: "پر کردن خزانه",
      onAction: () => openCaravanModal("bazaar")
    });
  }

  function onPayrollWarning(strike, totalWage) {
    notify({
      type: "payroll_warn",
      level: "critical",
      icon: "⚠️",
      title: `هشدار پرداخت دستمزد (${toFa(strike)} از ۳)`,
      details: `خزانه برای پرداخت ${fmtNum(totalWage)} سکه کافی نیست! پس از ۳ هشدار کارگران ترک کار می‌کنند.`,
      actionLabel: "پر کردن خزانه",
      onAction: () => openCaravanModal("bazaar")
    });
  }

  function onWorkersQuitUnpaid(count) {
    notify({
      type: "workers_quit",
      level: "critical",
      icon: "🚪",
      title: "کارگران ترک کردند!",
      details: `به دلیل عدم پرداخت دستمزد پس از ۳ هشدار، ${toFa(count)} کارگر آبادی را ترک کردند.`,
      actionLabel: "پر کردن خزانه",
      onAction: () => openCaravanModal("bazaar")
    });
  }

  function onCaravanReturned(caravan) {
    if (!caravan) return;
    notify({
      type: "caravan_return",
      level: "high",
      icon: "🐫",
      title: `کاروان از ${caravan.destName} برگشت! سود: +${fmtNum(caravan.finalReturn ?? caravan.expectedReturn)}`,
      details: "محموله تجاری با موفقیت فروخته شد و سکه به خزانه واریز گردید.",
      actionLabel: "مشاهده",
      onAction: () => openCaravanModal("bazaar")
    });
  }

  function onIncomingCaravanArrived(cv) {
    if (!cv) return;
    const goodsList = (cv.goods || []).map(g => g.name).join("، ");
    notify({
      type: "caravan_incoming",
      level: "high",
      icon: "🐫",
      title: `کاروان از ${cv.province} رسید!`,
      details: `محموله: ${goodsList}. برای خرید برو به بازارچه.`,
      actionLabel: "مشاهده و خرید",
      onAction: () => openCaravanModal("bazaar")
    });
  }

  function onAutoSellCrop(cropId, cropName, amount, coins) {
    notify({
      type: "auto_sell",
      level: "medium",
      icon: "🌾",
      mergeKey: `auto_sell_${cropId}`,
      mergeAmount: Number(amount) || 0,
      mergeCoins: Number(coins) || 0,
      formatMerge: (totAmt, totCoins) => ({
        title: `${fmtNum(totAmt)} ${cropName} فروخته شد (+${fmtNum(totCoins)} سکه)`,
        details: "فروش خودکار با ۱۵٪ کارمزد انجام شد و به خزانه واریز گردید."
      }),
      title: `${fmtNum(amount)} ${cropName} فروخته شد (+${fmtNum(coins)} سکه)`,
      details: "فروش خودکار با ۱۵٪ کارمزد انجام شد و به خزانه واریز گردید.",
      actionLabel: "آمار",
      onAction: () => openTreasury()
    });
  }

  function onNewPetition(author, previewText = "") {
    notify({
      type: "new_petition",
      level: "high",
      icon: "📜",
      title: `عریضه‌ی جدید از ${author}`,
      details: previewText || "عریضه‌ای تازه در دیوان کدخدا منتظر بررسی شماست.",
      actionLabel: "مطالعه",
      onAction: () => openDivanModal("petitions")
    });
  }

  function onNewApplicants(buildingId, buildingName, count) {
    notify({
      type: "new_applicants",
      level: "high",
      icon: "👷",
      title: `${toFa(count)} متقاضی جدید برای ${buildingName}`,
      details: "متقاضیان آماده بررسی مشخصات و استخدام هستند.",
      actionLabel: "مشاهده",
      onAction: () => openWorkforceModal("applicants", buildingId)
    });
  }

  function onRaidWarning(etaLabel = "۱ ساعت") {
    notify({
      type: "raid_warning",
      level: "critical",
      icon: "⚔️",
      title: `راهزنان در راهند! (${etaLabel})`,
      details: "حصارها، برج‌ها و قلعه آبادی را برای مقابله با حمله آماده کنید.",
      actionLabel: "آماده‌باش",
      onAction: () => openBuildModal("defense")
    });
  }

  function onRaidRepelled(rewardCoins = 0) {
    notify({
      type: "raid_repelled",
      level: "high",
      icon: "🛡️",
      title: `راهزنان دفع شدند! +${fmtNum(rewardCoins)} سکه`,
      details: "مدافعان آبادی حمله را با موفقیت دفع کردند و غنیمت به خزانه واریز شد.",
      actionLabel: "فهمیدم",
      onAction: () => {}
    });
  }

  function onFamineAlert() {
    notify({
      type: "famine",
      level: "critical",
      icon: "🍞",
      title: "قحطی! مردم گرسنه‌اند!",
      details: "ذخیره غذای انبار به صفر رسید! سریعاً محصول بکارید یا از بازارچه غذا بخرید.",
      actionLabel: "کاشت سریع",
      onAction: () => openBuildModal("farming")
    });
  }

  function onTreasuryEmptyAlert() {
    notify({
      type: "treasury_empty",
      level: "critical",
      icon: "🪙",
      title: "خزانه خالی شد!",
      details: "موجودی سکه شما به صفر رسید؛ محصولات انبار را بفروشید تا کارگران ترک نکنند.",
      actionLabel: "فروش محصولات",
      onAction: () => openCaravanModal("bazaar")
    });
  }

  function onPestAlert(damagePct = 20, pigeonRedPct = 0) {
    notify({
      type: "pest_attack",
      level: "high",
      icon: "🐛",
      title: `آفت به مزارع زد! (−${toFa(damagePct)}٪ رشد)`,
      details: pigeonRedPct > 0
        ? `کبوترخانه ${toFa(pigeonRedPct)}٪ از خسارت آفت جلوگیری کرد. تنوع کشت خسارت را کمتر می‌کند.`
        : "برای کاهش خسارت آفت، تنوع محصولات را بیشتر کنید و «کبوترخانه» بسازید.",
      actionLabel: "ساخت کبوترخانه",
      onAction: () => openBuildModal("farming")
    });
  }

  function onCaravanAttacked(caravan, lostCoins = 0) {
    notify({
      type: "caravan_ambush",
      level: "critical",
      icon: "⚔️",
      title: `حمله راهزنان به کاروان ${caravan?.destName || ""}!`,
      details: `۲۰٪ محموله (−${fmtNum(lostCoins)} سکه) غارت شد. برای مقابله، نگهبان بیشتر بفرستید و چاپارخانه بسازید.`,
      actionLabel: "کاروان‌سرا",
      onAction: () => openCaravanModal("send")
    });
  }

  function onRaidDefeat(lootPct = 35, popLost = 0, damagedCount = 2) {
    notify({
      type: "raid_defeat",
      level: "critical",
      icon: "🔥",
      title: "راهزنان به آبادی نفوذ کردند!",
      details: `${toFa(lootPct)}٪ انبار غارت شد، ${toFa(popLost)} نفر از جمعیت کم شد، ${toFa(damagedCount)} سازه آسیب دید و رضایت −۱۵ شد!`,
      actionLabel: "تقویت دفاع",
      onAction: () => openBuildModal("defense")
    });
  }

  function onLeaguePromoted(league, score = 0) {
    if (!league) return;
    notify({
      type: "league_promoted",
      level: "high",
      icon: league.icon || "👑",
      title: `ارتقا به لیگ ${league.name}!`,
      details: `امتیاز کل شما به ${fmtNum(score)} رسید و بونوس ${league.bonusLabel} تولید و درآمد فعال شد!`,
      actionLabel: "مشاهده لیگ‌ها",
      onAction: () => openResourceModal("level")
    });
  }

  function injectStyles() {
    if (styleEl) return;
    styleEl = document.createElement("style"); styleEl.id = "abadino-hud-styles";
    styleEl.textContent = `
      #ab-hud-root { position:fixed; inset:0; z-index:250; pointer-events:none; font-family:Vazirmatn,sans-serif; direction:rtl; user-select:none; -webkit-tap-highlight-color:transparent; }
      #ab-hud-root * { box-sizing:border-box; }
      #ab-hud-root button { touch-action:manipulation; }
      .ab-ptr { pointer-events:auto; }
      .ab-hidden { display:none !important; }
      @keyframes abFadeInFast { from { opacity:0; } to { opacity:1; } }
      @keyframes abPopInFast { 0% { opacity:0; transform:scale(0.95) translateY(8px); } 100% { opacity:1; transform:scale(1) translateY(0); } }
      @keyframes abDockIn { 0% { opacity:0; transform:translateX(-50%) scale(0.92) translateY(10px); } 100% { opacity:1; transform:translateX(-50%) scale(1) translateY(0); } }
      @keyframes abPopoverInFast { 0% { opacity:0; transform:translateX(-50%) scale(0.95) translateY(-6px); } 100% { opacity:1; transform:translateX(-50%) scale(1) translateY(0); } }
      #stage-village .map-ctrl-btn { width:40px !important; height:40px !important; border-radius:13px !important; font-size:17px !important; font-weight:900 !important; color:#fef08a !important; background:linear-gradient(180deg, rgba(46, 40, 34, 0.84), rgba(18, 16, 14, 0.92)) !important; border:2px solid rgba(250, 204, 21, 0.85) !important; box-shadow:0 6px 16px rgba(0,0,0,0.62), inset 0 1.5px 0 rgba(255,255,255,0.36), inset 0 -3px 5px rgba(0,0,0,0.45) !important; touch-action:manipulation !important; transition:transform 0.1s ease !important; }
      #stage-village .map-ctrl-btn:active { transform:scale(0.92) !important; }
      .ab-top-center { position:fixed; top:7px; left:50%; transform:translateX(-50%); display:flex; align-items:center; gap:6px; padding:5px 13px; border-radius:16px; background:linear-gradient(180deg, rgba(38, 34, 52, 0.74), rgba(14, 15, 24, 0.84)); border:2px solid rgba(250, 204, 21, 0.72); box-shadow:0 8px 24px rgba(0,0,0,0.55), inset 0 1.5px 0 rgba(255,255,255,0.35), inset 0 -3px 6px rgba(0,0,0,0.4); color:#fff9eb; font-size:10.8px; font-weight:900; text-shadow:0 1.5px 2px #000; white-space:nowrap; z-index:252; }
      .ab-stat-chip { display:flex; align-items:center; gap:3.5px; padding:2px 5px; border-radius:9px; transition:background 0.15s ease; }
      .ab-stat-chip.clickable { cursor:pointer; }
      .ab-stat-chip.clickable:active { background:rgba(255,255,255,0.14); }
      .ab-stat-chip svg { width:16px; height:16px; filter:drop-shadow(0 1px 2px rgba(0,0,0,0.6)); }
      .ab-sep { width:1px; height:14px; background:rgba(255,255,255,0.22); }
      .ab-right-stack { position:fixed; top:48px; right:12px; display:flex; flex-direction:column; gap:7px; align-items:flex-start; z-index:250; }
      .ab-clash-bar { position:relative; width:126px; height:22px; background:rgba(15, 23, 42, 0.34); border:1.5px solid rgba(255, 255, 255, 0.34); border-radius:10px; padding:2px; display:flex; align-items:center; cursor:pointer; box-shadow:0 4px 12px rgba(0,0,0,0.38), inset 0 2px 5px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.32); overflow:visible; }
      .ab-clash-bar::before { content:""; position:absolute; top:2px; left:4px; right:4px; height:40%; border-radius:7px 7px 50% 50%; background:linear-gradient(180deg, rgba(255,255,255,0.28), rgba(255,255,255,0.02)); pointer-events:none; z-index:2; }
      .ab-clash-fill { position:relative; height:100%; border-radius:7px; transition:width 0.25s ease; box-shadow:0 0 8px rgba(255,255,255,0.22); }
      .ab-fill-lvl { background:linear-gradient(180deg, #38bdf8, #0284c7); }
      .ab-fill-coin { background:linear-gradient(180deg, #fde047, #ca8a04); }
      .ab-fill-water { background:linear-gradient(180deg, #67e8f9, #0284c7); }
      .ab-fill-oil { background:linear-gradient(180deg, #a8a29e, #292524); }
      .ab-fill-storage { background:linear-gradient(180deg, #f59e0b, #92400e); }
      .ab-clash-val { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; padding-right:12px; font-size:10px; font-weight:900; color:#fff; text-shadow:0 1.5px 2px #000; z-index:2; }
      .ab-clash-ico { position:absolute; right:-10px; top:50%; transform:translateY(-50%); width:25px; height:25px; z-index:3; }
      .ab-drawer-corner { position:fixed; top:0; left:0; z-index:265; direction:ltr; display:flex; flex-direction:column; align-items:flex-start; transform:translate3d(0, calc(-100% + 24px), 0); transition:transform 0.3s cubic-bezier(0.16, 1, 0.3, 1); will-change:transform; }
      .ab-drawer-corner.open { transform:translate3d(0, 0, 0); }
      .ab-drawer-panel { direction:rtl; position:relative; width:232px; display:flex; flex-direction:column; gap:6px; padding:10px 10px 11px; background:linear-gradient(180deg, rgba(24, 26, 36, 0.74), rgba(12, 13, 18, 0.84)); border:1.6px solid rgba(250, 204, 21, 0.65); border-top:none; border-left:none; border-radius:0 0 18px 0; box-shadow:0 14px 30px rgba(0, 0, 0, 0.72); max-height:84vh; overflow-y:auto; }
      .ab-drawer-header { display:flex; align-items:center; justify-content:space-between; padding:2px 4px 6px; border-bottom:1px solid rgba(250, 204, 21, 0.25); font-size:10.5px; font-weight:900; color:#fde047; }
      .ab-drawer-badge { padding:1px 6px; border-radius:6px; background:rgba(56, 189, 248, 0.18); border:1px solid rgba(56, 189, 248, 0.5); color:#7dd3fc; font-size:9px; }
      .ab-drawer-item { position:relative; display:flex; align-items:center; gap:9px; padding:7.5px 10px 7.5px 9px; border-radius:12px; background:rgba(255, 255, 255, 0.08); border:1px solid rgba(255, 255, 255, 0.16); color:#fffbeb; font-family:inherit; cursor:pointer; text-align:right; }
      .ab-drawer-item::before { content:""; position:absolute; top:6px; bottom:6px; right:3px; width:3px; border-radius:999px; background:var(--neon-col, #38bdf8); }
      .ab-di-ico { width:27px; height:27px; flex-shrink:0; display:flex; align-items:center; justify-content:center; border-radius:9px; font-size:14.5px; background:rgba(0,0,0,0.35); }
      .ab-di-txt { display:flex; flex-direction:column; gap:1px; min-width:0; }
      .ab-di-title { font-size:11.2px; font-weight:900; color:#fff8e7; }
      .ab-di-sub { font-size:9.2px; color:#cbd5e1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      .ab-drawer-knob { height:24px; width:46px; padding:0 5px 1px 5px; display:flex; align-items:center; justify-content:center; gap:4px; background:linear-gradient(180deg, rgba(26, 28, 38, 0.78), rgba(12, 13, 18, 0.86)); border:1.6px solid rgba(250, 204, 21, 0.75); border-top:none; border-left:none; border-radius:0 0 11px 0; color:#fef08a; font-family:inherit; font-size:10px; font-weight:900; cursor:pointer; }
      .ab-knob-dot { width:5px; height:5px; border-radius:50%; background:#38bdf8; transition:background 0.2s ease, box-shadow 0.2s ease; }
      .ab-knob-dot.alert { background:#f97316; box-shadow:0 0 8px #f97316; }
      .ab-knob-badge { padding:0 5px; min-width:16px; height:15px; border-radius:999px; background:#ef4444; color:#fff; font-size:9px; font-weight:900; display:none; align-items:center; justify-content:center; }
      .ab-knob-badge.show { display:inline-flex; }
      .ab-di-badge { margin-right:auto; padding:1px 6px; min-width:19px; border-radius:999px; background:linear-gradient(180deg, #ef4444, #b91c1c); border:1px solid #fecaca; color:#fff; font-size:9.5px; font-weight:900; display:none; align-items:center; justify-content:center; flex-shrink:0; }
      .ab-di-badge.show { display:inline-flex; }
      .ab-build-dock { position:fixed; bottom:16px; right:14px; z-index:255; display:flex; align-items:center; gap:8px; }
      .ab-cov-btn { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px; width:56px; height:56px; border-radius:16px; background:linear-gradient(180deg, rgba(22, 64, 92, 0.86), rgba(10, 28, 44, 0.94)); border:2px solid rgba(56, 189, 248, 0.82); color:#e0f2fe; font-family:inherit; cursor:pointer; box-shadow:0 8px 20px rgba(0,0,0,0.62), inset 0 1.5px 0 rgba(255,255,255,0.34); transition:transform 0.1s ease; }
      .ab-cov-btn.active { border-color:#facc15; background:linear-gradient(180deg, rgba(202, 138, 4, 0.90), rgba(113, 63, 18, 0.96)); color:#fef9c3; }
      .ab-cov-btn:active { transform:scale(0.93); }
      .ab-cov-bar { position:fixed; top:50px; left:50%; transform:translateX(-50%); z-index:268; display:flex; flex-direction:column; align-items:center; gap:6px; padding:8px 11px; border-radius:16px; background:linear-gradient(180deg, rgba(20, 24, 34, 0.88), rgba(10, 12, 18, 0.94)); border:1.6px solid rgba(56, 189, 248, 0.72); box-shadow:0 10px 26px rgba(0,0,0,0.68); max-width:min(420px, 94vw); }
      .ab-cov-chips { display:flex; flex-wrap:wrap; justify-content:center; gap:4px; }
      .ab-cov-chip { padding:4px 8px; border-radius:9px; border:1px solid rgba(255,255,255,0.22); background:rgba(255,255,255,0.08); color:#e2e8f0; font-family:inherit; font-size:10px; font-weight:800; cursor:pointer; }
      .ab-cov-chip.active { border-color:#facc15; background:rgba(250, 204, 21, 0.24); color:#fef08a; }
      .ab-build-btn { position:relative; overflow:hidden; display:flex; align-items:center; gap:9px; padding:10px 16px; border-radius:18px; background:linear-gradient(180deg, rgba(56, 44, 26, 0.86), rgba(24, 19, 14, 0.94)); border:2px solid #facc15; color:#fffbeb; font-family:inherit; cursor:pointer; box-shadow:0 9px 24px rgba(0, 0, 0, 0.68), inset 0 1.5px 0 rgba(255,255,255,0.4), inset 0 -3px 6px rgba(0,0,0,0.45); transition:transform 0.1s ease; }
      .ab-build-btn:active { transform:scale(0.94); }
      .ab-build-ico { width:34px; height:34px; border-radius:11px; display:flex; align-items:center; justify-content:center; background:linear-gradient(180deg, #fde047, #b45309); border:1.5px solid #fef9c3; box-shadow:0 3px 8px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.5); }
      .ab-build-txt { display:flex; flex-direction:column; align-items:flex-start; line-height:1.2; }
      .ab-build-title { font-size:12.5px; font-weight:900; color:#fde68a; }
      .ab-build-sub { font-size:9.5px; color:#cbd5e1; }
      .ab-popover { position:fixed; top:46px; left:50%; transform:translateX(-50%); width:min(320px, 90vw); z-index:270; background:linear-gradient(180deg, rgba(24, 26, 36, 0.80), rgba(12, 13, 18, 0.88)); border:1.5px solid rgba(250, 204, 21, 0.65); border-radius:18px; padding:12px 14px; color:#fff8e7; animation:abPopoverInFast 0.18s ease-out; }
      .ab-pop-head { display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid rgba(255,255,255,0.14); padding-bottom:6px; margin-bottom:8px; }
      .ab-pop-title { font-size:13.5px; font-weight:900; color:#fde047; }
      .ab-pop-close { width:26px; height:26px; border-radius:8px; border:1px solid rgba(255,255,255,0.25); background:rgba(255,255,255,0.1); color:#fff; cursor:pointer; }
      .ab-pop-row { display:flex; justify-content:space-between; align-items:center; font-size:11.5px; padding:4px 0; border-bottom:1px dashed rgba(255,255,255,0.1); }
      .ab-pop-note { margin-top:7px; font-size:11px; color:#f1f5f9; line-height:1.65; background:rgba(0,0,0,0.3); border:1px solid rgba(255,255,255,0.12); padding:7px 9px; border-radius:11px; }
      .ab-modal-bg { position:fixed; inset:0; background:rgba(6, 8, 12, 0.64); display:flex; align-items:center; justify-content:center; padding:14px; z-index:290; animation:abFadeInFast 0.14s ease-out; }
      .ab-modal-box { width:100%; max-width:468px; max-height:86vh; overflow-y:auto; -webkit-overflow-scrolling:touch; background:linear-gradient(180deg, rgba(34, 30, 44, 0.86), rgba(14, 15, 22, 0.93)); border:2px solid rgba(250, 204, 21, 0.78); border-radius:22px; padding:14px 16px; color:#fdf5e6; box-shadow:0 20px 48px rgba(0,0,0,0.82), inset 0 1.5px 0 rgba(255,255,255,0.30); animation:abPopInFast 0.16s ease-out; }
      .ab-modal-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; padding:8px 11px; border-radius:14px; background:linear-gradient(180deg, rgba(234,179,8,0.22), rgba(161,98,7,0.12)); border:1px solid rgba(250,204,21,0.45); }
      .ab-modal-title { font-size:14.5px; font-weight:900; color:#fef08a; text-shadow:0 1.5px 3px #000; margin:0; }
      .ab-close-x { width:32px; height:32px; border-radius:10px; border:1.5px solid rgba(248,113,113,0.75); background:linear-gradient(180deg, #ef4444, #991b1b); color:#fff; cursor:pointer; font-size:14px; font-weight:900; box-shadow:0 3px 8px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.35); }
      .ab-row-item { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:9px 11px; border-radius:13px; background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.13); margin-bottom:7px; font-size:11.8px; }
      .ab-sec-label { font-size:11px; font-weight:800; color:#fde047; margin:6px 2px 6px; }
      .ab-tabs { display:flex; gap:5px; margin-bottom:11px; flex-wrap:wrap; }
      .ab-tab-btn { flex:1; min-width:70px; padding:7px 5px; border-radius:11px; border:1px solid rgba(255,255,255,0.18); background:rgba(255,255,255,0.08); color:#e2e8f0; font-family:inherit; font-size:10px; font-weight:800; cursor:pointer; }
      .ab-tab-btn.active { background:linear-gradient(180deg, rgba(234,179,8,0.92), rgba(161,98,7,0.92)); color:#fff; border-color:#fef08a; }
      .ab-bld-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
      .ab-bld-card { display:flex; flex-direction:column; align-items:center; gap:6px; padding:10px; border-radius:15px; background:rgba(255,255,255,0.08); border:1.5px solid rgba(250,204,21,0.4); cursor:pointer; text-align:center; touch-action:manipulation; }
      .ab-bld-card.danger-card { border-color:rgba(248,113,113,0.65); background:rgba(153,27,27,0.22); }
      .ab-bld-thumb { width:100%; height:92px; object-fit:contain; border-radius:11px; background:radial-gradient(circle, rgba(250,204,21,0.16), rgba(0,0,0,0.35)); border:1px solid rgba(255,255,255,0.12); display:flex; align-items:center; justify-content:center; font-size:32px; }
      .ab-bld-name { font-size:12.2px; font-weight:900; color:#fde68a; }
      .ab-crop-card { padding:10px 11px; border-radius:14px; background:rgba(255,255,255,0.07); border:1.4px solid rgba(255,255,255,0.14); margin-bottom:8px; }
      .ab-crop-card.excellent { border-color:rgba(250,204,21,0.75); background:rgba(250,204,21,0.09); }
      .ab-crop-card.good { border-color:rgba(74,222,128,0.45); }
      .ab-badge { display:inline-block; padding:2px 7px; border-radius:7px; font-size:9.5px; font-weight:800; }
      .ab-cost-pills { display:flex; flex-wrap:wrap; gap:5px; margin-top:5px; }
      .ab-cost-pill { padding:3px 8px; border-radius:8px; background:rgba(0,0,0,0.42); border:1px solid rgba(250,204,21,0.35); font-size:10.2px; font-weight:800; color:#fef08a; }
      .ab-lock-box { padding:22px 12px; text-align:center; border-radius:14px; background:rgba(0,0,0,0.28); border:1px dashed rgba(250,204,21,0.35); }
      .ab-lock-box .lb-ico { font-size:24px; margin-bottom:6px; }
      .ab-lock-box .lb-title { font-size:12.5px; font-weight:900; color:#fde68a; margin-bottom:5px; }
      .ab-lock-box .lb-sub { font-size:11px; color:#cbd5e1; line-height:1.65; }
      .ab-menu-grid { display:grid; grid-template-columns:1fr 1fr; gap:9px; margin-top:4px; }
      .ab-menu-card { display:flex; flex-direction:column; align-items:flex-start; gap:5px; padding:12px 11px; border-radius:14px; background:rgba(255,255,255,0.09); border:1px solid rgba(255,255,255,0.18); color:#fff9eb; font-family:inherit; cursor:pointer; text-align:right; }
      .ab-menu-card .mc-title { font-size:12.5px; font-weight:900; color:#fde68a; }
      .ab-menu-card .mc-sub { font-size:10px; color:#d6cbb8; }
      .ab-menu-card.danger { border-color:rgba(248,113,113,0.48); background:rgba(185,28,28,0.24); }
      .ab-menu-card.danger .mc-title { color:#fecaca; }
      .ab-textarea, .ab-select, .ab-input { width:100%; padding:8px 10px; border-radius:11px; background:rgba(10,8,6,0.75); border:1px solid rgba(250,204,21,0.4); color:#fff8e7; font-family:inherit; font-size:12px; margin-bottom:8px; }
      .ab-btn-gold { padding:7px 11px; border-radius:10px; border:1px solid #fde68a; background:linear-gradient(180deg, #e59a2c, #96520b); color:#fff; font-family:inherit; font-size:11px; font-weight:800; cursor:pointer; }
      .ab-btn-dark { padding:7px 11px; border-radius:10px; border:1px solid rgba(255,255,255,0.22); background:rgba(255,255,255,0.12); color:#fde68a; font-family:inherit; font-size:11px; font-weight:800; cursor:pointer; }
      .ab-btn-danger { padding:7px 11px; border-radius:10px; border:1px solid #fca5a5; background:linear-gradient(180deg, #dc2626, #991b1b); color:#fff; font-family:inherit; font-size:11px; font-weight:800; cursor:pointer; }

      /* منوی انتخاب شیشه‌ای بدون پرش */
      .ab-sel-dock { position:fixed; bottom:14px; left:50%; transform:translateX(-50%); z-index:275; display:flex; flex-direction:column; align-items:center; gap:8px; pointer-events:auto; animation:abDockIn 0.16s ease-out; }
      .ab-sel-title { padding:5px 15px; border-radius:13px; background:linear-gradient(180deg, rgba(28,26,34,0.88), rgba(14,13,18,0.92)); border:1.5px solid rgba(250,204,21,0.85); color:#fef08a; font-size:12px; font-weight:900; text-shadow:0 1.5px 3px #000; box-shadow:0 6px 18px rgba(0,0,0,0.6), inset 0 1px 0 rgba(255,255,255,0.22); white-space:nowrap; }
      .ab-sel-row { display:flex; align-items:center; justify-content:center; gap:9px; flex-wrap:wrap; max-width:94vw; }
      .ab-sq-btn { position:relative; width:68px; height:68px; border-radius:16px; overflow:hidden; background:linear-gradient(180deg, rgba(58,52,46,0.78), rgba(22,20,18,0.88)); border:2px solid rgba(250,204,21,0.8); box-shadow:0 7px 18px rgba(0,0,0,0.62), inset 0 1.5px 0 rgba(255,255,255,0.35), inset 0 -3px 6px rgba(0,0,0,0.45); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px; color:#fff8e7; font-family:inherit; cursor:pointer; padding:4px; transition:transform 0.1s ease; }
      .ab-sq-btn::after { content:""; position:absolute; top:2px; left:4px; right:4px; height:42%; border-radius:12px 12px 50% 50%; background:linear-gradient(180deg, rgba(255,255,255,0.32), rgba(255,255,255,0.03)); pointer-events:none; }
      .ab-sq-btn:active { transform:scale(0.93); }
      .ab-sq-btn.info-btn { border-color:#38bdf8; background:linear-gradient(180deg, rgba(24,78,108,0.82), rgba(10,34,52,0.9)); }
      .ab-sq-btn.up-btn { border-color:#facc15; background:linear-gradient(180deg, rgba(108,76,18,0.84), rgba(44,30,8,0.92)); }
      .ab-sq-btn.move-btn { border-color:#4ade80; background:linear-gradient(180deg, rgba(22,88,48,0.82), rgba(10,42,22,0.9)); }
      .ab-sq-btn.danger-btn { border-color:#f87171; background:linear-gradient(180deg, rgba(110,28,28,0.84), rgba(48,12,12,0.92)); }
      .ab-sq-btn.disabled { opacity:0.6; filter:grayscale(0.45); }
      .ab-svg-ico { width:32px; height:32px; filter:drop-shadow(0 2px 3px rgba(0,0,0,0.65)); position:relative; z-index:2; }
      .ab-sq-lbl { font-size:10px; font-weight:900; color:#fffbeb; text-shadow:0 1.5px 2px #000; position:relative; z-index:2; }

      .ab-prog-wrap { width:100%; height:9px; border-radius:99px; background:rgba(0,0,0,0.55); border:1px solid rgba(250,204,21,0.4); overflow:hidden; margin-bottom:10px; }
      .ab-prog-fill { height:100%; background:linear-gradient(90deg, #0ea5e9, #facc15); border-radius:99px; transition:width 0.25s ease; }
      .ab-split-grid { display:grid; grid-template-columns:138px 1fr; gap:11px; align-items:start; }
      @media (max-width:420px) { .ab-split-grid { grid-template-columns:116px 1fr; gap:8px; } }
      .ab-preview-stage { display:flex; flex-direction:column; align-items:center; gap:7px; padding:10px 8px; border-radius:16px; background:radial-gradient(circle at 50% 40%, rgba(14,165,233,0.18), rgba(15,14,18,0.88)); border:1.5px solid rgba(250,204,21,0.5); box-shadow:inset 0 0 18px rgba(0,0,0,0.55); }
      .ab-preview-img { width:108px; height:108px; object-fit:contain; }
      .ab-preview-img.sm { width:84px; height:84px; }
      .ab-preview-tag { font-size:9.5px; font-weight:900; padding:2px 8px; border-radius:8px; background:rgba(0,0,0,0.5); border:1px solid rgba(56,189,248,0.5); color:#7dd3fc; }
      .ab-preview-tag.next { border-color:rgba(250,204,21,0.75); color:#fde047; }
      .ab-stat-cards { display:grid; grid-template-columns:1fr 1fr; gap:6px; margin-bottom:8px; }
      .ab-stat-card { padding:6px 8px; border-radius:11px; background:rgba(255,255,255,0.07); border:1px solid rgba(255,255,255,0.14); }
      .ab-stat-card .sc-lbl { font-size:9.5px; color:#cbd5e1; margin-bottom:2px; }
      .ab-stat-card .sc-val { font-size:11.5px; font-weight:900; color:#fff8e7; }
      .ab-stat-card .sc-delta { font-size:10px; font-weight:900; color:#4ade80; }
      .ab-up-footer { display:flex; align-items:stretch; gap:8px; margin-top:10px; padding-top:10px; border-top:1px solid rgba(255,255,255,0.14); }
      .ab-time-box { min-width:88px; padding:7px 9px; border-radius:12px; background:rgba(0,0,0,0.45); border:1px solid rgba(255,255,255,0.18); display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }
      .ab-up-confirm { flex:1; padding:9px 12px; border-radius:13px; border:1.5px solid #fef08a; background:linear-gradient(180deg, #16a34a, #15803d); color:#fff; font-family:inherit; font-size:12px; font-weight:900; cursor:pointer; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:2px; }
      .ab-up-confirm.lack { background:linear-gradient(180deg, #7f1d1d, #450a0a); border-color:#f87171; color:#fecaca; }
      .ab-res-chip { padding:3px 7px; border-radius:8px; font-size:10px; font-weight:900; background:rgba(0,0,0,0.45); border:1px solid rgba(74,222,128,0.45); color:#86efac; }
      .ab-res-chip.lack { border-color:rgba(248,113,113,0.75); color:#fca5a5; background:rgba(127,29,29,0.35); }
      .ab-toast { display:none; }
      @keyframes abNotifIn {
        0% { opacity:0; transform:scale(0.7) translateY(-50px); }
        100% { opacity:1; transform:scale(1) translateY(0); }
      }
      @keyframes abNotifOut {
        0% { opacity:1; transform:scale(1); }
        100% { opacity:0; transform:scale(0.96); }
      }
      @keyframes abNotifShake {
        0%, 100% { transform:translateX(0); }
        20% { transform:translateX(-8px); }
        40% { transform:translateX(8px); }
        60% { transform:translateX(-8px); }
        80% { transform:translateX(8px); }
      }
      .ab-notif-stack { position:fixed; z-index:310; display:flex; flex-direction:column; gap:6px; pointer-events:none; max-width:min(265px, 82vw); }
      .ab-notif-top-center { top:48px; left:50%; transform:translateX(-50%); align-items:center; width:min(265px, 82vw); }
      .ab-notif-top-right { top:52px; right:146px; align-items:flex-end; width:min(238px, 70vw); }
      .ab-notif-bottom-right { bottom:80px; right:14px; align-items:flex-end; width:min(238px, 70vw); }
      @media (max-width:520px) { .ab-notif-top-right { right:12px; top:198px; } }
      .ab-notif-card { pointer-events:auto; width:100%; border-radius:13px; padding:7px 10px; color:#fff8e7; backdrop-filter:blur(8px); -webkit-backdrop-filter:blur(8px); box-shadow:0 8px 20px rgba(0,0,0,0.62), inset 0 1px 0 rgba(255,255,255,0.22); animation:abNotifIn 300ms cubic-bezier(0.22,1,0.36,1) both; touch-action:pan-y; transition:transform 0.18s ease, opacity 0.18s ease; }
      .ab-notif-card.lvl-critical { background:linear-gradient(180deg, rgba(127,29,29,0.94), rgba(69,10,10,0.96)); border:1.8px solid #f87171; animation:abNotifIn 350ms cubic-bezier(0.22,1,0.36,1) both, abNotifShake 420ms ease-in-out 360ms 1; }
      .ab-notif-card.lvl-high { background:linear-gradient(180deg, rgba(120,53,15,0.92), rgba(67,20,7,0.95)); border:1.6px solid #fb923c; }
      .ab-notif-card.lvl-medium { background:linear-gradient(180deg, rgba(46,38,18,0.92), rgba(22,19,11,0.95)); border:1.5px solid #facc15; }
      .ab-notif-card.lvl-low { background:linear-gradient(180deg, rgba(20,58,38,0.90), rgba(10,32,21,0.94)); border:1.4px solid #4ade80; }
      .ab-notif-card.exiting { animation:abNotifOut 250ms ease-out forwards !important; }
      .ab-notif-head { display:flex; align-items:center; gap:8px; }
      .ab-notif-ico { width:28px; height:28px; border-radius:9px; background:rgba(0,0,0,0.32); display:flex; align-items:center; justify-content:center; font-size:16px; flex-shrink:0; }
      .ab-notif-title { flex:1; font-size:12px; font-weight:900; color:#fef08a; line-height:1.35; }
      .ab-notif-card.lvl-critical .ab-notif-title { color:#fecaca; }
      .ab-notif-x { width:22px; height:22px; border-radius:7px; border:none; background:rgba(255,255,255,0.12); color:#e2e8f0; font-size:11px; cursor:pointer; flex-shrink:0; }
      .ab-notif-div { height:1px; background:rgba(255,255,255,0.18); margin:6px 0 6px 0; }
      .ab-notif-body { font-size:10.8px; color:#f1f5f9; line-height:1.55; display:-webkit-box; -webkit-line-clamp:3; -webkit-box-orient:vertical; overflow:hidden; }
      .ab-notif-act { margin-top:7px; width:100%; padding:6px 10px; border-radius:9px; border:1px solid rgba(255,255,255,0.35); background:rgba(255,255,255,0.16); color:#fffbeb; font-family:inherit; font-size:11px; font-weight:800; cursor:pointer; }
      .ab-notif-card.lvl-critical .ab-notif-act { background:linear-gradient(180deg, #dc2626, #991b1b); border-color:#fecaca; }
      .ab-notif-card.lvl-high .ab-notif-act { background:linear-gradient(180deg, #d97706, #92400e); border-color:#fde68a; }
      @keyframes abTutPulse { 0%,100% { box-shadow:0 0 0 3px #facc15, 0 0 18px rgba(250,204,21,0.85); } 50% { box-shadow:0 0 0 6px #fef08a, 0 0 28px rgba(250,204,21,1); } }
      .ab-tut-backdrop { position:fixed; inset:0; background:rgba(6,8,14,0.62); z-index:285; pointer-events:auto; }
      .ab-tut-banner { position:fixed; top:56px; left:50%; transform:translateX(-50%); z-index:298; width:min(360px,92vw); padding:10px 14px; border-radius:16px; background:linear-gradient(180deg, rgba(38,32,20,0.94), rgba(18,15,10,0.96)); border:2px solid #facc15; color:#fffbeb; font-size:12px; font-weight:800; text-align:center; line-height:1.65; box-shadow:0 12px 28px rgba(0,0,0,0.75); pointer-events:none; }
      .ab-tut-lift { z-index:295 !important; }
      .ab-tut-target { position:relative; z-index:296 !important; pointer-events:auto !important; animation:abTutPulse 1.3s ease-in-out infinite !important; }
      .ab-tut-dim { opacity:0.32 !important; filter:grayscale(0.85) !important; pointer-events:none !important; }
      .ab-cine-top, .ab-cine-bot { position:fixed; left:0; right:0; height:10vh; min-height:54px; max-height:92px; background:#050608; z-index:340; pointer-events:auto; transition:transform 0.45s ease; }
      .ab-cine-top { top:0; border-bottom:1.5px solid rgba(250,204,21,0.45); }
      .ab-cine-bot { bottom:0; border-top:1.5px solid rgba(250,204,21,0.45); display:flex; align-items:center; justify-content:space-between; padding:0 16px; gap:10px; }
      .ab-cine-sub { flex:1; color:#fef9c3; font-size:12px; font-weight:800; line-height:1.55; text-align:center; text-shadow:0 1px 4px #000; }
      .ab-tut-quest { position:fixed; top:52px; left:50%; transform:translateX(-50%); z-index:262; width:min(360px, 92vw); padding:9px 12px; border-radius:15px; background:linear-gradient(180deg, rgba(32,28,20,0.90), rgba(14,13,10,0.94)); border:1.6px solid rgba(250,204,21,0.8); box-shadow:0 10px 24px rgba(0,0,0,0.68); color:#fffbeb; pointer-events:auto; }
      .ab-tut-quest-head { display:flex; align-items:center; justify-content:space-between; gap:6px; margin-bottom:4px; }
      .ab-tut-quest-title { font-size:11.5px; font-weight:900; color:#fde047; }
      .ab-tut-quest-badge { font-size:9.5px; padding:1px 7px; border-radius:999px; background:rgba(250,204,21,0.18); border:1px solid rgba(250,204,21,0.5); color:#fef08a; font-weight:800; }
      .ab-tut-quest-desc { font-size:10.6px; color:#e2e8f0; line-height:1.55; margin-bottom:6px; }
      .ab-tut-quest-acts { display:flex; gap:6px; }
    `;
    document.head.appendChild(styleEl);
  }

  // =========================================================
  // بخش ۱۲ — سیستم اعلان‌های شناور (۴ سطح اولویت، صف، ادغام، Cooldown 5s و صدا)
  // =========================================================
  const NOTIF_CONFIG = {
    critical: { weight: 4, durationMs: 8000, slot: "top-center",   sound: "alarm" },
    high:     { weight: 3, durationMs: 5000, slot: "top-center",   sound: "message" },
    medium:   { weight: 2, durationMs: 4000, slot: "top-right",    sound: "soft" },
    low:      { weight: 1, durationMs: 3000, slot: "bottom-right", sound: "none" }
  };
  const MAX_ACTIVE_NOTIFS = 3;
  const NOTIF_COOLDOWN_MS = 5000;
  let activeNotifs = [];
  let notifQueue = [];
  const notifCooldownMap = new Map();
  let notifAudioCtx = null;

  function playNotifSound(kind) {
    if (!kind || kind === "none") return;
    try {
      const s = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null") || {};
      if (s.muted) return;
      const master = (s.masterVol != null ? Number(s.masterVol) : 85) / 100;
      const sfx = (s.sfxVol != null ? Number(s.sfxVol) : 80) / 100;
      const vol = Math.max(0, Math.min(0.35, master * sfx * 0.25));
      if (vol <= 0.005) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!notifAudioCtx) notifAudioCtx = new AudioCtx();
      if (notifAudioCtx.state === "suspended") notifAudioCtx.resume().catch(() => {});
      const now = notifAudioCtx.currentTime;
      const playTone = (freq, startOff, dur, type = "sine", gainScale = 1) => {
        const osc = notifAudioCtx.createOscillator();
        const g = notifAudioCtx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now + startOff);
        g.gain.setValueAtTime(0.0001, now + startOff);
        g.gain.exponentialRampToValueAtTime(vol * gainScale, now + startOff + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + startOff + dur);
        osc.connect(g); g.connect(notifAudioCtx.destination);
        osc.start(now + startOff); osc.stop(now + startOff + dur + 0.02);
      };
      if (kind === "alarm") {
        playTone(620, 0, 0.16, "triangle", 1.0);
        playTone(460, 0.17, 0.18, "triangle", 1.0);
        playTone(620, 0.37, 0.16, "triangle", 0.9);
      } else if (kind === "message") {
        playTone(587, 0, 0.12, "sine", 0.85);
        playTone(880, 0.11, 0.16, "sine", 0.85);
      } else if (kind === "soft") {
        playTone(523, 0, 0.15, "sine", 0.65);
      }
    } catch (e) {}
  }

  function getNotifContainer(slot) {
    if (!hudRoot) return null;
    return hudRoot.querySelector(`#ab-notif-${slot}`);
  }

  function dismissNotif(entry, fromSwipe = false) {
    if (!entry || entry.dismissed) return;
    entry.dismissed = true;
    clearTimeout(entry.timer);
    if (entry.el) {
      if (!fromSwipe) entry.el.classList.add("exiting");
      setTimeout(() => {
        entry.el?.remove();
        activeNotifs = activeNotifs.filter(x => x !== entry);
        flushNotifQueue();
      }, fromSwipe ? 210 : 250);
    } else {
      activeNotifs = activeNotifs.filter(x => x !== entry);
      flushNotifQueue();
    }
  }

  function renderNotifEntry(entry) {
    const cfg = NOTIF_CONFIG[entry.level] || NOTIF_CONFIG.low;
    const container = getNotifContainer(cfg.slot);
    if (!container) return;
    const card = document.createElement("div");
    card.className = `ab-notif-card lvl-${entry.level}`;
    const hasDetails = Boolean(entry.details && String(entry.details).trim());
    card.innerHTML = `
      <div class="ab-notif-head">
        <div class="ab-notif-ico" style="width:24px;height:24px;font-size:14px;">${entry.icon || "🔔"}</div>
        <div class="ab-notif-title" style="font-size:11px;">${entry.title || ""}</div>
      </div>
      ${hasDetails ? `<div class="ab-notif-div" style="margin:4px 0;"></div><div class="ab-notif-body" style="font-size:10px;">${entry.details}</div>` : ""}
      ${entry.actionLabel ? `<button class="ab-notif-act" style="margin-top:5px;padding:4px 8px;font-size:10px;">${entry.actionLabel}</button>` : ""}
    `;
    let _swX0 = null, _swDx = 0;
    card.addEventListener("animationend", () => { card.style.animation = "none"; }, { once: true });
    card.addEventListener("pointerdown", (e) => {
      if (e.target && e.target.closest("button")) return;
      _swX0 = e.clientX; _swDx = 0;
      card.style.animation = "none";
      card.style.transition = "none";
      if (card.setPointerCapture) { try { card.setPointerCapture(e.pointerId); } catch (err) {} }
    });
    card.addEventListener("pointermove", (e) => {
      if (_swX0 === null) return;
      _swDx = e.clientX - _swX0;
      card.style.transform = `translateX(${_swDx}px)`;
      card.style.opacity = String(Math.max(0.15, 1 - Math.abs(_swDx) / 150));
    });
    const _endSwipe = () => {
      if (_swX0 === null) return;
      _swX0 = null;
      card.style.transition = "transform 0.22s ease-out, opacity 0.22s ease-out";
      if (Math.abs(_swDx) >= 42) {
        card.style.animation = "none";
        card.style.transform = `translateX(${_swDx > 0 ? 320 : -320}px)`;
        card.style.opacity = "0";
        dismissNotif(entry, true);
      } else {
        card.style.transform = "translateX(0)";
        card.style.opacity = "1";
      }
      _swDx = 0;
    };
    card.addEventListener("pointerup", _endSwipe);
    card.addEventListener("pointercancel", _endSwipe);
    card.querySelector(".ab-notif-act")?.addEventListener("click", () => {
      try { entry.onAction?.(); } catch (e) {}
      dismissNotif(entry);
    });
    entry.el = card;
    container.appendChild(card);
    activeNotifs.push(entry);
    playNotifSound(cfg.sound);
    entry.timer = setTimeout(() => dismissNotif(entry), cfg.durationMs);
  }

  function flushNotifQueue() {
    if (!hudRoot || !notifQueue.length) return;
    notifQueue.sort((a, b) => (NOTIF_CONFIG[b.level]?.weight || 1) - (NOTIF_CONFIG[a.level]?.weight || 1));
    while (activeNotifs.length < MAX_ACTIVE_NOTIFS && notifQueue.length > 0) {
      renderNotifEntry(notifQueue.shift());
    }
  }

  function notify(opts = {}) {
    if (!hudRoot) return;
    const level = NOTIF_CONFIG[opts.level] ? opts.level : "low";
    const typeKey = opts.type || `${level}_${opts.title || ""}`;
    const now = Date.now();

    // ادغام هم‌نوع‌ها (مثلاً ۲۰ گندم + ۲۰ گندم -> ۴۰ گندم)
    if (opts.mergeKey) {
      const existing = activeNotifs.find(x => !x.dismissed && x.mergeKey === opts.mergeKey)
        || notifQueue.find(x => x.mergeKey === opts.mergeKey);
      if (existing) {
        existing.mergeAmount = (Number(existing.mergeAmount) || 0) + (Number(opts.mergeAmount) || 0);
        existing.mergeCoins = (Number(existing.mergeCoins) || 0) + (Number(opts.mergeCoins) || 0);
        if (typeof existing.formatMerge === "function") {
          const fmt = existing.formatMerge(existing.mergeAmount, existing.mergeCoins);
          if (fmt.title) existing.title = fmt.title;
          if (fmt.details) existing.details = fmt.details;
        }
        if (existing.el) {
          const tEl = existing.el.querySelector(".ab-notif-title");
          const bEl = existing.el.querySelector(".ab-notif-body");
          if (tEl) tEl.textContent = existing.title;
          if (bEl && existing.details) bEl.textContent = existing.details;
          clearTimeout(existing.timer);
          existing.timer = setTimeout(() => dismissNotif(existing), (NOTIF_CONFIG[existing.level] || NOTIF_CONFIG.medium).durationMs);
        }
        return;
      }
    }

    // Cooldown هر نوع: ۵ ثانیه (برای اعلان‌های رویدادی، نه فیدبک مستقیم کلیک کاربر)
    const lastAt = notifCooldownMap.get(typeKey) || 0;
    if (!opts.mergeKey && !opts.skipCooldown && (now - lastAt) < NOTIF_COOLDOWN_MS) return;
    if (!opts.skipCooldown) notifCooldownMap.set(typeKey, now);

    const entry = {
      type: typeKey,
      level,
      icon: opts.icon || (level === "critical" ? "🚨" : (level === "high" ? "🟠" : (level === "medium" ? "✨" : "✅"))),
      title: opts.title || "",
      details: opts.details || "",
      actionLabel: opts.actionLabel || "",
      onAction: opts.onAction || null,
      mergeKey: opts.mergeKey || null,
      mergeAmount: opts.mergeAmount || 0,
      mergeCoins: opts.mergeCoins || 0,
      formatMerge: opts.formatMerge || null,
      dismissed: false,
      el: null,
      timer: null
    };

    // بحرانی صف را قطع می‌کند
    if (level === "critical") {
      if (activeNotifs.length >= MAX_ACTIVE_NOTIFS) {
        const victim = activeNotifs.slice().sort((a, b) => (NOTIF_CONFIG[a.level]?.weight || 1) - (NOTIF_CONFIG[b.level]?.weight || 1))[0];
        if (victim) {
          clearTimeout(victim.timer);
          victim.dismissed = true;
          victim.el?.remove();
          activeNotifs = activeNotifs.filter(x => x !== victim);
        }
      }
      renderNotifEntry(entry);
      return;
    }

    if (activeNotifs.length < MAX_ACTIVE_NOTIFS) {
      renderNotifEntry(entry);
    } else {
      notifQueue.push(entry);
      notifQueue.sort((a, b) => (NOTIF_CONFIG[b.level]?.weight || 1) - (NOTIF_CONFIG[a.level]?.weight || 1));
    }
  }

  function toast(msg, isError = false) {
    notify({
      type: isError ? `err_${String(msg).slice(0, 18)}` : `low_${String(msg).slice(0, 18)}`,
      level: isError ? "high" : "low",
      icon: isError ? "⚠️" : "✅",
      title: isError ? "توجه کدخدا" : "انجام شد",
      details: String(msg || ""),
      skipCooldown: true
    });
  }

  function renderNotStartedBox(icon, title, sub) { return `<div class="ab-lock-box"><div class="lb-ico">${icon}</div><div class="lb-title">${title}</div><div class="lb-sub">${sub}</div></div>`; }
  function syncDrawer() {
    const c = hudRoot?.querySelector("#ab-drawer-corner"), a = hudRoot?.querySelector("#ab-drawer-arrow");
    if (c) c.classList.toggle("open", isDrawerOpen);
    if (a) a.textContent = isDrawerOpen ? "▲" : "▼";
  }
  function closeDrawer() {
    if (!isDrawerOpen) return;
    isDrawerOpen = false;
    syncDrawer();
  }
  function closePopover() { activePopover = null; popoverEl?.classList.add("ab-hidden"); }

  function openStatPopover(kind) {
    if (!popoverEl) return;
    closeDrawer();
    if (activePopover === kind) { closePopover(); return; }
    activePopover = kind;
    const st = getSafeEconomyState(), metrics = computeNeighborhoodMetrics(st);
    const hiredTotal = window.ABADINO_WORKFORCE?.getAllHired ? window.ABADINO_WORKFORCE.getAllHired().length : 0;
    const spdPct = Math.round((getBuildSpeedMultiplier() - 1) * 100);
    let title = "", body = "";
    if (kind === "pop") {
      const hiredList = window.ABADINO_WORKFORCE?.getAllHired ? window.ABADINO_WORKFORCE.getAllHired() : [];
      const totalWage = hiredList.reduce((acc, w) => acc + Math.max(0, Number(w.dailyWage) || 0), 0);
      const wageStatus = st.workersPausedUnpaid ? `<span style="color:#fca5a5;">متوقف (کمبود سکه)</span>` : `<span style="color:#4ade80;">فعال</span>`;
      title = "👥 جمعیت و کارگران (تفکیک‌شده)";
      body = `<div class="ab-pop-row"><span>جمعیت ساکن (مالیات‌دهنده)</span><strong>${toFa(st.population)} / ${toFa(st.populationCap)} نفر</strong></div><div class="ab-pop-row"><span>کارگران استخدام‌شده (مستقل)</span><strong>${toFa(hiredTotal)} نفر (${wageStatus})</strong></div><div class="ab-pop-row"><span>دستمزد کارگران (هر ۱۰ دقیقه)</span><strong>🪙 ${fmtNum(totalWage)} سکه</strong></div><div class="ab-pop-note">جمعیت فقط از خانه‌ها می‌آید و مالیات می‌دهد (رضایت زیر ۳۰٪ باعث خروج می‌شود). کارگران از پنجره استخدام جذب می‌شوند و به ظرفیت خانه وابسته نیستند.</div>`;
    }
    else if (kind === "worker") { title = "🔨 وضعیت بناهای ساخت‌وساز"; body = `<div class="ab-pop-row"><span>بناهای آماده به کار</span><strong>${toFa(Math.max(0, st.buildersTotal - st.buildersBusy))} نفر</strong></div><div class="ab-pop-row"><span>کل بناهای ساخت‌وساز</span><strong>${toFa(st.buildersTotal)} / ۶ نفر</strong></div><div class="ab-pop-note">منبع بناها: میدان مرکزی (+۱)، سرای بناها سطح ۱ تا ۳ (+۱ در هر سطح)، دارالحکومه سطح ۱۰ (+۱) و سطح ۱۵ (+۱).</div>`; }
    else {
      const bd = metrics.breakdown || { base: 72, buildings: 0, resources: 8, tax: 0 };
      const fmtSign = v => (v > 0 ? `+${toFa(v)}` : toFa(v));
      title = `😊 رضایت مردم (${toFa(metrics.satisfaction)}٪)`;
      body = `
        <div class="ab-pop-row"><span>رضایت پایه</span><strong>${toFa(bd.base)}</strong></div>
        <div class="ab-pop-row"><span>بونوس سازه‌ها (سقف ۴۰)</span><strong style="color:#4ade80;">+${toFa(bd.buildings)}</strong></div>
        <div class="ab-pop-row"><span>پوشش خدمات و نیازها (−۲۰ تا +۲۰)</span><strong style="color:${(bd.coverage || 0) >= 0 ? "#4ade80" : "#fca5a5"};">${fmtSign(bd.coverage || 0)}</strong></div>
        ${(bd.decrees || 0) > 0 ? `<div class="ab-pop-row"><span>فرمان‌های دیوان (جشن/جیره)</span><strong style="color:#4ade80;">+${toFa(bd.decrees)}</strong></div>` : ""}
        <div class="ab-pop-row"><span>اثر آب و غذا</span><strong style="color:${bd.resources >= 0 ? "#4ade80" : "#fca5a5"};">${fmtSign(bd.resources)}</strong></div>
        <div class="ab-pop-row"><span>اثر مالیات (${toFa(st.taxRate ?? 10)}٪)</span><strong style="color:${bd.tax >= 0 ? "#4ade80" : "#fca5a5"};">${fmtSign(bd.tax)}</strong></div>
        ${(bd.crisis || 0) < 0 ? `<div class="ab-pop-row"><span>جریمه بحران (قحطی/حمله)</span><strong style="color:#fca5a5;">${toFa(bd.crisis)}</strong></div>` : ""}
        <div class="ab-pop-note">بالای ۸۰٪: رشد سریع جمعیت (+۲/روز) • ۶۰ تا ۸۰٪: رشد عادی (+۱/روز) • زیر ۳۰٪: ترک آبادی (−۱/روز).</div>
      `;
    }
    popoverEl.innerHTML = `<div class="ab-pop-head"><span class="ab-pop-title">${title}</span><button class="ab-pop-close" id="ab-pop-x">✕</button></div><div>${body}</div>`;
    popoverEl.querySelector("#ab-pop-x").addEventListener("click", closePopover);
    popoverEl.classList.remove("ab-hidden");
  }

  function openResourceModal(resKey) {
    const st = getSafeEconomyState();
    if (resKey === "storage") { openTreasury(); return; }
    if (resKey === "level") {
      const eco = window.ABADINO_ECONOMY;
      const lInfo = eco?.getLeagueInfo ? eco.getLeagueInfo() : { current: { icon: "🥉", name: "برنز", bonusLabel: "پایه", minScore: 0 }, next: { icon: "🥈", name: "نقره", minScore: 1000 }, score: 0, progressPct: 0, breakdown: { darolScore: 0, popScore: 0, wealthScore: 0, buildingsScore: 0, badgesScore: 0, workersScore: 0, total: 0 } };
      const bd = lInfo.breakdown;
      const leagues = eco?.LEAGUES || [];
      const leaguesHtml = leagues.map(lg => {
        const isCur = lg.id === lInfo.current.id;
        const unlocked = lInfo.score >= lg.minScore;
        return `<div class="ab-row-item" style="${isCur ? "border-color:#facc15;background:rgba(250,204,21,0.14);" : (unlocked ? "" : "opacity:0.55;")}">
          <span>${lg.icon} <strong>${lg.name}</strong> ${isCur ? '<span style="color:#4ade80;font-size:10px;">(فعلی)</span>' : ""}</span>
          <span style="font-size:10.5px;color:#cbd5e1;">${fmtNum(lg.minScore)} امتیاز</span>
          <strong style="color:#fde047;">${lg.bonusLabel}</strong>
        </div>`;
      }).join("");

      openModal(`${lInfo.current.icon} پیشرفت و لیگ (${lInfo.current.name})`, `
        <div class="ab-row-item"><span>⭐ سطح آبادی</span><strong>سطح ${toFa(st.level)} (${fmtNum(st.xp)} / ${fmtNum(st.xpNext)} تجربه)</strong></div>
        <div class="ab-row-item" style="border-color:#facc15;background:rgba(250,204,21,0.12);">
          <span>🏆 امتیاز کل آبادی</span>
          <strong style="color:#fde047;font-size:13.5px;">${fmtNum(lInfo.score)} امتیاز</strong>
        </div>
        <div class="ab-prog-wrap"><div class="ab-prog-fill" style="width:${lInfo.progressPct}%;"></div></div>
        <div style="font-size:10.5px;color:#cbd5e1;text-align:center;margin-bottom:9px;">
          ${lInfo.next ? `تا لیگ بعدی (${lInfo.next.icon} ${lInfo.next.name}): <strong>${fmtNum(Math.max(0, lInfo.next.minScore - lInfo.score))}</strong> امتیاز باقی مانده` : "👑 به بالاترین لیگ بازی رسیده‌اید!"}
        </div>
        <div class="ab-sec-label">📊 ریز محاسبه امتیاز کل</div>
        <div class="ab-stat-cards">
          <div class="ab-stat-card"><div class="sc-lbl">🏰 دارالحکومه (×۱۰۰)</div><div class="sc-val">${fmtNum(bd.darolScore)}</div></div>
          <div class="ab-stat-card"><div class="sc-lbl">👥 جمعیت (×۵)</div><div class="sc-val">${fmtNum(bd.popScore)}</div></div>
          <div class="ab-stat-card"><div class="sc-lbl">🪙 ثروت (÷۱۰)</div><div class="sc-val">${fmtNum(bd.wealthScore)}</div></div>
          <div class="ab-stat-card"><div class="sc-lbl">🏗️ سازه‌ها (×۱۰)</div><div class="sc-val">${fmtNum(bd.buildingsScore)}</div></div>
          <div class="ab-stat-card"><div class="sc-lbl">🏅 نشان‌ها (×۲۰)</div><div class="sc-val">${fmtNum(bd.badgesScore)}</div></div>
          <div class="ab-stat-card"><div class="sc-lbl">👷 کارگران (×۵)</div><div class="sc-val">${fmtNum(bd.workersScore)}</div></div>
        </div>
        <div class="ab-sec-label">🏆 لیگ‌های ۶گانه و بونوس تولید</div>
        ${leaguesHtml}
      `);
    }
    else if (resKey === "coins") openModal("🪙 خزانه سکه", `<div class="ab-row-item"><span>موجودی</span><strong>${fmtNum(st.coins)} / ${fmtNum(st.coinsCap)} سکه</strong></div>`);
    else if (resKey === "water") openModal("💧 ذخایر آب", `<div class="ab-row-item"><span>ذخیره</span><strong>${fmtNum(st.water)} / ${fmtNum(st.waterCap)}</strong></div>`);
    else openModal("🛢️ ذخایر نفت", `<div class="ab-row-item"><span>ذخیره</span><strong>${fmtNum(st.fuel)} / ${fmtNum(st.fuelCap)}</strong></div>`);
  }

  function getSpecsForType(type) {
    if (type === "central_plaza") return PLAZA_LEVEL_SPECS;
    if (type === "small_plaza") return SMALL_PLAZA_SPECS;
    if (type === "mosque") return MOSQUE_LEVEL_SPECS;
    if (type === "water_well") return WELL_LEVEL_SPECS;
    if (type === "ab_anbar") return AB_ANBAR_SPECS;
    if (type === "windcatcher") return WINDCATCHER_SPECS;
    if (type === "threshing_floor") return THRESHING_FLOOR_SPECS;
    if (type === "farm") return FARM_LEVEL_SPECS;
    if (type === "warehouse") return WAREHOUSE_SPECS;
    if (type === "qanat_mother_well") return QANAT_MOTHER_WELL_SPECS;
    if (type === "qanat_outlet") return QANAT_OUTLET_SPECS;
    if (type === "darol_hokomeh") return DAROL_LEVEL_SPECS;
    if (type === "noble_house") return NOBLE_HOUSE_SPECS;
    if (type === "builders_hall") return BUILDERS_HALL_SPECS;
    if (type === "darugheh") return DARUGHEH_SPECS;
    if (type === "fortress") return FORTRESS_SPECS;
    if (type === "caravanserai") return CARAVANSERAI_SPECS;
    if (type === "chapar") return CHAPAR_SPECS;
    if (type === "tileworks") {
      return [
        { lvl: 1, buildSec: 22, hp: 950,  reqCoins: 380,  reqWood: 55,  reqBrick: 85,  visual: "کارگاه کاشی‌پزی با کوره پایه و میز لعاب کاشی ساده", feature: "تولید کاشی ساده برای ساخت‌وساز و فروش محلی" },
        { lvl: 2, buildSec: 50, hp: 1700, reqCoins: 1150, reqWood: 130, reqBrick: 200, visual: "کوره پیشرفته، سردر لاجوردی و میز کاشی‌های فیروزه‌ای", feature: "تولید کاشی باکیفیت و فیروزه‌ای با ارزش فروش دو برابر" },
        { lvl: 3, buildSec: 95, hp: 2700, reqCoins: 2800, reqWood: 280, reqBrick: 420, visual: "کارگاه کاشی‌سازی شاهی با گنبد فیروزه‌ای و تاج زرین", feature: "حداکثر تولید کاشی ممتاز و سود صادراتی بسیار بالا" }
      ];
    }
    if (type === "souvenir_workshop") {
      const sv = getProvinceSouvenirName(getPlayerProvince());
      return [
        { lvl: 1, buildSec: 20, hp: 900,  reqCoins: 350,  reqWood: 50,  reqBrick: 75,  visual: "کارگاه سنتی قنادی با سایه‌بان و سینی‌های مسی", feature: `تولید سوغات اصیل منطقه شما: ${sv}` },
        { lvl: 2, buildSec: 45, hp: 1600, reqCoins: 1050, reqWood: 125, reqBrick: 190, visual: "تزئینات آجری، فانوس‌های ورودی و تنوع بیشتر سوغات", feature: `افزایش ۵۰٪ تولید و کیفیت ${sv}` },
        { lvl: 3, buildSec: 90, hp: 2600, reqCoins: 2500, reqWood: 260, reqBrick: 390, visual: "گنبد طلایی و سردر باشکوه سرای سوغات", feature: `حداکثر سود فروش ${sv} به کاروان‌ها و مسافران` }
      ];
    }
    const CUSTOM_UPGRADE_MAP = {
      bathhouse: ["گرمابه خشتی با گنبدهای نورگیر گلجام", "افزودن خزینه بزرگ‌تر، فانوس‌های ورودی و کنگره خشتی", "تکمیل تالار سربینه و افزایش حداکثری بهداشت و رضایت"],
      windmill: ["آسباد خشتی با دیواره‌های بادگیر و پره‌های چوبی", "تقویت دیواره بادگیر و افزایش سرعت چرخش پره‌ها", "پره‌های ۸تایی و حداکثر سرعت آرد کردن غلات"],
      watermill: ["آسیاب آبی سنگی-خشتی با چرخ‌آب چوبی", "تقویت جوی ورودی و چرخ‌آب پرقدرت‌تر", "آسیاب آبی دوگانه با حداکثر سرعت تولید آرد"],
      pigeon_tower: ["برج کبوتر مدور خشتی با ۴ برجک کناری", "افزایش ارتفاع برج و افزودن ۶ برجک لانه‌گذاری", "برج کبوتر شاهی با ۸ برجک و حداکثر تولید کود غنی"],
      livestock_pen: ["آغل محصور با آخور مسقف و گله پایه گاو و گوسفند", "تقویت حصار و افزودن دام‌های بیشتر به گله", "تکمیل آخور و حداکثر تولید گوشت و لبنیات"],
      stable: ["طویله مسقف با حصار چوبی و آبشخور سنگی", "گسترش اصطبل و نگهداری اسب‌های بارکش بیشتر", "طویله بزرگ با حداکثر ظرفیت چهارپایان"],
      hay_barn: ["کاه‌انبار طاق‌دار خشتی برای ذخیره علوفه", "افزودن کنگره خشتی و دو برابر شدن ظرفیت کاه", "انبار بزرگ علوفه با پوشش کامل در زمستان"],
      granary: ["انبار غله سه‌گنبدی برای نگهداری گندم و جو", "تقویت گنبدها و افزایش ظرفیت ذخیره غلات", "انبار غله شاهی با حداکثر ظرفیت ذخیره‌سازی"],
      bazaar: ["بازارچه سرپوشیده با ۵ حجره و گنبدهای خشتی", "گسترش سایه‌بان‌ها و رونق دادوستد روزانه", "بازارچه پررونق با حداکثر درآمد تجاری محله"],
      blacksmith: ["کارگاه آهنگری با کوره، دودکش و سندان", "افزودن فانوس و ابزارسازی سریع‌تر", "آهنگری استادکاران با تولید ابزارهای مستحکم"],
      bakery: ["نانوایی خشتی با تنور گنبدی و پیشخوان نان", "افزایش ظرفیت تنور برای پخت نان بیشتر", "نانوایی بزرگ محله با تأمین کامل نان اهالی"],
      zurkhaneh: ["زورخانه هشت‌ضلعی خشتی با گود و نورگیر", "افزودن کنگره و تقویت روحیه پهلوانی", "زورخانه باشکوه با حداکثر نشاط عمومی"],
      maktab: ["مکتب‌خانه خشتی با پنجره‌های ارسی و جاکفشی", "گسترش کلاس درس و آموزش کودکان بیشتر", "مکتب‌خانه جامع با بالاترین سطح دانش محله"],
      chaykhaneh: ["چای‌خانه خشتی با ایوان چوبی، تخت و سماور", "افزودن فانوس‌های شبانه و پذیرایی گرم‌تر", "چای‌خانه بزرگ و کانون صمیمیت اهالی"],
      hosseiniyeh: ["حسینیه خشتی با صحن محصور و گنبد", "افزایش ظرفیت صحن و پرچم‌های آیینی", "حسینیه جامع با حداکثر همبستگی معنوی"],
      saqakhaneh: ["سقاخانه هشت‌ضلعی با سنگاب آب گوارا", "تزئینات بیشتر و خنک‌تر ماندن آب رهگذران", "سقاخانه فاخر با حداکثر رضایت عابران"],
      coop: ["مرغداری بسته با سقف شیروانی و هواکش", "افزودن سیلو دانه و افزایش ظرفیت طیور", "مرغداری پیشرفته با حداکثر تولید تخم‌مرغ"],
      woodcutter: ["کلبه هیزم‌شکن جنگلی با کنده و الوار", "افزایش سرعت قطع و جمع‌آوری چوب", "کارگاه بزرگ الوارسازی با حداکثر تولید چوب"],
      fishery: ["کلبه صیادی ساحلی با قایق و توربافی", "افزودن فانوس ساحلی و صید بیشتر ماهی", "اسکله صیادی پررونق با حداکثر ذخیره ماهی"],
      brickworks: ["کوره خشت‌مالی و آجرپزی با دودکش", "افزایش ظرفیت کوره برای تولید خشت بیشتر", "کارگاه بزرگ آجرپزی با حداکثر تولید مصالح"],
      stone_quarry: ["معدن سنگ کوهستان با جرثقیل چوبی", "افزودن اتاقک معدن‌چیان و استخراج سریع‌تر", "معدن سنگ بزرگ با حداکثر تولید سنگ تراش‌خورده"],
      weaving_workshop: ["کارگاه بافندگی خشتی با رگال‌های پارچه", "افزودن دستگاه‌های بیشتر و تنوع پارچه", "کارگاه بزرگ نساجی با حداکثر تولید پوشاک"],
      silk_farm: ["تلمبار چوبی پرورش کرم ابریشم و برگ توت", "گسترش سبدهای پیله و تولید بیشتر ابریشم", "تلمبار بزرگ با حداکثر برداشت پیله مرغوب"],
      silk_reeling: ["کارگاه ابریشم‌کشی با دیگ مسی و چرخ نخ‌ریسی", "افزایش سرعت باز کردن پیله به نخ ابریشم", "کارگاه پیشرفته با حداکثر تولید ابریشم خام"],
      dyehouse: ["رنگرزخانه با ۴ خم رنگ طبیعی و داربست نخ", "افزایش کیفیت رنگ‌های طبیعی روناس و نیل", "رنگرزخانه استادکاران با بالاترین ارزش پارچه"],
      rosewater_workshop: ["کارگاه گلاب‌گیری با دیگ‌های مسی و گل محمدی", "تقطیر سریع‌تر و تولید گلاب ناب بیشتر", "گلاب‌گیری شاهی با بالاترین سود صادراتی"],
      carpet_workshop: ["کارگاه قالی‌بافی سه‌گنبدی با قالی‌های دستباف", "افزایش دارهای قالی و سرعت بافت", "کارگاه قالی‌بافی ممتاز برای تجارت راه ابریشم"],
      handicrafts_workshop: ["کارگاه صنایع دستی با ظروف میناکاری و خاتم", "افزایش ظرافت و ارزش آثار هنری", "سرای هنرمندان با بالاترین قیمت فروش"],
      coppersmith: ["کارگاه مسگری با کوره و ظروف مسی چکش‌کاری", "تولید سریع‌تر دیگ و ابریق‌های مسی", "مسگری بزرگ با حداکثر کیفیت ظروف"],
      pottery: ["کارگاه سفالگری با چرخ سفالگری و خمره‌ها", "کوره پخت بهتر و تولید کوزه‌های لعاب‌دار", "کارگاه سفالگری ممتاز با حداکثر تولید"],
      kababi: ["کبابی سنتی خشتی با منقل زغالی، دود و تخت", "افزودن کنگره و پذیرایی سریع‌تر از مشتریان", "کبابی پررونق و افزایش چشمگیر رضایت اهالی"],
      yakhchal: ["یخچال خشتی با گنبد مخروطی و دیوار سایه‌انداز", "دیوار سایه‌انداز بلندتر و ذخیره یخ بیشتر", "یخچال بزرگ با تأمین کامل یخ در تابستان"],
      small_mosque: ["مسجد محله تمام‌خشتی با ۴ دیوار، مناره و حوض", "افزودن کنگره‌های خشتی و گسترش شبستان", "مسجد محله باشکوه با آرامش و رضایت بالا"],
      darolshafa: ["دارالشفا با ۴ دیوار کامل، حوض آرامش و باغچه دارو", "افزایش اتاق‌های درمانی و سرعت مداوا", "دارالشفای جامع با حداکثر سلامت آبادی"],
      pharmacy: ["داروخانه و عطاری مستطیلی با سبد گیاهان و هاون", "تنوع بیشتر داروهای گیاهی و کنگره خشتی", "داروخانه مرکزی با تأمین کامل نسخه‌های حکیمان"],
      library: ["کتابخانه مستطیلی با رواق ستون‌دار و قفسه کتاب", "گسترش گنجینه نسخ خطی و کنگره خشتی", "کتابخانه جامع و مرکز دانش آبادی"],
      observatory: ["رصدخانه مدور خشتی با حلقه ذات‌الحلق چرخان", "افزایش ارتفاع برج رصد و دقت تقویم‌نگاری", "رصدخانه بزرگ با بالاترین شکوه علمی"],
      dokan: ["دکان سنتی خشتی با سایه‌بان، پیشخوان و ادویه", "افزودن کنگره خشتی و تنوع بیشتر کالاها", "دکان پررونق محله با درآمد سکه بالاتر"],
      timcheh: ["تیمچه سه‌گنبدی خشتی ویژه بازرگانان و کاروان‌ها", "گسترش حجره‌ها و جذب تاجران بیشتر", "تیمچه باشکوه با بالاترین سود تجاری"],
      mint: ["ضرابخانه بزرگ ۶×۵ با کوره ذوب، دودکش و سندان", "افزایش ظرفیت ضرب سکه و برجک‌های نگهبانی", "ضرابخانه شاهی با حداکثر درآمد خزانه"],
      treasury_house: ["خزانه‌خانه مستحکم با ۴ برجک و درِ آهنین", "افزایش امنیت و سقف نگهداری دارایی‌ها", "خزانه‌خانه شاهی با حداکثر ظرفیت ذخیره سکه"],
      divan_house: ["دیوان‌خانه با ایوان ستون‌دار برای ثبت اسناد", "گسترش دبیرخانه و سرعت امور اداری", "دیوان‌خانه عالی با حداکثر نظم حکومتی"],
      court_house: ["محکمه با ایوان ستون‌دار و ترازوی عدالت روی بام", "تسریع رسیدگی به دعاوی و افزایش اعتماد مردم", "دارالقضای عالی با بالاترین عدالت و رضایت"],
      tax_office: ["دفتر مالیات خشتی برای ثبت و وصول عوارض", "افزایش دقت و سرعت جمع‌آوری مالیات", "دفتر مالیات جامع با حداکثر نظم مالی"],
      post_office: ["پست‌خانه خشتی با پرچم پستی و صندوق بسته‌ها", "توزیع سریع‌تر نامه‌ها و بسته‌های اهالی", "پست‌خانه مرکزی با بیشترین سرعت ارتباطی"],
      gov_guesthouse: ["مهمان‌سرای حکومتی دوگنبدی با حوض فواره‌دار", "گسترش اتاق‌های اقامت مهمانان ویژه", "مهمان‌سرای شاهی با بالاترین اعتبار دیپلماتیک"],
      cemetery: ["گورستان وسیع ۱۴×۱۴ با مسیر سنگ‌فرش و سروها", "آراستگی بیشتر مسیرها و آرامگاه مرکزی", "آرامستان باوقار و کامل برای کل آبادی"],
      ghassalkhaneh: ["غسال‌خانه مستقل با حوض و سنگاب شست‌وشو", "بهبود فضای شست‌وشو و دسترسی آب", "غسال‌خانه کامل با حفظ کامل حرمت"],
      felt_workshop: ["کارگاه نمدمالی خشتی با رول‌های نمد سنتی", "افزایش سرعت مالش و تولید زیرانداز نمدی", "کارگاه بزرگ نمدمالی با محصولات بادوام"],
      woodturning: ["کارگاه خراطی با چرخ خراطی چرخان و الوار", "تولید سریع‌تر ظروف و پایه‌های چوبی ظریف", "کارگاه خراطی استادکاران با ارزش فروش بالا"],
      saddlery: ["کارگاه زین‌سازی با خرک چرم‌دوزی و ابزار", "تولید زین‌های باکیفیت‌تر برای اسب و چاپار", "کارگاه زین‌سازی شاهی با بالاترین دوام"],
      basketry: ["کارگاه سبدبافی با سبدهای حصیری و الیاف", "افزایش سرعت بافت سبدهای کاربردی", "کارگاه بزرگ سبدبافی با حداکثر تولید"],
      tannery: ["کارگاه دباغی با ۳ حوضچه آماده‌سازی پوست", "کیفیت بالاتر چرم و سرعت بیشتر دباغی", "دباغ‌خانه بزرگ با تأمین کامل چرم آبادی"],
      soap_workshop: ["کارگاه صابون‌پزی با ۳ دیگ و حوضچه صابون", "تولید صابون‌های گیاهی معطر و بهداشتی‌تر", "کارگاه بزرگ صابون‌پزی با افزایش سلامت مردم"],
      candle_workshop: ["کارگاه شمع‌سازی با دیگ موم و قالب‌های شمع", "تولید شمع‌های بادوام‌تر برای روشنایی شب", "کارگاه بزرگ شمع‌سازی با تأمین نور کل محله"],
      lime_kiln: ["کوره آهک‌پزی استوانه‌ای با توده آهک سفید", "پخت سریع‌تر آهک و ساروج ساختمانی", "کوره بزرگ آهک‌پزی با حداکثر تولید مصالح"],
      harness_workshop: ["کارگاه یراق‌سازی برای دهنه، رکاب و قفل فلزی", "تولید یراق‌آلات مستحکم‌تر برای اسب و دروازه", "کارگاه بزرگ یراق‌سازی با بالاترین کیفیت"],
      royal_menagerie: ["وحش سلطنتی با جایگاه شیر، آهو و طاووس", "بهبود محوطه و افزایش بازدید و نشاط مردم", "وحش سلطنتی باشکوه با بالاترین اعتبار آبادی"],
      persian_garden: ["باغ ایرانی چهارباغ با کوشک، جوی آب و فواره", "سرسبزی بیشتر باغچه‌ها و شکوه کوشک مرکزی", "باغ ایرانی شاهی با بالاترین آرامش و زیبایی"],
      pleasure_garden: ["باغ تفرج سرسبز با مسیر سنگ‌فرش و فواره", "افزودن نیمکت‌ها و سروهای بلندتر", "گردشگاه کامل با حداکثر نشاط خانواده‌ها"],
      wrestling_arena: ["میدان کشتی سنتی با گود خاکی و سکوها", "افزایش ظرفیت تماشاچیان و شور مسابقات", "میدان کشتی پهلوانی با بالاترین نشاط عمومی"],
      horse_racing: ["میدان اسب‌دوانی ۱۰×۶ با پیست، نرده و ۳ اسب", "توسعه جایگاه پلکانی تماشاچیان و سرعت مسابقه", "میدان اسب‌دوانی شاهی با بالاترین هیجان و اعتبار"],
      naqqalkhaneh: ["تالار هشت‌ضلعی نقال‌خانه برای شاهنامه‌خوانی", "بهبود فضای تالار و گردهمایی شبانه اهالی", "نقال‌خانه باشکوه و کانون فرهنگ حماسی"]
    };
    if (CUSTOM_UPGRADE_MAP[type]) {
      const [v1, v2, v3] = CUSTOM_UPGRADE_MAP[type];
      const t1 = getTierBuildSec(type, 240);
      return [
        { lvl: 1, buildSec: t1,                hp: 900,  reqCoins: 320,  reqWood: 55,  reqBrick: 75,  visual: v1, feature: v1 },
        { lvl: 2, buildSec: Math.round(t1 * 2), hp: 1650, reqCoins: 980,  reqWood: 130, reqBrick: 190, visual: v2, feature: v2 },
        { lvl: 3, buildSec: Math.round(t1 * 4), hp: 2700, reqCoins: 2450, reqWood: 270, reqBrick: 400, visual: v3, feature: v3 }
      ];
    }
    if (type === "house") return HOUSE_LEVEL_SPECS;
    if (type === "watchtower") {
      return [
        { lvl: 1, buildSec: 20, hp: 1400, reqCoins: 420,  reqWood: 60,  reqBrick: 110, visual: "برج دیده‌بانی خشتی به ارتفاع ۷ مربع با کنگره و نگهبان", feature: "دیدبانی اطراف آبادی و افزایش امنیت مسیرها" },
        { lvl: 2, buildSec: 45, hp: 2300, reqCoins: 1150, reqWood: 140, reqBrick: 260, visual: "تقویت دیواره خشتی، افزودن کتیبه کنگره‌دار و تیرک‌های چوبی", feature: "گسترش دید نگهبانان و استحکام بالاتر برج" },
        { lvl: 3, buildSec: 85, hp: 3500, reqCoins: 2600, reqWood: 280, reqBrick: 520, visual: "برج دیده‌بانی شاهی با طاق‌نماهای خشتی و مشعل نگهبانی", feature: "حداکثر امنیت و دیدبانی شبانه‌روزی" }
      ];
    }
    if (type === "city_wall") {
      return [
        { lvl: 1, buildSec: 0,  hp: 2000, reqCoins: 120,  reqWood: 15,  reqBrick: 65,  visual: "دیوار بزرگ خشتی به ارتفاع ۴ مربع با راهروی نگهبانی و کنگره", feature: "محصور کردن و حفاظت از پیرامون آبادی" },
        { lvl: 2, buildSec: 0,  hp: 3400, reqCoins: 420,  reqWood: 40,  reqBrick: 160, visual: "دیوار خشتی تقویت‌شده با پشت‌بند و کنگره‌های بلندتر", feature: "افزایش مقاومت دیوار دفاعی" },
        { lvl: 3, buildSec: 0,  hp: 5200, reqCoins: 980,  reqWood: 90,  reqBrick: 340, visual: "باروی مستحکم خشتی با تیرهای چوبی مهاربند و کنگره دوبل", feature: "بالاترین سطح استحکام حصار شهر" }
      ];
    }
    if (type === "city_gate") {
      return [
        { lvl: 1, buildSec: 900,  hp: 4800, reqCoins: 1600, reqWood: 220, reqBrick: 480, visual: "دروازه گنبدی خشتی با سردر باز (ارتفاع ۶ مربع)، دو لت در ۴ مربعی و ۲ برج ۷ مربعی با نگهبان", feature: "ورودی باشکوه و امن آبادی متصل به دیوارهای شهر" },
        { lvl: 2, buildSec: 1800, hp: 7400, reqCoins: 3800, reqWood: 460, reqBrick: 980, visual: "افزودن طاق‌نماهای خشتی، تقویت برج‌ها و کوبه‌های آهنین دروازه", feature: "افزایش امنیت و شکوه ورودی شهر" },
        { lvl: 3, buildSec: 3600, hp: 11000, reqCoins: 8200, reqWood: 920, reqBrick: 1900, visual: "دروازه شاهی با گنبد خشتی مرتفع، مشعل‌های برج‌ها و کنگره‌های کامل", feature: "بالاترین شکوه و امنیت دروازه اصلی آبادی" }
      ];
    }
    return [
      { lvl: 1, buildSec: 20, hp: 900,  reqCoins: 300,  reqWood: 50,  reqBrick: 80,  visual: "بنای اصیل خشتی با معماری سنتی ایرانی", feature: "فعال‌سازی کاربری اصلی سازه" },
      { lvl: 2, buildSec: 45, hp: 1600, reqCoins: 950,  reqWood: 120, reqBrick: 200, visual: "افزایش جزئیات خشتی، طاق‌نما و کنگره‌های دور بام", feature: "افزایش ۵۰٪ کارایی و شکوه سازه" },
      { lvl: 3, buildSec: 90, hp: 2600, reqCoins: 2300, reqWood: 260, reqBrick: 420, visual: "تکمیل نهایی با ایوان، بادگیرک و جزئیات فاخر خشتی", feature: "حداکثر بهره‌وری و اعتبار در آبادی" }
    ];
  }

  function hideBuildingActionBar() {
    selectedBuildingId = null;
    hudRoot?.querySelector("#ab-action-bar")?.classList.add("ab-hidden");
    hudRoot?.querySelector("#ab-build-dock")?.classList.remove("ab-hidden");
    if (!window.ABADINO_VILLAGE?.getGlobalCoverageState?.()?.active) { window.ABADINO_VILLAGE?.hideCoverageOverlay?.(false); hideCoverageMapBar(false); }
  }

  function startRoadDeleteTool(startX = null, startZ = null) {
    closeModal();
    hideBuildingActionBar();
    const def = { type: "road_delete", name: "راه و جوی", tilesW: 1, tilesD: 1 };
    if (typeof startX === "number" && typeof startZ === "number") {
      def.startX = startX;
      def.startZ = startZ;
    }
    if (window.ABADINO_VILLAGE?.startBuildingPlacement?.(def)) {
      showPlacementBar("راه و جوی", false, 0, false, false, false, false, true, false, false);
    }
  }

  function openCropSelectModal(farmId) {
    const fm = window.ABADINO_FARMING;
    if (!fm) { toast("ماژول کشاورزی بارگذاری نشده است.", true); return; }
    const prov = getPlayerProvince();
    const prof = fm.getProvinceProfile(prov);
    const sorted = fm.getSortedCropsForProvince(prov);
    const fresh = getPlacedBuildings().find(x => x.id === farmId);
    if (!fresh) return;

    const cardsHtml = sorted.map(({ crop, suit }) => {
      const estYield = fm.calculateFarmYield(Object.assign({}, fresh, { cropType: crop.id }), prov);
      return `
        <div class="ab-crop-card ${suit.tier}">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:5px;">
            <strong style="font-size:12.5px;color:#fde68a;">${crop.icon} ${crop.name}</strong>
            <span class="ab-badge" style="background:rgba(0,0,0,0.42);color:${suit.color};border:1px solid ${suit.color};">${suit.badge}</span>
          </div>
          <div style="font-size:10.5px;color:#e2e8f0;line-height:1.6;margin-bottom:5px;">${crop.desc}</div>
          <div class="ab-cost-pills" style="margin-bottom:7px;">
            <span class="ab-cost-pill">🗓️ فصل: ${crop.season}</span>
            <span class="ab-cost-pill">⏱️ رشد: ${crop.growDurationLabel}</span>
            <span class="ab-cost-pill">💧 آب: ${crop.waterNeed}</span>
            <span class="ab-cost-pill">📦 برداشت تخمینی: ${fmtNum(estYield)} واحد</span>
          </div>
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <span style="font-size:10px;color:${suit.color};">${suit.note}</span>
            <button class="ab-btn-gold" data-plant-crop="${crop.id}" style="white-space:nowrap;">🌱 انتخاب و کاشت</button>
          </div>
        </div>
      `;
    }).join("");

    const box = openModal("🌾 چه محصولی می‌خواهید در این زمین بکارید؟", `
      <div class="ab-pop-note" style="margin-top:0;margin-bottom:10px;">
        <strong>اقلیم آبادی شما (${prof.name}):</strong> ${prof.climate}<br>
        <span style="color:#fde047;">محصولات دارای نشان ★ مزیت برتر اقلیم شما هستند و محصول بیشتر و سریع‌تری می‌دهند.</span>
      </div>
      ${cardsHtml}
    `);

    if (!box) return;
    box.querySelectorAll("button[data-plant-crop]").forEach(btn => {
      btn.addEventListener("click", () => {
        const cropId = btn.dataset.plantCrop;
        const res = window.ABADINO_VILLAGE?.plantCropOnFarm?.(farmId, cropId);
        if (res && res.ok) {
          closeModal();
          const cName = fm.CROPS[cropId]?.name || "محصول";
          toast(`🌱 بذر ${cName} در مزرعه کاشته شد!`);
          if (selectedBuildingId === farmId) showBuildingActionBar(res.farm);
        } else {
          toast(res?.reason || "خطا در کاشت محصول", true);
        }
      });
    });
  }

  function showBuildingActionBar(bld) {
    if (!bld || !hudRoot) return;
    const fresh = getPlacedBuildings().find(x => x.id === bld.id) || bld;
    selectedBuildingId = fresh.id;

    let bar = hudRoot.querySelector("#ab-action-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "ab-action-bar";
      hudRoot.appendChild(bar);
    }
    bar.className = "ab-sel-dock";

    const isRoadLike = fresh.type === "road_small" || fresh.type === "road_big" || fresh.type === "farm_road" || fresh.type === "qanat_channel";
    const isFarm = fresh.type === "farm";
    const isFixed = fresh.type === "darol_hokomeh" || fresh.type === "central_plaza" || fresh.type === "mosque";
    const maxLvl = fresh.type === "darol_hokomeh" ? 15 : ((fresh.type === "cemetery" || fresh.type === "ghassalkhaneh") ? 1 : 3);
    const lvl = Math.max(1, Math.min(maxLvl, Number(fresh.level) || 1));
    const isWorking = Boolean(fresh.buildEndAt && fresh.buildEndAt > Date.now());
    const specs = !isRoadLike ? getSpecsForType(fresh.type) : null;
    const specNext = specs && lvl < maxLvl ? specs[lvl] : null;

    const fm = window.ABADINO_FARMING;
    const farmInfo = isFarm && fm ? fm.getFarmStageInfo(fresh) : null;
    const cropDef = isFarm && fresh.cropType && fm ? fm.CROPS[fresh.cropType] : null;
    const titleLabel = isRoadLike
      ? `${fresh.name || "راه"}`
      : (String(fresh.type || "").startsWith("decor_") ? `${fresh.name || "تزئین"}` : `${fresh.name || "سازه"} (سطح ${toFa(lvl)})${isFarm && cropDef ? ` • ${cropDef.icon} ${toFa(farmInfo ? farmInfo.pct : 0)}٪` : ""}`);

    let btnsHtml = `<button class="ab-sq-btn info-btn" id="ab-act-info">${ACTION_SVGS.info}<span class="ab-sq-lbl">اطلاعات</span></button>`;

    const isDecor = String(fresh.type || "").startsWith("decor_");
    if (!isRoadLike && !isDecor) {
      if (isWorking) {
        btnsHtml += `<button class="ab-sq-btn up-btn" id="ab-act-skip">${ACTION_SVGS.bolt}<span class="ab-sq-lbl">اتمام فوری</span></button>`;
      } else if (specNext) {
        btnsHtml += `<button class="ab-sq-btn up-btn" id="ab-act-up">${ACTION_SVGS.upgrade}<span class="ab-sq-lbl">ارتقا</span></button>`;
      } else {
        btnsHtml += `<button class="ab-sq-btn up-btn disabled" id="ab-act-up">${ACTION_SVGS.crown}<span class="ab-sq-lbl">بالاترین</span></button>`;
      }
    }

    if (isFarm && !isWorking) {
      if (!fresh.hasIrrigation) btnsHtml += `<button class="ab-sq-btn info-btn" id="ab-act-irrig">${ACTION_SVGS.water}<span class="ab-sq-lbl">آبیاری</span></button>`;
      if (!fresh.cropType) btnsHtml += `<button class="ab-sq-btn move-btn" id="ab-act-plant">${ACTION_SVGS.plant}<span class="ab-sq-lbl">کاشت</span></button>`;
      else if (farmInfo?.stage === "ripe") btnsHtml += `<button class="ab-sq-btn up-btn" id="ab-act-harvest">${ACTION_SVGS.harvest}<span class="ab-sq-lbl">برداشت</span></button>`;
      else if (farmInfo?.stage === "sheaves") btnsHtml += `<button class="ab-sq-btn up-btn" id="ab-act-thresh">${ACTION_SVGS.thresh}<span class="ab-sq-lbl">خرمنگاه</span></button>`;
    }

    if (!isFixed && !isRoadLike && !isFarm) {
      btnsHtml += `<button class="ab-sq-btn move-btn" id="ab-act-move">${ACTION_SVGS.move}<span class="ab-sq-lbl">جابه‌جایی</span></button>`;
    }
    if (isRoadLike) {
      btnsHtml += `<button class="ab-sq-btn danger-btn" id="ab-act-del-line">${ACTION_SVGS.roadDel}<span class="ab-sq-lbl">حذف مسیر</span></button>`;
    }
    if (!isFixed) {
      btnsHtml += `<button class="ab-sq-btn danger-btn" id="ab-act-del">${ACTION_SVGS.trash}<span class="ab-sq-lbl">حذف</span></button>`;
    }

    bar.innerHTML = `<div class="ab-sel-title">${titleLabel}</div><div class="ab-sel-row">${btnsHtml}</div>`;
    bar.classList.remove("ab-hidden");
    hudRoot.querySelector("#ab-build-dock")?.classList.add("ab-hidden");

    bar.querySelector("#ab-act-info").onclick = () => showBuildingInspectCard(fresh);
    bar.querySelector("#ab-act-up")?.addEventListener("click", () => showBuildingUpgradeModal(fresh));
    bar.querySelector("#ab-act-skip")?.addEventListener("click", () => window.ABADINO_VILLAGE?.finishBuildingWorkNow(fresh.id));
    bar.querySelector("#ab-act-plant")?.addEventListener("click", () => openCropSelectModal(fresh.id));
    bar.querySelector("#ab-act-irrig")?.addEventListener("click", () => {
      const res = window.ABADINO_VILLAGE?.activateFarmIrrigation?.(fresh.id);
      if (res && res.ok) { toast("💧 جوی آبیاری دور مزرعه فعال شد!"); showBuildingActionBar(res.farm); }
      else toast(res?.reason || "اتصال به شبکه جوی آبادی برقرار نیست", true);
    });
    bar.querySelector("#ab-act-harvest")?.addEventListener("click", () => {
      const res = window.ABADINO_VILLAGE?.harvestFarmNow?.(fresh.id);
      if (res && res.ok) { toast("🌾 عملیات درو محصول آغاز شد!"); showBuildingActionBar(res.farm); }
      else toast(res?.reason || "آماده برداشت نیست", true);
    });
    bar.querySelector("#ab-act-thresh")?.addEventListener("click", () => {
      const res = window.ABADINO_VILLAGE?.transferSheavesToThreshing?.(fresh.id);
      if (res && res.ok) { toast(`⚙️ بافه‌های ${res.cropName} به خرمنگاه منتقل شدند!`); showBuildingActionBar(fresh); }
      else toast(res?.reason || "خرمنگاه خالی در دسترس نیست", true);
    });
    bar.querySelector("#ab-act-move")?.addEventListener("click", () => {
      hideBuildingActionBar();
      if (window.ABADINO_VILLAGE?.startMovingExistingBuilding(fresh)) showPlacementBar(fresh.name, false, 0, true, false, false, false, false, false, false);
    });
    bar.querySelector("#ab-act-del-line")?.addEventListener("click", () => startRoadDeleteTool(fresh.x, fresh.z));
    bar.querySelector("#ab-act-del")?.addEventListener("click", () => {
      window.ABADINO_VILLAGE?.removeBuildingById(fresh.id);
      performFullSave(); renderHUD(getSafeEconomyState()); hideBuildingActionBar();
      toast(`${fresh.name || "سازه"} حذف شد.`);
    });
  }

  function updateAreaPreviewLabel(tw, td, valid) {
    const el = hudRoot?.querySelector("#ab-area-status-lbl");
    if (!el) return;
    el.style.color = valid ? "#86efac" : "#fca5a5";
    el.textContent = valid
      ? `محدوده انتخابی آماده ساخت است (${toFa(tw)} در ${toFa(td)} خانه)`
      : (tw < 2 || td < 2 ? "حداقل عرض و طول مزرعه باید ۲ خانه باشد" : "در این محدوده مانع وجود دارد؛ محدوده سبز انتخاب کنید");
  }

  function hideCoverageMapBar(clearMapOverlay = true) {
    hudRoot?.querySelector("#ab-cov-bar")?.remove();
    hudRoot?.querySelector("#ab-btn-cov-all")?.classList.remove("active");
    if (clearMapOverlay) window.ABADINO_VILLAGE?.hideCoverageOverlay?.(true);
  }

  function showCoverageMapBar(mode = "global", label = "نمایش پوشش کلی خدمات", activeFilter = "all") {
    if (!hudRoot) return;
    hudRoot.querySelector("#ab-cov-bar")?.remove();
    const bar = document.createElement("div");
    bar.id = "ab-cov-bar";
    bar.className = "ab-cov-bar ab-ptr";

    const filters = [
      { id: "all", label: "همه" },
      { id: "water", label: "💧 آب" },
      { id: "security", label: "🛡️ امنیت" },
      { id: "spirituality", label: "🕌 معنویت" },
      { id: "cleanliness", label: "🧼 پاکیزگی" },
      { id: "education", label: "📚 آموزش" },
      { id: "health", label: "🏥 سلامت" },
      { id: "joy", label: "🎭 نشاط" },
      { id: "trade", label: "💰 تجارت" }
    ];

    const filterHtml = mode === "global"
      ? `<div class="ab-cov-chips">${filters.map(f => `<button class="ab-cov-chip ${activeFilter === f.id ? "active" : ""}" data-cov-f="${f.id}">${f.label}</button>`).join("")}</div>`
      : `<div style="font-size:10px;color:#cbd5e1;">${mode === "provider" ? "🟢 داخل پوشش • ⚪ خارج از پوشش" : "🟢 تأمین‌شده • 🔴 خارج از پوشش"}</div>`;

    bar.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;">
        <strong style="font-size:11.5px;color:#7dd3fc;">📡 ${label}</strong>
        <button class="ab-btn-danger" id="ab-cov-close" style="padding:3px 9px;font-size:10px;">✕ بستن</button>
      </div>
      ${filterHtml}
    `;
    hudRoot.appendChild(bar);
    if (mode === "global") hudRoot.querySelector("#ab-btn-cov-all")?.classList.add("active");

    bar.querySelector("#ab-cov-close").onclick = () => hideCoverageMapBar(true);
    bar.querySelectorAll("button[data-cov-f]").forEach(btn => {
      btn.addEventListener("click", () => {
        const f = btn.dataset.covF;
        window.ABADINO_VILLAGE?.showGlobalServiceCoverage?.(f);
        showCoverageMapBar("global", "نمایش پوشش کلی خدمات", f);
      });
    });
  }

  function toggleGlobalServiceCoverage() {
    if (isTutorialActive()) return;
    closeDrawer();
    const st = window.ABADINO_VILLAGE?.getGlobalCoverageState?.();
    if (st && st.active) {
      hideCoverageMapBar(true);
    } else {
      hideBuildingActionBar();
      window.ABADINO_VILLAGE?.showGlobalServiceCoverage?.("all");
      showCoverageMapBar("global", "نمایش پوشش کلی خدمات", "all");
    }
  }

  // ۱۵.۱۲ — به‌روزرسانی زنده اطلاعات پوشش روی نوار جانمایی سازه
  function updatePlacementCoverageInfo(preview) {
    const el = hudRoot?.querySelector("#ab-plc-cov-info");
    if (!el || !preview || preview.isLinear || preview.isArea) return;
    const eco = window.ABADINO_ECONOMY;
    if (!eco?.evaluateHypotheticalBuilding) return;
    const res = eco.evaluateHypotheticalBuilding(preview);
    if (!res) { el.innerHTML = ""; return; }

    let parts = [];
    if (res.providerCoverage) {
      const pc = res.providerCoverage;
      const specs = getSpecsForType(preview.type);
      const nextSpec = specs && specs.length > 1 ? specs[1] : null;
      let line = `ℹ️ این ${preview.name} <strong>${toFa(pc.coveredCount)}</strong> سازه‌ی اطراف را پوشش می‌دهد (شعاع ${toFa(pc.radiusTiles)} خانه).`;
      if (pc.nextLevelRadiusTiles != null) {
        line += `<br><span style="color:#fde68a;">ارتقا به سطح ۲ (شعاع ${toFa(pc.nextLevelRadiusTiles)} خانه): +${toFa(pc.nextLevelAdditionalCount)} سازه‌ی جدید پوشش داده می‌شود.</span>`;
        if (nextSpec) {
          line += `<br><span style="color:#cbd5e1;">هزینه‌ی ارتقا: 🪙 ${fmtNum(nextSpec.reqCoins)} • 🪵 ${fmtNum(nextSpec.reqWood)} • 🧱 ${fmtNum(nextSpec.reqBrick)}</span>`;
        }
      }
      parts.push(`<div style="font-size:10px;line-height:1.55;color:#bae6fd;background:rgba(14,165,233,0.14);border:1px solid rgba(56,189,248,0.45);border-radius:10px;padding:5px 8px;width:100%;text-align:right;">${line}</div>`);
    }
    if (res.needsEval && res.needsEval.total > 0 && !isTutorialActive()) {
      const ne = res.needsEval;
      const okCol = ne.unmet.length === 0 ? "#86efac" : (ne.pct >= 60 ? "#fde047" : "#fca5a5");
      const missNames = ne.unmet.map(u => `${u.icon} ${u.name}`).join("، ");
      parts.push(`<div style="font-size:10px;color:${okCol};text-align:center;">پوشش نیازها در این نقطه: <strong>${toFa(ne.met)} از ${toFa(ne.total)} (${toFa(ne.pct)}٪)</strong>${missNames ? ` • کمبود: ${missNames}` : " ✅"}</div>`);
    }
    el.innerHTML = parts.join("");
  }

  function showPlacementBar(title, isFixed = false, buildSec = 15, isRelocating = false, isRoad = false, isChannel = false, isQanatChannel = false, isDelete = false, isFarmArea = false, isFarmIrrig = false) {
    closeDrawer();
    hideCoverageMapBar(true);
    hideBuildingActionBar();
    const effBuildSec = isRelocating ? 0 : getEffectiveBuildSec(buildSec);
    let bar = hudRoot.querySelector("#ab-place-bar");
    if (!bar) {
      bar = document.createElement("div"); bar.id = "ab-place-bar"; bar.className = "ab-ptr";
      bar.style.cssText = "position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:280;display:flex;flex-direction:column;align-items:center;gap:7px;padding:10px 14px;border-radius:16px;background:linear-gradient(180deg,rgba(26,28,38,0.80),rgba(12,13,18,0.88));border:1.8px solid rgba(250,204,21,0.82);box-shadow:0 12px 26px rgba(0,0,0,0.72);width:min(360px,94vw);";
      hudRoot.appendChild(bar);
    }

    const isLinear = isRoad || isChannel || isQanatChannel || isDelete;
    let hasRoadStart = false;

    const renderBar = () => {
      let lineBtnLabel = "📍 ثبت مبدا";
      if (isFarmArea) lineBtnLabel = hasRoadStart ? "✅ ساخت مزرعه در این محدوده" : "📍 ثبت گوشه اول";
      else if (hasRoadStart) {
        if (isDelete) lineBtnLabel = "🗑️ حذف تا مقصد";
        else if (isChannel) lineBtnLabel = "💧 جوی تا مقصد";
        else if (isQanatChannel) lineBtnLabel = "⛏️ قنات تا مقصد";
        else lineBtnLabel = "🛣️ ساخت تا مقصد";
      } else if (isDelete) lineBtnLabel = "📍 مبدا حذف";

      let titlePrefix = "🏗️ ساخت";
      if (isFarmArea) titlePrefix = "🌾 ترسیم محدوده:";
      else if (isFarmIrrig) titlePrefix = "💧 جوی آبیاری:";
      else if (isDelete) titlePrefix = "🗑️ حذف مسیر:";
      else if (isChannel) titlePrefix = "💧 نصب جوی آب:";
      else if (isQanatChannel) titlePrefix = "⛏️ حفر قنات:";
      else if (isRoad) titlePrefix = "🛣️ راه‌سازی:";
      else if (isRelocating) titlePrefix = "📍 جابه‌جایی";

      let okLabel = "تأیید ساخت";
      if (isFarmIrrig) okLabel = "فعال‌سازی آبیاری این مزرعه";
      else if (isDelete) okLabel = "حذف این قطعه";
      else if (isChannel) okLabel = "نصب روی این بخش";
      else if (isQanatChannel) okLabel = "حفر این قطعه";
      else if (isRoad) okLabel = "ساخت این قطعه";
      else if (isRelocating) okLabel = "تأیید جابه‌جایی";

      const okBtnClass = isDelete ? "ab-btn-danger" : "ab-btn-gold";

      const controlsHtml = isFixed
        ? `<div style="font-size:10.5px;color:#cbd5e1;text-align:center;">محل ثابت و متقارن (مدت ساخت: ${formatDuration(effBuildSec)})</div>`
        : `<div style="display:flex;align-items:center;justify-content:center;gap:5px;flex-wrap:wrap;">
            <button class="ab-btn-dark" id="ab-nudge-right">➡️</button>
            <button class="ab-btn-dark" id="ab-nudge-up">⬆️</button>
            <button class="ab-btn-dark" id="ab-nudge-down">⬇️</button>
            <button class="ab-btn-dark" id="ab-nudge-left">⬅️</button>
            ${(!isLinear && !isFarmArea && !isFarmIrrig) ? `<button class="ab-btn-dark" id="ab-plc-rotate">🔄 چرخش</button>` : ""}
            ${(isLinear || isFarmArea) ? `<button class="${hasRoadStart ? (isDelete ? "ab-btn-danger" : "ab-btn-gold") : "ab-btn-dark"}" id="ab-road-line">${lineBtnLabel}</button>` : ""}
            ${(isLinear || isFarmArea) && hasRoadStart ? `<button class="ab-btn-dark" id="ab-road-reset" title="لغو نقطه اول">↺</button>` : ""}
          </div>`;

      let helperHint = "";
      if (isFarmArea) {
        helperHint = hasRoadStart
          ? `<div id="ab-area-status-lbl" style="font-size:10px;color:#86efac;text-align:center;">گوشه مقابل را مشخص کنید (مربع یا مستطیل دلخواه)</div>`
          : `<div style="font-size:10px;color:#cbd5e1;text-align:center;">گوشه اول زمین را روی نقشه انتخاب و «ثبت گوشه اول» را بزنید</div>`;
      } else if (isFarmIrrig) {
        helperHint = `<div style="font-size:10px;color:#7dd3fc;text-align:center;">نشانگر را روی مزرعه متصل به شبکه آب قرار داده و تأیید کنید</div>`;
      } else if (isLinear && hasRoadStart) {
        helperHint = `<div style="font-size:10px;color:#cbd5e1;text-align:center;">${isDelete ? "راه‌های قرمز در مسیر آماده حذف هستند" : "مسیر سبز = مجاز • مسیر قرمز = مانع یا بدون آب"}</div>`;
      }

      bar.innerHTML = `
        <div style="font-size:11.5px;font-weight:900;color:${isDelete ? "#fca5a5" : "#fde68a"};text-align:center;">${titlePrefix} ${title}</div>
        ${helperHint}
        <div id="ab-plc-cov-info" style="width:100%;display:flex;flex-direction:column;gap:4px;"></div>
        ${controlsHtml}
        <div style="display:flex;gap:8px;width:100%;">
          ${!isFarmArea ? `<button class="${okBtnClass}" id="ab-plc-ok" style="flex:1;">${isDelete ? "🗑️" : "✅"} ${okLabel}</button>` : ""}
          <button class="ab-btn-dark" id="ab-plc-cancel" style="flex:1;">✕ ${(isLinear || isFarmIrrig) ? "پایان" : "انصراف"}</button>
        </div>
      `;

      if (!isFixed) {
        bar.querySelector("#ab-nudge-up").onclick = () => window.ABADINO_VILLAGE?.nudgePlacement(0, -1);
        bar.querySelector("#ab-nudge-down").onclick = () => window.ABADINO_VILLAGE?.nudgePlacement(0, 1);
        bar.querySelector("#ab-nudge-left").onclick = () => window.ABADINO_VILLAGE?.nudgePlacement(-1, 0);
        bar.querySelector("#ab-nudge-right").onclick = () => window.ABADINO_VILLAGE?.nudgePlacement(1, 0);
        bar.querySelector("#ab-plc-rotate")?.addEventListener("click", () => window.ABADINO_VILLAGE?.rotatePlacement());
        bar.querySelector("#ab-road-reset")?.addEventListener("click", () => {
          window.ABADINO_VILLAGE?.clearRoadStartPoint?.();
          hasRoadStart = false;
          renderBar();
        });
        bar.querySelector("#ab-road-line")?.addEventListener("click", () => {
          if (!hasRoadStart) {
            window.ABADINO_VILLAGE?.setRoadStartPoint();
            hasRoadStart = true;
            toast(isFarmArea ? "گوشه اول مزرعه ثبت شد! حالا گوشه مقابل را انتخاب کنید." : (isDelete ? "مبدا حذف ثبت شد! مقصد را مشخص کنید." : "مبدا ثبت شد! حالا مقصد را مشخص کنید."));
            renderBar();
          } else {
            if (isFarmArea) {
              const payFarm = trySpendL1Cost("farm");
              if (!payFarm.ok) { toast(payFarm.reason, true); return; }
            }
            const r = window.ABADINO_VILLAGE?.confirmRoadLine();
            if (r && r.ok && r.isFarmArea && r.building) {
              hasRoadStart = false;
              saveZeroLockFlag(false); performFullSave(); renderHUD(getSafeEconomyState());
              bar.classList.add("ab-hidden"); hudRoot.querySelector("#ab-build-dock")?.classList.remove("ab-hidden");
              toast("🌾 مزرعه با موفقیت ساخته شد! اکنون محصول کشت را انتخاب کنید.");
              openCropSelectModal(r.building.id);
              return;
            }
            hasRoadStart = false;
            if (r && r.ok) {
              performFullSave(); renderHUD(getSafeEconomyState());
              let msg = `🛣️ مسیر با ${toFa(r.count)} قطعه ساخته شد!`;
              if (isDelete) msg = `🗑️ ${toFa(r.count)} قطعه راه/جوی در این مسیر حذف شد!`;
              else if (isChannel) msg = `💧 جوی آب در ${toFa(r.count)} بخش فعال شد!`;
              else if (isQanatChannel) msg = `⛏️ رشته قنات با ${toFa(r.count)} قطعه حفر شد!`;
              toast(msg);
            } else toast(r?.reason || "محدوده یا مسیر نامعتبر است", true);
            renderBar();
          }
        });
      }

      const executePlacementConfirm = () => {
        if (!window.ABADINO_VILLAGE?.confirmBuildingPlacement) return;
        const stNow = getSafeEconomyState();
        if (!isRelocating && !isLinear && !isFarmIrrig && effBuildSec > 0 && stNow.buildersTotal > 0 && stNow.buildersBusy >= stNow.buildersTotal) {
          toast("همه بناهای ساخت‌وساز مشغول هستند! برای ساخت هم‌زمان بیشتر «سرای بناها» بسازید.", true);
          return;
        }
        const bType = window.ABADINO_VILLAGE?.getActivePlacementType?.() || null;
        if (!isRelocating && !isLinear && !isFarmIrrig && bType) {
          const payRes = trySpendL1Cost(bType);
          if (!payRes.ok) { toast(payRes.reason, true); return; }
        }
        const res = window.ABADINO_VILLAGE.confirmBuildingPlacement(effBuildSec);
        if (!res.ok) { toast(res.reason, true); return; }
        saveZeroLockFlag(false); performFullSave(); renderHUD(getSafeEconomyState());
        if (res.continuousRoad) {
          let cMsg = "قطعه راه ساخته شد.";
          if (isFarmIrrig) cMsg = "💧 جوی آبیاری دور مزرعه فعال شد!";
          else if (isDelete) cMsg = "🗑️ قطعه حذف شد.";
          else if (isChannel) cMsg = "💧 جوی آب روان نصب شد!";
          else if (isQanatChannel) cMsg = "⛏️ قطعه رشته قنات حفر شد.";
          toast(cMsg);
          return;
        }
        bar.classList.add("ab-hidden"); hudRoot.querySelector("#ab-build-dock")?.classList.remove("ab-hidden"); updateActiveWorkBanner();
        if (res.isRelocating) toast(`📍 ${title} جابه‌جا شد.`);
        if (isTutorialActive()) setTimeout(syncTutorialFlow, 220);
      };

      bar.querySelector("#ab-plc-ok")?.addEventListener("click", () => {
        const preview = window.ABADINO_VILLAGE?.getActivePlacementPreview?.();
        if (!isTutorialActive() && !isRelocating && !isLinear && !isFarmIrrig && preview && preview.valid && window.ABADINO_ECONOMY?.evaluateHypotheticalBuilding) {
          const evalPrev = window.ABADINO_ECONOMY.evaluateHypotheticalBuilding(preview);
          const unmet = evalPrev?.needsEval?.unmet || [];
          if (unmet.length > 0) {
            const itemsHtml = unmet.map(u => {
              const distTxt = u.distTiles != null
                ? `نزدیک‌ترین ${toFa(u.providerName)} در ${toFa(u.distTiles)} خانه دور است${u.radiusTiles > 0 ? ` (شعاع ${toFa(u.radiusTiles)} خانه)` : ""}.`
                : `${toFa(u.providerName)}.`;
              return `<div class="ab-row-item" style="flex-direction:column;align-items:flex-start;border-color:rgba(250,204,21,0.45);">
                <strong style="color:#fde047;">⚠️ این ${title} نیاز به «${u.icon} ${u.name}» دارد.</strong>
                <span style="font-size:10.5px;color:#e2e8f0;">${distTxt}</span>
                <span style="font-size:10px;color:#7dd3fc;">💡 پیشنهاد: ${u.suggestion}</span>
              </div>`;
            }).join("");
            const wBox = openModal("⚠️ هشدار پوشش خدمات پیش از ساخت", `
              ${itemsHtml}
              <div style="display:flex;gap:8px;margin-top:10px;">
                <button class="ab-btn-gold" id="ab-warn-proceed" style="flex:1;">✅ ادامه ساخت</button>
                <button class="ab-btn-dark" id="ab-warn-cancel" style="flex:1;">✕ لغو</button>
              </div>
            `);
            if (wBox) {
              wBox.querySelector("#ab-warn-proceed").onclick = () => { closeModal(); executePlacementConfirm(); };
              wBox.querySelector("#ab-warn-cancel").onclick = () => { closeModal(); };
              return;
            }
          }
        }
        executePlacementConfirm();
      });

      bar.querySelector("#ab-plc-cancel").onclick = () => {
        window.ABADINO_VILLAGE?.cancelBuildingPlacement();
        bar.classList.add("ab-hidden"); hudRoot.querySelector("#ab-build-dock")?.classList.remove("ab-hidden");
      };
    };

    bar.classList.remove("ab-hidden"); hudRoot.querySelector("#ab-build-dock")?.classList.add("ab-hidden"); renderBar();
    try { updatePlacementCoverageInfo(window.ABADINO_VILLAGE?.getActivePlacementPreview?.()); } catch (e) {}
    const tutReqNow = getTutorialRequiredBuilding();
    if (tutReqNow && tutReqNow.type !== "complete") {
      const cancelBtn = bar.querySelector("#ab-plc-cancel");
      if (cancelBtn) cancelBtn.style.display = "none";
      const okBtn = bar.querySelector("#ab-plc-ok");
      showTutorialGuide(tutReqNow.confirmHint, bar, okBtn, true);
    }
  }

  function buildUnifiedStats(fresh, specNow, specNext) {
    const t = fresh.type, stats = [];
    if (t === "darol_hokomeh") {
      stats.push({ lbl: "🪙 سقف خزانه", cur: fmtNum(specNow.coinsCap), delta: specNext && specNext.coinsCap > specNow.coinsCap ? `+${fmtNum(specNext.coinsCap - specNow.coinsCap)}` : "" });
      stats.push({ lbl: "📦 سقف انبار", cur: fmtNum(specNow.storageCap), delta: specNext && specNext.storageCap > specNow.storageCap ? `+${fmtNum(specNext.storageCap - specNow.storageCap)}` : "" });
      stats.push({ lbl: "🔨 بناهای پایه", cur: `${toFa(specNow.builders)} نفر`, delta: specNext && specNext.builders > specNow.builders ? `+${toFa(specNext.builders - specNow.builders)}` : "" });
    } else if (t === "builders_hall") {
      stats.push({ lbl: "🔨 بناهای اضافه‌شده", cur: `+${toFa(specNow.buildersAdd || 1)} بنا`, delta: specNext ? "+۱ بنا" : "" });
    } else if (t === "darugheh") {
      stats.push({ lbl: "🛡️ نظم و امنیت", cur: specNow.securityLabel || "محله", delta: specNext ? specNext.securityLabel : "" });
    } else if (t === "fortress") {
      stats.push({ lbl: "🏯 ظرفیت پناهگاه", cur: specNow.defenseLabel || "۸۰ نفر", delta: specNext ? specNext.defenseLabel : "" });
    } else if (t === "caravanserai") {
      stats.push({ lbl: "🐫 رونق تجارت", cur: specNow.tradeLabel || "+۱۵٪", delta: specNext ? specNext.tradeLabel : "" });
    } else if (t === "chapar") {
      stats.push({ lbl: "🐎 سرعت پیک و کاروان", cur: specNow.speedLabel || "+۲۰٪", delta: specNext ? specNext.speedLabel : "" });
    } else if (t === "warehouse") {
      stats.push({ lbl: "📦 ظرفیت انبار", cur: `+${fmtNum(specNow.storageAdd)}`, delta: specNext ? `+${fmtNum(specNext.storageAdd - specNow.storageAdd)}` : "" });
    } else if (t === "ab_anbar") {
      stats.push({ lbl: "💧 ذخیره آب", cur: `+${fmtNum(specNow.waterCapAdd)}`, delta: specNext ? `+${fmtNum(specNext.waterCapAdd - specNow.waterCapAdd)}` : "" });
      stats.push({ lbl: "⭕ پوشش", cur: specNow.radiusLabel || "محله", delta: specNext ? "گسترده‌تر" : "" });
    } else if (t === "water_well" || t === "windcatcher") {
      stats.push({ lbl: "⭕ شعاع پوشش", cur: specNow.radiusLabel || "محله", delta: specNext ? specNext.radiusLabel : "" });
    } else if (t === "house" || t === "noble_house") {
      stats.push({ lbl: "👥 ظرفیت سکونت", cur: `${toFa(specNow.popCap)} نفر`, delta: specNext ? `+${toFa(specNext.popCap - specNow.popCap)} نفر` : "" });
    } else if (t === "threshing_floor") {
      stats.push({ lbl: "⚙️ سرعت خرمن‌کوبی", cur: specNow.speedLabel || "پایه", delta: specNext ? specNext.speedLabel : "" });
    } else if (t === "farm") {
      stats.push({ lbl: "🌾 بهره‌وری زمین", cur: specNow.yieldLabel || "پایه", delta: specNext ? specNext.yieldLabel : "" });
    }
    return stats;
  }

  function hydrateSinglePreview(el, type, level) {
    if (!el || !window.ABADINO_VILLAGE?.requestBuildingPreviewImage) return;
    setTimeout(() => {
      if (!el.isConnected) return;
      window.ABADINO_VILLAGE.requestBuildingPreviewImage(type, level, (url) => {
        if (!url || !el.isConnected) return;
        el.innerHTML = `<img src="${url}" class="${el.dataset.cls || "ab-preview-img"}" alt="${type}">`;
      });
    }, 90);
  }

  function showBuildingInspectCard(bld) {
    if (!bld) return;
    const fresh = getPlacedBuildings().find(x => x.id === bld.id) || bld;
    const isRoad = fresh.type === "road_small" || fresh.type === "road_big" || fresh.type === "farm_road";
    const isQanatChannel = fresh.type === "qanat_channel";
    const desc = BUILDING_DESCRIPTIONS[fresh.type] || "سازه اختصاصی آبادی.";
    const connected = window.ABADINO_VILLAGE?.isBuildingConnectedToRoad?.(fresh.id);
    const hasWater = window.ABADINO_VILLAGE?.hasBuildingWaterAccess?.(fresh.id);

    if (isRoad || isQanatChannel) {
      const box = openModal(`${isQanatChannel ? "⛏️" : "🛣️"} ${fresh.name || "راه"}`, `
        <div class="ab-pop-note" style="margin-top:0;margin-bottom:8px;">${desc}</div>
        ${!isQanatChannel ? `<div class="ab-row-item"><span>اتصال به شبکه راه</span><strong style="color:${connected ? "#4ade80" : "#fca5a5"};">${connected ? "✅ متصل" : "⚠️ قطع"}</strong></div>` : ""}
        ${fresh.type !== "farm_road" && !isQanatChannel ? `<div class="ab-row-item"><span>💧 جوی آب جاری</span><strong>${fresh.hasChannel ? "✅ فعال" : "ندارد"}</strong></div>` : ""}
        <div style="display:flex;gap:8px;margin-top:8px;">
          <button class="ab-btn-danger" id="ab-insp-remove" style="flex:1;">🗑️ حذف همین قطعه</button>
          <button class="ab-btn-dark" id="ab-insp-remove-line" style="flex:1;border-color:#fca5a5;color:#fecaca;">🗑️ حذف مسیر</button>
        </div>
      `);
      if (!box) return;
      box.querySelector("#ab-insp-remove").onclick = () => { window.ABADINO_VILLAGE?.removeBuildingById(fresh.id); performFullSave(); closeModal(); hideBuildingActionBar(); toast("قطعه برداشته شد."); };
      box.querySelector("#ab-insp-remove-line").onclick = () => startRoadDeleteTool(fresh.x, fresh.z);
      return;
    }

    const specs = getSpecsForType(fresh.type);
    const maxLvl = fresh.type === "darol_hokomeh" ? 15 : ((fresh.type === "cemetery" || fresh.type === "ghassalkhaneh") ? 1 : 3);
    const lvl = Math.max(1, Math.min(maxLvl, Number(fresh.level) || 1));
    const specNow = specs[lvl - 1] || specs[0];
    const pct = Math.round((lvl / maxLvl) * 100);
    const stats = buildUnifiedStats(fresh, specNow, null);
    const icon = ICON_BY_TYPE[fresh.type] || "🏠";
    const curImg = window.ABADINO_VILLAGE?.getBuildingPreviewImage?.(fresh.type, lvl) || "";

    let extraRows = "";
    if (fresh.type === "farm" && window.ABADINO_FARMING) {
      const fm = window.ABADINO_FARMING, stInfo = fm.getFarmStageInfo(fresh), crop = fresh.cropType ? fm.CROPS[fresh.cropType] : null;
      extraRows += `<div class="ab-row-item"><span>🌱 محصول کشت‌شده</span><strong>${crop ? `${crop.icon} ${crop.name} (${toFa(stInfo.pct)}٪)` : "انتخاب نشده"}</strong></div>`;
    }
    if (window.ABADINO_WORKFORCE?.WORKPLACE_DEFS?.[fresh.type]) {
      const wf = window.ABADINO_WORKFORCE, hired = wf.getHiredForBuilding(fresh.id), maxS = wf.getMaxSlotsForBuilding(fresh);
      extraRows += `<div class="ab-row-item"><span>👷 نیروی کار</span><strong>${toFa(hired.length)} / ${toFa(maxS)} نفر</strong></div>`;
    }
    if (fresh.type === "souvenir_workshop") {
      extraRows += `<div class="ab-row-item"><span>🎁 سوغات اختصاصی منطقه</span><strong style="color:#fde047;">${getProvinceSouvenirName(getPlayerProvince())}</strong></div>`;
    }
    if (fresh.type === "ab_anbar") {
      const cap = fresh.level === 3 ? 700 : (fresh.level === 2 ? 350 : 150);
      const stored = Math.min(cap, Number(fresh.waterStored || 0));
      extraRows += `<div class="ab-row-item"><span>🏺 ذخیره مخزن آب‌انبار</span><strong style="color:${stored > 0 ? "#38bdf8" : "#fca5a5"};">${fmtNum(stored)} / ${fmtNum(cap)} واحد ${stored > 0 ? "(پُر)" : "(خالی — جوی آب وصل کنید)"}</strong></div>`;
    }

    // بخش ۱۵.۷ و ۱۵.۸ — مختصات، خدمات ارائه‌شده، پوشش تأمین‌کننده، ساکنان خانه و نیازها
    const ecoApi = window.ABADINO_ECONOMY;
    const coordStr = `(${toFa(Math.round(Number(fresh.x) || 0))}، ${toFa(Math.round(Number(fresh.z) || 0))})`;
    extraRows = `<div class="ab-row-item"><span>📍 مختصات</span><strong style="direction:ltr;unicode-bidi:embed;color:#cbd5e1;">${coordStr}</strong></div>` + extraRows;

    const provDef = ecoApi?.SERVICE_PROVIDERS?.[fresh.type];
    const provCov = provDef && ecoApi?.evaluateProviderCoverage ? ecoApi.evaluateProviderCoverage(fresh, lvl) : null;
    if (provDef && provCov) {
      const provLabels = provDef.provides.map(k => {
        const m = ecoApi.NEED_META?.[k];
        return m ? `${m.icon} ${m.name}` : k;
      }).join(" + ");
      extraRows += `
        <div class="ab-sec-label">📡 خدمات این سازه</div>
        <div class="ab-row-item" style="border-color:${provCov.primaryColor};background:rgba(14,165,233,0.10);">
          <span>${provLabels}</span>
          <strong style="color:${provCov.primaryColor};">شعاع: ${toFa(provCov.radiusTiles)} خانه${provCov.disabledReason ? ` (${provCov.disabledReason})` : ""}</strong>
        </div>
        <div class="ab-row-item">
          <span>سازه‌های تحت پوشش</span>
          <strong style="color:#4ade80;">${toFa(provCov.coveredCount)} از ${toFa(provCov.totalNeedingCount)} سازه</strong>
        </div>
        <div class="ab-row-item">
          <span>ساختمان‌های خارج از پوشش</span>
          <strong style="color:${provCov.uncoveredCount > 0 ? "#fca5a5" : "#86efac"};">${toFa(provCov.uncoveredCount)} سازه</strong>
        </div>
        ${provCov.nextLevelRadiusTiles != null ? `<div class="ab-row-item" style="border-color:rgba(250,204,21,0.35);"><span>⬆️ با ارتقا به سطح ${toFa(lvl + 1)} (شعاع ${toFa(provCov.nextLevelRadiusTiles)} خانه)</span><strong style="color:#fde047;">+${toFa(provCov.nextLevelAdditionalCount)} سازه جدید</strong></div>` : ""}
      `;
    }

    const houseEst = ecoApi?.getHouseResidentEstimate ? ecoApi.getHouseResidentEstimate(fresh.id) : null;
    let needsSectionHtml = "";
    const needEval = ecoApi?.evaluateBuildingNeeds ? ecoApi.evaluateBuildingNeeds(fresh) : null;
    if (needEval && needEval.total > 0) {
      const rowsHtml = needEval.details.map(d => {
        const distInfo = d.distTiles != null
          ? (d.met ? `در ${toFa(d.distTiles)} خانه (شعاع ${toFa(d.radiusTiles)})` : (d.radiusTiles > 0 ? `${toFa(d.distTiles)} خانه دور (شعاع ${toFa(d.radiusTiles)})` : `${toFa(d.distTiles)} خانه (غیرفعال)`))
          : "";
        return `<div class="ab-row-item" style="padding:7px 10px;margin-bottom:5px;border-color:${d.met ? "rgba(74,222,128,0.30)" : "rgba(248,113,113,0.42)"};">
          <div style="display:flex;flex-direction:column;gap:2px;">
            <strong style="font-size:11.5px;color:${d.met ? "#bbf7d0" : "#fecaca"};">${d.icon} ${d.name}</strong>
            <span style="font-size:9.8px;color:#cbd5e1;">${toFa(d.providerName)}${distInfo ? ` • ${distInfo}` : ""}</span>
          </div>
          <span style="font-size:14px;">${d.met ? "✅" : "❌"}</span>
        </div>`;
      }).join("");
      needsSectionHtml = `
        <div class="ab-sec-label">📋 نیازهای این سازه (${toFa(needEval.met)} از ${toFa(needEval.total)} • ${toFa(needEval.pct)}٪)</div>
        ${rowsHtml}
        <div class="ab-row-item" style="border-color:${needEval.color};background:rgba(0,0,0,0.28);margin-top:6px;">
          <span>وضعیت: <strong style="color:${needEval.color};">${needEval.status}</strong></span>
          <span>بهره‌وری: <strong style="color:#fde047;">${toFa(Math.round(needEval.efficiency * 100))}٪</strong></span>
          <span style="font-size:10.5px;color:${needEval.color};">${needEval.satEffectLabel}</span>
        </div>
        ${houseEst ? `<div class="ab-row-item"><span>👥 ساکنان: <strong>${toFa(houseEst.residents)} / ${toFa(houseEst.capacity)} نفر</strong></span><span>😊 رضایت ساکنان: <strong style="color:#fde047;">${toFa(houseEst.satisfaction)}٪</strong></span></div><div class="ab-row-item"><span>⚖️ وضعیت مالیات خانه</span><strong style="color:${houseEst.paysTax ? "#4ade80" : "#fca5a5"};">${houseEst.paysTax ? "✅ مشمول مالیات (≥ ۶۰٪)" : "❌ معاف/قطع (پوشش زیر ۶۰٪)"}</strong></div>` : ""}
      `;
    }

    const canShowCoverageBtn = Boolean(provDef || (needEval && needEval.total > 0));
    const covBtnLabel = provDef ? "🔄 نمایش شعاع" : "🔄 نمایش شعاع خدمات";

    const box = openModal(`${icon} ${fresh.name} — سطح ${toFa(lvl)} از ${toFa(maxLvl)}`, `
      <div class="ab-prog-wrap"><div class="ab-prog-fill" style="width:${pct}%;"></div></div>
      <div class="ab-split-grid">
        <div class="ab-preview-stage">
          <div id="ab-info-thumb" data-cls="ab-preview-img">${curImg ? `<img src="${curImg}" class="ab-preview-img">` : `<span style="font-size:46px;">${icon}</span>`}</div>
          <span class="ab-preview-tag">سطح فعلی: ${toFa(lvl)}</span>
        </div>
        <div>
          <div class="ab-stat-cards">${stats.map(s => `<div class="ab-stat-card"><div class="sc-lbl">${s.lbl}</div><div class="sc-val">${s.cur}</div></div>`).join("")}</div>
          <div class="ab-pop-note" style="margin-top:0;">${desc}<br><span style="color:#fde68a;">✨ ${specNow.feature}</span></div>
        </div>
      </div>
      <div style="margin-top:9px;">
        ${extraRows}
        ${needsSectionHtml || `${!["qanat_mother_well", "qanat_outlet"].includes(fresh.type) ? `<div class="ab-row-item"><span>🛣️ اتصال به راه</span><strong style="color:${connected ? "#4ade80" : "#fca5a5"};">${connected ? "✅ متصل" : "⚠️ نیاز به راه"}</strong></div>` : ""}${!["qanat_mother_well", "qanat_outlet", "water_well", "ab_anbar", "central_plaza", "small_plaza"].includes(fresh.type) ? `<div class="ab-row-item"><span>💧 دسترسی آب (الزامی)</span><strong style="color:${hasWater ? "#38bdf8" : "#fca5a5"};">${hasWater ? "✅ فعال و متصل" : "⚠️ قطع (غیرفعال)"}</strong></div>` : ""}`}
      </div>
      <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">
        ${canShowCoverageBtn ? `<button class="ab-btn-dark" id="ab-info-show-cov" style="flex:1;border-color:#38bdf8;color:#7dd3fc;">${covBtnLabel}</button>` : ""}
        ${String(fresh.type || "").startsWith("decor_") ? `<div class="ab-pop-note" style="flex:1;margin:0;text-align:center;color:#7dd3fc;">✨ آیتم تزئینی (بدون نیاز به ارتقا)</div>` : (lvl < maxLvl ? `<button class="ab-btn-gold" id="ab-info-go-up" style="flex:1;">⬆️ ارتقا به سطح ${toFa(lvl + 1)}</button>` : `<div class="ab-pop-note" style="flex:1;margin:0;text-align:center;color:#fde047;">👑 بالاترین سطح</div>`)}
      </div>
    `);

    if (!box) return;
    if (!curImg) hydrateSinglePreview(box.querySelector("#ab-info-thumb"), fresh.type, lvl);
    box.querySelector("#ab-info-go-up")?.addEventListener("click", () => showBuildingUpgradeModal(fresh));
    box.querySelector("#ab-info-show-cov")?.addEventListener("click", () => {
      closeModal();
      if (provDef) {
        window.ABADINO_VILLAGE?.showProviderCoverageForBuilding?.(fresh.id);
        showCoverageMapBar("provider", `شعاع پوشش ${fresh.name} (${toFa(provCov?.coveredCount || 0)} سازه)`);
      } else {
        window.ABADINO_VILLAGE?.showNeedsCoverageForBuilding?.(fresh.id);
        showCoverageMapBar("needs", `نیازها و تأمین‌کننده‌های ${fresh.name}`);
      }
    });
  }

  function showBuildingUpgradeModal(bld) {
    if (!bld) return;
    const fresh = getPlacedBuildings().find(x => x.id === bld.id) || bld;
    const specs = getSpecsForType(fresh.type);
    const maxLvl = fresh.type === "darol_hokomeh" ? 15 : ((fresh.type === "cemetery" || fresh.type === "ghassalkhaneh") ? 1 : 3);
    const lvl = Math.max(1, Math.min(maxLvl, Number(fresh.level) || 1));
    const nextLvl = lvl + 1;
    const specNow = specs[lvl - 1] || specs[0];
    const specNext = lvl < maxLvl ? specs[lvl] : null;
    const pct = Math.round((lvl / maxLvl) * 100);
    const icon = ICON_BY_TYPE[fresh.type] || "🏠";

    if (!specNext) {
      const curImg = window.ABADINO_VILLAGE?.getBuildingPreviewImage?.(fresh.type, lvl) || "";
      const box = openModal(`👑 ${fresh.name} — بالاترین سطح`, `
        <div class="ab-prog-wrap"><div class="ab-prog-fill" style="width:100%;"></div></div>
        <div class="ab-preview-stage" style="margin-bottom:10px;">
          <div id="ab-up-max-thumb" data-cls="ab-preview-img">${curImg ? `<img src="${curImg}" class="ab-preview-img">` : `<span style="font-size:48px;">${icon}</span>`}</div>
          <span class="ab-preview-tag next">سطح ${toFa(lvl)} از ${toFa(maxLvl)} (نهایی)</span>
        </div>
        <div class="ab-pop-note" style="text-align:center;color:#fde047;">✨ این سازه به <strong>بالاترین سطح</strong> خود رسیده است و تمامی امکانات آن فعال است.</div>
      `);
      if (box && !curImg) hydrateSinglePreview(box.querySelector("#ab-up-max-thumb"), fresh.type, lvl);
      return;
    }

    const st = getSafeEconomyState();
    const curCoins = Number(st.coins || 0), curWood = Number(st.storage?.wood || 0), curBrick = Number(st.storage?.brick || 0);
    const needCoins = Number(specNext.reqCoins || 0), needWood = Number(specNext.reqWood || 0), needBrick = Number(specNext.reqBrick || 0);
    const lackCoins = curCoins < needCoins, lackWood = curWood < needWood, lackBrick = curBrick < needBrick;
    const TEST_FREE_UPGRADE = true;
    const hasAllRes = TEST_FREE_UPGRADE || (!lackCoins && !lackWood && !lackBrick);
    const effUpSec = getEffectiveBuildSec(specNext.buildSec);

    const stats = buildUnifiedStats(fresh, specNow, specNext);
    const curImg = window.ABADINO_VILLAGE?.getBuildingPreviewImage?.(fresh.type, lvl) || "";
    const nxtImg = window.ABADINO_VILLAGE?.getBuildingPreviewImage?.(fresh.type, nextLvl) || "";

    const box = openModal(`🔨 ارتقای ${fresh.name} (سطح ${toFa(lvl)} ← ${toFa(nextLvl)})`, `
      <div class="ab-prog-wrap"><div class="ab-prog-fill" style="width:${pct}%;"></div></div>
      <div>
        <div class="ab-stat-cards">
          ${stats.map(s => `<div class="ab-stat-card"><div class="sc-lbl">${s.lbl}</div><div class="sc-val">${s.cur} ${s.delta ? `<span class="sc-delta">(${s.delta})</span>` : ""}</div></div>`).join("")}
        </div>
        <div class="ab-pop-note" style="margin-top:0;margin-bottom:7px;">
          <strong style="color:#fde047;">✨ تغییرات ظاهری سطح ${toFa(nextLvl)}:</strong><br>${specNext.visual}<br>
          <strong style="color:#7dd3fc;">⚡ امکانات جدید:</strong> ${specNext.feature}
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:5px;">
          <span class="ab-res-chip ${lackCoins ? "lack" : ""}">🪙 ${fmtNum(needCoins)}${lackCoins ? ` (کمبود ${fmtNum(needCoins - curCoins)})` : ""}</span>
          <span class="ab-res-chip ${lackWood ? "lack" : ""}">🪵 ${fmtNum(needWood)}${lackWood ? ` (کمبود ${fmtNum(needWood - curWood)})` : ""}</span>
          <span class="ab-res-chip ${lackBrick ? "lack" : ""}">🧱 ${fmtNum(needBrick)}${lackBrick ? ` (کمبود ${fmtNum(needBrick - curBrick)})` : ""}</span>
        </div>
      </div>
      <div class="ab-up-footer">
        <div class="ab-time-box"><span style="font-size:9.5px;color:#cbd5e1;">⏱️ زمان ارتقا</span><strong style="font-size:11px;color:#fde68a;">${formatDuration(effUpSec)}</strong></div>
        <button class="ab-up-confirm ${hasAllRes ? "" : "lack"}" id="ab-up-do-btn">
          <span>${hasAllRes ? `🔨 ارتقا به سطح ${toFa(nextLvl)}` : "⚠️ منابع کافی نیست"}</span>
          <span style="font-size:10px;opacity:0.9;">🪙 ${fmtNum(needCoins)} • 🪵 ${fmtNum(needWood)} • 🧱 ${fmtNum(needBrick)}</span>
        </button>
      </div>
    `);

    if (!box) return;


    box.querySelector("#ab-up-do-btn")?.addEventListener("click", () => {
      if (!hasAllRes) {
        toast("منابع موردنیاز برای ارتقا کافی نیست! موارد قرمز را تأمین کنید.", true);
        return;
      }
      const stNow = getSafeEconomyState();
      if (stNow.buildersTotal > 0 && stNow.buildersBusy >= stNow.buildersTotal) {
        toast("همه بناهای ساخت‌وساز مشغول هستند! «سرای بناها» بسازید یا منتظر اتمام کار فعلی بمانید.", true);
        return;
      }
      const eco = window.ABADINO_ECONOMY?.getState?.();
      if (eco) {
        eco.coins = Math.max(0, Number(eco.coins || 0) - needCoins);
        eco.storage = eco.storage || { wood: 0, brick: 0, food: 0 };
        eco.storage.wood = Math.max(0, Number(eco.storage.wood || 0) - needWood);
        eco.storage.brick = Math.max(0, Number(eco.storage.brick || 0) - needBrick);
      }
      const updated = window.ABADINO_VILLAGE?.startBuildingUpgrade(fresh.id, nextLvl, effUpSec);
      performFullSave(); updateActiveWorkBanner(); renderHUD(getSafeEconomyState());
      closeModal();
      toast(`🔨 ارتقای ${fresh.name} به سطح ${toFa(nextLvl)} آغاز شد!`);
      if (updated) showBuildingActionBar(updated);
    });
  }

  function hydratePreviewThumbs(container) {
    if (!container || !window.ABADINO_VILLAGE?.requestBuildingPreviewImage) return;
    const els = Array.from(container.querySelectorAll("[data-preview-type]"));
    els.forEach((el, idx) => {
      const t = el.getAttribute("data-preview-type");
      if (!t) return;
      setTimeout(() => {
        if (!el.isConnected) return;
        window.ABADINO_VILLAGE.requestBuildingPreviewImage(t, 1, (url) => {
          if (!url || !el.isConnected) return;
          const img = document.createElement("img");
          img.src = url;
          img.className = "ab-bld-thumb";
          img.alt = t;
          el.replaceWith(img);
        });
      }, 60 + idx * 45);
    });
  }


  /* =========================================================
     دفتر تاریخ آبادی (Chronicle) + مسیر آموزشی ۱۳مرحله‌ای حاج کریم با صحنه‌های سینمایی
     - فیلدهای audioSrc و subtitle در هر مرحله برای اضافه کردن صدای روایتگری خودت آماده است
     ========================================================= */
  const CHRONICLE_KEY = "abadino_chronicle_v1";
  const TUTORIAL_KEY = "abadino_tutorial_v2";
  const TUTORIAL_DONE_IDS_KEY = "abadino_tut_done_ids_v1";
  let activeCineAudio = null;
  let isPlayingCinematic = false;

  function loadChronicle() {
    try {
      const list = JSON.parse(localStorage.getItem(CHRONICLE_KEY) || "[]");
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }

  function addChronicleEntry(title, desc, icon = "📜", uniqueKey = null) {
    const list = loadChronicle();
    if (uniqueKey && list.some(e => e.key === uniqueKey)) return;
    const ir = getIranianDateInfo();
    list.unshift({
      id: "chr_" + Date.now() + "_" + Math.floor(Math.random() * 99),
      key: uniqueKey || null,
      icon,
      title,
      desc,
      dateStr: ir.formatted,
      season: ir.season?.name || "بهار",
      ts: Date.now()
    });
    if (list.length > 80) list.length = 80;
    try { localStorage.setItem(CHRONICLE_KEY, JSON.stringify(list)); } catch (e) {}
  }

  function openChronicleModal() {
    const list = loadChronicle();
    const html = list.length
      ? list.map(e => `
          <div class="ab-row-item" style="flex-direction:column;align-items:stretch;gap:4px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="color:#fde047;font-size:12px;">${e.icon || "📜"} ${e.title}</strong>
              <span style="font-size:10px;color:#7dd3fc;">🗓️ ${e.dateStr}</span>
            </div>
            <div style="font-size:11px;color:#e2e8f0;line-height:1.55;">${e.desc}</div>
          </div>
        `).join("")
      : renderNotStartedBox("📜", "دفتر تاریخ آبادی هنوز سفید است", "با گذاشتن نخستین خشت و ساخت سازه‌های آبادی، رویدادهای تاریخی سرزمین تو اینجا ثبت می‌شوند.");
    openModal("📜 دفتر تاریخ آبادی", html);
  }

  function playTutorialCinematic(cineOpts, onDone) {
    if (!cineOpts || !hudRoot) { if (onDone) onDone(); return; }
    if (isPlayingCinematic) { if (onDone) onDone(); return; }
    isPlayingCinematic = true;
    clearTutorialOverlay();
    hudRoot.querySelector("#ab-tut-quest")?.remove();

    const topBar = document.createElement("div");
    topBar.className = "ab-cine-top";
    topBar.id = "ab-cine-top";

    const botBar = document.createElement("div");
    botBar.className = "ab-cine-bot";
    botBar.id = "ab-cine-bot";
    const subTxt = cineOpts.subtitle || "";
    botBar.innerHTML = `<div class="ab-cine-sub">${subTxt}</div><button class="ab-btn-dark" id="ab-cine-skip" style="flex-shrink:0;">رد کردن ⏭️</button>`;

    hudRoot.appendChild(topBar);
    hudRoot.appendChild(botBar);

    const finishCine = () => {
      if (!isPlayingCinematic) return;
      isPlayingCinematic = false;
      if (activeCineAudio) { try { activeCineAudio.pause(); activeCineAudio.currentTime = 0; } catch (e) {} activeCineAudio = null; }
      topBar.remove();
      botBar.remove();
      window.ABADINO_VILLAGE?.stopCinematicShot?.(false);
      if (onDone) onDone();
    };

    botBar.querySelector("#ab-cine-skip").onclick = finishCine;

    if (cineOpts.audioSrc) {
      try {
        activeCineAudio = new Audio(cineOpts.audioSrc);
        activeCineAudio.play().catch(() => {});
      } catch (e) {}
    }

    if (window.ABADINO_VILLAGE?.playCinematicShot) {
      window.ABADINO_VILLAGE.playCinematicShot({
        x: cineOpts.x,
        z: cineOpts.z,
        dist: cineOpts.dist || 1800,
        yaw: cineOpts.yaw || 0,
        pitchOffset: cineOpts.pitchOffset || -0.15,
        durationMs: cineOpts.durationMs || 4200,
        orbitSpeed: cineOpts.orbitSpeed || 0.22,
        onDone: finishCine
      });
    } else {
      setTimeout(finishCine, cineOpts.durationMs || 3500);
    }
  }

  // ۱۳ مرحله کامل آموزش حاج کریم (جای فایل صوتی و دیالوگ برای روایتگری خودت آماده است)
  const TUTORIAL_STEPS = [
    {
      id: "central_plaza",
      strict: true,
      type: "central_plaza",
      cat: "public",
      cardId: "#ab-build-plaza",
      title: "سنگ‌بنای آبادی: میدان مرکزی",
      audioSrc: "", // مسیر فایل صوتی روایتگری تو
      subtitle: "", // متن دیالوگ روایتگری تو
      stepHint: "روی دکمه «ساخت‌وساز» بزن تا میدان مرکزی (قلب آبادی) را بنا کنی.",
      cardHint: "روی کارت «میدان مرکزی» بزن.",
      confirmHint: "میدان مرکزی در مرکز دشت ثابت است. تأیید ساخت را بزن.",
      checkDone: (placed) => placed.some(b => b.type === "central_plaza"),
      reward: { coins: 200, xp: 30 },
      chronicle: { icon: "⛲", title: "بنیان‌گذاری میدان مرکزی", desc: "نخستین خشت آبادی در قلب دشت گذاشته شد." },
      cinematic: { x: 0, z: 0, dist: 1900, yaw: 0.2, durationMs: 3800, orbitSpeed: 0.35, audioSrc: "", subtitle: "" }
    },
    {
      id: "darol_hokomeh",
      strict: true,
      type: "darol_hokomeh",
      cat: "management",
      cardId: "#ab-build-darol",
      title: "جایگاه کدخدا: دارالحکومه",
      audioSrc: "",
      subtitle: "",
      stepHint: "حالا «دارالحکومه» را در شمال میدان مرکزی بنا کن.",
      cardHint: "روی کارت «دارالحکومه» بزن.",
      confirmHint: "دارالحکومه در جای ثابت خود (شمال میدان) قرار دارد. تأیید کن.",
      checkDone: (placed) => placed.some(b => b.type === "darol_hokomeh"),
      reward: { coins: 250, xp: 40 },
      chronicle: { icon: "🏰", title: "گشایش دارالحکومه", desc: "مرکز فرماندهی و دیوان کدخدا در شمال میدان برپا شد." },
      cinematic: { x: 0, z: -1044, dist: 1650, yaw: -0.25, durationMs: 4000, orbitSpeed: 0.28, audioSrc: "", subtitle: "" }
    },
    {
      id: "mosque",
      strict: true,
      type: "mosque",
      cat: "management",
      cardId: "#ab-build-mosque",
      title: "کانون آرامش: مسجد جامع",
      audioSrc: "",
      subtitle: "",
      stepHint: "حالا «مسجد جامع» را در جنوب میدان مرکزی بنا کن.",
      cardHint: "روی کارت «مسجد جامع» بزن.",
      confirmHint: "مسجد جامع در جای ثابت خود (جنوب میدان) قرار دارد. تأیید کن.",
      checkDone: (placed) => placed.some(b => b.type === "mosque"),
      reward: { coins: 300, xp: 50 },
      chronicle: { icon: "🕌", title: "بنای مسجد جامع", desc: "ستون‌های اصلی آبادی (میدان، دارالحکومه و مسجد جامع) تکمیل شدند." },
      cinematic: { x: 0, z: 1044, dist: 1650, yaw: 0.25, durationMs: 4200, orbitSpeed: -0.25, audioSrc: "", subtitle: "" }
    },
    {
      id: "first_house",
      strict: false,
      type: "house",
      cat: "residential",
      cardId: "#ab-build-house",
      title: "نخستین خانه کاه‌گلی",
      audioSrc: "",
      subtitle: "",
      stepHint: "از تب «مسکونی» یک «خانه خشتی» در محله بساز تا مسافران سرپناه داشته باشند.",
      checkDone: (placed) => placed.some(b => b.type === "house"),
      reward: { coins: 150, xp: 25 },
      chronicle: { icon: "🏠", title: "ساخت نخستین خانه", desc: "اولین سرپناه خشتی برای سکونت خانواده‌ها آماده شد." }
    },
    {
      id: "small_road",
      strict: false,
      type: "road_small",
      cat: "public",
      cardId: "#ab-build-road-s",
      title: "کوچه‌کشی با راه کوچک (مبدأ و مقصد)",
      audioSrc: "",
      subtitle: "",
      stepHint: "از تب «راه‌ها و عمومی»، «راه خاکی کوچه» را انتخاب کن؛ دکمه «ثبت مبدا» را کنار خانه بزن و تا راه اصلی بکش و «ساخت تا مقصد» را بزن.",
      checkDone: (placed) => placed.some(b => b.type === "road_small"),
      reward: { coins: 120, xp: 20 },
      chronicle: { icon: "🛣️", title: "گشایش نخستین کوچه", desc: "نخستین خانه با راه کوچک به جاده اصلی متصل شد." }
    },
    {
      id: "big_road_river",
      strict: false,
      type: "road_big",
      cat: "public",
      cardId: "#ab-build-road-b",
      title: "جاده بزرگ از پشت مسجد تا رودخانه",
      audioSrc: "",
      subtitle: "",
      stepHint: "برای آب‌کشی از رودخانه، «جاده کاروان‌رو» (راه بزرگ) را انتخاب کن؛ مبدأ را دقیقاً وسط پشت مسجد جامع بگذار و مقصد را تا نزدیک رودخانه بکش.",
      checkDone: (placed) => placed.some(b => b.type === "road_big" && b.z > 1200),
      reward: { coins: 200, xp: 30 },
      chronicle: { icon: "🛤️", title: "احداث جاده رودخانه", desc: "جاده عریض کاروان‌رو از پشت مسجد جامع به سوی رودخانه کشیده شد." }
    },
    {
      id: "water_channel_river",
      strict: false,
      type: "water_channel",
      cat: "public",
      cardId: "#ab-build-channel",
      title: "جوی آب جاری روی راه (آب‌رسانی از رود)",
      audioSrc: "",
      subtitle: "",
      stepHint: "«جوی آب جاری» را انتخاب کن (جوی فقط روی راه‌های ساخته‌شده نصب می‌شود). مبدأ را کنار رودخانه روی راه بزرگ بزن و مقصد را تا آبادی بکش تا کل مسیر پرآب شود!",
      checkDone: (placed) => placed.some(b => b.hasChannel),
      reward: { coins: 250, xp: 40 },
      chronicle: { icon: "💧", title: "جاری شدن آب و ورود نخستین ساکنان", desc: "آب گوارا در جوی‌های آبادی جاری شد و نخستین خانواده‌ها ساکن شدند." },
      cinematic: { x: 0, z: 1800, dist: 1500, yaw: 0.15, durationMs: 4500, orbitSpeed: 0.2, audioSrc: "", subtitle: "" }
    },
    {
      id: "qanat_mother",
      strict: false,
      type: "qanat_mother_well",
      cat: "climate",
      cardId: "#ab-build-mother-well",
      title: "آب‌رسانی از کوهستان: مادرچاه قنات",
      audioSrc: "",
      subtitle: "",
      stepHint: "روش دوم آب‌رسانی قنات است! از پشت دارالحکومه یک راه بزرگ به سمت کوهپایه بکش و از تب «آب و اقلیم»، «مادرچاه قنات» را در کوهپایه قهوه‌ای حفر کن.",
      checkDone: (placed) => placed.some(b => b.type === "qanat_mother_well"),
      reward: { coins: 250, xp: 35 },
      chronicle: { icon: "⛏️", title: "حفر مادرچاه قنات", desc: "سفره آب زیرزمینی کوهستان برای تأمین آب پایدار کشف شد." }
    },
    {
      id: "qanat_outlet",
      strict: false,
      type: "qanat_outlet",
      cat: "climate",
      cardId: "#ab-build-qanat-out",
      title: "رشته قنات و مظهر قنات",
      audioSrc: "",
      subtitle: "",
      stepHint: "از تب «آب و اقلیم»، با «رشته قنات» از مادرچاه به سمت دشت بیا و در انتهای آن «مظهر قنات» بگذار تا آب قنات روی سطح جاری شود.",
      checkDone: (placed) => placed.some(b => b.type === "qanat_outlet"),
      reward: { coins: 250, xp: 35 },
      chronicle: { icon: "🌊", title: "گشایش مظهر قنات", desc: "آب قنات کوهستان به دشت رسید و آماده اتصال به جوی‌های آبادی شد." }
    },
    {
      id: "first_farm",
      strict: false,
      type: "farm",
      cat: "farming",
      cardId: "#ab-build-farm",
      title: "نخستین مزرعه (نظم آبادی را حفظ کن!)",
      audioSrc: "",
      subtitle: "",
      stepHint: "از تب «کشاورزی و آذوقه»، «مزرعه سنتی» را انتخاب و با گوشه اول و دوم ترسیم کن. ⚠️ تذکر مهم: آبادی را منظم بچین و مزرعه را کنار جاده اصلی نگذار؛ چون برخلاف بقیه سازه‌ها، مزرعه قابل جابه‌جایی نیست!",
      checkDone: (placed) => placed.some(b => b.type === "farm"),
      reward: { coins: 200, xp: 30 },
      chronicle: { icon: "🌾", title: "آغاز کشاورزی در دشت", desc: "نخستین زمین کشاورزی آبادی آماده بذرپاشی شد." }
    },
    {
      id: "farm_irrigation",
      strict: false,
      type: "farm_irrigation",
      cat: "farming",
      cardId: "#ab-build-farm-irrig",
      title: "جوی آبیاری دور مزرعه",
      audioSrc: "",
      subtitle: "",
      stepHint: "برای رشد کامل محصول، روی مزرعه بزن و دکمه «آبیاری» را فعال کن (یا از تب کشاورزی ابزار «جوی آبیاری» را روی مزرعه متصل به آب بزن).",
      checkDone: (placed) => placed.some(b => b.type === "farm" && b.hasIrrigation),
      reward: { coins: 200, xp: 30 },
      chronicle: { icon: "💧", title: "آبیاری نخستین کشتزار", desc: "جوی آبیاری دور مزرعه فعال شد." }
    },
    {
      id: "threshing_floor",
      strict: false,
      type: "threshing_floor",
      cat: "farming",
      cardId: "#ab-build-thresh",
      title: "خرمنگاه و انبار آذوقه",
      audioSrc: "",
      subtitle: "",
      stepHint: "غلات پس از درو به‌صورت «بافه» در مزرعه می‌مانند و باید در «خرمنگاه» کوبیده شوند. از تب کشاورزی یک «خرمنگاه سنتی» بساز.",
      checkDone: (placed) => placed.some(b => b.type === "threshing_floor"),
      reward: { coins: 250, xp: 35 },
      chronicle: { icon: "⚙️", title: "بنای خرمنگاه سنتی", desc: "چرخه برداشت و خرمن‌کوبی غلات آبادی کامل شد." }
    },
    {
      id: "bazaar_and_finish",
      strict: false,
      type: "bazaar",
      cat: "management",
      cardId: "#ab-build-bazaar",
      title: "بازارچه، استخدام نیرو و پوشش خدمات",
      audioSrc: "",
      subtitle: "",
      stepHint: "یک «بازارچه» بساز تا تجارت رونق بگیرد. یادت باشد از منوی کشویی بالا-چپ «استخدام و نیروی کار» کارگر جذب کنی و با دکمه «📡 پوشش کلی» نیازهای هر سازه را بررسی کنی!",
      checkDone: (placed) => placed.some(b => b.type === "bazaar"),
      reward: { coins: 400, xp: 60 },
      chronicle: { icon: "🏪", title: "گشایش بازارچه و پایان دوران بنیان‌گذاری", desc: "آبادی رسماً به یک جامعه زنده و پررونق تبدیل شد." },
      cinematic: { x: 0, z: 0, dist: 4200, yaw: 0.4, durationMs: 4800, orbitSpeed: 0.3, audioSrc: "", subtitle: "" }
    }
  ];

  function getTutorialDoneIds() {
    try {
      const arr = JSON.parse(localStorage.getItem(TUTORIAL_DONE_IDS_KEY) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function markTutorialStepDone(id) {
    const arr = getTutorialDoneIds();
    if (!arr.includes(id)) {
      arr.push(id);
      try { localStorage.setItem(TUTORIAL_DONE_IDS_KEY, JSON.stringify(arr)); } catch (e) {}
    }
  }

  function getTutorialState() {
    try { return localStorage.getItem(TUTORIAL_KEY) || "0"; } catch (e) { return "0"; }
  }
  function setTutorialState(v) {
    try { localStorage.setItem(TUTORIAL_KEY, String(v)); } catch (e) {}
  }
  function isTutorialActive() {
    return getTutorialState() !== "done";
  }

  function getCurrentTutorialStep() {
    if (!isTutorialActive()) return null;
    const doneIds = getTutorialDoneIds();
    for (let i = 0; i < TUTORIAL_STEPS.length; i++) {
      if (!doneIds.includes(TUTORIAL_STEPS[i].id)) return { step: TUTORIAL_STEPS[i], index: i };
    }
    return { step: { id: "complete", type: "complete", strict: false }, index: TUTORIAL_STEPS.length };
  }

  function getTutorialRequiredBuilding() {
    const cur = getCurrentTutorialStep();
    if (!cur) return null;
    if (cur.step.type === "complete") return { type: "complete" };
    if (cur.step.strict) return cur.step;
    return null;
  }

  function clearTutorialOverlay() {
    if (!hudRoot) return;
    hudRoot.querySelector("#ab-tut-backdrop")?.remove();
    hudRoot.querySelector("#ab-tut-banner")?.remove();
    hudRoot.querySelectorAll(".ab-tut-lift").forEach(el => el.classList.remove("ab-tut-lift"));
    hudRoot.querySelectorAll(".ab-tut-target").forEach(el => el.classList.remove("ab-tut-target"));
  }

  function showTutorialGuide(text, liftEl = null, targetEl = null, useBackdrop = true) {
    clearTutorialOverlay();
    if (!hudRoot) return;
    if (useBackdrop) {
      const bd = document.createElement("div");
      bd.id = "ab-tut-backdrop";
      bd.className = "ab-tut-backdrop";
      hudRoot.appendChild(bd);
    }
    if (text) {
      const bn = document.createElement("div");
      bn.id = "ab-tut-banner";
      bn.className = "ab-tut-banner";
      bn.innerHTML = `✨ ${text}`;
      hudRoot.appendChild(bn);
    }
    if (liftEl) liftEl.classList.add("ab-tut-lift");
    if (targetEl) targetEl.classList.add("ab-tut-target");
  }

  function renderFloatingQuestCard(step, index) {
    if (!hudRoot) return;
    hudRoot.querySelector("#ab-tut-quest")?.remove();
    const card = document.createElement("div");
    card.id = "ab-tut-quest";
    card.className = "ab-tut-quest";
    card.innerHTML = `
      <div class="ab-tut-quest-head">
        <span class="ab-tut-quest-title">👴🏻 ${step.title}</span>
        <span class="ab-tut-quest-badge">مرحله ${toFa(index + 1)} از ${toFa(TUTORIAL_STEPS.length)}</span>
      </div>
      <div class="ab-tut-quest-desc">${step.stepHint}</div>
      <div class="ab-tut-quest-acts">
        <button class="ab-btn-gold" id="ab-tq-go" style="flex:1;font-size:10.5px;padding:5px 8px;">🏛️ باز کردن بخش ساخت</button>
        <button class="ab-btn-dark" id="ab-tq-skip" style="font-size:10px;padding:5px 8px;">رد کردن این مرحله</button>
      </div>
    `;
    hudRoot.appendChild(card);
    card.querySelector("#ab-tq-go").onclick = () => openBuildModal(step.cat || "public");
    card.querySelector("#ab-tq-skip").onclick = () => {
      markTutorialStepDone(step.id);
      if (step.chronicle) addChronicleEntry(step.chronicle.title, step.chronicle.desc, step.chronicle.icon, "tut_" + step.id);
      syncTutorialFlow();
    };
  }

  function syncTutorialFlow() {
    if (!hudRoot || !isTutorialActive() || isPlayingCinematic) {
      if (!isTutorialActive()) { clearTutorialOverlay(); hudRoot?.querySelector("#ab-tut-quest")?.remove(); }
      return;
    }

    const cur = getCurrentTutorialStep();
    if (!cur) { clearTutorialOverlay(); hudRoot.querySelector("#ab-tut-quest")?.remove(); return; }

    // بررسی تکمیل خودکار مرحله فعلی
    if (cur.step.type !== "complete" && typeof cur.step.checkDone === "function") {
      const placed = getPlacedBuildings();
      if (cur.step.checkDone(placed, getSafeEconomyState())) {
        markTutorialStepDone(cur.step.id);
        if (cur.step.reward) unlockProgressAndApplyDelta(cur.step.reward, true);
        if (cur.step.chronicle) addChronicleEntry(cur.step.chronicle.title, cur.step.chronicle.desc, cur.step.chronicle.icon, "tut_" + cur.step.id);
        toast(`✅ مرحله «${cur.step.title}» تکمیل شد! (+${fmtNum(cur.step.reward?.coins || 0)} سکه)`);
        if (cur.step.cinematic) {
          playTutorialCinematic(cur.step.cinematic, () => syncTutorialFlow());
          return;
        }
        syncTutorialFlow();
        return;
      }
    }

    if (cur.step.type === "complete") {
      clearTutorialOverlay();
      hudRoot.querySelector("#ab-tut-quest")?.remove();
      const box = openModal("🎉 تبریک کدخدا!", `
        <div class="ab-pop-note" style="margin-top:0;margin-bottom:12px;text-align:center;font-size:12.5px;color:#fef08a;">
          آفرین کدخدا! تمام مراحل بنیان‌گذاری آبادی را با موفقیت پشت سر گذاشتی. از این پس تاریخ این سرزمین در دستان توست.
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button class="ab-btn-dark" id="ab-tut-chron" style="width:100%;padding:10px;border-color:#38bdf8;color:#7dd3fc;">📜 مشاهده دفتر تاریخ آبادی</button>
          <button class="ab-btn-gold" id="ab-tut-finish" style="width:100%;padding:11px;font-size:13px;">🏡 ادامه بازی آزاد</button>
        </div>
      `, true);
      if (box) {
        box.querySelector("#ab-tut-chron")?.addEventListener("click", () => {
          setTutorialState("done");
          closeModal();
          openChronicleModal();
        });
        box.querySelector("#ab-tut-finish")?.addEventListener("click", () => {
          setTutorialState("done");
          clearTutorialOverlay();
          closeModal();
          performFullSave();
          toast("🏡 خوش آمدی کدخدا! آبادی در دستان توست.");
        });
      }
      return;
    }

    if (cur.step.id === "central_plaza" && getTutorialState() === "0") {
      clearTutorialOverlay();
      const box = openModal("🏡 خوش آمدی کدخدا!", `
        <div class="ab-pop-note" style="margin-top:0;margin-bottom:12px;text-align:center;font-size:12.5px;color:#fef08a;">
          درود کدخدا! بیا قدم‌به‌قدم سرزمین آبادینو را از نو بسازیم.
        </div>
        <button class="ab-btn-gold" id="ab-tut-start-btn" style="width:100%;padding:11px;font-size:13px;">✨ شروع آموزش</button>
      `, true);
      box?.querySelector("#ab-tut-start-btn")?.addEventListener("click", () => {
        setTutorialState("1");
        addChronicleEntry("آغاز سفر کدخدا", "کدخدای تازه پا به دشت خاموش گذاشت تا آبادی را از نو بنا کند.", "✨", "tut_start");
        closeModal();
        syncTutorialFlow();
      });
      return;
    }

    if (cur.step.strict) {
      closeDrawer();
      hudRoot.querySelector("#ab-tut-quest")?.remove();
      const dock = hudRoot.querySelector("#ab-build-dock");
      const btn = hudRoot.querySelector("#ab-btn-build");
      showTutorialGuide(cur.step.stepHint, dock, btn, true);
    } else {
      clearTutorialOverlay();
      renderFloatingQuestCard(cur.step, cur.index);
    }
  }

  function openBuildModal(cat = null) {
    const tutReq = getTutorialRequiredBuilding();
    const isTutBuild = Boolean(tutReq && tutReq.type !== "complete");
    if (isTutBuild) {
      cat = tutReq.cat;
    } else if (cat) {
      lastBuildCat = cat;
      try { localStorage.setItem("abadino_last_build_cat_v1", cat); } catch (e) {}
    } else {
      cat = lastBuildCat || "public";
    }
    hideBuildingActionBar();
    const st = getSafeEconomyState();
    const blds = st.buildings || [];
    const hasPlaza = blds.some(b => b.type === "central_plaza");
    const hasDarol = blds.some(b => b.type === "darol_hokomeh");
    const hasMosque = blds.some(b => b.type === "mosque");

    const mudCount = blds.filter(b => b.type === "house").length;
    const nobleCount = blds.filter(b => b.type === "noble_house").length;
    const allowedNobles = Math.floor(mudCount / 3);
    const canBuildNoble = nobleCount < allowedNobles;
    const neededMudForNextNoble = (nobleCount + 1) * 3;

    const box = openModal("🏛️ ساخت‌وساز و عمران", `
      <div class="ab-tabs">
        <button class="ab-tab-btn ${cat === "public" ? "active" : ""}" data-c="public">راه‌ها و عمومی</button>
        <button class="ab-tab-btn ${cat === "climate" ? "active" : ""}" data-c="climate">آب و اقلیم</button>
        <button class="ab-tab-btn ${cat === "farming" ? "active" : ""}" data-c="farming">کشاورزی و آذوقه</button>
        <button class="ab-tab-btn ${cat === "residential" ? "active" : ""}" data-c="residential">مسکونی</button>
        <button class="ab-tab-btn ${cat === "management" ? "active" : ""}" data-c="management">مدیریتی و بازار</button>
        <button class="ab-tab-btn ${cat === "workshops" ? "active" : ""}" data-c="workshops">کارگاه‌ها و صنایع</button>
        <button class="ab-tab-btn ${cat === "culture" ? "active" : ""}" data-c="culture">فرهنگی و خدماتی</button>
        <button class="ab-tab-btn ${cat === "leisure" ? "active" : ""}" data-c="leisure">تفریحی و سلطنتی</button>
        <button class="ab-tab-btn ${cat === "decor" ? "active" : ""}" data-c="decor">تزئینات</button>
        <button class="ab-tab-btn ${cat === "defense" ? "active" : ""}" data-c="defense">دفاعی</button>
      </div>
      <div id="ab-build-body"></div>
    `, isTutBuild);

    if (!box) return;
    const body = box.querySelector("#ab-build-body");
    const imgOf = t => window.ABADINO_VILLAGE?.getBuildingPreviewImage?.(t, 1) || "";
    const thumbOf = (t, fallbackEmoji) => {
      const src = imgOf(t);
      return src ? `<img src="${src}" class="ab-bld-thumb" alt="${t}">` : `<div class="ab-bld-thumb" data-preview-type="${t}">${fallbackEmoji}</div>`;
    };

    if (cat === "public") {
      body.innerHTML = `
        <div class="ab-bld-grid">
          <div class="ab-bld-card" id="ab-build-plaza" style="${hasPlaza ? "opacity:0.55;pointer-events:none;" : ""}">
            ${thumbOf("central_plaza", "⛲")}
            <div class="ab-bld-name">میدان مرکزی</div>
            <div style="font-size:10px;color:#86efac;">${hasPlaza ? "✅ ساخته‌شده" : "اولین سازه (رایگان)"}</div>
          </div>
          <div class="ab-bld-card" id="ab-build-small-plaza">
            ${thumbOf("small_plaza", "⛲")}
            <div class="ab-bld-name">میدان کوچک</div>
            <div style="font-size:10px;color:#fde68a;">🪙 ${fmtNum(SMALL_PLAZA_SPECS[0].reqCoins)}</div>
          </div>
          <div class="ab-bld-card" id="ab-build-road-s">
            ${thumbOf("road_small", "🛣️")}
            <div class="ab-bld-name">راه خاکی کوچه</div>
            <div style="font-size:10px;color:#cbd5e1;">زمین، کوهپایه و پل چوبی روی رود</div>
          </div>
          <div class="ab-bld-card" id="ab-build-road-b">
            ${thumbOf("road_big", "🛤️")}
            <div class="ab-bld-name">جاده کاروان‌رو</div>
            <div style="font-size:10px;color:#cbd5e1;">تبدیل خودکار به پل چوبی روی آب</div>
          </div>
          <div class="ab-bld-card" id="ab-build-channel">
            ${thumbOf("water_channel", "💧")}
            <div class="ab-bld-name">جوی آب جاری</div>
            <div style="font-size:10px;color:#7dd3fc;">نیازمند اتصال به رود یا قنات</div>
          </div>
          <div class="ab-bld-card" id="ab-build-paving">
            ${thumbOf("stone_paving", "🪨")}
            <div class="ab-bld-name">سنگ‌فرش راه</div>
            <div style="font-size:10px;color:#cbd5e1;">بدون تداخل با جوی آب</div>
          </div>
          <div class="ab-bld-card danger-card" id="ab-build-road-del">
            <div class="ab-bld-thumb" style="color:#fca5a5;">🗑️</div>
            <div class="ab-bld-name" style="color:#fecaca;">حذف راه و جوی</div>
            <div style="font-size:10px;color:#fca5a5;">تکی یا مبدا تا مقصد</div>
          </div>
        </div>
      `;
      const pCard = body.querySelector("#ab-build-plaza");
      if (pCard && !hasPlaza) pCard.addEventListener("click", () => {
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "central_plaza", name: "میدان مرکزی", tilesW: 32, tilesD: 32, fixedPosition: true });
        showPlacementBar("میدان مرکزی", true, isTutBuild ? 0 : PLAZA_LEVEL_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-small-plaza").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "small_plaza", name: "میدان کوچک", tilesW: 8, tilesD: 8 });
        showPlacementBar("میدان کوچک", false, SMALL_PLAZA_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-road-s").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "road_small", name: "راه خاکی کوچه", tilesW: 1, tilesD: 1 });
        showPlacementBar("راه خاکی کوچه", false, 0, false, true);
      });
      body.querySelector("#ab-build-road-b").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "road_big", name: "جاده کاروان‌رو", tilesW: 6, tilesD: 6 });
        showPlacementBar("جاده کاروان‌رو", false, 0, false, true);
      });
      body.querySelector("#ab-build-paving")?.addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "stone_paving", name: "سنگ‌فرش راه", tilesW: 1, tilesD: 1 });
        showPlacementBar("سنگ‌فرش راه", false, 0, false, true);
      });
      body.querySelector("#ab-build-channel").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "water_channel", name: "جوی آب جاری", tilesW: 1, tilesD: 1 });
        showPlacementBar("جوی آب جاری", false, 0, false, false, true);
      });
      body.querySelector("#ab-build-road-del").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        startRoadDeleteTool();
      });

    } else if (cat === "climate") {
      body.innerHTML = `
        <div class="ab-bld-grid">
          <div class="ab-bld-card" id="ab-build-windcatcher">
            ${thumbOf("windcatcher", "🌬️")}
            <div class="ab-bld-name">بادگیر سنتی</div>
            <div style="font-size:10px;color:#7dd3fc;">🪙 ${fmtNum(WINDCATCHER_SPECS[0].reqCoins)} • تهویه و خنک‌سازی</div>
          </div>
          <div class="ab-bld-card" id="ab-build-abanbar">
            ${thumbOf("ab_anbar", "🏺")}
            <div class="ab-bld-name">آب‌انبار سنتی</div>
            <div style="font-size:10px;color:#7dd3fc;">🪙 ${fmtNum(AB_ANBAR_SPECS[0].reqCoins)} • ضد خشکسالی</div>
          </div>
          <div class="ab-bld-card" id="ab-build-well">
            ${thumbOf("water_well", "🪣")}
            <div class="ab-bld-name">چاه آب سنتی</div>
            <div style="font-size:10px;color:#7dd3fc;">🪙 ${fmtNum(WELL_LEVEL_SPECS[0].reqCoins)}</div>
          </div>
          <div class="ab-bld-card" id="ab-build-mother-well">
            ${thumbOf("qanat_mother_well", "⛏️")}
            <div class="ab-bld-name">مادرچاه قنات</div>
            <div style="font-size:10px;color:#7dd3fc;">فقط در کوهپایه قهوه‌ای</div>
          </div>
          <div class="ab-bld-card" id="ab-build-qanat-ch">
            ${thumbOf("qanat_channel", "🕳️")}
            <div class="ab-bld-name">رشته قنات</div>
            <div style="font-size:10px;color:#7dd3fc;">فقط در کوهپایه (متصل به مادرچاه)</div>
          </div>
          <div class="ab-bld-card" id="ab-build-qanat-out">
            ${thumbOf("qanat_outlet", "🌊")}
            <div class="ab-bld-name">مظهر قنات</div>
            <div style="font-size:10px;color:#7dd3fc;">قابل تردد (خروجی آب قنات)</div>
          </div>
          <div class="ab-bld-card" id="ab-build-yakhchal">
            ${thumbOf("yakhchal", "❄️")}
            <div class="ab-bld-name">یخچال خشتی</div>
            <div style="font-size:10px;color:#7dd3fc;">ذخیره یخ با دیوار سایه‌انداز</div>
          </div>
        </div>
      `;
      body.querySelector("#ab-build-windcatcher").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "windcatcher", name: "بادگیر سنتی", tilesW: 1, tilesD: 1, level: 1 });
        showPlacementBar("بادگیر سنتی", false, WINDCATCHER_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-abanbar").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "ab_anbar", name: "آب‌انبار سنتی", tilesW: 3, tilesD: 3, level: 1 });
        showPlacementBar("آب‌انبار سنتی", false, AB_ANBAR_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-well").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "water_well", name: "چاه آب سنتی", tilesW: 1, tilesD: 1, level: 1 });
        showPlacementBar("چاه آب سنتی", false, WELL_LEVEL_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-mother-well").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "qanat_mother_well", name: "مادرچاه قنات", tilesW: 3, tilesD: 3, level: 1 });
        showPlacementBar("مادرچاه قنات", false, QANAT_MOTHER_WELL_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-qanat-ch").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "qanat_channel", name: "رشته قنات", tilesW: 1, tilesD: 1 });
        showPlacementBar("رشته قنات", false, 0, false, false, false, true);
      });
      body.querySelector("#ab-build-yakhchal")?.addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "yakhchal", name: "یخچال خشتی", tilesW: 5, tilesD: 5, level: 1 });
        showPlacementBar("یخچال خشتی", false, getTierBuildSec("yakhchal", 300));
      });
      body.querySelector("#ab-build-qanat-out").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "qanat_outlet", name: "مظهر قنات", tilesW: 1, tilesD: 1, level: 1 });
        showPlacementBar("مظهر قنات", false, 0);
      });

    } else if (cat === "farming") {
      body.innerHTML = `
        <div class="ab-bld-grid">
          <div class="ab-bld-card" id="ab-build-farm">
            ${thumbOf("farm", "🌾")}
            <div class="ab-bld-name">مزرعه سنتی</div>
            <div style="font-size:10px;color:#86efac;">ترسیم محدوده با ابعاد دلخواه</div>
          </div>
          <div class="ab-bld-card" id="ab-build-farm-irrig">
            ${thumbOf("farm_irrigation", "💧")}
            <div class="ab-bld-name">جوی آبیاری</div>
            <div style="font-size:10px;color:#7dd3fc;">فعال‌سازی آب دور محدوده مزرعه</div>
          </div>
          <div class="ab-bld-card" id="ab-build-thresh">
            ${thumbOf("threshing_floor", "⚙️")}
            <div class="ab-bld-name">خرمنگاه سنتی</div>
            <div style="font-size:10px;color:#fde68a;">🪙 ${fmtNum(THRESHING_FLOOR_SPECS[0].reqCoins)} • خرمن‌کوبی غلات</div>
          </div>
          <div class="ab-bld-card" id="ab-build-warehouse">
            ${thumbOf("warehouse", "📦")}
            <div class="ab-bld-name">انبار مصالح</div>
            <div style="font-size:10px;color:#fde68a;">چوب، خشت و آجر</div>
          </div>
          <div class="ab-bld-card" id="ab-build-granary">
            ${thumbOf("granary", "🧺")}
            <div class="ab-bld-name">انبار غله</div>
            <div style="font-size:10px;color:#fde68a;">نگهداری گندم و جو</div>
          </div>
          <div class="ab-bld-card" id="ab-build-haybarn">
            ${thumbOf("hay_barn", "🌾")}
            <div class="ab-bld-name">کاه‌انبار</div>
            <div style="font-size:10px;color:#fde68a;">ذخیره کاه و علوفه</div>
          </div>
          <div class="ab-bld-card" id="ab-build-windmill">
            ${thumbOf("windmill", "🌀")}
            <div class="ab-bld-name">آسیاب بادی</div>
            <div style="font-size:10px;color:#7dd3fc;">آسباد اصیل ایرانی</div>
          </div>
          <div class="ab-bld-card" id="ab-build-watermill">
            ${thumbOf("watermill", "🌊")}
            <div class="ab-bld-name">آسیاب آبی</div>
            <div style="font-size:10px;color:#7dd3fc;">کنار رودخانه، قنات یا جوی</div>
          </div>
          <div class="ab-bld-card" id="ab-build-pigeon">
            ${thumbOf("pigeon_tower", "🕊️")}
            <div class="ab-bld-name">کبوترخانه</div>
            <div style="font-size:10px;color:#86efac;">تولید کود کشاورزی</div>
          </div>
          <div class="ab-bld-card" id="ab-build-livestock">
            ${thumbOf("livestock_pen", "🐄")}
            <div class="ab-bld-name">آغل عمومی</div>
            <div style="font-size:10px;color:#fde68a;">پرورش گاو و گوسفند</div>
          </div>
          <div class="ab-bld-card" id="ab-build-stable">
            ${thumbOf("stable", "🐎")}
            <div class="ab-bld-name">طویله</div>
            <div style="font-size:10px;color:#fde68a;">نگهداری اسب و چهارپایان</div>
          </div>
          <div class="ab-bld-card" id="ab-build-coop">
            ${thumbOf("coop", "🐔")}
            <div class="ab-bld-name">مرغداری</div>
            <div style="font-size:10px;color:#fde68a;">ساختمان بسته (۲×۳)</div>
          </div>
        </div>
      `;
      body.querySelector("#ab-build-farm").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "farm", name: "مزرعه", tilesW: 1, tilesD: 1 });
        showPlacementBar("مزرعه سنتی", false, 0, false, false, false, false, false, true, false);
      });
      body.querySelector("#ab-build-farm-irrig").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "farm_irrigation", name: "جوی آبیاری", tilesW: 1, tilesD: 1 });
        showPlacementBar("جوی آبیاری مزرعه", false, 0, false, false, false, false, false, false, true);
      });
      body.querySelector("#ab-build-thresh").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "threshing_floor", name: "خرمنگاه سنتی", tilesW: 2, tilesD: 2, level: 1 });
        showPlacementBar("خرمنگاه سنتی", false, THRESHING_FLOOR_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-warehouse").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "warehouse", name: "انبار مصالح", tilesW: 3, tilesD: 3, level: 1 });
        showPlacementBar("انبار مصالح", false, WAREHOUSE_SPECS[0].buildSec);
      });
      const bindNewFarmCard = (id, type, name, w, d) => {
        body.querySelector(id)?.addEventListener("click", () => {
          if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
          closeModal();
          window.ABADINO_VILLAGE?.startBuildingPlacement({ type, name, tilesW: w, tilesD: d, level: 1 });
          showPlacementBar(name, false, getTierBuildSec(type, 60));
        });
      };
      bindNewFarmCard("#ab-build-granary", "granary", "انبار غله", 3, 3);
      bindNewFarmCard("#ab-build-haybarn", "hay_barn", "کاه‌انبار", 3, 3);
      bindNewFarmCard("#ab-build-windmill", "windmill", "آسیاب بادی", 3, 3);
      bindNewFarmCard("#ab-build-watermill", "watermill", "آسیاب آبی", 3, 3);
      bindNewFarmCard("#ab-build-pigeon", "pigeon_tower", "کبوترخانه", 2, 2);
      bindNewFarmCard("#ab-build-livestock", "livestock_pen", "آغل عمومی", 4, 4);
      bindNewFarmCard("#ab-build-stable", "stable", "طویله", 4, 3);
      bindNewFarmCard("#ab-build-coop", "coop", "مرغداری", 2, 3);

    } else if (cat === "residential") {
      body.innerHTML = `
        <div class="ab-bld-grid">
          <div class="ab-bld-card" id="ab-build-house">
            ${thumbOf("house", "🏠")}
            <div class="ab-bld-name">خانه خشتی</div>
            <div style="font-size:10px;color:#fde68a;">🪙 ${fmtNum(HOUSE_LEVEL_SPECS[0].reqCoins)} • 🪵 ${fmtNum(HOUSE_LEVEL_SPECS[0].reqWood)}</div>
          </div>
          <div class="ab-bld-card" id="ab-build-noble" style="${!canBuildNoble ? "opacity:0.6;" : ""}">
            ${thumbOf("noble_house", "🏛️")}
            <div class="ab-bld-name">عمارت اعیانی</div>
            <div style="font-size:10px;color:${canBuildNoble ? "#fde68a" : "#fca5a5"};">${canBuildNoble ? `🪙 ${fmtNum(NOBLE_HOUSE_SPECS[0].reqCoins)} • 🪵 ${fmtNum(NOBLE_HOUSE_SPECS[0].reqWood)}` : `🔒 نیاز به ${toFa(neededMudForNextNoble)} خانه خشتی (${toFa(mudCount)}/${toFa(neededMudForNextNoble)})`}</div>
          </div>
        </div>
      `;
      body.querySelector("#ab-build-house").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "house", name: "خانه خشتی", tilesW: 3, tilesD: 3 });
        showPlacementBar("خانه خشتی", false, HOUSE_LEVEL_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-noble").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        if (!canBuildNoble) {
          toast(`برای ساخت عمارت اعیانی بعدی، ابتدا باید حداقل ${toFa(neededMudForNextNoble)} خانه خشتی در آبادی داشته باشید.`, true);
          return;
        }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "noble_house", name: "عمارت اعیانی", tilesW: 4, tilesD: 4 });
        showPlacementBar("عمارت اعیانی", false, NOBLE_HOUSE_SPECS[0].buildSec);
      });

    } else if (cat === "management") {
      body.innerHTML = `
        <div class="ab-bld-grid">
          <div class="ab-bld-card" id="ab-build-darol" style="${(hasDarol || !hasPlaza) ? "opacity:0.55;" : ""}">
            ${thumbOf("darol_hokomeh", "🏰")}
            <div class="ab-bld-name">دارالحکومه</div>
            <div style="font-size:10px;color:#fde68a;">${hasDarol ? "✅ ساخته‌شده" : (hasPlaza ? "دومین سازه (رایگان)" : "🔒 پس از میدان مرکزی")}</div>
          </div>
          <div class="ab-bld-card" id="ab-build-mosque" style="${(hasMosque || !hasDarol) ? "opacity:0.55;" : ""}">
            ${thumbOf("mosque", "🕌")}
            <div class="ab-bld-name">مسجد جامع</div>
            <div style="font-size:10px;color:#fde68a;">${hasMosque ? "✅ ساخته‌شده" : (hasDarol ? "سومین سازه ضروری" : "🔒 پس از دارالحکومه")}</div>
          </div>
          <div class="ab-bld-card" id="ab-build-builders-hall" style="${blds.some(b => b.type === "builders_hall") ? "opacity:0.55;" : ""}">
            ${thumbOf("builders_hall", "🔨")}
            <div class="ab-bld-name">سرای بناها</div>
            <div style="font-size:10px;color:#86efac;">${blds.some(b => b.type === "builders_hall") ? "✅ ساخته‌شده (برای بنای بیشتر ارتقا دهید)" : `🪙 ${fmtNum(BUILDERS_HALL_SPECS[0].reqCoins)} • +۱ بنا در هر سطح`}</div>
          </div>
          <div class="ab-bld-card" id="ab-build-caravanserai">
            ${thumbOf("caravanserai", "🐫")}
            <div class="ab-bld-name">کاروانسرا</div>
            <div style="font-size:10px;color:#fde68a;">🪙 ${fmtNum(CARAVANSERAI_SPECS[0].reqCoins)} • استراحت کاروان و تجارت</div>
          </div>
          <div class="ab-bld-card" id="ab-build-chapar">
            ${thumbOf("chapar", "🐎")}
            <div class="ab-bld-name">چاپارخانه</div>
            <div style="font-size:10px;color:#fde68a;">🪙 ${fmtNum(CHAPAR_SPECS[0].reqCoins)} • تعویض اسب و پیک سریع</div>
          </div>
          <div class="ab-bld-card" id="ab-build-bazaar">
            ${thumbOf("bazaar", "🏪")}
            <div class="ab-bld-name">بازارچه</div>
            <div style="font-size:10px;color:#fde68a;">بازار مستطیلی (۶×۳)</div>
          </div>
          <div class="ab-bld-card" id="ab-build-blacksmith">
            ${thumbOf("blacksmith", "⚒️")}
            <div class="ab-bld-name">آهنگری</div>
            <div style="font-size:10px;color:#fde68a;">ساخت ابزار فلزی و کشاورزی</div>
          </div>
          <div class="ab-bld-card" id="ab-build-bakery">
            ${thumbOf("bakery", "🥖")}
            <div class="ab-bld-name">نانوایی عمومی</div>
            <div style="font-size:10px;color:#fde68a;">پخت نان تازه برای اهالی</div>
          </div>
          <div class="ab-bld-card" id="ab-m-kababi">${thumbOf("kababi", "🍢")}<div class="ab-bld-name">کبابی سنتی</div><div style="font-size:10px;color:#fde68a;">منقل زغالی با دود و کباب</div></div>
          <div class="ab-bld-card" id="ab-m-dokan">${thumbOf("dokan", "🏪")}<div class="ab-bld-name">دکان محلی</div><div style="font-size:10px;color:#fde68a;">فروشگاه کوچک محله (۲×۲)</div></div>
          <div class="ab-bld-card" id="ab-m-timcheh">${thumbOf("timcheh", "🏛️")}<div class="ab-bld-name">تیمچه</div><div style="font-size:10px;color:#fde68a;">سرای تجارت فرش و ابریشم</div></div>
          <div class="ab-bld-card" id="ab-m-mint">${thumbOf("mint", "🪙")}<div class="ab-bld-name">ضرابخانه</div><div style="font-size:10px;color:#fde68a;">ضرب سکه (نیازمند استخدام)</div></div>
          <div class="ab-bld-card" id="ab-m-treasury">${thumbOf("treasury_house", "💰")}<div class="ab-bld-name">خزانه‌خانه</div><div style="font-size:10px;color:#fde68a;">نگهداری سکه و دارایی‌ها</div></div>
          <div class="ab-bld-card" id="ab-m-divan">${thumbOf("divan_house", "📜")}<div class="ab-bld-name">دیوان‌خانه</div><div style="font-size:10px;color:#fde68a;">امور اداری و مکاتبات</div></div>
          <div class="ab-bld-card" id="ab-m-court">${thumbOf("court_house", "⚖️")}<div class="ab-bld-name">محکمه (دارالقضا)</div><div style="font-size:10px;color:#fde68a;">رسیدگی به دعاوی مردم</div></div>
          <div class="ab-bld-card" id="ab-m-tax">${thumbOf("tax_office", "🧾")}<div class="ab-bld-name">دفتر مالیات</div><div style="font-size:10px;color:#fde68a;">ثبت و دریافت مالیات</div></div>
          <div class="ab-bld-card" id="ab-m-post">${thumbOf("post_office", "✉️")}<div class="ab-bld-name">پست‌خانه</div><div style="font-size:10px;color:#fde68a;">توزیع نامه‌ها و بسته‌ها</div></div>
          <div class="ab-bld-card" id="ab-m-guest">${thumbOf("gov_guesthouse", "🏨")}<div class="ab-bld-name">مهمان‌سرای حکومتی</div><div style="font-size:10px;color:#fde68a;">اقامت مهمانان حکومتی</div></div>
        </div>
      `;
      const dCard = body.querySelector("#ab-build-darol");
      if (dCard && !hasDarol) dCard.addEventListener("click", () => {
        if (!hasPlaza) { toast("ابتدا میدان مرکزی را از تب «راه‌ها و عمومی» بنا کنید.", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "darol_hokomeh", name: "دارالحکومه", tilesW: 20, tilesD: 20, fixedPosition: true });
        showPlacementBar("دارالحکومه", true, isTutBuild ? 0 : DAROL_LEVEL_SPECS[0].buildSec);
      });
      const mCard = body.querySelector("#ab-build-mosque");
      if (mCard && !hasMosque) mCard.addEventListener("click", () => {
        if (!hasDarol) { toast("ابتدا میدان مرکزی و دارالحکومه را بنا کنید.", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "mosque", name: "مسجد جامع", tilesW: 20, tilesD: 20, fixedPosition: true });
        showPlacementBar("مسجد جامع", true, isTutBuild ? 0 : MOSQUE_LEVEL_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-builders-hall").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        if (blds.some(b => b.type === "builders_hall")) { toast("سرای بناها فقط یک بار قابل ساخت است؛ برای دریافت بنای جدید آن را ارتقا دهید.", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "builders_hall", name: "سرای بناها", tilesW: 3, tilesD: 3, level: 1 });
        showPlacementBar("سرای بناها", false, BUILDERS_HALL_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-caravanserai").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "caravanserai", name: "کاروانسرا", tilesW: 8, tilesD: 8, level: 1 });
        showPlacementBar("کاروانسرا", false, CARAVANSERAI_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-chapar").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "chapar", name: "چاپارخانه", tilesW: 5, tilesD: 5, level: 1 });
        showPlacementBar("چاپارخانه", false, CHAPAR_SPECS[0].buildSec);
      });
      [
        ["#ab-build-bazaar", "bazaar", "بازارچه", 6, 3],
        ["#ab-build-blacksmith", "blacksmith", "آهنگری", 3, 3],
        ["#ab-build-bakery", "bakery", "نانوایی عمومی", 3, 3],
        ["#ab-m-kababi", "kababi", "کبابی سنتی", 3, 3],
        ["#ab-m-dokan", "dokan", "دکان محلی", 2, 2],
        ["#ab-m-timcheh", "timcheh", "تیمچه", 5, 5],
        ["#ab-m-mint", "mint", "ضرابخانه", 6, 5],
        ["#ab-m-treasury", "treasury_house", "خزانه‌خانه", 4, 4],
        ["#ab-m-divan", "divan_house", "دیوان‌خانه", 4, 4],
        ["#ab-m-court", "court_house", "محکمه (دارالقضا)", 4, 4],
        ["#ab-m-tax", "tax_office", "دفتر مالیات", 3, 3],
        ["#ab-m-post", "post_office", "پست‌خانه", 3, 3],
        ["#ab-m-guest", "gov_guesthouse", "مهمان‌سرای حکومتی", 5, 4]
      ].forEach(([id, type, name, w, d]) => {
        body.querySelector(id)?.addEventListener("click", () => {
          if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
          closeModal();
          window.ABADINO_VILLAGE?.startBuildingPlacement({ type, name, tilesW: w, tilesD: d, level: 1 });
          showPlacementBar(name, false, getTierBuildSec(type, 60));
        });
      });

    } else if (cat === "workshops") {
      const svName = getProvinceSouvenirName(getPlayerProvince());
      const wsItems = [
        ["#ab-ws-woodcutter", "woodcutter", "کلبه هیزم‌شکن", 3, 3, "🪓", "فقط در جنگل (جنوب رودخانه)"],
        ["#ab-ws-fishery", "fishery", "کلبه صیادی", 3, 3, "🎣", "فقط روی ساحل کنار رودخانه"],
        ["#ab-ws-brickworks", "brickworks", "خشت‌مالی", 3, 3, "🧱", "تولید خشت خام و آجر پخته"],
        ["#ab-ws-quarry", "stone_quarry", "معدن سنگ", 4, 4, "⛏️", "فقط اولین ردیف چسبیده به کوه"],
        ["#ab-ws-tileworks", "tileworks", "کاشی‌پزی", 3, 3, "💠", "کاشی ساده و فیروزه‌ای ممتاز"],
        ["#ab-ws-weaving", "weaving_workshop", "کارگاه بافندگی", 3, 3, "🧵", "تولید پارچه و پوشاک سنتی"],
        ["#ab-ws-silkfarm", "silk_farm", "تولید ابریشم", 3, 3, "🐛", "پرورش کرم ابریشم و پیله"],
        ["#ab-ws-silkreel", "silk_reeling", "ابریشم‌کشی", 3, 3, "🕸️", "تبدیل پیله به نخ ابریشم خام"],
        ["#ab-ws-dyehouse", "dyehouse", "رنگرزخانه", 3, 3, "🎨", "رنگرزی طبیعی نخ و پارچه"],
        ["#ab-ws-rosewater", "rosewater_workshop", "گلاب‌گیری", 3, 3, "🌹", "تقطیر گلاب ناب با دیگ مسی"],
        ["#ab-ws-carpet", "carpet_workshop", "قالی‌بافی", 4, 3, "🧶", "بافت قالی دستباف صادراتی"],
        ["#ab-ws-handicrafts", "handicrafts_workshop", "صنایع دستی", 3, 3, "🏺", "میناکاری، خاتم و قلم‌زنی"],
        ["#ab-ws-souvenir", "souvenir_workshop", "کارگاه سوغات", 3, 3, "🎁", `سوغات منطقه: ${svName}`],
        ["#ab-ws-copper", "coppersmith", "مسگری", 3, 3, "⚱️", "ساخت ظروف مسی بادوام"],
        ["#ab-ws-pottery", "pottery", "سفالگری", 3, 3, "🫖", "ساخت کوزه و ظروف سفالی"],
        ["#ab-ws-felt", "felt_workshop", "نمدمالی", 3, 3, "🧶", "تولید زیرانداز و نمد"],
        ["#ab-ws-woodturn", "woodturning", "خراطی", 3, 3, "🪵", "ساخت وسایل چوبی تراشیده"],
        ["#ab-ws-saddlery", "saddlery", "زین‌سازی", 3, 3, "🐎", "ساخت زین اسب و الاغ"],
        ["#ab-ws-basketry", "basketry", "سبدبافی", 3, 3, "🧺", "بافت سبد با الیاف گیاهی"],
        ["#ab-ws-tannery", "tannery", "دباغی پوست", 3, 3, "🧥", "آماده‌سازی پوست و چرم"],
        ["#ab-ws-soap", "soap_workshop", "صابون‌پزی", 3, 3, "🧼", "تولید صابون سنتی"],
        ["#ab-ws-candle", "candle_workshop", "شمع‌سازی", 3, 3, "🕯️", "تولید شمع برای روشنایی"],
        ["#ab-ws-lime", "lime_kiln", "کوره آهک‌پزی", 3, 3, "🔥", "تولید آهک و ساروج"],
        ["#ab-ws-harness", "harness_workshop", "یراق‌سازی", 3, 3, "⛓️", "ساخت یراق‌آلات فلزی"]
      ];
      body.innerHTML = `<div class="ab-bld-grid">${wsItems.map(([id, type, name, w, d, em, sub]) => `
        <div class="ab-bld-card" id="${id.slice(1)}">
          ${thumbOf(type, em)}
          <div class="ab-bld-name">${name}</div>
          <div style="font-size:9.8px;color:#cbd5e1;">${sub}</div>
        </div>
      `).join("")}</div>`;
      wsItems.forEach(([id, type, name, w, d]) => {
        body.querySelector(id)?.addEventListener("click", () => {
          if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
          closeModal();
          window.ABADINO_VILLAGE?.startBuildingPlacement({ type, name, tilesW: w, tilesD: d, level: 1 });
          showPlacementBar(name, false, getTierBuildSec(type, 60));
        });
      });

    } else if (cat === "culture") {
      body.innerHTML = `
        <div class="ab-bld-grid">
          <div class="ab-bld-card" id="ab-build-bathhouse">${thumbOf("bathhouse", "🛁")}<div class="ab-bld-name">حمام عمومی</div><div style="font-size:10px;color:#7dd3fc;">بهداشت و سلامت اهالی</div></div>
          <div class="ab-bld-card" id="ab-build-zurkhaneh">${thumbOf("zurkhaneh", "💪")}<div class="ab-bld-name">زورخانه</div><div style="font-size:10px;color:#fde68a;">ورزش پهلوانی (+صدا)</div></div>
          <div class="ab-bld-card" id="ab-build-maktab">${thumbOf("maktab", "📖")}<div class="ab-bld-name">مکتب‌خانه</div><div style="font-size:10px;color:#7dd3fc;">آموزش کودکان (+صدا)</div></div>
          <div class="ab-bld-card" id="ab-build-chaykhaneh">${thumbOf("chaykhaneh", "☕")}<div class="ab-bld-name">چای‌خانه</div><div style="font-size:10px;color:#fde68a;">نشاط و گفت‌وگو (+صدا)</div></div>
          <div class="ab-bld-card" id="ab-build-hosseiniyeh">${thumbOf("hosseiniyeh", "🏴")}<div class="ab-bld-name">حسینیه</div><div style="font-size:10px;color:#86efac;">گردهمایی مذهبی</div></div>
          <div class="ab-bld-card" id="ab-build-saqakhaneh">${thumbOf("saqakhaneh", "🚰")}<div class="ab-bld-name">سقاخانه</div><div style="font-size:10px;color:#7dd3fc;">آب آشامیدنی رهگذران</div></div>
          <div class="ab-bld-card" id="ab-c-smosque">${thumbOf("small_mosque", "🕌")}<div class="ab-bld-name">مسجد محله</div><div style="font-size:10px;color:#86efac;">مسجد خشتی محلی</div></div>
          <div class="ab-bld-card" id="ab-c-shafa">${thumbOf("darolshafa", "🏥")}<div class="ab-bld-name">دارالشفا</div><div style="font-size:10px;color:#86efac;">مرکز درمانی آبادی</div></div>
          <div class="ab-bld-card" id="ab-c-pharm">${thumbOf("pharmacy", "🌿")}<div class="ab-bld-name">داروخانه سنتی</div><div style="font-size:10px;color:#86efac;">عرضه داروهای گیاهی</div></div>
          <div class="ab-bld-card" id="ab-c-lib">${thumbOf("library", "📚")}<div class="ab-bld-name">کتابخانه</div><div style="font-size:10px;color:#7dd3fc;">مرکز علم و نسخ خطی</div></div>
          <div class="ab-bld-card" id="ab-c-obs">${thumbOf("observatory", "🔭")}<div class="ab-bld-name">رصدخانه</div><div style="font-size:10px;color:#fde68a;">نجوم و تقویم‌نگاری</div></div>
          <div class="ab-bld-card" id="ab-c-cem">${thumbOf("cemetery", "🪦")}<div class="ab-bld-name">گورستان آبادی</div><div style="font-size:10px;color:#cbd5e1;">آرامستان درگذشتگان</div></div>
          <div class="ab-bld-card" id="ab-c-ghas">${thumbOf("ghassalkhaneh", "🚿")}<div class="ab-bld-name">غسال‌خانه</div><div style="font-size:10px;color:#cbd5e1;">شست‌وشوی اموات</div></div>
        </div>
      `;
      [
        ["#ab-build-bathhouse", "bathhouse", "حمام عمومی", 4, 4],
        ["#ab-build-zurkhaneh", "zurkhaneh", "زورخانه", 4, 4],
        ["#ab-build-maktab", "maktab", "مکتب‌خانه", 3, 3],
        ["#ab-build-chaykhaneh", "chaykhaneh", "چای‌خانه", 3, 3],
        ["#ab-build-hosseiniyeh", "hosseiniyeh", "حسینیه", 5, 5],
        ["#ab-build-saqakhaneh", "saqakhaneh", "سقاخانه", 1, 1],
        ["#ab-c-smosque", "small_mosque", "مسجد محله", 5, 5],
        ["#ab-c-shafa", "darolshafa", "دارالشفا", 5, 5],
        ["#ab-c-pharm", "pharmacy", "داروخانه سنتی", 4, 3],
        ["#ab-c-lib", "library", "کتابخانه", 5, 3],
        ["#ab-c-obs", "observatory", "رصدخانه", 4, 4],
        ["#ab-c-cem", "cemetery", "گورستان آبادی", 14, 14],
        ["#ab-c-ghas", "ghassalkhaneh", "غسال‌خانه", 3, 3]
      ].forEach(([id, type, name, w, d]) => {
        body.querySelector(id)?.addEventListener("click", () => {
          if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
          closeModal();
          window.ABADINO_VILLAGE?.startBuildingPlacement({ type, name, tilesW: w, tilesD: d, level: 1 });
          showPlacementBar(name, false, getTierBuildSec(type, 60));
        });
      });

    } else if (cat === "leisure") {
      const leiItems = [
        ["#ab-l-menag", "royal_menagerie", "وحش سلطنتی", 6, 6, "🦁", "شیر، آهو و طاووس باکیفیت"],
        ["#ab-l-pgarden", "persian_garden", "باغ ایرانی", 6, 6, "🌳", "چهارباغ، کوشک و فواره"],
        ["#ab-l-pleasure", "pleasure_garden", "باغ تفرج", 5, 5, "🌺", "گردشگاه سرسبز و آرامش‌بخش"],
        ["#ab-l-wrest", "wrestling_arena", "میدان کشتی", 5, 5, "🤼", "مسابقات کشتی پهلوانی"],
        ["#ab-l-race", "horse_racing", "میدان اسب‌دوانی", 10, 6, "🏇", "مسابقه زنده و دویدن اسب‌ها"],
        ["#ab-l-naqqal", "naqqalkhaneh", "نقال‌خانه", 4, 4, "🎭", "شاهنامه‌خوانی و داستان حماسی"]
      ];
      body.innerHTML = `<div class="ab-bld-grid">${leiItems.map(([id, type, name, w, d, em, sub]) => `
        <div class="ab-bld-card" id="${id.slice(1)}">${thumbOf(type, em)}<div class="ab-bld-name">${name}</div><div style="font-size:10px;color:#fde68a;">${sub}</div></div>
      `).join("")}</div>`;
      leiItems.forEach(([id, type, name, w, d]) => {
        body.querySelector(id)?.addEventListener("click", () => {
          if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
          closeModal();
          window.ABADINO_VILLAGE?.startBuildingPlacement({ type, name, tilesW: w, tilesD: d, level: 1 });
          showPlacementBar(name, false, getTierBuildSec(type, 900));
        });
      });

    } else if (cat === "decor") {
      const decItems = [
        ["#ab-dec-tree", "decor_tree", "درخت سرو", "🌲", "سرسبزی و طراوت محله"],
        ["#ab-dec-flower", "decor_flowerbed", "باغچه گل", "🌺", "زیباسازی حاشیه کوچه‌ها"],
        ["#ab-dec-bench", "decor_bench", "سکو و نیمکت", "🪑", "محل استراحت اهالی"],
        ["#ab-dec-fountain", "decor_fountain", "حوض و فواره", "⛲", "حوضچه با آب متحرک"],
        ["#ab-dec-lamp", "decor_lamp", "چراغ‌پایه شب", "🏮", "روشنایی گرم در شب"]
      ];
      body.innerHTML = `<div class="ab-bld-grid">${decItems.map(([id, type, name, em, sub]) => `
        <div class="ab-bld-card" id="${id.slice(1)}">${thumbOf(type, em)}<div class="ab-bld-name">${name}</div><div style="font-size:10px;color:#cbd5e1;">${sub}</div></div>
      `).join("")}</div>`;
      decItems.forEach(([id, type, name]) => {
        body.querySelector(id)?.addEventListener("click", () => {
          if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
          closeModal();
          window.ABADINO_VILLAGE?.startBuildingPlacement({ type, name, tilesW: 1, tilesD: 1, level: 1 });
          showPlacementBar(name, false, 0);
        });
      });

    } else {
      body.innerHTML = `
        <div class="ab-bld-grid">
          <div class="ab-bld-card" id="ab-build-fortress">
            ${thumbOf("fortress", "🏯")}
            <div class="ab-bld-name">قلعه آبادی</div>
            <div style="font-size:10px;color:#fde68a;">🪙 ${fmtNum(FORTRESS_SPECS[0].reqCoins)} • پناهگاه و دفاع مستحکم</div>
          </div>
          <div class="ab-bld-card" id="ab-build-darugheh-def">
            ${thumbOf("darugheh", "🛡️")}
            <div class="ab-bld-name">داروغه‌خانه</div>
            <div style="font-size:10px;color:#7dd3fc;">🪙 ${fmtNum(DARUGHEH_SPECS[0].reqCoins)} • مأموران انتظامی</div>
          </div>
          <div class="ab-bld-card" id="ab-build-citywall">
            ${thumbOf("city_wall", "🧱")}
            <div class="ab-bld-name">دیوار بزرگ خشتی</div>
            <div style="font-size:10px;color:#fde68a;">حصارکشی خطی (مبدا تا مقصد)</div>
          </div>
          <div class="ab-bld-card" id="ab-build-citygate">
            ${thumbOf("city_gate", "⛩️")}
            <div class="ab-bld-name">دروازه بزرگ شهر</div>
            <div style="font-size:10px;color:#fde68a;">۶ خانه دهانه + ۲ برج و نگهبان</div>
          </div>
          <div class="ab-bld-card" id="ab-build-watchtower">
            ${thumbOf("watchtower", "🗼")}
            <div class="ab-bld-name">برج دیده‌بانی</div>
            <div style="font-size:10px;color:#fde68a;">مراقبت از اطراف آبادی</div>
          </div>
        </div>
      `;
      body.querySelector("#ab-build-fortress").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "fortress", name: "قلعه آبادی", tilesW: 8, tilesD: 8, level: 1 });
        showPlacementBar("قلعه آبادی", false, FORTRESS_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-darugheh-def").addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "darugheh", name: "داروغه‌خانه", tilesW: 6, tilesD: 6, level: 1 });
        showPlacementBar("داروغه‌خانه", false, DARUGHEH_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-citywall")?.addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "city_wall", name: "دیوار بزرگ خشتی", tilesW: 2, tilesD: 2, level: 1 });
        showPlacementBar("دیوار بزرگ خشتی", false, 0, false, true);
      });
      body.querySelector("#ab-build-citygate")?.addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "city_gate", name: "دروازه بزرگ شهر", tilesW: 14, tilesD: 2, level: 1 });
        showPlacementBar("دروازه بزرگ شهر", false, 900);
      });
      body.querySelector("#ab-build-watchtower")?.addEventListener("click", () => {
        if (!hasDarol || !hasMosque) { toast("ابتدا میدان مرکزی، دارالحکومه و مسجد جامع را به ترتیب بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "watchtower", name: "برج دیده‌بانی", tilesW: 2, tilesD: 2, level: 1 });
        showPlacementBar("برج دیده‌بانی", false, getTierBuildSec("watchtower", 90));
      });
    }

    hydratePreviewThumbs(body);
    box.querySelectorAll(".ab-tab-btn").forEach(b => b.addEventListener("click", () => openBuildModal(b.dataset.c)));
    if (isTutBuild) {
      box.querySelectorAll(".ab-tab-btn").forEach(tb => tb.classList.add("ab-tut-dim"));
      box.querySelectorAll(".ab-bld-card").forEach(cd => cd.classList.add("ab-tut-dim"));
      const targetCard = body.querySelector(tutReq.cardId);
      if (targetCard) {
        targetCard.classList.remove("ab-tut-dim");
        targetCard.classList.add("ab-tut-target");
      }
      showTutorialGuide(tutReq.cardHint, null, null, false);
    }
  }

  function syncExtendedWorkforceDefs() {
    const defs = window.ABADINO_WORKFORCE?.WORKPLACE_DEFS;
    if (!defs) return;
    const extDefs = {
      mint: { icon: "🪙", roleTitle: "استاد ضراب", desc: "ضرب سکه رسمی و افزایش درآمد خزانه", maxSlotsByLevel: [2, 4, 6] },
      treasury_house: { icon: "💰", roleTitle: "خزانه‌دار", desc: "نگهداری و حسابداری دارایی‌های آبادی", maxSlotsByLevel: [1, 2, 3] },
      divan_house: { icon: "📜", roleTitle: "منشی دیوان", desc: "ثبت اسناد و مکاتبات حکومتی", maxSlotsByLevel: [2, 3, 4] },
      court_house: { icon: "⚖️", roleTitle: "قاضی و دبیر", desc: "رسیدگی به دعاوی و عدالت در آبادی", maxSlotsByLevel: [1, 2, 3] },
      tax_office: { icon: "🧾", roleTitle: "مأمور مالیات", desc: "ثبت و وصول منظم مالیات و عوارض", maxSlotsByLevel: [1, 2, 3] },
      post_office: { icon: "✉️", roleTitle: "پیک و نامه‌رسان", desc: "دریافت و توزیع نامه‌ها و بسته‌ها", maxSlotsByLevel: [1, 2, 3] },
      gov_guesthouse: { icon: "🏨", roleTitle: "مهماندار حکومتی", desc: "پذیرایی از مأموران و مهمانان ویژه", maxSlotsByLevel: [2, 3, 4] },
      darolshafa: { icon: "🏥", roleTitle: "حکیم و طبیب", desc: "درمان بیماران و حفظ سلامت آبادی", maxSlotsByLevel: [2, 3, 5] },
      pharmacy: { icon: "🌿", roleTitle: "عطار و داروساز", desc: "تهیه و عرضه داروهای گیاهی", maxSlotsByLevel: [1, 2, 3] },
      library: { icon: "📚", roleTitle: "کتابدار و کاتب", desc: "نگهداری نسخ خطی و آموزش", maxSlotsByLevel: [1, 2, 3] },
      observatory: { icon: "🔭", roleTitle: "منجم", desc: "رصد ستارگان و تقویم‌نگاری", maxSlotsByLevel: [1, 2, 3] },
      kababi: { icon: "🍢", roleTitle: "آشپز کبابی", desc: "پخت کباب و پذیرایی از اهالی", maxSlotsByLevel: [1, 2, 3] },
      timcheh: { icon: "🏛️", roleTitle: "حجره‌دار تیمچه", desc: "مدیریت تجارت فرش و کالاهای نفیس", maxSlotsByLevel: [2, 3, 5] },
      dokan: { icon: "🏪", roleTitle: "دکان‌دار", desc: "فروش مایحتاج روزانه محله", maxSlotsByLevel: [1, 2, 2] },
      ghassalkhaneh: { icon: "🚿", roleTitle: "غسال", desc: "انجام آیین شست‌وشوی اموات", maxSlotsByLevel: [1, 2, 2] },
      naqqalkhaneh: { icon: "🎭", roleTitle: "نقال و شاهنامه‌خوان", desc: "اجرای داستان‌های حماسی", maxSlotsByLevel: [1, 2, 3] },
      royal_menagerie: { icon: "🦁", roleTitle: "نگهبان وحش سلطنتی", desc: "مراقبت از حیوانات وحشی سلطنتی", maxSlotsByLevel: [2, 3, 4] },
      horse_racing: { icon: "🏇", roleTitle: "سوارکار و مربی", desc: "برگزاری مسابقات اسب‌دوانی", maxSlotsByLevel: [2, 4, 6] },
      felt_workshop: { icon: "🧶", roleTitle: "نمدمال", desc: "تولید زیرانداز و محصولات نمدی", maxSlotsByLevel: [1, 2, 3] },
      woodturning: { icon: "🪵", roleTitle: "خراط", desc: "ساخت وسایل چوبی با چرخ خراطی", maxSlotsByLevel: [1, 2, 3] },
      saddlery: { icon: "🐎", roleTitle: "زین‌ساز", desc: "ساخت زین و تجهیزات اسب", maxSlotsByLevel: [1, 2, 3] },
      basketry: { icon: "🧺", roleTitle: "سبدباف", desc: "تولید سبد با شاخه و الیاف", maxSlotsByLevel: [1, 2, 3] },
      tannery: { icon: "🧥", roleTitle: "دباغ", desc: "دباغی پوست و تولید چرم", maxSlotsByLevel: [1, 2, 3] },
      soap_workshop: { icon: "🧼", roleTitle: "صابون‌پز", desc: "تولید صابون سنتی", maxSlotsByLevel: [1, 2, 3] },
      candle_workshop: { icon: "🕯️", roleTitle: "شمع‌ساز", desc: "تولید شمع برای روشنایی", maxSlotsByLevel: [1, 2, 3] },
      lime_kiln: { icon: "🔥", roleTitle: "کوره‎دار آهک", desc: "تولید آهک و ساروج", maxSlotsByLevel: [1, 2, 3] },
      harness_workshop: { icon: "⛓️", roleTitle: "یراق‌ساز", desc: "ساخت یراق‌آلات فلزی", maxSlotsByLevel: [1, 2, 3] },
      woodcutter: { icon: "🪓", roleTitle: "هیزم‌شکن", desc: "تأمین چوب و الوار از جنگل", maxSlotsByLevel: [1, 2, 3] },
      fishery: { icon: "🎣", roleTitle: "صیاد", desc: "صید ماهی تازه از رودخانه", maxSlotsByLevel: [1, 2, 3] },
      brickworks: { icon: "🧱", roleTitle: "خشت‌مال", desc: "تولید خشت خام و آجر", maxSlotsByLevel: [1, 2, 3] },
      stone_quarry: { icon: "⛏️", roleTitle: "معدن‌چی سنگ", desc: "استخراج سنگ کوهستان", maxSlotsByLevel: [2, 3, 4] },
      tileworks: { icon: "💠", roleTitle: "کاشی‌پز", desc: "تولید کاشی ساده و فیروزه‌ای", maxSlotsByLevel: [1, 2, 3] },
      weaving_workshop: { icon: "🧵", roleTitle: "بافنده", desc: "تولید پارچه و پوشاک", maxSlotsByLevel: [1, 2, 3] },
      silk_farm: { icon: "🐛", roleTitle: "نوغان‌دار", desc: "پرورش کرم ابریشم و پیله", maxSlotsByLevel: [1, 2, 3] },
      silk_reeling: { icon: "🕸️", roleTitle: "ابریشم‌کش", desc: "تولید نخ ابریشم خام", maxSlotsByLevel: [1, 2, 3] },
      dyehouse: { icon: "🎨", roleTitle: "رنگرز", desc: "رنگرزی طبیعی نخ و پارچه", maxSlotsByLevel: [1, 2, 3] },
      rosewater_workshop: { icon: "🌹", roleTitle: "گلاب‌گیر", desc: "تقطیر گلاب ناب", maxSlotsByLevel: [1, 2, 3] },
      carpet_workshop: { icon: "🧶", roleTitle: "قالی‌باف", desc: "بافت قالی دستباف صادراتی", maxSlotsByLevel: [2, 3, 4] },
      handicrafts_workshop: { icon: "🏺", roleTitle: "هنرمند صنایع دستی", desc: "ساخت آثار میناکاری و خاتم", maxSlotsByLevel: [1, 2, 3] },
      souvenir_workshop: { icon: "🎁", roleTitle: "قناد سوغات", desc: "تولید سوغات سنتی استان", maxSlotsByLevel: [1, 2, 3] },
      coppersmith: { icon: "⚱️", roleTitle: "مسگر", desc: "ساخت ظروف مسی", maxSlotsByLevel: [1, 2, 3] },
      pottery: { icon: "🫖", roleTitle: "سفالگر", desc: "ساخت کوزه و ظروف سفالی", maxSlotsByLevel: [1, 2, 3] }
    };
    Object.keys(extDefs).forEach(k => { if (!defs[k]) defs[k] = extDefs[k]; });
  }

  function openWorkforceModal(tab = "workplaces", filterBldId = null) {
    syncExtendedWorkforceDefs();
    const wf = window.ABADINO_WORKFORCE;
    const st = getSafeEconomyState();
    const started = hasVillageStarted(st);
    const box = openModal("👷 استخدام و نیروی کار", `
      <div class="ab-tabs">
        <button class="ab-tab-btn ${tab === "workplaces" ? "active" : ""}" data-t="workplaces">محل‌های کار</button>
        <button class="ab-tab-btn ${tab === "requests" ? "active" : ""}" data-t="requests">درخواست‌های کدخدا</button>
        <button class="ab-tab-btn ${tab === "applicants" ? "active" : ""}" data-t="applicants">متقاضیان</button>
        <button class="ab-tab-btn ${tab === "hired" ? "active" : ""}" data-t="hired">استخدام‌شده‌ها</button>
      </div>
      <div id="ab-wf-body"></div>
    `);
    if (!box) return;
    const body = box.querySelector("#ab-wf-body");

    if (!started || !wf) {
      body.innerHTML = renderNotStartedBox("👷", "ابتدا سازه‌های آبادی را بنا کنید", "پس از ساخت سازه‌های آبادی می‌توانید برای هر محل کار نیرو استخدام کنید.");
    } else if (tab === "workplaces") {
      const places = wf.getWorkplacesSummary();
      if (!places.length) {
        body.innerHTML = renderNotStartedBox("🏗️", "محل کاری برای استخدام آماده نیست", "مزرعه، خرمنگاه، انبار، کارگاه یا سازه‌های خدماتی بسازید تا اینجا نمایش داده شوند.");
      } else {
        body.innerHTML = places.map(p => `
          <div class="ab-row-item" style="flex-direction:column;align-items:stretch;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="color:#fde68a;">${p.def.icon} ${p.building.name} (${p.def.roleTitle})</strong>
              <span style="font-size:10.5px;color:#7dd3fc;">ظرفیت: ${toFa(p.hiredCount)}/${toFa(p.maxSlots)}</span>
            </div>
            <div style="font-size:10px;color:#cbd5e1;">${p.def.desc}</div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:4px;">
              <span style="font-size:10px;color:${p.applicantsCount ? "#86efac" : "#94a3b8"};">${p.applicantsCount ? `📢 ${toFa(p.applicantsCount)} متقاضی آماده بررسی` : (p.openSlots > 0 ? "ظرفیت خالی دارد" : "✅ ظرفیت تکمیل است")}</span>
              <div style="display:flex;gap:5px;">
                ${p.applicantsCount ? `<button class="ab-btn-gold" data-view-apps="${p.building.id}">متقاضیان</button>` : ""}
                ${p.openSlots > 0 ? `<button class="ab-btn-dark" data-req-bld="${p.building.id}">${p.hasRequest ? "🔄 فراخوان مجدد" : "📢 ثبت درخواست"}</button>` : ""}
              </div>
            </div>
          </div>
        `).join("");

        body.querySelectorAll("button[data-req-bld]").forEach(btn => btn.addEventListener("click", () => {
          const res = wf.issueRecruitmentRequest(btn.dataset.reqBld);
          if (res && res.ok) {
            const targetP = places.find(x => x.building.id === btn.dataset.reqBld); onNewApplicants(btn.dataset.reqBld, targetP?.building?.name || "محل کار", res.count);
            openWorkforceModal("applicants", btn.dataset.reqBld);
          } else toast(res?.reason || "خطا در ثبت درخواست", true);
        }));
        body.querySelectorAll("button[data-view-apps]").forEach(btn => btn.addEventListener("click", () => {
          openWorkforceModal("applicants", btn.dataset.viewApps);
        }));
      }
    } else if (tab === "requests") {
      const activePlaces = wf.getWorkplacesSummary().filter(p => p.hasRequest);
      if (!activePlaces.length) {
        body.innerHTML = renderNotStartedBox("📢", "درخواست استخدام فعالی ندارید", "از تب «محل‌های کار» برای سازه موردنظرتان درخواست استخدام ثبت کنید.");
      } else {
        body.innerHTML = activePlaces.map(p => `
          <div class="ab-row-item" style="flex-direction:column;align-items:stretch;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="color:#fde68a;">${p.def.icon} ${p.building.name} (${p.def.roleTitle})</strong>
              <span style="font-size:10.5px;color:#86efac;">${toFa(p.applicantsCount)} متقاضی</span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:6px;">
              <button class="ab-btn-gold" data-view-apps="${p.building.id}" style="flex:1;">📋 مشاهده متقاضیان</button>
              <button class="ab-btn-dark" data-req-bld="${p.building.id}">🔄 تجدید</button>
              <button class="ab-btn-danger" data-cancel-req="${p.building.id}">لغو</button>
            </div>
          </div>
        `).join("");

        body.querySelectorAll("button[data-view-apps]").forEach(btn => btn.addEventListener("click", () => openWorkforceModal("applicants", btn.dataset.viewApps)));
        body.querySelectorAll("button[data-req-bld]").forEach(btn => btn.addEventListener("click", () => {
          const res = wf.issueRecruitmentRequest(btn.dataset.reqBld);
          if (res && res.ok) { toast("🔄 لیست متقاضیان جدید دریافت شد."); openWorkforceModal("applicants", btn.dataset.reqBld); }
        }));
        body.querySelectorAll("button[data-cancel-req]").forEach(btn => btn.addEventListener("click", () => {
          wf.cancelRecruitmentRequest?.(btn.dataset.cancelReq);
          toast("درخواست استخدام لغو شد.");
          openWorkforceModal("requests");
        }));
      }
    } else if (tab === "applicants") {
      const allApps = wf.getApplicants(null);
      const uniqueTargets = [];
      const seenT = new Set();
      allApps.forEach(a => {
        if (!seenT.has(a.targetBuildingId)) {
          seenT.add(a.targetBuildingId);
          uniqueTargets.push({ id: a.targetBuildingId, name: a.targetBuildingName });
        }
      });
      const apps = filterBldId ? allApps.filter(a => a.targetBuildingId === filterBldId) : allApps;
      const filterHtml = uniqueTargets.length ? `
        <select class="ab-select" id="ab-wf-filter" style="margin-bottom:8px;">
          <option value="">همه محل‌های کار (${toFa(allApps.length)} متقاضی)</option>
          ${uniqueTargets.map(t => `<option value="${t.id}" ${filterBldId === t.id ? "selected" : ""}>${t.name}</option>`).join("")}
        </select>
      ` : "";

      if (!apps.length) {
        body.innerHTML = filterHtml + renderNotStartedBox("📋", "متقاضی ثبت نشده است", "از تب «محل‌های کار» برای سازه موردنظرتان درخواست استخدام ثبت کنید.");
      } else {
        body.innerHTML = filterHtml + apps.map(a => `
          <div class="ab-crop-card ${a.isSpecialtyMatch ? "excellent" : ""}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
              <strong style="color:#fde68a;font-size:12px;">👤 ${a.name} (${toFa(a.age)} ساله)</strong>
              <span class="ab-badge" style="background:rgba(0,0,0,0.4);color:${a.isSpecialtyMatch ? "#facc15" : "#cbd5e1"};border:1px solid ${a.isSpecialtyMatch ? "#facc15" : "rgba(255,255,255,0.2)"};">${a.skillTier} • ${a.specialty}</span>
            </div>
            <div style="font-size:10px;color:#7dd3fc;margin-bottom:5px;">متقاضی برای: ${a.targetBuildingName} (${a.targetRoleTitle})</div>
            <div class="ab-cost-pills" style="margin-bottom:7px;">
              <span class="ab-cost-pill">💪 قدرت: ${toFa(a.strength)}٪</span>
              <span class="ab-cost-pill">⚡ مهارت: ${toFa(a.workAbility)}٪</span>
              <span class="ab-cost-pill">🪙 استخدام: ${fmtNum(a.hireCost)}</span>
              <span class="ab-cost-pill">⏱️ دستمزد/۱۰د: ${fmtNum(a.wagePer10Min ?? a.dailyWage)}</span>
            </div>
            <button class="ab-btn-gold" data-hire-id="${a.id}" style="width:100%;">✅ استخدام در ${a.targetBuildingName}</button>
          </div>
        `).join("");

        body.querySelectorAll("button[data-hire-id]").forEach(btn => btn.addEventListener("click", () => {
          const res = wf.hireApplicant(btn.dataset.hireId);
          if (res && res.ok) {
            performFullSave(); renderHUD(getSafeEconomyState());
            toast(`🎉 ${res.worker.name} استخدام شد و کارش را در ${res.worker.buildingName} آغاز کرد!`);
            openWorkforceModal("hired");
          } else toast(res?.reason || "امکان استخدام نیست", true);
        }));
      }
      body.querySelector("#ab-wf-filter")?.addEventListener("change", (e) => {
        openWorkforceModal("applicants", e.target.value || null);
      });
    } else {
      const hired = wf.getAllHired();
      if (!hired.length) {
        body.innerHTML = renderNotStartedBox("👥", "هنوز نیرویی استخدام نکرده‌اید", "کارگران استخدام‌شده به‌صورت خودکار در محل کار خود تولید، نگهبانی یا مدیریت می‌کنند.");
      } else {
        const groups = new Map();
        hired.forEach(w => {
          const k = w.buildingId;
          if (!groups.has(k)) groups.set(k, { name: w.buildingName, role: w.roleTitle, items: [] });
          groups.get(k).items.push(w);
        });
        const totalWage = wf.getTotalWagePer10Min ? wf.getTotalWagePer10Min() : 0;
        let html = `<div class="ab-pop-note" style="margin-top:0;margin-bottom:8px;text-align:center;">مجموع دستمزد هر ۱۰ دقیقه: <strong style="color:#fde047;">🪙 ${fmtNum(totalWage)} سکه</strong> (${toFa(hired.length)} کارگر)</div>`;
        groups.forEach(g => {
          html += `<div class="ab-sec-label">🏛️ ${g.name} — ${g.role} (${toFa(g.items.length)} نفر)</div>`;
          html += g.items.map(w => `
            <div class="ab-row-item" style="flex-direction:column;align-items:stretch;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="color:#fde68a;">👤 ${w.name} (${toFa(w.age)} ساله • ${w.skillTier || ""})</strong>
                <span style="font-size:10px;color:${w.unpaidStrikes ? "#fca5a5" : "#4ade80"};">● ${w.status}</span>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;">
                <span style="font-size:10px;color:#cbd5e1;">💪 ${toFa(w.strength)}٪ • ⚡ ${toFa(w.workAbility)}٪ • 🪙 ${fmtNum(w.wagePer10Min ?? w.dailyWage)}/۱۰د</span>
                <button class="ab-btn-danger" data-dismiss-id="${w.id}" style="padding:4px 9px;font-size:10px;">مرخص کردن</button>
              </div>
            </div>
          `).join("");
        });
        body.innerHTML = html;

        body.querySelectorAll("button[data-dismiss-id]").forEach(btn => btn.addEventListener("click", () => {
          wf.dismissWorker(btn.dataset.dismissId);
          performFullSave();
          toast("نیروی کار مرخص شد.");
          openWorkforceModal("hired");
        }));
      }
    }

    box.querySelectorAll(".ab-tab-btn").forEach(b => b.addEventListener("click", () => openWorkforceModal(b.dataset.t)));
  }

  function renderHUD(stInput) {
    if (!hudRoot) return;
    const raw = Object.assign(getZeroStartState(), stInput || getSafeEconomyState());
    raw.storage = Object.assign({ wood: 0, brick: 0, food: 0 }, raw.storage || {});
    raw.buildings = getPlacedBuildings();
    const started = hasVillageStarted(raw), st = started ? raw : getZeroStartState(), metrics = computeNeighborhoodMetrics(st);

    hudRoot.querySelector("#ab-bar-lvl").style.width = `${Math.min(100, Math.round((st.xp / Math.max(1, st.xpNext)) * 100))}%`;
    hudRoot.querySelector("#ab-val-lvl").textContent = `سطح ${toFa(st.level || 1)}`;
    hudRoot.querySelector("#ab-bar-coin").style.width = `${Math.min(100, Math.round((st.coins / Math.max(1, st.coinsCap)) * 100))}%`;
    hudRoot.querySelector("#ab-val-coin").textContent = fmtNum(st.coins || 0);
    hudRoot.querySelector("#ab-bar-water").style.width = `${Math.min(100, Math.round((st.water / Math.max(1, st.waterCap)) * 100))}%`;
    hudRoot.querySelector("#ab-val-water").textContent = fmtNum(st.water || 0);
    hudRoot.querySelector("#ab-bar-oil").style.width = `${Math.min(100, Math.round((st.fuel / Math.max(1, st.fuelCap)) * 100))}%`;
    hudRoot.querySelector("#ab-val-oil").textContent = fmtNum(st.fuel || 0);

    const storedCrops = window.ABADINO_FARMING?.getTotalStoredCropsCount ? window.ABADINO_FARMING.getTotalStoredCropsCount() : 0;
    const used = (st.storage.wood + st.storage.brick + st.storage.food + storedCrops);
    const storagePct = Math.min(100, Math.round((used / Math.max(1, st.storageCap)) * 100));
    hudRoot.querySelector("#ab-bar-storage").style.width = `${storagePct}%`;
    hudRoot.querySelector("#ab-val-storage").textContent = `انبار ${toFa(storagePct)}٪`;

    const freeBuilders = Math.max(0, (st.buildersTotal || 1) - (st.buildersBusy || 0));
    hudRoot.querySelector("#ab-st-pop").textContent = `${toFa(st.population || 0)}/${toFa(st.populationCap || 0)}`;
    hudRoot.querySelector("#ab-st-wrk").textContent = `${toFa(freeBuilders)}/${toFa(st.buildersTotal || 1)}`;
    hudRoot.querySelector("#ab-st-sat").textContent = `${toFa(metrics.satisfaction)}٪`;
    const dateEl = hudRoot.querySelector("#ab-st-date");
    if (dateEl) {
      const ir = getIranianDateInfo();
      dateEl.textContent = `${ir.season.icon || ""} ${ir.season.name} • ${ir.formatted}`;
    }
    updateDrawerBadges(started);
  }

  function attachEconomyListener() {
    if (unsubEco) { unsubEco(); unsubEco = null; }
    if (window.ABADINO_ECONOMY?.subscribe) { unsubEco = window.ABADINO_ECONOMY.subscribe(renderHUD); renderHUD(getSafeEconomyState()); return true; }
    return false;
  }

  function buildHUD() {
    if (hudRoot && !hudRoot.isConnected) hudRoot = null;
    if (hudRoot) { syncHudVisibilityWithVillageStage(); renderHUD(getSafeEconomyState()); return; }
    injectStyles(); loadZeroLockFlag(); loadLastSaveMeta(); isDrawerOpen = false;

    hudRoot = document.createElement("div"); hudRoot.id = "ab-hud-root";
    hudRoot.innerHTML = `
      <div class="ab-top-center ab-ptr" id="ab-top-center">
        <div class="ab-stat-chip clickable" id="ab-chip-pop">${SVG_ICONS.pop}<span id="ab-st-pop">۰/۰</span></div><div class="ab-sep"></div>
        <div class="ab-stat-chip clickable" id="ab-chip-wrk">${SVG_ICONS.worker}<span id="ab-st-wrk">۰/۰</span></div><div class="ab-sep"></div>
        <div class="ab-stat-chip clickable" id="ab-chip-sat">${SVG_ICONS.happy}<span id="ab-st-sat">۰٪</span></div><div class="ab-sep"></div>
        <div class="ab-stat-chip">${SVG_ICONS.calendar}<span id="ab-st-date">بهار • ۱ فروردین ۱۲۸۰</span></div>
      </div>
      <div class="ab-right-stack ab-ptr">
        <div class="ab-clash-bar" data-res="level"><div class="ab-clash-ico">${SVG_ICONS.starLevel}</div><div class="ab-clash-fill ab-fill-lvl" id="ab-bar-lvl" style="width:0%;"></div><div class="ab-clash-val" id="ab-val-lvl">سطح ۱</div></div>
        <div class="ab-clash-bar" data-res="coins"><div class="ab-clash-ico">${SVG_ICONS.coin}</div><div class="ab-clash-fill ab-fill-coin" id="ab-bar-coin" style="width:0%;"></div><div class="ab-clash-val" id="ab-val-coin">۰</div></div>
        <div class="ab-clash-bar" data-res="water"><div class="ab-clash-ico">${SVG_ICONS.waterDrop}</div><div class="ab-clash-fill ab-fill-water" id="ab-bar-water" style="width:0%;"></div><div class="ab-clash-val" id="ab-val-water">۰</div></div>
        <div class="ab-clash-bar" data-res="oil"><div class="ab-clash-ico">${SVG_ICONS.oilDrop}</div><div class="ab-clash-fill ab-fill-oil" id="ab-bar-oil" style="width:0%;"></div><div class="ab-clash-val" id="ab-val-oil">۰</div></div>
        <div class="ab-clash-bar" data-res="storage"><div class="ab-clash-ico">${SVG_ICONS.warehouse}</div><div class="ab-clash-fill ab-fill-storage" id="ab-bar-storage" style="width:0%;"></div><div class="ab-clash-val" id="ab-val-storage">انبار ۰٪</div></div>
      </div>
      <div class="ab-drawer-corner ab-ptr" id="ab-drawer-corner">
        <div class="ab-drawer-panel">
          <div class="ab-drawer-header"><span style="display:flex;align-items:center;gap:5px;">${SVG_ICONS.crownLogo} دیوان و فرماندهی</span><span class="ab-drawer-badge">آبادینو</span></div>
          <button class="ab-drawer-item" data-act="settings" style="--neon-col:#38bdf8;"><span class="ab-di-ico">${SVG_ICONS.drawerSettings}</span><span class="ab-di-txt"><span class="ab-di-title">تنظیمات و منو</span><span class="ab-di-sub">ذخیره، صدا و گرافیک، آموزش، خروج</span></span></button>
          <button class="ab-drawer-item" data-act="workforce" style="--neon-col:#a855f7;"><span class="ab-di-ico">${SVG_ICONS.drawerWorkforce}</span><span class="ab-di-txt"><span class="ab-di-title">استخدام و نیروی کار</span><span class="ab-di-sub">درخواست کدخدا، متقاضیان و کارگران</span></span><span class="ab-di-badge" id="ab-db-workforce">۰</span></button>
          <button class="ab-drawer-item" data-act="divan" style="--neon-col:#facc15;"><span class="ab-di-ico">${SVG_ICONS.drawerDivan}</span><span class="ab-di-txt"><span class="ab-di-title">دیوان کدخدا</span><span class="ab-di-sub">عریضه، محله‌ها، مالیات و فرمان</span></span><span class="ab-di-badge" id="ab-db-divan">۰</span></button>
          <button class="ab-drawer-item" data-act="caravan" style="--neon-col:#fb923c;"><span class="ab-di-ico">${SVG_ICONS.drawerCaravan}</span><span class="ab-di-txt"><span class="ab-di-title">کاروان‌سرا و تجارت</span><span class="ab-di-sub">بازارچه، اعزام، در راه، فروش خودکار</span></span><span class="ab-di-badge" id="ab-db-caravan">۰</span></button>
          <button class="ab-drawer-item" data-act="villages" style="--neon-col:#4ade80;"><span class="ab-di-ico">${SVG_ICONS.drawerVillages}</span><span class="ab-di-txt"><span class="ab-di-title">آبادی‌ها و همسایگان</span><span class="ab-di-sub">فهرست آبادی‌ها، پیمان‌ها و پیام‌ها</span></span><span class="ab-di-badge" id="ab-db-villages">۰</span></button>
          <button class="ab-drawer-item" data-act="chronicle" style="--neon-col:#38bdf8;"><span class="ab-di-ico">📜</span><span class="ab-di-txt"><span class="ab-di-title">دفتر تاریخ آبادی</span><span class="ab-di-sub">ثبت رویدادها و افتخارات سرزمین</span></span></button>
          <button class="ab-drawer-item" data-act="test_reset" style="--neon-col:#f87171;"><span class="ab-di-ico">${SVG_ICONS.drawerReset}</span><span class="ab-di-txt"><span class="ab-di-title">ریست کامل (موقت تست)</span><span class="ab-di-sub">صفر کردن کل آبادی</span></span></button>
        </div>
        <button class="ab-drawer-knob" id="ab-drawer-knob"><span id="ab-drawer-arrow" style="font-size:9px;line-height:1;">▼</span><span class="ab-knob-badge" id="ab-knob-badge">۰</span></button>
      </div>
      <div class="ab-build-dock ab-ptr" id="ab-build-dock">
        <button class="ab-cov-btn" id="ab-btn-cov-all" title="نمایش پوشش کلی خدمات">
          <span style="font-size:19px;line-height:1;">📡</span>
          <span style="font-size:8.5px;font-weight:900;">پوشش کلی</span>
        </button>
        <button class="ab-build-btn" id="ab-btn-build"><span class="ab-build-ico">${SVG_ICONS.buildHammer}</span><span class="ab-build-txt"><span class="ab-build-title">ساخت‌وساز</span><span class="ab-build-sub">فهرست سازه‌ها</span></span></button>
      </div>
      <div class="ab-popover ab-ptr ab-hidden" id="ab-popover"></div>
      <div class="ab-modal-bg ab-ptr ab-hidden" id="ab-modal-bg"><div class="ab-modal-box" id="ab-modal-box"></div></div>
      <div class="ab-notif-stack ab-notif-top-center" id="ab-notif-top-center"></div>
      <div class="ab-notif-stack ab-notif-top-right" id="ab-notif-top-right"></div>
      <div class="ab-notif-stack ab-notif-bottom-right" id="ab-notif-bottom-right"></div>
      <div class="ab-toast ab-ptr ab-hidden" id="ab-toast"></div>
    `;

    document.body.appendChild(hudRoot);
    const modalEl = hudRoot.querySelector("#ab-modal-bg");
    popoverEl = hudRoot.querySelector("#ab-popover"); toastEl = hudRoot.querySelector("#ab-toast");
    syncHudVisibilityWithVillageStage(); syncDrawer();

    hudRoot.querySelector("#ab-chip-pop").addEventListener("click", () => openStatPopover("pop"));
    hudRoot.querySelector("#ab-chip-wrk").addEventListener("click", () => openStatPopover("worker"));
    hudRoot.querySelector("#ab-chip-sat").addEventListener("click", () => openStatPopover("happy"));
    hudRoot.querySelector("#ab-btn-build").addEventListener("click", () => openBuildModal());
    hudRoot.querySelector("#ab-btn-cov-all")?.addEventListener("click", () => toggleGlobalServiceCoverage());
    try {
      const zi = document.getElementById("btn-village-zoom-in"), zo = document.getElementById("btn-village-zoom-out"), zc = document.getElementById("btn-village-center");
      if (zi) zi.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18"><path d="M12 5 V19 M5 12 H19" stroke="#fef08a" stroke-width="3" stroke-linecap="round"/></svg>`;
      if (zo) zo.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18"><path d="M5 12 H19" stroke="#fef08a" stroke-width="3" stroke-linecap="round"/></svg>`;
      if (zc) zc.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="5" fill="none" stroke="#38bdf8" stroke-width="2.2"/><circle cx="12" cy="12" r="2" fill="#facc15"/><path d="M12 2 V6 M12 18 V22 M2 12 H6 M18 12 H22" stroke="#fef08a" stroke-width="2.2" stroke-linecap="round"/></svg>`;
    } catch (e) {}
    hudRoot.querySelectorAll(".ab-clash-bar").forEach(bar => bar.addEventListener("click", () => openResourceModal(bar.dataset.res)));
    hudRoot.querySelector("#ab-drawer-knob").addEventListener("click", (e) => {
      e.stopPropagation();
      if (isTutorialActive()) return;
      closePopover();
      isDrawerOpen = !isDrawerOpen;
      syncDrawer();
      if (isDrawerOpen) updateDrawerBadges();
    });
    if (drawerOutsideHandler) document.removeEventListener("pointerdown", drawerOutsideHandler, true);
    drawerOutsideHandler = (e) => {
      if (!isDrawerOpen) return;
      const drawerEl = hudRoot?.querySelector("#ab-drawer-corner");
      if (drawerEl && !drawerEl.contains(e.target)) closeDrawer();
    };
    document.addEventListener("pointerdown", drawerOutsideHandler, true);
    hudRoot.querySelectorAll(".ab-drawer-item").forEach(btn => btn.addEventListener("click", () => {
      isDrawerOpen = false; syncDrawer();
      const act = btn.dataset.act;
      if (act === "workforce") { markDrawerSectionSeen("workforce"); openWorkforceModal("workplaces"); }
      else if (act === "settings") openQuickMenu();
      else if (act === "divan") { markDrawerSectionSeen("divan"); openDivanModal("petitions"); }
      else if (act === "caravan") { markDrawerSectionSeen("caravan"); openCaravanModal("bazaar"); }
      else if (act === "villages") { markDrawerSectionSeen("villages"); openVillagesModal(); }
      else if (act === "chronicle") openChronicleModal();
      else if (act === "test_reset") confirmTestReset();
    }));

    modalEl.addEventListener("click", e => { if (e.target === modalEl && !isModalLocked) closeModal(); });
    clearInterval(visibilitySyncTimer); visibilitySyncTimer = setInterval(syncHudVisibilityWithVillageStage, 650);
    clearInterval(workTimerInterval); workTimerInterval = setInterval(() => { updateActiveWorkBanner(); if (isTutorialActive() && !isPlayingCinematic) { const cur = getCurrentTutorialStep(); if (cur && cur.step && !cur.step.strict && typeof cur.step.checkDone === "function" && cur.step.checkDone(getPlacedBuildings(), getSafeEconomyState())) syncTutorialFlow(); } }, 1000); updateActiveWorkBanner();
    renderHUD(getSafeEconomyState());
    if (!attachEconomyListener()) { clearInterval(fallbackTickTimer); fallbackTickTimer = setInterval(() => { if (attachEconomyListener()) { clearInterval(fallbackTickTimer); fallbackTickTimer = null; } }, 400); }
    setTimeout(syncTutorialFlow, 260);
  }

  function confirmTestReset() {
    const box = openModal("🔄 ریست کامل آبادی", `<div style="font-size:12px;color:#fecaca;margin-bottom:12px;">کل سازه‌ها، مزارع، راه‌ها، نیروها و ذخیره ابری صفر شوند؟</div><div style="display:flex;justify-content:flex-end;gap:8px;"><button class="ab-btn-dark" id="ab-tr-cancel">انصراف</button><button class="ab-btn-danger" id="ab-tr-ok">بله، صفر شود</button></div>`);
    if (!box) return;
    box.querySelector("#ab-tr-cancel").addEventListener("click", closeModal);
    box.querySelector("#ab-tr-ok").addEventListener("click", () => { resetAccountProgress(callbacks.playerData || null); closeModal(); toast("کل آبادی و ذخیره ابری صفر شد!"); });
  }

  function openModal(title, html, locked = false) {
    closePopover(); closeDrawer(); isModalLocked = locked;
    const modalEl = hudRoot?.querySelector("#ab-modal-bg"), box = hudRoot?.querySelector("#ab-modal-box");
    if (!modalEl || !box) return null;
    box.innerHTML = `<div class="ab-modal-head"><h3 class="ab-modal-title">${title}</h3>${locked ? "" : `<button class="ab-close-x" id="ab-m-close">✕</button>`}</div><div>${html}</div>`;
    box.querySelector("#ab-m-close")?.addEventListener("click", closeModal);
    modalEl.classList.remove("ab-hidden");
    window.ABADINO_VILLAGE?.setModalPaused?.(true);
    return box;
  }

  function closeModal() {
    isModalLocked = false;
    hudRoot?.querySelector("#ab-modal-bg")?.classList.add("ab-hidden");
    window.ABADINO_VILLAGE?.setModalPaused?.(false);
  }

  function getTradeGoodInfo(cid) {
    const fm = window.ABADINO_FARMING;
    if (fm?.CROPS?.[cid]) return { icon: fm.CROPS[cid].icon, name: fm.CROPS[cid].name, basePrice: fm.CROPS[cid].basePrice || 5 };
    const provs = window.ABADINO_ECONOMY?.IRAN_PROVINCES_TRADE || [];
    for (const p of provs) {
      const g = (p.exports || []).find(x => x.id === cid);
      if (g) return { icon: "🎁", name: g.name, basePrice: g.price || 10 };
    }
    const extraGoods = {
      stone: { icon: "🪨", name: "سنگ تراش‌خورده", basePrice: 4 },
      tile:  { icon: "💠", name: "کاشی فیروزه‌ای", basePrice: 9 },
      lime:  { icon: "🔥", name: "آهک و ساروج", basePrice: 4 },
      meat:  { icon: "🥩", name: "گوشت تازه", basePrice: 6 },
      fruit: { icon: "🍎", name: "میوه و خشکبار", basePrice: 5 }
    };
    if (extraGoods[cid]) return extraGoods[cid];
    return { icon: "📦", name: cid, basePrice: 8 };
  }

  function openTreasury() {
    const st = getSafeEconomyState();
    const fm = window.ABADINO_FARMING;
    const inv = fm?.getCropInventory ? fm.getCropInventory() : {};
    const cropRows = Object.entries(inv)
      .filter(([, amt]) => Number(amt) > 0)
      .map(([cid, amt]) => {
        const info = getTradeGoodInfo(cid);
        return `<div class="ab-row-item"><span>${info.icon} ${info.name}</span><strong>${fmtNum(amt)} واحد</strong></div>`;
      }).join("");
    const storedCrops = fm?.getTotalStoredCropsCount ? fm.getTotalStoredCropsCount() : 0;
    const used = st.storage.wood + st.storage.brick + st.storage.food + storedCrops;

    openModal("📦 خزانه و انبار", `
      <div class="ab-sec-label">ظرفیت انبار (${fmtNum(used)} / ${fmtNum(st.storageCap)})</div>
      <div class="ab-row-item"><span>🪵 چوب و الوار</span><strong>${fmtNum(st.storage.wood)}</strong></div>
      <div class="ab-row-item"><span>🧱 خشت و آجر</span><strong>${fmtNum(st.storage.brick)}</strong></div>
      <div class="ab-row-item"><span>🍞 نان و آذوقه</span><strong>${fmtNum(st.storage.food)}</strong></div>
      ${cropRows ? `<div class="ab-sec-label">🌾 محصولات کشاورزی انبارشده</div>${cropRows}` : ""}
    `);
  }

  // =========================================================
  // بخش ۱۶ — دیوان کدخدا (عریضه‌های پویا، گزارش محله‌ها، مالیات و فرمان‌های اجرایی)
  // =========================================================
  let _divanMemCache = null;
  function loadDivanData() {
    if (_divanMemCache !== null) return _divanMemCache;
    let data = null;
    try { data = JSON.parse(localStorage.getItem("abadino_divan_v1") || "null"); } catch (e) {}
    if (!data || typeof data !== "object") data = {};
    if (!Array.isArray(data.petitions)) data.petitions = [];
    if (!data.decrees || typeof data.decrees !== "object") data.decrees = { festivalUntil: 0, rationUntil: 0, mobilizeUntil: 0 };
    const hasHouseBuilt = getNonRoadPlacedBuildings().some(b => b.type === "house" || b.type === "noble_house");
    if (!hasHouseBuilt) {
      data.petitions = [];
    } else if (!data.seeded) {
      data.seeded = true;
      data.petitions = PETITION_TEMPLATES.map((p, idx) => ({
        id: "pet_base_" + idx,
        author: p.author,
        text: p.text,
        actionCat: idx === 0 ? "farming" : (idx === 1 ? "climate" : "management"),
        actionLabel: idx === 0 ? "🌾 ساخت مزرعه/خرمنگاه" : (idx === 1 ? "💧 آب و قنات" : "🔨 سرای بناها"),
        resolved: false
      }));
      saveDivanData(data);
    }
    _divanMemCache = data;
    return data;
  }

  function saveDivanData(data) {
    _divanMemCache = data || {};
    try { localStorage.setItem("abadino_divan_v1", JSON.stringify(_divanMemCache)); } catch (e) {}
  }

  function syncContextualPetitions() {
    const st = getSafeEconomyState();
    if (!hasVillageStarted(st)) return loadDivanData();
    const data = loadDivanData();
    let changed = false;
    const ensurePet = (id, author, text, actionCat, actionLabel) => {
      if (!data.petitions.some(p => p.id === id)) {
        data.petitions.unshift({ id, author, text, actionCat, actionLabel, resolved: false });
        changed = true;
      }
    };
    if ((Number(st.water) || 0) < 25) {
      ensurePet("pet_dyn_water", "💧 سقا و میراب آبادی", "«کدخدا! ذخیره آب رو به کاهش است؛ چاه آب یا آب‌انبار بسازید تا مردم تشنه نمانند.»", "climate", "💧 ساخت سازه آب");
    }
    if ((Number(st.storage?.food) || 0) < 20) {
      ensurePet("pet_dyn_food", "🌾 ریش‌سفید کشاورزان", "«انبار آذوقه کم شده است کدخدا! زمان کاشت مزرعه و ساخت نانوایی فرا رسیده است.»", "farming", "🌾 کشاورزی و آذوقه");
    }
    if (Number(st.taxRate ?? 10) >= 20) {
      ensurePet("pet_dyn_tax", "⚖️ جمعی از کسبه بازار", "«کدخدا، نرخ مالیات سنگین شده و رضایت اهالی پایین آمده است؛ لطفا در مالیات بازنگری کنید.»", "decrees", "⚖️ تنظیم مالیات");
    }
    const covSum = window.ABADINO_ECONOMY?.computeVillageServiceCoverageSummary?.();
    if (covSum && covSum.criticalCount > 0) {
      ensurePet("pet_dyn_cov", "🏠 نمایندگان محله‌ها", `«${toFa(covSum.criticalCount)} سازه در آبادی کمبود شدید خدمات (زیر ۴۰٪) دارند؛ لطفا پوشش آب، امنیت و معنویت را تکمیل کنید.»`, "coverage", "📡 مشاهده پوشش نقشه");
    }
    if (changed) saveDivanData(data);
    return data;
  }

  function openDivanModal(tab = "petitions") {
    const st = getSafeEconomyState(), started = hasVillageStarted(st), irDate = getIranianDateInfo(), metrics = computeNeighborhoodMetrics(st);
    const divanData = started ? syncContextualPetitions() : loadDivanData();
    const pendingPets = divanData.petitions.filter(p => !p.resolved);

    const box = openModal("📜 دیوان کدخدا", `
      <div class="ab-tabs">
        <button class="ab-tab-btn ${tab === "petitions" ? "active" : ""}" data-t="petitions">عریضه‌ها${pendingPets.length ? ` (${toFa(pendingPets.length)})` : ""}</button>
        <button class="ab-tab-btn ${tab === "neighborhoods" ? "active" : ""}" data-t="neighborhoods">محله‌ها</button>
        <button class="ab-tab-btn ${tab === "decrees" ? "active" : ""}" data-t="decrees">مالیات و فرمان</button>
      </div>
      <div id="ab-divan-body"></div>
    `);
    if (!box) return;
    const body = box.querySelector("#ab-divan-body");

    if (!started) {
      body.innerHTML = renderNotStartedBox("📜", "ابتدا میدان مرکزی و دارالحکومه را بنا کنید", "پس از ساخت سازه‌های اولیه، دیوان فعال می‌شود.");
    } else if (tab === "petitions") {
      if (!pendingPets.length) {
        body.innerHTML = `
          <div class="ab-pop-note" style="margin-top:0;text-align:center;color:#86efac;">
            ✅ به تمام عریضه‌های مردم رسیدگی شده است!
          </div>
          <button class="ab-btn-dark" id="ab-pet-refresh" style="width:100%;margin-top:8px;">🔄 دریافت عریضه‌های جدید اهالی</button>
        `;
        body.querySelector("#ab-pet-refresh")?.addEventListener("click", () => {
          const freshData = loadDivanData();
          const randT = PETITION_TEMPLATES[Math.floor(Math.random() * PETITION_TEMPLATES.length)];
          freshData.petitions.unshift({
            id: "pet_new_" + Date.now(),
            author: randT.author,
            text: randT.text,
            actionCat: "public",
            actionLabel: "🏛️ ساخت‌وساز",
            resolved: false
          });
          saveDivanData(freshData);
          updateDrawerBadges();
          openDivanModal("petitions");
        });
      } else {
        body.innerHTML = pendingPets.map(p => `
          <div class="ab-row-item" style="flex-direction:column;align-items:stretch;gap:6px;">
            <strong style="color:#fde047;">${p.author}</strong>
            <div style="font-size:11px;color:#e7dcc8;line-height:1.6;">${p.text}</div>
            <div style="display:flex;gap:6px;margin-top:2px;">
              <button class="ab-btn-gold" data-pet-act="${p.id}" style="flex:1;">✅ ${p.actionLabel || "رسیدگی (+۱۵ تجربه)"}</button>
              <button class="ab-btn-dark" data-pet-done="${p.id}">📜 بایگانی</button>
            </div>
          </div>
        `).join("");

        body.querySelectorAll("button[data-pet-done]").forEach(btn => btn.addEventListener("click", () => {
          const d = loadDivanData();
          const target = d.petitions.find(x => x.id === btn.dataset.petDone);
          if (target) target.resolved = true;
          saveDivanData(d);
          updateDrawerBadges();
          toast("📜 عریضه در دفتر دیوان بایگانی شد.");
          openDivanModal("petitions");
        }));

        body.querySelectorAll("button[data-pet-act]").forEach(btn => btn.addEventListener("click", () => {
          const d = loadDivanData();
          const target = d.petitions.find(x => x.id === btn.dataset.petAct);
          if (!target) return;
          target.resolved = true;
          saveDivanData(d);
          unlockProgressAndApplyDelta({ xp: 15 }, true);
          updateDrawerBadges();
          toast("✅ به عریضه رسیدگی شد (+۱۵ تجربه)!");
          if (target.actionCat === "decrees") openDivanModal("decrees");
          else if (target.actionCat === "coverage") { closeModal(); toggleGlobalServiceCoverage(); }
          else if (target.actionCat) { closeModal(); openBuildModal(target.actionCat); }
          else openDivanModal("petitions");
        }));
      }
    } else if (tab === "neighborhoods") {
      const covSum = window.ABADINO_ECONOMY?.computeVillageServiceCoverageSummary?.() || { fullCount: 0, criticalCount: 0, criticalHouses: 0, netSat: 0 };
      const taxRatio = Math.round((window.ABADINO_ECONOMY?.getTaxablePopulationRatio?.() ?? 1) * 100);
      body.innerHTML = `
        <div class="ab-row-item"><span>🍞 وضعیت نان محله</span><strong style="color:${metrics.breadStatus.ok ? "#4ade80" : "#fca5a5"};">${metrics.breadStatus.label}</strong></div>
        <div class="ab-row-item"><span>💧 وضعیت آب و قنات</span><strong style="color:${metrics.waterStatus.ok ? "#4ade80" : "#fca5a5"};">${metrics.waterStatus.label}</strong></div>
        <div class="ab-row-item"><span>⚖️ فشار مالیاتی</span><strong style="color:${metrics.taxStatus.ok ? "#4ade80" : "#fca5a5"};">${metrics.taxStatus.label}</strong></div>
        <div class="ab-row-item"><span>😊 رضایت کل محله‌ها</span><strong style="color:#fde047;">${toFa(metrics.satisfaction)}٪</strong></div>
        <div class="ab-sec-label">📡 گزارش پوشش خدمات محله‌ها (بخش ۱۵)</div>
        <div class="ab-row-item"><span>سازه‌های با پوشش ۱۰۰٪ (عالی)</span><strong style="color:#4ade80;">${toFa(covSum.fullCount)} سازه</strong></div>
        <div class="ab-row-item"><span>سازه‌های بحرانی (زیر ۴۰٪)</span><strong style="color:${covSum.criticalCount > 0 ? "#fca5a5" : "#86efac"};">${toFa(covSum.criticalCount)} سازه</strong></div>
        <div class="ab-row-item"><span>اثر خالص پوشش بر رضایت</span><strong style="color:${covSum.netSat >= 0 ? "#4ade80" : "#fca5a5"};">${covSum.netSat > 0 ? "+" : ""}${toFa(covSum.netSat)}</strong></div>
        <div class="ab-row-item"><span>نسبت خانه‌های مشمول مالیات (≥ ۶۰٪)</span><strong style="color:#7dd3fc;">${toFa(taxRatio)}٪</strong></div>
        <button class="ab-btn-dark" id="ab-divan-show-cov" style="width:100%;margin-top:6px;border-color:#38bdf8;color:#7dd3fc;">📡 نمایش پوشش کلی خدمات روی نقشه</button>
      `;
      body.querySelector("#ab-divan-show-cov")?.addEventListener("click", () => {
        closeModal();
        toggleGlobalServiceCoverage();
      });
    } else {
      const now = Date.now();
      const taxRate = Number(st.taxRate ?? 10);
      const taxEffect = -(taxRate - 10);
      const taxableRatio = window.ABADINO_ECONOMY?.getTaxablePopulationRatio?.() ?? 1;
      const incomePerMin = Math.round((st.population || 0) * taxableRatio * (taxRate / 10) * 2);
      const dec = divanData.decrees || {};
      const festRem = Math.max(0, Math.ceil(((Number(dec.festivalUntil) || 0) - now) / 1000));
      const rationRem = Math.max(0, Math.ceil(((Number(dec.rationUntil) || 0) - now) / 1000));
      const mobRem = Math.max(0, Math.ceil(((Number(dec.mobilizeUntil) || 0) - now) / 1000));

      body.innerHTML = `
        <div class="ab-row-item"><strong>🗓️ ${irDate.formatted} — ${irDate.occasion.title}</strong></div>
        <div class="ab-sec-label">⚖️ تنظیم نرخ مالیات آبادی (۰٪ تا ۳۰٪)</div>
        <div class="ab-row-item" style="flex-direction:column;align-items:stretch;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span>نرخ مالیات فعلی</span>
            <strong style="color:#fde047;font-size:13px;">${toFa(taxRate)}٪</strong>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <button class="ab-btn-dark" id="ab-tax-minus">−۲٪</button>
            <input type="range" id="ab-tax-slider" min="0" max="30" step="2" value="${taxRate}" style="flex:1;accent-color:#facc15;" />
            <button class="ab-btn-dark" id="ab-tax-plus">+۲٪</button>
          </div>
          <div style="display:flex;justify-content:space-between;font-size:10.5px;color:#cbd5e1;">
            <span>درآمد تخمینی: <strong style="color:#4ade80;">🪙 ${fmtNum(incomePerMin)} / دقیقه</strong></span>
            <span>اثر بر رضایت: <strong style="color:${taxEffect >= 0 ? "#4ade80" : "#fca5a5"};">${taxEffect > 0 ? "+" : ""}${toFa(taxEffect)}</strong></span>
          </div>
        </div>
        <div class="ab-sec-label">📯 فرمان‌های اجرایی کدخدا</div>
        <div class="ab-row-item">
          <div style="display:flex;flex-direction:column;gap:2px;">
            <strong style="color:#fde68a;">🎉 برگزاری جشن آبادی</strong>
            <span style="font-size:10px;color:#cbd5e1;">+۱۲ رضایت کل برای ۵ دقیقه (هزینه: ۲۵۰ سکه)</span>
          </div>
          ${festRem > 0 ? `<span style="font-size:10.5px;color:#4ade80;font-weight:800;">فعال (${formatDuration(festRem)})</span>` : `<button class="ab-btn-gold" id="ab-dec-fest">🪙 ۲۵۰</button>`}
        </div>
        <div class="ab-row-item">
          <div style="display:flex;flex-direction:column;gap:2px;">
            <strong style="color:#fde68a;">🍞 توزیع جیره عمومی</strong>
            <span style="font-size:10px;color:#cbd5e1;">+۸ رضایت کل برای ۵ دقیقه (هزینه: ۳۰ غذا)</span>
          </div>
          ${rationRem > 0 ? `<span style="font-size:10.5px;color:#4ade80;font-weight:800;">فعال (${formatDuration(rationRem)})</span>` : `<button class="ab-btn-gold" id="ab-dec-ration">🍞 ۳۰</button>`}
        </div>
        <div class="ab-row-item">
          <div style="display:flex;flex-direction:column;gap:2px;">
            <strong style="color:#fde68a;">🛡️ آماده‌باش دفاعی</strong>
            <span style="font-size:10px;color:#cbd5e1;">+۴۰ قدرت دفاعی برای ۱۰ دقیقه (هزینه: ۲۰۰ سکه)</span>
          </div>
          ${mobRem > 0 ? `<span style="font-size:10.5px;color:#7dd3fc;font-weight:800;">فعال (${formatDuration(mobRem)})</span>` : `<button class="ab-btn-gold" id="ab-dec-mob">🪙 ۲۰۰</button>`}
        </div>
      `;

      const applyTax = (val) => {
        window.ABADINO_ECONOMY?.setTaxRate?.(val);
        performFullSave();
        openDivanModal("decrees");
      };
      body.querySelector("#ab-tax-minus")?.addEventListener("click", () => applyTax(Math.max(0, taxRate - 2)));
      body.querySelector("#ab-tax-plus")?.addEventListener("click", () => applyTax(Math.min(30, taxRate + 2)));
      body.querySelector("#ab-tax-slider")?.addEventListener("change", (e) => applyTax(Number(e.target.value)));

      const ecoSt = window.ABADINO_ECONOMY?.getState?.();
      body.querySelector("#ab-dec-fest")?.addEventListener("click", () => {
        if (!ecoSt || Number(ecoSt.coins || 0) < 250) { toast("سکه کافی (۲۵۰ سکه) برای برگزاری جشن ندارید!", true); return; }
        ecoSt.coins -= 250;
        const d = loadDivanData();
        d.decrees.festivalUntil = Date.now() + 5 * 60 * 1000;
        saveDivanData(d);
        window.ABADINO_ECONOMY?.invalidateDiplomacyCache?.();
        performFullSave();
        toast("🎉 فرمان جشن آبادی صادر شد! رضایت اهالی +۱۲ افزایش یافت.");
        openDivanModal("decrees");
      });
      body.querySelector("#ab-dec-ration")?.addEventListener("click", () => {
        if (!ecoSt || Number(ecoSt.storage?.food || 0) < 30) { toast("غذای کافی (۳۰ واحد) در انبار ندارید!", true); return; }
        ecoSt.storage.food -= 30;
        const d = loadDivanData();
        d.decrees.rationUntil = Date.now() + 5 * 60 * 1000;
        saveDivanData(d);
        window.ABADINO_ECONOMY?.invalidateDiplomacyCache?.();
        performFullSave();
        toast("🍞 جیره عمومی بین اهالی توزیع شد! رضایت +۸ افزایش یافت.");
        openDivanModal("decrees");
      });
      body.querySelector("#ab-dec-mob")?.addEventListener("click", () => {
        if (!ecoSt || Number(ecoSt.coins || 0) < 200) { toast("سکه کافی (۲۰۰ سکه) برای آماده‌باش دفاعی ندارید!", true); return; }
        ecoSt.coins -= 200;
        const d = loadDivanData();
        d.decrees.mobilizeUntil = Date.now() + 10 * 60 * 1000;
        saveDivanData(d);
        window.ABADINO_ECONOMY?.invalidateDiplomacyCache?.();
        performFullSave();
        toast("🛡️ فرمان آماده‌باش دفاعی صادر شد! قدرت دفاعی آبادی +۴۰ شد.");
        openDivanModal("decrees");
      });
    }
    box.querySelectorAll(".ab-tab-btn").forEach(b => b.addEventListener("click", () => openDivanModal(b.dataset.t)));
  }

  function openCaravanModal(tab = "bazaar") {
    const st = getSafeEconomyState(), started = hasVillageStarted(st), perms = getCaravanPermissions();
    const eco = window.ABADINO_ECONOMY;
    const tradeBonusPct = Math.round((eco?.getTradeBonusRate?.() || 0) * 100);
    const box = openModal("🐫 کاروان‌سرا و تجارت", `<div class="ab-tabs"><button class="ab-tab-btn ${tab === "bazaar" ? "active" : ""}" data-t="bazaar">بازارچه و خرید</button><button class="ab-tab-btn ${tab === "send" ? "active" : ""}" data-t="send">اعزام کاروان</button><button class="ab-tab-btn ${tab === "incoming" ? "active" : ""}" data-t="incoming">در راه</button><button class="ab-tab-btn ${tab === "permissions" ? "active" : ""}" data-t="permissions">فروش خودکار</button></div><div id="ab-cv-body"></div>`);
    if (!box) return;
    const body = box.querySelector("#ab-cv-body");
    if (!started) body.innerHTML = renderNotStartedBox("🐫", "کاروان‌سرا غیرفعال است", "ابتدا میدان مرکزی و دارالحکومه را بنا کنید.");
    else if (tab === "incoming") {
      const now = Date.now();
      const outList = eco?.getActiveCaravans ? eco.getActiveCaravans() : [];
      const inList = (eco?.getIncomingCaravans ? eco.getIncomingCaravans() : []).filter(c => now < c.arriveAt);
      let html = "";
      if (inList.length) {
        html += `<div class="ab-sec-label">🐫 کاروان‌های ورودی استان‌ها (در راه)</div>` + inList.map(c => {
          const rem = Math.max(0, Math.ceil((c.arriveAt - now) / 1000));
          const listStr = (c.goods || []).map(g => g.name).join("، ");
          return `<div class="ab-row-item" style="flex-direction:column;align-items:stretch;">
            <div style="display:flex;justify-content:space-between;"><strong style="color:#7dd3fc;">🐫 از استان ${c.province} (${fmtNum(c.distKm)} کیلومتر)</strong><span style="color:#fde68a;">⏱️ ${formatDuration(rem)}</span></div>
            <div style="font-size:10.5px;color:#cbd5e1;margin-top:3px;">محموله: ${listStr}</div>
          </div>`;
        }).join("");
      }
      if (outList.length) {
        html += `<div class="ab-sec-label">📦 کاروان‌های اعزامی شما (رفت و برگشت)</div>` + outList.map(c => {
          const rem = Math.max(0, Math.ceil((c.returnAt - now) / 1000));
          return `<div class="ab-row-item" style="flex-direction:column;align-items:stretch;">
            <div style="display:flex;justify-content:space-between;"><strong style="color:#fde68a;">🐫 به مقصد ${c.destName}</strong><span style="color:#7dd3fc;">⏱️ ${formatDuration(rem)}</span></div>
            <div style="display:flex;justify-content:space-between;font-size:10.5px;color:#cbd5e1;margin-top:3px;"><span>${c.itemLabel} • 🛡️ ${toFa(c.guardsCount || 0)} نگهبان</span><strong style="color:#4ade80;">بازگشت: +🪙 ${fmtNum(c.expectedReturn)}</strong></div>
          </div>`;
        }).join("");
      }
      body.innerHTML = html || `<div class="ab-pop-note" style="text-align:center;">فعلاً کاروانی در راه نیست. از تب «اعزام کاروان» محموله بفرستید یا منتظر ورود کاروان استان‌ها باشید.</div>`;
    } else if (tab === "send") {
      const provinces = eco?.IRAN_PROVINCES_TRADE || [{ name: "خراسان رضوی" }];
      const myProv = getPlayerProvince();
      const destList = provinces.filter(p => p.name !== myProv);
      const cargoOptions = [
        { key: "wood",  label: "🪵 ۵۰ واحد چوب", qty: 50, baseVal: 150, have: Number(st.storage?.wood || 0) },
        { key: "brick", label: "🧱 ۵۰ واحد خشت", qty: 50, baseVal: 150, have: Number(st.storage?.brick || 0) },
        { key: "food",  label: "🍞 ۴۰ واحد نان و آذوقه", qty: 40, baseVal: 160, have: Number(st.storage?.food || 0) }
      ];
      const fm = window.ABADINO_FARMING;
      const inv = fm?.getCropInventory ? fm.getCropInventory() : {};
      Object.entries(inv).forEach(([cid, amt]) => {
        const n = Math.floor(Number(amt) || 0);
        if (n >= 5) {
          const info = getTradeGoodInfo(cid);
          const qty = Math.min(30, n);
          cargoOptions.push({ key: "crop:" + cid, label: `${info.icon} ${toFa(qty)} واحد ${info.name}`, qty, baseVal: qty * info.basePrice, have: n });
        }
      });
      body.innerHTML = `
        <div class="ab-pop-note" style="margin-top:0;margin-bottom:8px;">
          زمان رفت و برگشت: <strong>(فاصله ÷ ۸۰) × ۲ دقیقه</strong> • سود: <strong>ارزش × ۱.۳ × (۱ + ${toFa(tradeBonusPct)}٪)</strong>
        </div>
        <div class="ab-sec-label">۱. استان مقصد (۳۱ استان)</div>
        <select class="ab-select" id="ab-cv-dest">${destList.map(p => {
          const km = eco?.calcDistanceKm ? eco.calcDistanceKm(myProv, p.name) : 320;
          const rtSec = eco?.calcRoundTripSeconds ? eco.calcRoundTripSeconds(p.name) : 480;
          return `<option value="${p.name}">${p.name} (${fmtNum(km)} کم • رفت‌وبرگشت: ${formatDuration(rtSec)})</option>`;
        }).join("")}</select>
        <div class="ab-sec-label">۲. محموله تجاری</div>
        <select class="ab-select" id="ab-cv-cargo">${cargoOptions.map((o, idx) => `<option value="${idx}">${o.label} (ارزش ${fmtNum(o.baseVal)} ← بازگشت 🪙 ${fmtNum(eco?.calculateCaravanReturn?.(o.baseVal) || Math.round(o.baseVal * 1.3))})</option>`).join("")}</select>
        <div class="ab-sec-label">۳. تعداد نگهبان کاروان (هر نگهبان ۱۰ سکه)</div>
        <select class="ab-select" id="ab-cv-guards">
          <option value="0">۰ نگهبان (رایگان)</option>
          <option value="1">۱ نگهبان (🪙 ۱۰ سکه)</option>
          <option value="2" selected>۲ نگهبان (🪙 ۲۰ سکه)</option>
          <option value="3">۳ نگهبان (🪙 ۳۰ سکه)</option>
          <option value="5">۵ نگهبان (🪙 ۵۰ سکه)</option>
        </select>
        <button class="ab-btn-gold" id="ab-cv-send-btn" style="width:100%;">🐫 اعزام کاروان تجاری</button>
      `;
      body.querySelector("#ab-cv-send-btn")?.addEventListener("click", () => {
        const destName = body.querySelector("#ab-cv-dest")?.value || "خراسان رضوی";
        const idx = Number(body.querySelector("#ab-cv-cargo")?.value || 0);
        const guardsCount = Number(body.querySelector("#ab-cv-guards")?.value || 0);
        const guardCost = guardsCount * 10;
        const opt = cargoOptions[idx];
        if (!opt) return;
        if (opt.have < opt.qty) { toast(`موجودی کافی برای ${opt.label} ندارید!`, true); return; }
        const ecoSt = eco?.getState?.();
        if (guardCost > 0 && (!ecoSt || Number(ecoSt.coins || 0) < guardCost)) { toast(`سکه کافی برای دستمزد نگهبانان (${fmtNum(guardCost)} سکه) ندارید!`, true); return; }
        if (opt.key.startsWith("crop:")) {
          const cid = opt.key.slice(5);
          if (!fm?.consumeCropFromInventory(cid, opt.qty)) { toast("موجودی محصول کافی نیست!", true); return; }
        } else {
          if (!ecoSt || Number(ecoSt.storage?.[opt.key] || 0) < opt.qty) { toast("موجودی انبار کافی نیست!", true); return; }
          ecoSt.storage[opt.key] -= opt.qty;
        }
        if (guardCost > 0 && ecoSt) ecoSt.coins -= guardCost;
        const cv = eco?.dispatchTradeCaravan?.({ destName, itemKey: opt.key, itemLabel: opt.label, qty: opt.qty, cargoValue: opt.baseVal, guardsCount });
        performFullSave(); renderHUD(getSafeEconomyState());
        toast(`🐫 کاروان با ${toFa(guardsCount)} نگهبان به مقصد ${destName} اعزام شد! بازگشت: +${fmtNum(cv?.expectedReturn || 0)} سکه`);
        openCaravanModal("incoming");
      });
    } else if (tab === "bazaar") {
      const now = Date.now();
      const arrivedList = (eco?.getIncomingCaravans ? eco.getIncomingCaravans() : []).filter(c => now >= c.arriveAt && now < c.leaveAt);
      let arrivedHtml = "";
      if (arrivedList.length) {
        arrivedHtml = `<div class="ab-sec-label">🐫 کاروان‌های حاضر در بازارچه (تیک بزن و خرید کن)</div>` + arrivedList.map(cv => {
          const remStay = Math.max(0, Math.ceil((cv.leaveAt - now) / 1000));
          const availGoods = (cv.goods || []).filter(g => !g.bought);
          if (!availGoods.length) return `<div class="ab-row-item"><span>🐫 کاروان ${cv.province}</span><span style="color:#86efac;">✅ تمام محموله خریداری شد</span></div>`;
          return `<div class="ab-crop-card excellent" data-cv-box="${cv.id}">
            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
              <strong style="color:#fde68a;">🐫 کاروان استان ${cv.province}</strong>
              <span style="font-size:10px;color:#7dd3fc;">توقف: ${formatDuration(remStay)}</span>
            </div>
            ${availGoods.map(g => `
              <label style="display:flex;align-items:center;justify-content:space-between;padding:4px 2px;font-size:11px;cursor:pointer;">
                <span><input type="checkbox" data-cv-chk="${cv.id}" value="${g.id}" checked style="margin-left:6px;accent-color:#facc15;" /> ${g.name} (${toFa(g.qty)} واحد)</span>
                <strong style="color:#fde047;">🪙 ${fmtNum(g.price * g.qty)}</strong>
              </label>
            `).join("")}
            <button class="ab-btn-gold" data-cv-buy="${cv.id}" style="width:100%;margin-top:6px;">🛒 خرید موارد انتخاب‌شده</button>
          </div>`;
        }).join("");
      }

      const fm = window.ABADINO_FARMING;
      const prov = getPlayerProvince();
      const inv = fm?.getCropInventory ? fm.getCropInventory() : {};
      const sellCropsHtml = fm ? Object.entries(inv).filter(([, a]) => Number(a) > 0).map(([cid, amt]) => {
        const info = getTradeGoodInfo(cid);
        const price = fm.CROPS?.[cid] ? fm.getCaravanTradePrice(cid, prov, "sell") : Math.max(2, Math.round(info.basePrice * 1.15));
        const batch = Math.min(10, Number(amt));
        return `<div class="ab-row-item"><span>${info.icon} فروش ${toFa(batch)} ${info.name} (موجودی: ${fmtNum(amt)})</span><button class="ab-btn-gold" data-sell-crop="${cid}" data-sell-amt="${batch}" data-sell-val="${batch * price}">+🪙 ${fmtNum(batch * price)}</button></div>`;
      }).join("") : "";

      const itemsMat = [
        { key: "wood",  label: "🪵 ۲۰ واحد چوب و الوار",     cost: 40,  amount: 20, store: true },
        { key: "brick", label: "🧱 ۲۰ واحد خشت و آجر",      cost: 35,  amount: 20, store: true },
        { key: "stone", label: "🪨 ۱۵ واحد سنگ تراش‌خورده",  cost: 55,  amount: 15, store: false },
        { key: "tile",  label: "💠 ۱۰ واحد کاشی فیروزه‌ای", cost: 90,  amount: 10, store: false },
        { key: "lime",  label: "🔥 ۱۵ واحد آهک و ساروج",    cost: 50,  amount: 15, store: false }
      ];
      const itemsFood = [
        { key: "food",   label: "🍞 ۲۰ واحد نان و گندم",    cost: 45,  amount: 20, store: true },
        { key: "barley", label: "🌾 ۲۰ واحد جو",            cost: 35,  amount: 20, store: false },
        { key: "meat",   label: "🥩 ۱۵ واحد گوشت تازه",     cost: 85,  amount: 15, store: false },
        { key: "fruit",  label: "🍎 ۱۵ واحد میوه و خشکبار", cost: 65,  amount: 15, store: false },
        { key: "rice",   label: "🍚 ۱۵ واحد برنج",          cost: 75,  amount: 15, store: false },
        { key: "dates",  label: "🌴 ۲۰ واحد خرما",          cost: 60,  amount: 20, store: false },
        { key: "tea",    label: "🍵 ۱۰ واحد چای و ادویه",   cost: 70,  amount: 10, store: false }
      ];
      const renderBuyRow = it => `<div class="ab-row-item"><span>${it.label}</span><button class="ab-btn-gold" data-bkey="${it.key}" data-bcost="${it.cost}" data-bamt="${it.amount}" data-bstore="${it.store ? "1" : "0"}">🪙 ${fmtNum(it.cost)}</button></div>`;
      body.innerHTML = `
        ${arrivedHtml}
        <div class="ab-sec-label">🌾 فروش دستی محصولات کشاورزی</div>
        ${sellCropsHtml || `<div class="ab-pop-note" style="margin-top:0;margin-bottom:8px;">محصول کشاورزی در انبار ندارید.</div>`}
        <div class="ab-sec-label">🧱 خرید مصالح ساختمانی</div>
        ${itemsMat.map(renderBuyRow).join("")}
        <div class="ab-sec-label">🥩 خرید آذوقه، خوراک و کالا</div>
        ${itemsFood.map(renderBuyRow).join("")}
      `;

      body.querySelectorAll("button[data-cv-buy]").forEach(btn => btn.addEventListener("click", () => {
        const cvId = btn.dataset.cvBuy;
        const checkedIds = Array.from(body.querySelectorAll(`input[data-cv-chk="${cvId}"]:checked`)).map(el => el.value);
        const res = eco?.buyFromIncomingCaravan?.(cvId, checkedIds);
        if (res && res.ok) {
          performFullSave(); renderHUD(getSafeEconomyState());
          toast(`🛒 ${toFa(res.count)} قلم کالا از کاروان خریداری شد (−${fmtNum(res.totalCost)} سکه)!`);
          openCaravanModal("bazaar");
        } else toast(res?.reason || "خطا در خرید از کاروان", true);
      }));

      body.querySelectorAll("button[data-sell-crop]").forEach(btn => btn.addEventListener("click", () => {
        const cid = btn.dataset.sellCrop, amt = Number(btn.dataset.sellAmt), val = Number(btn.dataset.sellVal);
        if (fm?.consumeCropFromInventory(cid, amt)) {
          unlockProgressAndApplyDelta({ coins: val, xp: 8 }, true);
          toast(`🐫 ${toFa(amt)} واحد محصول به کاروان فروخته شد (+${fmtNum(val)} سکه)!`);
          openCaravanModal("bazaar");
        }
      }));

      body.querySelectorAll("button[data-bkey]").forEach(btn => btn.addEventListener("click", () => {
        const ecoSt = eco?.getState?.(), cur = getSafeEconomyState(), cost = Number(btn.dataset.bcost), amt = Number(btn.dataset.bamt), key = btn.dataset.bkey, isStore = btn.dataset.bstore === "1";
        if (cur.coins < cost) { toast("سکه کافی ندارید!", true); return; }
        if (ecoSt) {
          ecoSt.coins = Math.max(0, Number(ecoSt.coins || 0) - cost);
          if (isStore) {
            ecoSt.storage = ecoSt.storage || { wood: 0, brick: 0, food: 0 };
            ecoSt.storage[key] = Number(ecoSt.storage[key] || 0) + amt;
          } else if (fm?.addCropToInventory) {
            fm.addCropToInventory(key, amt);
          } else {
            ecoSt.storage = ecoSt.storage || { wood: 0, brick: 0, food: 0 };
            ecoSt.storage.food = Number(ecoSt.storage.food || 0) + amt;
          }
        }
        performFullSave(); renderHUD(getSafeEconomyState()); toast(`خرید انجام شد (+${fmtNum(amt)} واحد به انبار اضافه شد).`);
      }));
    } else {
      const fm = window.ABADINO_FARMING;
      const autoMap = (perms.autoSellMap && typeof perms.autoSellMap === "object") ? perms.autoSellMap : {};
      const cropRows = (fm?.CROP_LIST || []).map(c => {
        const active = Boolean(autoMap[c.id]);
        const netP = Math.max(1, Math.round(c.basePrice * 0.85 * 10) / 10);
        return `<div class="ab-row-item"><span>${c.icon} ${c.name} <span style="font-size:10px;color:#cbd5e1;">(خودکار: ${toFa(netP)} سکه)</span></span><button class="${active ? "ab-btn-gold" : "ab-btn-dark"}" data-auto-cid="${c.id}">${active ? "فعال" : "غیرفعال"}</button></div>`;
      }).join("");
      body.innerHTML = `
        <div class="ab-row-item"><strong>🏕️ اسکان کاروان‌های عبوری</strong><button class="${perms.allowLodgingProfit ? "ab-btn-gold" : "ab-btn-dark"}" id="ab-perm-l">${perms.allowLodgingProfit ? "فعال" : "غیرفعال"}</button></div>
        <div class="ab-sec-label">🌾 مجوز فروش خودکار به تفکیک محصول (۱۵٪ کارمزد)</div>
        ${cropRows}
      `;
      body.querySelector("#ab-perm-l").onclick = () => { perms.allowLodgingProfit = !perms.allowLodgingProfit; saveCaravanPermissions(perms); performFullSave(); openCaravanModal("permissions"); };
      body.querySelectorAll("button[data-auto-cid]").forEach(btn => btn.addEventListener("click", () => {
        const cid = btn.dataset.autoCid;
        perms.autoSellMap = Object.assign({}, perms.autoSellMap || {});
        perms.autoSellMap[cid] = !perms.autoSellMap[cid];
        saveCaravanPermissions(perms); performFullSave();
        openCaravanModal("permissions");
      }));
    }
    box.querySelectorAll(".ab-tab-btn").forEach(b => b.addEventListener("click", () => openCaravanModal(b.dataset.t)));
  }

  // =========================================================
  // بخش ۱۶ — آبادی‌ها و همسایگان (لیست آبادی‌ها، پیمان‌ها، پیام‌ها)
  // =========================================================
  const DEFAULT_NEIGHBOR_VILLAGES = [
    { id: "nb_neyshabur", name: "فیروزه‌آباد نیشابور", kadkhoda: "کدخدا فرهاد", province: "خراسان رضوی", specialty: "زعفران و فیروزه", level: 4, pop: 68, relation: 62 },
    { id: "nb_isfahan",   name: "زری‌بافان اصفهان",    kadkhoda: "کدخدا بهرام", province: "اصفهان",      specialty: "کاشی و پارچه",   level: 5, pop: 92, relation: 55 },
    { id: "nb_gilan",     name: "سبزه‌دشت گیلان",      kadkhoda: "کدخدا گیل‌مرد", province: "گیلان",     specialty: "برنج و ابریشم",  level: 3, pop: 54, relation: 70 },
    { id: "nb_shiraz",    name: "گلستان فارس",         kadkhoda: "کدخدا سهراب", province: "فارس",        specialty: "گلاب و انار",    level: 4, pop: 76, relation: 64 },
    { id: "nb_tabriz",    name: "کاروان‌دژ تبریز",      kadkhoda: "کدخدا آراز",  province: "آذربایجان شرقی", specialty: "قالی و انگور", level: 6, pop: 110, relation: 50 },
    { id: "nb_yazd",      name: "بادگیرستان یزد",      kadkhoda: "کدخدا کیوان", province: "یزد",         specialty: "پسته و سفال",    level: 4, pop: 64, relation: 68 }
  ];

  let _neighborsMemCache = null;
  function loadNeighborsData() {
    if (_neighborsMemCache !== null) return _neighborsMemCache;
    let data = null;
    try { data = JSON.parse(localStorage.getItem("abadino_neighbors_v1") || "null"); } catch (e) {}
    if (!data || typeof data !== "object") data = {};
    const hasHouseForNb = getNonRoadPlacedBuildings().some(b => b.type === "house" || b.type === "noble_house");
    if (!hasHouseForNb) {
      data.villages = [];
      data.messages = [];
    } else {
      if (!Array.isArray(data.villages)) data.villages = [];
      if (!Array.isArray(data.messages)) data.messages = [];
    }
    if (!Array.isArray(data.pacts)) data.pacts = [];
    _neighborsMemCache = data;
    return data;
  }

  function saveNeighborsData(data) {
    _neighborsMemCache = data || {};
    try { localStorage.setItem("abadino_neighbors_v1", JSON.stringify(_neighborsMemCache)); } catch (e) {}
  }

  function getRelationMeta(score) {
    const s = Math.max(0, Math.min(100, Number(score) || 50));
    if (s >= 75) return { label: "متحد صمیمی", color: "#4ade80" };
    if (s >= 55) return { label: "دوستانه", color: "#a3e635" };
    if (s >= 35) return { label: "خنثی", color: "#facc15" };
    return { label: "سرد", color: "#fca5a5" };
  }

  function openVillagesModal(tab = "list", selectedNeighborId = null) {
    const st = getSafeEconomyState();
    const started = hasVillageStarted(st);
    const data = loadNeighborsData();
    const eco = window.ABADINO_ECONOMY;
    const myProv = getPlayerProvince();

    if (tab === "messages") {
      let marked = false;
      data.messages.forEach(m => { if (!m.fromMe && !m.read) { m.read = true; marked = true; } });
      if (marked) { saveNeighborsData(data); updateDrawerBadges(); }
    }

    const unreadCount = data.messages.filter(m => !m.fromMe && !m.read).length;
    const activePactsCount = data.pacts.filter(p => p.active).length;

    const box = openModal("🏘️ آبادی‌ها و همسایگان", `
      <div class="ab-tabs">
        <button class="ab-tab-btn ${tab === "list" ? "active" : ""}" data-t="list">لیست آبادی‌ها</button>
        <button class="ab-tab-btn ${tab === "pacts" ? "active" : ""}" data-t="pacts">پیمان‌ها${activePactsCount ? ` (${toFa(activePactsCount)})` : ""}</button>
        <button class="ab-tab-btn ${tab === "messages" ? "active" : ""}" data-t="messages">پیام‌ها${unreadCount ? ` (${toFa(unreadCount)})` : ""}</button>
      </div>
      <div id="ab-nb-body"></div>
    `);
    if (!box) return;
    const body = box.querySelector("#ab-nb-body");

    if (!started) {
      body.innerHTML = renderNotStartedBox("🏘️", "ابتدا آبادی خود را بنا کنید", "پس از ساخت میدان مرکزی و دارالحکومه، ارتباط با آبادی‌های همسایه، عقد پیمان و ارسال پیام فعال می‌شود.");
    } else if (tab === "list") {
      if (!data.villages.length) {
        body.innerHTML = renderNotStartedBox("🏘️", "هنوز آبادی همسایه‌ای ثبت نشده است", "وقتی آبادی‌های دیگر در منطقه شکل بگیرند و خانه‌سازی انجام شود، فهرست همسایگان و پیشنهاد تعامل اینجا نمایش داده می‌شود.");
      } else body.innerHTML = data.villages.map(v => {
        const km = eco?.calcDistanceKm ? eco.calcDistanceKm(myProv, v.province) : 320;
        const rel = getRelationMeta(v.relation);
        const hasTrade = data.pacts.some(p => p.active && p.neighborId === v.id && p.type === "trade");
        const hasDef = data.pacts.some(p => p.active && p.neighborId === v.id && p.type === "defense");
        return `
          <div class="ab-crop-card ${hasTrade || hasDef ? "good" : ""}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
              <strong style="color:#fde68a;font-size:12.5px;">🏘️ ${v.name}</strong>
              <span class="ab-badge" style="background:rgba(0,0,0,0.4);color:${rel.color};border:1px solid ${rel.color};">${rel.label} (${toFa(v.relation)}٪)</span>
            </div>
            <div style="font-size:10.5px;color:#cbd5e1;margin-bottom:5px;">
              ${v.kadkhoda} • استان ${v.province} (${fmtNum(km)} کیلومتر) • سطح ${toFa(v.level)} • 👥 ${toFa(v.pop)}
            </div>
            <div style="font-size:10px;color:#7dd3fc;margin-bottom:7px;">
              ✨ تخصص صادراتی: ${v.specialty}${hasTrade ? " • 🤝 پیمان تجاری" : ""}${hasDef ? " • 🛡️ پیمان دفاعی" : ""}
            </div>
            <div style="display:flex;gap:6px;">
              <button class="ab-btn-gold" data-nb-pact="${v.id}" style="flex:1;">🤝 پیمان</button>
              <button class="ab-btn-dark" data-nb-msg="${v.id}" style="flex:1;">✉️ پیام</button>
              <button class="ab-btn-dark" data-nb-trade="${v.province}" style="flex:1;border-color:#fb923c;color:#fed7aa;">🐫 کاروان</button>
            </div>
          </div>
        `;
      }).join("");

      body.querySelectorAll("button[data-nb-pact]").forEach(btn => btn.addEventListener("click", () => openVillagesModal("pacts", btn.dataset.nbPact)));
      body.querySelectorAll("button[data-nb-msg]").forEach(btn => btn.addEventListener("click", () => openVillagesModal("messages", btn.dataset.nbMsg)));
      body.querySelectorAll("button[data-nb-trade]").forEach(btn => btn.addEventListener("click", () => openCaravanModal("send")));

    } else if (tab === "pacts") {
      const pactBon = eco?.getNeighborPactBonuses?.() || { tradeCount: 0, defenseCount: 0, tradeBonus: 0, defenseBonus: 0 };
      const activeList = data.pacts.filter(p => p.active);
      const targetId = selectedNeighborId || data.villages[0]?.id;

      body.innerHTML = `
        <div class="ab-row-item" style="border-color:rgba(74,222,128,0.45);background:rgba(34,197,94,0.10);">
          <span>🤝 بونوس تجارت پیمان‌ها</span>
          <strong style="color:#4ade80;">+${toFa(Math.round(pactBon.tradeBonus * 100))}٪ (سقف ۲۰٪)</strong>
        </div>
        <div class="ab-row-item" style="border-color:rgba(56,189,248,0.45);background:rgba(14,165,233,0.10);">
          <span>🛡️ قدرت دفاعی متحدان</span>
          <strong style="color:#7dd3fc;">+${toFa(pactBon.defenseBonus)} (سقف ۱۴۰)</strong>
        </div>
        <div class="ab-sec-label">✍️ عقد پیمان جدید با همسایه</div>
        <select class="ab-select" id="ab-pact-nb">
          ${data.villages.map(v => `<option value="${v.id}" ${v.id === targetId ? "selected" : ""}>${v.name} (${v.province} — رابطه ${toFa(v.relation)}٪)</option>`).join("")}
        </select>
        <div style="display:flex;gap:8px;margin-bottom:10px;">
          <button class="ab-btn-gold" id="ab-sign-trade" style="flex:1;">🤝 پیمان تجاری (+۵٪ سود • 🪙 ۲۰۰)</button>
          <button class="ab-btn-dark" id="ab-sign-def" style="flex:1;border-color:#38bdf8;color:#bae6fd;">🛡️ پیمان دفاعی (+۳۵ دفاع • 🪙 ۲۵۰)</button>
        </div>
        <div class="ab-sec-label">📜 پیمان‌های فعال (${toFa(activeList.length)})</div>
        ${activeList.length ? activeList.map(p => {
          const nb = data.villages.find(v => v.id === p.neighborId);
          return `<div class="ab-row-item">
            <div style="display:flex;flex-direction:column;gap:2px;">
              <strong style="color:#fde68a;">${p.type === "trade" ? "🤝 پیمان تجاری" : "🛡️ پیمان دفاعی"} با ${nb?.name || p.neighborName}</strong>
              <span style="font-size:10px;color:#86efac;">${p.type === "trade" ? "+۵٪ سود کاروان‌های تجاری" : "+۳۵ قدرت دفاعی هنگام حمله راهزنان"}</span>
            </div>
            <button class="ab-btn-danger" data-cancel-pact="${p.id}" style="padding:4px 9px;font-size:10px;">لغو</button>
          </div>`;
        }).join("") : `<div class="ab-pop-note" style="margin-top:0;text-align:center;">هنوز پیمانی با آبادی‌های همسایه نبسته‌اید.</div>`}
      `;

      const signPact = (pType, cost) => {
        const nbId = body.querySelector("#ab-pact-nb")?.value;
        const d = loadNeighborsData();
        const nb = d.villages.find(v => v.id === nbId);
        if (!nb) return;
        if (d.pacts.some(p => p.active && p.neighborId === nbId && p.type === pType)) {
          toast("این پیمان با این آبادی از قبل فعال است!", true);
          return;
        }
        const ecoSt = eco?.getState?.();
        if (!ecoSt || Number(ecoSt.coins || 0) < cost) {
          toast(`سکه کافی (${fmtNum(cost)} سکه) برای عقد پیمان ندارید!`, true);
          return;
        }
        ecoSt.coins -= cost;
        nb.relation = Math.min(100, (Number(nb.relation) || 50) + 12);
        d.pacts.push({
          id: "pact_" + Date.now() + "_" + Math.floor(Math.random() * 99),
          neighborId: nb.id,
          neighborName: nb.name,
          type: pType,
          active: true,
          signedAt: Date.now()
        });
        d.messages.unshift({
          id: "msg_p_" + Date.now(),
          neighborId: nb.id,
          neighborName: nb.name,
          fromMe: false,
          text: pType === "trade"
            ? `پیمان تجاری میان ما و آبادی شما امضا شد! کاروان‌های هر دو آبادی از این پس سود بیشتری خواهند برد.`
            : `پیمان دفاعی ما استوار باد! سپاه و نگهبانان ${nb.name} در روز سخت پشتیبان آبادی شما خواهند بود.`,
          at: new Date().toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" }),
          read: true
        });
        saveNeighborsData(d);
        eco?.invalidateDiplomacyCache?.();
        performFullSave();
        toast(pType === "trade" ? `🤝 پیمان تجاری با ${nb.name} بسته شد (+۵٪ سود تجارت)!` : `🛡️ پیمان دفاعی با ${nb.name} بسته شد (+۳۵ قدرت دفاعی)!`);
        openVillagesModal("pacts", nb.id);
      };

      body.querySelector("#ab-sign-trade")?.addEventListener("click", () => signPact("trade", 200));
      body.querySelector("#ab-sign-def")?.addEventListener("click", () => signPact("defense", 250));
      body.querySelectorAll("button[data-cancel-pact]").forEach(btn => btn.addEventListener("click", () => {
        const d = loadNeighborsData();
        const p = d.pacts.find(x => x.id === btn.dataset.cancelPact);
        if (p) {
          p.active = false;
          const nb = d.villages.find(v => v.id === p.neighborId);
          if (nb) nb.relation = Math.max(10, (Number(nb.relation) || 50) - 8);
        }
        saveNeighborsData(d);
        eco?.invalidateDiplomacyCache?.();
        performFullSave();
        toast("پیمان لغو شد.");
        openVillagesModal("pacts");
      }));

    } else {
      const targetId = selectedNeighborId || data.villages[0]?.id;
      const quickTemplates = [
        { lbl: "👋 درود و دوستی", txt: "درود بر کدخدای همسایه! امیدوارم آبادی شما پیوسته آباد و پررونق باشد." },
        { lbl: "🐫 پیشنهاد تجارت", txt: "مایل به تبادل کالا و اعزام کاروان تجاری میان دو آبادی هستیم." },
        { lbl: "🛡️ هم‌پیمانی دفاعی", txt: "برای مقابله با راهزنان منطقه پیشنهاد همکاری و پیمان دفاعی داریم." }
      ];

      body.innerHTML = `
        <div class="ab-sec-label">✉️ ارسال پیام به کدخدای همسایه</div>
        <select class="ab-select" id="ab-msg-nb">
          ${data.villages.map(v => `<option value="${v.id}" ${v.id === targetId ? "selected" : ""}>${v.name} — ${v.kadkhoda}</option>`).join("")}
        </select>
        <div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:7px;">
          ${quickTemplates.map((q, idx) => `<button class="ab-btn-dark" data-qmsg="${idx}" style="font-size:10px;padding:5px 8px;">${q.lbl}</button>`).join("")}
        </div>
        <textarea class="ab-textarea" id="ab-msg-txt" rows="2" placeholder="پیام خود را برای کدخدای همسایه بنویسید..."></textarea>
        <button class="ab-btn-gold" id="ab-msg-send" style="width:100%;margin-bottom:10px;">📨 ارسال پیام با پیک</button>
        <div class="ab-sec-label">📥 صندوق پیام‌ها (${toFa(data.messages.length)})</div>
        ${data.messages.slice(0, 12).map(m => `
          <div class="ab-row-item" style="flex-direction:column;align-items:stretch;border-color:${m.fromMe ? "rgba(56,189,248,0.35)" : "rgba(250,204,21,0.38)"};background:${m.fromMe ? "rgba(14,165,233,0.10)" : "rgba(255,255,255,0.08)"};">
            <div style="display:flex;justify-content:space-between;font-size:10.5px;">
              <strong style="color:${m.fromMe ? "#7dd3fc" : "#fde047"};">${m.fromMe ? `📤 شما به ${m.neighborName}` : `📥 ${m.neighborName}`}</strong>
              <span style="color:#94a3b8;">${m.at || ""}</span>
            </div>
            <div style="font-size:11px;color:#f1f5f9;line-height:1.55;">${m.text}</div>
          </div>
        `).join("")}
      `;

      body.querySelectorAll("button[data-qmsg]").forEach(btn => btn.addEventListener("click", () => {
        const q = quickTemplates[Number(btn.dataset.qmsg)];
        const ta = body.querySelector("#ab-msg-txt");
        if (q && ta) ta.value = q.txt;
      }));

      body.querySelector("#ab-msg-send")?.addEventListener("click", () => {
        const nbId = body.querySelector("#ab-msg-nb")?.value;
        const txt = (body.querySelector("#ab-msg-txt")?.value || "").trim();
        if (!txt) { toast("متن پیام خالی است!", true); return; }
        const d = loadNeighborsData();
        const nb = d.villages.find(v => v.id === nbId);
        if (!nb) return;
        const nowStr = new Date().toLocaleTimeString("fa-IR", { hour: "2-digit", minute: "2-digit" });
        d.messages.unshift({ id: "msg_out_" + Date.now(), neighborId: nb.id, neighborName: nb.name, fromMe: true, text: txt, at: nowStr, read: true });
        nb.relation = Math.min(100, (Number(nb.relation) || 50) + 4);
        const replyTxt = txt.includes("تجارت") || txt.includes("کاروان")
          ? `سپاس از پیام شما! در بازارچه ${nb.name} همیشه پذیرای کاروان‌هایتان هستیم و ${nb.specialty} مرغوب داریم.`
          : (txt.includes("دفاع") || txt.includes("راهزن")
            ? `پیام شما رسید کدخدا! هر زمان مایل بودید در تب «پیمان‌ها» پیمان دفاعی ببندیم تا امنیت جاده‌ها تضمین شود.`
            : `درود و سپاس فراوان از مهر شما کدخدای گرامی! دوستی میان دو آبادی پایدار باد.`);
        d.messages.unshift({ id: "msg_in_" + (Date.now() + 1), neighborId: nb.id, neighborName: nb.name, fromMe: false, text: replyTxt, at: nowStr, read: true });
        if (d.messages.length > 30) d.messages.length = 30;
        saveNeighborsData(d);
        performFullSave();
        toast(`📨 پیام ارسال شد و پاسخ ${nb.kadkhoda} دریافت گردید!`);
        openVillagesModal("messages", nb.id);
      });
    }

    box.querySelectorAll(".ab-tab-btn").forEach(b => b.addEventListener("click", () => openVillagesModal(b.dataset.t)));
  }

  const _drawerSeen = { workforce: 0, divan: 0, caravan: 0, villages: 0 };
  function markDrawerSectionSeen(sec) {
    if (!sec) return;
    const counts = getRawDrawerBadgeCounts();
    _drawerSeen[sec] = counts[sec] || 0;
    updateDrawerBadges();
  }
  function getRawDrawerBadgeCounts(startedHint = null) {
    const started = startedHint !== null ? Boolean(startedHint) : hasVillageStarted();
    let workforce = 0, divan = 0, caravan = 0, villages = 0;
    if (started) {
      const hasHouse = getNonRoadPlacedBuildings().some(b => b.type === "house" || b.type === "noble_house");
      try { workforce = window.ABADINO_WORKFORCE?.getApplicants ? window.ABADINO_WORKFORCE.getApplicants(null).length : 0; } catch (e) {}
      try { divan = hasHouse ? loadDivanData().petitions.filter(p => !p.resolved).length : 0; } catch (e) {}
      try {
        const now = Date.now();
        caravan = (window.ABADINO_ECONOMY?.getIncomingCaravans ? window.ABADINO_ECONOMY.getIncomingCaravans() : [])
          .filter(c => now >= c.arriveAt && now < c.leaveAt && (c.goods || []).some(g => !g.bought)).length;
      } catch (e) {}
      try { villages = hasHouse ? loadNeighborsData().messages.filter(m => !m.fromMe && !m.read).length : 0; } catch (e) {}
    }
    return { workforce, divan, caravan, villages };
  }
  function updateDrawerBadges(startedHint = null) {
    if (!hudRoot) return;
    const raw = getRawDrawerBadgeCounts(startedHint);
    const wfCnt = Math.max(0, raw.workforce - (_drawerSeen.workforce || 0));
    const divCnt = Math.max(0, raw.divan - (_drawerSeen.divan || 0));
    const cvCnt = Math.max(0, raw.caravan - (_drawerSeen.caravan || 0));
    const nbCnt = Math.max(0, raw.villages - (_drawerSeen.villages || 0));
    if (raw.workforce < _drawerSeen.workforce) _drawerSeen.workforce = raw.workforce;
    if (raw.divan < _drawerSeen.divan) _drawerSeen.divan = raw.divan;
    if (raw.caravan < _drawerSeen.caravan) _drawerSeen.caravan = raw.caravan;
    if (raw.villages < _drawerSeen.villages) _drawerSeen.villages = raw.villages;

    const setBadge = (id, count) => {
      const el = hudRoot.querySelector(id);
      if (!el) return;
      if (count > 0) { el.textContent = toFa(count); el.classList.add("show"); }
      else { el.classList.remove("show"); }
    };
    setBadge("#ab-db-workforce", wfCnt);
    setBadge("#ab-db-divan", divCnt);
    setBadge("#ab-db-caravan", cvCnt);
    setBadge("#ab-db-villages", nbCnt);

    const total = wfCnt + divCnt + cvCnt + nbCnt;
    setBadge("#ab-knob-badge", total);
  }

  function loadGameSettingsV2() {
    const def = { muted: false, masterVol: 85, musicVol: 70, sfxVol: 80, graphicsQuality: "balanced", realDayNight: false };
    try {
      const s = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null");
      return Object.assign(def, s && typeof s === "object" ? s : {});
    } catch (e) { return def; }
  }

  function saveGameSettingsV2(s) {
    try { localStorage.setItem("abadino_settings_v2", JSON.stringify(s)); } catch (e) {}
    try {
      const bgm = document.getElementById("bgm-audio");
      if (bgm) {
        if (s.muted) bgm.pause();
        else {
          bgm.volume = Math.max(0, Math.min(1, (Number(s.masterVol) / 100) * (Number(s.musicVol) / 100) * 0.5));
          if (bgm.paused) bgm.play().catch(() => {});
        }
      }
    } catch (e) {}
    try { window.ABADINO_VILLAGE?.applyGraphicsQuality?.(s.graphicsQuality); } catch (e) {}
  }

  function openAudioGraphicsSettingsModal() {
    const s = loadGameSettingsV2();
    const box = openModal("🎛️ تنظیمات صدا و گرافیک", `
      <div class="ab-row-item">
        <span>🔇 قطع کامل صدا</span>
        <button class="${s.muted ? "ab-btn-danger" : "ab-btn-dark"}" id="ab-set-mute">${s.muted ? "بی‌صدا (روشن)" : "صدا فعال"}</button>
      </div>
      <div class="ab-row-item" style="flex-direction:column;align-items:stretch;gap:5px;">
        <div style="display:flex;justify-content:space-between;"><span>🔊 ولوم کل</span><strong id="ab-v-master">${toFa(s.masterVol)}٪</strong></div>
        <input type="range" id="ab-r-master" min="0" max="100" step="5" value="${s.masterVol}" style="width:100%;accent-color:#facc15;" />
      </div>
      <div class="ab-row-item" style="flex-direction:column;align-items:stretch;gap:5px;">
        <div style="display:flex;justify-content:space-between;"><span>🎵 موسیقی متن</span><strong id="ab-v-music">${toFa(s.musicVol)}٪</strong></div>
        <input type="range" id="ab-r-music" min="0" max="100" step="5" value="${s.musicVol}" style="width:100%;accent-color:#facc15;" />
      </div>
      <div class="ab-row-item" style="flex-direction:column;align-items:stretch;gap:5px;">
        <div style="display:flex;justify-content:space-between;"><span>🔔 جلوه‌های صوتی</span><strong id="ab-v-sfx">${toFa(s.sfxVol)}٪</strong></div>
        <input type="range" id="ab-r-sfx" min="0" max="100" step="5" value="${s.sfxVol}" style="width:100%;accent-color:#facc15;" />
      </div>
      <div class="ab-sec-label">🖥️ کیفیت گرافیک سه‌بعدی</div>
      <div style="display:flex;gap:6px;margin-bottom:9px;">
        <button class="${s.graphicsQuality === "low" ? "ab-btn-gold" : "ab-btn-dark"}" data-gq="low" style="flex:1;">پایین (سریع)</button>
        <button class="${s.graphicsQuality === "balanced" ? "ab-btn-gold" : "ab-btn-dark"}" data-gq="balanced" style="flex:1;">متعادل</button>
        <button class="${s.graphicsQuality === "high" ? "ab-btn-gold" : "ab-btn-dark"}" data-gq="high" style="flex:1;">بالا</button>
      </div>
      <div class="ab-row-item">
        <span>🌙 چرخه شب و روز واقعی</span>
        <button class="${s.realDayNight ? "ab-btn-gold" : "ab-btn-dark"}" id="ab-set-dn">${s.realDayNight ? "فعال" : "غیرفعال"}</button>
      </div>
      <button class="ab-btn-dark" id="ab-set-back" style="width:100%;margin-top:8px;">بازگشت به منو</button>
    `);
    if (!box) return;

    box.querySelector("#ab-set-mute").onclick = () => { s.muted = !s.muted; saveGameSettingsV2(s); openAudioGraphicsSettingsModal(); };
    box.querySelector("#ab-set-dn").onclick = () => { s.realDayNight = !s.realDayNight; saveGameSettingsV2(s); openAudioGraphicsSettingsModal(); };
    box.querySelectorAll("button[data-gq]").forEach(btn => btn.addEventListener("click", () => {
      s.graphicsQuality = btn.dataset.gq;
      saveGameSettingsV2(s);
      toast(`کیفیت گرافیک روی «${btn.textContent}» تنظیم شد.`);
      openAudioGraphicsSettingsModal();
    }));
    const bindSlider = (rangeId, valId, key) => {
      const rEl = box.querySelector(rangeId), vEl = box.querySelector(valId);
      rEl?.addEventListener("input", () => {
        s[key] = Number(rEl.value);
        if (vEl) vEl.textContent = `${toFa(s[key])}٪`;
        saveGameSettingsV2(s);
      });
    };
    bindSlider("#ab-r-master", "#ab-v-master", "masterVol");
    bindSlider("#ab-r-music", "#ab-v-music", "musicVol");
    bindSlider("#ab-r-sfx", "#ab-v-sfx", "sfxVol");
    box.querySelector("#ab-set-back").onclick = () => openQuickMenu();
  }

  function openQuickMenu() {
    const cloudSt = window.ABADINO_CLOUD?.getStatus?.() || {};
    const saveSub = cloudSt.isSaving
      ? "☁️ در حال همگام‌سازی ابری..."
      : (cloudSt.isLoggedIn
        ? (cloudSt.lastCloudTimeStr ? `☁️ آخرین ابری: ${toFa(cloudSt.lastCloudTimeStr)}` : "☁️ ذخیره روی گوشی و ابر")
        : (lastSavedTimeStr ? `ذخیره محلی: ${toFa(lastSavedTimeStr)}` : "ذخیره دستی"));

    const curSettings = loadGameSettingsV2();
    const gqLabel = curSettings.graphicsQuality === "high" ? "بالا" : (curSettings.graphicsQuality === "low" ? "پایین" : "متعادل");

    const box = openModal("⚙️ تنظیمات و منو", `
      <div class="ab-menu-grid">
        <button class="ab-menu-card" id="ab-q-save"><span class="mc-title">💾 ذخیره بازی</span><span class="mc-sub" id="ab-q-save-sub">${saveSub}</span></button>
        <button class="ab-menu-card" id="ab-q-audio"><span class="mc-title">🎛️ صدا و گرافیک</span><span class="mc-sub">${curSettings.muted ? "🔇 بی‌صدا" : `🔊 ${toFa(curSettings.masterVol)}٪`} • گرافیک ${gqLabel}</span></button>
        <button class="ab-menu-card" id="ab-q-help"><span class="mc-title">📖 آموزش بازی</span><span class="mc-sub">راهنمای شروع آبادی</span></button>
        <button class="ab-menu-card" id="ab-q-bug"><span class="mc-title">🐞 گزارش باگ</span><span class="mc-sub">ارسال و ثبت مشکل</span></button>
        <button class="ab-menu-card danger" id="ab-q-mainmenu" style="grid-column:1 / -1;"><span class="mc-title">🏠 صفحه اصلی</span><span class="mc-sub">ذخیره و خروج از آبادی</span></button>
      </div>
    `);
    if (!box) return;
    box.querySelector("#ab-q-save").onclick = async () => {
      performFullSave({ skipCloud: true });
      const subEl = box.querySelector("#ab-q-save-sub");
      if (window.ABADINO_CLOUD?.saveNow) {
        if (subEl) subEl.textContent = "☁️ در حال ارسال به ابر...";
        const res = await window.ABADINO_CLOUD.saveNow(false);
        if (res && res.ok) toast("☁️ بازی روی گوشی و ابر فایربیس ذخیره شد!");
        else toast("روی گوشی ذخیره شد (همگام‌سازی ابری هنگام اتصال انجام می‌شود).");
      } else toast("ذخیره شد.");
      if (hudRoot?.querySelector("#ab-q-save")) openQuickMenu();
    };
    box.querySelector("#ab-q-audio").onclick = () => openAudioGraphicsSettingsModal();
    box.querySelector("#ab-q-help").onclick = () => {
      const hBox = openModal("📖 آموزش بازی", `
        <div class="ab-pop-note" style="margin-top:0;margin-bottom:8px;">
          ۱. ابتدا از تب <strong>«راه‌ها و عمومی»</strong>، <strong>میدان مرکزی</strong> و سپس <strong>دارالحکومه</strong> و <strong>مسجد جامع</strong> را بنا کنید.<br>
          ۲. برای ساخت هم‌زمان چند سازه و افزایش سرعت ساخت‌وساز، <strong>سرای بناها</strong> بسازید و ارتقا دهید.<br>
          ۳. برای امنیت محله‌ها <strong>داروغه‌خانه</strong> و برای دفاع و پناهگاه مردم <strong>قلعه آبادی</strong> را بنا کنید.<br>
          ۴. با ساخت <strong>کاروانسرا</strong> و <strong>چاپارخانه</strong>، تجارت و رفت‌وآمد کاروان‌ها را رونق دهید.
        </div>
        <div class="ab-pop-note" style="margin-top:0;border-color:rgba(56,189,248,0.5);background:rgba(14,165,233,0.12);">
          <strong style="color:#7dd3fc;">📡 راهنمای نیازها و پوشش خدمات:</strong><br>
          هر سازه نیازهایی دارد که با علامت ✅ یا ❌ نمایش داده می‌شود. برای رفع ❌، سازه‌ی تأمین‌کننده در نزدیکی (داخل شعاع) بساز. شعاع با ارتقا بیشتر می‌شود. با دکمه‌ی <strong>«📡 پوشش کلی»</strong> روی صفحه می‌توانید همه‌ی دایره‌های خدمات را هم‌زمان ببینید.
        </div>
        <button class="ab-btn-dark" id="ab-help-back" style="width:100%;margin-top:10px;">بازگشت به منو</button>
      `);
      hBox?.querySelector("#ab-help-back")?.addEventListener("click", () => openQuickMenu());
    };
    box.querySelector("#ab-q-bug").onclick = () => {
      const bBox = openModal("🐞 گزارش باگ", `<textarea class="ab-textarea" id="ab-bug-txt" rows="4" placeholder="شرح مشکل یا پیشنهاد خود را بنویسید..."></textarea><div style="display:flex;gap:8px;"><button class="ab-btn-gold" id="ab-bug-send" style="flex:1;">ثبت گزارش</button><button class="ab-btn-dark" id="ab-bug-back" style="flex:1;">بازگشت</button></div>`);
      if (!bBox) return;
      bBox.querySelector("#ab-bug-back").onclick = () => openQuickMenu();
      bBox.querySelector("#ab-bug-send").onclick = () => {
        const txt = (bBox.querySelector("#ab-bug-txt")?.value || "").trim();
        if (!txt) { toast("متن گزارش خالی است.", true); return; }
        try { const list = JSON.parse(localStorage.getItem("abadino_bug_reports") || "[]"); list.push({ text: txt, at: new Date().toISOString() }); localStorage.setItem("abadino_bug_reports", JSON.stringify(list)); } catch (e) {}
        toast("گزارش شما با موفقیت ثبت شد."); openQuickMenu();
      };
    };
    box.querySelector("#ab-q-mainmenu").onclick = () => {
      performFullSave({ skipCloud: true });
      window.ABADINO_CLOUD?.saveNow?.(true);
      closeModal();
      if (callbacks.onBackToMainMenu) callbacks.onBackToMainMenu();
      else { window.ABADINO_VILLAGE?.close(); document.getElementById("stage-menu")?.classList.remove("hidden"); }
    };
  }

  function showRockClearCard(rock) {
    if (!rock) return;
    const isClearing = Boolean(rock.clearEndAt && rock.clearEndAt > Date.now());
    const box = openModal(`🪨 ${rock.name || "سنگ"}`, `
      <div class="ab-pop-note" style="margin-top:0;margin-bottom:10px;">تا زمانی که این سنگ در زمین است، امکان ساخت سازه یا راه روی این بخش وجود ندارد.</div>
      <div class="ab-row-item"><span>🪙 پاداش پاکسازی</span><strong style="color:#4ade80;">+${fmtNum(rock.rewardCoins || 35)} سکه</strong></div>
      <div class="ab-row-item"><span>⏱️ زمان پاکسازی با کارگر</span><strong>۳ ثانیه</strong></div>
      ${isClearing ? `<div class="ab-pop-note" style="text-align:center;color:#fde047;">🔨 کارگر در حال خرد کردن سنگ است...</div>` : `<button class="ab-btn-gold" id="ab-rock-clear-btn" style="width:100%;margin-top:6px;">⛏️ پاکسازی سنگ (+${fmtNum(rock.rewardCoins || 35)} سکه)</button>`}
    `);
    box?.querySelector("#ab-rock-clear-btn")?.addEventListener("click", () => {
      if (window.ABADINO_VILLAGE?.startClearingRock?.(rock.id, 3)) { closeModal(); toast("⛏️ کارگر مشغول پاکسازی سنگ شد (۳ ثانیه)..."); }
    });
  }

  function onRockCleared(rock) {
    if (!rock) return;
    const reward = Number(rock.rewardCoins) || 35;
    unlockProgressAndApplyDelta({ coins: reward, xp: 10 }, true);
    toast(`🪨 ${rock.name || "سنگ"} پاکسازی شد! +${fmtNum(reward)} سکه`);
  }

  function init(opts = {}) {
    callbacks = opts || {};
    const incomingKey = callbacks.playerData && (callbacks.playerData.id || callbacks.playerData.uid || callbacks.playerData.accountId || callbacks.playerData.createdAt) ? String(callbacks.playerData.id || callbacks.playerData.uid || callbacks.playerData.accountId || callbacks.playerData.createdAt) : null;
    let savedAccKey = null;
    try { const snap = JSON.parse(localStorage.getItem("abadino_full_save_v1") || "null"); if (snap && snap.accountKey) savedAccKey = String(snap.accountKey); } catch (e) {}
    if (callbacks.isNewAccount || callbacks.resetAccount || (incomingKey && savedAccKey && incomingKey !== savedAccKey)) {
      activeAccountKey = incomingKey || ("acc_" + Date.now());
      buildHUD();
      resetAccountProgress(callbacks.playerData || null, { skipCloudClear: true });
      return;
    }
    if (incomingKey) activeAccountKey = incomingKey;
    buildHUD();
  }

  function showFirstTimeWelcome(playerData = null) {
    buildHUD();
    if (playerData && (playerData.isNewAccount || playerData.resetAccount)) resetAccountProgress(playerData, { skipCloudClear: true });
  }

  function close() {
    if (drawerOutsideHandler) { document.removeEventListener("pointerdown", drawerOutsideHandler, true); drawerOutsideHandler = null; }
    window.ABADINO_VILLAGE?.setModalPaused?.(false);
    if (unsubEco) { unsubEco(); unsubEco = null; }
    clearInterval(fallbackTickTimer); clearInterval(visibilitySyncTimer); clearInterval(workTimerInterval);
    activeNotifs.forEach(e => clearTimeout(e.timer)); activeNotifs = []; notifQueue = [];
    if (hudRoot && hudRoot.parentElement) hudRoot.parentElement.removeChild(hudRoot);
    hudRoot = null;
  }

  return {
    init, showFirstTimeWelcome, showBuildingActionBar, hideBuildingActionBar, showBuildingInspectCard, showBuildingUpgradeModal,
    updateAreaPreviewLabel, openCropSelectModal, openWorkforceModal, getBuildSpeedMultiplier,
    onBuildingWorkFinished, onDroughtChange, onSeasonChange, onPopulationLeave, onCriticalHouseEvacuation, onFoodSupplyLowAlert, updatePlacementCoverageInfo, toggleGlobalServiceCoverage, hideCoverageMapBar, onWorkersUnpaid, onPayrollWarning, onWorkersQuitUnpaid, onCaravanReturned, onIncomingCaravanArrived, onAutoSellCrop, onNewPetition, onNewApplicants, onRaidWarning, onRaidRepelled, onDroughtIncoming, onFamineAlert, onTreasuryEmptyAlert, onPestAlert, onCaravanAttacked, onRaidDefeat, onLeaguePromoted, notify, showRockClearCard, onRockCleared,
    openChronicleModal, addChronicleEntry, TUTORIAL_STEPS, resetAccountProgress, unlockProgressAndApplyDelta, hasVillageStarted, performFullSave, toast, close
  };
})();
