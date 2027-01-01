/* =========================================================
   آبادینو | موتور اقتصاد، تقویم شمسی ۱۲۸۰، کاتالوگ سازه‌ها و ذخیره بهینه (village-economy.js)
   ========================================================= */

window.ABADINO_ECONOMY = (() => {
  const SAVE_PREFIX = "abadino_eco_save_v1_";
  const listeners = new Set();

  const ROAD_FORBIDDEN_HALF_Z = 340;
  const DAROL_FIXED_POS = { x: 0, z: -760 };

  const PERSIAN_MONTHS = [
    "فروردین", "اردیبهشت", "خرداد",
    "تیر", "مرداد", "شهریور",
    "مهر", "آبان", "آذر",
    "دی", "بهمن", "اسفند"
  ];

  const SEASONS = [
    { id: "spring", name: "بهار", icon: "🌸", farmBonus: 1.2, bonusLabel: "+۲۰٪" },
    { id: "summer", name: "تابستان", icon: "☀️", farmBonus: 1.0, bonusLabel: "۱.۰" },
    { id: "autumn", name: "پاییز", icon: "🍂", farmBonus: 0.9, bonusLabel: "−۱۰٪" },
    { id: "winter", name: "زمستان", icon: "❄️", farmBonus: 0.45, bonusLabel: "−۵۵٪" }
  ];

  // ۱ روز بازی = ۳۰ ثانیه واقعی (۱ هفته = ۳.۵ دقیقه | ۱ ماه = ۱۵ دقیقه | ۱ فصل = ۴۵ دقیقه | ۱ سال = ۳ ساعت)
  const REAL_SECONDS_PER_GAME_DAY = 30;

  const BUILDING_CATALOG = {
    darolhokoumeh: {
      id: "darolhokoumeh",
      name: "دارالحکومه",
      category: "command",
      desc: "مرکز فرماندهی و قلب آبادی. با ارتقای آن، سقف خزانه سکه، تعداد کارگرها و بناهای جدید باز می‌شود.",
      fixedPos: DAROL_FIXED_POS,
      footprint: 210,
      radius: 1600,
      maxCount: 1,
      reqDarolLevel: 0,
      cost: { coins: 200, wood: 30, brick: 30 },
      upgradeBase: { coins: 450, wood: 60, brick: 80 },
      xpReward: 60,
      maxLevel: 10
    },
    house: {
      id: "house",
      name: "خانه کاه‌گلی",
      category: "housing",
      desc: "سرپناه ساکنان آبادی. هر سطح ظرفیت ۴ نفر جدید ایجاد می‌کند تا مسافران کاروان‌ها ساکن شوند.",
      footprint: 120,
      radius: 0,
      maxCount: 40,
      reqDarolLevel: 1,
      cost: { coins: 120, wood: 20, brick: 25 },
      upgradeBase: { coins: 220, wood: 35, brick: 45 },
      popPerLevel: 4,
      xpReward: 30,
      maxLevel: 5
    },
    well: {
      id: "well",
      name: "چاه آب",
      category: "water",
      desc: "تأمین‌کننده آب خانه‌ها و مزارع در شعاع پوشش خود. با ارتقا، شعاع آبرسانی و تولید بیشتر می‌شود.",
      footprint: 95,
      radius: 950,
      maxCount: 12,
      reqDarolLevel: 1,
      cost: { coins: 110, wood: 15, brick: 20 },
      upgradeBase: { coins: 190, wood: 25, brick: 35 },
      waterProd: 18,
      xpReward: 25,
      maxLevel: 5
    },
    farm: {
      id: "farm",
      name: "مزرعه گندم",
      category: "food",
      desc: "تولیدکننده گندم و نان برای اهالی آبادی. در بهار و کنار منابع آب بازدهی بالاتری دارد.",
      footprint: 155,
      radius: 0,
      maxCount: 20,
      reqDarolLevel: 1,
      cost: { coins: 130, wood: 20, brick: 10 },
      upgradeBase: { coins: 210, wood: 30, brick: 20 },
      foodProd: 16,
      xpReward: 28,
      maxLevel: 5
    },
    barn: {
      id: "barn",
      name: "انبار آبادی",
      category: "storage",
      desc: "ظرفیت ذخیره یکپارچه غذا و مصالح (چوب، خشت و گندم) را افزایش می‌دهد.",
      footprint: 140,
      radius: 0,
      maxCount: 10,
      reqDarolLevel: 1,
      cost: { coins: 140, wood: 30, brick: 25 },
      upgradeBase: { coins: 240, wood: 45, brick: 40 },
      storageBonus: 350,
      xpReward: 30,
      maxLevel: 5
    },
    oil_well: {
      id: "oil_well",
      name: "چاه نفت و سوخت",
      category: "industry",
      desc: "تأمین‌کننده سوخت و روشنایی شبانه آبادی و کارگاه‌ها.",
      footprint: 120,
      radius: 0,
      maxCount: 8,
      reqDarolLevel: 1,
      cost: { coins: 180, wood: 25, brick: 25 },
      upgradeBase: { coins: 300, wood: 40, brick: 40 },
      fuelProd: 14,
      xpReward: 35,
      maxLevel: 5
    },
    mosque: {
      id: "mosque",
      name: "مسجد آبادی",
      category: "services",
      desc: "آرامش معنوی و رضایت اهالی را در شعاع وسیعی بالا می‌برد و نوای اذان در آبادی طنین می‌اندازد.",
      footprint: 165,
      radius: 1400,
      maxCount: 4,
      reqDarolLevel: 1,
      cost: { coins: 260, wood: 35, brick: 55 },
      upgradeBase: { coins: 420, wood: 55, brick: 85 },
      satisfactionBonus: 12,
      xpReward: 55,
      maxLevel: 5
    },
    watchtower: {
      id: "watchtower",
      name: "برج دیده‌بانی و داروغه",
      category: "defense",
      desc: "امنیت خانه‌ها و انبارها را در شعاع خود در برابر راهزنان و دزدان حفظ می‌کند.",
      footprint: 100,
      radius: 1250,
      maxCount: 12,
      reqDarolLevel: 1,
      cost: { coins: 160, wood: 30, brick: 30 },
      upgradeBase: { coins: 260, wood: 45, brick: 50 },
      satisfactionBonus: 6,
      xpReward: 35,
      maxLevel: 5
    },
    wall: {
      id: "wall",
      name: "دیوار خشتی حصار",
      category: "defense",
      desc: "حصار دفاعی دور آبادی برای جلوگیری از نفوذ راهزنان (قابل ارتقا به آجری و سنگی).",
      footprint: 85,
      radius: 0,
      maxCount: 120,
      reqDarolLevel: 1,
      cost: { coins: 35, wood: 0, brick: 12 },
      upgradeBase: { coins: 70, wood: 0, brick: 25 },
      xpReward: 8,
      maxLevel: 5
    },
    road_tile: {
      id: "road_tile",
      name: "سنگ‌فرش تزیینی",
      category: "decor",
      desc: "کوچه و مسیر سنگ‌فرش اختیاری برای زیبایی بیشتر بین بناهای آبادی.",
      footprint: 90,
      radius: 0,
      maxCount: 200,
      reqDarolLevel: 1,
      cost: { coins: 15, wood: 0, brick: 5 },
      upgradeBase: { coins: 30, wood: 0, brick: 10 },
      xpReward: 4,
      maxLevel: 3
    }
  };

  const MARKET_ITEMS = [
    { key: "wood", name: "چوب", icon: "🪵", buyPrice: 4, sellPrice: 2 },
    { key: "brick", name: "خشت و آجر", icon: "🧱", buyPrice: 3, sellPrice: 2 },
    { key: "food", name: "گندم و نان", icon: "🌾", buyPrice: 5, sellPrice: 3 },
    { key: "water", name: "آب زلال", icon: "💧", buyPrice: 3, sellPrice: 1 },
    { key: "fuel", name: "سوخت (نفت)", icon: "🛢️", buyPrice: 6, sellPrice: 3 }
  ];

  let currentUid = "guest";
  let state = createDefaultState();
  let saveCooldown = 0;

  function createDefaultState() {
    return {
      coins: 1500,
      coinsCap: 5000,
      turquoise: 25,
      water: 50,
      waterCap: 100,
      fuel: 0,
      fuelCap: 200,
      storage: { wood: 200, brick: 200, food: 50 },
      storageCap: 500,
      buildersTotal: 1,
      buildersBusy: 0,
      guards: 0,
      workersPausedUnpaid: false,
      totalDailyWage: 0,
      payrollSecAccum: 0,
      population: 0,
      populationCap: 0,
      satisfaction: 75,
      level: 1,
      xp: 0,
      xpNext: 200,
      taxRate: 10,
      // تقویم شمسی شروع از ۱ فروردین ۱۲۸۰
      year: 1280,
      month: 1,
      day: 1,
      daySecAccum: 0,
      seasonIndex: 0,
      lowSatDays: 0,
      // بخش ۱۳ — وضعیت چالش‌ها (خشکسالی، قحطی، آفت، حمله راهزنان)
      droughtSecAccum: 0,
      droughtWarned: false,
      droughtActive: false,
      droughtRemSec: 0,
      famineDays: 0,
      famineActive: false,
      pestDaysAccum: 0,
      nextPestDay: 6,
      raidDaysAccum: 0,
      nextRaidDay: 6,
      raidPendingSec: 0,
      raidPenaltySec: 0,
      leagueId: "bronze",
      tutorialStep: 0,
      buildings: [],
      unlockedPlots: 4,
      totalPlots: 16
    };
  }

  let _emitPending = false;
  function emit() {
    if (_emitPending) return;
    _emitPending = true;
    setTimeout(() => {
      _emitPending = false;
      listeners.forEach(fn => {
        try { fn(state); } catch (e) {}
      });
    }, 0);
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  function getStorageUsed() {
    return Math.round((state.storage.wood || 0) + (state.storage.brick || 0) + (state.storage.food || 0));
  }

  const HOUSE_POP_BY_LVL = [6, 12, 20];
  const NOBLE_POP_BY_LVL = [14, 26, 42];

  let _placedBuildingsCache = null;
  let _nonRoadBuildingsCache = null;
  const _ECO_SKIP_ROAD_TYPES = new Set(["road_small", "road_big", "farm_road", "qanat_channel", "stone_paving", "water_channel", "road_delete"]);

  function getPlacedBuildingsSafe() {
    if (window.ABADINO_VILLAGE_ENGINE?.getSavedBuildings) return window.ABADINO_VILLAGE_ENGINE.getSavedBuildings();
    if (_placedBuildingsCache !== null) return _placedBuildingsCache;
    try {
      const l = JSON.parse(localStorage.getItem("abadino_placed_buildings_v1") || "[]");
      _placedBuildingsCache = Array.isArray(l) ? l : [];
    } catch (e) { _placedBuildingsCache = []; }
    return _placedBuildingsCache;
  }

  function getNonRoadBuildingsSafe() {
    if (window.ABADINO_VILLAGE_ENGINE?.getNonRoadBuildings) return window.ABADINO_VILLAGE_ENGINE.getNonRoadBuildings();
    if (_nonRoadBuildingsCache !== null) return _nonRoadBuildingsCache;
    const all = getPlacedBuildingsSafe();
    const out = [];
    for (let i = 0; i < all.length; i++) {
      const b = all[i];
      if (b && !_ECO_SKIP_ROAD_TYPES.has(b.type)) out.push(b);
    }
    _nonRoadBuildingsCache = out;
    return _nonRoadBuildingsCache;
  }

  let _wfAllHiredCache = null, _wfByBldCache = null, _wfCacheMs = 0;
  function getCachedWorkforce() {
    const nowP = performance.now();
    if (_wfAllHiredCache !== null) {
      return { all: _wfAllHiredCache, byBld: _wfByBldCache };
    }
    const wf = window.ABADINO_WORKFORCE;
    const all = (wf && typeof wf.getAllHired === "function") ? wf.getAllHired() : [];
    const byBld = new Map();
    for (let i = 0; i < all.length; i++) {
      const w = all[i];
      if (!w || !w.buildingId) continue;
      let arr = byBld.get(w.buildingId);
      if (!arr) { arr = []; byBld.set(w.buildingId, arr); }
      arr.push(w);
    }
    _wfAllHiredCache = all;
    _wfByBldCache = byBld;
    _wfCacheMs = nowP;
    return { all, byBld };
  }

  // جدول دقیق کارگاه‌های صنعتی ۱۰.۳ (درآمد L1 / L2 / L3 سکه در دقیقه — بدون کارگر = صفر)
  const INDUSTRIAL_COIN_TIERS = {
    tileworks:            [10, 25, 50],
    weaving_workshop:     [8, 20, 40],
    silk_farm:            [6, 15, 30],
    silk_reeling:         [10, 25, 50],
    dyehouse:             [10, 25, 50],
    rosewater_workshop:   [12, 30, 60],
    carpet_workshop:      [20, 50, 100],
    handicrafts_workshop: [15, 35, 70],
    souvenir_workshop:    [8, 20, 40],
    coppersmith:          [8, 20, 40],
    pottery:              [6, 15, 30],
    felt_workshop:        [6, 15, 30],
    woodturning:          [7, 18, 35],
    saddlery:             [8, 20, 40],
    basketry:             [5, 12, 25],
    tannery:              [6, 15, 30],
    soap_workshop:        [5, 12, 25],
    candle_workshop:      [4, 10, 20],
    lime_kiln:            [7, 18, 35],
    harness_workshop:     [5, 12, 25]
  };

  // سازه‌های تولید منابع و درآمد پایه (جداول ۱۰.۱، ۱۰.۲ و ۱۰.۴)
  const BASE_PROD_RATES = {
    water_well:    { water: 18, needsWorker: false },
    woodcutter:    { wood: 8,   needsWorker: true },
    brickworks:    { brick: 8,  needsWorker: true },
    stone_quarry:  { brick: 10, needsWorker: true },
    fishery:       { food: 3,   needsWorker: true },
    bakery:        { food: 4,   needsWorker: true },
    coop:          { food: 2,   needsWorker: true },
    livestock_pen: { food: 3,   needsWorker: true },
    windmill:      { food: 5,   needsWorker: true },
    watermill:     { food: 7,   needsWorker: true },
    oil_refinery:  { fuel: 5,   needsWorker: true },
    dokan:         { coins: 3,  needsWorker: true },
    mint:          { coins: 8,  needsWorker: true },
    horse_racing:  { coins: 3,  needsWorker: true }
  };

  // بونوس رضایت سازه‌ها (جداول ۱۰.۱، ۱۰.۲ و ۱۰.۴ — سقف کل ۴۰)
  const SAT_BONUS_BY_TYPE = {
    mosque: 5, windcatcher: 5, small_plaza: 3, saqakhaneh: 2,
    small_mosque: 5, bathhouse: 5, zurkhaneh: 4, maktab: 3, chaykhaneh: 3, hosseiniyeh: 6,
    court_house: 3, persian_garden: 5, pleasure_garden: 3, wrestling_arena: 4,
    horse_racing: 3, naqqalkhaneh: 4, royal_menagerie: 3, cemetery: 3, ghassalkhaneh: 2, kababi: 4
  };

  // =========================================================
  // بخش ۱۵ — سیستم نیازها و پوشش خدمات (۱۵.۱ تا ۱۵.۶ — بهینه‌شده و یکپارچه)
  // =========================================================
  const TILE_UNITS = 36;
  const PROVIDER_GRID_CELL = 720; // ۲۰ خانه = بیشترین شعاع پوشش تأمین‌کننده‌ها
  let _serviceEvalCache = new Map();
  let _serviceSummaryCache = null;
  let _serviceDirty = true;
  let _providerGridCache = null;
  let _activeProvidersCache = null;

  function invalidateServiceCache() {
    _placedBuildingsCache = null;
    _nonRoadBuildingsCache = null;
    _serviceEvalCache.clear();
    _serviceSummaryCache = null;
    _providerGridCache = null;
    _activeProvidersCache = null;
    _serviceDirty = true;
    _wfAllHiredCache = null; _wfByBldCache = null; _wfCacheMs = 0;
  }

  function ensureProviderSpatialIndex(placedInput = null) {
    if (!placedInput && !_serviceDirty && _providerGridCache && _activeProvidersCache) {
      return { grid: _providerGridCache, all: _activeProvidersCache };
    }
    const placed = placedInput || getNonRoadBuildingsSafe();
    const now = Date.now();
    const all = [];
    const grid = new Map();
    for (let i = 0; i < placed.length; i++) {
      const p = placed[i];
      if (!SERVICE_PROVIDERS[p.type]) continue;
      if (p.workMode === "build" && p.buildEndAt && p.buildEndAt > now) continue;
      all.push(p);
      const cx = Math.floor((Number(p.x) || 0) / PROVIDER_GRID_CELL);
      const cz = Math.floor((Number(p.z) || 0) / PROVIDER_GRID_CELL);
      const key = `${cx}_${cz}`;
      let cell = grid.get(key);
      if (!cell) { cell = []; grid.set(key, cell); }
      cell.push(p);
    }
    if (!placedInput) {
      _providerGridCache = grid;
      _activeProvidersCache = all;
      _serviceDirty = false;
    }
    return { grid, all };
  }

  function getNearbyProvidersFromGrid(grid, x, z) {
    const cx = Math.floor((Number(x) || 0) / PROVIDER_GRID_CELL);
    const cz = Math.floor((Number(z) || 0) / PROVIDER_GRID_CELL);
    const out = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const cell = grid.get(`${cx + dx}_${cz + dz}`);
        if (cell) {
          for (let i = 0; i < cell.length; i++) out.push(cell[i]);
        }
      }
    }
    return out;
  }

  function isDroughtNow() {
    return Boolean(state.droughtActive || window.ABADINO_TERRAIN?.isDroughtActive?.());
  }

  function setExternalDrought(active) {
    const next = Boolean(active);
    if (state.droughtActive !== next) {
      state.droughtActive = next;
      if (next && (Number(state.droughtRemSec) || 0) <= 0) state.droughtRemSec = DROUGHT_DURATION_SEC;
      if (!next) state.droughtRemSec = 0;
      invalidateServiceCache();
      recalcCaps();
      emit();
    }
  }

  const NEED_META = {
    water:        { id: "water",        name: "آب",       icon: "💧", color: "#38bdf8", colorHex: 0x38bdf8 },
    security:     { id: "security",     name: "امنیت",    icon: "🛡️", color: "#ef4444", colorHex: 0xef4444 },
    spirituality: { id: "spirituality", name: "معنویت",   icon: "🕌", color: "#f59e0b", colorHex: 0xf59e0b },
    cleanliness:  { id: "cleanliness",  name: "پاکیزگی",  icon: "🧼", color: "#22c55e", colorHex: 0x22c55e },
    education:    { id: "education",    name: "آموزش",    icon: "📚", color: "#06b6d4", colorHex: 0x06b6d4 },
    health:       { id: "health",       name: "سلامت",    icon: "🏥", color: "#f97316", colorHex: 0xf97316 },
    joy:          { id: "joy",          name: "نشاط",     icon: "🎭", color: "#a855f7", colorHex: 0xa855f7 },
    trade:        { id: "trade",        name: "تجارت",    icon: "💰", color: "#eab308", colorHex: 0xeab308 },
    road:         { id: "road",         name: "راه",      icon: "🛣️", color: "#94a3b8", colorHex: 0x94a3b8 }
  };

  const NEED_SUGGESTIONS = {
    water:        "چاه آب یا آب‌انبار در نزدیکی بساز یا جوی آب بکش",
    security:     "داروغه‌خانه، برج دیده‌بانی یا قلعه نزدیک‌تر بساز یا آن را ارتقا بده",
    spirituality: "مسجد محله یا حسینیه بساز یا مسجد جامع را ارتقا بده",
    cleanliness:  "حمام عمومی یا سقاخانه در نزدیکی بساز یا آن را ارتقا بده",
    education:    "مکتب‌خانه، کتابخانه یا رصدخانه در نزدیکی بساز",
    health:       "دارالشفا، داروخانه یا حمام در نزدیکی بساز",
    joy:          "زورخانه، چای‌خانه، نقال‌خانه، کبابی یا باغ تفرج در نزدیکی بساز",
    trade:        "بازارچه، کاروانسرا یا تیمچه در نزدیکی بساز یا آن را ارتقا بده",
    road:         "این سازه را با راه خاکی به جاده اصلی متصل کن"
  };

  function getSuggestedProvidersForNeed(needKey) {
    return NEED_SUGGESTIONS[needKey] || "سازه‌ی تأمین‌کننده‌ی نزدیک بساز یا ارتقا بده";
  }

  // ۱۵.۳ — جدول شعاع پوشش تأمین‌کننده‌ها (بر حسب خانه از لبه بیرونی سازه، L1 / L2 / L3)
  const SERVICE_PROVIDERS = {
    water_well:      { provides: ["water"],                  radii: [5, 8, 11] },
    ab_anbar:        { provides: ["water"],                  radii: [8, 12, 16] },
    saqakhaneh:      { provides: ["water", "cleanliness"],   radii: [4, 6, 8] },
    qanat_outlet:    { provides: ["water"],                  radii: [6, 9, 12] },
    mosque:          { provides: ["spirituality"],           radii: [10, 14, 18] },
    small_mosque:    { provides: ["spirituality"],           radii: [8, 12, 16] },
    hosseiniyeh:     { provides: ["spirituality"],           radii: [6, 9, 12] },
    bathhouse:       { provides: ["cleanliness", "health"],  radii: [7, 10, 14] },
    darolshafa:      { provides: ["health"],                 radii: [8, 12, 16] },
    pharmacy:        { provides: ["health"],                 radii: [5, 8, 11] },
    ghassalkhaneh:   { provides: ["cleanliness"],            radii: [4, 4, 4], singleLevel: true },
    maktab:          { provides: ["education"],              radii: [7, 10, 14] },
    library:         { provides: ["education"],              radii: [8, 12, 16] },
    observatory:     { provides: ["education"],              radii: [6, 9, 12] },
    zurkhaneh:       { provides: ["joy"],                    radii: [7, 10, 14] },
    chaykhaneh:      { provides: ["joy"],                    radii: [6, 9, 12] },
    naqqalkhaneh:    { provides: ["joy"],                    radii: [6, 9, 12] },
    wrestling_arena: { provides: ["joy"],                    radii: [8, 12, 16] },
    kababi:          { provides: ["joy"],                    radii: [5, 8, 11] },
    pleasure_garden: { provides: ["joy"],                    radii: [6, 9, 12] },
    darugheh:        { provides: ["security"],               radii: [10, 14, 18] },
    watchtower:      { provides: ["security"],               radii: [6, 9, 12] },
    fortress:        { provides: ["security"],               radii: [12, 16, 20] },
    bazaar:          { provides: ["trade"],                  radii: [8, 12, 16] },
    caravanserai:    { provides: ["trade"],                  radii: [10, 14, 18] },
    timcheh:         { provides: ["trade"],                  radii: [10, 14, 18] }
  };

  // ۱۵.۴ — جدول کامل نیازهای سازه‌ها (شامل سازه‌های پایه، تولیدی، فرهنگی، اداری و کارگاه‌ها)
  const BUILDING_NEEDS = {
    house:           ["water", "security", "spirituality", "cleanliness", "road"],
    noble_house:     ["water", "security", "spirituality", "cleanliness", "education", "road"],
    farm:            ["water", "road"],
    threshing_floor: ["water", "road"],
    warehouse:       ["security", "road"],
    ab_anbar:        ["road"],
    bakery:          ["water", "road"],
    blacksmith:      ["water", "trade", "road"],
    hay_barn:        ["road"],
    granary:         ["security", "road"],
    pigeon_tower:    ["road"],
    coop:            ["water", "road"],
    livestock_pen:   ["water", "road"],
    stable:          ["water", "road"],
    mosque:          ["water", "road"],
    small_mosque:    ["water", "road"],
    hosseiniyeh:     ["water", "road"],
    bathhouse:       ["water", "road"],
    zurkhaneh:       ["water", "road"],
    maktab:          ["water", "road"],
    chaykhaneh:      ["water", "road"],
    windmill:        ["road"],
    watermill:       ["water", "road"],
    darugheh:        ["water", "road"],
    fortress:        ["water", "road"],
    caravanserai:    ["water", "security", "road"],
    chapar:          ["water", "security", "road"],
    bazaar:          ["security", "road"],
    yakhchal:        ["road"],
    darolshafa:      ["water", "cleanliness", "road"],
    pharmacy:        ["water", "road"],
    library:         ["water", "road"],
    dokan:           ["security", "road"],
    woodcutter:      ["road"],
    fishery:         ["road"],
    builders_hall:   ["road"],
    mint:            ["security", "water", "road"],
    treasury_house:  ["security", "road"],
    divan_house:     ["security", "road"],
    court_house:     ["security", "road"],
    tax_office:      ["security", "road"],
    post_office:     ["security", "road"],
    gov_guesthouse:  ["water", "security", "road"],
    timcheh:         ["trade", "security", "road"],
    observatory:     ["road"],
    persian_garden:  ["water", "road"],
    pleasure_garden: ["water", "road"],
    wrestling_arena: ["water", "road"],
    horse_racing:    ["water", "road"],
    naqqalkhaneh:    ["water", "road"],
    royal_menagerie: ["water", "road"],
    cemetery:        ["road"],
    ghassalkhaneh:   ["water", "road"],
    kababi:          ["water", "road"],
    brickworks:      ["water", "trade", "road"],
    stone_quarry:    ["water", "trade", "road"],
    oil_refinery:    ["water", "road"],
    oil_storage:     ["security", "road"]
  };
  Object.keys(INDUSTRIAL_COIN_TIERS).forEach(t => {
    BUILDING_NEEDS[t] = ["water", "trade", "road"];
  });

  function getProviderRadiusTiles(type, level = 1) {
    const def = SERVICE_PROVIDERS[type];
    if (!def) return 0;
    let baseR = def.singleLevel ? def.radii[0] : (Math.max(1, Number(level) || 1) <= def.radii.length ? def.radii[Math.max(1, Number(level) || 1) - 1] : Math.round(def.radii[0] * (1 + 0.25 * (Math.max(1, Number(level) || 1) - 1))));
    if (type === "qanat_outlet") {
      const cMods = getCurrentClimate()?.mods;
      baseR += (Number(cMods?.qanatRadiusBonus) || 0);
    }
    return baseR;
  }

  // محاسبه فاصله از لبه بیرونی سازه تأمین‌کننده تا لبه بیرونی سازه هدف (بر حسب واحد بازی)
  function calcEdgeDistanceUnits(a, b) {
    const ahw = ((Number(a.tilesW) || 2) * TILE_UNITS) * 0.5;
    const ahd = ((Number(a.tilesD) || 2) * TILE_UNITS) * 0.5;
    const bhw = ((Number(b.tilesW) || 2) * TILE_UNITS) * 0.5;
    const bhd = ((Number(b.tilesD) || 2) * TILE_UNITS) * 0.5;
    const dx = Math.max(0, Math.abs((Number(a.x) || 0) - (Number(b.x) || 0)) - (ahw + bhw));
    const dz = Math.max(0, Math.abs((Number(a.z) || 0) - (Number(b.z) || 0)) - (ahd + bhd));
    return Math.hypot(dx, dz);
  }

  function evaluateBuildingNeeds(buildingOrId, placedInput = null) {
    if (!placedInput && _serviceDirty) {
      _serviceEvalCache.clear();
      _serviceSummaryCache = null;
    }

    const placed = placedInput || getNonRoadBuildingsSafe();
    const b = typeof buildingOrId === "string"
      ? placed.find(x => x.id === buildingOrId)
      : buildingOrId;
    if (!b) return null;

    const cacheKey = b.id || `${b.type}_${b.x}_${b.z}`;
    if (!placedInput && !_serviceDirty && _serviceEvalCache.has(cacheKey)) {
      return _serviceEvalCache.get(cacheKey);
    }

    const needs = BUILDING_NEEDS[b.type] || [];
    if (!needs.length) {
      const resEmpty = {
        buildingId: b.id, total: 0, met: 0, ratio: 1, pct: 100,
        status: "عالی", color: "#4ade80", efficiency: 1.0,
        satDelta: 0, satEffectLabel: "بدون نیاز ویژه", evacuate: false, details: []
      };
      if (!placedInput) _serviceEvalCache.set(cacheKey, resEmpty);
      return resEmpty;
    }

    const dryNow = isDroughtNow();
    const { grid: provGrid, all: allProviders } = ensureProviderSpatialIndex(placedInput);
    const nearbyProviders = getNearbyProvidersFromGrid(provGrid, b.x, b.z);
    const activeProviders = nearbyProviders.length ? nearbyProviders : allProviders;

    let met = 0;
    const details = needs.map(needKey => {
      const meta = NEED_META[needKey] || { id: needKey, name: needKey, icon: "•" };
      if (needKey === "road") {
        const ok = Boolean(window.ABADINO_VILLAGE?.isBuildingConnectedToRoad?.(b.id));
        if (ok) met++;
        return {
          need: needKey, name: meta.name, icon: meta.icon, met: ok,
          providerName: ok ? "راه متصل به جاده اصلی" : "راه متصل نیست",
          distUnits: null, distTiles: null, radiusTiles: null
        };
      }

      let best = null;
      let bestDist = Infinity;
      let bestCovers = false;
      let bestRadius = 0;
      let bestReason = "";

      for (const p of activeProviders) {
        if (p.id === b.id) continue;
        const pDef = SERVICE_PROVIDERS[p.type];
        if (!pDef.provides.includes(needKey)) continue;

        let rTiles = getProviderRadiusTiles(p.type, p.level || 1);
        let disabledReason = "";

        if (needKey === "water" && dryNow) {
          if (p.type === "water_well") { rTiles = 0; disabledReason = "خشک در خشکسالی"; }
          else if (p.type === "saqakhaneh") { rTiles = 0; disabledReason = "بدون آب در خشکسالی"; }
          else if (p.type === "qanat_outlet") { rTiles = Math.max(1, Math.floor(rTiles * 0.5)); }
          else if (p.type === "ab_anbar" && (Number(p.waterStored) || 0) <= 0) { rTiles = 0; disabledReason = "مخزن خالی"; }
        }

        const distUnits = calcEdgeDistanceUnits(b, p);
        const distTiles = distUnits / TILE_UNITS;
        const covers = rTiles > 0 && distTiles <= rTiles;

        if ((covers && !bestCovers) || (covers === bestCovers && distUnits < bestDist)) {
          best = p;
          bestDist = distUnits;
          bestCovers = covers;
          bestRadius = rTiles;
          bestReason = disabledReason;
        }
      }

      // برای آب: شبکه جوی آب و رودخانه (در غیر خشکسالی) نیز تأمین‌کننده آب محسوب می‌شود
      let waterByCanal = false;
      if (needKey === "water" && !bestCovers && !dryNow) {
        if (window.ABADINO_VILLAGE?.hasBuildingWaterAccess?.(b.id)) {
          bestCovers = true;
          waterByCanal = true;
        }
      }

      if (bestCovers) met++;
      const pName = waterByCanal
        ? "شبکه جوی آب / رودخانه"
        : (best
          ? `${best.name || best.type} (سطح ${best.level || 1}${bestReason ? ` — ${bestReason}` : ""})`
          : "تأمین‌کننده‌ای ساخته نشده");

      return {
        need: needKey,
        name: meta.name,
        icon: meta.icon,
        met: bestCovers,
        providerName: pName,
        distUnits: waterByCanal || !best ? null : Math.round(bestDist),
        distTiles: waterByCanal || !best ? null : Math.round((bestDist / TILE_UNITS) * 10) / 10,
        radiusTiles: waterByCanal || !best ? null : bestRadius
      };
    });

    const ratio = met / needs.length;
    const pct = Math.round(ratio * 100);
    let status, color, efficiency, satDelta, satEffectLabel, evacuate = false;
    if (pct === 100) {
      status = "عالی"; color = "#4ade80"; efficiency = 1.0; satDelta = 2; satEffectLabel = "+۲ رضایت";
    } else if (pct >= 80) {
      status = "خوب"; color = "#a3e635"; efficiency = 0.9; satDelta = 0; satEffectLabel = "بدون جریمه";
    } else if (pct >= 60) {
      status = "متوسط"; color = "#facc15"; efficiency = 0.7; satDelta = -1; satEffectLabel = "−۱ رضایت";
    } else if (pct >= 40) {
      status = "ضعیف"; color = "#fb923c"; efficiency = 0.4; satDelta = -2; satEffectLabel = "−۲ رضایت";
    } else {
      status = "بحرانی"; color = "#f87171"; efficiency = 0.0; satDelta = -3; satEffectLabel = "−۳ رضایت + تخلیه"; evacuate = true;
    }

    const res = {
      buildingId: b.id, total: needs.length, met, ratio, pct,
      status, color, efficiency, satDelta, satEffectLabel, evacuate, details
    };
    if (!placedInput) _serviceEvalCache.set(cacheKey, res);
    return res;
  }

  function computeVillageServiceCoverageSummary(placedInput = null) {
    if (!placedInput && !_serviceDirty && _serviceSummaryCache) {
      return _serviceSummaryCache;
    }
    const placed = placedInput || getNonRoadBuildingsSafe();
    const now = Date.now();
    let fullCount = 0, criticalCount = 0, criticalHouses = 0;
    let rawPos = 0, rawNeg = 0;
    for (const b of placed) {
      if (b.workMode === "build" && b.buildEndAt && b.buildEndAt > now) continue;
      if (!BUILDING_NEEDS[b.type]) continue;
      const ev = evaluateBuildingNeeds(b);
      if (!ev) continue;
      if (ev.satDelta > 0) { fullCount++; rawPos += ev.satDelta; }
      else if (ev.satDelta < 0) { rawNeg += ev.satDelta; }
      if (ev.pct < 40) {
        criticalCount++;
        if (b.type === "house" || b.type === "noble_house") criticalHouses++;
      }
    }
    const posBonus = Math.min(20, rawPos);
    const negPenalty = Math.max(-20, rawNeg);
    const summary = { fullCount, criticalCount, criticalHouses, posBonus, negPenalty, netSat: posBonus + negPenalty };
    if (!placedInput) { _serviceSummaryCache = summary; _serviceDirty = false; }
    return summary;
  }

  function getEffectiveProviderRadiusTiles(provider, needKey = null, levelOverride = null) {
    const pDef = SERVICE_PROVIDERS[provider?.type];
    if (!pDef) return { radiusTiles: 0, disabledReason: "" };
    const lvl = levelOverride != null ? levelOverride : (provider.level || 1);
    let rTiles = getProviderRadiusTiles(provider.type, lvl);
    let disabledReason = "";
    const dryNow = isDroughtNow();
    const isWaterCheck = needKey === "water" || (needKey == null && pDef.provides.length === 1 && pDef.provides[0] === "water");
    if (isWaterCheck && dryNow) {
      if (provider.type === "water_well") { rTiles = 0; disabledReason = "خشک در خشکسالی"; }
      else if (provider.type === "saqakhaneh") { rTiles = 0; disabledReason = "بدون آب در خشکسالی"; }
      else if (provider.type === "qanat_outlet") { rTiles = Math.max(1, Math.floor(rTiles * 0.5)); }
      else if (provider.type === "ab_anbar" && provider.id !== "__preview__" && (Number(provider.waterStored) || 0) <= 0) {
        rTiles = 0; disabledReason = "مخزن خالی";
      }
    }
    return { radiusTiles: rTiles, disabledReason };
  }

  // ۱۵.۸ و ۱۵.۱۲ — ارزیابی دقیق پوشش یک تأمین‌کننده (فعلی و سطح بعدی)
  function evaluateProviderCoverage(providerOrId, levelOverride = null, placedInput = null) {
    const placed = placedInput || getNonRoadBuildingsSafe();
    const p = typeof providerOrId === "string"
      ? placed.find(x => x.id === providerOrId)
      : providerOrId;
    if (!p || !SERVICE_PROVIDERS[p.type]) return null;

    const pDef = SERVICE_PROVIDERS[p.type];
    const now = Date.now();
    const curLvl = Math.max(1, Number(levelOverride != null ? levelOverride : (p.level || 1)) || 1);
    const maxLvl = pDef.singleLevel ? 1 : 3;
    const { radiusTiles, disabledReason } = getEffectiveProviderRadiusTiles(p, pDef.provides[0], curLvl);

    const needingTargets = placed.filter(t => {
      if (t.id === p.id) return false;
      if (t.workMode === "build" && t.buildEndAt && t.buildEndAt > now) return false;
      const tNeeds = BUILDING_NEEDS[t.type];
      if (!tNeeds || !tNeeds.length) return false;
      return pDef.provides.some(nk => tNeeds.includes(nk));
    });

    const coveredIds = [];
    const uncoveredIds = [];
    for (const t of needingTargets) {
      const distTiles = calcEdgeDistanceUnits(t, p) / TILE_UNITS;
      if (radiusTiles > 0 && distTiles <= radiusTiles) coveredIds.push(t.id);
      else uncoveredIds.push(t.id);
    }

    let nextLevelRadiusTiles = null;
    let nextLevelAdditionalCount = 0;
    if (!pDef.singleLevel && curLvl < maxLvl) {
      const nextR = getEffectiveProviderRadiusTiles(p, pDef.provides[0], curLvl + 1).radiusTiles;
      nextLevelRadiusTiles = nextR;
      if (nextR > radiusTiles) {
        for (const t of needingTargets) {
          if (coveredIds.includes(t.id)) continue;
          const distTiles = calcEdgeDistanceUnits(t, p) / TILE_UNITS;
          if (distTiles <= nextR) nextLevelAdditionalCount++;
        }
      }
    }

    const primaryNeed = pDef.provides[0];
    const primaryMeta = NEED_META[primaryNeed] || { color: "#38bdf8", colorHex: 0x38bdf8 };

    return {
      providerId: p.id,
      type: p.type,
      level: curLvl,
      maxLevel: maxLvl,
      provides: pDef.provides.slice(),
      primaryColor: primaryMeta.color,
      primaryColorHex: primaryMeta.colorHex,
      radiusTiles,
      disabledReason,
      coveredIds,
      uncoveredIds,
      coveredCount: coveredIds.length,
      uncoveredCount: uncoveredIds.length,
      totalNeedingCount: needingTargets.length,
      nextLevelRadiusTiles,
      nextLevelAdditionalCount
    };
  }

  // ۱۵.۹ (حالت ۱) — فهرست تأمین‌کننده‌های مرتبط با نیازهای یک سازه برای نمایش دایره روی نقشه
  function getRelevantProvidersForBuilding(buildingOrId, placedInput = null) {
    const placed = placedInput || getNonRoadBuildingsSafe();
    const b = typeof buildingOrId === "string"
      ? placed.find(x => x.id === buildingOrId)
      : buildingOrId;
    if (!b) return [];
    const needs = (BUILDING_NEEDS[b.type] || []).filter(k => k !== "road");
    if (!needs.length) return [];

    const now = Date.now();
    const out = [];
    for (const p of placed) {
      if (p.id === b.id) continue;
      if (p.workMode === "build" && p.buildEndAt && p.buildEndAt > now) continue;
      const pDef = SERVICE_PROVIDERS[p.type];
      if (!pDef) continue;
      const matchedNeed = pDef.provides.find(nk => needs.includes(nk));
      if (!matchedNeed) continue;
      const { radiusTiles } = getEffectiveProviderRadiusTiles(p, matchedNeed, p.level || 1);
      const distTiles = calcEdgeDistanceUnits(b, p) / TILE_UNITS;
      const covers = radiusTiles > 0 && distTiles <= radiusTiles;
      const meta = NEED_META[matchedNeed] || { color: "#38bdf8", colorHex: 0x38bdf8 };
      out.push({
        provider: p,
        needKey: matchedNeed,
        color: meta.color,
        colorHex: meta.colorHex,
        radiusTiles,
        distTiles: Math.round(distTiles * 10) / 10,
        covers
      });
    }
    return out;
  }

  // ۱۵.۱۲ — ارزیابی پیش‌نمایش سازه پیش از تأیید ساخت
  function evaluateHypotheticalBuilding(previewBld) {
    if (!previewBld || !previewBld.type) return null;
    const placed = getPlacedBuildingsSafe();
    const fake = {
      id: "__preview__",
      type: previewBld.type,
      name: previewBld.name || previewBld.type,
      x: Number(previewBld.x) || 0,
      z: Number(previewBld.z) || 0,
      tilesW: Number(previewBld.tilesW) || 2,
      tilesD: Number(previewBld.tilesD) || 2,
      level: Math.max(1, Number(previewBld.level) || 1)
    };

    const providerCoverage = SERVICE_PROVIDERS[fake.type]
      ? evaluateProviderCoverage(fake, fake.level, placed)
      : null;

    const needs = BUILDING_NEEDS[fake.type] || [];
    let needsEval = null;
    if (needs.length) {
      const now = Date.now();
      const dryNow = isDroughtNow();
      const activeProviders = placed.filter(p =>
        SERVICE_PROVIDERS[p.type] &&
        !(p.workMode === "build" && p.buildEndAt && p.buildEndAt > now)
      );
      let met = 0;
      const details = needs.map(needKey => {
        const meta = NEED_META[needKey] || { id: needKey, name: needKey, icon: "•" };
        if (needKey === "road") {
          const ok = Boolean(window.ABADINO_VILLAGE?.isPointNearConnectedRoad?.(fake.x, fake.z, fake.tilesW, fake.tilesD));
          if (ok) met++;
          return {
            need: needKey, name: meta.name, icon: meta.icon, met: ok,
            providerName: ok ? "متصل به راه" : "متصل به راه نیست",
            distTiles: null, radiusTiles: null,
            suggestion: getSuggestedProvidersForNeed(needKey)
          };
        }
        let best = null, bestDist = Infinity, bestCovers = false, bestRadius = 0, bestReason = "";
        for (const p of activeProviders) {
          const pDef = SERVICE_PROVIDERS[p.type];
          if (!pDef.provides.includes(needKey)) continue;
          const eff = getEffectiveProviderRadiusTiles(p, needKey, p.level || 1);
          const distUnits = calcEdgeDistanceUnits(fake, p);
          const distTiles = distUnits / TILE_UNITS;
          const covers = eff.radiusTiles > 0 && distTiles <= eff.radiusTiles;
          if ((covers && !bestCovers) || (covers === bestCovers && distUnits < bestDist)) {
            best = p; bestDist = distUnits; bestCovers = covers;
            bestRadius = eff.radiusTiles; bestReason = eff.disabledReason;
          }
        }
        let canalWaterOk = false;
        if (needKey === "water" && !bestCovers && !dryNow) {
          if (window.ABADINO_VILLAGE?.isPointNearWaterSource?.(fake.x, fake.z, fake.tilesW, fake.tilesD)) {
            bestCovers = true;
            canalWaterOk = true;
          }
        }
        if (bestCovers) met++;
        return {
          need: needKey, name: meta.name, icon: meta.icon, met: bestCovers,
          providerName: canalWaterOk
            ? "شبکه جوی آب / رودخانه"
            : (best ? `${best.name || best.type}${bestReason ? ` (${bestReason})` : ""}` : "تأمین‌کننده‌ای ساخته نشده"),
          distTiles: canalWaterOk || !best ? null : Math.round((bestDist / TILE_UNITS) * 10) / 10,
          radiusTiles: canalWaterOk || !best ? null : bestRadius,
          suggestion: getSuggestedProvidersForNeed(needKey)
        };
      });
      const pct = Math.round((met / needs.length) * 100);
      needsEval = {
        total: needs.length,
        met,
        pct,
        unmet: details.filter(d => !d.met),
        details
      };
    }

    return { providerCoverage, needsEval };
  }

  // ۱۵.۱۰ — نسبت جمعیت مشمول مالیات (فقط خانه‌های با پوشش ≥ ۶۰٪)
  function getTaxablePopulationRatio(placedInput = null) {
    const placed = placedInput || getNonRoadBuildingsSafe();
    const now = Date.now();
    let totalCap = 0, taxableCap = 0;
    for (const b of placed) {
      if (b.workMode === "build" && b.buildEndAt && b.buildEndAt > now) continue;
      if (b.type !== "house" && b.type !== "noble_house") continue;
      const lvlIdx = Math.max(0, Math.min(2, (Number(b.level) || 1) - 1));
      const cap = b.type === "noble_house" ? NOBLE_POP_BY_LVL[lvlIdx] : HOUSE_POP_BY_LVL[lvlIdx];
      totalCap += cap;
      const ev = evaluateBuildingNeeds(b);
      if (!ev || ev.pct >= 60) taxableCap += cap;
    }
    if (totalCap <= 0) return 1;
    return taxableCap / totalCap;
  }

  // ۱۵.۷ — تخمین ساکنان و رضایت یک خانه برای نمایش در پنل اطلاعات
  function getHouseResidentEstimate(buildingId) {
    const placed = getNonRoadBuildingsSafe();
    const b = placed.find(x => x.id === buildingId);
    if (!b || (b.type !== "house" && b.type !== "noble_house")) return null;
    const lvlIdx = Math.max(0, Math.min(2, (Number(b.level) || 1) - 1));
    const cap = b.type === "noble_house" ? NOBLE_POP_BY_LVL[lvlIdx] : HOUSE_POP_BY_LVL[lvlIdx];
    const totalCap = Math.max(1, Number(state.populationCap) || cap);
    const ratio = Math.min(1, Math.max(0, (Number(state.population) || 0) / totalCap));
    const ev = evaluateBuildingNeeds(b);
    const localSat = Math.max(0, Math.min(100, Math.round((Number(state.satisfaction) || 75) + ((ev?.satDelta || 0) * 3))));
    const residents = ev && ev.evacuate ? 0 : Math.min(cap, Math.round(cap * ratio));
    return { residents, capacity: cap, satisfaction: localSat, paysTax: !ev || ev.pct >= 60 };
  }

  function updateAbAnbarCisterns() {
    const placed = getNonRoadBuildingsSafe();
    if (!placed.length) return;
    const now = Date.now();
    const dryNow = isDroughtNow();
    let changed = false;
    const patchMap = {};
    placed.forEach(b => {
      if (b.type !== "ab_anbar") return;
      if (b.workMode === "build" && b.buildEndAt && b.buildEndAt > now) return;
      const lvl = Math.max(1, Math.min(3, Number(b.level) || 1));
      const cap = lvl === 3 ? 700 : (lvl === 2 ? 350 : 150);
      const cur = Math.max(0, Math.min(cap, Number(b.waterStored) || 0));
      if (dryNow) {
        if (cur > 0) {
          b.waterStored = Math.max(0, cur - 4);
          patchMap[b.id] = { waterStored: b.waterStored };
          changed = true;
        }
      } else {
        const hasSupply = (Number(state.water) || 0) >= 20 || Boolean(window.ABADINO_VILLAGE?.hasBuildingWaterAccess?.(b.id));
        if (hasSupply && cur < cap) {
          b.waterStored = Math.min(cap, cur + 25);
          patchMap[b.id] = { waterStored: b.waterStored };
          changed = true;
        }
      }
    });
    if (changed) {
      try {
        // Avoid heavy JSON.stringify of thousands of roads every 6s; persisted on regular save
        window.ABADINO_VILLAGE?.patchBuildingFieldsInCache?.(patchMap);
      } catch (e) {}
    }
  }

  function getBuildingBonusMultiplier(kind) {
    const placed = getNonRoadBuildingsSafe();
    const nowMs = Date.now();
    let bonus = 0;
    placed.forEach(b => {
      if (b.workMode === "build" && b.buildEndAt && b.buildEndAt > nowMs) return;
      if (kind === "farmYield" && b.type === "pigeon_tower") bonus += 0.10;
      else if (kind === "sellPrice" && b.type === "bazaar") bonus += 0.15;
      else if (kind === "tax" && b.type === "tax_office") bonus += 0.10;
      else if (kind === "totalProd" && b.type === "divan_house") bonus += 0.05;
      else if (kind === "buildSpeed" && b.type === "blacksmith") bonus += 0.05;
      else if (kind === "caravanSpeed") {
        if (b.type === "stable" || b.type === "chapar" || b.type === "post_office") bonus += 0.10;
      }
    });
    return 1 + Math.min(1.5, bonus);
  }

  // =========================================================
  // بخش ۱۶ — بونوس‌های واقعی فرمان‌های دیوان کدخدا و پیمان‌های همسایگان
  // =========================================================
  let _divanCacheTs = 0;
  let _pactCacheTs = 0;
  let _divanBonusCache = null;
  let _pactBonusCache = null;

  function invalidateDiplomacyCache() {
    _divanCacheTs = 0;
    _pactCacheTs = 0;
    _divanBonusCache = null;
    _pactBonusCache = null;
    recalcCaps();
    emit();
  }

  function getActiveDivanBonuses() {
    const nowPerf = performance.now();
    if (_divanBonusCache) return _divanBonusCache;
    let satBonus = 0, defBonus = 0;
    const now = Date.now();
    try {
      const d = JSON.parse(localStorage.getItem("abadino_divan_v1") || "null");
      if (d && d.decrees) {
        if ((Number(d.decrees.festivalUntil) || 0) > now) satBonus += 12;
        if ((Number(d.decrees.rationUntil) || 0) > now) satBonus += 8;
        if ((Number(d.decrees.mobilizeUntil) || 0) > now) defBonus += 40;
      }
    } catch (e) {}
    _divanBonusCache = { satBonus, defBonus };
    _divanCacheTs = nowPerf;
    return _divanBonusCache;
  }

  function getNeighborPactBonuses() {
    const nowPerf = performance.now();
    if (_pactBonusCache) return _pactBonusCache;
    let tradeCount = 0, defenseCount = 0;
    try {
      const nb = JSON.parse(localStorage.getItem("abadino_neighbors_v1") || "null");
      const pacts = Array.isArray(nb?.pacts) ? nb.pacts : [];
      pacts.forEach(p => {
        if (!p || !p.active) return;
        if (p.type === "trade") tradeCount++;
        else if (p.type === "defense") defenseCount++;
      });
    } catch (e) {}
    _pactBonusCache = {
      tradeCount,
      defenseCount,
      tradeBonus: Math.min(0.20, tradeCount * 0.05),
      defenseBonus: Math.min(140, defenseCount * 35)
    };
    _pactCacheTs = nowPerf;
    return _pactBonusCache;
  }

  function getTradeBonusRate() {
    const placed = getNonRoadBuildingsSafe();
    const nowMs = Date.now();
    let bestCaravanserai = 0;
    let extraTrade = 0;
    placed.forEach(b => {
      if (b.workMode === "build" && b.buildEndAt && b.buildEndAt > nowMs) return;
      if (b.type === "caravanserai") {
        const lvl = Math.max(1, Math.min(3, Number(b.level) || 1));
        const bonus = lvl === 3 ? 0.50 : (lvl === 2 ? 0.30 : 0.15);
        if (bonus > bestCaravanserai) bestCaravanserai = bonus;
      } else if (b.type === "timcheh") {
        extraTrade += 0.10;
      } else if (b.type === "post_office") {
        extraTrade += 0.05;
      }
    });
    const pactTrade = getNeighborPactBonuses().tradeBonus || 0;
    const climTrade = Number(getCurrentClimate()?.mods?.tradeBonus) || 0;
    return bestCaravanserai + Math.min(0.50, extraTrade) + pactTrade + climTrade;
  }

  // مختصات جغرافیایی و صادرات تمام ۳۱ استان ایران (برای محاسبه فاصله واقعی و کاروان‌های ورودی/خروجی)
  const IRAN_PROVINCES_TRADE = [
    { name: "خراسان رضوی",        lat: 36.26, lon: 59.61, exports: [{ id: "saffron", name: "زعفران", price: 15, qty: 10 }, { id: "pistachio", name: "پسته", price: 9, qty: 15 }, { id: "turquoise", name: "فیروزه", price: 25, qty: 5 }] },
    { name: "گیلان",              lat: 37.28, lon: 49.58, exports: [{ id: "rice", name: "برنج", price: 6, qty: 20 }, { id: "tea", name: "چای", price: 7, qty: 18 }, { id: "silk", name: "ابریشم", price: 18, qty: 10 }] },
    { name: "خوزستان",            lat: 31.32, lon: 48.67, exports: [{ id: "dates", name: "خرما", price: 5, qty: 25 }, { id: "sugarcane", name: "نیشکر", price: 5, qty: 25 }, { id: "fuel", name: "نفت", price: 6, qty: 20 }] },
    { name: "فارس",               lat: 29.59, lon: 52.58, exports: [{ id: "pomegranate", name: "انار", price: 5, qty: 20 }, { id: "grape", name: "انگور", price: 4, qty: 25 }, { id: "rosewater", name: "گلاب", price: 12, qty: 12 }] },
    { name: "کرمان",              lat: 30.28, lon: 57.08, exports: [{ id: "pistachio", name: "پسته", price: 9, qty: 18 }, { id: "dates", name: "خرما", price: 5, qty: 20 }, { id: "cumin", name: "زیره", price: 11, qty: 12 }] },
    { name: "اصفهان",             lat: 32.65, lon: 51.67, exports: [{ id: "tile", name: "کاشی", price: 14, qty: 15 }, { id: "fabric", name: "پارچه", price: 10, qty: 15 }, { id: "gaz", name: "گز", price: 9, qty: 15 }] },
    { name: "آذربایجان شرقی",     lat: 38.08, lon: 46.29, exports: [{ id: "grape", name: "انگور", price: 4, qty: 25 }, { id: "walnut_apple", name: "گردو و سیب", price: 6, qty: 20 }, { id: "carpet", name: "قالی", price: 28, qty: 6 }] },
    { name: "یزد",                lat: 31.89, lon: 54.36, exports: [{ id: "pistachio", name: "پسته", price: 9, qty: 16 }, { id: "pomegranate", name: "انار", price: 5, qty: 20 }, { id: "pottery", name: "سفال", price: 8, qty: 15 }] },
    { name: "مازندران",           lat: 36.56, lon: 53.06, exports: [{ id: "rice", name: "برنج", price: 6, qty: 22 }, { id: "citrus", name: "مرکبات", price: 5, qty: 20 }, { id: "tea", name: "چای", price: 7, qty: 15 }] },
    { name: "هرمزگان",            lat: 27.18, lon: 56.28, exports: [{ id: "dates", name: "خرما", price: 5, qty: 25 }, { id: "food", name: "ماهی و آذوقه", price: 5, qty: 20 }, { id: "spice", name: "ادویه", price: 13, qty: 12 }] },
    { name: "تهران",              lat: 35.69, lon: 51.39, exports: [{ id: "wheat", name: "گندم", price: 3, qty: 30 }, { id: "walnut_apple", name: "سیب و گردو", price: 6, qty: 18 }, { id: "brick", name: "خشت و آجر", price: 3, qty: 30 }] },
    { name: "البرز",              lat: 35.83, lon: 50.99, exports: [{ id: "walnut_apple", name: "گردو و سیب", price: 6, qty: 20 }, { id: "grape", name: "انگور", price: 4, qty: 22 }, { id: "wheat", name: "گندم", price: 3, qty: 25 }] },
    { name: "قم",                 lat: 34.64, lon: 50.88, exports: [{ id: "pistachio", name: "پسته", price: 9, qty: 15 }, { id: "sohan", name: "سوهان", price: 11, qty: 14 }, { id: "pomegranate", name: "انار", price: 5, qty: 20 }] },
    { name: "مرکزی",              lat: 34.09, lon: 49.69, exports: [{ id: "pomegranate", name: "انار ساوه", price: 5, qty: 22 }, { id: "pistachio", name: "پسته", price: 9, qty: 15 }, { id: "carpet", name: "فرش", price: 24, qty: 6 }] },
    { name: "قزوین",              lat: 36.27, lon: 50.00, exports: [{ id: "grape", name: "انگور و کشمش", price: 4, qty: 25 }, { id: "pistachio", name: "پسته", price: 9, qty: 15 }, { id: "wheat", name: "گندم", price: 3, qty: 30 }] },
    { name: "همدان",              lat: 34.80, lon: 48.51, exports: [{ id: "pottery", name: "سفال لالجین", price: 8, qty: 18 }, { id: "walnut_apple", name: "گردو", price: 6, qty: 20 }, { id: "grape", name: "انگور", price: 4, qty: 25 }] },
    { name: "زنجان",              lat: 36.67, lon: 48.48, exports: [{ id: "copper", name: "ظروف مسی", price: 12, qty: 12 }, { id: "grape", name: "انگور", price: 4, qty: 24 }, { id: "wheat", name: "گندم", price: 3, qty: 28 }] },
    { name: "اردبیل",             lat: 38.25, lon: 48.30, exports: [{ id: "honey", name: "عسل سبلان", price: 13, qty: 12 }, { id: "wheat", name: "گندم", price: 3, qty: 30 }, { id: "cotton", name: "پنبه", price: 6, qty: 18 }] },
    { name: "آذربایجان غربی",     lat: 37.55, lon: 45.07, exports: [{ id: "walnut_apple", name: "سیب ارومیه", price: 6, qty: 22 }, { id: "grape", name: "انگور", price: 4, qty: 24 }, { id: "wood", name: "چوب", price: 4, qty: 25 }] },
    { name: "کردستان",            lat: 35.31, lon: 46.99, exports: [{ id: "wheat", name: "گندم", price: 3, qty: 30 }, { id: "walnut_apple", name: "گردو", price: 6, qty: 18 }, { id: "wood", name: "چوب", price: 4, qty: 25 }] },
    { name: "کرمانشاه",           lat: 34.31, lon: 47.06, exports: [{ id: "wheat", name: "گندم", price: 3, qty: 30 }, { id: "barley", name: "جو", price: 2, qty: 35 }, { id: "oil_ghee", name: "روغن حیوانی", price: 12, qty: 12 }] },
    { name: "لرستان",             lat: 33.49, lon: 48.35, exports: [{ id: "pomegranate", name: "انار", price: 5, qty: 20 }, { id: "wood", name: "چوب بلوط", price: 4, qty: 28 }, { id: "wheat", name: "گندم", price: 3, qty: 28 }] },
    { name: "ایلام",              lat: 33.63, lon: 46.42, exports: [{ id: "wheat", name: "گندم", price: 3, qty: 28 }, { id: "dates", name: "خرما", price: 5, qty: 20 }, { id: "fuel", name: "نفت", price: 6, qty: 18 }] },
    { name: "بوشهر",              lat: 28.92, lon: 50.82, exports: [{ id: "dates", name: "خرما", price: 5, qty: 25 }, { id: "fuel", name: "نفت", price: 6, qty: 20 }, { id: "food", name: "ماهی خلیج", price: 5, qty: 20 }] },
    { name: "کهگیلویه و بویراحمد", lat: 30.67, lon: 51.59, exports: [{ id: "walnut_apple", name: "گردو و سیب", price: 6, qty: 18 }, { id: "rice", name: "برنج چمپا", price: 6, qty: 18 }, { id: "wood", name: "چوب", price: 4, qty: 24 }] },
    { name: "چهارمحال و بختیاری", lat: 32.33, lon: 50.86, exports: [{ id: "walnut_apple", name: "بادام و گردو", price: 6, qty: 20 }, { id: "gaz", name: "گز بلداجی", price: 9, qty: 14 }, { id: "wheat", name: "گندم", price: 3, qty: 25 }] },
    { name: "سمنان",              lat: 35.57, lon: 53.39, exports: [{ id: "pistachio", name: "پسته دامغان", price: 9, qty: 18 }, { id: "cotton", name: "پنبه", price: 6, qty: 20 }, { id: "brick", name: "خشت و گچ", price: 3, qty: 30 }] },
    { name: "گلستان",             lat: 36.84, lon: 54.43, exports: [{ id: "cotton", name: "پنبه", price: 6, qty: 22 }, { id: "wheat", name: "گندم", price: 3, qty: 30 }, { id: "wood", name: "چوب جنگلی", price: 4, qty: 28 }] },
    { name: "خراسان شمالی",       lat: 37.47, lon: 57.33, exports: [{ id: "grape", name: "انگور", price: 4, qty: 25 }, { id: "wheat", name: "گندم", price: 3, qty: 28 }, { id: "barley", name: "جو", price: 2, qty: 32 }] },
    { name: "خراسان جنوبی",       lat: 32.87, lon: 59.22, exports: [{ id: "saffron", name: "زعفران قائنات", price: 15, qty: 12 }, { id: "pomegranate", name: "زرشک و انار", price: 6, qty: 18 }, { id: "dates", name: "خرما", price: 5, qty: 20 }] },
    { name: "سیستان و بلوچستان",  lat: 29.49, lon: 60.86, exports: [{ id: "dates", name: "خرمای مضافتی", price: 5, qty: 25 }, { id: "pistachio", name: "پسته", price: 9, qty: 14 }, { id: "spice", name: "ادویه و سوزن‌دوزی", price: 12, qty: 12 }] }
  ];

  const INCOMING_CARAVAN_KEY = "abadino_incoming_caravans_v1";
  let currentProvinceName = "خراسان رضوی";
  function getCurrentClimate() {
    if (window.ABADINO_DATA && typeof window.ABADINO_DATA.getProvinceClimate === "function") {
      return window.ABADINO_DATA.getProvinceClimate(currentProvinceName);
    }
    return {
      id: "desert", name: "کویری و نیمه‌خشک", icon: "🏜️", color: "#f59e0b",
      mods: { droughtCycleMult: 1, droughtDurMult: 1, waterUseMult: 1, waterWellMult: 1, qanatRadiusBonus: 0, windcatcherSatBonus: 0, brickProdMult: 1, woodProdMult: 1, stoneProdMult: 1, fishProdMult: 1, livestockProdMult: 1, tradeBonus: 0, caravanSpeedMult: 1, winterFarmMult: 1, farmSpeedMult: 1 }
    };
  }
  let incomingSpawnAccum = 0;

  function findProvinceInfo(name) {
    const n = String(name || "").trim();
    if (!n) return IRAN_PROVINCES_TRADE[0];
    return IRAN_PROVINCES_TRADE.find(p => p.name === n || n.includes(p.name) || p.name.includes(n)) || IRAN_PROVINCES_TRADE[0];
  }

  function calcDistanceKm(provA, provB) {
    const a = findProvinceInfo(provA), b = findProvinceInfo(provB);
    if (a.name === b.name) return 80;
    const toRad = d => (d * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat), dLon = toRad(b.lon - a.lon);
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return Math.max(80, Math.round(6371 * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x))));
  }

  // فرمول بخش ۱۱: فاصله(کیلومتر) ÷ ۸۰ = زمان(دقیقه)
  function calcOneWayMinutes(provA, provB) {
    return Math.max(1, Math.round((calcDistanceKm(provA, provB) / 80) * 10) / 10);
  }

  function calcRoundTripSeconds(destProvince) {
    const oneWayMin = calcOneWayMinutes(currentProvinceName, destProvince);
    const climSpd = Number(getCurrentClimate()?.mods?.caravanSpeedMult) || 1.0;
    const speedMult = getBuildingBonusMultiplier("caravanSpeed") * climSpd;
    return Math.max(20, Math.round((oneWayMin * 2 * 60) / speedMult));
  }

  let _incomingCaravansCache = null;
  function getIncomingCaravans() {
    if (_incomingCaravansCache !== null) return _incomingCaravansCache;
    try {
      const l = JSON.parse(localStorage.getItem(INCOMING_CARAVAN_KEY) || "[]");
      _incomingCaravansCache = Array.isArray(l) ? l : [];
    } catch (e) { _incomingCaravansCache = []; }
    return _incomingCaravansCache;
  }

  function saveIncomingCaravans(list) {
    _incomingCaravansCache = Array.isArray(list) ? list : [];
    try { localStorage.setItem(INCOMING_CARAVAN_KEY, JSON.stringify(_incomingCaravansCache)); } catch (e) {}
  }

  function spawnIncomingCaravan() {
    const others = IRAN_PROVINCES_TRADE.filter(p => p.name !== currentProvinceName);
    const src = others[Math.floor(Math.random() * others.length)] || IRAN_PROVINCES_TRADE[0];
    const distKm = calcDistanceKm(src.name, currentProvinceName);
    const oneWayMin = calcOneWayMinutes(src.name, currentProvinceName);
    const now = Date.now();
    const cv = {
      id: "inc_" + now + "_" + Math.floor(Math.random() * 999),
      province: src.name,
      distKm,
      oneWayMin,
      departedAt: now,
      arriveAt: now + Math.round(oneWayMin * 60 * 1000),
      leaveAt: now + Math.round((oneWayMin + 8) * 60 * 1000), // ۸ دقیقه توقف در بازارچه
      arrivedNotified: false,
      goods: src.exports.map(g => ({ ...g, bought: false }))
    };
    const list = getIncomingCaravans();
    list.push(cv);
    saveIncomingCaravans(list);
    return cv;
  }

  function processIncomingCaravans(dt) {
    const now = Date.now();
    let list = getIncomingCaravans();
    incomingSpawnAccum += dt;
    // اگر کمتر از ۲ کاروان ورودی فعال است، هر ۳ دقیقه یک کاروان جدید از یکی از ۳۱ استان راه بیفتد
    if (list.length < 2 && (incomingSpawnAccum >= 180 || list.length === 0)) {
      incomingSpawnAccum = 0;
      spawnIncomingCaravan();
      list = getIncomingCaravans();
    }
    let changed = false;
    const active = [];
    for (const cv of list) {
      if (now >= cv.leaveAt) { changed = true; continue; }
      if (now >= cv.arriveAt && !cv.arrivedNotified) {
        cv.arrivedNotified = true;
        changed = true;
        try { window.ABADINO_VILLAGE_HUD?.onIncomingCaravanArrived?.(cv); } catch (e) {}
      }
      active.push(cv);
    }
    if (changed) saveIncomingCaravans(active);
  }

  function buyFromIncomingCaravan(caravanId, goodIds = []) {
    const list = getIncomingCaravans();
    const cv = list.find(c => c.id === caravanId);
    if (!cv) return { ok: false, reason: "این کاروان دیگر در آبادی نیست." };
    const idSet = new Set(goodIds);
    const selected = (cv.goods || []).filter(g => !g.bought && idSet.has(g.id));
    if (!selected.length) return { ok: false, reason: "هیچ کالایی انتخاب نشده است." };

    const totalCost = selected.reduce((acc, g) => acc + (g.price * g.qty), 0);
    if (state.coins < totalCost) return { ok: false, reason: `سکه کافی ندارید! مجموع خرید ${totalCost} سکه است.` };
    const needStoreSpace = selected.reduce((acc, g) => acc + ((g.id === "wood" || g.id === "brick" || g.id === "food") ? g.qty : 0), 0);
    if (needStoreSpace > 0 && (getStorageUsed() + needStoreSpace) > state.storageCap) {
      return { ok: false, reason: "فضای انبار برای این محموله کافی نیست! ابتدا انبار بسازید یا ارتقا دهید." };
    }

    state.coins -= totalCost;
    const fm = window.ABADINO_FARMING;
    selected.forEach(g => {
      g.bought = true;
      if (g.id === "fuel") state.fuel = Math.min(state.fuelCap, state.fuel + g.qty);
      else if (g.id === "wood" || g.id === "brick" || g.id === "food") {
        state.storage[g.id] = (state.storage[g.id] || 0) + g.qty;
      } else if (g.id === "turquoise") {
        state.turquoise = (state.turquoise || 0) + g.qty;
      } else if (fm?.addCropToInventory) {
        fm.addCropToInventory(g.id, g.qty);
      } else {
        state.storage.food = (state.storage.food || 0) + g.qty;
      }
    });

    saveIncomingCaravans(list);
    save();
    emit();
    return { ok: true, totalCost, count: selected.length };
  }

  function calculateCaravanReturn(cargoValue) {
    const val = Math.max(0, Number(cargoValue) || 0);
    return Math.round(val * 1.3 * (1 + getTradeBonusRate()));
  }

  let _activeCaravansCache = null;
  function getActiveCaravans() {
    if (_activeCaravansCache !== null) return _activeCaravansCache;
    try {
      const l = JSON.parse(localStorage.getItem("abadino_caravans_v1") || "[]");
      _activeCaravansCache = Array.isArray(l) ? l : [];
    } catch (e) { _activeCaravansCache = []; }
    return _activeCaravansCache;
  }

  function saveActiveCaravans(list) {
    _activeCaravansCache = Array.isArray(list) ? list : [];
    try { localStorage.setItem("abadino_caravans_v1", JSON.stringify(_activeCaravansCache)); } catch (e) {}
  }

  function dispatchTradeCaravan({ destName, itemKey, itemLabel, qty, cargoValue, guardsCount = 0 }) {
    const expectedReturn = calculateCaravanReturn(cargoValue);
    const roundTripSec = calcRoundTripSeconds(destName);
    const now = Date.now();
    const caravan = {
      id: "cv_" + now + "_" + Math.floor(Math.random() * 999),
      destName: destName || "خراسان رضوی",
      distKm: calcDistanceKm(currentProvinceName, destName),
      guardsCount: Math.max(0, Number(guardsCount) || 0),
      itemKey,
      itemLabel,
      qty,
      cargoValue,
      expectedReturn,
      departedAt: now,
      returnAt: now + roundTripSec * 1000
    };
    const list = getActiveCaravans();
    list.push(caravan);
    saveActiveCaravans(list);
    return caravan;
  }

  function processArrivedCaravans() {
    const list = getActiveCaravans();
    if (!list.length) return;
    const now = Date.now();
    const remaining = [];
    let arrivedAny = false;
    for (const c of list) {
      if (now >= (Number(c.returnAt) || 0)) {
        let profit = Math.max(0, Number(c.expectedReturn) || 0);
        // ۱۳.۴ — حمله راهزن به کاروان: شانس ۱۰٪ × (ثروت ÷ ۱۰٬۰۰۰)، مقابله با چاپارخانه و نگهبان
        const wealth = getVillageWealth();
        const placedNow = getNonRoadBuildingsSafe();
        const hasChapar = placedNow.some(b => b.type === "chapar" && !(b.buildEndAt && b.buildEndAt > now));
        let ambushChance = Math.min(0.60, 0.10 * (wealth / 10000));
        if (hasChapar) ambushChance *= 0.65;
        ambushChance *= Math.max(0.15, 1 - (Number(c.guardsCount) || 0) * 0.18);
        if (Math.random() < ambushChance) {
          const lost = Math.round(profit * 0.20);
          profit = Math.max(0, profit - lost);
          c.ambushed = true;
          c.lostCoins = lost;
          try { window.ABADINO_VILLAGE_HUD?.onCaravanAttacked?.(c, lost); } catch (e) {}
        }
        c.finalReturn = profit;
        state.coins = Math.min(state.coinsCap, state.coins + profit);
        arrivedAny = true;
        try { window.ABADINO_VILLAGE_HUD?.onCaravanReturned?.(c); } catch (e) {}
      } else {
        remaining.push(c);
      }
    }
    if (arrivedAny) {
      saveActiveCaravans(remaining);
      save();
      emit();
    }
  }

  function getDarolLevel() {
    const placed = getNonRoadBuildingsSafe();
    const dPlaced = placed.find(b => b.type === "darol_hokomeh");
    if (dPlaced) return Math.max(1, Number(dPlaced.level) || 1);
    const d = state.buildings.find(b => b.type === "darolhokoumeh");
    return d ? d.level : 0;
  }

  function getDateString() {
    const mName = PERSIAN_MONTHS[(state.month - 1) % 12] || "فروردین";
    return `${state.day} ${mName} ${state.year}`;
  }

  function getCurrentSeason() {
    const base = SEASONS[state.seasonIndex] || SEASONS[0];
    if (base.id === "winter") {
      const wMult = Number(getCurrentClimate()?.mods?.winterFarmMult) || 1.0;
      return { ...base, farmBonus: Math.max(0.2, Math.min(1.0, Number((base.farmBonus * wMult).toFixed(2)))) };
    }
    return base;
  }

  function recalcCaps() {
    const darolLvl = getDarolLevel();
    let popCap = 0;
    let storeCap = 500 + Math.max(0, darolLvl - 1) * 150;
    let waterCap = 100 + Math.max(0, darolLvl - 1) * 100;
    let fuelCap = 200 + Math.max(0, darolLvl - 1) * 80;
    let coinsCap = 5000 + Math.max(0, darolLvl - 1) * 1500;
    let satBonus = 0;

    const placed = getNonRoadBuildingsSafe();
    const nowMs = Date.now();
    let hallBuilders = 0;
    const WAREHOUSE_ADD = [400, 1000, 2200];
    const AB_ANBAR_ADD = [150, 350, 700];
    placed.forEach(b => {
      const isInitialBuild = b.workMode === "build" && b.buildEndAt && b.buildEndAt > nowMs;
      if (isInitialBuild) return;
      const lvlIdx = Math.max(0, Math.min(2, (Number(b.level) || 1) - 1));
      if (b.type === "house") popCap += HOUSE_POP_BY_LVL[lvlIdx];
      else if (b.type === "noble_house") popCap += NOBLE_POP_BY_LVL[lvlIdx];
      else if (b.type === "warehouse") storeCap += WAREHOUSE_ADD[lvlIdx];
      else if (b.type === "ab_anbar") waterCap += AB_ANBAR_ADD[lvlIdx];
      else if (b.type === "builders_hall") hallBuilders = Math.max(hallBuilders, lvlIdx + 1);
      else if (b.type === "granary") storeCap += 200 * (lvlIdx + 1);
      else if (b.type === "mint") coinsCap += 500 * (lvlIdx + 1);
      else if (b.type === "treasury_house") coinsCap += 1000 * (lvlIdx + 1);
      else if (b.type === "oil_storage") fuelCap += 200 * (lvlIdx + 1);
      if (SAT_BONUS_BY_TYPE[b.type]) {
        let sb = SAT_BONUS_BY_TYPE[b.type];
        if (b.type === "windcatcher") sb = Math.max(2, sb + (Number(getCurrentClimate()?.mods?.windcatcherSatBonus) || 0));
        satBonus += sb;
      }
    });
    satBonus = Math.min(40, satBonus);

    state.buildings.forEach(b => {
      const def = BUILDING_CATALOG[b.type];
      if (!def) return;
      if (def.storageBonus) storeCap += def.storageBonus * b.level;
      if (b.type === "well") waterCap += 120 * b.level;
      if (b.type === "oil_well") fuelCap += 100 * b.level;
    });

    state.populationCap = popCap;
    if (state.population > popCap) state.population = popCap;
    state.storageCap = storeCap;
    state.waterCap = waterCap;
    state.fuelCap = fuelCap;
    state.coinsCap = coinsCap;
    const darolExtraBuilders = (darolLvl >= 15 ? 2 : (darolLvl >= 10 ? 1 : 0));
    state.buildersTotal = Math.min(6, 1 + hallBuilders + darolExtraBuilders);
    state.seasonIndex = Math.floor(((state.month || 1) - 1) / 3);

    // اثر مالیات: ۱۰٪ پایه؛ هر ۲٪ بالاتر = −۲ رضایت، هر ۲٪ پایین‌تر = +۲ رضایت
    const taxEffect = -(state.taxRate - 10);
    // اثر منابع: غذا > ۱۰ و آب > ۱۵ -> +۸؛ در غیر این صورت −۲۵ (تا در بحران واقعی رضایت زیر ۳۰ برود)
    const resourceEffect = (state.water > 15 && state.storage.food > 10) ? 8 : -25;
    const crisisPenalty = (state.famineActive ? -20 : 0) + ((Number(state.raidPenaltySec) || 0) > 0 ? -15 : 0);
    const covSum = computeVillageServiceCoverageSummary();
    const coverageSat = covSum.netSat;
    const decreeSat = getActiveDivanBonuses().satBonus || 0;
    state.satBreakdown = {
      base: 72,
      buildings: satBonus,
      coverage: coverageSat,
      decrees: decreeSat,
      resources: resourceEffect,
      tax: taxEffect,
      crisis: crisisPenalty
    };
    state.satisfaction = Math.max(0, Math.min(100, Math.round(72 + satBonus + coverageSat + decreeSat + resourceEffect + taxEffect + crisisPenalty)));
  }

  function save() {
    try {
      const lightSt = Object.assign({}, state, { buildings: [] });
      localStorage.setItem(SAVE_PREFIX + currentUid, JSON.stringify(lightSt));
    } catch (e) {}
  }

  function loadForPlayer(playerData) {
    invalidateServiceCache();
    currentUid = (playerData && playerData.uid) ? playerData.uid : "guest";
    if (playerData && playerData.province) currentProvinceName = playerData.province;
    try {
      const raw = localStorage.getItem(SAVE_PREFIX + currentUid);
      if (raw) {
        const parsed = JSON.parse(raw);
        state = {
          ...createDefaultState(),
          ...parsed,
          storage: { ...createDefaultState().storage, ...(parsed.storage || {}) },
          buildings: Array.isArray(parsed.buildings) ? parsed.buildings : []
        };
      } else {
        state = createDefaultState();
      }
    } catch (e) {
      state = createDefaultState();
    }
    state.leagueId = getLeagueInfo().current.id;
    recalcCaps();
    emit();
    return state;
  }

  function addXP(amount) {
    state.xp += amount;
    while (state.xp >= state.xpNext) {
      state.xp -= state.xpNext;
      state.level += 1;
      state.xpNext = Math.round(state.xpNext * 1.45);
      state.coins = Math.min(state.coinsCap, state.coins + 150 * state.level);
      state.turquoise += 5;
    }
  }

  function canAfford(cost) {
    if (!cost) return true;
    if ((cost.coins || 0) > state.coins) return false;
    if ((cost.wood || 0) > state.storage.wood) return false;
    if ((cost.brick || 0) > state.storage.brick) return false;
    if ((cost.food || 0) > state.storage.food) return false;
    return true;
  }

  function spendCost(cost) {
    if (!canAfford(cost)) return false;
    state.coins -= (cost.coins || 0);
    state.storage.wood -= (cost.wood || 0);
    state.storage.brick -= (cost.brick || 0);
    state.storage.food -= (cost.food || 0);
    return true;
  }

  function placeBuilding(type, x, z) {
    const def = BUILDING_CATALOG[type];
    if (!def) return { ok: false, reason: "سازه نامعتبر است." };

    const count = state.buildings.filter(b => b.type === type).length;
    if (count >= def.maxCount) {
      return { ok: false, reason: `حداکثر تعداد مجاز ${def.name} ساخته شده است.` };
    }
    if (type !== "darolhokoumeh" && getDarolLevel() < def.reqDarolLevel) {
      return { ok: false, reason: "ابتدا باید دارالحکومه را بنا کنید." };
    }
    if (!canAfford(def.cost)) {
      return { ok: false, reason: "منابع یا سکه کافی برای ساخت این بنا ندارید." };
    }

    spendCost(def.cost);
    const b = {
      uid: `${type}_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      type,
      level: 1,
      x: Math.round(x),
      z: Math.round(z),
      createdAt: Date.now()
    };
    state.buildings.push(b);
    addXP(def.xpReward || 20);

    if (state.tutorialStep === 1 && type === "darolhokoumeh") state.tutorialStep = 2;
    else if (state.tutorialStep === 2 && type === "house") state.tutorialStep = 3;
    else if (state.tutorialStep === 3) {
      const hasWell = state.buildings.some(i => i.type === "well");
      const hasFarm = state.buildings.some(i => i.type === "farm");
      const hasBarn = state.buildings.some(i => i.type === "barn");
      if (hasWell && hasFarm && hasBarn) {
        state.tutorialStep = 4;
        state.coins = Math.min(state.coinsCap, state.coins + 200);
      }
    }

    recalcCaps();
    save();
    emit();
    return { ok: true, building: b };
  }

  function moveBuilding(buildingUid, x, z) {
    const b = state.buildings.find(i => i.uid === buildingUid);
    if (!b || b.type === "darolhokoumeh") return false;
    b.x = Math.round(x);
    b.z = Math.round(z);
    save();
    emit();
    return true;
  }

  function getUpgradeCost(building) {
    const def = BUILDING_CATALOG[building.type];
    if (!def || building.level >= def.maxLevel) return null;
    const mult = Math.pow(1.45, building.level - 1);
    return {
      coins: Math.round((def.upgradeBase.coins || 100) * mult),
      wood: Math.round((def.upgradeBase.wood || 0) * mult),
      brick: Math.round((def.upgradeBase.brick || 0) * mult)
    };
  }

  function upgradeBuilding(buildingUid) {
    const b = state.buildings.find(i => i.uid === buildingUid);
    if (!b) return { ok: false, reason: "سازه پیدا نشد." };
    const def = BUILDING_CATALOG[b.type];
    if (b.level >= def.maxLevel) return { ok: false, reason: "این سازه به بالاترین سطح رسیده است." };

    const cost = getUpgradeCost(b);
    if (!canAfford(cost)) return { ok: false, reason: "سکه یا مصالح کافی برای ارتقا ندارید." };

    spendCost(cost);
    b.level += 1;
    addXP(Math.round((def.xpReward || 25) * 1.4));
    recalcCaps();
    save();
    emit();
    return { ok: true, building: b };
  }

  function buyMarketItem(key, qty = 10) {
    const item = MARKET_ITEMS.find(i => i.key === key);
    if (!item) return { ok: false, reason: "کالا یافت نشد." };
    const totalPrice = item.buyPrice * qty;
    if (state.coins < totalPrice) return { ok: false, reason: "سکه کافی ندارید." };

    if (key === "water") {
      state.water = Math.min(state.waterCap, state.water + qty);
    } else if (key === "fuel") {
      state.fuel = Math.min(state.fuelCap, state.fuel + qty);
    } else {
      const freeSpace = Math.max(0, state.storageCap - getStorageUsed());
      if (freeSpace < qty) return { ok: false, reason: "فضای انبار پر است؛ یک انبار جدید بسازید." };
      state.storage[key] = (state.storage[key] || 0) + qty;
    }

    state.coins -= totalPrice;
    save();
    emit();
    return { ok: true };
  }

  function sellMarketItem(key, qty = 10) {
    const item = MARKET_ITEMS.find(i => i.key === key);
    if (!item) return { ok: false, reason: "کالا یافت نشد." };

    if (key === "water") {
      if (state.water < qty) return { ok: false, reason: "موجودی آب کافی نیست." };
      state.water -= qty;
    } else if (key === "fuel") {
      if (state.fuel < qty) return { ok: false, reason: "موجودی سوخت کافی نیست." };
      state.fuel -= qty;
    } else {
      if ((state.storage[key] || 0) < qty) return { ok: false, reason: "موجودی انبار کافی نیست." };
      state.storage[key] -= qty;
    }

    state.coins = Math.min(state.coinsCap, state.coins + item.sellPrice * qty);
    save();
    emit();
    return { ok: true };
  }

  function setTaxRate(rate) {
    const snapped = Math.round(Number(rate || 0) / 2) * 2;
    state.taxRate = Math.max(0, Math.min(30, snapped));
    recalcCaps();
    save();
    emit();
  }

  function getSatisfactionBreakdown() {
    if (!state.satBreakdown) recalcCaps();
    return Object.assign({ base: 72, buildings: 0, coverage: 0, decrees: 0, resources: 8, tax: 0, crisis: 0 }, state.satBreakdown || {}, { total: state.satisfaction });
  }

  function setTutorialStep(step) {
    state.tutorialStep = step;
    save();
    emit();
  }

  function getProductionRates() {
    const season = SEASONS[state.seasonIndex] || SEASONS[0];
    let waterPerMin = 0;
    let foodPerMin = 0;
    let fuelPerMin = 0;
    let woodPerMin = 0;
    let brickPerMin = 0;
    const taxMult = getBuildingBonusMultiplier("tax");
    const leagueMult = 1 + (getLeagueInfo().current.bonus || 0);
    const totalProdMult = getBuildingBonusMultiplier("totalProd") * leagueMult;
    const taxableRatio = getTaxablePopulationRatio();
    let taxCoinsPerMin = Math.round(state.population * taxableRatio * (state.taxRate / 10) * 2 * taxMult);
    let workshopCoinsPerMin = 0;

    const placed = getNonRoadBuildingsSafe();
    const nowMs = Date.now();
    const wf = window.ABADINO_WORKFORCE;
    const _wfByBld = getCachedWorkforce().byBld;

    placed.forEach(b => {
      if (b.workMode === "build" && b.buildEndAt && b.buildEndAt > nowMs) return;
      const lvl = Math.max(1, Math.min(3, Number(b.level) || 1));

      // کارگاه‌های صنعتی ۱۰.۳: فقط با حداقل ۱ کارگر (بدون کارگر = صفر)
      const indTiers = INDUSTRIAL_COIN_TIERS[b.type];
      if (indTiers && wf && !state.workersPausedUnpaid) {
        const hired = _wfByBld.get(b.id) || [];
        if (hired.length > 0) {
          const baseCoin = indTiers[lvl - 1] || indTiers[0];
          const effMult = wf.getBuildingEfficiencyBonus ? wf.getBuildingEfficiencyBonus(b.id) : 1.0;
          const needEff = evaluateBuildingNeeds(b)?.efficiency ?? 1.0;
          workshopCoinsPerMin += Math.round(baseCoin * effMult * needEff * totalProdMult);
        }
        return;
      }

      // سازه‌های تولید پایه ۱۰.۱، ۱۰.۲ و ۱۰.۴
      const baseRate = BASE_PROD_RATES[b.type];
      if (baseRate) {
        let canRun = !baseRate.needsWorker;
        let effMult = 1.0;
        if (baseRate.needsWorker && wf && !state.workersPausedUnpaid) {
          const hired = _wfByBld.get(b.id) || [];
          if (hired.length > 0) {
            canRun = true;
            effMult = wf.getBuildingEfficiencyBonus ? wf.getBuildingEfficiencyBonus(b.id) : 1.0;
          }
        }
        if (canRun) {
          const lvlMult = lvl === 3 ? 2.0 : (lvl === 2 ? 1.45 : 1.0);
          const needEff = evaluateBuildingNeeds(b)?.efficiency ?? 1.0;
          const mult = lvlMult * effMult * needEff * totalProdMult;
          const cMods = getCurrentClimate()?.mods || {};
          if (baseRate.water && !isDroughtNow()) waterPerMin += Math.round(baseRate.water * lvlMult * (Number(cMods.waterWellMult) || 1.0));
          if (baseRate.wood) woodPerMin += Math.round(baseRate.wood * mult * (Number(cMods.woodProdMult) || 1.0));
          if (baseRate.brick) {
            const bClim = b.type === "stone_quarry" ? (Number(cMods.stoneProdMult) || 1.0) : (Number(cMods.brickProdMult) || 1.0);
            brickPerMin += Math.round(baseRate.brick * mult * bClim);
          }
          if (baseRate.food) {
            const fClim = b.type === "fishery" ? (Number(cMods.fishProdMult) || 1.0) : ((b.type === "livestock_pen" || b.type === "coop") ? (Number(cMods.livestockProdMult) || 1.0) : 1.0);
            foodPerMin += Math.round(baseRate.food * mult * season.farmBonus * fClim);
          }
          if (baseRate.fuel) fuelPerMin += Math.round(baseRate.fuel * mult);
          if (baseRate.coins) workshopCoinsPerMin += Math.round(baseRate.coins * mult);
        }
      }
    });

    const foodNeedPerMin = Math.round(state.population * 0.5);
    return {
      waterNet: waterPerMin - Math.round(state.population * 0.6 * (Number(getCurrentClimate()?.mods?.waterUseMult) || 1.0)),
      foodProdPerMin: foodPerMin,
      foodNeedPerMin,
      foodNet: foodPerMin - foodNeedPerMin,
      fuelNet: fuelPerMin - Math.round(state.population * 0.25),
      woodPerMin,
      brickPerMin,
      taxableRatio,
      taxCoinsPerMin,
      workshopCoinsPerMin,
      coinsPerMin: taxCoinsPerMin + workshopCoinsPerMin
    };
  }

  // =========================================================
  // بخش ۱۳ — موتور چالش‌ها (خشکسالی، قحطی، آفت، حمله راهزنان)
  // =========================================================
  const DROUGHT_CYCLE_SEC = 1440;   // هر ۲۴ دقیقه واقعی
  const DROUGHT_WARN_BEFORE = 120;  // ۲ دقیقه قبل هشدار بحرانی
  const DROUGHT_DURATION_SEC = 480; // مدت ۸ دقیقه واقعی
  const RAID_WARNING_SEC = 3600;    // ۱ ساعت قبل از حمله راهزنان

  function getVillageWealth() {
    const storeVal = ((state.storage?.wood || 0) + (state.storage?.brick || 0) + (state.storage?.food || 0)) * 3;
    return Math.round((Number(state.coins) || 0) + storeVal);
  }

  function getVillageDefensePower() {
    const placed = getNonRoadBuildingsSafe();
    const now = Date.now();
    const wf = window.ABADINO_WORKFORCE;
    let def = 0;
    placed.forEach(b => {
      if (b.workMode === "build" && b.buildEndAt && b.buildEndAt > now) return;
      const lvl = Math.max(1, Number(b.level) || 1);
      if (b.type === "fortress" || b.type === "darugheh" || b.type === "watchtower") {
        const baseSec = b.type === "fortress" ? 50 : (b.type === "darugheh" ? 20 : 10);
        const cov = evaluateProviderCoverage(b, lvl, placed);
        const mult = (!cov || cov.totalNeedingCount === 0 || cov.coveredCount > 0) ? 1.0 : 0.5;
        def += Math.round(baseSec * lvl * mult);
      } else if (b.type === "city_wall") def += 5 * lvl;
      else if (b.type === "city_gate") def += 25 * lvl;
      if ((b.type === "darugheh" || b.type === "fortress") && wf?.getHiredForBuilding) {
        def += wf.getHiredForBuilding(b.id).length * 25;
      }
    });
    def += (getActiveDivanBonuses().defBonus || 0) + (getNeighborPactBonuses().defenseBonus || 0);
    return def;
  }

  // =========================================================
  // بخش ۱۴ — پیشرفت بی‌پایان (امتیاز کل و ۶ لیگ با بونوس واقعی)
  // =========================================================
  const LEAGUES = [
    { id: "bronze",         icon: "🥉", name: "برنز",             minScore: 0,     bonus: 0.00, bonusLabel: "پایه" },
    { id: "silver",         icon: "🥈", name: "نقره",             minScore: 1000,  bonus: 0.05, bonusLabel: "+۵٪" },
    { id: "gold",           icon: "🥇", name: "طلا",              minScore: 3000,  bonus: 0.10, bonusLabel: "+۱۰٪" },
    { id: "diamond",        icon: "💎", name: "الماس",            minScore: 8000,  bonus: 0.20, bonusLabel: "+۲۰٪" },
    { id: "legend",         icon: "💠", name: "افسانه",           minScore: 20000, bonus: 0.35, bonusLabel: "+۳۵٪" },
    { id: "grand_kadkhoda", icon: "👑", name: "کدخدای کدخدایان",  minScore: 50000, bonus: 0.50, bonusLabel: "+۵۰٪" }
  ];

  function getEarnedBadgesCount() {
    const placed = getNonRoadBuildingsSafe();
    const darolLvl = getDarolLevel();
    const wealth = getVillageWealth();
    const hired = getCachedWorkforce().all.length;
    let badges = 0;
    if (placed.length >= 3) badges++;
    if (placed.length >= 10) badges++;
    if (placed.length >= 25) badges++;
    if (darolLvl >= 3) badges++;
    if (darolLvl >= 7) badges++;
    if (darolLvl >= 12) badges++;
    if ((state.population || 0) >= 20) badges++;
    if ((state.population || 0) >= 100) badges++;
    if (wealth >= 5000) badges++;
    if (wealth >= 25000) badges++;
    if (hired >= 5) badges++;
    if (hired >= 15) badges++;
    return badges;
  }

  function getTotalScoreBreakdown() {
    const placed = getNonRoadBuildingsSafe();
    const darolLvl = getDarolLevel();
    const pop = Number(state.population) || 0;
    const wealth = getVillageWealth();
    const bldCount = placed.length;
    const badges = getEarnedBadgesCount();
    const workers = getCachedWorkforce().all.length;

    const darolScore = darolLvl * 100;
    const popScore = pop * 5;
    const wealthScore = Math.floor(wealth / 10);
    const buildingsScore = bldCount * 10;
    const badgesScore = badges * 20;
    const workersScore = workers * 5;
    const total = darolScore + popScore + wealthScore + buildingsScore + badgesScore + workersScore;

    return {
      darolLvl, pop, wealth, bldCount, badges, workers,
      darolScore, popScore, wealthScore, buildingsScore, badgesScore, workersScore,
      total
    };
  }

  function getLeagueInfo() {
    const bd = getTotalScoreBreakdown();
    let current = LEAGUES[0];
    let next = LEAGUES[1] || null;
    for (let i = 0; i < LEAGUES.length; i++) {
      if (bd.total >= LEAGUES[i].minScore) {
        current = LEAGUES[i];
        next = LEAGUES[i + 1] || null;
      }
    }
    const progressPct = next
      ? Math.min(100, Math.max(0, Math.round(((bd.total - current.minScore) / Math.max(1, next.minScore - current.minScore)) * 100)))
      : 100;
    return { current, next, score: bd.total, progressPct, breakdown: bd };
  }

  function destroyUnwateredFarmsForDrought() {
    const placed = getNonRoadBuildingsSafe();
    let changed = false, lostFarms = 0;
    const patchMap = {};
    placed.forEach(b => {
      if (b.type === "farm" && b.cropType && !b.hasIrrigation) {
        b.cropType = null;
        b.cropProgress = 0;
        b.farmState = "empty";
        b.visualStage = 0;
        patchMap[b.id] = { cropType: null, cropProgress: 0, farmState: "empty", visualStage: 0 };
        changed = true;
        lostFarms++;
      }
    });
    if (changed) {
      try { window.ABADINO_VILLAGE?.patchBuildingFieldsInCache?.(patchMap); } catch (e) {}
    }
    return lostFarms;
  }

  function triggerPestEvent() {
    const placed = getNonRoadBuildingsSafe();
    const now = Date.now();
    const activeFarms = placed.filter(b => b.type === "farm" && b.cropType && (Number(b.cropProgress) || 0) > 0.1);
    if (!activeFarms.length) return;

    const cropTypes = new Set(activeFarms.map(f => f.cropType));
    const diversity = Math.max(1, cropTypes.size);
    // آسیب: ۵۰٪ ÷ (تنوع محصولات ÷ ۳)
    let damageRatio = Math.min(0.65, 0.50 / Math.max(0.5, diversity / 3));

    // کاهش آسیب با کبوترخانه: L1 ۳۰٪، L2 ۵۰٪، L3 ۷۰٪
    let maxPigeonLvl = 0;
    placed.forEach(b => {
      if (b.type === "pigeon_tower" && !(b.buildEndAt && b.buildEndAt > now)) {
        maxPigeonLvl = Math.max(maxPigeonLvl, Math.max(1, Math.min(3, Number(b.level) || 1)));
      }
    });
    const pigeonRed = maxPigeonLvl === 3 ? 0.70 : (maxPigeonLvl === 2 ? 0.50 : (maxPigeonLvl === 1 ? 0.30 : 0));
    damageRatio *= (1 - pigeonRed);

    const patchMap = {};
    activeFarms.forEach(f => {
      f.cropProgress = Math.max(0.05, (Number(f.cropProgress) || 0) * (1 - damageRatio));
      patchMap[f.id] = { cropProgress: f.cropProgress };
    });
    try { window.ABADINO_VILLAGE?.patchBuildingFieldsInCache?.(patchMap); } catch (e) {}
    try { window.ABADINO_VILLAGE_HUD?.onPestAlert?.(Math.round(damageRatio * 100), Math.round(pigeonRed * 100)); } catch (e) {}
  }

  function resolveVillageRaid() {
    const wealth = getVillageWealth();
    const attackPower = Math.round(100 + (wealth / 100));
    const defensePower = getVillageDefensePower();

    if (defensePower >= attackPower) {
      const loot = Math.max(100, Math.round(attackPower * 1.5));
      state.coins = Math.min(state.coinsCap, state.coins + loot);
      try { window.ABADINO_VILLAGE_HUD?.onRaidRepelled?.(loot); } catch (e) {}
    } else {
      const lootPct = 0.30 + Math.random() * 0.20; // ۳۰ تا ۵۰٪ انبار غارت
      const popLossPct = 0.05 + Math.random() * 0.10; // ۵ تا ۱۵٪ جمعیت
      state.storage.wood = Math.max(0, Math.round((state.storage.wood || 0) * (1 - lootPct)));
      state.storage.brick = Math.max(0, Math.round((state.storage.brick || 0) * (1 - lootPct)));
      state.storage.food = Math.max(0, Math.round((state.storage.food || 0) * (1 - lootPct)));
      const popLost = Math.max(0, Math.round((state.population || 0) * popLossPct));
      state.population = Math.max(0, (state.population || 0) - popLost);
      state.raidPenaltySec = 300; // −۱۵ رضایت برای ۵ دقیقه
      const damagedCount = 2 + Math.floor(Math.random() * 2); // ۲ تا ۳ سازه آسیب
      try { window.ABADINO_VILLAGE_HUD?.onRaidDefeat?.(Math.round(lootPct * 100), popLost, damagedCount); } catch (e) {}
    }
    recalcCaps();
    save();
    emit();
  }

  function updateRealTimeChallenges(dt) {
    if (getPlacedBuildingsSafe().length === 0) return;

    // کاهش تایمر جریمه رضایت پس از شکست در حمله
    if ((Number(state.raidPenaltySec) || 0) > 0) {
      state.raidPenaltySec = Math.max(0, state.raidPenaltySec - dt);
    }

    // ۱۳.۱ — چرخه خشکسالی (هر ۲۴ دقیقه واقعی، ۲ دقیقه هشدار، ۸ دقیقه مدت)
    if (state.droughtActive) {
      state.droughtRemSec = Math.max(0, (Number(state.droughtRemSec) || 0) - dt);
      if (state.droughtRemSec <= 0) {
        state.droughtActive = false;
        state.droughtSecAccum = 0;
        invalidateServiceCache();
        state.droughtWarned = false;
        try { window.ABADINO_VILLAGE_HUD?.onDroughtChange?.(false); } catch (e) {}
      }
    } else {
      const cModsDr = getCurrentClimate()?.mods || {};
      const effDroughtCycle = Math.round(DROUGHT_CYCLE_SEC * (Number(cModsDr.droughtCycleMult) || 1.0));
      const effDroughtDur = Math.round(DROUGHT_DURATION_SEC * (Number(cModsDr.droughtDurMult) || 1.0));
      state.droughtSecAccum = (Number(state.droughtSecAccum) || 0) + dt;
      if (!state.droughtWarned && state.droughtSecAccum >= (effDroughtCycle - DROUGHT_WARN_BEFORE)) {
        state.droughtWarned = true;
        try { window.ABADINO_VILLAGE_HUD?.onDroughtIncoming?.("۲ دقیقه"); } catch (e) {}
      }
      if (state.droughtSecAccum >= effDroughtCycle) {
        state.droughtActive = true;
        state.droughtRemSec = effDroughtDur;
        invalidateServiceCache();
        state.droughtSecAccum = 0;
        destroyUnwateredFarmsForDrought();
        try { window.ABADINO_VILLAGE_HUD?.onDroughtChange?.(true); } catch (e) {}
      }
    }

    // ۱۳.۵ — شمارش معکوس حمله راهزنان پس از هشدار ۱ ساعته
    if ((Number(state.raidPendingSec) || 0) > 0) {
      state.raidPendingSec = Math.max(0, state.raidPendingSec - dt);
      if (state.raidPendingSec <= 0) {
        resolveVillageRaid();
      }
    }
  }

  function updateDailyChallenges() {
    if (getPlacedBuildingsSafe().length === 0) return;

    // ۱۳.۲ — قحطی: غذا < ۵ برای ۲ روز متوالی
    if (state.population > 0 && (state.storage.food || 0) < 5) {
      state.famineDays = (Number(state.famineDays) || 0) + 1;
      if (state.famineDays >= 2) {
        const wasFamine = Boolean(state.famineActive);
        state.famineActive = true;
        // جمعیت −۱۰٪ در هر روز
        const popLoss = Math.max(1, Math.round(state.population * 0.10));
        state.population = Math.max(0, state.population - popLoss);
        // ۲۰٪ ترک کارگر
        const wf = window.ABADINO_WORKFORCE;
        if (wf?.getAllHired && wf?.dismissWorker) {
          const hired = wf.getAllHired();
          const quitNum = Math.floor(hired.length * 0.20);
          for (let i = 0; i < quitNum; i++) wf.dismissWorker(hired[i].id);
        }
        if (!wasFamine) {
          try { window.ABADINO_VILLAGE_HUD?.onFamineAlert?.(); } catch (e) {}
        }
      }
    } else {
      state.famineDays = 0;
      state.famineActive = false;
      // ۱۵.۱۰ — هشدار کمبود تولید غذا اگر تولید < ۵۰٪ نیاز جمعیت و ذخیره غذا کم باشد
      if (state.population > 0 && (state.storage.food || 0) < 30) {
        const ratesDaily = getProductionRates();
        if (ratesDaily.foodNeedPerMin > 0 && ratesDaily.foodProdPerMin < ratesDaily.foodNeedPerMin * 0.5) {
          try { window.ABADINO_VILLAGE_HUD?.onFoodSupplyLowAlert?.(ratesDaily.foodProdPerMin, ratesDaily.foodNeedPerMin); } catch (e) {}
        }
      }
    }

    // ۱۳.۳ — آفت: هر ۵ تا ۷ روز بازی
    state.pestDaysAccum = (Number(state.pestDaysAccum) || 0) + 1;
    if (state.pestDaysAccum >= (Number(state.nextPestDay) || 6)) {
      state.pestDaysAccum = 0;
      state.nextPestDay = 5 + Math.floor(Math.random() * 3);
      triggerPestEvent();
    }

    // ۱۳.۵ — حمله راهزن به آبادی: هر ۵ تا ۸ روز (اگر ثروتمند: ثروت >= ۵٬۰۰۰)
    if ((Number(state.raidPendingSec) || 0) <= 0 && getVillageWealth() >= 5000) {
      state.raidDaysAccum = (Number(state.raidDaysAccum) || 0) + 1;
      if (state.raidDaysAccum >= (Number(state.nextRaidDay) || 6)) {
        state.raidDaysAccum = 0;
        state.nextRaidDay = 5 + Math.floor(Math.random() * 4);
        state.raidPendingSec = RAID_WARNING_SEC;
        try { window.ABADINO_VILLAGE_HUD?.onRaidWarning?.("۱ ساعت"); } catch (e) {}
      }
    }
  }

  let ecoAccum = 0;
  let famineNotified = false;
  let emptyTreasuryNotified = false;
  let storageFullNotified = false;
  let waterDeficitNotified = false;
  const PAYROLL_INTERVAL_SEC = 600; // پرداخت خودکار دستمزد هر ۱۰ دقیقه واقعی
  const EMERGENCY_AID_COOLDOWN_MS = 10 * 60 * 1000; // هر ۱۰ دقیقه یک‌بار

  function getEmergencyAidStatus() {
    const now = Date.now();
    const lastAt = Number(state.lastEmergencyAidAt || 0);
    const remMs = Math.max(0, (lastAt + EMERGENCY_AID_COOLDOWN_MS) - now);
    const inCrisis = (Number(state.coins || 0) < 50) || Boolean(state.famineActive) || ((Number(state.water || 0) < 15) && state.population > 0);
    return {
      inCrisis,
      ready: remMs <= 0,
      remSec: Math.ceil(remMs / 1000)
    };
  }

  function requestEmergencyAid() {
    const stAid = getEmergencyAidStatus();
    if (!stAid.ready) {
      return { ok: false, reason: `کمک اضطراری تا ${Math.ceil(stAid.remSec / 60)} دقیقه دیگر در دسترس خواهد بود.` };
    }
    state.lastEmergencyAidAt = Date.now();
    state.coins = Math.min(state.coinsCap, (Number(state.coins) || 0) + 250);
    state.water = Math.min(state.waterCap, (Number(state.water) || 0) + 30);
    const freeSpace = Math.max(0, state.storageCap - getStorageUsed());
    const foodAdd = Math.min(freeSpace, 30);
    state.storage.food = (Number(state.storage.food) || 0) + foodAdd;
    state.famineActive = false;
    state.famineDays = 0;
    recalcCaps();
    save();
    emit();
    return { ok: true, coins: 250, water: 30, food: foodAdd };
  }



  function tick(dt) {
    const _tAll0 = performance.now();
    ecoAccum += dt;
    saveCooldown += dt;
    state.daySecAccum += dt;
    const _tCh0 = performance.now();
    updateRealTimeChallenges(dt);
    const _tCh = performance.now() - _tCh0;
    state.payrollSecAccum = (Number(state.payrollSecAccum) || 0) + dt;

    if (state.payrollSecAccum >= PAYROLL_INTERVAL_SEC) {
      state.payrollSecAccum -= PAYROLL_INTERVAL_SEC;
      if (window.ABADINO_WORKFORCE?.processTenMinutePayroll) {
        const res = window.ABADINO_WORKFORCE.processTenMinutePayroll(state);
        state.totalDailyWage = res.totalWage || 0;
        state.workersPausedUnpaid = !res.paid && res.totalWage > 0;
        if (!res.paid) {
          if (res.quitCount > 0) {
            try { window.ABADINO_VILLAGE_HUD?.onWorkersQuitUnpaid?.(res.quitCount); } catch (e) {}
          } else if (res.maxStrikes > 0) {
            try { window.ABADINO_VILLAGE_HUD?.onPayrollWarning?.(res.maxStrikes, res.totalWage); } catch (e) {}
          }
        }
        save();
        emit();
      }
    }

    if (state.daySecAccum >= REAL_SECONDS_PER_GAME_DAY) {
      state.daySecAccum -= REAL_SECONDS_PER_GAME_DAY;
      state.day += 1;
      const daysInMonth = state.month <= 6 ? 31 : (state.month <= 11 ? 30 : 29);
      if (state.day > daysInMonth) {
        state.day = 1;
        state.month += 1;
        if (state.month > 12) {
          state.month = 1;
          state.year += 1;
        }
      }
      const prevSeasonIdx = state.seasonIndex;
      state.seasonIndex = Math.floor((state.month - 1) / 3);
      if (state.seasonIndex !== prevSeasonIdx) {
        try { window.ABADINO_VILLAGE_HUD?.onSeasonChange?.(SEASONS[state.seasonIndex]); } catch (e) {}
      }

      // تغییر قطعی جمعیت (بخش ۸ و ۱۵.۱۰) بر اساس رضایت مردم
      recalcCaps();
      if (state.satisfaction < 30 && state.population > 0) {
        state.lowSatDays = (Number(state.lowSatDays) || 0) + 1;
        if (state.lowSatDays >= 2) {
          const loss = Math.max(1, Math.round(state.population * 0.10));
          state.population = Math.max(0, state.population - loss);
          try { window.ABADINO_VILLAGE_HUD?.onPopulationLeave?.(state.population, state.satisfaction, loss); } catch (e) {}
        }
      } else {
        state.lowSatDays = 0;
        if (state.satisfaction > 80 && state.population < state.populationCap && state.water > 15 && state.storage.food > 10) {
          state.population = Math.min(state.populationCap, state.population + 2);
        } else if (state.satisfaction >= 60 && state.population < state.populationCap && state.water > 15 && state.storage.food > 10) {
          state.population = Math.min(state.populationCap, state.population + 1);
        }
      }
      const covDaily = computeVillageServiceCoverageSummary();
      if (covDaily.criticalHouses > 0 && state.population > 0) {
        state.population = Math.max(0, state.population - 1);
        try { window.ABADINO_VILLAGE_HUD?.onCriticalHouseEvacuation?.(covDaily.criticalHouses, state.population); } catch (e) {}
      }

      updateDailyChallenges();

      // همگام‌سازی مجموع دستمزد ۱۰ دقیقه‌ای کارگران
      state.totalDailyWage = window.ABADINO_WORKFORCE?.getTotalWagePer10Min ? window.ABADINO_WORKFORCE.getTotalWagePer10Min() : 0;

      emit();
    }

    if (ecoAccum < 6) return;
    const factor = ecoAccum / 60;
    ecoAccum = 0;

    const _s1 = performance.now();
    const rates = getProductionRates();
    const _dRates = performance.now() - _s1;
    state.coins = Math.max(0, Math.min(state.coinsCap, Math.round(state.coins + rates.coinsPerMin * factor)));
    state.water = Math.max(0, Math.min(state.waterCap, Math.round(state.water + rates.waterNet * factor)));
    state.fuel = Math.max(0, Math.min(state.fuelCap, Math.round(state.fuel + rates.fuelNet * factor)));

    let freeStore = Math.max(0, state.storageCap - getStorageUsed());
    const foodDelta = Math.round(rates.foodNet * factor);
    if (foodDelta > 0) { const add = Math.min(freeStore, foodDelta); state.storage.food += add; freeStore -= add; }
    else if (foodDelta < 0) state.storage.food = Math.max(0, state.storage.food + foodDelta);

    const woodAdd = Math.min(freeStore, Math.round((rates.woodPerMin || 0) * factor));
    if (woodAdd > 0) { state.storage.wood += woodAdd; freeStore -= woodAdd; }
    const brickAdd = Math.min(freeStore, Math.round((rates.brickPerMin || 0) * factor));
    if (brickAdd > 0) { state.storage.brick += brickAdd; freeStore -= brickAdd; }

    // ۱۱.۳ — فروش خودکار به تفکیک هر محصول (با ۱۵٪ کارمزد = ۸۵٪ قیمت پایه)
    try {
      const perms = window.ABADINO_FARMING ? (window.__ABADINO_PERM_CACHE || (window.__ABADINO_PERM_CACHE = JSON.parse(localStorage.getItem("abadino_caravan_perm_v1") || "null") || {})) : null;
      const autoMap = (perms && perms.autoSellMap && typeof perms.autoSellMap === "object") ? perms.autoSellMap : {};
      const hasAnyAutoSell = Boolean(perms && (perms.autoSellCrops || Object.values(autoMap).some(Boolean)));
      if (window.ABADINO_FARMING && hasAnyAutoSell) {
        const fm = window.ABADINO_FARMING;
        const inv = fm.getCropInventory ? fm.getCropInventory() : {};
        let autoEarned = 0;
        Object.entries(inv).forEach(([cid, amt]) => {
          if (!autoMap[cid] && !(perms && perms.autoSellCrops)) return;
          const n = Math.floor(Number(amt) || 0);
          if (n > 0 && fm.consumeCropFromInventory(cid, n)) {
            const cropObj = fm.CROPS[cid];
            const baseP = cropObj?.basePrice || 4;
            const netPrice = Math.max(1, Math.round(baseP * 0.85 * 10) / 10);
            const earned = Math.round(n * netPrice);
            autoEarned += earned;
            try { window.ABADINO_VILLAGE_HUD?.onAutoSellCrop?.(cid, cropObj?.name || cid, n, earned); } catch (e) {}
          }
        });
        if (autoEarned > 0) {
          state.coins = Math.min(state.coinsCap, state.coins + autoEarned);
        }
      }
    } catch (e) {}

    // به‌روزرسانی ذخیره مخزن آب‌انبارها
    updateAbAnbarCisterns();

    // بررسی کاروان‌های ورودی و بازگشت کاروان‌های تجاری اعزام‌شده
    processIncomingCaravans(6);
    processArrivedCaravans();

    // هشدار بحرانی خزانه خالی (بخش ۱۲.۴) + هشدارهای هوشمند پیش از بحران (انبار پر و کسری آب)
    const startedNow = getPlacedBuildingsSafe().length > 0;
    if (startedNow && (state.coins || 0) <= 0) {
      if (!emptyTreasuryNotified) {
        emptyTreasuryNotified = true;
        try { window.ABADINO_VILLAGE_HUD?.onTreasuryEmptyAlert?.(); } catch (e) {}
      }
    } else if ((state.coins || 0) >= 50) {
      emptyTreasuryNotified = false;
    }

    const usedRatio = state.storageCap > 0 ? (getStorageUsed() / state.storageCap) : 0;
    if (startedNow && usedRatio >= 0.90) {
      if (!storageFullNotified) {
        storageFullNotified = true;
        try { window.ABADINO_VILLAGE_HUD?.onStorageNearFullAlert?.(Math.round(usedRatio * 100)); } catch (e) {}
      }
    } else if (usedRatio < 0.78) {
      storageFullNotified = false;
    }

    if (startedNow && rates.waterNet < 0 && (state.water || 0) < 35) {
      if (!waterDeficitNotified) {
        waterDeficitNotified = true;
        try { window.ABADINO_VILLAGE_HUD?.onWaterDeficitAlert?.(rates.waterNet); } catch (e) {}
      }
    } else if (rates.waterNet >= 0 || (state.water || 0) >= 50) {
      waterDeficitNotified = false;
    }

    // بررسی ارتقای لیگ (بخش ۱۴) در طول بازی
    const lInfo = getLeagueInfo();
    if (lInfo.current.id !== state.leagueId) {
      const oldIdx = LEAGUES.findIndex(x => x.id === state.leagueId);
      const newIdx = LEAGUES.findIndex(x => x.id === lInfo.current.id);
      state.leagueId = lInfo.current.id;
      if (newIdx > oldIdx && oldIdx >= 0) {
        try { window.ABADINO_VILLAGE_HUD?.onLeaguePromoted?.(lInfo.current, lInfo.score); } catch (e) {}
      }
    }

    const _s2 = performance.now();
    recalcCaps();
    const _dRecalc = performance.now() - _s2;
    emit();

    let _dSave = 0;
    // ذخیره فقط هر ۲۵ ثانیه برای جلوگیری از تیک روی موبایل
    if (saveCooldown >= 25) {
      saveCooldown = 0;
      const _s3 = performance.now();
      save();
      _dSave = performance.now() - _s3;
    }

  }

  function getPeopleVoices() {
    const msgs = [];
    if (getDarolLevel() === 0) msgs.push({ speaker: "حاج‌کریم", text: "کدخدا! اول از همه دارالحکومه را در شمال جاده بنا کن تا کار آبادی جان بگیرد." });
    if (state.populationCap === 0) msgs.push({ speaker: "مسافر کاروان", text: "جای باصفایی است، اما هنوز خانه‌ای برای سکونت ساخته نشده است." });
    else if (state.population < state.populationCap) msgs.push({ speaker: "کدخدای محله", text: "خانه‌های تازه آماده‌اند و مسافران کم‌کم از کاروان‌ها وارد آبادی می‌شوند." });
    if (state.water < 40) msgs.push({ speaker: "کشاورز", text: "ذخیره آب رو به کاهش است! یک چاه آب بساز یا چاه فعلی را ارتقا بده." });
    if (state.storage.food < 30) msgs.push({ speaker: "نانوا", text: "گندم و نان در انبار کم شده؛ مردم برای زمستان به مزرعه گندم نیاز دارند." });
    if (msgs.length === 0) msgs.push({ speaker: "اهالی آبادی", text: "خدا به دستت برکت بدهد کدخدا! آبادی آرام، آباد و پررونق است." });
    return msgs;
  }

  return {
    ROAD_FORBIDDEN_HALF_Z,
    DAROL_FIXED_POS,
    PERSIAN_MONTHS,
    SEASONS,
    BUILDING_CATALOG,
    MARKET_ITEMS,
    loadForPlayer,
    getState: () => state,
    getStorageUsed,
    getDarolLevel,
    getDateString,
    getCurrentSeason,
    getCurrentClimate,
    getUpgradeCost,
    getProductionRates,
    getTradeBonusRate,
    getBuildingBonusMultiplier,
    calculateCaravanReturn,
    getActiveCaravans,
    IRAN_PROVINCES_TRADE,
    calcDistanceKm,
    calcOneWayMinutes,
    calcRoundTripSeconds,
    getIncomingCaravans,
    buyFromIncomingCaravan,
    dispatchTradeCaravan,
    getPeopleVoices,
    canAfford,
    placeBuilding,
    moveBuilding,
    upgradeBuilding,
    buyMarketItem,
    sellMarketItem,
    setTaxRate,
    getSatisfactionBreakdown,
    getVillageWealth,
    getVillageDefensePower,
    LEAGUES,
    getTotalScoreBreakdown,
    getLeagueInfo,
    NEED_META,
    SERVICE_PROVIDERS,
    BUILDING_NEEDS,
    getProviderRadiusTiles,
    evaluateBuildingNeeds,
    computeVillageServiceCoverageSummary,
    invalidateServiceCache,
    setExternalDrought,
    isDroughtNow,
    getSuggestedProvidersForNeed,
    evaluateProviderCoverage,
    getRelevantProvidersForBuilding,
    evaluateHypotheticalBuilding,
    getTaxablePopulationRatio,
    getHouseResidentEstimate,
    getActiveDivanBonuses,
    getNeighborPactBonuses,
    invalidateDiplomacyCache,
    getEmergencyAidStatus,
    requestEmergencyAid,
    setTutorialStep,
    tick,
    subscribe,
    save
  };
})();
