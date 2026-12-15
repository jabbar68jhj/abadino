/* =========================================================
   آبادینو | رابط کاربری شیشه‌ای مدرن + دارالحکومه ۱۵ سطحی بلندمدت + دکمه ریست تست (village-hud.js)
   - پنجره‌ها و منوهای نیمه‌شفاف شیشه‌ای (Glassmorphism)
   - نمایش عکس واقعی سطح ۱ سازه‌ها در فهرست ساخت‌وساز (فقط نام زیر عکس)
   - ظرفیت‌های بلندمدت ۶ ماهه (تا ۱۵ میلیون سکه و ۵۰۰ هزار انبار در سطح ۱۵)
   - ریست قطعی و کامل + دکمه ریست موقت داخل کشو برای تست
   ========================================================= */

window.ABADINO_VILLAGE_HUD = (() => {
  let hudRoot = null;
  let styleEl = null;
  let modalEl = null;
  let popoverEl = null;
  let toastEl = null;
  let toastTimer = null;
  let unsubEco = null;
  let fallbackTickTimer = null;
  let visibilitySyncTimer = null;
  let divanStreamTimer = null;
  let isDrawerOpen = false;
  let activePopover = null;
  let callbacks = {};
  let lastSavedTimeStr = "";
  let isModalLocked = false;
  let activeAccountKey = null;

  let zeroStartLocked = true;

  const toFa = s => String(s).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);
  const fmtNum = n => toFa(Number(n || 0).toLocaleString("en-US"));

  const STORAGE_KEYS_TO_RESET = [
    "abadino_full_save_v1",
    "abadino_caravans_v1",
    "abadino_caravan_perm_v1",
    "abadino_neighbors_v1",
    "abadino_tutorial_seen_v1",
    "abadino_bug_reports",
    "abadino_economy_v1",
    "abadino_economy_v2",
    "abadino_economy_state",
    "abadino_village_save",
    "abadino_zero_lock_v1",
    "abadino_divan_v1",
    "abadino_placed_buildings_v1"
  ];

  // جدول پیشرفت بلندمدت (۶ ماهه) دارالحکومه از سطح ۱ تا ۱۵
  const DAROL_LEVEL_SPECS = [
    { lvl: 1,  coinsCap: 5000,     storageCap: 500,    hp: 2000,  builders: 2, reqCost: 0,       visual: "بنای اولیه ارگ با حصار خشتی، حیاط سنگ‌فرش صلیبی، ۴ دروازه با بنرهای سردر و ۴ برج پرچم‌دار", feature: "باز شدن دیوان کدخدا، کاروان‌سرا و ۲ بنای اولیه" },
    { lvl: 2,  coinsCap: 15000,    storageCap: 1200,   hp: 3200,  builders: 2, reqCost: 2500,    visual: "آبادانی چهارباغ حیاط و کاشت سروهای کهن در چهار باغچه", feature: "افزایش سقف خزانه و انبار برای شروع ساخت خانه‌ها" },
    { lvl: 3,  coinsCap: 35000,    storageCap: 2500,   hp: 4800,  builders: 2, reqCost: 8000,    visual: "افزودن کنگره‌های دفاعی بر فراز دیوارهای حصار ارگ", feature: "تقویت استحکام دفاعی و باز شدن سفارش‌های جدید کاروان" },
    { lvl: 4,  coinsCap: 75000,    storageCap: 5000,   hp: 6800,  builders: 3, reqCost: 20000,   visual: "کاشی‌کاری فیروزه‌ای بر سردر هر ۴ دروازه", feature: "اضافه شدن بنای سوم (۳ کارگر فعال هم‌زمان)" },
    { lvl: 5,  coinsCap: 150000,   storageCap: 10000,  hp: 9500,  builders: 3, reqCost: 45000,   visual: "ساخت طبقه دوم (تالار شاه‌نشین) با پنجره‌های ارسی نورانی", feature: "افزایش درآمد مالیاتی و اعتبار آبادی در تجارت" },
    { lvl: 6,  coinsCap: 300000,   storageCap: 20000,  hp: 13000, builders: 3, reqCost: 90000,   visual: "افزودن بادگیر سنتی بلند برای تهویه تالار مرکزی", feature: "افزایش رضایت عمومی و ظرفیت ذخیره‌سازی انبار" },
    { lvl: 7,  coinsCap: 550000,   storageCap: 35000,  hp: 17500, builders: 4, reqCost: 180000,  visual: "افروختن مشعل‌های نگهبانی روی ۴ برج گوشه و افزایش ارتفاع برج‌ها", feature: "اضافه شدن بنای چهارم (۴ کارگر فعال هم‌زمان)" },
    { lvl: 8,  coinsCap: 950000,   storageCap: 55000,  hp: 23000, builders: 4, reqCost: 350000,  visual: "برافراشتن گنبد فیروزه‌ای و گلدسته بر فراز عمارت شاه‌نشین", feature: "افزایش چشمگیر شکوه و جذب کاروان‌های راه دور" },
    { lvl: 9,  coinsCap: 1600000,  storageCap: 85000,  hp: 29000, builders: 4, reqCost: 650000,  visual: "تکمیل بادگیر دوقلو و کتیبه فیروزه‌ای حجره‌های دیوانی", feature: "گسترش ظرفیت تجارت کلان و بازارچه محلی" },
    { lvl: 10, coinsCap: 2600000,  storageCap: 130000, hp: 36000, builders: 5, reqCost: 1100000, visual: "تاج طلایی برج‌ها، قاب طلایی بنرهای سردر و افزایش ارتفاع حصار", feature: "اضافه شدن بنای پنجم (۵ کارگر فعال هم‌زمان)" },
    { lvl: 11, coinsCap: 4000000,  storageCap: 185000, hp: 43000, builders: 5, reqCost: 1800000, visual: "نصب فواره حوض هشت‌ضلعی وسط حیاط چهارباغ", feature: "افزایش پایدار رضایت اهالی و رونق محله‌ها" },
    { lvl: 12, coinsCap: 6000000,  storageCap: 250000, hp: 50000, builders: 5, reqCost: 2800000, visual: "زرین شدن ۶ ستون ایوان، کتیبه‌های طلایی و سنگ‌فرش روشن حیاط", feature: "کاهش هزینه‌های تجارت و افزایش ظرفیت خزانه" },
    { lvl: 13, coinsCap: 8500000,  storageCap: 330000, hp: 56000, builders: 6, reqCost: 4200000, visual: "تبدیل گنبد به گنبد زرین و نصب ۴ فانوس طلایی دور حوض", feature: "اضافه شدن بنای ششم (حداکثر ۶ کارگر هم‌زمان)" },
    { lvl: 14, coinsCap: 11500000, storageCap: 410000, hp: 61000, builders: 6, reqCost: 6500000, visual: "کنگره‌های طلایی کل حصار و تزئینات زرین حجره‌های جانبی", feature: "بالاترین سطح امنیت و اعتبار در میان آبادی‌ها" },
    { lvl: 15, coinsCap: 15000000, storageCap: 500000, hp: 65000, builders: 6, reqCost: 9500000, visual: "شکوه نهایی ارگ با هاله طلایی گنبد و سنگ‌فرش مرمر روشن", feature: "تکمیل نهایی ارگ دارالحکومه با حداکثر ظرفیت‌های بازی" }
  ];

  const REGIONAL_TRADE_CITIES = [
    { id: "city_khorasan", name: "نیشابور و خراسان", region: "خراسان", distance: "نزدیک", specialty: "گندم، نان و زعفران", etaMin: 6 },
    { id: "city_sabzevar", name: "سبزوار و جوین", region: "خراسان", distance: "نزدیک", specialty: "گندم، جو و خشت", etaMin: 5 },
    { id: "city_north", name: "رشت و گیلان", region: "شمال", distance: "دور", specialty: "چوب، الوار و ابریشم", etaMin: 12 },
    { id: "city_south_sea", name: "بوشهر و خلیج فارس", region: "کنار دریا", distance: "دور", specialty: "نفت، سوخت و خرما", etaMin: 15 },
    { id: "city_abadan", name: "آبادان و خوزستان", region: "کنار دریا", distance: "دور", specialty: "نفت خام و قیر", etaMin: 14 },
    { id: "city_center", name: "یزد و اصفهان", region: "مرکز", distance: "متوسط", specialty: "خشت، آجر و سفال", etaMin: 10 },
    { id: "city_west", name: "همدان و زاگرس", region: "غرب", distance: "دور", specialty: "سنگ، چرم و پشم", etaMin: 13 }
  ];

  const CARAVAN_ORDER_OPTIONS = [
    { id: "ord_wood_50", label: "سفارش ۵۰ واحد چوب و الوار", cost: 120, bestRegion: "شمال" },
    { id: "ord_wood_100", label: "سفارش ۱۰۰ واحد چوب و الوار", cost: 220, bestRegion: "شمال" },
    { id: "ord_brick_50", label: "سفارش ۵۰ واحد خشت و آجر", cost: 100, bestRegion: "مرکز" },
    { id: "ord_brick_100", label: "سفارش ۱۰۰ واحد خشت و آجر", cost: 190, bestRegion: "مرکز" },
    { id: "ord_food_60", label: "سفارش ۶۰ واحد گندم و نان", cost: 130, bestRegion: "خراسان" },
    { id: "ord_food_120", label: "سفارش ۱۲۰ واحد گندم و نان", cost: 240, bestRegion: "خراسان" },
    { id: "ord_oil_40", label: "سفارش ۴۰ بشکه نفت (از شهرهای کنار دریا)", cost: 160, bestRegion: "کنار دریا" },
    { id: "ord_oil_80", label: "سفارش ۸۰ بشکه نفت (از شهرهای کنار دریا)", cost: 300, bestRegion: "کنار دریا" }
  ];

  const PETITION_TEMPLATES = [
    { id: "pet_baker_bread", author: "🥖 استاد باقر (نانوای محله)", tag: "معیشت و نان", text: "«کدخدا به سلامت باد! تنور محله داغ است؛ اگر ذخیره نان به دست‌کم ۳۰ واحد برسد، خیالتان از بابت نان روزانه اهالی راحت می‌شود.»", reqType: "food", reqAmount: 30, rewardCoins: 80, rewardXp: 25 },
    { id: "pet_well_water", author: "💧 کربلایی یونس (قنات‌دار آبادی)", tag: "آب و قنات", text: "«کدخدا جان، آب زلال ستون زندگی این دره است. اگر ذخیره آب به دست‌کم ۳۰ واحد برسد، کشت‌وکار و باغ‌ها جان تازه‌ای می‌گیرند.»", reqType: "water", reqAmount: 30, rewardCoins: 75, rewardXp: 20 },
    { id: "pet_caravan_chief", author: "🐫 سرکاروان گذرگاه", tag: "تجارت و راه", text: "«درود بر کدخدا! اگر از بخش کاروان‌سرا دست‌کم یک کاروان راه بیندازید، نام آبادی شما در مسیر کاروان‌ها پرآوازه‌تر می‌شود.»", reqType: "caravan", reqAmount: 1, rewardCoins: 95, rewardXp: 30 },
    { id: "pet_teacher_school", author: "📚 ملا صفدر (مکتب‌دار محله)", tag: "علم و فرهنگ", text: "«کدخدا، جوانان آبادی تشنه یادگیری خط، حساب و دانش بومی‌اند. با کمی رونق خزانه، چراغ مکتب و فرهنگ محله روشن‌تر می‌شود.»", reqType: "coins_check", reqAmount: 100, rewardCoins: 60, rewardXp: 35 },
    { id: "pet_lantern_night", author: "🏮 شب‌گرد محله", tag: "امنیت شبانه", text: "«کدخدا به خیر، هنگام غروب وقتی باد از سمت کوه می‌وزد، تامین سوخت روشنایی گذرها برای اهالی دلگرمی می‌آورد.»", reqType: "fuel", reqAmount: 15, rewardCoins: 85, rewardXp: 25 }
  ];

  const IRANIAN_OCCASIONS = [
    { month: 1, day: 1, title: "جشن نوروز باستانی", note: "آغاز سال نو و بهار طبیعت در آبادینو" },
    { month: 1, day: 13, title: "جشن سیزده‌بدر و آشتی با طبیعت", note: "گردهمایی اهالی در دشت و کنار رودخانه" },
    { month: 4, day: 1, title: "جشن تیرگان و آب‌ریزان", note: "نیایش برای باران، آب فراوان و برکت کشتزارها" },
    { month: 7, day: 16, title: "جشن مهرگان", note: "سپاسگزاری از برداشت محصول و پاییز پررونق" },
    { month: 9, day: 30, title: "شب یلدا و بلندترین شب سال", note: "گردهمایی گرم اهالی، شاهنامه‌خوانی و نوید روشنایی" },
    { month: 12, day: 25, title: "اسفندگان و روز زمین و بانوان", note: "احترام به زمین، مادران و تلاشگران آبادی" }
  ];

  function getIranianDateInfo() {
    try {
      const now = new Date();
      const parts = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
        year: "numeric", month: "numeric", day: "numeric", monthName: "long"
      }).formatToParts(now);
      const getPart = type => (parts.find(p => p.type === type) || {}).value || "";
      const toEnNum = str => Number(String(str).replace(/[۰-۹]/g, d => "0123456789"["۰۱۲۳۴۵۶۷۸۹".indexOf(d)]));
      const jy = toEnNum(getPart("year")) || 1405;
      const jm = toEnNum(getPart("month")) || 1;
      const jd = toEnNum(getPart("day")) || 1;
      const monthName = getPart("monthName") || "فروردین";

      let matched = IRANIAN_OCCASIONS.find(o => o.month === jm && Math.abs(o.day - jd) <= 5);
      if (!matched) {
        const upcoming = IRANIAN_OCCASIONS.find(o => o.month > jm || (o.month === jm && o.day >= jd));
        matched = upcoming || IRANIAN_OCCASIONS[0];
      }
      return { jy, jm, jd, monthName, formatted: `${toFa(jd)} ${monthName} ${toFa(jy)}`, occasionKey: `${jy}_${matched.month}_${matched.day}`, occasion: matched };
    } catch (e) {
      return { jy: 1405, jm: 9, jd: 25, monthName: "آذر", formatted: `${toFa(25)} آذر ${toFa(1405)}`, occasionKey: "1405_9_30", occasion: IRANIAN_OCCASIONS[4] };
    }
  }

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
    return {
      level: 1, xp: 0, xpNext: 100, coins: 0, coinsCap: 5000,
      water: 0, waterCap: 100, fuel: 0, fuelCap: 100,
      storage: { wood: 0, brick: 0, food: 0 }, storageCap: 500,
      population: 0, populationCap: 0, buildersTotal: 0, buildersBusy: 0,
      satisfaction: 0, taxRate: 0, seasonIndex: 0, buildings: []
    };
  }

  function loadZeroLockFlag() {
    try { zeroStartLocked = localStorage.getItem("abadino_zero_lock_v1") !== "0"; }
    catch (e) { zeroStartLocked = true; }
  }

  function saveZeroLockFlag(locked) {
    zeroStartLocked = Boolean(locked);
    try { localStorage.setItem("abadino_zero_lock_v1", zeroStartLocked ? "1" : "0"); } catch (e) {}
  }

  function forceEconomyToZero(st) {
    if (!st || typeof st !== "object") return;
    Object.assign(st, getZeroStartState());
  }

  function hasVillageStarted(stInput = null) {
    const st = stInput || getSafeEconomyState();
    return !zeroStartLocked && Array.isArray(st.buildings) && st.buildings.length > 0;
  }

  function getDivanState() {
    try {
      const saved = JSON.parse(localStorage.getItem("abadino_divan_v1") || "null");
      if (saved && Array.isArray(saved.activePetitions)) {
        return Object.assign({
          activePetitions: [], resolvedIds: [], heldOccasions: [],
          lastFeastAt: 0, lastTaxForgiveAt: 0, nextTemplateIndex: 0, lastSpawnAt: 0
        }, saved);
      }
    } catch (e) {}
    return {
      activePetitions: [], resolvedIds: [], heldOccasions: [],
      lastFeastAt: 0, lastTaxForgiveAt: 0, nextTemplateIndex: 0, lastSpawnAt: 0
    };
  }
  function saveDivanState(d) { try { localStorage.setItem("abadino_divan_v1", JSON.stringify(d)); } catch (e) {} }

  function syncDivanPetitionsFlow(st) {
    const d = getDivanState();
    if (!hasVillageStarted(st)) return d;
    const now = Date.now();
    const shouldSpawnInitial = d.activePetitions.length === 0 && d.resolvedIds.length === 0;
    const shouldSpawnNext = d.activePetitions.length < 3 && (now - (d.lastSpawnAt || 0) >= 150000);
    if (shouldSpawnInitial || shouldSpawnNext) {
      for (let i = 0; i < PETITION_TEMPLATES.length; i++) {
        const idx = (d.nextTemplateIndex + i) % PETITION_TEMPLATES.length;
        const tpl = PETITION_TEMPLATES[idx];
        if (!d.activePetitions.some(p => p.id === tpl.id) && !d.resolvedIds.includes(tpl.id)) {
          d.activePetitions.push(Object.assign({}, tpl, { createdAt: now }));
          d.nextTemplateIndex = (idx + 1) % PETITION_TEMPLATES.length;
          d.lastSpawnAt = now;
          saveDivanState(d);
          break;
        }
      }
    }
    return d;
  }

  function computeNeighborhoodMetrics(st) {
    const started = hasVillageStarted(st);
    const food = Number((st.storage && st.storage.food) || 0);
    const water = Number(st.water || 0);
    const fuel = Number(st.fuel || 0);
    const taxRate = Number(st.taxRate || 0);
    const buildings = Array.isArray(st.buildings) ? st.buildings : [];
    const hasCultureOrSchool = buildings.some(b => b.type === "mosque" || b.type === "school" || b.type === "hall");
    const hasSecurity = buildings.some(b => b.type === "watchtower" || b.type === "gate");

    const breadStatus = food >= 20 ? { label: "مطلوب", ok: true, score: 20 } : food > 0 ? { label: "کفاف محدود", ok: true, score: 12 } : { label: "ذخیره نشده", ok: false, score: 0 };
    const waterStatus = water >= 20 ? { label: "زلال و کافی", ok: true, score: 20 } : water > 0 ? { label: "محدود", ok: true, score: 12 } : { label: "ذخیره نشده", ok: false, score: 0 };
    const fuelStatus = fuel >= 15 ? { label: "تامین‌شده", ok: true, score: 15 } : fuel > 0 ? { label: "کم‌مقدار", ok: true, score: 8 } : { label: "ذخیره نشده", ok: false, score: 0 };
    const taxStatus = taxRate <= 10 ? { label: `منصفانه (${toFa(taxRate)}٪)`, ok: true, score: 15 } : taxRate <= 18 ? { label: `متوسط (${toFa(taxRate)}٪)`, ok: true, score: 8 } : { label: `سنگین (${toFa(taxRate)}٪)`, ok: false, score: 0 };
    const cultureStatus = hasCultureOrSchool ? { label: "رونق مکتب و فرهنگ", ok: true, score: 15 } : { label: "در انتظار بنای فرهنگی", ok: false, score: 5 };
    const securityStatus = hasSecurity ? { label: "پایدار و ایمن", ok: true, score: 15 } : { label: "گشت محلی ساده", ok: true, score: 7 };

    const rawSatisfaction = !started ? 0 : Math.min(100, breadStatus.score + waterStatus.score + fuelStatus.score + taxStatus.score + cultureStatus.score + securityStatus.score);
    return { breadStatus, waterStatus, fuelStatus, taxStatus, cultureStatus, securityStatus, satisfaction: rawSatisfaction };
  }

  function unlockProgressAndApplyDelta(delta = {}, forceUnlock = false) {
    const eco = window.ABADINO_ECONOMY;
    const raw = (eco && typeof eco.getState === "function" && eco.getState()) || getZeroStartState();
    const st = Object.assign(getZeroStartState(), raw, {
      storage: Object.assign({ wood: 0, brick: 0, food: 0 }, raw.storage || {}),
      buildings: Array.isArray(raw.buildings) ? raw.buildings : []
    });

    if (!forceUnlock && !hasVillageStarted(st)) return st;
    saveZeroLockFlag(false);

    if (typeof delta.coins === "number") st.coins = Math.max(0, (Number(st.coins) || 0) + delta.coins);
    if (typeof delta.water === "number") st.water = Math.max(0, (Number(st.water) || 0) + delta.water);
    if (typeof delta.fuel === "number") st.fuel = Math.max(0, (Number(st.fuel) || 0) + delta.fuel);
    if (typeof delta.xp === "number") {
      st.xp = Math.max(0, (Number(st.xp) || 0) + delta.xp);
      const nextReq = Math.max(100, Number(st.xpNext) || 100);
      while (st.xp >= nextReq) {
        st.xp -= nextReq;
        st.level = (Number(st.level) || 1) + 1;
      }
    }
    if (typeof delta.population === "number") st.population = Math.max(0, (Number(st.population) || 0) + delta.population);
    if (typeof delta.populationCap === "number") st.populationCap = Math.max(0, (Number(st.populationCap) || 0) + delta.populationCap);
    if (typeof delta.buildersTotal === "number") st.buildersTotal = Math.max(0, (Number(st.buildersTotal) || 0) + delta.buildersTotal);
    if (delta.storage && typeof delta.storage === "object") {
      ["wood", "brick", "food"].forEach(k => {
        if (typeof delta.storage[k] === "number") st.storage[k] = Math.max(0, (Number(st.storage[k]) || 0) + delta.storage[k]);
      });
    }

    st.satisfaction = computeNeighborhoodMetrics(st).satisfaction;
    if (eco && typeof eco.getState === "function" && eco.getState()) Object.assign(eco.getState(), st);
    performFullSave();
    renderHUD(st);
    return st;
  }

  function getSafeEconomyState() {
    if (zeroStartLocked) return getZeroStartState();
    const eco = window.ABADINO_ECONOMY;
    const st = (eco && typeof eco.getState === "function" && eco.getState()) || getZeroStartState();

    let placedFallback = [];
    try {
      const savedPlaced = JSON.parse(localStorage.getItem("abadino_placed_buildings_v1") || "[]");
      if (Array.isArray(savedPlaced)) placedFallback = savedPlaced;
    } catch (e) {}

    const mergedBuildings = (Array.isArray(st.buildings) && st.buildings.length > 0) ? st.buildings : placedFallback;
    const merged = Object.assign(getZeroStartState(), st, {
      storage: Object.assign({ wood: 0, brick: 0, food: 0 }, st.storage || {}),
      buildings: mergedBuildings
    });

    if (merged.buildings.length === 0) return getZeroStartState();
    merged.satisfaction = computeNeighborhoodMetrics(merged).satisfaction;
    return merged;
  }

  function purgeAllStoredProgress() {
    try {
      STORAGE_KEYS_TO_RESET.forEach(k => localStorage.removeItem(k));
      Object.keys(localStorage).forEach(key => {
        if (
          key.startsWith("abadino_eco") ||
          key.startsWith("abadino_economy") ||
          key.startsWith("abadino_save") ||
          key.startsWith("abadino_player_") ||
          key.startsWith("abadino_placed_") ||
          key.startsWith("abadino_divan")
        ) {
          localStorage.removeItem(key);
        }
      });
    } catch (e) {}
  }

  // ریست قطعی و ۱۰۰٪ کامل (حذف دارالحکومه، منابع، کاروان‌ها و دیوان)
  function resetAccountProgress(playerData = null) {
    purgeAllStoredProgress();
    saveZeroLockFlag(true);
    lastSavedTimeStr = "";

    const eco = window.ABADINO_ECONOMY;
    if (eco) {
      if (typeof eco.reset === "function") eco.reset(playerData || {});
      else if (typeof eco.loadForPlayer === "function") eco.loadForPlayer(Object.assign({}, playerData || {}, { isNewAccount: true, reset: true }));
      const st = eco.getState ? eco.getState() : null;
      if (st && typeof st === "object") {
        forceEconomyToZero(st);
        if (typeof eco.save === "function") eco.save();
      }
    }

    if (window.ABADINO_VILLAGE) {
      if (typeof window.ABADINO_VILLAGE.cancelBuildingPlacement === "function") window.ABADINO_VILLAGE.cancelBuildingPlacement();
      if (typeof window.ABADINO_VILLAGE.setBuildings === "function") window.ABADINO_VILLAGE.setBuildings([]);
    }

    const bar = hudRoot && hudRoot.querySelector("#ab-place-bar");
    if (bar) bar.classList.add("ab-hidden");
    const dock = hudRoot && hudRoot.querySelector("#ab-build-dock");
    if (dock) dock.classList.remove("ab-hidden");

    renderHUD(getZeroStartState());
  }

  function getCaravanData() {
    try {
      const saved = JSON.parse(localStorage.getItem("abadino_caravans_v1") || "null");
      if (saved && Array.isArray(saved.incoming)) return saved;
    } catch (e) {}
    return { incoming: [], outgoing: [] };
  }
  function saveCaravanData(data) { try { localStorage.setItem("abadino_caravans_v1", JSON.stringify(data)); } catch (e) {} }

  function getCaravanPermissions() {
    try {
      const saved = JSON.parse(localStorage.getItem("abadino_caravan_perm_v1") || "null");
      if (saved && typeof saved === "object") return saved;
    } catch (e) {}
    return { allowLodgingProfit: true, allowedGoods: {} };
  }
  function saveCaravanPermissions(perms) { try { localStorage.setItem("abadino_caravan_perm_v1", JSON.stringify(perms)); } catch (e) {} }

  function getVillagesData() {
    try {
      const saved = JSON.parse(localStorage.getItem("abadino_neighbors_v1") || "null");
      if (saved && Array.isArray(saved.list)) return saved;
    } catch (e) {}
    return { list: [], chats: {} };
  }

  function performFullSave() {
    try {
      const stateToSave = getSafeEconomyState();
      if (window.ABADINO_ECONOMY && typeof window.ABADINO_ECONOMY.getState === "function" && window.ABADINO_ECONOMY.getState()) {
        if (!hasVillageStarted(stateToSave)) forceEconomyToZero(window.ABADINO_ECONOMY.getState());
        else Object.assign(window.ABADINO_ECONOMY.getState(), stateToSave);
        if (typeof window.ABADINO_ECONOMY.save === "function") window.ABADINO_ECONOMY.save();
      }
      const now = new Date();
      lastSavedTimeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const snapshot = {
        savedAt: now.toISOString(), savedTimeStr: lastSavedTimeStr, accountKey: activeAccountKey,
        zeroStartLocked, economy: stateToSave, caravans: getCaravanData(),
        caravanPerms: getCaravanPermissions(), neighbors: getVillagesData()
      };
      localStorage.setItem("abadino_full_save_v1", JSON.stringify(snapshot));
      return true;
    } catch (e) { return false; }
  }

  function loadLastSaveMeta() {
    try {
      const snap = JSON.parse(localStorage.getItem("abadino_full_save_v1") || "null");
      if (snap && snap.savedTimeStr) lastSavedTimeStr = snap.savedTimeStr;
    } catch (e) {}
  }

  function syncHudVisibilityWithVillageStage() {
    if (!hudRoot) return;
    const stage = document.getElementById("stage-village");
    if (!stage) { hudRoot.style.display = "block"; return; }
    hudRoot.style.display = stage.classList.contains("hidden") ? "none" : "block";
  }

  function injectStyles() {
    if (styleEl) return;
    styleEl = document.createElement("style");
    styleEl.id = "abadino-hud-styles";
    styleEl.textContent = `
      #ab-hud-root { position:fixed; inset:0; z-index:250; pointer-events:none; font-family:Vazirmatn,sans-serif; direction:rtl; user-select:none; }
      #ab-hud-root * { box-sizing:border-box; }
      .ab-ptr { pointer-events:auto; }
      .ab-hidden { display:none !important; }
      @keyframes abFadeInSlow { from { opacity:0; } to { opacity:1; } }
      @keyframes abPopInSlow { 0% { opacity:0; transform:scale(0.88) translateY(18px); } 100% { opacity:1; transform:scale(1) translateY(0); } }
      @keyframes abPopoverInSlow { 0% { opacity:0; transform:translateX(-50%) scale(0.9) translateY(-10px); } 100% { opacity:1; transform:translateX(-50%) scale(1) translateY(0); } }

      #stage-village .map-ctrl-btn { width:36px !important; height:36px !important; border-radius:12px !important; font-size:15px !important; font-weight:900 !important; background:rgba(28, 22, 18, 0.72) !important; backdrop-filter:blur(8px) !important; border:1.8px solid rgba(250, 204, 21, 0.7) !important; box-shadow:0 6px 14px rgba(0,0,0,0.6) !important; transition:transform 0.12s ease !important; }
      #stage-village .map-ctrl-btn:active { transform:scale(0.91) !important; }

      .ab-top-center { position:fixed; top:7px; left:50%; transform:translateX(-50%); display:flex; align-items:center; gap:5px; padding:4px 11px; border-radius:14px; background:rgba(24, 18, 14, 0.72); backdrop-filter:blur(10px); border:1.5px solid rgba(250, 204, 21, 0.65); box-shadow:0 8px 22px rgba(0,0,0,0.55); color:#fff9eb; font-size:10.5px; font-weight:900; white-space:nowrap; z-index:252; }
      .ab-stat-chip { display:flex; align-items:center; gap:3.5px; padding:2px 4px; border-radius:8px; transition:background 0.15s ease, transform 0.12s ease; }
      .ab-stat-chip.clickable { cursor:pointer; }
      .ab-stat-chip.clickable:active { background:rgba(255,235,170,0.2); transform:scale(0.95); }
      .ab-stat-chip svg { width:16px; height:16px; filter:drop-shadow(0 2px 2px rgba(0,0,0,0.75)); }
      .ab-sep { width:1.5px; height:14px; background:linear-gradient(180deg, transparent, rgba(245,185,66,0.55), transparent); }

      .ab-right-stack { position:fixed; top:45px; right:12px; display:flex; flex-direction:column; gap:6px; align-items:flex-start; z-index:250; }
      .ab-clash-bar { position:relative; width:122px; height:21px; background:rgba(16, 12, 10, 0.72); backdrop-filter:blur(6px); border:1.8px solid rgba(217, 165, 86, 0.65); border-radius:9px; box-shadow:0 5px 12px rgba(0,0,0,0.62); padding:2px; display:flex; align-items:center; cursor:pointer; transition:transform 0.12s ease, border-color 0.15s ease; }
      .ab-clash-bar:active { transform:scale(0.95); border-color:#fde047; }
      .ab-clash-fill { position:relative; height:100%; border-radius:6px; transition:width 0.3s ease; }
      .ab-clash-fill::after { content:""; position:absolute; top:1px; left:2px; right:2px; height:48%; border-radius:4px; background:linear-gradient(180deg, rgba(255,255,255,0.68), rgba(255,255,255,0.06)); }
      .ab-fill-lvl { background:linear-gradient(180deg, #38bdf8, #0284c7); }
      .ab-fill-coin { background:linear-gradient(180deg, #fde047, #ca8a04); }
      .ab-fill-water { background:linear-gradient(180deg, #67e8f9, #0284c7); }
      .ab-fill-oil { background:linear-gradient(180deg, #a8a29e, #292524); }
      .ab-fill-storage { background:linear-gradient(180deg, #f59e0b, #92400e); }
      .ab-clash-val { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; padding-right:12px; font-size:10px; font-weight:900; color:#fff; text-shadow:0 1.5px 2px #000, 0 0 4px #000; z-index:2; }
      .ab-clash-ico { position:absolute; right:-10px; top:50%; transform:translateY(-50%); width:25px; height:25px; z-index:3; filter:drop-shadow(0 3px 4px rgba(0,0,0,0.85)); }

      /* کشوی شیشه‌ای-گرانیتی مدرن */
      .ab-drawer-corner { position:fixed; top:0; left:0; z-index:265; direction:ltr; display:flex; flex-direction:column; align-items:flex-start; transform:translate3d(0, calc(-100% + 24px), 0); transition:transform 0.65s cubic-bezier(0.16, 1, 0.3, 1); will-change:transform; backface-visibility:hidden; }
      .ab-drawer-corner.open { transform:translate3d(0, 0, 0); }
      .ab-drawer-panel { direction:rtl; position:relative; width:228px; display:flex; flex-direction:column; gap:7px; padding:11px 10px 12px; background:rgba(18, 16, 20, 0.76); backdrop-filter:blur(14px); -webkit-backdrop-filter:blur(14px); border:1.8px solid rgba(250, 204, 21, 0.72); border-top:none; border-left:none; border-radius:0 0 18px 0; box-shadow:0 18px 38px rgba(0, 0, 0, 0.78), 0 0 20px rgba(56, 189, 248, 0.18), inset 0 0 0 1px rgba(255, 255, 255, 0.14); }
      .ab-drawer-header { display:flex; align-items:center; justify-content:space-between; padding:2px 4px 6px; border-bottom:1px solid rgba(250, 204, 21, 0.25); font-size:10.5px; font-weight:900; color:#fde047; }
      .ab-drawer-badge { padding:1px 6px; border-radius:6px; background:rgba(56, 189, 248, 0.18); border:1px solid rgba(56, 189, 248, 0.5); color:#7dd3fc; font-size:9px; }
      .ab-drawer-item { position:relative; display:flex; align-items:center; gap:9px; padding:8px 10px 8px 9px; border-radius:12px; background:rgba(255, 255, 255, 0.08); border:1px solid rgba(255, 255, 255, 0.16); color:#fffbeb; font-family:inherit; cursor:pointer; text-align:right; overflow:hidden; transition:transform 0.14s ease, background 0.18s ease; }
      .ab-drawer-item::before { content:""; position:absolute; top:6px; bottom:6px; right:3px; width:3px; border-radius:999px; background:var(--neon-col, #38bdf8); box-shadow:0 0 8px var(--neon-col, #38bdf8); }
      .ab-drawer-item:active { transform:scale(0.96); background:rgba(255, 255, 255, 0.18); }
      .ab-di-ico { width:28px; height:28px; flex-shrink:0; display:flex; align-items:center; justify-content:center; border-radius:9px; font-size:15px; background:rgba(0,0,0,0.35); border:1px solid rgba(255,255,255,0.18); }
      .ab-di-txt { display:flex; flex-direction:column; gap:1px; min-width:0; }
      .ab-di-title { font-size:11.5px; font-weight:900; color:#fff8e7; white-space:nowrap; }
      .ab-di-sub { font-size:9.3px; font-weight:600; color:#cbd5e1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      .ab-drawer-knob { position:relative; margin-left:0; height:24px; padding:0 9px 1px 8px; display:flex; align-items:center; justify-content:center; gap:4px; background:rgba(20, 18, 22, 0.78); backdrop-filter:blur(10px); border:1.8px solid rgba(250, 204, 21, 0.8); border-top:none; border-left:none; border-radius:0 0 11px 0; color:#fef08a; font-family:inherit; font-size:10px; font-weight:900; line-height:1; cursor:pointer; }
      .ab-knob-dot { width:5px; height:5px; border-radius:50%; background:#38bdf8; box-shadow:0 0 6px #38bdf8; }

      .ab-build-dock { position:fixed; bottom:16px; right:14px; z-index:255; }
      .ab-build-btn { display:flex; align-items:center; gap:8px; padding:10px 15px; border-radius:16px; background:rgba(22, 18, 20, 0.76); backdrop-filter:blur(12px); border:1.8px solid rgba(250, 204, 21, 0.85); color:#fffbeb; font-family:inherit; cursor:pointer; box-shadow:0 10px 24px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255,255,255,0.22); transition:transform 0.15s ease; }
      .ab-build-btn:active { transform:scale(0.94); }
      .ab-build-ico { width:28px; height:28px; border-radius:10px; display:flex; align-items:center; justify-content:center; font-size:16px; background:linear-gradient(180deg, #eab308, #a16207); border:1px solid #fef08a; }
      .ab-build-txt { display:flex; flex-direction:column; align-items:flex-start; line-height:1.2; }
      .ab-build-title { font-size:12.5px; font-weight:900; color:#fde68a; }
      .ab-build-sub { font-size:9.5px; color:#cbd5e1; }

      /* پنجره‌ها و پاپ‌آپ‌های شیشه‌ای مدرن (نیمه‌شفاف برای دیده شدن آبادی از پشت) */
      .ab-popover { position:fixed; top:46px; left:50%; transform:translateX(-50%); width:min(320px, 90vw); z-index:270; background:rgba(20, 16, 14, 0.74); backdrop-filter:blur(14px); -webkit-backdrop-filter:blur(14px); border:1.5px solid rgba(250, 204, 21, 0.6); border-radius:18px; padding:12px 14px; color:#fff8e7; box-shadow:0 16px 38px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.2); animation:abPopoverInSlow 0.62s cubic-bezier(0.16, 1, 0.3, 1); }
      .ab-pop-head { display:flex; align-items:center; justify-content:space-between; border-bottom:1px solid rgba(255,255,255,0.14); padding-bottom:6px; margin-bottom:8px; }
      .ab-pop-title { font-size:13.5px; font-weight:900; color:#fde047; display:flex; align-items:center; gap:6px; }
      .ab-pop-close { width:26px; height:26px; border-radius:8px; border:1px solid rgba(255,255,255,0.25); background:rgba(255,255,255,0.1); color:#fff; font-size:13px; font-weight:900; cursor:pointer; }
      .ab-pop-row { display:flex; justify-content:space-between; align-items:center; font-size:11.5px; padding:4px 0; border-bottom:1px dashed rgba(255,255,255,0.1); }
      .ab-pop-row:last-child { border-bottom:none; }
      .ab-tag-pos { color:#86efac; font-weight:800; }
      .ab-tag-neg { color:#fca5a5; font-weight:800; }
      .ab-pop-note { margin-top:7px; font-size:11px; color:#f1f5f9; line-height:1.65; background:rgba(0,0,0,0.28); border:1px solid rgba(255,255,255,0.1); padding:7px 9px; border-radius:11px; }

      .ab-modal-bg { position:fixed; inset:0; background:rgba(6, 8, 12, 0.42); display:flex; align-items:center; justify-content:center; padding:14px; z-index:290; backdrop-filter:blur(3px); animation:abFadeInSlow 0.58s ease; }
      .ab-modal-box { width:100%; max-width:450px; max-height:86vh; overflow-y:auto; background:rgba(20, 17, 16, 0.72); backdrop-filter:blur(16px); -webkit-backdrop-filter:blur(16px); border:1.6px solid rgba(250, 204, 21, 0.58); border-radius:20px; padding:14px 16px; color:#fdf5e6; box-shadow:0 24px 54px rgba(0,0,0,0.7), inset 0 1px 0 rgba(255,255,255,0.22); animation:abPopInSlow 0.68s cubic-bezier(0.16, 1, 0.3, 1); }
      .ab-modal-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; border-bottom:1px solid rgba(255,255,255,0.15); padding-bottom:9px; }
      .ab-modal-title { font-size:15px; font-weight:900; color:#ffd97d; margin:0; text-shadow:0 2px 6px rgba(0,0,0,0.6); }
      .ab-close-x { width:32px; height:32px; border-radius:10px; border:1px solid rgba(255,255,255,0.25); background:rgba(255,255,255,0.1); color:#fff8e7; cursor:pointer; font-size:15px; font-weight:900; display:flex; align-items:center; justify-content:center; }
      .ab-row-item { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:9px 11px; border-radius:13px; background:rgba(255,255,255,0.08); border:1px solid rgba(255,255,255,0.13); margin-bottom:7px; font-size:12px; }
      .ab-sec-label { font-size:11px; font-weight:800; color:#fde047; margin:6px 2px 6px; }
      .ab-tabs { display:flex; gap:5px; margin-bottom:11px; flex-wrap:wrap; }
      .ab-tab-btn { flex:1; min-width:58px; padding:7px 4px; border-radius:11px; border:1px solid rgba(255,255,255,0.18); background:rgba(255,255,255,0.08); color:#e2e8f0; font-family:inherit; font-size:10.5px; font-weight:800; cursor:pointer; }
      .ab-tab-btn.active { background:linear-gradient(180deg, rgba(234,179,8,0.92), rgba(161,98,7,0.92)); color:#fff; border-color:#fef08a; box-shadow:0 4px 12px rgba(234,179,8,0.3); }

      /* کارت سازه با عکس واقعی سطح ۱ */
      .ab-bld-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
      .ab-bld-card { display:flex; flex-direction:column; align-items:center; gap:7px; padding:10px; border-radius:15px; background:rgba(255,255,255,0.08); border:1.5px solid rgba(250,204,21,0.4); cursor:pointer; text-align:center; transition:transform 0.14s ease, background 0.16s ease; }
      .ab-bld-card:active { transform:scale(0.96); background:rgba(255,255,255,0.16); }
      .ab-bld-thumb { width:100%; height:105px; object-fit:contain; border-radius:11px; background:radial-gradient(circle, rgba(250,204,21,0.16), rgba(0,0,0,0.35)); border:1px solid rgba(255,255,255,0.12); }
      .ab-bld-name { font-size:13px; font-weight:900; color:#fde68a; }

      .ab-lock-box { padding:22px 12px; text-align:center; border-radius:14px; background:rgba(0,0,0,0.28); border:1px dashed rgba(250,204,21,0.35); }
      .ab-lock-box .lb-ico { font-size:24px; margin-bottom:6px; }
      .ab-lock-box .lb-title { font-size:12.5px; font-weight:900; color:#fde68a; margin-bottom:5px; }
      .ab-lock-box .lb-sub { font-size:11px; color:#cbd5e1; line-height:1.65; }
      .ab-menu-grid { display:grid; grid-template-columns:1fr 1fr; gap:9px; margin-top:4px; }
      .ab-menu-card { display:flex; flex-direction:column; align-items:flex-start; gap:5px; padding:12px 11px; border-radius:14px; background:rgba(255,255,255,0.09); border:1px solid rgba(255,255,255,0.18); color:#fff9eb; font-family:inherit; cursor:pointer; text-align:right; }
      .ab-menu-card .mc-title { font-size:12.5px; font-weight:900; color:#fde68a; }
      .ab-menu-card .mc-sub { font-size:10px; color:#d6cbb8; line-height:1.45; }
      .ab-menu-card.danger { border-color:rgba(248,113,113,0.48); background:rgba(185,28,28,0.24); }
      .ab-menu-card.danger .mc-title { color:#fecaca; }
      .ab-slider-wrap { display:flex; align-items:center; gap:8px; width:56%; }
      .ab-slider { width:100%; accent-color:#eab308; cursor:pointer; }
      .ab-textarea, .ab-select, .ab-input { width:100%; padding:8px 10px; border-radius:11px; background:rgba(10,8,6,0.65); border:1px solid rgba(250,204,21,0.4); color:#fff8e7; font-family:inherit; font-size:12px; margin-bottom:8px; }
      .ab-btn-gold { padding:7px 12px; border-radius:10px; border:1px solid #fde68a; background:linear-gradient(180deg, #e59a2c, #96520b); color:#fff; font-family:inherit; font-size:11px; font-weight:800; cursor:pointer; box-shadow:0 3px 8px rgba(0,0,0,0.4); }
      .ab-btn-gold:disabled { opacity:0.45; cursor:not-allowed; }
      .ab-btn-dark { padding:7px 12px; border-radius:10px; border:1px solid rgba(255,255,255,0.22); background:rgba(255,255,255,0.1); color:#fde68a; font-family:inherit; font-size:11px; font-weight:800; cursor:pointer; }
      .ab-btn-dark:disabled { opacity:0.45; cursor:not-allowed; }
      .ab-btn-danger { padding:7px 12px; border-radius:10px; border:1px solid #fca5a5; background:linear-gradient(180deg, #dc2626, #991b1b); color:#fff; font-family:inherit; font-size:11px; font-weight:800; cursor:pointer; }
      .ab-toast { position:fixed; top:48px; left:50%; transform:translateX(-50%); z-index:300; padding:6px 14px; border-radius:11px; background:rgba(20,83,45,0.92); backdrop-filter:blur(8px); border:1px solid #4ade80; color:#fff; font-size:11.5px; font-weight:800; box-shadow:0 8px 20px rgba(0,0,0,0.5); }
      .ab-toast.err { background:rgba(127,29,29,0.92); border-color:#f87171; }
    `;
    document.head.appendChild(styleEl);
  }

  function toast(msg, isError = false) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.className = "ab-toast ab-ptr" + (isError ? " err" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { if (toastEl) toastEl.classList.add("ab-hidden"); }, 2700);
  }

  function renderNotStartedBox(icon, title, sub) {
    return `<div class="ab-lock-box"><div class="lb-ico">${icon}</div><div class="lb-title">${title}</div><div class="lb-sub">${sub}</div></div>`;
  }

  function syncDrawer() {
    const corner = hudRoot && hudRoot.querySelector("#ab-drawer-corner");
    const arrow = hudRoot && hudRoot.querySelector("#ab-drawer-arrow");
    if (!corner || !arrow) return;
    corner.classList.toggle("open", isDrawerOpen);
    arrow.textContent = isDrawerOpen ? "▲" : "▼";
  }

  function closePopover() {
    activePopover = null;
    if (popoverEl) popoverEl.classList.add("ab-hidden");
  }

  function openStatPopover(kind) {
    if (!popoverEl) return;
    if (activePopover === kind) { closePopover(); return; }
    activePopover = kind;

    const st = getSafeEconomyState();
    const metrics = computeNeighborhoodMetrics(st);
    const buildings = st.buildings || [];
    let title = "";
    let body = "";

    if (kind === "pop") {
      const houses = buildings.filter(b => b.type === "house").length;
      const freeBeds = Math.max(0, st.populationCap - st.population);
      title = "👥 وضعیت جمعیت آبادی";
      body = `
        <div class="ab-pop-row"><span>جمعیت فعلی</span><strong>${toFa(st.population)} نفر</strong></div>
        <div class="ab-pop-row"><span>ظرفیت کل سکونت</span><strong>${toFa(st.populationCap)} نفر</strong></div>
        <div class="ab-pop-row"><span>تعداد خانه‌های ساخته‌شده</span><strong>${toFa(houses)} خانه</strong></div>
        <div class="ab-pop-row"><span>جای خالی برای مهاجران</span><strong>${toFa(freeBeds)} نفر</strong></div>
      `;
    } else if (kind === "worker") {
      const free = Math.max(0, st.buildersTotal - st.buildersBusy);
      title = "🔨 وضعیت کارگران و بناها";
      body = `
        <div class="ab-pop-row"><span>کارگران آماده به کار</span><strong class="ab-tag-pos">${toFa(free)} نفر</strong></div>
        <div class="ab-pop-row"><span>کارگران مشغول ساخت‌وساز</span><strong>${toFa(st.buildersBusy)} نفر</strong></div>
        <div class="ab-pop-row"><span>کل کارگران آبادی</span><strong>${toFa(st.buildersTotal)} نفر</strong></div>
      `;
    } else if (kind === "happy") {
      title = `😊 رضایت مردم (${toFa(metrics.satisfaction)}٪)`;
      body = `
        <div class="ab-pop-row"><span>🍞 آذوقه و نان</span><strong class="${metrics.breadStatus.ok ? "ab-tag-pos" : ""}">${metrics.breadStatus.label}</strong></div>
        <div class="ab-pop-row"><span>💧 آب زلال</span><strong class="${metrics.waterStatus.ok ? "ab-tag-pos" : ""}">${metrics.waterStatus.label}</strong></div>
        <div class="ab-pop-row"><span>📚 فرهنگ و مکتب</span><strong class="${metrics.cultureStatus.ok ? "ab-tag-pos" : ""}">${metrics.cultureStatus.label}</strong></div>
        <div class="ab-pop-row"><span>⚖️ نرخ مالیات</span><strong class="${metrics.taxStatus.ok ? "ab-tag-pos" : "ab-tag-neg"}">${metrics.taxStatus.label}</strong></div>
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
      openModal(`⭐ سطح آبادی (سطح ${toFa(st.level)})`, `
        <div class="ab-row-item"><span>امتیاز تجربه فعلی</span><strong>${fmtNum(st.xp)} / ${fmtNum(st.xpNext)}</strong></div>
        <div class="ab-row-item"><span>تعداد بناهای فعال</span><strong>${toFa((st.buildings || []).length)} سازه</strong></div>
        <div class="ab-row-item"><span>ظرفیت کارگران</span><strong>${toFa(st.buildersTotal)} بنا</strong></div>
      `);
    } else if (resKey === "coins") {
      const dailyTax = Math.round(st.population * (st.taxRate * 0.45));
      openModal("🪙 خزانه سکه و مالیات", `
        <div class="ab-row-item"><span>موجودی خزانه</span><strong>${fmtNum(st.coins)} / ${fmtNum(st.coinsCap)} سکه</strong></div>
        <div class="ab-row-item"><span>درآمد مالیات روزانه</span><strong class="ab-tag-pos">+${fmtNum(dailyTax)} سکه</strong></div>
        <div style="display:flex;justify-content:flex-end;margin-top:8px;"><button class="ab-btn-gold" id="ab-go-treasury">مدیریت خزانه و مالیات</button></div>
      `).querySelector("#ab-go-treasury").addEventListener("click", openTreasury);
    } else if (resKey === "water") {
      openModal("💧 ذخایر آب زلال", `<div class="ab-row-item"><span>ذخیره فعلی آب</span><strong>${fmtNum(st.water)} / ${fmtNum(st.waterCap)} واحد</strong></div>`);
    } else if (resKey === "oil") {
      openModal("🛢️ ذخایر نفت و سوخت", `<div class="ab-row-item"><span>ذخیره فعلی نفت</span><strong>${fmtNum(st.fuel)} / ${fmtNum(st.fuelCap)} بشکه</strong></div>`);
    }
  }

  function showPlacementBar(title) {
    let bar = hudRoot.querySelector("#ab-place-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "ab-place-bar";
      bar.className = "ab-ptr";
      bar.style.cssText = "position:fixed;bottom:16px;left:50%;transform:translateX(-50%);z-index:280;display:flex;flex-direction:column;align-items:center;gap:7px;padding:10px 14px;border-radius:16px;background:rgba(20,16,14,0.78);backdrop-filter:blur(12px);border:1.8px solid rgba(250,204,21,0.85);box-shadow:0 12px 30px rgba(0,0,0,0.75);width:min(330px,92vw);";
      hudRoot.appendChild(bar);
    }
    bar.innerHTML = `
      <div style="font-size:11px;font-weight:900;color:#fde68a;text-align:center;">📍 جانمایی ${title} (بکشید یا با فلش‌ها دقیق تنظیم کنید)</div>
      <div style="display:flex;align-items:center;justify-content:center;gap:6px;">
        <button class="ab-btn-dark" id="ab-nudge-right" title="یک مربع به راست">➡️</button>
        <button class="ab-btn-dark" id="ab-nudge-up" title="یک مربع به بالا">⬆️</button>
        <button class="ab-btn-dark" id="ab-nudge-down" title="یک مربع به پایین">⬇️</button>
        <button class="ab-btn-dark" id="ab-nudge-left" title="یک مربع به چپ">⬅️</button>
      </div>
      <div style="display:flex;gap:8px;width:100%;">
        <button class="ab-btn-gold" id="ab-plc-ok" style="flex:1;">✅ تأیید ساخت</button>
        <button class="ab-btn-danger" id="ab-plc-cancel" style="flex:1;">✕ انصراف</button>
      </div>
    `;
    bar.classList.remove("ab-hidden");
    const dock = hudRoot.querySelector("#ab-build-dock");
    if (dock) dock.classList.add("ab-hidden");

    bar.querySelector("#ab-nudge-up").onclick = () => window.ABADINO_VILLAGE?.nudgePlacement(0, -1);
    bar.querySelector("#ab-nudge-down").onclick = () => window.ABADINO_VILLAGE?.nudgePlacement(0, 1);
    bar.querySelector("#ab-nudge-left").onclick = () => window.ABADINO_VILLAGE?.nudgePlacement(-1, 0);
    bar.querySelector("#ab-nudge-right").onclick = () => window.ABADINO_VILLAGE?.nudgePlacement(1, 0);

    bar.querySelector("#ab-plc-ok").onclick = () => {
      if (!window.ABADINO_VILLAGE || !window.ABADINO_VILLAGE.confirmBuildingPlacement) return;
      const res = window.ABADINO_VILLAGE.confirmBuildingPlacement();
      if (!res.ok) { toast(res.reason, true); return; }
      bar.classList.add("ab-hidden");
      if (dock) dock.classList.remove("ab-hidden");

      const spec1 = DAROL_LEVEL_SPECS[0];
      const eco = window.ABADINO_ECONOMY;
      if (eco && typeof eco.getState === "function" && eco.getState()) {
        const st = eco.getState();
        st.buildings = Array.isArray(st.buildings) ? st.buildings : [];
        st.buildings.push(res.building);
        st.coinsCap = spec1.coinsCap;
        st.storageCap = spec1.storageCap;
      }
      unlockProgressAndApplyDelta({ buildersTotal: spec1.builders, xp: 30 }, true);
      toast("🏰 دارالحکومه با شکوه بنا شد! برای ارتقا و جزئیات روی آن ضربه بزنید.");
    };

    bar.querySelector("#ab-plc-cancel").onclick = () => {
      if (window.ABADINO_VILLAGE && window.ABADINO_VILLAGE.cancelBuildingPlacement) {
        window.ABADINO_VILLAGE.cancelBuildingPlacement();
      }
      bar.classList.add("ab-hidden");
      if (dock) dock.classList.remove("ab-hidden");
    };
  }

  function showBuildingInspectCard(bld) {
    if (!bld) return;
    const isDarol = bld.type === "darol_hokomeh";
    const maxLvl = isDarol ? 15 : 3;
    const lvl = Math.max(1, Math.min(maxLvl, Number(bld.level) || 1));
    const nextLvl = lvl + 1;

    const specNow = isDarol ? DAROL_LEVEL_SPECS[lvl - 1] : { hp: 300 + (lvl - 1) * 200, coinsCap: 0, storageCap: 0, builders: 0, visual: "", feature: "" };
    const specNext = isDarol && lvl < maxLvl ? DAROL_LEVEL_SPECS[lvl] : null;
    const specMax = isDarol ? DAROL_LEVEL_SPECS[14] : { hp: 700 };

    const makeStatBar = (label, cur, next, max, unit) => {
      const pct = Math.min(100, Math.max(4, Math.round((cur / Math.max(1, max)) * 100)));
      const delta = specNext && next > cur ? ` <span style="color:#4ade80;">(+${fmtNum(next - cur)})</span>` : "";
      return `
        <div style="margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:3px;">
            <span style="color:#e7dcc8;">${label}</span>
            <strong>${fmtNum(cur)} ${unit}${delta}</strong>
          </div>
          <div style="height:8px;border-radius:6px;background:rgba(0,0,0,0.48);border:1px solid rgba(255,255,255,0.16);overflow:hidden;">
            <div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#eab308,#4ade80);border-radius:6px;"></div>
          </div>
        </div>
      `;
    };

    const title = isDarol
      ? `🏰 دارالحکومه (سطح ${toFa(lvl)} از ${toFa(maxLvl)})`
      : `🏛️ ${bld.name || "سازه آبادی"} (سطح ${toFa(lvl)} از ${toFa(maxLvl)})`;

    const box = openModal(title, `
      <div class="ab-pop-note" style="margin-top:0;margin-bottom:10px;">
        <strong>امکانات فعلی:</strong> ${specNow.feature || "سازه فعال در آبادی"}<br>
        <span style="color:#fde68a;">✨ ظاهر سطح فعلی: ${specNow.visual || ""}</span>
      </div>

      ${makeStatBar("🛡️ استحکام ارگ", specNow.hp, specNext ? specNext.hp : specNow.hp, specMax.hp, "")}
      ${isDarol ? makeStatBar("🪙 سقف خزانه سکه", specNow.coinsCap, specNext ? specNext.coinsCap : specNow.coinsCap, specMax.coinsCap, "سکه") : ""}
      ${isDarol ? makeStatBar("📦 سقف انبار کالا", specNow.storageCap, specNext ? specNext.storageCap : specNow.storageCap, specMax.storageCap, "واحد") : ""}
      ${isDarol ? makeStatBar("🔨 ظرفیت کارگران", specNow.builders, specNext ? specNext.builders : specNow.builders, 6, "بنا") : ""}

      ${lvl < maxLvl ? `
        <div class="ab-pop-note" style="margin-bottom:10px;">
          <div style="color:#fde047;font-weight:900;margin-bottom:3px;">⬆️ تغییرات و امکانات سطح ${toFa(nextLvl)}:</div>
          <div>• <strong>تغییر ظاهری:</strong> ${specNext ? specNext.visual : "ارتقای نمای سازه"}</div>
          <div>• <strong>امکانات جدید:</strong> ${specNext ? specNext.feature : "افزایش کارایی سازه"}</div>
          <div style="margin-top:4px;color:#86efac;">حالت تست فعال: ارتقا تا سطح ${toFa(maxLvl)} آزاد است (هزینه نهایی: ${fmtNum(specNext ? specNext.reqCost : 500)} سکه)</div>
        </div>
        <button class="ab-btn-gold" id="ab-insp-upgrade" style="width:100%;margin-bottom:8px;">⬆️ ارتقا به سطح ${toFa(nextLvl)}</button>
      ` : `
        <div class="ab-pop-note" style="margin-bottom:10px;color:#fde047;text-align:center;">
          ✨ این بنا به حداکثر شکوه خود (سطح ${toFa(maxLvl)}) رسیده است!
        </div>
      `}

      ${!isDarol ? `
        <div style="display:flex;gap:8px;">
          <button class="ab-btn-dark" id="ab-insp-move" style="flex:1;">📍 جابه‌جایی</button>
          <button class="ab-btn-danger" id="ab-insp-remove" style="flex:1;">🗑️ برداشتن</button>
        </div>
      ` : `<div style="font-size:10px;color:#cbd5e1;text-align:center;">دارالحکومه مرکز ثابت آبادی است و قابل جابه‌جایی یا حذف نیست.</div>`}
    `);

    const upgBtn = box.querySelector("#ab-insp-upgrade");
    if (upgBtn) {
      upgBtn.addEventListener("click", () => {
        if (window.ABADINO_VILLAGE && window.ABADINO_VILLAGE.upgradeBuildingVisual) {
          window.ABADINO_VILLAGE.upgradeBuildingVisual(bld.id, nextLvl);
        }
        bld.level = nextLvl;
        const eco = window.ABADINO_ECONOMY;
        if (eco && typeof eco.getState === "function" && eco.getState()) {
          const st = eco.getState();
          if (isDarol && specNext) {
            st.coinsCap = specNext.coinsCap;
            st.storageCap = specNext.storageCap;
            st.buildersTotal = specNext.builders;
          }
          const idx = (st.buildings || []).findIndex(x => x.id === bld.id);
          if (idx >= 0) st.buildings[idx].level = nextLvl;
        }
        unlockProgressAndApplyDelta({ xp: 25 }, true);
        toast(`🎉 ${isDarol ? "دارالحکومه" : "سازه"} به سطح ${toFa(nextLvl)} ارتقا یافت!`);
        showBuildingInspectCard(bld);
      });
    }

    const remBtn = box.querySelector("#ab-insp-remove");
    if (remBtn) {
      remBtn.addEventListener("click", () => {
        if (window.ABADINO_VILLAGE && window.ABADINO_VILLAGE.removeBuildingById) {
          window.ABADINO_VILLAGE.removeBuildingById(bld.id);
        }
        closeModal();
        toast("سازه از زمین برداشته شد.");
      });
    }
  }

  function openBuildModal(cat = "management") {
    const st = getSafeEconomyState();
    const hasDarol = (st.buildings || []).some(b => b.type === "darol_hokomeh");

    const box = openModal("🏛️ ساخت‌وساز و عمران", `
      <div class="ab-tabs">
        <button class="ab-tab-btn ${cat === "management" ? "active" : ""}" data-c="management">مدیریتی</button>
        <button class="ab-tab-btn ${cat === "residential" ? "active" : ""}" data-c="residential">مسکونی</button>
        <button class="ab-tab-btn ${cat === "production" ? "active" : ""}" data-c="production">تولیدی</button>
        <button class="ab-tab-btn ${cat === "public" ? "active" : ""}" data-c="public">عمومی</button>
        <button class="ab-tab-btn ${cat === "defense" ? "active" : ""}" data-c="defense">دفاعی</button>
      </div>
      <div id="ab-build-body"></div>
    `);

    const body = box.querySelector("#ab-build-body");
    if (cat === "management") {
      const thumbUrl = window.ABADINO_VILLAGE && typeof window.ABADINO_VILLAGE.getBuildingPreviewImage === "function"
        ? window.ABADINO_VILLAGE.getBuildingPreviewImage("darol_hokomeh", 1)
        : "";

      body.innerHTML = `
        <div class="ab-bld-grid">
          <div class="ab-bld-card" id="ab-build-darol" style="${hasDarol ? "opacity:0.55;pointer-events:none;" : ""}">
            ${thumbUrl
              ? `<img src="${thumbUrl}" alt="دارالحکومه" class="ab-bld-thumb">`
              : `<div class="ab-bld-thumb" style="display:flex;align-items:center;justify-content:center;font-size:40px;">🏰</div>`}
            <div class="ab-bld-name">دارالحکومه</div>
            <div style="font-size:10px;color:#86efac;">${hasDarol ? "✅ ساخته‌شده" : "رایگان (شروع)"}</div>
          </div>
        </div>
      `;
      const card = body.querySelector("#ab-build-darol");
      if (card && !hasDarol) {
        card.addEventListener("click", () => {
          closeModal();
          if (window.ABADINO_VILLAGE && window.ABADINO_VILLAGE.startBuildingPlacement) {
            window.ABADINO_VILLAGE.startBuildingPlacement({ type: "darol_hokomeh", name: "دارالحکومه", tilesW: 12, tilesD: 12 });
            showPlacementBar("دارالحکومه");
          } else {
            toast("موتور سه‌بعدی هنوز آماده نیست", true);
          }
        });
      }
    } else {
      body.innerHTML = `
        <div style="padding:26px 12px;text-align:center;border-radius:14px;background:rgba(0,0,0,0.28);border:1px dashed rgba(245,185,66,0.35);">
          <div style="font-size:26px;margin-bottom:6px;">🏗️</div>
          <div style="font-size:12.5px;font-weight:900;color:#fde68a;margin-bottom:4px;">فهرست سازه‌های این بخش در حال آماده‌سازی است</div>
          <div style="font-size:11px;color:#cbd5e1;line-height:1.6;">به‌زودی سازه‌های سه‌بعدی این دسته یکی‌یکی اضافه می‌شوند.</div>
        </div>
      `;
    }

    box.querySelectorAll(".ab-tab-btn").forEach(b => b.addEventListener("click", () => openBuildModal(b.dataset.c)));
  }

  function renderHUD(stInput) {
    if (!hudRoot) return;
    const raw = Object.assign(getZeroStartState(), stInput || getSafeEconomyState());
    raw.storage = Object.assign({ wood: 0, brick: 0, food: 0 }, raw.storage || {});
    raw.buildings = Array.isArray(raw.buildings) ? raw.buildings : [];

    const started = hasVillageStarted(raw);
    const st = started ? raw : getZeroStartState();
    const metrics = computeNeighborhoodMetrics(st);

    const hasAnyHouse = started && st.buildings.some(b => b.type === "house");
    const effectivePopCap = hasAnyHouse ? Math.max(0, Number(st.populationCap) || 0) : 0;
    const effectivePop = hasAnyHouse ? Math.min(effectivePopCap, Math.max(0, Number(st.population) || 0)) : 0;

    const xpPct = !started ? 0 : Math.min(100, Math.max(0, Math.round(((Number(st.xp) || 0) / Math.max(1, Number(st.xpNext) || 100)) * 100)));
    const coinPct = !started ? 0 : Math.min(100, Math.max(0, Math.round(((Number(st.coins) || 0) / Math.max(1, Number(st.coinsCap) || 5000)) * 100)));
    const waterPct = !started ? 0 : Math.min(100, Math.max(0, Math.round(((Number(st.water) || 0) / Math.max(1, Number(st.waterCap) || 100)) * 100)));
    const fuelPct = !started ? 0 : Math.min(100, Math.max(0, Math.round(((Number(st.fuel) || 0) / Math.max(1, Number(st.fuelCap) || 100)) * 100)));

    const used = !started ? 0 : ((Number(st.storage.wood) || 0) + (Number(st.storage.brick) || 0) + (Number(st.storage.food) || 0));
    const storagePct = Math.min(100, Math.max(0, Math.round((used / Math.max(1, Number(st.storageCap) || 500)) * 100)));

    const seasons = (window.ABADINO_ECONOMY && window.ABADINO_ECONOMY.SEASONS) || [{ name: "بهار" }];
    const season = seasons[st.seasonIndex] || seasons[0];
    const dateStr = (window.ABADINO_ECONOMY && typeof window.ABADINO_ECONOMY.getDateString === "function")
      ? window.ABADINO_ECONOMY.getDateString()
      : "۱ فروردین ۱۲۸۰";

    hudRoot.querySelector("#ab-bar-lvl").style.width = `${xpPct}%`;
    hudRoot.querySelector("#ab-val-lvl").textContent = `سطح ${toFa(started ? (st.level || 1) : 1)}`;
    hudRoot.querySelector("#ab-bar-coin").style.width = `${coinPct}%`;
    hudRoot.querySelector("#ab-val-coin").textContent = fmtNum(started ? (st.coins || 0) : 0);
    hudRoot.querySelector("#ab-bar-water").style.width = `${waterPct}%`;
    hudRoot.querySelector("#ab-val-water").textContent = fmtNum(started ? (st.water || 0) : 0);
    hudRoot.querySelector("#ab-bar-oil").style.width = `${fuelPct}%`;
    hudRoot.querySelector("#ab-val-oil").textContent = fmtNum(started ? (st.fuel || 0) : 0);
    hudRoot.querySelector("#ab-bar-storage").style.width = `${storagePct}%`;
    hudRoot.querySelector("#ab-val-storage").textContent = `انبار ${toFa(storagePct)}٪`;

    const freeBuilders = !started ? 0 : Math.max(0, (Number(st.buildersTotal) || 0) - (Number(st.buildersBusy) || 0));
    hudRoot.querySelector("#ab-st-pop").textContent = `${toFa(effectivePop)}/${toFa(effectivePopCap)}`;
    hudRoot.querySelector("#ab-st-wrk").textContent = `${toFa(freeBuilders)}/${toFa(started ? (st.buildersTotal || 0) : 0)}`;
    hudRoot.querySelector("#ab-st-sat").textContent = `${toFa(metrics.satisfaction)}٪`;
    hudRoot.querySelector("#ab-st-date").textContent = `${season.name} • ${toFa(dateStr)}`;
  }

  function attachEconomyListener() {
    if (unsubEco) { unsubEco(); unsubEco = null; }
    if (window.ABADINO_ECONOMY && typeof window.ABADINO_ECONOMY.subscribe === "function") {
      unsubEco = window.ABADINO_ECONOMY.subscribe(renderHUD);
      renderHUD(getSafeEconomyState());
      return true;
    }
    return false;
  }

  function buildHUD() {
    if (hudRoot && !hudRoot.isConnected) hudRoot = null;
    if (hudRoot) { syncHudVisibilityWithVillageStage(); renderHUD(getSafeEconomyState()); return; }

    injectStyles();
    loadZeroLockFlag();
    loadLastSaveMeta();
    isDrawerOpen = false;

    hudRoot = document.createElement("div");
    hudRoot.id = "ab-hud-root";
    hudRoot.innerHTML = `
      <div class="ab-top-center ab-ptr" id="ab-top-center">
        <div class="ab-stat-chip clickable" id="ab-chip-pop" title="جمعیت">${SVG_ICONS.pop}<span id="ab-st-pop">۰/۰</span></div>
        <div class="ab-sep"></div>
        <div class="ab-stat-chip clickable" id="ab-chip-wrk" title="کارگر">${SVG_ICONS.worker}<span id="ab-st-wrk">۰/۰</span></div>
        <div class="ab-sep"></div>
        <div class="ab-stat-chip clickable" id="ab-chip-sat" title="رضایت">${SVG_ICONS.happy}<span id="ab-st-sat">۰٪</span></div>
        <div class="ab-sep"></div>
        <div class="ab-stat-chip" title="فصل و تاریخ">${SVG_ICONS.calendar}<span id="ab-st-date">بهار • ۱ فروردین ۱۲۸۰</span></div>
      </div>

      <div class="ab-right-stack ab-ptr" id="ab-right-stack">
        <div class="ab-clash-bar" data-res="level" title="جزئیات سطح"><div class="ab-clash-ico">${SVG_ICONS.starLevel}</div><div class="ab-clash-fill ab-fill-lvl" id="ab-bar-lvl" style="width:0%;"></div><div class="ab-clash-val" id="ab-val-lvl">سطح ۱</div></div>
        <div class="ab-clash-bar" data-res="coins" title="جزئیات سکه"><div class="ab-clash-ico">${SVG_ICONS.coin}</div><div class="ab-clash-fill ab-fill-coin" id="ab-bar-coin" style="width:0%;"></div><div class="ab-clash-val" id="ab-val-coin">۰</div></div>
        <div class="ab-clash-bar" data-res="water" title="جزئیات آب"><div class="ab-clash-ico">${SVG_ICONS.waterDrop}</div><div class="ab-clash-fill ab-fill-water" id="ab-bar-water" style="width:0%;"></div><div class="ab-clash-val" id="ab-val-water">۰</div></div>
        <div class="ab-clash-bar" data-res="oil" title="جزئیات نفت"><div class="ab-clash-ico">${SVG_ICONS.oilDrop}</div><div class="ab-clash-fill ab-fill-oil" id="ab-bar-oil" style="width:0%;"></div><div class="ab-clash-val" id="ab-val-oil">۰</div></div>
        <div class="ab-clash-bar" data-res="storage" title="خزانه و انبار"><div class="ab-clash-ico">${SVG_ICONS.warehouse}</div><div class="ab-clash-fill ab-fill-storage" id="ab-bar-storage" style="width:0%;"></div><div class="ab-clash-val" id="ab-val-storage">انبار ۰٪</div></div>
      </div>

      <div class="ab-drawer-corner ab-ptr" id="ab-drawer-corner">
        <div class="ab-drawer-panel" id="ab-drawer-panel">
          <div class="ab-drawer-header"><span>🏛️ دیوان و فرماندهی</span><span class="ab-drawer-badge">آبادینو</span></div>
          <button class="ab-drawer-item" data-act="settings" style="--neon-col:#38bdf8;"><span class="ab-di-ico">⚙️</span><span class="ab-di-txt"><span class="ab-di-title">تنظیمات و منو</span><span class="ab-di-sub">ذخیره، آموزش، گزارش و خروج</span></span></button>
          <button class="ab-drawer-item" data-act="divan" style="--neon-col:#facc15;"><span class="ab-di-ico">📜</span><span class="ab-di-txt"><span class="ab-di-title">دیوان کدخدا</span><span class="ab-di-sub">عریضه مردم، محله‌ها و فرمان‌ها</span></span></button>
          <button class="ab-drawer-item" data-act="caravan" style="--neon-col:#fb923c;"><span class="ab-di-ico">🐫</span><span class="ab-di-txt"><span class="ab-di-title">کاروان‌سرا و تجارت</span><span class="ab-di-sub">کاروان‌ها، سفارش، مجوز فروش و بازارچه</span></span></button>
          <button class="ab-drawer-item" data-act="villages" style="--neon-col:#4ade80;"><span class="ab-di-ico">🏘️</span><span class="ab-di-txt"><span class="ab-di-title">آبادی‌ها و همسایگان</span><span class="ab-di-sub">فهرست آبادی‌ها، پیمان و گفت‌وگو</span></span></button>
          <button class="ab-drawer-item" data-act="test_reset" style="--neon-col:#f87171;"><span class="ab-di-ico">🔄</span><span class="ab-di-txt"><span class="ab-di-title">ریست کامل (موقت تست)</span><span class="ab-di-sub">صفر کردن کل آبادی و سازه‌ها</span></span></button>
        </div>
        <button class="ab-drawer-knob" id="ab-drawer-knob" title="منوی فرماندهی"><span class="ab-knob-dot"></span><span id="ab-drawer-arrow">▼</span></button>
      </div>

      <div class="ab-build-dock ab-ptr" id="ab-build-dock">
        <button class="ab-build-btn" id="ab-btn-build"><span class="ab-build-ico">🏛️</span><span class="ab-build-txt"><span class="ab-build-title">ساخت‌وساز</span><span class="ab-build-sub">فهرست سازه‌ها</span></span></button>
      </div>

      <div class="ab-popover ab-ptr ab-hidden" id="ab-popover"></div>
      <div class="ab-modal-bg ab-ptr ab-hidden" id="ab-modal-bg"><div class="ab-modal-box" id="ab-modal-box"></div></div>
      <div class="ab-toast ab-ptr ab-hidden" id="ab-toast"></div>
    `;

    document.body.appendChild(hudRoot);
    modalEl = hudRoot.querySelector("#ab-modal-bg");
    popoverEl = hudRoot.querySelector("#ab-popover");
    toastEl = hudRoot.querySelector("#ab-toast");

    syncHudVisibilityWithVillageStage();
    syncDrawer();

    hudRoot.querySelector("#ab-chip-pop").addEventListener("click", () => openStatPopover("pop"));
    hudRoot.querySelector("#ab-chip-wrk").addEventListener("click", () => openStatPopover("worker"));
    hudRoot.querySelector("#ab-chip-sat").addEventListener("click", () => openStatPopover("happy"));
    hudRoot.querySelector("#ab-btn-build").addEventListener("click", () => openBuildModal("management"));

    hudRoot.querySelectorAll(".ab-clash-bar").forEach(bar => bar.addEventListener("click", () => openResourceModal(bar.dataset.res)));
    hudRoot.querySelector("#ab-drawer-knob").addEventListener("click", () => { closePopover(); isDrawerOpen = !isDrawerOpen; syncDrawer(); });
    hudRoot.querySelectorAll(".ab-drawer-item").forEach(btn => {
      btn.addEventListener("click", () => {
        isDrawerOpen = false;
        syncDrawer();
        const act = btn.dataset.act;
        if (act === "settings") openQuickMenu();
        else if (act === "divan") openDivanModal("petitions");
        else if (act === "caravan") openCaravanModal("incoming");
        else if (act === "villages") openVillagesModal();
        else if (act === "test_reset") confirmTestReset();
      });
    });

    modalEl.addEventListener("click", e => { if (e.target === modalEl && !isModalLocked) closeModal(); });

    clearInterval(visibilitySyncTimer);
    visibilitySyncTimer = setInterval(syncHudVisibilityWithVillageStage, 400);

    clearInterval(divanStreamTimer);
    divanStreamTimer = setInterval(() => {
      const st = getSafeEconomyState();
      if (!hasVillageStarted(st)) return;
      syncDivanPetitionsFlow(st);
    }, 30000);

    renderHUD(getSafeEconomyState());
    if (!attachEconomyListener()) {
      clearInterval(fallbackTickTimer);
      fallbackTickTimer = setInterval(() => {
        if (attachEconomyListener()) { clearInterval(fallbackTickTimer); fallbackTickTimer = null; }
      }, 300);
    }
  }

  function confirmTestReset() {
    const box = openModal("🔄 ریست کامل آبادی (موقت تست)", `
      <div style="font-size:12px;color:#fecaca;line-height:1.75;margin-bottom:12px;">
        کل دارالحکومه، سازه‌ها، سکه‌ها، منابع و ذخیره‌ها کاملاً پاک می‌شوند و آبادی از صفر مطلق شروع می‌شود. انجام شود؟
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        <button class="ab-btn-dark" id="ab-tr-cancel">انصراف</button>
        <button class="ab-btn-danger" id="ab-tr-ok">بله، صفر شود</button>
      </div>
    `);
    box.querySelector("#ab-tr-cancel").addEventListener("click", closeModal);
    box.querySelector("#ab-tr-ok").addEventListener("click", () => {
      resetAccountProgress(callbacks.playerData || null);
      closeModal();
      toast("کل آبادی و سازه‌ها کاملاً ریست و صفر شدند!");
    });
  }

  function openModal(title, html, locked = false) {
    closePopover();
    isModalLocked = locked;
    const box = hudRoot.querySelector("#ab-modal-box");
    const closeBtnHtml = locked ? "" : `<button class="ab-close-x" id="ab-m-close" title="بستن">✕</button>`;
    box.innerHTML = `<div class="ab-modal-head"><h3 class="ab-modal-title">${title}</h3>${closeBtnHtml}</div><div>${html}</div>`;
    const closeBtn = box.querySelector("#ab-m-close");
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    modalEl.classList.remove("ab-hidden");
    return box;
  }
  function closeModal() { isModalLocked = false; if (modalEl) modalEl.classList.add("ab-hidden"); }

  function openTutorialVideoModal(isMandatory = false) {
    const box = openModal("🎬 آموزش جامع آبادی", `
      <div style="font-size:11.5px;color:#e7dcc8;margin-bottom:8px;line-height:1.6;">
        ${isMandatory ? "خوش آمدید! لطفاً این ویدیوی آموزشی کوتاه را تا پایان تماشا کنید." : "ویدیوی آموزش کامل مدیریت آبادی:"}
      </div>
      <div style="position:relative;border-radius:12px;overflow:hidden;border:1.5px solid rgba(245,185,66,0.45);background:#000;margin-bottom:10px;">
        <video id="ab-tut-video" src="tutorial.mp4" controls playsinline style="width:100%;max-height:52vh;display:block;background:#000;"></video>
        <div id="ab-tut-fallback" class="ab-hidden" style="padding:20px 12px;text-align:center;font-size:11.5px;color:#fde68a;">فایل <strong>tutorial.mp4</strong> هنوز در پوشه بازی قرار داده نشده است.</div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        ${isMandatory ? `<button class="ab-btn-gold" id="ab-tut-done" disabled style="width:100%;">⏳ پس از پایان ویدیو فعال می‌شود...</button>` : `<button class="ab-btn-dark" id="ab-tut-back">بازگشت به منو</button>`}
      </div>
    `, isMandatory);

    const videoEl = box.querySelector("#ab-tut-video");
    const fallbackEl = box.querySelector("#ab-tut-fallback");
    const doneBtn = box.querySelector("#ab-tut-done");
    const backBtn = box.querySelector("#ab-tut-back");

    const unlockMandatory = () => {
      if (!doneBtn) return;
      doneBtn.disabled = false;
      doneBtn.textContent = "✅ متوجه شدم، ورود به آبادی";
      doneBtn.onclick = () => { try { localStorage.setItem("abadino_tutorial_seen_v1", "1"); } catch (e) {} closeModal(); };
    };
    if (videoEl) {
      videoEl.addEventListener("ended", unlockMandatory);
      videoEl.addEventListener("error", () => { videoEl.classList.add("ab-hidden"); if (fallbackEl) fallbackEl.classList.remove("ab-hidden"); unlockMandatory(); });
      videoEl.play().catch(() => {});
    }
    if (backBtn) backBtn.addEventListener("click", openQuickMenu);
  }

  function openTreasury() {
    const eco = window.ABADINO_ECONOMY, st = getSafeEconomyState();
    const started = hasVillageStarted(st);
    const used = started && eco && typeof eco.getStorageUsed === "function" ? eco.getStorageUsed() : (st.storage.wood + st.storage.brick + st.storage.food);
    const dailyTax = Math.round(st.population * (st.taxRate * 0.45));

    const box = openModal("📦 خزانه، انبار و مالیات", `
      <div class="ab-sec-label">موجودی کالاهای انبار (${fmtNum(used)} / ${fmtNum(st.storageCap)})</div>
      <div class="ab-row-item"><span>🪵 چوب و الوار</span><strong>${fmtNum(st.storage.wood)} واحد</strong></div>
      <div class="ab-row-item"><span>🧱 خشت و آجر</span><strong>${fmtNum(st.storage.brick)} واحد</strong></div>
      <div class="ab-row-item"><span>🍞 گندم و نان</span><strong>${fmtNum(st.storage.food)} واحد</strong></div>
      <div class="ab-sec-label" style="margin-top:10px;">مدیریت مالیات آبادی</div>
      ${!started ? `<div class="ab-pop-note">تنظیم مالیات پس از ساخت دارالحکومه فعال می‌شود.</div>` : `
        <div class="ab-row-item"><span>نرخ مالیات: <strong id="ab-tax-lbl">${toFa(st.taxRate)}٪</strong></span><div class="ab-slider-wrap"><input type="range" min="0" max="25" value="${st.taxRate}" class="ab-slider" id="ab-tax-slider"></div></div>
        <div class="ab-row-item"><span>درآمد تخمینی روزانه</span><strong class="ab-tag-pos" id="ab-tax-inc">+${fmtNum(dailyTax)} سکه</strong></div>
      `}
    `);

    const slider = box.querySelector("#ab-tax-slider");
    if (slider) {
      slider.addEventListener("input", () => {
        const val = Number(slider.value);
        st.taxRate = val;
        if (eco && typeof eco.getState === "function" && eco.getState()) eco.getState().taxRate = val;
        box.querySelector("#ab-tax-lbl").textContent = `${toFa(val)}٪`;
        box.querySelector("#ab-tax-inc").textContent = `+${fmtNum(Math.round(st.population * (val * 0.45)))} سکه`;
        performFullSave();
      });
    }
  }

  function checkPetitionRequirement(pet, st) {
    const cvData = getCaravanData();
    if (pet.reqType === "food") return st.storage.food >= pet.reqAmount;
    if (pet.reqType === "water") return st.water >= pet.reqAmount;
    if (pet.reqType === "fuel") return st.fuel >= pet.reqAmount;
    if (pet.reqType === "coins_check") return st.coins >= pet.reqAmount;
    if (pet.reqType === "caravan") return (cvData.outgoing || []).length >= pet.reqAmount;
    return true;
  }

  function openDivanModal(tab = "petitions") {
    const st = getSafeEconomyState();
    const started = hasVillageStarted(st);
    const divan = syncDivanPetitionsFlow(st);
    const metrics = computeNeighborhoodMetrics(st);
    const irDate = getIranianDateInfo();

    const box = openModal("📜 دیوان کدخدا و صدای مردم", `
      <div class="ab-tabs">
        <button class="ab-tab-btn ${tab === "petitions" ? "active" : ""}" data-t="petitions">عریضه اهالی</button>
        <button class="ab-tab-btn ${tab === "mood" ? "active" : ""}" data-t="mood">حال‌وهوای محله‌ها</button>
        <button class="ab-tab-btn ${tab === "decrees" ? "active" : ""}" data-t="decrees">فرمان کدخدا</button>
      </div>
      <div id="ab-divan-body"></div>
    `);

    const body = box.querySelector("#ab-divan-body");
    if (tab === "petitions") {
      if (!started) {
        body.innerHTML = renderNotStartedBox("📜", "هنوز آبادی شکل نگرفته است", "ابتدا دارالحکومه را بنا کنید تا عریضه‌های اهالی به دیوان برسند.");
      } else if (!divan.activePetitions.length) {
        body.innerHTML = renderNotStartedBox("📜", "فعلاً عریضه جدیدی نیست", "عریضه‌های جدید به صورت تدریجی ارسال می‌شوند.");
      } else {
        body.innerHTML = divan.activePetitions.map(pet => `
          <div class="ab-row-item" style="flex-direction:column;align-items:flex-start;gap:6px;">
            <div style="display:flex;justify-content:space-between;width:100%;"><strong style="color:#fde047;">${pet.author}</strong><span style="font-size:10px;color:#7dd3fc;">${pet.tag}</span></div>
            <p style="margin:0;font-size:11px;color:#e7dcc8;line-height:1.65;">${pet.text}</p>
            <div style="display:flex;justify-content:space-between;align-items:center;width:100%;">
              <span style="font-size:10px;color:#86efac;">پاداش: +${toFa(pet.rewardCoins)} سکه • +${toFa(pet.rewardXp)} تجربه</span>
              <button class="ab-btn-gold" data-pet-resolve="${pet.id}">رسیدگی و تایید</button>
            </div>
          </div>
        `).join("");

        body.querySelectorAll("[data-pet-resolve]").forEach(btn => {
          btn.addEventListener("click", () => {
            const petId = btn.dataset.petResolve;
            const currentDivan = getDivanState();
            const targetPet = currentDivan.activePetitions.find(p => p.id === petId);
            if (!targetPet || currentDivan.resolvedIds.includes(petId)) return;
            const curSt = getSafeEconomyState();
            if (!checkPetitionRequirement(targetPet, curSt)) { toast("شرایط این عریضه هنوز فراهم نشده است", true); return; }
            currentDivan.activePetitions = currentDivan.activePetitions.filter(p => p.id !== petId);
            currentDivan.resolvedIds.push(petId);
            currentDivan.lastSpawnAt = Date.now();
            saveDivanState(currentDivan);
            unlockProgressAndApplyDelta({ coins: targetPet.rewardCoins, xp: targetPet.rewardXp });
            toast(`عریضه رسیدگی شد! +${toFa(targetPet.rewardCoins)} سکه`);
            openDivanModal("petitions");
          });
        });
      }
    } else if (tab === "mood") {
      if (!started) {
        body.innerHTML = renderNotStartedBox("🏘️", "محله‌ای هنوز ساخته نشده است", "پس از ساخت دارالحکومه، گزارش محله‌ها نمایش داده می‌شود.");
      } else {
        body.innerHTML = `
          <div class="ab-row-item"><span>😊 میزان رضایت عمومی</span><strong>${toFa(metrics.satisfaction)}٪</strong></div>
          <div class="ab-row-item"><span>🍞 آذوقه و نان</span><strong class="${metrics.breadStatus.ok ? "ab-tag-pos" : ""}">${metrics.breadStatus.label} (${fmtNum(st.storage.food)})</strong></div>
          <div class="ab-row-item"><span>💧 آب زلال و قنات</span><strong class="${metrics.waterStatus.ok ? "ab-tag-pos" : ""}">${metrics.waterStatus.label} (${fmtNum(st.water)})</strong></div>
          <div class="ab-row-item"><span>🛢️ روشنایی و سوخت</span><strong class="${metrics.fuelStatus.ok ? "ab-tag-pos" : ""}">${metrics.fuelStatus.label} (${fmtNum(st.fuel)})</strong></div>
          <div class="ab-row-item"><span>📚 مکتب و فرهنگ محله</span><strong class="${metrics.cultureStatus.ok ? "ab-tag-pos" : ""}">${metrics.cultureStatus.label}</strong></div>
          <div class="ab-row-item"><span>🛡️ امنیت و حراست</span><strong class="${metrics.securityStatus.ok ? "ab-tag-pos" : ""}">${metrics.securityStatus.label}</strong></div>
          <div class="ab-row-item"><span>⚖️ عدالت مالیاتی</span><strong class="${metrics.taxStatus.ok ? "ab-tag-pos" : "ab-tag-neg"}">${metrics.taxStatus.label}</strong></div>
        `;
      }
    } else {
      if (!started) {
        body.innerHTML = renderNotStartedBox("⚖️", "فرمان‌های کدخدا غیرفعال است", "پس از ساخت دارالحکومه امکان صدور فرمان باز می‌شود.");
      } else {
        const now = Date.now();
        const occasionDone = (divan.heldOccasions || []).includes(irDate.occasionKey);
        const feastReady = now - (divan.lastFeastAt || 0) >= 600000;
        const taxReady = st.taxRate > 0 && (now - (divan.lastTaxForgiveAt || 0) >= 600000);

        body.innerHTML = `
          <div class="ab-row-item" style="flex-direction:column;align-items:flex-start;gap:4px;">
            <div style="display:flex;justify-content:space-between;width:100%;"><strong style="color:#fde047;">🗓️ ${irDate.formatted}</strong><span style="font-size:10px;color:#7dd3fc;">${irDate.occasion.title}</span></div>
            <div style="font-size:10.5px;color:#cbd5e1;">${irDate.occasion.note}</div>
          </div>
          <div class="ab-row-item"><div><strong>🎉 برگزاری ${irDate.occasion.title}</strong><div style="font-size:10px;color:#d6cbb8;">هزینه: ۵۰ سکه (+۳۰ تجربه)</div></div><button class="ab-btn-gold" id="ab-dec-occasion" ${occasionDone ? "disabled" : ""}>${occasionDone ? "برگزار شد" : "برگزاری"}</button></div>
          <div class="ab-row-item"><div><strong>🍚 جشن و اطعام عمومی</strong><div style="font-size:10px;color:#d6cbb8;">هزینه: ۱۰۰ سکه (+۲۰ تجربه)</div></div><button class="ab-btn-gold" id="ab-dec-feast" ${!feastReady ? "disabled" : ""}>${feastReady ? "صدور فرمان" : "در انتظار نوبت"}</button></div>
          <div class="ab-row-item"><div><strong>🕊️ بخشش مالیات امروز</strong><div style="font-size:10px;color:#d6cbb8;">تنظیم مالیات روی ۰٪</div></div><button class="ab-btn-dark" id="ab-dec-tax" ${!taxReady ? "disabled" : ""}>${st.taxRate <= 0 ? "مالیات ۰٪ است" : (taxReady ? "صدور فرمان" : "صادر شده")}</button></div>
        `;

        body.querySelector("#ab-dec-occasion").addEventListener("click", () => {
          const curDivan = getDivanState();
          if ((curDivan.heldOccasions || []).includes(irDate.occasionKey)) return;
          if (getSafeEconomyState().coins < 50) { toast("سکه کافی ندارید", true); return; }
          curDivan.heldOccasions.push(irDate.occasionKey);
          saveDivanState(curDivan);
          unlockProgressAndApplyDelta({ coins: -50, xp: 30 });
          toast(`جشن «${irDate.occasion.title}» برگزار شد!`);
          openDivanModal("decrees");
        });
        body.querySelector("#ab-dec-feast").addEventListener("click", () => {
          const curDivan = getDivanState();
          if (Date.now() - (curDivan.lastFeastAt || 0) < 600000) return;
          if (getSafeEconomyState().coins < 100) { toast("سکه کافی ندارید", true); return; }
          curDivan.lastFeastAt = Date.now();
          saveDivanState(curDivan);
          unlockProgressAndApplyDelta({ coins: -100, xp: 20 });
          toast("فرمان اطعام عمومی صادر شد!");
          openDivanModal("decrees");
        });
        body.querySelector("#ab-dec-tax").addEventListener("click", () => {
          const curDivan = getDivanState();
          const curSt = getSafeEconomyState();
          if (curSt.taxRate <= 0) return;
          curDivan.lastTaxForgiveAt = Date.now();
          saveDivanState(curDivan);
          curSt.taxRate = 0;
          if (window.ABADINO_ECONOMY?.getState()) window.ABADINO_ECONOMY.getState().taxRate = 0;
          performFullSave();
          renderHUD(curSt);
          toast("مالیات امروز بخشیده شد");
          openDivanModal("decrees");
        });
      }
    }
    box.querySelectorAll(".ab-tab-btn").forEach(b => b.addEventListener("click", () => openDivanModal(b.dataset.t)));
  }

  function openCaravanModal(tab = "incoming") {
    const eco = window.ABADINO_ECONOMY, st = getSafeEconomyState();
    const started = hasVillageStarted(st);
    const cvData = getCaravanData();
    const perms = getCaravanPermissions();

    const box = openModal("🐫 کاروان‌سرا و تجارت کلان", `
      <div class="ab-tabs">
        <button class="ab-tab-btn ${tab === "incoming" ? "active" : ""}" data-t="incoming">کاروان‌های در راه</button>
        <button class="ab-tab-btn ${tab === "send" ? "active" : ""}" data-t="send">اعزام و سفارش</button>
        <button class="ab-tab-btn ${tab === "permissions" ? "active" : ""}" data-t="permissions">مجوز فروش به کاروان</button>
        <button class="ab-tab-btn ${tab === "market" ? "active" : ""}" data-t="market">بازارچه محلی</button>
      </div>
      <div id="ab-cv-body"></div>
    `);

    const body = box.querySelector("#ab-cv-body");
    if (!started) {
      body.innerHTML = renderNotStartedBox("🐫", "کاروان‌سرا هنوز فعال نشده است", "ابتدا دارالحکومه را بنا کنید تا کاروان‌سرا و تجارت باز شود.");
      box.querySelectorAll(".ab-tab-btn").forEach(b => b.addEventListener("click", () => openCaravanModal(b.dataset.t)));
      return;
    }

    if (tab === "incoming") {
      const inList = cvData.incoming.length
        ? cvData.incoming.map(c => `<div class="ab-row-item" style="flex-direction:column;align-items:flex-start;gap:4px;"><div style="display:flex;justify-content:space-between;width:100%;"><strong style="color:#fde047;">🐫 کاروان از ${c.from}</strong><span style="font-size:10.5px;color:#38bdf8;">${toFa(c.etaMin)} دقیقه دیگر</span></div><div style="font-size:11px;color:#e7dcc8;">محموله: <strong>${c.cargo}</strong></div></div>`).join("")
        : `<div style="font-size:11px;color:#cbd5e1;padding:10px;text-align:center;">فعلاً کاروانی در راه نیست.</div>`;
      body.innerHTML = `<div class="ab-sec-label">کاروان‌های در راه</div>${inList}`;
    } else if (tab === "send") {
      const cityOpts = REGIONAL_TRADE_CITIES.map(c => `<option value="${c.id}">${c.name} • [${c.distance}] — ${c.specialty}</option>`).join("");
      const orderOpts = CARAVAN_ORDER_OPTIONS.map(o => `<option value="${o.id}">${o.label} (${toFa(o.cost)} سکه)</option>`).join("");
      body.innerHTML = `
        <select class="ab-select" id="ab-cv-dest">${cityOpts}</select>
        <select class="ab-select" id="ab-cv-good">${orderOpts}</select>
        <button class="ab-btn-gold" id="ab-cv-launch" style="width:100%;">🐫 راه‌اندازی و اعزام کاروان</button>
      `;
      body.querySelector("#ab-cv-launch").addEventListener("click", () => {
        const city = REGIONAL_TRADE_CITIES.find(c => c.id === body.querySelector("#ab-cv-dest").value) || REGIONAL_TRADE_CITIES[0];
        const order = CARAVAN_ORDER_OPTIONS.find(o => o.id === body.querySelector("#ab-cv-good").value) || CARAVAN_ORDER_OPTIONS[0];
        if (st.coins < order.cost) { toast(`سکه کافی ندارید (${toFa(order.cost)} سکه لازم است)`, true); return; }
        cvData.outgoing.unshift({ to: city.name, detail: order.label, time: Date.now() });
        cvData.incoming.unshift({ id: "cv_" + Date.now(), from: city.name, cargo: order.label, etaMin: city.etaMin, status: city.distance });
        saveCaravanData(cvData);
        unlockProgressAndApplyDelta({ coins: -order.cost, xp: 15 });
        toast(`کاروان به مقصد ${city.name} راه افتاد!`);
        openCaravanModal("incoming");
      });
    } else if (tab === "permissions") {
      body.innerHTML = `
        <div class="ab-row-item">
          <div><strong>🏕️ اسکان و پذیرایی از کاروان‌های عبوری</strong><div style="font-size:10px;color:#cbd5e1;">درآمد خودکار هنگام توقف کاروان‌ها</div></div>
          <button class="${perms.allowLodgingProfit ? "ab-btn-gold" : "ab-btn-dark"}" id="ab-perm-lodging">${perms.allowLodgingProfit ? "فعال" : "غیرفعال"}</button>
        </div>
        <div class="ab-sec-label">فهرست کالاهای مجاز برای خرید خودکار کاروان‌ها</div>
        <div style="padding:16px;text-align:center;border-radius:12px;background:rgba(0,0,0,0.28);border:1px dashed rgba(245,185,66,0.35);font-size:11px;color:#cbd5e1;">پس از ثبت لیست نهایی کالاها اینجا فعال می‌شود.</div>
      `;
      body.querySelector("#ab-perm-lodging").addEventListener("click", () => {
        perms.allowLodgingProfit = !perms.allowLodgingProfit;
        saveCaravanPermissions(perms);
        openCaravanModal("permissions");
      });
    } else {
      const items = (eco && eco.MARKET_ITEMS) || [
        { key: "wood", name: "چوب و الوار", buyPrice: 3, sellPrice: 2 },
        { key: "brick", name: "خشت و آجر", buyPrice: 3, sellPrice: 2 },
        { key: "food", name: "گندم و نان", buyPrice: 2, sellPrice: 1 }
      ];
      body.innerHTML = `<div class="ab-sec-label">موجودی سکه: ${fmtNum(st.coins)}</div>` + items.map(item => `
        <div class="ab-row-item">
          <div><strong>${item.name}</strong><div style="font-size:10.5px;color:#d6cbb8;">خرید: ${toFa(item.buyPrice * 10)} | فروش: ${toFa(item.sellPrice * 10)}</div></div>
          <div style="display:flex;gap:5px;"><button class="ab-btn-gold" data-b="${item.key}">خرید ۱۰</button><button class="ab-btn-dark" data-s="${item.key}">فروش ۱۰</button></div>
        </div>`).join("");
      body.querySelectorAll("[data-b]").forEach(b => b.addEventListener("click", () => {
        if (eco?.buyMarketItem) { const r = eco.buyMarketItem(b.dataset.b, 10); r.ok ? (performFullSave(), renderHUD(getSafeEconomyState()), toast("خرید انجام شد"), openCaravanModal("market")) : toast(r.reason, true); }
      }));
      body.querySelectorAll("[data-s]").forEach(b => b.addEventListener("click", () => {
        if (eco?.sellMarketItem) { const r = eco.sellMarketItem(b.dataset.s, 10); r.ok ? (performFullSave(), renderHUD(getSafeEconomyState()), toast("فروش انجام شد"), openCaravanModal("market")) : toast(r.reason, true); }
      }));
    }
    box.querySelectorAll(".ab-tab-btn").forEach(b => b.addEventListener("click", () => openCaravanModal(b.dataset.t)));
  }

  function openVillagesModal() {
    openModal("🏘️ آبادی‌ها و همسایگان", renderNotStartedBox(
      "🏘️",
      "هنوز هیچ آبادی دیگری ثبت نشده است",
      "پس از ورود سایر بازیکنان به دنیای آنلاین آبادینو، فهرست آبادی‌های همسایه اینجا نمایش داده می‌شود."
    ));
  }

  function openBugReportModal() {
    const box = openModal("🐞 ارسال گزارش اشکال / پیشنهاد", `
      <select class="ab-select" id="ab-bug-type">
        <option value="bug">گزارش اشکال و باگ فنی</option>
        <option value="lag">افت فریم یا کندی در گوشی</option>
        <option value="idea">پیشنهاد برای بهبود بازی</option>
      </select>
      <textarea class="ab-textarea" id="ab-bug-text" rows="4" placeholder="توضیح خود را اینجا بنویسید..."></textarea>
      <div style="display:flex;justify-content:space-between;"><button class="ab-btn-dark" id="ab-bug-back">بازگشت</button><button class="ab-btn-gold" id="ab-bug-send">ارسال به مدیریت</button></div>
    `);
    box.querySelector("#ab-bug-back").addEventListener("click", openQuickMenu);
    box.querySelector("#ab-bug-send").addEventListener("click", () => {
      const text = (box.querySelector("#ab-bug-text").value || "").trim();
      if (!text) { toast("لطفاً متن گزارش را وارد کنید", true); return; }
      const payload = { id: "rep_" + Date.now(), type: box.querySelector("#ab-bug-type").value, text, createdAt: new Date().toISOString() };
      try { const list = JSON.parse(localStorage.getItem("abadino_bug_reports") || "[]"); list.push(payload); localStorage.setItem("abadino_bug_reports", JSON.stringify(list)); } catch (e) {}
      if (typeof window.ABADINO_SEND_REPORT === "function") try { window.ABADINO_SEND_REPORT(payload); } catch (e) {}
      closeModal();
      toast("گزارش شما ثبت شد.");
    });
  }

  function confirmBackToMainMenu() {
    const box = openModal("🏠 بازگشت به صفحه اصلی", `
      <div style="font-size:12px;color:#f5ebd6;line-height:1.75;margin-bottom:12px;">پیشرفت فعلی ذخیره می‌شود و به صفحه اصلی بازمی‌گردید. مطمئن هستید؟</div>
      <div style="display:flex;justify-content:flex-end;gap:8px;"><button class="ab-btn-dark" id="ab-exit-cancel">انصراف</button><button class="ab-btn-danger" id="ab-exit-confirm">بله، بازگشت</button></div>
    `);
    box.querySelector("#ab-exit-cancel").addEventListener("click", openQuickMenu);
    box.querySelector("#ab-exit-confirm").addEventListener("click", () => {
      performFullSave();
      closeModal();
      if (typeof callbacks.onBackToMainMenu === "function") callbacks.onBackToMainMenu();
      else {
        if (window.ABADINO_VILLAGE) window.ABADINO_VILLAGE.close();
        const startStage = document.getElementById("stage-menu") || document.getElementById("stage-start") || document.getElementById("main-menu");
        if (startStage) startStage.classList.remove("hidden");
        else if (callbacks.onBackToWorld) callbacks.onBackToWorld();
      }
    });
  }

  function openQuickMenu() {
    const saveSub = lastSavedTimeStr ? `آخرین ذخیره: ${toFa(lastSavedTimeStr)}` : "ذخیره پیشرفت فعلی";
    const box = openModal("⚙️ تنظیمات و منوی بازی", `
      <div class="ab-menu-grid">
        <button class="ab-menu-card" id="ab-q-save"><span class="mc-title">💾 ذخیره بازی</span><span class="mc-sub">${saveSub}</span></button>
        <button class="ab-menu-card" id="ab-q-guide"><span class="mc-title">🎬 آموزش بازی</span><span class="mc-sub">پخش ویدیوی آموزش</span></button>
        <button class="ab-menu-card" id="ab-q-bug"><span class="mc-title">🐞 گزارش اشکال</span><span class="mc-sub">ارسال گزارش به مدیریت</span></button>
        <button class="ab-menu-card danger" id="ab-q-mainmenu"><span class="mc-title">🏠 بازگشت به صفحه اصلی</span><span class="mc-sub">خروج از آبادی</span></button>
      </div>
    `);
    box.querySelector("#ab-q-save").addEventListener("click", () => { performFullSave() ? toast("ذخیره شد.") : toast("خطا در ذخیره", true); openQuickMenu(); });
    box.querySelector("#ab-q-guide").addEventListener("click", () => openTutorialVideoModal(false));
    box.querySelector("#ab-q-bug").addEventListener("click", openBugReportModal);
    box.querySelector("#ab-q-mainmenu").addEventListener("click", confirmBackToMainMenu);
  }

  function init(opts = {}) {
    callbacks = opts;
    const incomingKey = opts.playerData && (opts.playerData.id || opts.playerData.uid || opts.playerData.accountId || opts.playerData.createdAt)
      ? String(opts.playerData.id || opts.playerData.uid || opts.playerData.accountId || opts.playerData.createdAt) : null;

    let savedAccKey = null;
    try {
      const snap = JSON.parse(localStorage.getItem("abadino_full_save_v1") || "null");
      if (snap && snap.accountKey) savedAccKey = String(snap.accountKey);
    } catch (e) {}

    if (opts.isNewAccount || opts.resetAccount || (incomingKey && savedAccKey && incomingKey !== savedAccKey)) {
      activeAccountKey = incomingKey || ("acc_" + Date.now());
      buildHUD();
      resetAccountProgress(opts.playerData || null);
      return;
    }

    if (incomingKey) activeAccountKey = incomingKey;
    buildHUD();
  }

  function showFirstTimeWelcome(playerData = null) {
    buildHUD();
    if (playerData && (playerData.isNewAccount || playerData.resetAccount)) resetAccountProgress(playerData);
    try {
      if (!localStorage.getItem("abadino_tutorial_seen_v1")) setTimeout(() => openTutorialVideoModal(true), 600);
    } catch (e) {}
  }

  function close() {
    if (unsubEco) { unsubEco(); unsubEco = null; }
    if (fallbackTickTimer) { clearInterval(fallbackTickTimer); fallbackTickTimer = null; }
    if (visibilitySyncTimer) { clearInterval(visibilitySyncTimer); visibilitySyncTimer = null; }
    if (divanStreamTimer) { clearInterval(divanStreamTimer); divanStreamTimer = null; }
    if (hudRoot && hudRoot.parentElement) hudRoot.parentElement.removeChild(hudRoot);
    hudRoot = null;
  }

  return {
    init,
    showFirstTimeWelcome,
    showBuildingInspectCard,
    resetAccountProgress,
    unlockProgressAndApplyDelta,
    hasVillageStarted,
    toast,
    close
  };
})();
