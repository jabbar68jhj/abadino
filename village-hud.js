/* =========================================================
   آبادینو | رابط کاربری جامع با پنجره‌های اختصاصی اطلاعات و ارتقا، کشاورزی اقلیمی و نیروی کار (village-hud.js)
   - منوی انتخاب سازه پایین صفحه + پنجره اختصاصی «اطلاعات» و «ارتقا» با پیش‌نمایش سه‌بعدی سطح بعدی
   - هویت بصری اختصاصی آبادینو (سنگ تیره، طلایی و فیروزه‌ای)
   - دسته‌بندی منظم ۶گانه بدون نوشتن عدد ابعاد در نام یا زیرنویس سازه‌ها
   - قانون دقیق ۳ مرحله ارتقا برای همه سازه‌ها به جز دارالحکومه (۱۵ مرحله ارتقا)
   - پنجره انتخاب محصول پس از ساخت مزرعه + پنل استخدام نیروی کار + تجارت منطقه‌ای
   ========================================================= */

window.ABADINO_VILLAGE_HUD = (() => {
  let hudRoot = null, styleEl = null, popoverEl = null, toastEl = null, toastTimer = null;
  let unsubEco = null, fallbackTickTimer = null, visibilitySyncTimer = null, workTimerInterval = null;
  let isDrawerOpen = false, activePopover = null, callbacks = {}, lastSavedTimeStr = "", isModalLocked = false, activeAccountKey = null;
  let zeroStartLocked = true;
  let selectedBuildingId = null;

  const toFa = s => String(s).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);
  const fmtNum = n => toFa(Number(n || 0).toLocaleString("en-US"));

  const STORAGE_KEYS_TO_RESET = [
    "abadino_full_save_v1", "abadino_caravans_v1", "abadino_caravan_perm_v1",
    "abadino_neighbors_v1", "abadino_tutorial_seen_v1", "abadino_bug_reports",
    "abadino_economy_v1", "abadino_economy_v2", "abadino_economy_state",
    "abadino_village_save", "abadino_zero_lock_v1", "abadino_divan_v1",
    "abadino_placed_buildings_v1", "abadino_rocks_v1",
    "abadino_plaza_ring_channels_v1", "abadino_main_road_channels_v1",
    "abadino_village_active_session_v1", "abadino_farm_crops_v1", "abadino_workforce_v1"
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
    house: "🏠"
  };

  const BUILDING_DESCRIPTIONS = {
    central_plaza: "قلب تپنده و نقطه آغاز آبادی است. جاده اصلی کاروان‌ها را به دو مسیر مجزا تقسیم می‌کند و محل گردهمایی، استراحت و گفت‌وگوی اهالی است.",
    small_plaza: "میدانچه‌ای دنج و باصفا برای محله‌های مسکونی که با حوضچه و درختان سرو، آرامش و رضایت ساکنان اطراف را بالا می‌برد.",
    darol_hokomeh: "مرکز فرماندهی، دیوان کدخدا و خزانه اصلی آبادی است. ارتقای آن سقف خزانه، ظرفیت انبار و تعداد کارگران هم‌زمان شما را افزایش می‌دهد.",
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
    noble_house: "عمارت سنگی و آجری مجلل ویژه بازرگانان و ثروتمندان آبادی است. جمعیت بیشتر و مالیات بالاتری دارد، اما برای ساخت هر خانه اعیانی باید حداقل ۳ خانه خشتی در آبادی داشته باشید.",
    road_small: "کوچه خاکی برای متصل کردن خانه‌ها و سازه‌ها به شبکه راه اصلی. هم در زمین اصلی و هم در کوهپایه قابل ساخت است و قابلیت نصب جوی آب جاری دارد.",
    road_big: "جاده عریض و استاندارد برای مسیرهای اصلی، اتصال به رودخانه یا مظهر قنات و تردد کاروان‌ها که قابلیت نصب جوی آب جاری در دو لبه داخلی خود را دارد."
  };

  const DAROL_LEVEL_SPECS = [
    { lvl: 1,  buildSec: 15,   coinsCap: 5000,     storageCap: 500,    hp: 2000,  builders: 2, reqCoins: 0,       reqWood: 0,     reqBrick: 0,     visual: "بنای اولیه ارگ با حصار کاه‌گلی، سردر قوسی، ۴ دروازه با نگهبان و ۴ برج پرچم‌دار", feature: "باز شدن دیوان کدخدا، کاروان‌سرا و ۲ بنای اولیه" },
    { lvl: 2,  buildSec: 30,   coinsCap: 15000,    storageCap: 1200,   hp: 3200,  builders: 2, reqCoins: 2500,    reqWood: 80,    reqBrick: 100,   visual: "آبادانی چهارباغ حیاط و کاشت سروهای کهن در چهار باغچه", feature: "افزایش سقف خزانه و انبار برای شروع ساخت خانه‌ها" },
    { lvl: 3,  buildSec: 60,   coinsCap: 35000,    storageCap: 2500,   hp: 4800,  builders: 2, reqCoins: 8000,    reqWood: 200,   reqBrick: 260,   visual: "تقویت دیوارهای حصار ارگ", feature: "تقویت استحکام دفاعی و باز شدن ظرفیت نیروی دوم دیوان" },
    { lvl: 4,  buildSec: 120,  coinsCap: 75000,    storageCap: 5000,   hp: 6800,  builders: 3, reqCoins: 20000,   reqWood: 450,   reqBrick: 600,   visual: "کاشی‌کاری فیروزه‌ای بر سردر قوسی دروازه‌ها و ساخت طبقه دوم عمارت", feature: "اضافه شدن بنای سوم (۳ کارگر فعال هم‌زمان)" },
    { lvl: 5,  buildSec: 240,  coinsCap: 150000,   storageCap: 10000,  hp: 9500,  builders: 3, reqCoins: 45000,   reqWood: 900,   reqBrick: 1200,  visual: "تکمیل تالار طبقه دوم با پنجره‌های ارسی", feature: "افزایش درآمد مالیاتی و اعتبار آبادی در تجارت" },
    { lvl: 6,  buildSec: 420,  coinsCap: 300000,   storageCap: 20000,  hp: 13000, builders: 3, reqCoins: 90000,   reqWood: 1800,  reqBrick: 2400,  visual: "افزایش ارتفاع حصار و شکوه بنا", feature: "افزایش رضایت عمومی و ظرفیت ذخیره‌سازی انبار" },
    { lvl: 7,  buildSec: 600,  coinsCap: 550000,   storageCap: 35000,  hp: 17500, builders: 4, reqCoins: 180000,  reqWood: 3200,  reqBrick: 4500,  visual: "افروختن مشعل‌های نگهبانی روی ۴ برج گوشه و افزایش ارتفاع برج‌ها", feature: "اضافه شدن بنای چهارم (۴ کارگر فعال هم‌زمان)" },
    { lvl: 8,  buildSec: 900,  coinsCap: 950000,   storageCap: 55000,  hp: 23000, builders: 4, reqCoins: 350000,  reqWood: 5500,  reqBrick: 7500,  visual: "برافراشتن گنبد فیروزه‌ای بر فراز عمارت", feature: "افزایش چشمگیر شکوه و جذب کاروان‌های راه دور" },
    { lvl: 9,  buildSec: 1200, coinsCap: 1600000,  storageCap: 85000,  hp: 29000, builders: 4, reqCoins: 650000,  reqWood: 9000,  reqBrick: 12000, visual: "گسترش تالار شاه‌نشین بالا", feature: "گسترش ظرفیت تجارت کلان و بازارچه محلی" },
    { lvl: 10, buildSec: 1800, coinsCap: 2600000,  storageCap: 130000, hp: 36000, builders: 5, reqCoins: 1100000, reqWood: 15000, reqBrick: 20000, visual: "تاج طلایی برج‌ها، قاب طلایی سردر و افزایش ارتفاع حصار", feature: "اضافه شدن بنای پنجم (۵ کارگر فعال هم‌زمان)" },
    { lvl: 11, buildSec: 2400, coinsCap: 4000000,  storageCap: 185000, hp: 43000, builders: 5, reqCoins: 1800000, reqWood: 22000, reqBrick: 30000, visual: "تزئینات حوض هشت‌ضلعی وسط حیاط چهارباغ", feature: "افزایش پایدار رضایت اهالی و رونق محله‌ها" },
    { lvl: 12, buildSec: 3600, coinsCap: 6000000,  storageCap: 250000, hp: 50000, builders: 5, reqCoins: 2800000, reqWood: 32000, reqBrick: 44000, visual: "زرین شدن ۶ ستون ایوان و سنگ‌فرش روشن حیاط", feature: "کاهش هزینه‌های تجارت و افزایش ظرفیت خزانه" },
    { lvl: 13, buildSec: 5400, coinsCap: 8500000,  storageCap: 330000, hp: 56000, builders: 6, reqCoins: 4200000, reqWood: 46000, reqBrick: 62000, visual: "تبدیل گنبد به گنبد زرین", feature: "اضافه شدن بنای ششم (حداکثر ۶ کارگر هم‌زمان)" },
    { lvl: 14, buildSec: 7200, coinsCap: 11500000, storageCap: 410000, hp: 61000, builders: 6, reqCoins: 6500000, reqWood: 65000, reqBrick: 88000, visual: "تزئینات زرین حصار و عمارت", feature: "بالاترین سطح امنیت و اعتبار در میان آبادی‌ها" },
    { lvl: 15, buildSec: 9600, coinsCap: 15000000, storageCap: 500000, hp: 65000, builders: 6, reqCoins: 9500000, reqWood: 90000, reqBrick: 120000, visual: "شکوه نهایی ارگ دارالحکومه با سنگ‌فرش روشن", feature: "تکمیل نهایی ارگ با حداکثر ظرفیت‌های بازی" }
  ];

  const PLAZA_LEVEL_SPECS = [
    { lvl: 1, buildSec: 12, hp: 1500, reqCoins: 0,    reqWood: 0,   reqBrick: 0,   visual: "میدان دایره‌ای خشت و سنگ با حوض مرکزی، ۴ ورودی پله‌دار، نیمکت و باغچه", feature: "مرکزیت آبادی، تقسیم جاده اصلی به دو مسیر و باز شدن دارالحکومه" },
    { lvl: 2, buildSec: 45, hp: 2600, reqCoins: 1800, reqWood: 120, reqBrick: 180, visual: "افزودن فواره فیروزه‌ای حوض، فانوس‌های ورودی و درختان سرو بیشتر", feature: "افزایش رضایت عمومی اهالی و شکوه ورودی آبادی" },
    { lvl: 3, buildSec: 90, hp: 4200, reqCoins: 4500, reqWood: 280, reqBrick: 420, visual: "سنگ‌فرش روشن، تاج زرین فواره و محوطه‌سازی کامل میدان مرکزی", feature: "بالاترین سطح زیبایی و جذابیت برای کاروان‌های عبوری" }
  ];

  const SMALL_PLAZA_SPECS = [
    { lvl: 1, buildSec: 15, hp: 700,  reqCoins: 250,  reqWood: 30,  reqBrick: 50,  visual: "میدان کوچک دایره‌ای با حوضچه وسط، باغچه و نیمکت", feature: "زیباسازی محله‌ها و افزایش رضایت خانه‌های اطراف" },
    { lvl: 2, buildSec: 35, hp: 1200, reqCoins: 800,  reqWood: 80,  reqBrick: 120, visual: "حوضچه فیروزه‌ای با فواره مرکزی و سروهای بلندتر", feature: "رونق بیشتر محله" },
    { lvl: 3, buildSec: 65, hp: 1800, reqCoins: 1900, reqWood: 160, reqBrick: 240, visual: "سنگ‌فرش روشن، تاج زرین فواره و چراغ‌های شبانه", feature: "حداکثر رضایت محیطی در محله" }
  ];

  const MOSQUE_LEVEL_SPECS = [
    { lvl: 1, buildSec: 35,  hp: 2400, reqCoins: 1200, reqWood: 180, reqBrick: 280, visual: "مسجد جامع کاه‌گلی با سردر قوسی، صحن، حوض وضو، شبستان و دو مناره بلند", feature: "افزایش چشمگیر رضایت مردم و پخش اذان در آبادی" },
    { lvl: 2, buildSec: 80,  hp: 3800, reqCoins: 3500, reqWood: 380, reqBrick: 550, visual: "کاشی‌کاری فیروزه‌ای گنبد، سردر ورودی و افزودن باغچه‌های صحن", feature: "افزایش شکوه معنوی و اعتبار آبادی" },
    { lvl: 3, buildSec: 160, hp: 5600, reqCoins: 7500, reqWood: 720, reqBrick: 980, visual: "تاج زرین گنبد، فانوس‌های شبانه دور حوض و فواره صحن", feature: "بالاترین سطح آرامش و رضایت عمومی" }
  ];

  const WELL_LEVEL_SPECS = [
    { lvl: 1, buildSec: 12, hp: 450,  radiusLabel: "محله کوچک",   reqCoins: 120,  reqWood: 25,  reqBrick: 30,  visual: "چاه آب سنتی سنگی با چرخ‌چاه و سطل چوبی", feature: "تأمین آب برای خانه‌های مجاور در شعاع پوشش" },
    { lvl: 2, buildSec: 30, hp: 800,  radiusLabel: "محله متوسط",  reqCoins: 450,  reqWood: 60,  reqBrick: 80,  visual: "افزودن سایه‌بان کاه‌گلی و کوزه‌های سفالی کنار چاه", feature: "دو برابر شدن شعاع پوشش آب‌رسانی در محله" },
    { lvl: 3, buildSec: 60, hp: 1200, radiusLabel: "محله گسترده", reqCoins: 1100, reqWood: 120, reqBrick: 160, visual: "دورچینی فیروزه‌ای، تاج طلایی و فانوس شبانه", feature: "حداکثر شعاع پوشش آب‌رسانی برای کل محله" }
  ];

  const AB_ANBAR_SPECS = [
    { lvl: 1, buildSec: 25,  hp: 1200, waterCapAdd: 150, radiusLabel: "محله بزرگ (فعال در خشکسالی)", reqCoins: 450,  reqWood: 70,  reqBrick: 120, visual: "آب‌انبار سنتی با گنبد تخم‌مرغی، سردر طاق‌دار پاشیر، سنگاب و ۲ بادگیر", feature: "ذخیره آب خنک و تأمین پایدار آب محله حتی هنگام خشکسالی" },
    { lvl: 2, buildSec: 60,  hp: 2100, waterCapAdd: 350, radiusLabel: "چند محله (فعال در خشکسالی)",  reqCoins: 1400, reqWood: 160, reqBrick: 280, visual: "افزودن ۴ بادگیر بلند با کتیبه فیروزه‌ای و طوقه کاشی‌کاری", feature: "گسترش چشمگیر شعاع آب‌رسانی و ظرفیت ذخیره آب" },
    { lvl: 3, buildSec: 120, hp: 3200, waterCapAdd: 700, radiusLabel: "بخش وسیعی از آبادی",         reqCoins: 3400, reqWood: 320, reqBrick: 560, visual: "گنبد آجری فاخر، تاج زرین بادگیرها و سردر طلایی پاشیر", feature: "حداکثر ظرفیت ذخیره آب و مصونیت محله‌ها در برابر خشکسالی" }
  ];

  const WINDCATCHER_SPECS = [
    { lvl: 1, buildSec: 18, hp: 650,  radiusLabel: "محله کوچک",   reqCoins: 280,  reqWood: 40,  reqBrick: 65,  visual: "بادگیر چهارطرفه کاه‌گلی اصیل با چوب‌بست‌های سنتی، دهانه‌های عمودی و حوضچه سرداب", feature: "تهویه طبیعی و خنک کردن فضای خانه‌های اطراف" },
    { lvl: 2, buildSec: 45, hp: 1150, radiusLabel: "محله متوسط",  reqCoins: 950,  reqWood: 105, reqBrick: 170, visual: "برج بلند آجری سبک کاشان با تالار پنجره ارسی، کاشی فیروزه‌ای و دهانه‌های متعدد", feature: "گسترش چشمگیر شعاع خنک‌سازی و افزایش رضایت محله" },
    { lvl: 3, buildSec: 95, hp: 1850, radiusLabel: "محله گسترده", reqCoins: 2400, reqWood: 220, reqBrick: 360, visual: "بادگیر باشکوه هشت‌وجهی دوطبقه (الهام‌گرفته از باغ دولت‌آباد یزد) با گنبدک فیروزه‌ای و فانوس‌ها", feature: "بالاترین قدرت تهویه و شکوه معماری ایرانی در آبادی" }
  ];

  const THRESHING_FLOOR_SPECS = [
    { lvl: 1, buildSec: 18, hp: 700,  speedLabel: "سرعت پایه (۱ کارگر)",      reqCoins: 240,  reqWood: 45,  reqBrick: 40,  visual: "کف دایره‌ای کوبیده و صاف با دیوارک خشتی و چوم چرخان خرمن‌کوب", feature: "جداسازی دانه از خوشه برای غلات و پنبه" },
    { lvl: 2, buildSec: 45, hp: 1250, speedLabel: "۳۵٪ سریع‌تر (تا ۲ کارگر)", reqCoins: 820,  reqWood: 115, reqBrick: 110, visual: "افزودن سایه‌بان کاه‌گلی، دورچینی سنگی و انبار غله", feature: "افزایش سرعت خرمن‌کوبی و ظرفیت استخدام کارگر دوم" },
    { lvl: 3, buildSec: 90, hp: 2000, speedLabel: "۸۰٪ سریع‌تر (تا ۳ کارگر)", reqCoins: 2100, reqWood: 240, reqBrick: 260, visual: "چوم دوطرفه، انبارک طاق‌دار آجری با تزئین فیروزه‌ای و تاج طلایی", feature: "حداکثر سرعت جداسازی دانه و ظرفیت ۳ کارگر خرمن‌کوب" }
  ];

  const FARM_LEVEL_SPECS = [
    { lvl: 1, buildSec: 0,  hp: 500,  yieldLabel: "بازده پایه (۱ کشاورز)",        reqCoins: 0,    reqWood: 0,   reqBrick: 0,   visual: "زمین شخم‌خورده با مرزبندی خاکی و مترسک چوبی سنتی", feature: "کشت محصولات متناسب با اقلیم و قابلیت نصب جوی آبیاری" },
    { lvl: 2, buildSec: 35, hp: 900,  yieldLabel: "+۲۵٪ محصول و سرعت (۲ کشاورز)", reqCoins: 650,  reqWood: 90,  reqBrick: 90,  visual: "مرزبندی سنگی مستحکم، تیرک‌های گوشه و قفسه ابزار کشاورزی", feature: "افزایش محصول برداشت‌شده و ظرفیت استخدام کشاورز دوم" },
    { lvl: 3, buildSec: 75, hp: 1500, yieldLabel: "+۵۵٪ محصول و سرعت (۳ کشاورز)", reqCoins: 1750, reqWood: 210, reqBrick: 220, visual: "مرزبندی آجری، اتاقک نگهبان مزرعه و دریچه‌های فیروزه‌ای آبیاری", feature: "حداکثر بهره‌وری زمین و ظرفیت استخدام ۳ کشاورز" }
  ];

  const WAREHOUSE_SPECS = [
    { lvl: 1, buildSec: 22,  hp: 1100, storageAdd: 400,  reqCoins: 350,  reqWood: 85,  reqBrick: 90,  visual: "انبار مستحکم سنگی-کاه‌گلی با سقف سه‌طاق آهنگ، سایه‌بان چوبی و بارانداز", feature: "افزایش سقف ذخیره‌سازی انبار به میزان ۴۰۰ واحد" },
    { lvl: 2, buildSec: 55,  hp: 1900, storageAdd: 1000, reqCoins: 1200, reqWood: 210, reqBrick: 240, visual: "افزایش ارتفاع تالار، نورگیرهای فیروزه‌ای و اتاقک سرانباردار روی بام", feature: "افزایش سقف ذخیره‌سازی انبار به میزان ۱٬۰۰۰ واحد" },
    { lvl: 3, buildSec: 110, hp: 2900, storageAdd: 2200, reqCoins: 3000, reqWood: 420, reqBrick: 480, visual: "سردر طلایی، تاج‌های زرین و بیشترین ظرفیت بارانداز", feature: "افزایش سقف ذخیره‌سازی انبار به میزان ۲٬۲۰۰ واحد" }
  ];

  const QANAT_MOTHER_WELL_SPECS = [
    { lvl: 1, buildSec: 20, hp: 800,  reqCoins: 300,  reqWood: 50,  reqBrick: 60,  visual: "مادرچاه سنگی-کاه‌گلی در کوهپایه با چرخ‌چاه بزرگ مقنی‌ها و دلو", feature: "آغاز حفر رشته قنات از سفره‌های زیرزمینی کوهپایه" },
    { lvl: 2, buildSec: 45, hp: 1300, reqCoins: 900,  reqWood: 120, reqBrick: 150, visual: "طوقه آجری تقویت‌شده و سایه‌بان کاه‌گلی روی چرخ‌چاه", feature: "افزایش دبی و پایداری آب قنات" },
    { lvl: 3, buildSec: 90, hp: 2000, reqCoins: 2200, reqWood: 240, reqBrick: 300, visual: "مادرچاه عمیق و مستحکم با فانوس نگهبانی شبانه", feature: "حداکثر آبدهی سفره زیرزمینی" }
  ];

  const QANAT_OUTLET_SPECS = [
    { lvl: 1, buildSec: 0,  hp: 500,  reqCoins: 180,  reqWood: 25,  reqBrick: 45,  visual: "دهانه سنگی جمع‌وجور روی مسیر راه با آب جاری و پل چوبی قابل تردد", feature: "خروج آب قنات روی سطح برای تغذیه شبکه جوی‌های آبادی" },
    { lvl: 2, buildSec: 25, hp: 900,  reqCoins: 600,  reqWood: 70,  reqBrick: 110, visual: "سنگ‌چینی آجری تقویت‌شده دهانه با ستونک‌های سنگی", feature: "افزایش فشار آب در جوی‌های متصل" },
    { lvl: 3, buildSec: 50, hp: 1400, reqCoins: 1500, reqWood: 140, reqBrick: 220, visual: "مظهر قنات کاشی‌کاری‌شده فیروزه‌ای با تاج طلایی", feature: "حداکثر بهره‌وری شبکه آبرسانی قنات" }
  ];

  const HOUSE_LEVEL_SPECS = [
    { lvl: 1, buildSec: 20, popCap: 6,  hp: 400,  reqCoins: 150,  reqWood: 25,  reqBrick: 35,  visual: "خانه خشتی یک‌طبقه کاه‌گلی با حیاط، در چوبی و گنبد گلی", feature: "افزایش ظرفیت سکونت آبادی به میزان ۶ نفر" },
    { lvl: 2, buildSec: 45, popCap: 12, hp: 750,  reqCoins: 650,  reqWood: 80,  reqBrick: 110, visual: "افزودن ایوان کاه‌گلی، حوضچه فیروزه‌ای و دو باغچه در حیاط", feature: "افزایش ظرفیت سکونت به ۱۲ نفر و بالا رفتن رضایت محله" },
    { lvl: 3, buildSec: 90, popCap: 20, hp: 1200, reqCoins: 1800, reqWood: 190, reqBrick: 260, visual: "ساخت بالاخانه (طبقه دوم) و بادگیر سنتی روی پشت‌بام", feature: "حداکثر ظرفیت سکونت (۲۰ نفر) و افزایش درآمد مالیاتی" }
  ];

  const NOBLE_HOUSE_SPECS = [
    { lvl: 1, buildSec: 40,  popCap: 14, hp: 900,  reqCoins: 600,  reqWood: 80,  reqBrick: 120, visual: "عمارت اعیانی سنگی و آجری با سردر فیروزه‌ای، ایوان ستون‌دار و حوض", feature: "افزایش ظرفیت سکونت به ۱۴ نفر و مالیات بالاتر" },
    { lvl: 2, buildSec: 90,  popCap: 26, hp: 1600, reqCoins: 2200, reqWood: 240, reqBrick: 340, visual: "ستون‌های زرین ایوان و سروهای بلند حیاط", feature: "افزایش ظرفیت سکونت به ۲۶ نفر و رونق محله" },
    { lvl: 3, buildSec: 180, popCap: 42, hp: 2600, reqCoins: 5500, reqWood: 520, reqBrick: 720, visual: "ساخت طبقه دوم شاه‌نشین با گنبد فیروزه‌ای", feature: "حداکثر ظرفیت سکونت (۴۲ نفر) و بالاترین درآمد مالیاتی" }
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
    { author: "🌬️ استاد حیدر (معمار بادگیر)", text: "«با ساخت بادگیر سنتی در میان محله‌ها، هوای خانه‌ها خنک و دلپذیر می‌شود و رضایت اهالی بالا می‌رود.»" }
  ];

  function formatDuration(sec) {
    const s = Math.max(0, Math.ceil(sec)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    if (h > 0) return `${toFa(h)} ساعت و ${toFa(m)} دقیقه`;
    if (m > 0) return `${toFa(m)} دقیقه و ${toFa(r)} ثانیه`;
    return `${toFa(r)} ثانیه`;
  }

  function getIranianDateInfo() { return { formatted: `${toFa(25)} آذر ${toFa(1405)}`, occasion: { title: "شب یلدا و بلندترین شب سال" } }; }

  const SVG_ICONS = {
    starLevel: `<svg viewBox="0 0 42 42"><defs><linearGradient id="abStarG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#e0f2fe"/><stop offset="42%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#0369a1"/></linearGradient></defs><polygon points="21,2 26.8,13.8 39.8,15.7 30.4,24.8 32.6,37.8 21,31.6 9.4,37.8 11.6,24.8 2.2,15.7 15.2,13.8" fill="url(#abStarG)" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
    coin: `<svg viewBox="0 0 42 42"><defs><linearGradient id="abCoinG" x1="0.1" y1="0" x2="0.9" y2="1"><stop offset="0%" stop-color="#fef9c3"/><stop offset="45%" stop-color="#facc15"/><stop offset="100%" stop-color="#a16207"/></linearGradient></defs><circle cx="21" cy="21" r="17" fill="url(#abCoinG)" stroke="#fffbeb" stroke-width="2.4"/><circle cx="21" cy="21" r="12" fill="none" stroke="#854d0e" stroke-width="1.8" stroke-dasharray="4 2.5"/></svg>`,
    waterDrop: `<svg viewBox="0 0 42 42"><defs><linearGradient id="abWaterG" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0%" stop-color="#f0f9ff"/><stop offset="40%" stop-color="#0ea5e9"/><stop offset="100%" stop-color="#075985"/></linearGradient></defs><path d="M21 3 C21 3 6.5 19 6.5 26.5 A14.5 14.5 0 0 0 35.5 26.5 C35.5 19 21 3 21 3 Z" fill="url(#abWaterG)" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
    oilDrop: `<svg viewBox="0 0 42 42"><defs><linearGradient id="abOilG" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0%" stop-color="#a8a29e"/><stop offset="42%" stop-color="#292524"/><stop offset="100%" stop-color="#09090b"/></linearGradient></defs><path d="M21 3 C21 3 7 19 7 26.5 A14 14 0 0 0 35 26.5 C35 19 21 3 21 3 Z" fill="url(#abOilG)" stroke="#e7e5e4" stroke-width="2.2" stroke-linejoin="round"/></svg>`,
    warehouse: `<svg viewBox="0 0 42 42"><defs><linearGradient id="abBoxG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fcd34d"/><stop offset="50%" stop-color="#d97706"/><stop offset="100%" stop-color="#78350f"/></linearGradient></defs><polygon points="21,4 37,12.5 37,29.5 21,38 5,29.5 5,12.5" fill="url(#abBoxG)" stroke="#fef3c7" stroke-width="2.2" stroke-linejoin="round"/><polyline points="5,12.5 21,21 37,12.5" fill="none" stroke="#fef3c7" stroke-width="2"/><line x1="21" y1="21" x2="21" y2="38" stroke="#fef3c7" stroke-width="2"/></svg>`,
    pop: `<svg viewBox="0 0 30 30"><circle cx="11" cy="10" r="4.5" fill="#fde68a" stroke="#78350f" stroke-width="1.5"/><path d="M3.5 24.5 C3.5 18 18.5 18 18.5 24.5 Z" fill="#f59e0b" stroke="#fef3c7" stroke-width="1.5"/><circle cx="20.5" cy="11.5" r="3.6" fill="#fef08a" stroke="#78350f" stroke-width="1.3"/><path d="M15.5 24.5 C15.5 19.5 26.5 19.5 26.5 24.5 Z" fill="#d97706" stroke="#fef3c7" stroke-width="1.3"/></svg>`,
    worker: `<svg viewBox="0 0 32 32"><rect x="13.5" y="12" width="5" height="16.5" rx="2.2" transform="rotate(-38 16 20)" fill="#d97706" stroke="#451a03" stroke-width="1.4"/><path d="M6 10.5 L15.5 3.5 L21.5 11.5 L12 18.5 Z" fill="#cbd5e1" stroke="#ffffff" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
    happy: `<svg viewBox="0 0 30 30"><circle cx="15" cy="15" r="12" fill="#22c55e" stroke="#f0fdf4" stroke-width="2"/><circle cx="10.8" cy="12" r="1.7" fill="#14532d"/><circle cx="19.2" cy="12" r="1.7" fill="#14532d"/><path d="M9.8 17.5 Q15 22.5 20.2 17.5" fill="none" stroke="#14532d" stroke-width="2.2" stroke-linecap="round"/></svg>`,
    calendar: `<svg viewBox="0 0 30 30"><rect x="4" y="6" width="22" height="19" rx="4.5" fill="#fef3c7" stroke="#92400e" stroke-width="1.8"/><rect x="4" y="6" width="22" height="6.5" rx="3.5" fill="#d97706"/></svg>`
  };

  function getZeroStartState() {
    return { level: 1, xp: 0, xpNext: 100, coins: 0, coinsCap: 5000, water: 0, waterCap: 100, fuel: 0, fuelCap: 100, storage: { wood: 0, brick: 0, food: 0 }, storageCap: 500, population: 0, populationCap: 0, buildersTotal: 0, buildersBusy: 0, satisfaction: 0, taxRate: 0, seasonIndex: 0, buildings: [] };
  }

  function loadZeroLockFlag() { try { zeroStartLocked = localStorage.getItem("abadino_zero_lock_v1") !== "0"; } catch (e) { zeroStartLocked = true; } }
  function saveZeroLockFlag(locked) { zeroStartLocked = Boolean(locked); try { localStorage.setItem("abadino_zero_lock_v1", zeroStartLocked ? "1" : "0"); } catch (e) {} }
  function forceEconomyToZero(st) { if (st && typeof st === "object") Object.assign(st, getZeroStartState()); }
  function getPlacedBuildings() { try { const l = JSON.parse(localStorage.getItem("abadino_placed_buildings_v1") || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function hasVillageStarted(stInput = null) { const st = stInput || getSafeEconomyState(); return !zeroStartLocked && Array.isArray(st.buildings) && st.buildings.length > 0; }
  function getPlayerProvince() { return callbacks?.playerData?.province || ""; }

  function recalcCapsFromBuildings(placed) {
    let popCap = 0, coinsCap = 5000, storageCap = 500, waterCap = 100, buildersTotal = 0;
    const now = Date.now();
    placed.forEach(b => {
      const isBuildingInitial = b.workMode === "build" && b.buildEndAt && b.buildEndAt > now;
      if (b.type === "darol_hokomeh") {
        const spec = DAROL_LEVEL_SPECS[Math.max(0, Math.min(14, (b.level || 1) - 1))];
        coinsCap = spec.coinsCap; storageCap += spec.storageCap - 500; buildersTotal = Math.max(buildersTotal, spec.builders);
      } else if (b.type === "central_plaza") {
        buildersTotal = Math.max(buildersTotal, 1);
      } else if (b.type === "house" && !isBuildingInitial) {
        popCap += HOUSE_LEVEL_SPECS[Math.max(0, Math.min(2, (b.level || 1) - 1))].popCap;
      } else if (b.type === "noble_house" && !isBuildingInitial) {
        popCap += NOBLE_HOUSE_SPECS[Math.max(0, Math.min(2, (b.level || 1) - 1))].popCap;
      } else if (b.type === "warehouse" && !isBuildingInitial) {
        storageCap += WAREHOUSE_SPECS[Math.max(0, Math.min(2, (b.level || 1) - 1))].storageAdd;
      } else if (b.type === "ab_anbar" && !isBuildingInitial) {
        waterCap += AB_ANBAR_SPECS[Math.max(0, Math.min(2, (b.level || 1) - 1))].waterCapAdd;
      }
    });
    return { popCap, coinsCap, storageCap, waterCap, buildersTotal };
  }

  function computeNeighborhoodMetrics(st) {
    const started = hasVillageStarted(st);
    const food = Number((st.storage && st.storage.food) || 0), water = Number(st.water || 0), taxRate = Number(st.taxRate || 0);
    const windcatchers = (st.buildings || []).filter(b => b.type === "windcatcher").length;
    const breadStatus = food >= 20 ? { label: "مطلوب", ok: true, score: 25 } : { label: "ذخیره نشده", ok: false, score: 0 };
    const waterStatus = water >= 20 ? { label: "زلال و کافی", ok: true, score: 25 } : { label: "ذخیره نشده", ok: false, score: 0 };
    const taxStatus = taxRate <= 10 ? { label: `منصفانه (${toFa(taxRate)}٪)`, ok: true, score: 25 } : { label: `سنگین (${toFa(taxRate)}٪)`, ok: false, score: 0 };
    const coolBonus = Math.min(15, windcatchers * 5);
    return { breadStatus, waterStatus, taxStatus, satisfaction: !started ? 0 : Math.min(100, breadStatus.score + waterStatus.score + taxStatus.score + 20 + coolBonus) };
  }

  function unlockProgressAndApplyDelta(delta = {}, forceUnlock = false) {
    const eco = window.ABADINO_ECONOMY, raw = (eco && typeof eco.getState === "function" && eco.getState()) || getZeroStartState();
    const placed = getPlacedBuildings(), caps = recalcCapsFromBuildings(placed);
    const st = Object.assign(getZeroStartState(), raw, { storage: Object.assign({ wood: 0, brick: 0, food: 0 }, raw.storage || {}), buildings: placed, coinsCap: caps.coinsCap, storageCap: caps.storageCap, waterCap: caps.waterCap, populationCap: caps.popCap, buildersTotal: caps.buildersTotal });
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
    const placed = getPlacedBuildings();
    if (placed.length === 0) return getZeroStartState();
    const caps = recalcCapsFromBuildings(placed), now = Date.now();
    const merged = Object.assign(getZeroStartState(), st, { storage: Object.assign({ wood: 0, brick: 0, food: 0 }, st.storage || {}), buildings: placed, coinsCap: caps.coinsCap, storageCap: caps.storageCap, waterCap: caps.waterCap, populationCap: caps.popCap, buildersTotal: caps.buildersTotal, buildersBusy: placed.filter(b => b.buildEndAt && b.buildEndAt > now).length });
    merged.satisfaction = computeNeighborhoodMetrics(merged).satisfaction;
    return merged;
  }

  function purgeAllStoredProgress() {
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
    updateActiveWorkBanner(); renderHUD(getZeroStartState());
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
      localStorage.setItem("abadino_full_save_v1", JSON.stringify({ savedAt: now.toISOString(), savedTimeStr: lastSavedTimeStr, accountKey: activeAccountKey, zeroStartLocked, economy: stateToSave }));
      if (!opts || !opts.skipCloud) {
        if (opts && opts.immediateCloud) {
          window.ABADINO_CLOUD?.saveNow?.(false);
        } else {
          window.ABADINO_CLOUD?.scheduleSave?.(4000);
        }
      }
      return true;
    } catch (e) { return false; }
  }

  function loadLastSaveMeta() { try { const snap = JSON.parse(localStorage.getItem("abadino_full_save_v1") || "null"); if (snap && snap.savedTimeStr) lastSavedTimeStr = snap.savedTimeStr; } catch (e) {} }
  function syncHudVisibilityWithVillageStage() { if (!hudRoot) return; const stage = document.getElementById("stage-village"); hudRoot.style.display = stage && stage.classList.contains("hidden") ? "none" : "block"; }

  function updateActiveWorkBanner() {
    if (!hudRoot) return;
    let banner = hudRoot.querySelector("#ab-work-banner");
    const placed = getPlacedBuildings(), now = Date.now(), active = placed.find(b => b.buildEndAt && b.buildEndAt > now);
    if (!active) { if (banner) banner.classList.add("ab-hidden"); return; }
    if (!banner) {
      banner = document.createElement("div"); banner.id = "ab-work-banner"; banner.className = "ab-ptr";
      banner.style.cssText = "position:fixed;bottom:76px;right:14px;z-index:260;display:flex;align-items:center;gap:8px;padding:8px 11px;border-radius:14px;background:rgba(12,12,16,0.94);border:1.5px solid rgba(250,204,21,0.75);box-shadow:0 8px 20px rgba(0,0,0,0.6);color:#fff8e7;font-size:11px;";
      hudRoot.appendChild(banner);
    }
    const remSec = Math.max(0, (active.buildEndAt - now) / 1000);
    const label = active.workMode === "upgrade" ? `🔨 ارتقای ${active.name} به سطح ${toFa(active.targetLevel)}` : `🔨 در حال ساخت ${active.name}`;
    banner.innerHTML = `<div><div style="font-weight:900;color:#fde68a;">${label}</div><div style="font-size:10px;color:#cbd5e1;">زمان باقی‌مانده: ${formatDuration(remSec)}</div></div><button class="ab-btn-gold" id="ab-work-skip" style="padding:5px 9px;font-size:10px;">⚡ اتمام فوری</button>`;
    banner.classList.remove("ab-hidden");
    banner.querySelector("#ab-work-skip").onclick = () => window.ABADINO_VILLAGE?.finishBuildingWorkNow?.(active.id);
  }

  function onBuildingWorkFinished(bld) {
    if (!bld) return;
    unlockProgressAndApplyDelta({ xp: 30 }, true); updateActiveWorkBanner();
    toast(`🎉 ${bld.name || "سازه"} در سطح ${toFa(bld.level || 1)} تکمیل شد!`);
    if (selectedBuildingId === bld.id) showBuildingActionBar(bld);
    const modalEl = hudRoot?.querySelector("#ab-modal-bg");
    if (modalEl && !modalEl.classList.contains("ab-hidden")) {
      const t = modalEl.querySelector(".ab-modal-title");
      if (t && t.textContent.includes(bld.name || "سازه")) showBuildingInspectCard(bld);
    }
  }

  function onDroughtChange(active) {
    if (active) {
      toast("☀️ خشکسالی آغاز شد! چاه‌ها و رودخانه خشک می‌شوند؛ آب‌انبارها آبادی را نجات می‌دهند.", true);
    } else {
      toast("🌧️ خشکسالی به پایان رسید و آب به چاه‌ها، مزارع و رودخانه بازگشت!");
    }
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
      @keyframes abPopoverInFast { 0% { opacity:0; transform:translateX(-50%) scale(0.95) translateY(-6px); } 100% { opacity:1; transform:translateX(-50%) scale(1) translateY(0); } }
      #stage-village .map-ctrl-btn { width:36px !important; height:36px !important; border-radius:12px !important; font-size:15px !important; font-weight:900 !important; background:rgba(14, 14, 18, 0.9) !important; border:1.5px solid rgba(250, 204, 21, 0.72) !important; box-shadow:0 4px 12px rgba(0,0,0,0.55) !important; touch-action:manipulation !important; }
      .ab-top-center { position:fixed; top:7px; left:50%; transform:translateX(-50%); display:flex; align-items:center; gap:5px; padding:4px 11px; border-radius:14px; background:rgba(10, 10, 14, 0.92); border:1.5px solid rgba(255, 255, 255, 0.18); box-shadow:0 6px 16px rgba(0,0,0,0.55); color:#fff9eb; font-size:10.5px; font-weight:900; white-space:nowrap; z-index:252; }
      .ab-stat-chip { display:flex; align-items:center; gap:3.5px; padding:2px 4px; border-radius:8px; }
      .ab-stat-chip.clickable { cursor:pointer; }
      .ab-stat-chip svg { width:16px; height:16px; }
      .ab-sep { width:1px; height:14px; background:rgba(255,255,255,0.2); }
      .ab-right-stack { position:fixed; top:45px; right:12px; display:flex; flex-direction:column; gap:6px; align-items:flex-start; z-index:250; }
      .ab-clash-bar { position:relative; width:122px; height:21px; background:rgba(12, 12, 16, 0.88); border:1.5px solid rgba(255, 255, 255, 0.22); border-radius:9px; padding:2px; display:flex; align-items:center; cursor:pointer; }
      .ab-clash-fill { position:relative; height:100%; border-radius:6px; transition:width 0.25s ease; }
      .ab-fill-lvl { background:linear-gradient(180deg, #38bdf8, #0284c7); }
      .ab-fill-coin { background:linear-gradient(180deg, #fde047, #ca8a04); }
      .ab-fill-water { background:linear-gradient(180deg, #67e8f9, #0284c7); }
      .ab-fill-oil { background:linear-gradient(180deg, #a8a29e, #292524); }
      .ab-fill-storage { background:linear-gradient(180deg, #f59e0b, #92400e); }
      .ab-clash-val { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; padding-right:12px; font-size:10px; font-weight:900; color:#fff; text-shadow:0 1.5px 2px #000; z-index:2; }
      .ab-clash-ico { position:absolute; right:-10px; top:50%; transform:translateY(-50%); width:25px; height:25px; z-index:3; }
      .ab-drawer-corner { position:fixed; top:0; left:0; z-index:265; direction:ltr; display:flex; flex-direction:column; align-items:flex-start; transform:translate3d(0, calc(-100% + 24px), 0); transition:transform 0.3s cubic-bezier(0.16, 1, 0.3, 1); will-change:transform; }
      .ab-drawer-corner.open { transform:translate3d(0, 0, 0); }
      .ab-drawer-panel { direction:rtl; position:relative; width:232px; display:flex; flex-direction:column; gap:6px; padding:10px 10px 11px; background:rgba(14, 14, 18, 0.94); border:1.8px solid rgba(250, 204, 21, 0.72); border-top:none; border-left:none; border-radius:0 0 18px 0; box-shadow:0 14px 30px rgba(0, 0, 0, 0.72); max-height:84vh; overflow-y:auto; }
      .ab-drawer-header { display:flex; align-items:center; justify-content:space-between; padding:2px 4px 6px; border-bottom:1px solid rgba(250, 204, 21, 0.25); font-size:10.5px; font-weight:900; color:#fde047; }
      .ab-drawer-badge { padding:1px 6px; border-radius:6px; background:rgba(56, 189, 248, 0.18); border:1px solid rgba(56, 189, 248, 0.5); color:#7dd3fc; font-size:9px; }
      .ab-drawer-item { position:relative; display:flex; align-items:center; gap:9px; padding:7.5px 10px 7.5px 9px; border-radius:12px; background:rgba(255, 255, 255, 0.08); border:1px solid rgba(255, 255, 255, 0.16); color:#fffbeb; font-family:inherit; cursor:pointer; text-align:right; }
      .ab-drawer-item::before { content:""; position:absolute; top:6px; bottom:6px; right:3px; width:3px; border-radius:999px; background:var(--neon-col, #38bdf8); }
      .ab-di-ico { width:27px; height:27px; flex-shrink:0; display:flex; align-items:center; justify-content:center; border-radius:9px; font-size:14.5px; background:rgba(0,0,0,0.35); }
      .ab-di-txt { display:flex; flex-direction:column; gap:1px; min-width:0; }
      .ab-di-title { font-size:11.2px; font-weight:900; color:#fff8e7; }
      .ab-di-sub { font-size:9.2px; color:#cbd5e1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      .ab-drawer-knob { height:24px; padding:0 9px 1px 8px; display:flex; align-items:center; justify-content:center; gap:4px; background:rgba(14, 14, 18, 0.94); border:1.8px solid rgba(250, 204, 21, 0.8); border-top:none; border-left:none; border-radius:0 0 11px 0; color:#fef08a; font-family:inherit; font-size:10px; font-weight:900; cursor:pointer; }
      .ab-knob-dot { width:5px; height:5px; border-radius:50%; background:#38bdf8; }
      .ab-build-dock { position:fixed; bottom:16px; right:14px; z-index:255; }
      .ab-build-btn { display:flex; align-items:center; gap:8px; padding:10px 15px; border-radius:16px; background:rgba(14, 14, 18, 0.92); border:1.8px solid rgba(250, 204, 21, 0.85); color:#fffbeb; font-family:inherit; cursor:pointer; box-shadow:0 8px 20px rgba(0, 0, 0, 0.6); }
      .ab-build-ico { width:28px; height:28px; border-radius:10px; display:flex; align-items:center; justify-content:center; font-size:16px; background:linear-gradient(180deg, #eab308, #a16207); border:1px solid #fef08a; }
      .ab-build-txt { display:flex; flex-direction:column; align-items:flex-start; line-height:1.2; }
      .ab-build-title { font-size:12.5px; font-weight:900; color:#fde68a; }
      .ab-build-sub { font-size:9.5px; color:#cbd5e1; }
      .ab-action-bar { position:fixed; bottom:14px; left:50%; transform:translateX(-50%); z-index:275; display:flex; flex-direction:column; align-items:center; gap:7px; padding:9px 12px; border-radius:16px; background:rgba(14,14,18,0.95); border:1.6px solid rgba(250,204,21,0.82); box-shadow:0 10px 24px rgba(0,0,0,0.7); width:min(370px, 94vw); }
      .ab-action-btns { display:flex; align-items:center; justify-content:center; gap:6px; flex-wrap:wrap; width:100%; }
      .ab-popover { position:fixed; top:46px; left:50%; transform:translateX(-50%); width:min(320px, 90vw); z-index:270; background:rgba(15, 15, 20, 0.95); border:1.5px solid rgba(250, 204, 21, 0.65); border-radius:18px; padding:12px 14px; color:#fff8e7; animation:abPopoverInFast 0.18s ease-out; }
      .ab-pop-head { display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid rgba(255,255,255,0.14); padding-bottom:6px; margin-bottom:8px; }
      .ab-pop-title { font-size:13.5px; font-weight:900; color:#fde047; }
      .ab-pop-close { width:26px; height:26px; border-radius:8px; border:1px solid rgba(255,255,255,0.25); background:rgba(255,255,255,0.1); color:#fff; cursor:pointer; }
      .ab-pop-row { display:flex; justify-content:space-between; align-items:center; font-size:11.5px; padding:4px 0; border-bottom:1px dashed rgba(255,255,255,0.1); }
      .ab-pop-note { margin-top:7px; font-size:11px; color:#f1f5f9; line-height:1.65; background:rgba(0,0,0,0.3); border:1px solid rgba(255,255,255,0.12); padding:7px 9px; border-radius:11px; }
      .ab-modal-bg { position:fixed; inset:0; background:rgba(6, 8, 12, 0.64); display:flex; align-items:center; justify-content:center; padding:14px; z-index:290; animation:abFadeInFast 0.14s ease-out; }
      .ab-modal-box { width:100%; max-width:460px; max-height:86vh; overflow-y:auto; -webkit-overflow-scrolling:touch; background:rgba(16, 16, 22, 0.96); border:1.6px solid rgba(250, 204, 21, 0.62); border-radius:20px; padding:14px 16px; color:#fdf5e6; box-shadow:0 18px 42px rgba(0,0,0,0.75); animation:abPopInFast 0.16s ease-out; }
      .ab-modal-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; border-bottom:1px solid rgba(255,255,255,0.15); padding-bottom:9px; }
      .ab-modal-title { font-size:14.5px; font-weight:900; color:#ffd97d; margin:0; }
      .ab-close-x { width:32px; height:32px; border-radius:10px; border:1px solid rgba(255,255,255,0.25); background:rgba(255,255,255,0.1); color:#fff8e7; cursor:pointer; font-size:15px; font-weight:900; }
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
      .ab-sel-dock { position:fixed; bottom:14px; left:50%; transform:translateX(-50%); z-index:275; display:flex; flex-direction:column; align-items:center; gap:7px; pointer-events:auto; animation:abPopInFast 0.16s ease-out; }
      .ab-sel-title { padding:4px 14px; border-radius:12px; background:linear-gradient(180deg, rgba(24,22,28,0.96), rgba(14,13,18,0.96)); border:1.5px solid rgba(250,204,21,0.85); color:#fef08a; font-size:12px; font-weight:900; text-shadow:0 1.5px 3px #000; box-shadow:0 6px 16px rgba(0,0,0,0.65); white-space:nowrap; }
      .ab-sel-row { display:flex; align-items:flex-end; justify-content:center; gap:8px; flex-wrap:wrap; max-width:94vw; }
      .ab-sq-btn { position:relative; width:64px; height:64px; border-radius:14px; background:linear-gradient(180deg, #2a2622, #171514); border:2px solid rgba(250,204,21,0.75); box-shadow:0 6px 16px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.18); display:flex; flex-direction:column; align-items:center; justify-content:center; gap:3px; color:#fff8e7; font-family:inherit; cursor:pointer; padding:4px; }
      .ab-sq-btn.info-btn { border-color:#38bdf8; background:linear-gradient(180deg, #163242, #0d1d28); }
      .ab-sq-btn.up-btn { border-color:#facc15; background:linear-gradient(180deg, #3b2d14, #1f170a); }
      .ab-sq-btn.danger-btn { border-color:#f87171; background:linear-gradient(180deg, #3f1515, #210b0b); }
      .ab-sq-btn.disabled { opacity:0.55; filter:grayscale(0.5); }
      .ab-sq-ico { font-size:22px; line-height:1; }
      .ab-sq-lbl { font-size:10px; font-weight:900; color:#fef3c7; }
      .ab-sq-cost { position:absolute; top:-8px; left:50%; transform:translateX(-50%); padding:1px 6px; border-radius:7px; background:#0f172a; border:1px solid #facc15; color:#fde047; font-size:9px; font-weight:900; white-space:nowrap; }
      .ab-sq-cost.lack { border-color:#f87171; color:#fca5a5; }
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
      .ab-toast { position:fixed; top:48px; left:50%; transform:translateX(-50%); z-index:300; padding:6px 14px; border-radius:11px; background:rgba(20,83,45,0.96); border:1px solid #4ade80; color:#fff; font-size:11.5px; font-weight:800; max-width:92vw; text-align:center; }
      .ab-toast.err { background:rgba(127,29,29,0.96); border-color:#f87171; }
    `;
    document.head.appendChild(styleEl);
  }

  function toast(msg, isError = false) {
    if (!toastEl) return;
    toastEl.textContent = msg; toastEl.className = "ab-toast ab-ptr" + (isError ? " err" : "");
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { if (toastEl) toastEl.classList.add("ab-hidden"); }, 2900);
  }

  function renderNotStartedBox(icon, title, sub) { return `<div class="ab-lock-box"><div class="lb-ico">${icon}</div><div class="lb-title">${title}</div><div class="lb-sub">${sub}</div></div>`; }
  function syncDrawer() { const c = hudRoot?.querySelector("#ab-drawer-corner"), a = hudRoot?.querySelector("#ab-drawer-arrow"); if (c && a) { c.classList.toggle("open", isDrawerOpen); a.textContent = isDrawerOpen ? "▲" : "▼"; } }
  function closePopover() { activePopover = null; popoverEl?.classList.add("ab-hidden"); }

  function openStatPopover(kind) {
    if (!popoverEl) return;
    if (activePopover === kind) { closePopover(); return; }
    activePopover = kind;
    const st = getSafeEconomyState(), metrics = computeNeighborhoodMetrics(st);
    const hiredTotal = window.ABADINO_WORKFORCE?.getAllHired ? window.ABADINO_WORKFORCE.getAllHired().length : 0;
    let title = "", body = "";
    if (kind === "pop") { title = "👥 وضعیت جمعیت آبادی"; body = `<div class="ab-pop-row"><span>جمعیت فعلی</span><strong>${toFa(st.population)} نفر</strong></div><div class="ab-pop-row"><span>ظرفیت کل سکونت</span><strong>${toFa(st.populationCap)} نفر</strong></div><div class="ab-pop-row"><span>نیروهای استخدام‌شده</span><strong>${toFa(hiredTotal)} نفر</strong></div>`; }
    else if (kind === "worker") { title = "🔨 وضعیت کارگران و بناها"; body = `<div class="ab-pop-row"><span>آماده به کار</span><strong>${toFa(Math.max(0, st.buildersTotal - st.buildersBusy))} نفر</strong></div><div class="ab-pop-row"><span>کل بناها</span><strong>${toFa(st.buildersTotal)} نفر</strong></div><div class="ab-pop-row"><span>کارگران استخدامی سازه‌ها</span><strong>${toFa(hiredTotal)} نفر</strong></div>`; }
    else { title = `😊 رضایت مردم (${toFa(metrics.satisfaction)}٪)`; body = `<div class="ab-pop-row"><span>آذوقه</span><strong>${metrics.breadStatus.label}</strong></div><div class="ab-pop-row"><span>آب</span><strong>${metrics.waterStatus.label}</strong></div>`; }
    popoverEl.innerHTML = `<div class="ab-pop-head"><span class="ab-pop-title">${title}</span><button class="ab-pop-close" id="ab-pop-x">✕</button></div><div>${body}</div>`;
    popoverEl.querySelector("#ab-pop-x").addEventListener("click", closePopover);
    popoverEl.classList.remove("ab-hidden");
  }

  function openResourceModal(resKey) {
    const st = getSafeEconomyState();
    if (resKey === "storage") { openTreasury(); return; }
    if (resKey === "level") openModal(`⭐ سطح آبادی (${toFa(st.level)})`, `<div class="ab-row-item"><span>تجربه</span><strong>${fmtNum(st.xp)} / ${fmtNum(st.xpNext)}</strong></div>`);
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
    return HOUSE_LEVEL_SPECS;
  }

  function hideBuildingActionBar() {
    selectedBuildingId = null;
    hudRoot?.querySelector("#ab-action-bar")?.classList.add("ab-hidden");
    hudRoot?.querySelector("#ab-build-dock")?.classList.remove("ab-hidden");
    window.ABADINO_VILLAGE?.hideServiceRadiusOverlay?.();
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
    const maxLvl = fresh.type === "darol_hokomeh" ? 15 : 3;
    const lvl = Math.max(1, Math.min(maxLvl, Number(fresh.level) || 1));
    const isWorking = Boolean(fresh.buildEndAt && fresh.buildEndAt > Date.now());
    const specs = !isRoadLike ? getSpecsForType(fresh.type) : null;
    const specNext = specs && lvl < maxLvl ? specs[lvl] : null;
    const st = getSafeEconomyState();
    const hasEnoughCoins = !specNext || (st.coins >= (specNext.reqCoins || 0));

    const fm = window.ABADINO_FARMING;
    const farmInfo = isFarm && fm ? fm.getFarmStageInfo(fresh) : null;
    const cropDef = isFarm && fresh.cropType && fm ? fm.CROPS[fresh.cropType] : null;
    const titleLabel = isRoadLike
      ? `${fresh.name || "راه"}`
      : `${fresh.name || "سازه"} (سطح ${toFa(lvl)})${isFarm && cropDef ? ` • ${cropDef.icon} ${toFa(farmInfo ? farmInfo.pct : 0)}٪` : ""}`;

    let btnsHtml = `<button class="ab-sq-btn info-btn" id="ab-act-info"><span class="ab-sq-ico">ℹ️</span><span class="ab-sq-lbl">اطلاعات</span></button>`;

    if (!isRoadLike) {
      if (isWorking) {
        btnsHtml += `<button class="ab-sq-btn up-btn" id="ab-act-skip"><span class="ab-sq-ico">⚡</span><span class="ab-sq-lbl">اتمام فوری</span></button>`;
      } else if (specNext) {
        btnsHtml += `<button class="ab-sq-btn up-btn" id="ab-act-up"><span class="ab-sq-cost ${hasEnoughCoins ? "" : "lack"}">🪙 ${fmtNum(specNext.reqCoins)}</span><span class="ab-sq-ico">🔨</span><span class="ab-sq-lbl">ارتقا</span></button>`;
      } else {
        btnsHtml += `<button class="ab-sq-btn up-btn disabled" id="ab-act-up"><span class="ab-sq-ico">👑</span><span class="ab-sq-lbl">بالاترین</span></button>`;
      }
    }

    if (isFarm && !isWorking) {
      if (!fresh.hasIrrigation) btnsHtml += `<button class="ab-sq-btn" id="ab-act-irrig"><span class="ab-sq-ico">💧</span><span class="ab-sq-lbl">آبیاری</span></button>`;
      if (!fresh.cropType) btnsHtml += `<button class="ab-sq-btn up-btn" id="ab-act-plant"><span class="ab-sq-ico">🌱</span><span class="ab-sq-lbl">کاشت</span></button>`;
      else if (farmInfo?.stage === "ripe") btnsHtml += `<button class="ab-sq-btn up-btn" id="ab-act-harvest"><span class="ab-sq-ico">🌾</span><span class="ab-sq-lbl">برداشت</span></button>`;
      else if (farmInfo?.stage === "sheaves") btnsHtml += `<button class="ab-sq-btn up-btn" id="ab-act-thresh"><span class="ab-sq-ico">⚙️</span><span class="ab-sq-lbl">خرمنگاه</span></button>`;
    }

    if (!isFixed && !isRoadLike && !isFarm) {
      btnsHtml += `<button class="ab-sq-btn" id="ab-act-move"><span class="ab-sq-ico">📍</span><span class="ab-sq-lbl">جابه‌جایی</span></button>`;
    }
    if (isRoadLike) {
      btnsHtml += `<button class="ab-sq-btn danger-btn" id="ab-act-del-line"><span class="ab-sq-ico">🛣️</span><span class="ab-sq-lbl">حذف مسیر</span></button>`;
    }
    if (!isFixed) {
      btnsHtml += `<button class="ab-sq-btn danger-btn" id="ab-act-del"><span class="ab-sq-ico">🗑️</span><span class="ab-sq-lbl">حذف</span></button>`;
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

  function showPlacementBar(title, isFixed = false, buildSec = 15, isRelocating = false, isRoad = false, isChannel = false, isQanatChannel = false, isDelete = false, isFarmArea = false, isFarmIrrig = false) {
    hideBuildingActionBar();
    let bar = hudRoot.querySelector("#ab-place-bar");
    if (!bar) {
      bar = document.createElement("div"); bar.id = "ab-place-bar"; bar.className = "ab-ptr";
      bar.style.cssText = "position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:280;display:flex;flex-direction:column;align-items:center;gap:7px;padding:10px 14px;border-radius:16px;background:rgba(14,14,18,0.95);border:1.8px solid rgba(250,204,21,0.85);box-shadow:0 12px 26px rgba(0,0,0,0.72);width:min(360px,94vw);";
      hudRoot.appendChild(bar);
    }

    const isLinear = isRoad || isChannel || isQanatChannel || isDelete;
    let hasRoadStart = false;

    const renderBar = () => {
      let lineBtnLabel = "📍 ثبت مبدا";
      if (isFarmArea) {
        lineBtnLabel = hasRoadStart ? "✅ ساخت مزرعه در این محدوده" : "📍 ثبت گوشه اول";
      } else if (hasRoadStart) {
        if (isDelete) lineBtnLabel = "🗑️ حذف تا مقصد";
        else if (isChannel) lineBtnLabel = "💧 جوی تا مقصد";
        else if (isQanatChannel) lineBtnLabel = "⛏️ قنات تا مقصد";
        else lineBtnLabel = "🛣️ ساخت تا مقصد";
      } else if (isDelete) {
        lineBtnLabel = "📍 مبدا حذف";
      }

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
        ? `<div style="font-size:10.5px;color:#cbd5e1;text-align:center;">محل ثابت و متقارن (مدت ساخت: ${formatDuration(buildSec)})</div>`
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
            } else {
              toast(r?.reason || "محدوده یا مسیر نامعتبر است", true);
            }
            renderBar();
          }
        });
      }

      bar.querySelector("#ab-plc-ok")?.addEventListener("click", () => {
        if (!window.ABADINO_VILLAGE?.confirmBuildingPlacement) return;
        const res = window.ABADINO_VILLAGE.confirmBuildingPlacement(buildSec);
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
        toast(res.isRelocating ? `📍 ${title} جابه‌جا شد.` : (buildSec > 0 ? `🔨 کارگران مشغول ساخت ${title} شدند (${formatDuration(buildSec)})` : `✅ ${title} ساخته شد!`));
      });

      bar.querySelector("#ab-plc-cancel").onclick = () => {
        window.ABADINO_VILLAGE?.cancelBuildingPlacement();
        bar.classList.add("ab-hidden"); hudRoot.querySelector("#ab-build-dock")?.classList.remove("ab-hidden");
      };
    };

    bar.classList.remove("ab-hidden"); hudRoot.querySelector("#ab-build-dock")?.classList.add("ab-hidden"); renderBar();
  }

  function buildUnifiedStats(fresh, specNow, specNext) {
    const t = fresh.type, stats = [];
    stats.push({ lbl: "🛡️ استحکام بنا", cur: fmtNum(specNow.hp), delta: specNext && specNext.hp > specNow.hp ? `+${fmtNum(specNext.hp - specNow.hp)}` : "" });
    if (t === "darol_hokomeh") {
      stats.push({ lbl: "🪙 سقف خزانه", cur: fmtNum(specNow.coinsCap), delta: specNext && specNext.coinsCap > specNow.coinsCap ? `+${fmtNum(specNext.coinsCap - specNow.coinsCap)}` : "" });
      stats.push({ lbl: "📦 سقف انبار", cur: fmtNum(specNow.storageCap), delta: specNext && specNext.storageCap > specNow.storageCap ? `+${fmtNum(specNext.storageCap - specNow.storageCap)}` : "" });
      stats.push({ lbl: "🔨 بناهای فعال", cur: `${toFa(specNow.builders)} نفر`, delta: specNext && specNext.builders > specNow.builders ? `+${toFa(specNext.builders - specNow.builders)}` : "" });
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
    window.ABADINO_VILLAGE.requestBuildingPreviewImage(type, level, (url) => {
      if (!url || !el.isConnected) return;
      el.innerHTML = `<img src="${url}" class="${el.dataset.cls || "ab-preview-img"}" alt="${type}">`;
    });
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
    const maxLvl = fresh.type === "darol_hokomeh" ? 15 : 3;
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
        ${!["qanat_mother_well", "qanat_outlet"].includes(fresh.type) ? `<div class="ab-row-item"><span>🛣️ اتصال به راه</span><strong style="color:${connected ? "#4ade80" : "#fca5a5"};">${connected ? "✅ متصل" : "⚠️ نیاز به راه"}</strong></div>` : ""}
        ${["house", "noble_house", "mosque", "darol_hokomeh", "farm"].includes(fresh.type) ? `<div class="ab-row-item"><span>💧 دسترسی آب</span><strong style="color:${hasWater ? "#38bdf8" : "#fca5a5"};">${hasWater ? "✅ تأمین‌شده" : "⚠️ نیاز به آب"}</strong></div>` : ""}
      </div>
      <div style="display:flex;gap:8px;margin-top:8px;">
        ${lvl < maxLvl ? `<button class="ab-btn-gold" id="ab-info-go-up" style="flex:1;">🔨 مشاهده ارتقا به سطح ${toFa(lvl + 1)}</button>` : `<div class="ab-pop-note" style="flex:1;margin:0;text-align:center;color:#fde047;">👑 بالاترین سطح</div>`}
      </div>
    `);

    if (!box) return;
    if (!curImg) hydrateSinglePreview(box.querySelector("#ab-info-thumb"), fresh.type, lvl);
    box.querySelector("#ab-info-go-up")?.addEventListener("click", () => showBuildingUpgradeModal(fresh));
  }

  function showBuildingUpgradeModal(bld) {
    if (!bld) return;
    const fresh = getPlacedBuildings().find(x => x.id === bld.id) || bld;
    const specs = getSpecsForType(fresh.type);
    const maxLvl = fresh.type === "darol_hokomeh" ? 15 : 3;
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
    const hasAllRes = !lackCoins && !lackWood && !lackBrick;

    const stats = buildUnifiedStats(fresh, specNow, specNext);
    const curImg = window.ABADINO_VILLAGE?.getBuildingPreviewImage?.(fresh.type, lvl) || "";
    const nxtImg = window.ABADINO_VILLAGE?.getBuildingPreviewImage?.(fresh.type, nextLvl) || "";

    const box = openModal(`🔨 ارتقای ${fresh.name} (سطح ${toFa(lvl)} ← ${toFa(nextLvl)})`, `
      <div class="ab-prog-wrap"><div class="ab-prog-fill" style="width:${pct}%;"></div></div>
      <div class="ab-split-grid">
        <div class="ab-preview-stage">
          <span class="ab-preview-tag">سطح فعلی (${toFa(lvl)})</span>
          <div id="ab-up-cur-thumb" data-cls="ab-preview-img sm">${curImg ? `<img src="${curImg}" class="ab-preview-img sm">` : `<span style="font-size:34px;">${icon}</span>`}</div>
          <div style="font-size:15px;color:#facc15;font-weight:900;">⬇</div>
          <span class="ab-preview-tag next">نمای سطح ${toFa(nextLvl)}</span>
          <div id="ab-up-nxt-thumb" data-cls="ab-preview-img sm">${nxtImg ? `<img src="${nxtImg}" class="ab-preview-img sm">` : `<span style="font-size:34px;">✨</span>`}</div>
        </div>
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
      </div>
      <div class="ab-up-footer">
        <div class="ab-time-box"><span style="font-size:9.5px;color:#cbd5e1;">⏱️ زمان ارتقا</span><strong style="font-size:11px;color:#fde68a;">${formatDuration(specNext.buildSec)}</strong></div>
        <button class="ab-up-confirm ${hasAllRes ? "" : "lack"}" id="ab-up-do-btn">
          <span>${hasAllRes ? `🔨 ارتقا به سطح ${toFa(nextLvl)}` : "⚠️ منابع کافی نیست"}</span>
          <span style="font-size:10px;opacity:0.9;">🪙 ${fmtNum(needCoins)} • 🪵 ${fmtNum(needWood)} • 🧱 ${fmtNum(needBrick)}</span>
        </button>
      </div>
    `);

    if (!box) return;
    if (!curImg) hydrateSinglePreview(box.querySelector("#ab-up-cur-thumb"), fresh.type, lvl);
    if (!nxtImg) hydrateSinglePreview(box.querySelector("#ab-up-nxt-thumb"), fresh.type, nextLvl);

    box.querySelector("#ab-up-do-btn")?.addEventListener("click", () => {
      if (!hasAllRes) {
        toast("منابع موردنیاز برای ارتقا کافی نیست! موارد قرمز را تأمین کنید.", true);
        return;
      }
      const eco = window.ABADINO_ECONOMY?.getState?.();
      if (eco) {
        eco.coins = Math.max(0, Number(eco.coins || 0) - needCoins);
        eco.storage = eco.storage || { wood: 0, brick: 0, food: 0 };
        eco.storage.wood = Math.max(0, Number(eco.storage.wood || 0) - needWood);
        eco.storage.brick = Math.max(0, Number(eco.storage.brick || 0) - needBrick);
      }
      const updated = window.ABADINO_VILLAGE?.startBuildingUpgrade(fresh.id, nextLvl, specNext.buildSec);
      performFullSave(); updateActiveWorkBanner(); renderHUD(getSafeEconomyState());
      closeModal();
      toast(`🔨 ارتقای ${fresh.name} به سطح ${toFa(nextLvl)} آغاز شد!`);
      if (updated) showBuildingActionBar(updated);
    });
  }

  function hydratePreviewThumbs(container) {
    if (!container || !window.ABADINO_VILLAGE?.requestBuildingPreviewImage) return;
    container.querySelectorAll("[data-preview-type]").forEach(el => {
      const t = el.getAttribute("data-preview-type");
      if (!t) return;
      window.ABADINO_VILLAGE.requestBuildingPreviewImage(t, 1, (url) => {
        if (!url || !el.isConnected) return;
        const img = document.createElement("img");
        img.src = url;
        img.className = "ab-bld-thumb";
        img.alt = t;
        el.replaceWith(img);
      });
    });
  }

  function openBuildModal(cat = "public") {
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
        <button class="ab-tab-btn ${cat === "management" ? "active" : ""}" data-c="management">مدیریتی و خدمات</button>
        <button class="ab-tab-btn ${cat === "defense" ? "active" : ""}" data-c="defense">دفاعی</button>
      </div>
      <div id="ab-build-body"></div>
    `);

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
            <div style="font-size:10px;color:#cbd5e1;">زمین اصلی و کوهپایه</div>
          </div>
          <div class="ab-bld-card" id="ab-build-road-b">
            ${thumbOf("road_big", "🛤️")}
            <div class="ab-bld-name">جاده کاروان‌رو</div>
            <div style="font-size:10px;color:#cbd5e1;">اتصال به رودخانه و قنات</div>
          </div>
          <div class="ab-bld-card" id="ab-build-channel">
            ${thumbOf("water_channel", "💧")}
            <div class="ab-bld-name">جوی آب جاری</div>
            <div style="font-size:10px;color:#7dd3fc;">نیازمند اتصال به رود یا قنات</div>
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
        showPlacementBar("میدان مرکزی", true, PLAZA_LEVEL_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-small-plaza").addEventListener("click", () => {
        if (!hasDarol) { toast("ابتدا میدان مرکزی و دارالحکومه را بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "small_plaza", name: "میدان کوچک", tilesW: 8, tilesD: 8 });
        showPlacementBar("میدان کوچک", false, SMALL_PLAZA_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-road-s").addEventListener("click", () => {
        if (!hasDarol) { toast("ابتدا میدان مرکزی و دارالحکومه را بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "road_small", name: "راه خاکی کوچه", tilesW: 1, tilesD: 1 });
        showPlacementBar("راه خاکی کوچه", false, 0, false, true);
      });
      body.querySelector("#ab-build-road-b").addEventListener("click", () => {
        if (!hasDarol) { toast("ابتدا میدان مرکزی و دارالحکومه را بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "road_big", name: "جاده کاروان‌رو", tilesW: 6, tilesD: 6 });
        showPlacementBar("جاده کاروان‌رو", false, 0, false, true);
      });
      body.querySelector("#ab-build-channel").addEventListener("click", () => {
        if (!hasDarol) { toast("ابتدا میدان مرکزی و دارالحکومه را بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "water_channel", name: "جوی آب جاری", tilesW: 1, tilesD: 1 });
        showPlacementBar("جوی آب جاری", false, 0, false, false, true);
      });
      body.querySelector("#ab-build-road-del").addEventListener("click", () => {
        if (!hasDarol) { toast("ابتدا میدان مرکزی و دارالحکومه را بنا کنید", true); return; }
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
        </div>
      `;
      body.querySelector("#ab-build-windcatcher").addEventListener("click", () => {
        if (!hasDarol) { toast("ابتدا میدان مرکزی و دارالحکومه را بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "windcatcher", name: "بادگیر سنتی", tilesW: 1, tilesD: 1, level: 1 });
        showPlacementBar("بادگیر سنتی", false, WINDCATCHER_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-abanbar").addEventListener("click", () => {
        if (!hasDarol) { toast("ابتدا میدان مرکزی و دارالحکومه را بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "ab_anbar", name: "آب‌انبار سنتی", tilesW: 3, tilesD: 3, level: 1 });
        showPlacementBar("آب‌انبار سنتی", false, AB_ANBAR_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-well").addEventListener("click", () => {
        if (!hasDarol) { toast("ابتدا میدان مرکزی و دارالحکومه را بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "water_well", name: "چاه آب سنتی", tilesW: 1, tilesD: 1, level: 1 });
        showPlacementBar("چاه آب سنتی", false, WELL_LEVEL_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-mother-well").addEventListener("click", () => {
        if (!hasDarol) { toast("ابتدا میدان مرکزی و دارالحکومه را بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "qanat_mother_well", name: "مادرچاه قنات", tilesW: 3, tilesD: 3, level: 1 });
        showPlacementBar("مادرچاه قنات", false, QANAT_MOTHER_WELL_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-qanat-ch").addEventListener("click", () => {
        if (!hasDarol) { toast("ابتدا میدان مرکزی و دارالحکومه را بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "qanat_channel", name: "رشته قنات", tilesW: 1, tilesD: 1 });
        showPlacementBar("رشته قنات", false, 0, false, false, false, true);
      });
      body.querySelector("#ab-build-qanat-out").addEventListener("click", () => {
        if (!hasDarol) { toast("ابتدا میدان مرکزی و دارالحکومه را بنا کنید", true); return; }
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
            <div class="ab-bld-name">انبار آذوقه و مصالح</div>
            <div style="font-size:10px;color:#fde68a;">🪙 ${fmtNum(WAREHOUSE_SPECS[0].reqCoins)} • +${fmtNum(WAREHOUSE_SPECS[0].storageAdd)} ظرفیت</div>
          </div>
        </div>
      `;
      body.querySelector("#ab-build-farm").addEventListener("click", () => {
        if (!hasDarol) { toast("ابتدا میدان مرکزی و دارالحکومه را بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "farm", name: "مزرعه", tilesW: 1, tilesD: 1 });
        showPlacementBar("مزرعه سنتی", false, 0, false, false, false, false, false, true, false);
      });
      body.querySelector("#ab-build-farm-irrig").addEventListener("click", () => {
        if (!hasDarol) { toast("ابتدا میدان مرکزی و دارالحکومه را بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "farm_irrigation", name: "جوی آبیاری", tilesW: 1, tilesD: 1 });
        showPlacementBar("جوی آبیاری مزرعه", false, 0, false, false, false, false, false, false, true);
      });
      body.querySelector("#ab-build-thresh").addEventListener("click", () => {
        if (!hasDarol) { toast("ابتدا میدان مرکزی و دارالحکومه را بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "threshing_floor", name: "خرمنگاه سنتی", tilesW: 2, tilesD: 2, level: 1 });
        showPlacementBar("خرمنگاه سنتی", false, THRESHING_FLOOR_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-warehouse").addEventListener("click", () => {
        if (!hasDarol) { toast("ابتدا میدان مرکزی و دارالحکومه را بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "warehouse", name: "انبار آذوقه و مصالح", tilesW: 3, tilesD: 3, level: 1 });
        showPlacementBar("انبار آذوقه و مصالح", false, WAREHOUSE_SPECS[0].buildSec);
      });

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
            <div class="ab-bld-name">خانه اعیانی</div>
            <div style="font-size:10px;color:${canBuildNoble ? "#fde68a" : "#fca5a5"};">${canBuildNoble ? `🪙 ${fmtNum(NOBLE_HOUSE_SPECS[0].reqCoins)} • 🪵 ${fmtNum(NOBLE_HOUSE_SPECS[0].reqWood)}` : `🔒 نیاز به ${toFa(neededMudForNextNoble)} خانه خشتی (${toFa(mudCount)}/${toFa(neededMudForNextNoble)})`}</div>
          </div>
        </div>
      `;
      body.querySelector("#ab-build-house").addEventListener("click", () => {
        if (!hasDarol) { toast("ابتدا میدان مرکزی و دارالحکومه را بنا کنید", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "house", name: "خانه خشتی", tilesW: 3, tilesD: 3 });
        showPlacementBar("خانه خشتی", false, HOUSE_LEVEL_SPECS[0].buildSec);
      });
      body.querySelector("#ab-build-noble").addEventListener("click", () => {
        if (!hasDarol) { toast("ابتدا میدان مرکزی و دارالحکومه را بنا کنید", true); return; }
        if (!canBuildNoble) {
          toast(`برای ساخت خانه اعیانی بعدی، ابتدا باید حداقل ${toFa(neededMudForNextNoble)} خانه خشتی در آبادی داشته باشید.`, true);
          return;
        }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "noble_house", name: "خانه اعیانی", tilesW: 5, tilesD: 3 });
        showPlacementBar("خانه اعیانی", false, NOBLE_HOUSE_SPECS[0].buildSec);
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
            <div style="font-size:10px;color:#fde68a;">${hasMosque ? "✅ ساخته‌شده" : (hasDarol ? "قرینه دارالحکومه" : "🔒 پس از دارالحکومه")}</div>
          </div>
        </div>
      `;
      const dCard = body.querySelector("#ab-build-darol");
      if (dCard && !hasDarol) dCard.addEventListener("click", () => {
        if (!hasPlaza) { toast("ابتدا میدان مرکزی را از تب «راه‌ها و عمومی» بنا کنید.", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "darol_hokomeh", name: "دارالحکومه", tilesW: 20, tilesD: 20, fixedPosition: true, serviceRadius: 32 });
        showPlacementBar("دارالحکومه", true, DAROL_LEVEL_SPECS[0].buildSec);
      });
      const mCard = body.querySelector("#ab-build-mosque");
      if (mCard && !hasMosque) mCard.addEventListener("click", () => {
        if (!hasDarol) { toast("ابتدا میدان مرکزی و دارالحکومه را بنا کنید.", true); return; }
        closeModal();
        window.ABADINO_VILLAGE?.startBuildingPlacement({ type: "mosque", name: "مسجد جامع", tilesW: 20, tilesD: 20, fixedPosition: true, serviceRadius: 34 });
        showPlacementBar("مسجد جامع", true, MOSQUE_LEVEL_SPECS[0].buildSec);
      });

    } else {
      body.innerHTML = `<div class="ab-lock-box"><div class="lb-ico">🛡️</div><div class="lb-title">در حال آماده‌سازی</div><div class="lb-sub">به‌زودی سازه‌های دفاعی اضافه می‌شوند.</div></div>`;
    }

    hydratePreviewThumbs(body);
    box.querySelectorAll(".ab-tab-btn").forEach(b => b.addEventListener("click", () => openBuildModal(b.dataset.c)));
  }

  function openWorkforceModal(tab = "requests", filterBldId = null) {
    const wf = window.ABADINO_WORKFORCE;
    const st = getSafeEconomyState();
    const started = hasVillageStarted(st);
    const box = openModal("👷 استخدام و نیروی کار", `
      <div class="ab-tabs">
        <button class="ab-tab-btn ${tab === "requests" ? "active" : ""}" data-t="requests">درخواست‌های کدخدا</button>
        <button class="ab-tab-btn ${tab === "applicants" ? "active" : ""}" data-t="applicants">متقاضیان</button>
        <button class="ab-tab-btn ${tab === "hired" ? "active" : ""}" data-t="hired">نیروهای استخدام‌شده</button>
      </div>
      <div id="ab-wf-body"></div>
    `);
    if (!box) return;
    const body = box.querySelector("#ab-wf-body");

    if (!started || !wf) {
      body.innerHTML = renderNotStartedBox("👷", "ابتدا سازه‌های آبادی را بنا کنید", "پس از ساخت مزرعه، خرمنگاه، انبار یا سایر سازه‌ها می‌توانید نیروی کار استخدام کنید.");
    } else if (tab === "requests") {
      const places = wf.getWorkplacesSummary();
      if (!places.length) {
        body.innerHTML = renderNotStartedBox("🏗️", "سازه‌ای برای استخدام آماده نیست", "مزرعه، خرمنگاه، انبار، آب‌انبار، بادگیر یا دارالحکومه بسازید تا فراخوان استخدام صادر کنید.");
      } else {
        body.innerHTML = places.map(p => `
          <div class="ab-row-item" style="flex-direction:column;align-items:stretch;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="color:#fde68a;">${p.def.icon} ${p.building.name} (${p.def.roleTitle})</strong>
              <span style="font-size:10.5px;color:#7dd3fc;">ظرفیت: ${toFa(p.hiredCount)}/${toFa(p.maxSlots)}</span>
            </div>
            <div style="font-size:10px;color:#cbd5e1;">${p.def.desc}</div>
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:4px;">
              <span style="font-size:10px;color:${p.applicantsCount ? "#86efac" : "#94a3b8"};">${p.applicantsCount ? `📢 ${toFa(p.applicantsCount)} نفر اعلام آمادگی کرده‌اند` : (p.openSlots > 0 ? "آماده ثبت درخواست استخدام" : "✅ ظرفیت تکمیل است")}</span>
              <div style="display:flex;gap:5px;">
                ${p.applicantsCount ? `<button class="ab-btn-gold" data-view-apps="${p.building.id}">مشاهده متقاضیان</button>` : ""}
                ${p.openSlots > 0 ? `<button class="ab-btn-dark" data-req-bld="${p.building.id}">${p.hasRequest ? "🔄 فراخوان جدید" : "📢 ثبت درخواست"}</button>` : ""}
              </div>
            </div>
          </div>
        `).join("");

        body.querySelectorAll("button[data-req-bld]").forEach(btn => btn.addEventListener("click", () => {
          const res = wf.issueRecruitmentRequest(btn.dataset.reqBld);
          if (res && res.ok) {
            toast(`📢 فراخوان کدخدا ثبت شد! ${toFa(res.count)} نفر برای همکاری اعلام آمادگی کردند.`);
            openWorkforceModal("applicants", btn.dataset.reqBld);
          } else toast(res?.reason || "خطا در ثبت درخواست", true);
        }));
        body.querySelectorAll("button[data-view-apps]").forEach(btn => btn.addEventListener("click", () => {
          openWorkforceModal("applicants", btn.dataset.viewApps);
        }));
      }
    } else if (tab === "applicants") {
      const apps = wf.getApplicants(filterBldId);
      if (!apps.length) {
        body.innerHTML = renderNotStartedBox("📋", "فعلاً متقاضی ثبت نشده است", "از تب «درخواست‌های کدخدا» برای سازه موردنظرتان درخواست استخدام صادر کنید.");
      } else {
        body.innerHTML = apps.map(a => `
          <div class="ab-crop-card ${a.isSpecialtyMatch ? "excellent" : ""}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
              <strong style="color:#fde68a;font-size:12px;">👤 ${a.name} (${toFa(a.age)} ساله)</strong>
              <span class="ab-badge" style="background:rgba(0,0,0,0.4);color:${a.isSpecialtyMatch ? "#facc15" : "#cbd5e1"};border:1px solid ${a.isSpecialtyMatch ? "#facc15" : "rgba(255,255,255,0.2)"};">${a.specialty} • ${a.skillTier}</span>
            </div>
            <div style="font-size:10px;color:#7dd3fc;margin-bottom:5px;">متقاضی برای: ${a.targetBuildingName} (${a.targetRoleTitle})</div>
            <div class="ab-cost-pills" style="margin-bottom:7px;">
              <span class="ab-cost-pill">💪 قدرت: ${toFa(a.strength)}٪</span>
              <span class="ab-cost-pill">⚡ توانایی: ${toFa(a.workAbility)}٪</span>
              <span class="ab-cost-pill">🪙 دستمزد استخدام: ${fmtNum(a.hireCost)}</span>
              <span class="ab-cost-pill">📅 مزد روزانه: ${fmtNum(a.dailyWage)}</span>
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
    } else {
      const hired = wf.getAllHired();
      if (!hired.length) {
        body.innerHTML = renderNotStartedBox("👥", "هنوز نیرویی استخدام نکرده‌اید", "با استخدام کشاورز و کارگر خرمن‌کوب، برداشت مزارع و خرمن‌کوبی به‌صورت خودکار انجام می‌شود.");
      } else {
        body.innerHTML = hired.map(w => `
          <div class="ab-row-item" style="flex-direction:column;align-items:stretch;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong style="color:#fde68a;">👤 ${w.name} (${toFa(w.age)} ساله)</strong>
              <span style="font-size:10px;color:#4ade80;">● ${w.status}</span>
            </div>
            <div style="font-size:10.5px;color:#cbd5e1;">محل خدمت: <strong>${w.buildingName}</strong> (${w.roleTitle}) • تخصص: ${w.specialty}</div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:4px;">
              <span style="font-size:10px;color:#fde68a;">💪 قدرت ${toFa(w.strength)}٪ • ⚡ توانایی ${toFa(w.workAbility)}٪</span>
              <button class="ab-btn-danger" data-dismiss-id="${w.id}" style="padding:4px 9px;font-size:10px;">مرخص کردن</button>
            </div>
          </div>
        `).join("");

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

    hudRoot.querySelector("#ab-bar-lvl").style.width = `${!started ? 0 : Math.min(100, Math.round((st.xp / Math.max(1, st.xpNext)) * 100))}%`;
    hudRoot.querySelector("#ab-val-lvl").textContent = `سطح ${toFa(started ? (st.level || 1) : 1)}`;
    hudRoot.querySelector("#ab-bar-coin").style.width = `${!started ? 0 : Math.min(100, Math.round((st.coins / Math.max(1, st.coinsCap)) * 100))}%`;
    hudRoot.querySelector("#ab-val-coin").textContent = fmtNum(started ? (st.coins || 0) : 0);
    hudRoot.querySelector("#ab-bar-water").style.width = `${!started ? 0 : Math.min(100, Math.round((st.water / Math.max(1, st.waterCap)) * 100))}%`;
    hudRoot.querySelector("#ab-val-water").textContent = fmtNum(started ? (st.water || 0) : 0);
    hudRoot.querySelector("#ab-bar-oil").style.width = `${!started ? 0 : Math.min(100, Math.round((st.fuel / Math.max(1, st.fuelCap)) * 100))}%`;
    hudRoot.querySelector("#ab-val-oil").textContent = fmtNum(started ? (st.fuel || 0) : 0);

    const storedCrops = window.ABADINO_FARMING?.getTotalStoredCropsCount ? window.ABADINO_FARMING.getTotalStoredCropsCount() : 0;
    const used = !started ? 0 : (st.storage.wood + st.storage.brick + st.storage.food + storedCrops);
    const storagePct = Math.min(100, Math.round((used / Math.max(1, st.storageCap)) * 100));
    hudRoot.querySelector("#ab-bar-storage").style.width = `${storagePct}%`;
    hudRoot.querySelector("#ab-val-storage").textContent = `انبار ${toFa(storagePct)}٪`;

    const freeBuilders = !started ? 0 : Math.max(0, (st.buildersTotal || 0) - (st.buildersBusy || 0));
    hudRoot.querySelector("#ab-st-pop").textContent = `${toFa(st.population || 0)}/${toFa(st.populationCap || 0)}`;
    hudRoot.querySelector("#ab-st-wrk").textContent = `${toFa(freeBuilders)}/${toFa(started ? (st.buildersTotal || 0) : 0)}`;
    hudRoot.querySelector("#ab-st-sat").textContent = `${toFa(metrics.satisfaction)}٪`;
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
          <div class="ab-drawer-header"><span>🏛️ دیوان و فرماندهی</span><span class="ab-drawer-badge">آبادینو</span></div>
          <button class="ab-drawer-item" data-act="workforce" style="--neon-col:#a855f7;"><span class="ab-di-ico">👷</span><span class="ab-di-txt"><span class="ab-di-title">استخدام و نیروی کار</span><span class="ab-di-sub">درخواست کدخدا، متقاضیان و کارگران</span></span></button>
          <button class="ab-drawer-item" data-act="settings" style="--neon-col:#38bdf8;"><span class="ab-di-ico">⚙️</span><span class="ab-di-txt"><span class="ab-di-title">تنظیمات و منو</span><span class="ab-di-sub">ذخیره ابری، آموزش، گزارش و خروج</span></span></button>
          <button class="ab-drawer-item" data-act="divan" style="--neon-col:#facc15;"><span class="ab-di-ico">📜</span><span class="ab-di-txt"><span class="ab-di-title">دیوان کدخدا</span><span class="ab-di-sub">عریضه، محله‌ها و فرمان‌ها</span></span></button>
          <button class="ab-drawer-item" data-act="caravan" style="--neon-col:#fb923c;"><span class="ab-di-ico">🐫</span><span class="ab-di-txt"><span class="ab-di-title">کاروان‌سرا و تجارت</span><span class="ab-di-sub">کاروان‌ها و تجارت محصولات</span></span></button>
          <button class="ab-drawer-item" data-act="villages" style="--neon-col:#4ade80;"><span class="ab-di-ico">🏘️</span><span class="ab-di-txt"><span class="ab-di-title">آبادی‌ها و همسایگان</span><span class="ab-di-sub">فهرست آبادی‌ها</span></span></button>
          <button class="ab-drawer-item" data-act="test_reset" style="--neon-col:#f87171;"><span class="ab-di-ico">🔄</span><span class="ab-di-txt"><span class="ab-di-title">ریست کامل (موقت تست)</span><span class="ab-di-sub">صفر کردن کل آبادی</span></span></button>
        </div>
        <button class="ab-drawer-knob" id="ab-drawer-knob"><span class="ab-knob-dot"></span><span id="ab-drawer-arrow">▼</span></button>
      </div>
      <div class="ab-build-dock ab-ptr" id="ab-build-dock">
        <button class="ab-build-btn" id="ab-btn-build"><span class="ab-build-ico">🏛️</span><span class="ab-build-txt"><span class="ab-build-title">ساخت‌وساز</span><span class="ab-build-sub">فهرست سازه‌ها</span></span></button>
      </div>
      <div class="ab-popover ab-ptr ab-hidden" id="ab-popover"></div>
      <div class="ab-modal-bg ab-ptr ab-hidden" id="ab-modal-bg"><div class="ab-modal-box" id="ab-modal-box"></div></div>
      <div class="ab-toast ab-ptr ab-hidden" id="ab-toast"></div>
    `;

    document.body.appendChild(hudRoot);
    const modalEl = hudRoot.querySelector("#ab-modal-bg");
    popoverEl = hudRoot.querySelector("#ab-popover"); toastEl = hudRoot.querySelector("#ab-toast");
    syncHudVisibilityWithVillageStage(); syncDrawer();

    hudRoot.querySelector("#ab-chip-pop").addEventListener("click", () => openStatPopover("pop"));
    hudRoot.querySelector("#ab-chip-wrk").addEventListener("click", () => openStatPopover("worker"));
    hudRoot.querySelector("#ab-chip-sat").addEventListener("click", () => openStatPopover("happy"));
    hudRoot.querySelector("#ab-btn-build").addEventListener("click", () => openBuildModal("public"));
    hudRoot.querySelectorAll(".ab-clash-bar").forEach(bar => bar.addEventListener("click", () => openResourceModal(bar.dataset.res)));
    hudRoot.querySelector("#ab-drawer-knob").addEventListener("click", () => { closePopover(); isDrawerOpen = !isDrawerOpen; syncDrawer(); });
    hudRoot.querySelectorAll(".ab-drawer-item").forEach(btn => btn.addEventListener("click", () => {
      isDrawerOpen = false; syncDrawer();
      const act = btn.dataset.act;
      if (act === "workforce") openWorkforceModal("requests");
      else if (act === "settings") openQuickMenu();
      else if (act === "divan") openDivanModal("petitions");
      else if (act === "caravan") openCaravanModal("bazaar");
      else if (act === "villages") openVillagesModal();
      else if (act === "test_reset") confirmTestReset();
    }));

    modalEl.addEventListener("click", e => { if (e.target === modalEl && !isModalLocked) closeModal(); });
    clearInterval(visibilitySyncTimer); visibilitySyncTimer = setInterval(syncHudVisibilityWithVillageStage, 650);
    clearInterval(workTimerInterval); workTimerInterval = setInterval(updateActiveWorkBanner, 1000); updateActiveWorkBanner();
    renderHUD(getSafeEconomyState());
    if (!attachEconomyListener()) { clearInterval(fallbackTickTimer); fallbackTickTimer = setInterval(() => { if (attachEconomyListener()) { clearInterval(fallbackTickTimer); fallbackTickTimer = null; } }, 400); }
  }

  function confirmTestReset() {
    const box = openModal("🔄 ریست کامل آبادی", `<div style="font-size:12px;color:#fecaca;margin-bottom:12px;">کل سازه‌ها، مزارع، راه‌ها، نیروها و ذخیره ابری صفر شوند؟</div><div style="display:flex;justify-content:flex-end;gap:8px;"><button class="ab-btn-dark" id="ab-tr-cancel">انصراف</button><button class="ab-btn-danger" id="ab-tr-ok">بله، صفر شود</button></div>`);
    if (!box) return;
    box.querySelector("#ab-tr-cancel").addEventListener("click", closeModal);
    box.querySelector("#ab-tr-ok").addEventListener("click", () => { resetAccountProgress(callbacks.playerData || null); closeModal(); toast("کل آبادی و ذخیره ابری صفر شد!"); });
  }

  function openModal(title, html, locked = false) {
    closePopover(); isModalLocked = locked;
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

  function openTreasury() {
    const st = getSafeEconomyState();
    const fm = window.ABADINO_FARMING;
    const inv = fm?.getCropInventory ? fm.getCropInventory() : {};
    const cropRows = Object.entries(inv)
      .filter(([, amt]) => Number(amt) > 0)
      .map(([cid, amt]) => {
        const c = fm?.CROPS?.[cid];
        return `<div class="ab-row-item"><span>${c ? `${c.icon} ${c.name}` : cid}</span><strong>${fmtNum(amt)} واحد</strong></div>`;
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

  function openDivanModal(tab = "petitions") {
    const st = getSafeEconomyState(), started = hasVillageStarted(st), irDate = getIranianDateInfo(), metrics = computeNeighborhoodMetrics(st);
    const box = openModal("📜 دیوان کدخدا", `<div class="ab-tabs"><button class="ab-tab-btn ${tab === "petitions" ? "active" : ""}" data-t="petitions">عریضه‌ها</button><button class="ab-tab-btn ${tab === "neighborhoods" ? "active" : ""}" data-t="neighborhoods">محله‌ها</button><button class="ab-tab-btn ${tab === "decrees" ? "active" : ""}" data-t="decrees">فرمان و مناسبت</button></div><div id="ab-divan-body"></div>`);
    if (!box) return;
    const body = box.querySelector("#ab-divan-body");
    if (!started) body.innerHTML = renderNotStartedBox("📜", "ابتدا میدان مرکزی و دارالحکومه را بنا کنید", "پس از ساخت سازه‌های اولیه، دیوان فعال می‌شود.");
    else if (tab === "petitions") body.innerHTML = PETITION_TEMPLATES.map(p => `<div class="ab-row-item" style="flex-direction:column;align-items:flex-start;"><strong style="color:#fde047;">${p.author}</strong><div style="font-size:11px;color:#e7dcc8;">${p.text}</div></div>`).join("");
    else if (tab === "neighborhoods") body.innerHTML = `<div class="ab-row-item"><span>🍞 وضعیت نان محله</span><strong style="color:${metrics.breadStatus.ok ? "#4ade80" : "#fca5a5"};">${metrics.breadStatus.label}</strong></div><div class="ab-row-item"><span>💧 وضعیت آب و قنات</span><strong style="color:${metrics.waterStatus.ok ? "#4ade80" : "#fca5a5"};">${metrics.waterStatus.label}</strong></div><div class="ab-row-item"><span>⚖️ فشار مالیاتی</span><strong style="color:${metrics.taxStatus.ok ? "#4ade80" : "#fca5a5"};">${metrics.taxStatus.label}</strong></div><div class="ab-row-item"><span>😊 رضایت کل محله‌ها</span><strong style="color:#fde047;">${toFa(metrics.satisfaction)}٪</strong></div>`;
    else body.innerHTML = `<div class="ab-row-item"><strong>🗓️ ${irDate.formatted} — ${irDate.occasion.title}</strong></div>`;
    box.querySelectorAll(".ab-tab-btn").forEach(b => b.addEventListener("click", () => openDivanModal(b.dataset.t)));
  }

  function openCaravanModal(tab = "bazaar") {
    const st = getSafeEconomyState(), started = hasVillageStarted(st), perms = getCaravanPermissions();
    const box = openModal("🐫 کاروان‌سرا و تجارت", `<div class="ab-tabs"><button class="ab-tab-btn ${tab === "bazaar" ? "active" : ""}" data-t="bazaar">بازارچه و محصولات</button><button class="ab-tab-btn ${tab === "send" ? "active" : ""}" data-t="send">اعزام کاروان</button><button class="ab-tab-btn ${tab === "incoming" ? "active" : ""}" data-t="incoming">در راه</button><button class="ab-tab-btn ${tab === "permissions" ? "active" : ""}" data-t="permissions">مجوز فروش</button></div><div id="ab-cv-body"></div>`);
    if (!box) return;
    const body = box.querySelector("#ab-cv-body");
    if (!started) body.innerHTML = renderNotStartedBox("🐫", "کاروان‌سرا غیرفعال است", "ابتدا میدان مرکزی و دارالحکومه را بنا کنید.");
    else if (tab === "incoming") body.innerHTML = `<div class="ab-pop-note" style="text-align:center;">کاروان‌های تجاری شهرهای دیگر برای خرید محصولات ممتاز اقلیم شما در مسیر هستند.</div>`;
    else if (tab === "send") {
      body.innerHTML = `<select class="ab-select">${REGIONAL_TRADE_CITIES.map(c => `<option>${c.name} — ${c.specialty}</option>`).join("")}</select><select class="ab-select">${CARAVAN_ORDER_OPTIONS.map(o => `<option>${o.label}</option>`).join("")}</select><button class="ab-btn-gold" id="ab-cv-send-btn" style="width:100%;">🐫 اعزام کاروان</button>`;
      body.querySelector("#ab-cv-send-btn")?.addEventListener("click", () => toast("کاروان تجاری در مسیر شهر مقصد اعزام شد."));
    } else if (tab === "bazaar") {
      const fm = window.ABADINO_FARMING;
      const prov = getPlayerProvince();
      const inv = fm?.getCropInventory ? fm.getCropInventory() : {};
      const sellCropsHtml = fm ? Object.entries(inv).filter(([, a]) => Number(a) > 0).map(([cid, amt]) => {
        const c = fm.CROPS[cid];
        if (!c) return "";
        const price = fm.getCaravanTradePrice(cid, prov, "sell");
        const batch = Math.min(10, Number(amt));
        return `<div class="ab-row-item"><span>${c.icon} فروش ${toFa(batch)} ${c.name} (موجودی: ${fmtNum(amt)})</span><button class="ab-btn-gold" data-sell-crop="${cid}" data-sell-amt="${batch}" data-sell-val="${batch * price}">+🪙 ${fmtNum(batch * price)}</button></div>`;
      }).join("") : "";

      const items = [
        { key: "wood", label: "🪵 خرید ۲۰ واحد چوب", cost: 40, amount: 20 },
        { key: "brick", label: "🧱 خرید ۲۰ واحد خشت", cost: 35, amount: 20 },
        { key: "food", label: "🍞 خرید ۲۰ واحد نان", cost: 45, amount: 20 }
      ];
      body.innerHTML = `
        <div class="ab-sec-label">🌾 فروش محصولات کشاورزی به کاروان‌ها</div>
        ${sellCropsHtml || `<div class="ab-pop-note" style="margin-top:0;margin-bottom:8px;">محصول کشاورزی در انبار ندارید. پس از برداشت مزارع و خرمن‌کوبی می‌توانید اینجا به کاروان‌ها بفروشید.</div>`}
        <div class="ab-sec-label">🧱 خرید مصالح و آذوقه</div>
        ${items.map(it => `<div class="ab-row-item"><span>${it.label}</span><button class="ab-btn-gold" data-bkey="${it.key}" data-bcost="${it.cost}" data-bamt="${it.amount}">🪙 ${fmtNum(it.cost)}</button></div>`).join("")}
      `;

      body.querySelectorAll("button[data-sell-crop]").forEach(btn => btn.addEventListener("click", () => {
        const cid = btn.dataset.sellCrop, amt = Number(btn.dataset.sellAmt), val = Number(btn.dataset.sellVal);
        if (fm?.consumeCropFromInventory(cid, amt)) {
          unlockProgressAndApplyDelta({ coins: val, xp: 8 }, true);
          toast(`🐫 ${toFa(amt)} واحد محصول به کاروان فروخته شد (+${fmtNum(val)} سکه)!`);
          openCaravanModal("bazaar");
        }
      }));

      body.querySelectorAll("button[data-bkey]").forEach(btn => btn.addEventListener("click", () => {
        const eco = window.ABADINO_ECONOMY?.getState?.(), cur = getSafeEconomyState(), cost = Number(btn.dataset.bcost), amt = Number(btn.dataset.bamt), key = btn.dataset.bkey;
        if (cur.coins < cost) { toast("سکه کافی ندارید!", true); return; }
        if (eco) { eco.coins = Math.max(0, Number(eco.coins || 0) - cost); eco.storage = eco.storage || { wood: 0, brick: 0, food: 0 }; eco.storage[key] = Number(eco.storage[key] || 0) + amt; }
        performFullSave(); renderHUD(getSafeEconomyState()); toast(`خرید انجام شد (+${fmtNum(amt)} واحد به انبار اضافه شد).`);
      }));
    } else {
      body.innerHTML = `<div class="ab-row-item"><strong>🏕️ اسکان کاروان‌های عبوری</strong><button class="${perms.allowLodgingProfit ? "ab-btn-gold" : "ab-btn-dark"}" id="ab-perm-l">${perms.allowLodgingProfit ? "فعال" : "غیرفعال"}</button></div>`;
      body.querySelector("#ab-perm-l").onclick = () => { perms.allowLodgingProfit = !perms.allowLodgingProfit; saveCaravanPermissions(perms); performFullSave(); openCaravanModal("permissions"); };
    }
    box.querySelectorAll(".ab-tab-btn").forEach(b => b.addEventListener("click", () => openCaravanModal(b.dataset.t)));
  }

  function openVillagesModal() { openModal("🏘️ آبادی‌ها و همسایگان", renderNotStartedBox("🏘️", "هنوز هیچ آبادی دیگری ثبت نشده است", "پس از ورود سایر بازیکنان اینجا نمایش داده می‌شود.")); }

  function openQuickMenu() {
    const cloudSt = window.ABADINO_CLOUD?.getStatus?.() || {};
    const saveSub = cloudSt.isSaving
      ? "☁️ در حال همگام‌سازی ابری..."
      : (cloudSt.isLoggedIn
        ? (cloudSt.lastCloudTimeStr ? `☁️ آخرین ابری: ${toFa(cloudSt.lastCloudTimeStr)}` : "☁️ ذخیره روی گوشی و ابر")
        : (lastSavedTimeStr ? `ذخیره محلی: ${toFa(lastSavedTimeStr)}` : "ذخیره دستی"));

    const box = openModal("⚙️ تنظیمات و منو", `
      <div class="ab-menu-grid">
        <button class="ab-menu-card" id="ab-q-save"><span class="mc-title">💾 ذخیره بازی</span><span class="mc-sub" id="ab-q-save-sub">${saveSub}</span></button>
        <button class="ab-menu-card" id="ab-q-help"><span class="mc-title">📖 آموزش بازی</span><span class="mc-sub">راهنمای شروع آبادی</span></button>
        <button class="ab-menu-card" id="ab-q-bug"><span class="mc-title">🐞 گزارش باگ</span><span class="mc-sub">ارسال و ثبت مشکل</span></button>
        <button class="ab-menu-card danger" id="ab-q-mainmenu"><span class="mc-title">🏠 صفحه اصلی</span><span class="mc-sub">خروج از آبادی</span></button>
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
      } else {
        toast("ذخیره شد.");
      }
      if (hudRoot?.querySelector("#ab-q-save")) openQuickMenu();
    };
    box.querySelector("#ab-q-help").onclick = () => {
      const hBox = openModal("📖 آموزش بازی", `<div class="ab-pop-note" style="margin-top:0;">۱. ابتدا از تب <strong>«راه‌ها و عمومی»</strong>، <strong>میدان مرکزی</strong> و سپس <strong>دارالحکومه</strong> را بنا کنید.<br>۲. از تب <strong>«کشاورزی و آذوقه»</strong>، محدوده مزرعه را با ابعاد دلخواه رسم کنید و محصول سازگار با اقلیم استان خود بکارید.<br>۳. برای آبیاری مزرعه، جوی آب را از رودخانه یا مظهر قنات تا کنار کشتزار بیاورید و سپس <strong>جوی آبیاری</strong> مزرعه را فعال کنید.<br>۴. غلات پس از درو به بافه تبدیل می‌شوند و در <strong>خرمنگاه</strong> کوبیده می‌شوند.<br>۵. از بخش <strong>«استخدام و نیروی کار»</strong> در منوی کشویی بالا، برای مزارع و خرمنگاه نیرو استخدام کنید تا کارها خودکار انجام شوند.</div><button class="ab-btn-dark" id="ab-help-back" style="width:100%;margin-top:8px;">بازگشت به منو</button>`);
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
    window.ABADINO_VILLAGE?.setModalPaused?.(false);
    if (unsubEco) { unsubEco(); unsubEco = null; }
    clearInterval(fallbackTickTimer); clearInterval(visibilitySyncTimer); clearInterval(workTimerInterval);
    if (hudRoot && hudRoot.parentElement) hudRoot.parentElement.removeChild(hudRoot);
    hudRoot = null;
  }

  return {
    init, showFirstTimeWelcome, showBuildingActionBar, hideBuildingActionBar, showBuildingInspectCard, showBuildingUpgradeModal,
    updateAreaPreviewLabel, openCropSelectModal, openWorkforceModal,
    onBuildingWorkFinished, onDroughtChange, showRockClearCard, onRockCleared,
    resetAccountProgress, unlockProgressAndApplyDelta, hasVillageStarted, performFullSave, toast, close
  };
})();
