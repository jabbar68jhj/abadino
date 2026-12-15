/* =========================================================
   آبادینو | رابط کاربری کامل (village-hud.js)
   - دسته «مدیریتی» در ساخت‌وساز + کارت دارالحکومه و نوار تأیید جانمایی زنده
   - کاروان‌سرا و تجارت کلان: شهرهای منطقه‌ای/دور، سفارش‌های متنوع و تب «مجوز فروش به کاروان»
   - دیوان کدخدا: عریضه اهالی، حال‌وهوای محله‌ها، فرمان‌ها و مناسبت‌های تقویم ایرانی
   - قفل شروع صفر تا ساخت اولین سازه + ذخیره یکپارچه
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

  // شهرهای تجاری با جایگاه جغرافیایی و محصولات بومی
  const REGIONAL_TRADE_CITIES = [
    { id: "city_khorasan", name: "نیشابور و خراسان", region: "خراسان", distance: "نزدیک", specialty: "گندم، نان و زعفران", etaMin: 6 },
    { id: "city_sabzevar", name: "سبزوار و جوین", region: "خراسان", distance: "نزدیک", specialty: "گندم، جو و خشت", etaMin: 5 },
    { id: "city_north", name: "رشت و گیلان", region: "شمال", distance: "دور", specialty: "چوب، الوار و ابریشم", etaMin: 12 },
    { id: "city_south_sea", name: "بوشهر و خلیج فارس", region: "کنار دریا", distance: "دور", specialty: "نفت، سوخت و خرما", etaMin: 15 },
    { id: "city_abadan", name: "آبادان و خوزستان", region: "کنار دریا", distance: "دور", specialty: "نفت خام و قیر", etaMin: 14 },
    { id: "city_center", name: "یزد و اصفهان", region: "مرکز", distance: "متوسط", specialty: "خشت، آجر و سفال", etaMin: 10 },
    { id: "city_west", name: "همدان و زاگرس", region: "غرب", distance: "دور", specialty: "سنگ، چرم و پشم", etaMin: 13 }
  ];

  // گزینه‌های متنوع سفارش کالا از کاروان‌ها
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
    {
      id: "pet_baker_bread",
      author: "🥖 استاد باقر (نانوای محله)",
      tag: "معیشت و نان",
      text: "«کدخدا به سلامت باد! تنور محله داغ است؛ اگر ذخیره نان به دست‌کم ۳۰ واحد برسد، خیالتان از بابت نان روزانه اهالی راحت می‌شود.»",
      reqType: "food",
      reqAmount: 30,
      rewardCoins: 80,
      rewardXp: 25
    },
    {
      id: "pet_well_water",
      author: "💧 کربلایی یونس (قنات‌دار آبادی)",
      tag: "آب و قنات",
      text: "«کدخدا جان، آب زلال ستون زندگی این دره است. اگر ذخیره آب به دست‌کم ۳۰ واحد برسد، کشت‌وکار و باغ‌ها جان تازه‌ای می‌گیرند.»",
      reqType: "water",
      reqAmount: 30,
      rewardCoins: 75,
      rewardXp: 20
    },
    {
      id: "pet_caravan_chief",
      author: "🐫 سرکاروان گذرگاه",
      tag: "تجارت و راه",
      text: "«درود بر کدخدا! اگر از بخش کاروان‌سرا دست‌کم یک کاروان راه بیندازید، نام آبادی شما در مسیر کاروان‌ها پرآوازه‌تر می‌شود.»",
      reqType: "caravan",
      reqAmount: 1,
      rewardCoins: 95,
      rewardXp: 30
    },
    {
      id: "pet_teacher_school",
      author: "📚 ملا صفدر (مکتب‌دار محله)",
      tag: "علم و فرهنگ",
      text: "«کدخدا، جوانان آبادی تشنه یادگیری خط، حساب و دانش بومی‌اند. با کمی رونق خزانه، چراغ مکتب و فرهنگ محله روشن‌تر می‌شود.»",
      reqType: "coins_check",
      reqAmount: 100,
      rewardCoins: 60,
      rewardXp: 35
    },
    {
      id: "pet_lantern_night",
      author: "🏮 شب‌گرد محله",
      tag: "امنیت شبانه",
      text: "«کدخدا به خیر، هنگام غروب وقتی باد از سمت کوه می‌وزد، تامین سوخت روشنایی گذرها برای اهالی دلگرمی می‌آورد.»",
      reqType: "fuel",
      reqAmount: 15,
      rewardCoins: 85,
      rewardXp: 25
    }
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
        year: "numeric",
        month: "numeric",
        day: "numeric",
        monthName: "long"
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

      return {
        jy, jm, jd, monthName,
        formatted: `${toFa(jd)} ${monthName} ${toFa(jy)}`,
        occasionKey: `${jy}_${matched.month}_${matched.day}`,
        occasion: matched
      };
    } catch (e) {
      return {
        jy: 1405, jm: 9, jd: 24, monthName: "آذر",
        formatted: `${toFa(24)} آذر ${toFa(1405)}`,
        occasionKey: "1405_9_30",
        occasion: IRANIAN_OCCASIONS[4]
      };
    }
  }

  const SVG_ICONS = {
    starLevel: `
      <svg viewBox="0 0 42 42">
        <defs>
          <linearGradient id="abStarG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#e0f2fe"/>
            <stop offset="42%" stop-color="#38bdf8"/>
            <stop offset="100%" stop-color="#0369a1"/>
          </linearGradient>
        </defs>
        <polygon points="21,2 26.8,13.8 39.8,15.7 30.4,24.8 32.6,37.8 21,31.6 9.4,37.8 11.6,24.8 2.2,15.7 15.2,13.8"
          fill="url(#abStarG)" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/>
        <polygon points="21,7.5 24.6,15.2 33,16.4 26.9,22.3 28.4,30.6 21,26.7 13.6,30.6 15.1,22.3 9,16.4 17.4,15.2"
          fill="rgba(255,255,255,0.34)"/>
      </svg>`,
    coin: `
      <svg viewBox="0 0 42 42">
        <defs>
          <linearGradient id="abCoinG" x1="0.1" y1="0" x2="0.9" y2="1">
            <stop offset="0%" stop-color="#fef9c3"/>
            <stop offset="45%" stop-color="#facc15"/>
            <stop offset="100%" stop-color="#a16207"/>
          </linearGradient>
        </defs>
        <circle cx="21" cy="21" r="17" fill="url(#abCoinG)" stroke="#fffbeb" stroke-width="2.4"/>
        <circle cx="21" cy="21" r="12" fill="none" stroke="#854d0e" stroke-width="1.8" stroke-dasharray="4 2.5"/>
        <circle cx="21" cy="21" r="5" fill="#fefce8" opacity="0.9"/>
      </svg>`,
    waterDrop: `
      <svg viewBox="0 0 42 42">
        <defs>
          <linearGradient id="abWaterG" x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stop-color="#f0f9ff"/>
            <stop offset="40%" stop-color="#0ea5e9"/>
            <stop offset="100%" stop-color="#075985"/>
          </linearGradient>
        </defs>
        <path d="M21 3 C21 3 6.5 19 6.5 26.5 A14.5 14.5 0 0 0 35.5 26.5 C35.5 19 21 3 21 3 Z"
          fill="url(#abWaterG)" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/>
        <ellipse cx="15.5" cy="24.5" rx="2.9" ry="5.6" fill="rgba(255,255,255,0.72)" transform="rotate(-16 15.5 24.5)"/>
      </svg>`,
    oilDrop: `
      <svg viewBox="0 0 42 42">
        <defs>
          <linearGradient id="abOilG" x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stop-color="#a8a29e"/>
            <stop offset="42%" stop-color="#292524"/>
            <stop offset="100%" stop-color="#09090b"/>
          </linearGradient>
        </defs>
        <path d="M21 3 C21 3 7 19 7 26.5 A14 14 0 0 0 35 26.5 C35 19 21 3 21 3 Z"
          fill="url(#abOilG)" stroke="#e7e5e4" stroke-width="2.2" stroke-linejoin="round"/>
        <ellipse cx="15.5" cy="24.5" rx="2.6" ry="5" fill="rgba(255,255,255,0.34)" transform="rotate(-16 15.5 24.5)"/>
      </svg>`,
    warehouse: `
      <svg viewBox="0 0 42 42">
        <defs>
          <linearGradient id="abBoxG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#fcd34d"/>
            <stop offset="50%" stop-color="#d97706"/>
            <stop offset="100%" stop-color="#78350f"/>
          </linearGradient>
        </defs>
        <polygon points="21,4 37,12.5 37,29.5 21,38 5,29.5 5,12.5" fill="url(#abBoxG)" stroke="#fef3c7" stroke-width="2.2" stroke-linejoin="round"/>
        <polyline points="5,12.5 21,21 37,12.5" fill="none" stroke="#fef3c7" stroke-width="2"/>
        <line x1="21" y1="21" x2="21" y2="38" stroke="#fef3c7" stroke-width="2"/>
      </svg>`,
    pop: `
      <svg viewBox="0 0 30 30">
        <circle cx="11" cy="10" r="4.5" fill="#fde68a" stroke="#78350f" stroke-width="1.5"/>
        <path d="M3.5 24.5 C3.5 18 18.5 18 18.5 24.5 Z" fill="#f59e0b" stroke="#fef3c7" stroke-width="1.5"/>
        <circle cx="20.5" cy="11.5" r="3.6" fill="#fef08a" stroke="#78350f" stroke-width="1.3"/>
        <path d="M15.5 24.5 C15.5 19.5 26.5 19.5 26.5 24.5 Z" fill="#d97706" stroke="#fef3c7" stroke-width="1.3"/>
      </svg>`,
    worker: `
      <svg viewBox="0 0 32 32">
        <defs>
          <linearGradient id="abHamHead" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f8fafc"/>
            <stop offset="50%" stop-color="#94a3b8"/>
            <stop offset="100%" stop-color="#334155"/>
          </linearGradient>
          <linearGradient id="abHamHandle" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fcd34d"/>
            <stop offset="100%" stop-color="#92400e"/>
          </linearGradient>
        </defs>
        <rect x="13.5" y="12" width="5" height="16.5" rx="2.2" transform="rotate(-38 16 20)" fill="url(#abHamHandle)" stroke="#451a03" stroke-width="1.4"/>
        <path d="M6 10.5 L15.5 3.5 L21.5 11.5 L12 18.5 Z" fill="url(#abHamHead)" stroke="#ffffff" stroke-width="1.5" stroke-linejoin="round"/>
      </svg>`,
    happy: `
      <svg viewBox="0 0 30 30">
        <defs>
          <linearGradient id="abHapG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#86efac"/>
            <stop offset="100%" stop-color="#16a34a"/>
          </linearGradient>
        </defs>
        <circle cx="15" cy="15" r="12" fill="url(#abHapG)" stroke="#f0fdf4" stroke-width="2"/>
        <circle cx="10.8" cy="12" r="1.7" fill="#14532d"/>
        <circle cx="19.2" cy="12" r="1.7" fill="#14532d"/>
        <path d="M9.8 17.5 Q15 22.5 20.2 17.5" fill="none" stroke="#14532d" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`,
    calendar: `
      <svg viewBox="0 0 30 30">
        <rect x="4" y="6" width="22" height="19" rx="4.5" fill="#fef3c7" stroke="#92400e" stroke-width="1.8"/>
        <rect x="4" y="6" width="22" height="6.5" rx="3.5" fill="#d97706"/>
        <circle cx="10.5" cy="18" r="1.6" fill="#78350f"/>
        <circle cx="15" cy="18" r="1.6" fill="#78350f"/>
        <circle cx="19.5" cy="18" r="1.6" fill="#78350f"/>
      </svg>`
  };

  function getZeroStartState() {
    return {
      level: 1,
      xp: 0,
      xpNext: 100,
      coins: 0,
      coinsCap: 1000,
      water: 0,
      waterCap: 100,
      fuel: 0,
      fuelCap: 100,
      storage: { wood: 0, brick: 0, food: 0 },
      storageCap: 100,
      population: 0,
      populationCap: 0,
      buildersTotal: 0,
      buildersBusy: 0,
      satisfaction: 0,
      taxRate: 0,
      seasonIndex: 0,
      buildings: []
    };
  }

  function loadZeroLockFlag() {
    try {
      const v = localStorage.getItem("abadino_zero_lock_v1");
      zeroStartLocked = v !== "0";
    } catch (e) {
      zeroStartLocked = true;
    }
  }

  function saveZeroLockFlag(locked) {
    zeroStartLocked = Boolean(locked);
    try {
      localStorage.setItem("abadino_zero_lock_v1", zeroStartLocked ? "1" : "0");
    } catch (e) {}
  }

  function forceEconomyToZero(st) {
    if (!st || typeof st !== "object") return;
    st.level = 1;
    st.xp = 0;
    st.coins = 0;
    st.water = 0;
    st.fuel = 0;
    st.population = 0;
    st.populationCap = 0;
    st.buildersTotal = 0;
    st.buildersBusy = 0;
    st.satisfaction = 0;
    st.taxRate = 0;
    st.buildings = [];
    st.storage = { wood: 0, brick: 0, food: 0 };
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
          activePetitions: [],
          resolvedIds: [],
          heldOccasions: [],
          lastFeastAt: 0,
          lastTaxForgiveAt: 0,
          nextTemplateIndex: 0,
          lastSpawnAt: 0
        }, saved);
      }
    } catch (e) {}
    return {
      activePetitions: [],
      resolvedIds: [],
      heldOccasions: [],
      lastFeastAt: 0,
      lastTaxForgiveAt: 0,
      nextTemplateIndex: 0,
      lastSpawnAt: 0
    };
  }

  function saveDivanState(d) {
    try { localStorage.setItem("abadino_divan_v1", JSON.stringify(d)); } catch (e) {}
  }

  function syncDivanPetitionsFlow(st) {
    const d = getDivanState();
    if (!hasVillageStarted(st)) {
      return d;
    }

    const now = Date.now();
    const spawnIntervalMs = 150000;
    const shouldSpawnInitial = d.activePetitions.length === 0 && d.resolvedIds.length === 0;
    const shouldSpawnNext = d.activePetitions.length < 3 && (now - (d.lastSpawnAt || 0) >= spawnIntervalMs);

    if (shouldSpawnInitial || shouldSpawnNext) {
      for (let i = 0; i < PETITION_TEMPLATES.length; i++) {
        const idx = (d.nextTemplateIndex + i) % PETITION_TEMPLATES.length;
        const tpl = PETITION_TEMPLATES[idx];
        const alreadyExists = d.activePetitions.some(p => p.id === tpl.id) || d.resolvedIds.includes(tpl.id);
        if (!alreadyExists) {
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

    const breadStatus = food >= 20 ? { label: "مطلوب", ok: true, score: 20 }
      : food > 0 ? { label: "کفاف محدود", ok: true, score: 12 }
      : { label: "ذخیره نشده", ok: false, score: 0 };

    const waterStatus = water >= 20 ? { label: "زلال و کافی", ok: true, score: 20 }
      : water > 0 ? { label: "محدود", ok: true, score: 12 }
      : { label: "ذخیره نشده", ok: false, score: 0 };

    const fuelStatus = fuel >= 15 ? { label: "تامین‌شده", ok: true, score: 15 }
      : fuel > 0 ? { label: "کم‌مقدار", ok: true, score: 8 }
      : { label: "ذخیره نشده", ok: false, score: 0 };

    const taxStatus = taxRate <= 10
      ? { label: `منصفانه (${toFa(taxRate)}٪)`, ok: true, score: 15 }
      : taxRate <= 18
        ? { label: `متوسط (${toFa(taxRate)}٪)`, ok: true, score: 8 }
        : { label: `سنگین (${toFa(taxRate)}٪)`, ok: false, score: 0 };

    const cultureStatus = hasCultureOrSchool
      ? { label: "رونق مکتب و فرهنگ", ok: true, score: 15 }
      : { label: "در انتظار بنای فرهنگی", ok: false, score: 5 };

    const securityStatus = hasSecurity
      ? { label: "پایدار و ایمن", ok: true, score: 15 }
      : { label: "گشت محلی ساده", ok: true, score: 7 };

    const rawSatisfaction = !started
      ? 0
      : Math.min(100, breadStatus.score + waterStatus.score + fuelStatus.score + taxStatus.score + cultureStatus.score + securityStatus.score);

    return {
      breadStatus,
      waterStatus,
      fuelStatus,
      taxStatus,
      cultureStatus,
      securityStatus,
      satisfaction: rawSatisfaction
    };
  }

  function unlockProgressAndApplyDelta(delta = {}, forceUnlock = false) {
    const eco = window.ABADINO_ECONOMY;
    const raw = (eco && typeof eco.getState === "function" && eco.getState()) || getZeroStartState();
    const st = Object.assign(getZeroStartState(), raw, {
      storage: Object.assign({ wood: 0, brick: 0, food: 0 }, raw.storage || {}),
      buildings: Array.isArray(raw.buildings) ? raw.buildings : []
    });

    if (!forceUnlock && !hasVillageStarted(st)) {
      return st;
    }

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
        if (typeof delta.storage[k] === "number") {
          st.storage[k] = Math.max(0, (Number(st.storage[k]) || 0) + delta.storage[k]);
        }
      });
    }

    st.satisfaction = computeNeighborhoodMetrics(st).satisfaction;

    if (eco && typeof eco.getState === "function" && eco.getState()) {
      Object.assign(eco.getState(), st);
    }
    performFullSave();
    renderHUD(st);
    return st;
  }

  function getSafeEconomyState() {
    if (zeroStartLocked) return getZeroStartState();
    const eco = window.ABADINO_ECONOMY;
    if (!eco || typeof eco.getState !== "function") return getZeroStartState();
    const st = eco.getState();
    if (!st || typeof st !== "object") return getZeroStartState();

    let placedFallback = [];
    try {
      const savedPlaced = JSON.parse(localStorage.getItem("abadino_placed_buildings_v1") || "[]");
      if (Array.isArray(savedPlaced)) placedFallback = savedPlaced;
    } catch (e) {}

    const mergedBuildings = (Array.isArray(st.buildings) && st.buildings.length > 0)
      ? st.buildings
      : placedFallback;

    const merged = Object.assign(getZeroStartState(), st, {
      storage: Object.assign({ wood: 0, brick: 0, food: 0 }, st.storage || {}),
      buildings: mergedBuildings
    });

    if (merged.buildings.length === 0) {
      return getZeroStartState();
    }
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
          key.startsWith("abadino_player_")
        ) {
          localStorage.removeItem(key);
        }
      });
    } catch (e) {}
  }

  function resetAccountProgress(playerData = null) {
    purgeAllStoredProgress();
    saveZeroLockFlag(true);
    lastSavedTimeStr = "";

    const eco = window.ABADINO_ECONOMY;
    if (eco) {
      if (typeof eco.reset === "function") {
        eco.reset(playerData || {});
      } else if (typeof eco.loadForPlayer === "function") {
        eco.loadForPlayer(Object.assign({}, playerData || {}, { isNewAccount: true, reset: true }));
      }
      const st = eco.getState ? eco.getState() : null;
      if (st && typeof st === "object") {
        forceEconomyToZero(st);
        if (typeof eco.save === "function") eco.save();
      }
    }

    renderHUD(getZeroStartState());

    if (window.ABADINO_VILLAGE && typeof window.ABADINO_VILLAGE.setBuildings === "function") {
      window.ABADINO_VILLAGE.setBuildings([]);
    }
  }

  function getCaravanData() {
    try {
      const saved = JSON.parse(localStorage.getItem("abadino_caravans_v1") || "null");
      if (saved && Array.isArray(saved.incoming)) return saved;
    } catch (e) {}
    return { incoming: [], outgoing: [] };
  }

  function saveCaravanData(data) {
    try { localStorage.setItem("abadino_caravans_v1", JSON.stringify(data)); } catch (e) {}
  }

  function getCaravanPermissions() {
    try {
      const saved = JSON.parse(localStorage.getItem("abadino_caravan_perm_v1") || "null");
      if (saved && typeof saved === "object") return saved;
    } catch (e) {}
    return {
      allowLodgingProfit: true,
      allowedGoods: {}
    };
  }

  function saveCaravanPermissions(perms) {
    try { localStorage.setItem("abadino_caravan_perm_v1", JSON.stringify(perms)); } catch (e) {}
  }

  function getVillagesData() {
    try {
      const saved = JSON.parse(localStorage.getItem("abadino_neighbors_v1") || "null");
      if (saved && Array.isArray(saved.list)) return saved;
    } catch (e) {}
    return { list: [], chats: {} };
  }

  function saveVillagesData(data) {
    try { localStorage.setItem("abadino_neighbors_v1", JSON.stringify(data)); } catch (e) {}
  }

  function performFullSave() {
    try {
      const stateToSave = getSafeEconomyState();
      if (window.ABADINO_ECONOMY && typeof window.ABADINO_ECONOMY.getState === "function" && window.ABADINO_ECONOMY.getState()) {
        if (!hasVillageStarted(stateToSave)) {
          forceEconomyToZero(window.ABADINO_ECONOMY.getState());
        } else {
          Object.assign(window.ABADINO_ECONOMY.getState(), stateToSave);
        }
        if (typeof window.ABADINO_ECONOMY.save === "function") {
          window.ABADINO_ECONOMY.save();
        }
      }
      const now = new Date();
      lastSavedTimeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const snapshot = {
        savedAt: now.toISOString(),
        savedTimeStr: lastSavedTimeStr,
        accountKey: activeAccountKey,
        zeroStartLocked,
        economy: stateToSave,
        caravans: getCaravanData(),
        caravanPerms: getCaravanPermissions(),
        neighbors: getVillagesData()
      };
      localStorage.setItem("abadino_full_save_v1", JSON.stringify(snapshot));
      return true;
    } catch (e) {
      return false;
    }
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
    if (!stage) {
      hudRoot.style.display = "block";
      return;
    }
    const isHidden = stage.classList.contains("hidden");
    hudRoot.style.display = isHidden ? "none" : "block";
  }

  function injectStyles() {
    if (styleEl) return;
    styleEl = document.createElement("style");
    styleEl.id = "abadino-hud-styles";
    styleEl.textContent = `
      #ab-hud-root {
        position:fixed; inset:0; z-index:250; pointer-events:none;
        font-family:Vazirmatn,sans-serif; direction:rtl; user-select:none;
      }
      #ab-hud-root * { box-sizing:border-box; }
      .ab-ptr { pointer-events:auto; }
      .ab-hidden { display:none !important; }

      @keyframes abFadeInSlow {
        from { opacity:0; }
        to { opacity:1; }
      }
      @keyframes abPopInSlow {
        0% { opacity:0; transform:scale(0.86) translateY(20px); }
        100% { opacity:1; transform:scale(1) translateY(0); }
      }
      @keyframes abPopoverInSlow {
        0% { opacity:0; transform:translateX(-50%) scale(0.88) translateY(-12px); }
        100% { opacity:1; transform:translateX(-50%) scale(1) translateY(0); }
      }

      #stage-village .map-ctrl-btn {
        width:36px !important; height:36px !important; border-radius:12px !important;
        font-size:15px !important; font-weight:900 !important;
        background:linear-gradient(180deg, #52361c 0%, #2a1a0c 52%, #180e06 100%) !important;
        border:2px solid #f5c156 !important;
        box-shadow:0 6px 14px rgba(0,0,0,0.78), inset 0 2px 0 rgba(255,250,220,0.48), inset 0 -2px 4px rgba(0,0,0,0.5) !important;
        transition:transform 0.12s ease !important;
      }
      #stage-village .map-ctrl-btn:active { transform:scale(0.91) !important; }

      .ab-top-center {
        position:fixed; top:7px; left:50%; transform:translateX(-50%);
        display:flex; align-items:center; gap:5px;
        padding:3.5px 10px; border-radius:14px;
        background:linear-gradient(180deg, #432d19 0%, #24160b 52%, #140c06 100%);
        border:2px solid #eab346;
        box-shadow:0 7px 20px rgba(0,0,0,0.78), inset 0 1.5px 0 rgba(255,248,215,0.42), inset 0 -2px 5px rgba(0,0,0,0.55);
        color:#fff9eb; font-size:10.5px; font-weight:900; white-space:nowrap;
        z-index:252;
      }
      .ab-stat-chip {
        display:flex; align-items:center; gap:3.5px;
        padding:2px 4px; border-radius:8px;
        transition:background 0.15s ease, transform 0.12s ease;
      }
      .ab-stat-chip.clickable { cursor:pointer; }
      .ab-stat-chip.clickable:active { background:rgba(255,235,170,0.2); transform:scale(0.95); }
      .ab-stat-chip svg { width:16px; height:16px; filter:drop-shadow(0 2px 2px rgba(0,0,0,0.75)); }
      .ab-sep { width:1.5px; height:14px; background:linear-gradient(180deg, transparent, rgba(245,185,66,0.55), transparent); }

      .ab-right-stack {
        position:fixed; top:45px; right:12px;
        display:flex; flex-direction:column; gap:6px;
        align-items:flex-start;
        z-index:250;
      }
      .ab-clash-bar {
        position:relative; width:118px; height:21px;
        background:linear-gradient(180deg, #130c07 0%, #2a1d13 100%);
        border:2px solid #8a6234; border-radius:9px;
        box-shadow:0 5px 12px rgba(0,0,0,0.78), inset 0 2px 6px rgba(0,0,0,0.92), 0 0 0 1px rgba(0,0,0,0.5);
        padding:2px; display:flex; align-items:center;
        cursor:pointer; transition:transform 0.12s ease, border-color 0.15s ease;
      }
      .ab-clash-bar:active { transform:scale(0.95); border-color:#fde047; }
      .ab-clash-fill {
        position:relative; height:100%; border-radius:6px;
        transition:width 0.3s ease;
        box-shadow:inset 0 -2px 4px rgba(0,0,0,0.4), 0 0 8px rgba(255,255,255,0.16);
      }
      .ab-clash-fill::after {
        content:""; position:absolute; top:1px; left:2px; right:2px; height:48%;
        border-radius:4px;
        background:linear-gradient(180deg, rgba(255,255,255,0.72), rgba(255,255,255,0.06));
      }
      .ab-fill-lvl { background:linear-gradient(180deg, #38bdf8, #0284c7); }
      .ab-fill-coin { background:linear-gradient(180deg, #fde047, #ca8a04); }
      .ab-fill-water { background:linear-gradient(180deg, #67e8f9, #0284c7); }
      .ab-fill-oil { background:linear-gradient(180deg, #a8a29e, #292524); }
      .ab-fill-storage { background:linear-gradient(180deg, #f59e0b, #92400e); }

      .ab-clash-val {
        position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
        padding-right:12px; font-size:10px; font-weight:900; color:#fff;
        text-shadow:0 1.5px 2px #000, 0 0 4px #000; z-index:2;
      }
      .ab-clash-ico {
        position:absolute; right:-10px; top:50%; transform:translateY(-50%);
        width:25px; height:25px; z-index:3;
        filter:drop-shadow(0 3px 4px rgba(0,0,0,0.85));
      }

      .ab-drawer-corner {
        position:fixed; top:0; left:0; z-index:265;
        direction:ltr;
        display:flex; flex-direction:column; align-items:flex-start;
        transform:translate3d(0, calc(-100% + 24px), 0);
        transition:transform 0.65s cubic-bezier(0.16, 1, 0.3, 1);
        will-change:transform;
        backface-visibility:hidden;
      }
      .ab-drawer-corner.open {
        transform:translate3d(0, 0, 0);
      }

      .ab-drawer-panel {
        direction:rtl;
        position:relative;
        width:224px;
        display:flex; flex-direction:column; gap:7px;
        padding:11px 10px 12px;
        background:
          radial-gradient(circle at 15% 20%, rgba(56, 189, 248, 0.14), transparent 55%),
          radial-gradient(circle at 85% 80%, rgba(245, 158, 11, 0.16), transparent 60%),
          repeating-linear-gradient(135deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 2px, transparent 2px, transparent 6px),
          linear-gradient(180deg, #242124 0%, #151316 55%, #0c0b0d 100%);
        border:2px solid #eab308;
        border-top:none;
        border-left:none;
        border-radius:0 0 18px 0;
        box-shadow:
          0 18px 38px rgba(0, 0, 0, 0.92),
          0 0 18px rgba(234, 179, 8, 0.32),
          0 0 28px rgba(56, 189, 248, 0.22),
          inset 0 0 0 1.5px rgba(56, 189, 248, 0.45),
          inset 0 -8px 18px rgba(0, 0, 0, 0.7);
      }
      .ab-drawer-panel::before {
        content:""; position:absolute; left:14px; right:14px; bottom:3px; height:2px;
        border-radius:999px;
        background:linear-gradient(90deg, transparent, #38bdf8, #fde047, #38bdf8, transparent);
        box-shadow:0 0 8px #38bdf8;
      }

      .ab-drawer-header {
        display:flex; align-items:center; justify-content:space-between;
        padding:2px 4px 6px;
        border-bottom:1px solid rgba(250, 204, 21, 0.28);
        font-size:10.5px; font-weight:900; color:#fde047;
        text-shadow:0 0 8px rgba(250, 204, 21, 0.55);
      }
      .ab-drawer-badge {
        padding:1px 6px; border-radius:6px;
        background:rgba(56, 189, 248, 0.16);
        border:1px solid rgba(56, 189, 248, 0.55);
        color:#7dd3fc; font-size:9px;
        box-shadow:0 0 8px rgba(56, 189, 248, 0.35);
      }

      .ab-drawer-item {
        position:relative;
        display:flex; align-items:center; gap:9px;
        padding:8px 10px 8px 9px;
        border-radius:12px;
        background:
          linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.015) 50%, rgba(0,0,0,0.35) 100%),
          linear-gradient(180deg, #2d292e 0%, #19171a 100%);
        border:1.5px solid rgba(234, 179, 8, 0.45);
        box-shadow:
          0 5px 12px rgba(0, 0, 0, 0.65),
          inset 0 1px 0 rgba(255, 255, 255, 0.2),
          inset 0 0 10px rgba(0, 0, 0, 0.55);
        color:#fffbeb; font-family:inherit;
        cursor:pointer; text-align:right;
        overflow:hidden;
        transition:transform 0.14s ease, border-color 0.18s ease, box-shadow 0.18s ease;
      }
      .ab-drawer-item::before {
        content:""; position:absolute; top:6px; bottom:6px; right:3px; width:3px;
        border-radius:999px;
        background:var(--neon-col, #38bdf8);
        box-shadow:0 0 8px var(--neon-col, #38bdf8), 0 0 14px var(--neon-col, #38bdf8);
      }
      .ab-drawer-item::after {
        content:""; position:absolute; inset:0;
        background:linear-gradient(115deg, transparent 35%, rgba(255,255,255,0.09) 50%, transparent 65%);
        pointer-events:none;
      }
      .ab-drawer-item:active {
        transform:scale(0.96);
        border-color:var(--neon-col, #fde047);
        box-shadow:0 0 14px var(--neon-col, rgba(250,204,21,0.55)), inset 0 0 12px rgba(255,255,255,0.14);
      }

      .ab-di-ico {
        width:28px; height:28px; flex-shrink:0;
        display:flex; align-items:center; justify-content:center;
        border-radius:9px; font-size:15px;
        background:radial-gradient(circle at 30% 30%, rgba(255,255,255,0.16), rgba(0,0,0,0.55));
        border:1px solid rgba(255,255,255,0.22);
        box-shadow:0 0 10px rgba(0,0,0,0.6), inset 0 0 6px var(--neon-col, rgba(56,189,248,0.35));
      }
      .ab-di-txt { display:flex; flex-direction:column; gap:1px; min-width:0; }
      .ab-di-title { font-size:11.5px; font-weight:900; color:#fff8e7; text-shadow:0 1px 2px #000; white-space:nowrap; }
      .ab-di-sub { font-size:9.3px; font-weight:600; color:#cbd5e1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }

      .ab-drawer-knob {
        position:relative;
        margin-left:0;
        height:24px;
        padding:0 9px 1px 8px;
        display:flex; align-items:center; justify-content:center; gap:4px;
        background:
          radial-gradient(circle at 50% 0%, rgba(254, 240, 138, 0.32), transparent 70%),
          linear-gradient(180deg, #29252c 0%, #161418 65%, #0b0a0c 100%);
        border:1.8px solid #facc15;
        border-top:none;
        border-left:none;
        border-radius:0 0 11px 0;
        color:#fef08a; font-family:inherit; font-size:10px; font-weight:900;
        line-height:1; cursor:pointer;
        box-shadow:
          0 5px 12px rgba(0, 0, 0, 0.85),
          0 0 10px rgba(250, 204, 21, 0.4),
          inset 0 -2px 4px rgba(56, 189, 248, 0.45);
        transition:transform 0.14s ease, box-shadow 0.18s ease;
      }
      .ab-drawer-knob:active {
        transform:scale(0.94);
        box-shadow:0 3px 10px rgba(0,0,0,0.8), 0 0 16px rgba(56,189,248,0.75);
      }
      .ab-knob-dot {
        width:5px; height:5px; border-radius:50%;
        background:#38bdf8;
        box-shadow:0 0 6px #38bdf8;
      }
      #ab-drawer-arrow {
        color:#fde047;
        text-shadow:0 0 6px rgba(253, 224, 71, 0.8);
      }

      .ab-build-dock {
        position:fixed; bottom:16px; right:14px; z-index:255;
      }
      .ab-build-btn {
        display:flex; align-items:center; gap:8px;
        padding:10px 15px; border-radius:16px;
        background:
          radial-gradient(circle at 20% 20%, rgba(250, 204, 21, 0.22), transparent 60%),
          linear-gradient(180deg, #2b262d 0%, #171418 55%, #0d0b0e 100%);
        border:2px solid #facc15;
        color:#fffbeb; font-family:inherit; cursor:pointer;
        box-shadow:
          0 10px 24px rgba(0, 0, 0, 0.85),
          0 0 16px rgba(250, 204, 21, 0.35),
          inset 0 1.5px 0 rgba(255, 255, 255, 0.32),
          inset 0 -2px 6px rgba(56, 189, 248, 0.35);
        transition:transform 0.15s ease, box-shadow 0.2s ease;
      }
      .ab-build-btn:active {
        transform:scale(0.94);
        box-shadow:0 4px 14px rgba(0,0,0,0.85), 0 0 22px rgba(250,204,21,0.65);
      }
      .ab-build-ico {
        width:28px; height:28px; border-radius:10px;
        display:flex; align-items:center; justify-content:center;
        font-size:16px;
        background:linear-gradient(180deg, #eab308, #a16207);
        border:1px solid #fef08a;
        box-shadow:0 2px 8px rgba(0,0,0,0.5);
      }
      .ab-build-txt { display:flex; flex-direction:column; align-items:flex-start; line-height:1.2; }
      .ab-build-title { font-size:12.5px; font-weight:900; color:#fde68a; }
      .ab-build-sub { font-size:9.5px; color:#cbd5e1; }

      .ab-popover {
        position:fixed; top:46px; left:50%; transform:translateX(-50%);
        width:min(320px, 90vw); z-index:270;
        background:linear-gradient(180deg, #332214 0%, #191009 100%);
        border:2px solid #eab346; border-radius:16px;
        padding:12px 14px; color:#fff8e7;
        box-shadow:0 16px 38px rgba(0,0,0,0.85), inset 0 1.5px 0 rgba(255,245,205,0.3);
        animation:abPopoverInSlow 0.68s cubic-bezier(0.16, 1, 0.3, 1);
      }
      .ab-pop-head {
        display:flex; align-items:center; justify-content:space-between;
        border-bottom:1px solid rgba(245,185,66,0.28); padding-bottom:6px; margin-bottom:8px;
      }
      .ab-pop-title { font-size:13.5px; font-weight:900; color:#fde047; display:flex; align-items:center; gap:6px; }
      .ab-pop-close {
        width:26px; height:26px; border-radius:8px; border:1px solid rgba(245,185,66,0.45);
        background:rgba(255,255,255,0.08); color:#fff; font-size:13px; font-weight:900; cursor:pointer;
      }
      .ab-pop-row {
        display:flex; justify-content:space-between; align-items:center;
        font-size:11.5px; padding:4px 0; border-bottom:1px dashed rgba(255,255,255,0.08);
      }
      .ab-pop-row:last-child { border-bottom:none; }
      .ab-tag-pos { color:#86efac; font-weight:800; }
      .ab-tag-neg { color:#fca5a5; font-weight:800; }
      .ab-pop-note { margin-top:7px; font-size:11px; color:#e7dcc8; line-height:1.65; background:rgba(0,0,0,0.25); padding:6px 8px; border-radius:9px; }

      .ab-modal-bg {
        position:fixed; inset:0; background:rgba(8,6,4,0.76);
        display:flex; align-items:center; justify-content:center; padding:14px; z-index:290;
        backdrop-filter:blur(2px);
        animation:abFadeInSlow 0.68s ease;
      }
      .ab-modal-box {
        width:100%; max-width:450px; max-height:85vh; overflow-y:auto;
        background:linear-gradient(180deg, #322215, #150f0a);
        border:2px solid #eab346; border-radius:18px; padding:14px 16px; color:#fdf5e6;
        box-shadow:0 20px 50px rgba(0,0,0,0.88), inset 0 1.5px 0 rgba(255,242,195,0.28);
        animation:abPopInSlow 0.72s cubic-bezier(0.16, 1, 0.3, 1);
      }
      .ab-modal-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; border-bottom:1px solid rgba(245,185,66,0.28); padding-bottom:9px; }
      .ab-modal-title { font-size:15px; font-weight:900; color:#ffd97d; margin:0; }
      .ab-close-x { width:32px; height:32px; border-radius:10px; border:1.5px solid rgba(245,185,66,0.55); background:linear-gradient(180deg, rgba(255,255,255,0.14), rgba(255,255,255,0.04)); color:#fff8e7; cursor:pointer; font-size:15px; font-weight:900; display:flex; align-items:center; justify-content:center; }
      .ab-close-x:active { transform:scale(0.92); }
      .ab-row-item { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:9px 11px; border-radius:12px; background:rgba(255,255,255,0.055); border:1px solid rgba(245,185,66,0.16); margin-bottom:7px; font-size:12px; }
      .ab-sec-label { font-size:11px; font-weight:800; color:#facc15; margin:6px 2px 6px; opacity:0.9; }
      .ab-tabs { display:flex; gap:4px; margin-bottom:10px; flex-wrap:wrap; }
      .ab-tab-btn { flex:1; min-width:60px; padding:7px 4px; border-radius:10px; border:1px solid rgba(245,185,66,0.35); background:rgba(255,255,255,0.06); color:#e7dcc8; font-family:inherit; font-size:10.5px; font-weight:800; cursor:pointer; }
      .ab-tab-btn.active { background:linear-gradient(180deg, #eab308, #a16207); color:#fff; border-color:#fef08a; }

      .ab-lock-box {
        padding:22px 12px; text-align:center; border-radius:14px;
        background:rgba(0,0,0,0.3); border:1px dashed rgba(245,185,66,0.38);
      }
      .ab-lock-box .lb-ico { font-size:24px; margin-bottom:6px; }
      .ab-lock-box .lb-title { font-size:12.5px; font-weight:900; color:#fde68a; margin-bottom:5px; }
      .ab-lock-box .lb-sub { font-size:11px; color:#cbd5e1; line-height:1.65; }

      .ab-menu-grid { display:grid; grid-template-columns:1fr 1fr; gap:9px; margin-top:4px; }
      .ab-menu-card {
        display:flex; flex-direction:column; align-items:flex-start; gap:5px;
        padding:12px 11px; border-radius:13px;
        background:linear-gradient(180deg, rgba(255,255,255,0.11), rgba(255,255,255,0.03));
        border:1.5px solid rgba(245,185,66,0.42);
        color:#fff9eb; font-family:inherit; cursor:pointer; text-align:right;
        box-shadow:0 5px 12px rgba(0,0,0,0.42);
        transition:transform 0.14s ease, background 0.16s ease;
      }
      .ab-menu-card:active { transform:scale(0.96); background:rgba(245,185,66,0.2); }
      .ab-menu-card .mc-title { font-size:12.5px; font-weight:900; color:#fde68a; }
      .ab-menu-card .mc-sub { font-size:10px; color:#d6cbb8; line-height:1.45; }
      .ab-menu-card.danger { border-color:rgba(248,113,113,0.52); background:linear-gradient(180deg, rgba(185,28,28,0.28), rgba(127,29,29,0.14)); }
      .ab-menu-card.danger .mc-title { color:#fecaca; }

      .ab-slider-wrap { display:flex; align-items:center; gap:8px; width:56%; }
      .ab-slider { width:100%; accent-color:#eab308; cursor:pointer; }

      .ab-textarea, .ab-select, .ab-input {
        width:100%; padding:8px 10px; border-radius:11px;
        background:rgba(12,8,5,0.78); border:1.5px solid rgba(245,185,66,0.4);
        color:#fff8e7; font-family:inherit; font-size:12px; margin-bottom:8px;
      }
      .ab-btn-gold { padding:7px 12px; border-radius:10px; border:1px solid #fde68a; background:linear-gradient(180deg, #e59a2c, #96520b); color:#fff; font-family:inherit; font-size:11px; font-weight:800; cursor:pointer; box-shadow:0 3px 8px rgba(0,0,0,0.45); }
      .ab-btn-gold:disabled { opacity:0.45; cursor:not-allowed; }
      .ab-btn-dark { padding:7px 12px; border-radius:10px; border:1px solid rgba(245,185,66,0.45); background:rgba(255,255,255,0.08); color:#fde68a; font-family:inherit; font-size:11px; font-weight:800; cursor:pointer; }
      .ab-btn-dark:disabled { opacity:0.45; cursor:not-allowed; }
      .ab-btn-danger { padding:7px 12px; border-radius:10px; border:1px solid #fca5a5; background:linear-gradient(180deg, #dc2626, #991b1b); color:#fff; font-family:inherit; font-size:11px; font-weight:800; cursor:pointer; }
      .ab-toast { position:fixed; top:48px; left:50%; transform:translateX(-50%); z-index:300; padding:6px 14px; border-radius:11px; background:rgba(20,83,45,0.95); border:1px solid #4ade80; color:#fff; font-size:11.5px; font-weight:800; box-shadow:0 8px 20px rgba(0,0,0,0.5); }
      .ab-toast.err { background:rgba(127,29,29,0.96); border-color:#f87171; }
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
    return `
      <div class="ab-lock-box">
        <div class="lb-ico">${icon}</div>
        <div class="lb-title">${title}</div>
        <div class="lb-sub">${sub}</div>
      </div>
    `;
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
        <div class="ab-pop-note">${
          st.populationCap === 0
            ? "هنوز خانه‌ای ساخته نشده است. با ساخت خانه مسکونی، جمعیت و ظرفیت سکونت شکل می‌گیرد."
            : "وضعیت سکونت اهالی در حال پایش است."
        }</div>
      `;
    } else if (kind === "worker") {
      const free = Math.max(0, st.buildersTotal - st.buildersBusy);
      title = "🔨 وضعیت کارگران و بناها";
      body = `
        <div class="ab-pop-row"><span>کارگران آماده به کار</span><strong class="ab-tag-pos">${toFa(free)} نفر</strong></div>
        <div class="ab-pop-row"><span>کارگران مشغول ساخت‌وساز</span><strong>${toFa(st.buildersBusy)} نفر</strong></div>
        <div class="ab-pop-row"><span>کل کارگران آبادی</span><strong>${toFa(st.buildersTotal)} نفر</strong></div>
        <div class="ab-pop-note">با ساخت دارالحکومه و ارتقای آن، کارگران جدید به آبادی اضافه می‌شوند.</div>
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

    popoverEl.innerHTML = `
      <div class="ab-pop-head">
        <span class="ab-pop-title">${title}</span>
        <button class="ab-pop-close" id="ab-pop-x">✕</button>
      </div>
      <div>${body}</div>
    `;
    popoverEl.querySelector("#ab-pop-x").addEventListener("click", closePopover);
    popoverEl.classList.remove("ab-hidden");
  }

  function openResourceModal(resKey) {
    const st = getSafeEconomyState();

    if (resKey === "storage") {
      openTreasury();
      return;
    }

    if (resKey === "level") {
      openModal(`⭐ سطح آبادی (سطح ${toFa(st.level)})`, `
        <div class="ab-row-item"><span>امتیاز تجربه فعلی</span><strong>${toFa(st.xp)} / ${toFa(st.xpNext)}</strong></div>
        <div class="ab-row-item"><span>تعداد بناهای فعال</span><strong>${toFa((st.buildings || []).length)} سازه</strong></div>
        <div class="ab-row-item"><span>ظرفیت کارگران</span><strong>${toFa(st.buildersTotal)} بنا</strong></div>
        <div class="ab-pop-note">با ساخت سازه‌ها و توسعه آبادی، تجربه و سطح شما به‌صورت منطقی بالا می‌رود.</div>
      `);
    } else if (resKey === "coins") {
      const dailyTax = Math.round(st.population * (st.taxRate * 0.45));
      openModal("🪙 خزانه سکه و مالیات", `
        <div class="ab-row-item"><span>موجودی خزانه</span><strong>${toFa(st.coins)} / ${toFa(st.coinsCap)} سکه</strong></div>
        <div class="ab-row-item"><span>درآمد مالیات روزانه</span><strong class="ab-tag-pos">+${toFa(dailyTax)} سکه</strong></div>
        <div class="ab-row-item"><span>نرخ فعلی مالیات</span><strong>${toFa(st.taxRate)}٪</strong></div>
        <div style="display:flex;justify-content:flex-end;margin-top:8px;">
          <button class="ab-btn-gold" id="ab-go-treasury">مدیریت خزانه و تغییر مالیات</button>
        </div>
      `).querySelector("#ab-go-treasury").addEventListener("click", openTreasury);
    } else if (resKey === "water") {
      openModal("💧 ذخایر آب زلال", `
        <div class="ab-row-item"><span>ذخیره فعلی آب</span><strong>${toFa(st.water)} / ${toFa(st.waterCap)} واحد</strong></div>
        <div class="ab-row-item"><span>مصرف روزانه</span><strong class="ab-tag-neg">-${toFa(Math.max(0, Math.round(st.population * 0.4)))} واحد</strong></div>
        <div class="ab-pop-note">ذخیره آب از صفر آغاز می‌شود و با ساخت سازه‌های آبی افزایش می‌یابد.</div>
      `);
    } else if (resKey === "oil") {
      openModal("🛢️ ذخایر نفت و سوخت", `
        <div class="ab-row-item"><span>ذخیره فعلی نفت</span><strong>${toFa(st.fuel)} / ${toFa(st.fuelCap)} بشکه</strong></div>
        <div class="ab-row-item"><span>وضعیت مصرف</span><strong>روشنایی شب و کارگاه‌ها</strong></div>
        <div class="ab-pop-note">ذخیره نفت از صفر شروع می‌شود و با پیشرفت و تجارت از شهرهای کنار دریا بالا می‌آید.</div>
      `);
    }
  }

  // نوار شناور پایین برای تأیید یا لغو جانمایی سازه روی دشت
  function showPlacementBar(title) {
    let bar = hudRoot.querySelector("#ab-place-bar");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "ab-place-bar";
      bar.className = "ab-ptr";
      bar.style.cssText = "position:fixed;bottom:18px;left:50%;transform:translateX(-50%);z-index:280;display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 14px;border-radius:16px;background:linear-gradient(180deg,#2d2216,#150f09);border:2px solid #facc15;box-shadow:0 12px 30px rgba(0,0,0,0.88);width:min(320px,90vw);";
      hudRoot.appendChild(bar);
    }
    bar.innerHTML = `
      <div style="font-size:11.5px;font-weight:900;color:#fde68a;text-align:center;">📍 جانمایی ${title} (روی زمین لمس کنید)</div>
      <div style="display:flex;gap:8px;width:100%;">
        <button class="ab-btn-gold" id="ab-plc-ok" style="flex:1;">✅ تأیید ساخت</button>
        <button class="ab-btn-danger" id="ab-plc-cancel" style="flex:1;">✕ انصراف</button>
      </div>
    `;
    bar.classList.remove("ab-hidden");
    const dock = hudRoot.querySelector("#ab-build-dock");
    if (dock) dock.classList.add("ab-hidden");

    bar.querySelector("#ab-plc-ok").onclick = () => {
      if (!window.ABADINO_VILLAGE || !window.ABADINO_VILLAGE.confirmBuildingPlacement) return;
      const res = window.ABADINO_VILLAGE.confirmBuildingPlacement();
      if (!res.ok) {
        toast(res.reason, true);
        return;
      }
      bar.classList.add("ab-hidden");
      if (dock) dock.classList.remove("ab-hidden");

      const eco = window.ABADINO_ECONOMY;
      if (eco && typeof eco.getState === "function" && eco.getState()) {
        const st = eco.getState();
        st.buildings = Array.isArray(st.buildings) ? st.buildings : [];
        st.buildings.push(res.building);
      }
      unlockProgressAndApplyDelta({ buildersTotal: 2, xp: 30 }, true);
      toast("🏛️ دارالحکومه با شکوه بنا شد! آبادی شما رسماً آغاز به کار کرد.");
    };

    bar.querySelector("#ab-plc-cancel").onclick = () => {
      if (window.ABADINO_VILLAGE && window.ABADINO_VILLAGE.cancelBuildingPlacement) {
        window.ABADINO_VILLAGE.cancelBuildingPlacement();
      }
      bar.classList.add("ab-hidden");
      if (dock) dock.classList.remove("ab-hidden");
    };
  }

  // پنجره ساخت‌وساز و عمران (با دسته «مدیریتی» و کارت دارالحکومه)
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
      body.innerHTML = `
        <div class="ab-row-item" style="flex-direction:column;align-items:flex-start;gap:7px;">
          <div style="display:flex;justify-content:space-between;width:100%;align-items:center;">
            <strong style="color:#fde047;font-size:13px;">🏰 دارالحکومه (ارگ مرکزی آبادی)</strong>
            <span style="font-size:10px;padding:2px 7px;border-radius:7px;background:rgba(74,222,128,0.16);color:#86efac;">${hasDarol ? "ساخته‌شده" : "رایگان (شروع)"}</span>
          </div>
          <div style="font-size:11px;color:#e7dcc8;line-height:1.65;">
            عمارت دوطبقه تاریخی با حیاط چهارباغ، حوض فیروزه‌ای، ۴ دروازه و ۴ برج دیده‌بانی. با ساخت آن، ۲ کارگر، دیوان کدخدا و کاروان‌سرا فعال می‌شوند.
          </div>
          <button class="ab-btn-gold" id="ab-build-darol" style="width:100%;" ${hasDarol ? "disabled" : ""}>
            ${hasDarol ? "✅ دارالحکومه در آبادی ساخته شده است" : "📍 جانمایی و ساخت دارالحکومه"}
          </button>
        </div>
      `;
      const btn = body.querySelector("#ab-build-darol");
      if (btn && !hasDarol) {
        btn.addEventListener("click", () => {
          closeModal();
          if (window.ABADINO_VILLAGE && window.ABADINO_VILLAGE.startBuildingPlacement) {
            window.ABADINO_VILLAGE.startBuildingPlacement({ type: "darol_hokomeh", name: "دارالحکومه" });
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
    const coinPct = !started ? 0 : Math.min(100, Math.max(0, Math.round(((Number(st.coins) || 0) / Math.max(1, Number(st.coinsCap) || 1000)) * 100)));
    const waterPct = !started ? 0 : Math.min(100, Math.max(0, Math.round(((Number(st.water) || 0) / Math.max(1, Number(st.waterCap) || 100)) * 100)));
    const fuelPct = !started ? 0 : Math.min(100, Math.max(0, Math.round(((Number(st.fuel) || 0) / Math.max(1, Number(st.fuelCap) || 100)) * 100)));

    const used = !started ? 0 : ((Number(st.storage.wood) || 0) + (Number(st.storage.brick) || 0) + (Number(st.storage.food) || 0));
    const storagePct = Math.min(100, Math.max(0, Math.round((used / Math.max(1, Number(st.storageCap) || 100)) * 100)));

    const seasons = (window.ABADINO_ECONOMY && window.ABADINO_ECONOMY.SEASONS) || [{ name: "بهار" }];
    const season = seasons[st.seasonIndex] || seasons[0];
    const dateStr = (window.ABADINO_ECONOMY && typeof window.ABADINO_ECONOMY.getDateString === "function")
      ? window.ABADINO_ECONOMY.getDateString()
      : "۱ فروردین ۱۲۸۰";

    hudRoot.querySelector("#ab-bar-lvl").style.width = `${xpPct}%`;
    hudRoot.querySelector("#ab-val-lvl").textContent = `سطح ${toFa(started ? (st.level || 1) : 1)}`;

    hudRoot.querySelector("#ab-bar-coin").style.width = `${coinPct}%`;
    hudRoot.querySelector("#ab-val-coin").textContent = toFa(started ? (st.coins || 0) : 0);

    hudRoot.querySelector("#ab-bar-water").style.width = `${waterPct}%`;
    hudRoot.querySelector("#ab-val-water").textContent = toFa(started ? (st.water || 0) : 0);

    hudRoot.querySelector("#ab-bar-oil").style.width = `${fuelPct}%`;
    hudRoot.querySelector("#ab-val-oil").textContent = toFa(started ? (st.fuel || 0) : 0);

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
    if (hudRoot && !hudRoot.isConnected) {
      hudRoot = null;
    }
    if (hudRoot) {
      syncHudVisibilityWithVillageStage();
      renderHUD(getSafeEconomyState());
      return;
    }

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
        <div class="ab-clash-bar" data-res="level" title="جزئیات سطح">
          <div class="ab-clash-ico">${SVG_ICONS.starLevel}</div>
          <div class="ab-clash-fill ab-fill-lvl" id="ab-bar-lvl" style="width:0%;"></div>
          <div class="ab-clash-val" id="ab-val-lvl">سطح ۱</div>
        </div>
        <div class="ab-clash-bar" data-res="coins" title="جزئیات سکه">
          <div class="ab-clash-ico">${SVG_ICONS.coin}</div>
          <div class="ab-clash-fill ab-fill-coin" id="ab-bar-coin" style="width:0%;"></div>
          <div class="ab-clash-val" id="ab-val-coin">۰</div>
        </div>
        <div class="ab-clash-bar" data-res="water" title="جزئیات آب">
          <div class="ab-clash-ico">${SVG_ICONS.waterDrop}</div>
          <div class="ab-clash-fill ab-fill-water" id="ab-bar-water" style="width:0%;"></div>
          <div class="ab-clash-val" id="ab-val-water">۰</div>
        </div>
        <div class="ab-clash-bar" data-res="oil" title="جزئیات نفت">
          <div class="ab-clash-ico">${SVG_ICONS.oilDrop}</div>
          <div class="ab-clash-fill ab-fill-oil" id="ab-bar-oil" style="width:0%;"></div>
          <div class="ab-clash-val" id="ab-val-oil">۰</div>
        </div>
        <div class="ab-clash-bar" data-res="storage" title="خزانه و انبار">
          <div class="ab-clash-ico">${SVG_ICONS.warehouse}</div>
          <div class="ab-clash-fill ab-fill-storage" id="ab-bar-storage" style="width:0%;"></div>
          <div class="ab-clash-val" id="ab-val-storage">انبار ۰٪</div>
        </div>
      </div>

      <div class="ab-drawer-corner ab-ptr" id="ab-drawer-corner">
        <div class="ab-drawer-panel" id="ab-drawer-panel">
          <div class="ab-drawer-header">
            <span>🏛️ دیوان و فرماندهی</span>
            <span class="ab-drawer-badge">آبادینو</span>
          </div>

          <button class="ab-drawer-item" data-act="settings" style="--neon-col:#38bdf8;">
            <span class="ab-di-ico">⚙️</span>
            <span class="ab-di-txt">
              <span class="ab-di-title">تنظیمات و منو</span>
              <span class="ab-di-sub">ذخیره، آموزش، گزارش و خروج</span>
            </span>
          </button>

          <button class="ab-drawer-item" data-act="divan" style="--neon-col:#facc15;">
            <span class="ab-di-ico">📜</span>
            <span class="ab-di-txt">
              <span class="ab-di-title">دیوان کدخدا</span>
              <span class="ab-di-sub">عریضه مردم، محله‌ها و فرمان‌ها</span>
            </span>
          </button>

          <button class="ab-drawer-item" data-act="caravan" style="--neon-col:#fb923c;">
            <span class="ab-di-ico">🐫</span>
            <span class="ab-di-txt">
              <span class="ab-di-title">کاروان‌سرا و تجارت</span>
              <span class="ab-di-sub">کاروان‌ها، سفارش، مجوز فروش و بازارچه</span>
            </span>
          </button>

          <button class="ab-drawer-item" data-act="villages" style="--neon-col:#4ade80;">
            <span class="ab-di-ico">🏘️</span>
            <span class="ab-di-txt">
              <span class="ab-di-title">آبادی‌ها و همسایگان</span>
              <span class="ab-di-sub">فهرست آبادی‌ها، پیمان و گفت‌وگو</span>
            </span>
          </button>
        </div>

        <button class="ab-drawer-knob" id="ab-drawer-knob" title="منوی فرماندهی">
          <span class="ab-knob-dot"></span>
          <span id="ab-drawer-arrow">▼</span>
        </button>
      </div>

      <div class="ab-build-dock ab-ptr" id="ab-build-dock">
        <button class="ab-build-btn" id="ab-btn-build">
          <span class="ab-build-ico">🏛️</span>
          <span class="ab-build-txt">
            <span class="ab-build-title">ساخت‌وساز</span>
            <span class="ab-build-sub">فهرست سازه‌ها</span>
          </span>
        </button>
      </div>

      <div class="ab-popover ab-ptr ab-hidden" id="ab-popover"></div>

      <div class="ab-modal-bg ab-ptr ab-hidden" id="ab-modal-bg">
        <div class="ab-modal-box" id="ab-modal-box"></div>
      </div>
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

    hudRoot.querySelectorAll(".ab-clash-bar").forEach(bar => {
      bar.addEventListener("click", () => openResourceModal(bar.dataset.res));
    });

    hudRoot.querySelector("#ab-drawer-knob").addEventListener("click", () => {
      closePopover();
      isDrawerOpen = !isDrawerOpen;
      syncDrawer();
    });

    hudRoot.querySelectorAll(".ab-drawer-item").forEach(btn => {
      btn.addEventListener("click", () => {
        isDrawerOpen = false;
        syncDrawer();
        const act = btn.dataset.act;
        if (act === "settings") openQuickMenu();
        else if (act === "divan") openDivanModal("petitions");
        else if (act === "caravan") openCaravanModal("incoming");
        else if (act === "villages") openVillagesModal();
      });
    });

    modalEl.addEventListener("click", e => {
      if (e.target === modalEl && !isModalLocked) closeModal();
    });

    clearInterval(visibilitySyncTimer);
    visibilitySyncTimer = setInterval(syncHudVisibilityWithVillageStage, 400);

    clearInterval(divanStreamTimer);
    divanStreamTimer = setInterval(() => {
      const st = getSafeEconomyState();
      if (!hasVillageStarted(st)) return;
      const d = syncDivanPetitionsFlow(st);
      if (d.activePetitions.length > 0 && modalEl && !modalEl.classList.contains("ab-hidden")) {
        const titleEl = modalEl.querySelector(".ab-modal-title");
        if (titleEl && titleEl.textContent.includes("دیوان کدخدا")) {
          const activeTab = modalEl.querySelector(".ab-tab-btn.active")?.dataset.t || "petitions";
          if (activeTab === "petitions") openDivanModal("petitions");
        }
      }
    }, 30000);

    renderHUD(getSafeEconomyState());
    if (!attachEconomyListener()) {
      clearInterval(fallbackTickTimer);
      fallbackTickTimer = setInterval(() => {
        if (attachEconomyListener()) {
          clearInterval(fallbackTickTimer);
          fallbackTickTimer = null;
        }
      }, 300);
    }
  }

  function openModal(title, html, locked = false) {
    closePopover();
    isModalLocked = locked;
    const box = hudRoot.querySelector("#ab-modal-box");
    const closeBtnHtml = locked ? "" : `<button class="ab-close-x" id="ab-m-close" title="بستن و ادامه بازی">✕</button>`;
    box.innerHTML = `<div class="ab-modal-head"><h3 class="ab-modal-title">${title}</h3>${closeBtnHtml}</div><div>${html}</div>`;
    const closeBtn = box.querySelector("#ab-m-close");
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    modalEl.classList.remove("ab-hidden");
    return box;
  }
  function closeModal() {
    isModalLocked = false;
    if (modalEl) modalEl.classList.add("ab-hidden");
  }

  function openTutorialVideoModal(isMandatory = false) {
    const box = openModal("🎬 آموزش جامع آبادی", `
      <div style="font-size:11.5px;color:#e7dcc8;margin-bottom:8px;line-height:1.6;">
        ${isMandatory
          ? "خوش آمدید! لطفاً این ویدیوی آموزشی کوتاه را تا پایان تماشا کنید تا با تمام بخش‌های آبادی آشنا شوید."
          : "ویدیوی آموزش کامل مدیریت آبادی، منابع و ساخت‌وساز:"}
      </div>
      <div style="position:relative;border-radius:12px;overflow:hidden;border:1.5px solid rgba(245,185,66,0.45);background:#000;margin-bottom:10px;">
        <video id="ab-tut-video" src="tutorial.mp4" controls playsinline style="width:100%;max-height:52vh;display:block;background:#000;"></video>
        <div id="ab-tut-fallback" class="ab-hidden" style="padding:20px 12px;text-align:center;font-size:11.5px;color:#fde68a;line-height:1.7;">
          فایل ویدیوی آموزش (<strong>tutorial.mp4</strong>) هنوز در پوشه بازی قرار داده نشده است.<br>
          <span style="color:#cbd5e1;font-size:10.5px;">هر زمان فایل tutorial.mp4 را اضافه کنید، به صورت خودکار اینجا پخش می‌شود.</span>
        </div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        ${isMandatory
          ? `<button class="ab-btn-gold" id="ab-tut-done" disabled style="width:100%;">⏳ پس از پایان ویدیو دکمه ورود فعال می‌شود...</button>`
          : `<button class="ab-btn-dark" id="ab-tut-back">بازگشت به منو</button>`}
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
      doneBtn.onclick = () => {
        try { localStorage.setItem("abadino_tutorial_seen_v1", "1"); } catch (e) {}
        closeModal();
      };
    };

    if (videoEl) {
      videoEl.addEventListener("ended", unlockMandatory);
      videoEl.addEventListener("error", () => {
        videoEl.classList.add("ab-hidden");
        if (fallbackEl) fallbackEl.classList.remove("ab-hidden");
        unlockMandatory();
      });
      videoEl.play().catch(() => {});
    }

    if (backBtn) backBtn.addEventListener("click", openQuickMenu);
  }

  function openTreasury() {
    const eco = window.ABADINO_ECONOMY, st = getSafeEconomyState();
    const started = hasVillageStarted(st);
    const used = started && eco && typeof eco.getStorageUsed === "function"
      ? eco.getStorageUsed()
      : (st.storage.wood + st.storage.brick + st.storage.food);
    const dailyTax = Math.round(st.population * (st.taxRate * 0.45));

    const box = openModal("📦 خزانه، انبار و مالیات", `
      <div class="ab-sec-label">موجودی کالاهای انبار (${toFa(used)} / ${toFa(st.storageCap)})</div>
      <div class="ab-row-item"><span>🪵 چوب و الوار</span><strong>${toFa(st.storage.wood)} واحد</strong></div>
      <div class="ab-row-item"><span>🧱 خشت و آجر</span><strong>${toFa(st.storage.brick)} واحد</strong></div>
      <div class="ab-row-item"><span>🍞 گندم و نان</span><strong>${toFa(st.storage.food)} واحد</strong></div>

      <div class="ab-sec-label" style="margin-top:10px;">مدیریت مالیات آبادی</div>
      ${!started
        ? `<div class="ab-pop-note">تنظیم مالیات پس از شروع ساخت‌وساز و شکل‌گیری آبادی فعال می‌شود.</div>`
        : `
          <div class="ab-row-item">
            <span>نرخ مالیات: <strong id="ab-tax-lbl">${toFa(st.taxRate)}٪</strong></span>
            <div class="ab-slider-wrap">
              <input type="range" min="0" max="25" value="${st.taxRate}" class="ab-slider" id="ab-tax-slider">
            </div>
          </div>
          <div class="ab-row-item">
            <span>درآمد تخمینی روزانه</span>
            <strong class="ab-tag-pos" id="ab-tax-inc">+${toFa(dailyTax)} سکه</strong>
          </div>
        `}
    `);

    const slider = box.querySelector("#ab-tax-slider");
    if (slider) {
      slider.addEventListener("input", () => {
        const val = Number(slider.value);
        st.taxRate = val;
        if (eco && typeof eco.getState === "function" && eco.getState()) eco.getState().taxRate = val;
        box.querySelector("#ab-tax-lbl").textContent = `${toFa(val)}٪`;
        box.querySelector("#ab-tax-inc").textContent = `+${toFa(Math.round(st.population * (val * 0.45)))} سکه`;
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
        body.innerHTML = renderNotStartedBox(
          "📜",
          "هنوز آبادی شکل نگرفته است",
          "تا زمانی که ساخت‌وساز در آبادی آغاز نشود، هیچ عریضه‌ای ثبت نمی‌شود. پس از ساخت دارالحکومه، عریضه‌های اهالی به تدریج به دیوان می‌رسند."
        );
      } else if (!divan.activePetitions.length) {
        body.innerHTML = renderNotStartedBox(
          "📜",
          "در حال حاضر عریضه جدیدی روی میز دیوان نیست",
          "عریضه‌های جدید به صورت تدریجی و هر چند دقیقه یک‌بار برای بررسی کدخدا ارسال می‌شوند."
        );
      } else {
        body.innerHTML = divan.activePetitions.map(pet => `
          <div class="ab-row-item" style="flex-direction:column;align-items:flex-start;gap:6px;">
            <div style="display:flex;justify-content:space-between;width:100%;align-items:center;">
              <strong style="color:#fde047;">${pet.author}</strong>
              <span style="font-size:10px;padding:2px 7px;border-radius:7px;background:rgba(56,189,248,0.15);color:#7dd3fc;">${pet.tag}</span>
            </div>
            <p style="margin:0;font-size:11px;color:#e7dcc8;line-height:1.65;">${pet.text}</p>
            <div style="display:flex;justify-content:space-between;align-items:center;width:100%;margin-top:2px;">
              <span style="font-size:10px;color:#86efac;">پاداش یک‌باره: +${toFa(pet.rewardCoins)} سکه • +${toFa(pet.rewardXp)} تجربه</span>
              <button class="ab-btn-gold" data-pet-resolve="${pet.id}">رسیدگی و تایید</button>
            </div>
          </div>
        `).join("");

        body.querySelectorAll("[data-pet-resolve]").forEach(btn => {
          btn.addEventListener("click", () => {
            const petId = btn.dataset.petResolve;
            const currentDivan = getDivanState();
            const targetPet = currentDivan.activePetitions.find(p => p.id === petId);
            if (!targetPet || currentDivan.resolvedIds.includes(petId)) {
              toast("این عریضه قبلاً رسیدگی شده است", true);
              openDivanModal("petitions");
              return;
            }

            const curSt = getSafeEconomyState();
            if (!hasVillageStarted(curSt)) {
              toast("ابتدا باید ساخت‌وساز در آبادی آغاز شود", true);
              return;
            }
            if (!checkPetitionRequirement(targetPet, curSt)) {
              toast("شرایط این عریضه هنوز فراهم نشده است", true);
              return;
            }

            currentDivan.activePetitions = currentDivan.activePetitions.filter(p => p.id !== petId);
            currentDivan.resolvedIds.push(petId);
            currentDivan.lastSpawnAt = Date.now();
            saveDivanState(currentDivan);

            unlockProgressAndApplyDelta({
              coins: targetPet.rewardCoins,
              xp: targetPet.rewardXp
            });

            toast(`عریضه رسیدگی شد! +${toFa(targetPet.rewardCoins)} سکه و +${toFa(targetPet.rewardXp)} تجربه`);
            openDivanModal("petitions");
          });
        });
      }
    } else if (tab === "mood") {
      if (!started) {
        body.innerHTML = renderNotStartedBox(
          "🏘️",
          "محله‌ای هنوز ساخته نشده است",
          "پس از شروع ساخت‌وساز، وضعیت دقیق نان، آب، سوخت، فرهنگ، امنیت و رضایت اهالی اینجا نمایش داده می‌شود."
        );
      } else {
        body.innerHTML = `
          <div class="ab-row-item"><span>😊 میزان رضایت عمومی</span><strong>${toFa(metrics.satisfaction)}٪</strong></div>
          <div class="ab-row-item"><span>🍞 آذوقه و نان</span><strong class="${metrics.breadStatus.ok ? "ab-tag-pos" : ""}">${metrics.breadStatus.label} (${toFa(st.storage.food)})</strong></div>
          <div class="ab-row-item"><span>💧 آب زلال و قنات</span><strong class="${metrics.waterStatus.ok ? "ab-tag-pos" : ""}">${metrics.waterStatus.label} (${toFa(st.water)})</strong></div>
          <div class="ab-row-item"><span>🛢️ روشنایی و سوخت</span><strong class="${metrics.fuelStatus.ok ? "ab-tag-pos" : ""}">${metrics.fuelStatus.label} (${toFa(st.fuel)})</strong></div>
          <div class="ab-row-item"><span>📚 مکتب و فرهنگ محله</span><strong class="${metrics.cultureStatus.ok ? "ab-tag-pos" : ""}">${metrics.cultureStatus.label}</strong></div>
          <div class="ab-row-item"><span>🛡️ امنیت و حراست</span><strong class="${metrics.securityStatus.ok ? "ab-tag-pos" : ""}">${metrics.securityStatus.label}</strong></div>
          <div class="ab-row-item"><span>⚖️ عدالت مالیاتی</span><strong class="${metrics.taxStatus.ok ? "ab-tag-pos" : "ab-tag-neg"}">${metrics.taxStatus.label}</strong></div>
        `;
      }
    } else {
      if (!started) {
        body.innerHTML = renderNotStartedBox(
          "⚖️",
          "فرمان‌های کدخدا فعلاً غیرفعال است",
          "تا زمانی که فعالیت و ساخت‌وساز در آبادی شروع نشده، امکان صدور فرمان یا برگزاری جشن وجود ندارد."
        );
      } else {
        const now = Date.now();
        const occasionDone = (divan.heldOccasions || []).includes(irDate.occasionKey);
        const feastCooldownMs = 10 * 60 * 1000;
        const feastReady = now - (divan.lastFeastAt || 0) >= feastCooldownMs;
        const taxCooldownMs = 10 * 60 * 1000;
        const taxReady = st.taxRate > 0 && (now - (divan.lastTaxForgiveAt || 0) >= taxCooldownMs);

        body.innerHTML = `
          <div class="ab-row-item" style="flex-direction:column;align-items:flex-start;gap:4px;">
            <div style="display:flex;justify-content:space-between;width:100%;">
              <strong style="color:#fde047;">🗓️ تقویم ایرانی: ${irDate.formatted}</strong>
              <span style="font-size:10px;color:#7dd3fc;">مناسبت: ${irDate.occasion.title}</span>
            </div>
            <div style="font-size:10.5px;color:#cbd5e1;">${irDate.occasion.note}</div>
          </div>

          <div class="ab-row-item">
            <div><strong>🎉 برگزاری ${irDate.occasion.title}</strong><div style="font-size:10px;color:#d6cbb8;">هزینه: ۵۰ سکه • یک‌بار در این مناسبت (+۳۰ تجربه)</div></div>
            <button class="ab-btn-gold" id="ab-dec-occasion" ${occasionDone ? "disabled" : ""}>${occasionDone ? "برگزار شد" : "برگزاری جشن"}</button>
          </div>

          <div class="ab-row-item">
            <div><strong>🍚 جشن و اطعام عمومی</strong><div style="font-size:10px;color:#d6cbb8;">هزینه: ۱۰۰ سکه • افزایش رضایت (+۲۰ تجربه)</div></div>
            <button class="ab-btn-gold" id="ab-dec-feast" ${!feastReady ? "disabled" : ""}>${feastReady ? "صدور فرمان" : "در انتظار نوبت"}</button>
          </div>

          <div class="ab-row-item">
            <div><strong>🕊️ بخشش مالیات امروز</strong><div style="font-size:10px;color:#d6cbb8;">تنظیم مالیات روی ۰٪</div></div>
            <button class="ab-btn-dark" id="ab-dec-tax" ${!taxReady ? "disabled" : ""}>${st.taxRate <= 0 ? "مالیات ۰٪ است" : (taxReady ? "صدور فرمان" : "صادر شده")}</button>
          </div>
        `;

        body.querySelector("#ab-dec-occasion").addEventListener("click", () => {
          const curDivan = getDivanState();
          if ((curDivan.heldOccasions || []).includes(irDate.occasionKey)) return;
          const curSt = getSafeEconomyState();
          if (curSt.coins < 50) { toast("سکه کافی برای برگزاری جشن مناسبتی ندارید", true); return; }

          curDivan.heldOccasions = curDivan.heldOccasions || [];
          curDivan.heldOccasions.push(irDate.occasionKey);
          saveDivanState(curDivan);

          unlockProgressAndApplyDelta({ coins: -50, xp: 30 });
          toast(`جشن «${irDate.occasion.title}» با شکوه برگزار شد! +۳۰ تجربه`);
          openDivanModal("decrees");
        });

        body.querySelector("#ab-dec-feast").addEventListener("click", () => {
          const curDivan = getDivanState();
          if (Date.now() - (curDivan.lastFeastAt || 0) < feastCooldownMs) return;
          const curSt = getSafeEconomyState();
          if (curSt.coins < 100) { toast("سکه کافی برای اطعام عمومی ندارید", true); return; }

          curDivan.lastFeastAt = Date.now();
          saveDivanState(curDivan);

          unlockProgressAndApplyDelta({ coins: -100, xp: 20 });
          toast("فرمان اطعام عمومی صادر شد! +۲۰ تجربه");
          openDivanModal("decrees");
        });

        body.querySelector("#ab-dec-tax").addEventListener("click", () => {
          const curDivan = getDivanState();
          const curSt = getSafeEconomyState();
          if (curSt.taxRate <= 0 || (Date.now() - (curDivan.lastTaxForgiveAt || 0) < taxCooldownMs)) return;

          curDivan.lastTaxForgiveAt = Date.now();
          saveDivanState(curDivan);

          curSt.taxRate = 0;
          if (window.ABADINO_ECONOMY && typeof window.ABADINO_ECONOMY.getState === "function" && window.ABADINO_ECONOMY.getState()) {
            window.ABADINO_ECONOMY.getState().taxRate = 0;
          }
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
      body.innerHTML = renderNotStartedBox(
        "🐫",
        "کاروان‌سرا و تجارت هنوز فعال نشده است",
        "تا زمانی که ساخت‌وساز آبادی آغاز نشود، امکان اعزام کاروان، تنظیم مجوز فروش یا خرید و فروش در بازارچه وجود ندارد."
      );
      box.querySelectorAll(".ab-tab-btn").forEach(b => b.addEventListener("click", () => openCaravanModal(b.dataset.t)));
      return;
    }

    if (tab === "incoming") {
      const inList = cvData.incoming.length
        ? cvData.incoming.map(c => `
            <div class="ab-row-item" style="flex-direction:column;align-items:flex-start;gap:4px;">
              <div style="display:flex;justify-content:space-between;width:100%;">
                <strong style="color:#fde047;">🐫 کاروان از ${c.from}</strong>
                <span style="font-size:10.5px;color:#38bdf8;">حدود ${toFa(c.etaMin)} دقیقه دیگر</span>
              </div>
              <div style="font-size:11px;color:#e7dcc8;">محموله همراه: <strong>${c.cargo}</strong></div>
            </div>`).join("")
        : `<div style="font-size:11px;color:#cbd5e1;padding:10px;text-align:center;">فعلاً کاروانی در راه نیست. کاروان‌های عبوری جاده و کاروان‌های سفارشی اینجا نمایش داده می‌شوند.</div>`;

      const outList = cvData.outgoing.length
        ? cvData.outgoing.map(o => `
            <div class="ab-row-item" style="flex-direction:column;align-items:flex-start;gap:3px;">
              <strong style="color:#86efac;">📤 کاروان اعزامی به ${o.to}</strong>
              <span style="font-size:11px;color:#e7dcc8;">سفارش: ${o.detail}</span>
            </div>`).join("")
        : `<div style="font-size:11px;color:#94a3b8;padding:4px;">هنوز کاروانی اعزام نشده است.</div>`;

      body.innerHTML = `
        <div class="ab-sec-label">کاروان‌های در راه به سمت آبادی</div>
        ${inList}
        <div class="ab-sec-label" style="margin-top:8px;">کاروان‌های اعزامی</div>
        ${outList}
      `;
    } else if (tab === "send") {
      const cityOpts = REGIONAL_TRADE_CITIES.map(c =>
        `<option value="${c.id}">${c.name} • [${c.distance}] — ${c.specialty}</option>`
      ).join("");
      const orderOpts = CARAVAN_ORDER_OPTIONS.map(o =>
        `<option value="${o.id}">${o.label} (${toFa(o.cost)} سکه)</option>`
      ).join("");

      body.innerHTML = `
        <div style="font-size:11px;color:#d6cbb8;margin-bottom:8px;line-height:1.6;">
          شهرهای نزدیک محصولات بومی اطراف را سریع‌تر می‌آورند و برای کالاهای خاص (مثل نفت از شهرهای کنار دریا یا الوار از شمال) می‌توانید از شهرهای دور سفارش دهید:
        </div>
        <select class="ab-select" id="ab-cv-dest">${cityOpts}</select>
        <select class="ab-select" id="ab-cv-good">${orderOpts}</select>
        <button class="ab-btn-gold" id="ab-cv-launch" style="width:100%;">🐫 راه‌اندازی و اعزام کاروان</button>
      `;

      body.querySelector("#ab-cv-launch").addEventListener("click", () => {
        const cityId = body.querySelector("#ab-cv-dest").value;
        const orderId = body.querySelector("#ab-cv-good").value;
        const city = REGIONAL_TRADE_CITIES.find(c => c.id === cityId) || REGIONAL_TRADE_CITIES[0];
        const order = CARAVAN_ORDER_OPTIONS.find(o => o.id === orderId) || CARAVAN_ORDER_OPTIONS[0];

        if (st.coins < order.cost) {
          toast(`سکه کافی برای این سفارش ندارید (${toFa(order.cost)} سکه لازم است)`, true);
          return;
        }
        cvData.outgoing.unshift({ to: city.name, detail: order.label, time: Date.now() });
        cvData.incoming.unshift({
          id: "cv_" + Date.now(),
          from: city.name,
          cargo: order.label,
          etaMin: city.etaMin,
          status: `در مسیر (${city.distance})`
        });
        saveCaravanData(cvData);
        unlockProgressAndApplyDelta({ coins: -order.cost, xp: 15 });
        toast(`کاروان به مقصد ${city.name} راه افتاد! (+۱۵ تجربه)`);
        openCaravanModal("incoming");
      });
    } else if (tab === "permissions") {
      body.innerHTML = `
        <div class="ab-pop-note" style="margin-top:0;margin-bottom:10px;">
          جاده وسط آبادی همیشه محل عبور کاروان‌هاست. با داشتن کاروان‌سرا یا بازارچه، هم از اسکان کاروان‌ها سود می‌برید و هم می‌توانید اجازه دهید کاروان‌های عبوری کالاهای اضافی مجاز شما را به‌صورت خودکار بخرند.
        </div>
        <div class="ab-row-item">
          <div>
            <strong>🏕️ اسکان و پذیرایی از کاروان‌های عبوری</strong>
            <div style="font-size:10px;color:#cbd5e1;">درآمد خودکار هنگام توقف کاروان‌ها در کاروان‌سرا</div>
          </div>
          <button class="${perms.allowLodgingProfit ? "ab-btn-gold" : "ab-btn-dark"}" id="ab-perm-lodging">
            ${perms.allowLodgingProfit ? "فعال" : "غیرفعال"}
          </button>
        </div>
        <div class="ab-sec-label" style="margin-top:10px;">فهرست کالاهای مجاز برای خرید خودکار کاروان‌ها</div>
        <div style="padding:18px 12px;text-align:center;border-radius:12px;background:rgba(0,0,0,0.28);border:1px dashed rgba(245,185,66,0.35);font-size:11px;color:#cbd5e1;line-height:1.7;">
          فهرست کامل کالاهای قابل فروش به کاروان‌ها پس از ثبت لیست نهایی کالاها اینجا با دکمه فعال/غیرفعال قرار می‌گیرد.
        </div>
      `;

      body.querySelector("#ab-perm-lodging").addEventListener("click", () => {
        perms.allowLodgingProfit = !perms.allowLodgingProfit;
        saveCaravanPermissions(perms);
        toast(perms.allowLodgingProfit ? "پذیرایی از کاروان‌های عبوری فعال شد" : "پذیرایی از کاروان‌ها غیرفعال شد");
        openCaravanModal("permissions");
      });
    } else {
      const items = (eco && eco.MARKET_ITEMS) || [
        { key: "wood", name: "چوب و الوار", buyPrice: 3, sellPrice: 2 },
        { key: "brick", name: "خشت و آجر", buyPrice: 3, sellPrice: 2 },
        { key: "food", name: "گندم و نان", buyPrice: 2, sellPrice: 1 }
      ];
      const rows = items.map(item => `
        <div class="ab-row-item">
          <div><strong>${item.name}</strong><div style="font-size:10.5px;color:#d6cbb8;">خرید: ${toFa(item.buyPrice * 10)} | فروش: ${toFa(item.sellPrice * 10)}</div></div>
          <div style="display:flex;gap:5px;">
            <button class="ab-btn-gold" data-b="${item.key}">خرید ۱۰</button>
            <button class="ab-btn-dark" data-s="${item.key}">فروش ۱۰</button>
          </div>
        </div>`).join("");
      body.innerHTML = `<div class="ab-sec-label">موجودی سکه: ${toFa(st.coins)}</div>` + rows;
      body.querySelectorAll("[data-b]").forEach(b => b.addEventListener("click", () => {
        if (eco && typeof eco.buyMarketItem === "function") {
          const r = eco.buyMarketItem(b.dataset.b, 10);
          r.ok ? (performFullSave(), renderHUD(getSafeEconomyState()), toast("خرید انجام شد"), openCaravanModal("market")) : toast(r.reason, true);
        }
      }));
      body.querySelectorAll("[data-s]").forEach(b => b.addEventListener("click", () => {
        if (eco && typeof eco.sellMarketItem === "function") {
          const r = eco.sellMarketItem(b.dataset.s, 10);
          r.ok ? (performFullSave(), renderHUD(getSafeEconomyState()), toast("فروش انجام شد"), openCaravanModal("market")) : toast(r.reason, true);
        }
      }));
    }

    box.querySelectorAll(".ab-tab-btn").forEach(b => b.addEventListener("click", () => openCaravanModal(b.dataset.t)));
  }

  function openVillagesModal(selectedId = null) {
    const vData = getVillagesData();

    if (!vData.list || vData.list.length === 0) {
      openModal("🏘️ آبادی‌ها و همسایگان", renderNotStartedBox(
        "🏘️",
        "هنوز هیچ آبادی دیگری ثبت نشده است",
        "پس از ورود سایر بازیکنان به دنیای آنلاین آبادینو، فهرست آبادی‌های همسایه برای پیمان، تجارت و گفت‌وگو اینجا نمایش داده می‌شود."
      ));
      return;
    }

    if (selectedId) {
      const v = vData.list.find(x => x.id === selectedId);
      if (!v) return;
      const msgs = vData.chats[v.id] || [];
      const chatHtml = msgs.length
        ? msgs.map(m => `<div style="padding:5px 8px;border-radius:9px;background:rgba(255,255,255,0.06);margin-bottom:5px;font-size:11px;"><strong style="color:#fde047;">${m.from}:</strong> ${m.text} <span style="font-size:9px;color:#94a3b8;">(${m.time})</span></div>`).join("")
        : `<div style="font-size:11px;color:#94a3b8;margin-bottom:6px;">هنوز پیامی ارسال نشده است.</div>`;

      const isAlly = v.status === "هم‌پیمان";
      const box = openModal(`🏘️ آبادی ${v.name} (${v.chief})`, `
        <div class="ab-row-item">
          <span>سطح ${toFa(v.level)} • جمعیت ${toFa(v.pop)} نفر</span>
          <strong>${v.status}</strong>
        </div>
        <div class="ab-row-item"><span>تخصص منطقه</span><strong>${v.specialty}</strong></div>
        <div style="display:flex;gap:6px;margin:8px 0;">
          <button class="ab-btn-gold" id="ab-v-ally" style="flex:1;" ${isAlly ? "disabled" : ""}>🤝 ${isAlly ? "هم‌پیمان شده" : "ثبت پیمان"}</button>
          <button class="ab-btn-dark" id="ab-v-trade" style="flex:1;">🐫 اعزام کاروان</button>
        </div>
        <div class="ab-sec-label">گفت‌وگو با ${v.chief}</div>
        <div style="max-height:130px;overflow-y:auto;margin-bottom:6px;">${chatHtml}</div>
        <div style="display:flex;gap:6px;">
          <input class="ab-input" id="ab-v-msg" maxlength="90" placeholder="پیام کوتاه بنویسید..." style="margin:0;">
          <button class="ab-btn-gold" id="ab-v-send">ارسال</button>
        </div>
        <div style="margin-top:8px;">
          <button class="ab-btn-dark" id="ab-v-back">بازگشت به فهرست</button>
        </div>
      `);

      box.querySelector("#ab-v-ally").addEventListener("click", () => {
        if (v.status === "هم‌پیمان") return;
        v.status = "هم‌پیمان";
        saveVillagesData(vData);
        unlockProgressAndApplyDelta({ xp: 15 });
        toast(`پیمان با ${v.name} ثبت شد (+۱۵ تجربه)`);
        openVillagesModal(v.id);
      });
      box.querySelector("#ab-v-trade").addEventListener("click", () => openCaravanModal("send"));
      box.querySelector("#ab-v-send").addEventListener("click", () => {
        const txt = (box.querySelector("#ab-v-msg").value || "").trim();
        if (!txt) return;
        const now = new Date();
        const tStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
        if (!vData.chats[v.id]) vData.chats[v.id] = [];
        vData.chats[v.id].push({ from: "کدخدا", text: txt, time: tStr });
        saveVillagesData(vData);
        openVillagesModal(v.id);
      });
      box.querySelector("#ab-v-back").addEventListener("click", () => openVillagesModal(null));
      return;
    }

    const listHtml = vData.list.map(v => `
      <div class="ab-row-item" style="cursor:pointer;" data-vid="${v.id}">
        <div>
          <strong style="color:#fde68a;">${v.name}</strong>
          <div style="font-size:10.5px;color:#d6cbb8;">${v.chief} • ${v.specialty}</div>
        </div>
        <button class="ab-btn-dark">تعامل ◀</button>
      </div>
    `).join("");

    const box = openModal("🏘️ فهرست آبادی‌ها", listHtml);
    box.querySelectorAll("[data-vid]").forEach(el => {
      el.addEventListener("click", () => openVillagesModal(el.dataset.vid));
    });
  }

  function openBugReportModal() {
    const box = openModal("🐞 ارسال گزارش اشکال / پیشنهاد", `
      <select class="ab-select" id="ab-bug-type">
        <option value="bug">گزارش اشکال و باگ فنی</option>
        <option value="lag">افت فریم یا کندی در گوشی</option>
        <option value="idea">پیشنهاد برای بهبود بازی</option>
      </select>
      <textarea class="ab-textarea" id="ab-bug-text" rows="4" placeholder="توضیح خود را اینجا بنویسید..."></textarea>
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <button class="ab-btn-dark" id="ab-bug-back">بازگشت</button>
        <button class="ab-btn-gold" id="ab-bug-send">ارسال به مدیریت</button>
      </div>
    `);

    box.querySelector("#ab-bug-back").addEventListener("click", openQuickMenu);
    box.querySelector("#ab-bug-send").addEventListener("click", () => {
      const type = box.querySelector("#ab-bug-type").value;
      const text = (box.querySelector("#ab-bug-text").value || "").trim();
      if (!text) {
        toast("لطفاً متن گزارش را وارد کنید", true);
        return;
      }

      const payload = {
        id: "rep_" + Date.now(),
        type,
        text,
        createdAt: new Date().toISOString(),
        userAgent: navigator.userAgent,
        screen: `${window.innerWidth}x${window.innerHeight}`,
        economy: getSafeEconomyState()
      };

      try {
        const list = JSON.parse(localStorage.getItem("abadino_bug_reports") || "[]");
        list.push(payload);
        localStorage.setItem("abadino_bug_reports", JSON.stringify(list));
      } catch (e) {}

      if (typeof window.ABADINO_SEND_REPORT === "function") {
        try { window.ABADINO_SEND_REPORT(payload); } catch (e) {}
      }
      if (typeof callbacks.onSubmitBugReport === "function") {
        try { callbacks.onSubmitBugReport(payload); } catch (e) {}
      }

      closeModal();
      toast("گزارش شما ثبت شد.");
    });
  }

  function confirmBackToMainMenu() {
    const box = openModal("🏠 بازگشت به صفحه اصلی", `
      <div style="font-size:12px;color:#f5ebd6;line-height:1.75;margin-bottom:12px;">
        پیشرفت فعلی ذخیره می‌شود و به صفحه اصلی بازمی‌گردید. مطمئن هستید؟
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        <button class="ab-btn-dark" id="ab-exit-cancel">انصراف</button>
        <button class="ab-btn-danger" id="ab-exit-confirm">بله، بازگشت به صفحه اصلی</button>
      </div>
    `);

    box.querySelector("#ab-exit-cancel").addEventListener("click", openQuickMenu);
    box.querySelector("#ab-exit-confirm").addEventListener("click", () => {
      performFullSave();
      closeModal();
      if (typeof callbacks.onBackToMainMenu === "function") {
        callbacks.onBackToMainMenu();
      } else {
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
        <button class="ab-menu-card" id="ab-q-save">
          <span class="mc-title">💾 ذخیره بازی</span>
          <span class="mc-sub">${saveSub}</span>
        </button>

        <button class="ab-menu-card" id="ab-q-guide">
          <span class="mc-title">🎬 آموزش بازی</span>
          <span class="mc-sub">پخش ویدیوی آموزش</span>
        </button>

        <button class="ab-menu-card" id="ab-q-bug">
          <span class="mc-title">🐞 گزارش اشکال</span>
          <span class="mc-sub">ارسال گزارش به مدیریت</span>
        </button>

        <button class="ab-menu-card danger" id="ab-q-mainmenu">
          <span class="mc-title">🏠 بازگشت به صفحه اصلی</span>
          <span class="mc-sub">خروج از آبادی</span>
        </button>
      </div>
    `);

    box.querySelector("#ab-q-save").addEventListener("click", () => {
      performFullSave() ? toast("ذخیره شد.") : toast("خطا در ذخیره", true);
      openQuickMenu();
    });
    box.querySelector("#ab-q-guide").addEventListener("click", () => openTutorialVideoModal(false));
    box.querySelector("#ab-q-bug").addEventListener("click", openBugReportModal);
    box.querySelector("#ab-q-mainmenu").addEventListener("click", confirmBackToMainMenu);
  }

  function init(opts = {}) {
    callbacks = opts;
    const incomingKey = opts.playerData && (opts.playerData.id || opts.playerData.uid || opts.playerData.accountId)
      ? String(opts.playerData.id || opts.playerData.uid || opts.playerData.accountId)
      : null;

    if (opts.isNewAccount || opts.resetAccount) {
      activeAccountKey = incomingKey || ("acc_" + Date.now());
      buildHUD();
      resetAccountProgress(opts.playerData || null);
      return;
    }

    if (incomingKey && activeAccountKey && incomingKey !== activeAccountKey) {
      activeAccountKey = incomingKey;
      buildHUD();
      resetAccountProgress(opts.playerData || null);
      return;
    }

    if (incomingKey) activeAccountKey = incomingKey;
    buildHUD();
  }

  function showFirstTimeWelcome(playerData = null) {
    buildHUD();
    if (playerData && (playerData.isNewAccount || playerData.resetAccount)) {
      resetAccountProgress(playerData);
    }
    try {
      const seen = localStorage.getItem("abadino_tutorial_seen_v1");
      if (!seen) {
        setTimeout(() => openTutorialVideoModal(true), 600);
      }
    } catch (e) {}
  }

  function showBuildingInspectCard() {}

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
