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
      tutorialStep: 0,
      buildings: [],
      unlockedPlots: 4,
      totalPlots: 16
    };
  }

  function emit() {
    listeners.forEach(fn => {
      try { fn(state); } catch (e) {}
    });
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

  function getPlacedBuildingsSafe() {
    try {
      const l = JSON.parse(localStorage.getItem("abadino_placed_buildings_v1") || "[]");
      return Array.isArray(l) ? l : [];
    } catch (e) { return []; }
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

  function getBuildingBonusMultiplier(kind) {
    const placed = getPlacedBuildingsSafe();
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

  function getTradeBonusRate() {
    const placed = getPlacedBuildingsSafe();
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
    return bestCaravanserai + Math.min(0.50, extraTrade);
  }

  function calculateCaravanReturn(cargoValue) {
    const val = Math.max(0, Number(cargoValue) || 0);
    return Math.round(val * 1.3 * (1 + getTradeBonusRate()));
  }

  function getActiveCaravans() {
    try {
      const l = JSON.parse(localStorage.getItem("abadino_caravans_v1") || "[]");
      return Array.isArray(l) ? l : [];
    } catch (e) { return []; }
  }

  function saveActiveCaravans(list) {
    try { localStorage.setItem("abadino_caravans_v1", JSON.stringify(list || [])); } catch (e) {}
  }

  function dispatchTradeCaravan({ destName, itemKey, itemLabel, qty, cargoValue, durationSec = 60 }) {
    const expectedReturn = calculateCaravanReturn(cargoValue);
    const now = Date.now();
    const caravan = {
      id: "cv_" + now + "_" + Math.floor(Math.random() * 999),
      destName: destName || "شهر مقصد",
      itemKey,
      itemLabel,
      qty,
      cargoValue,
      expectedReturn,
      departedAt: now,
      returnAt: now + Math.max(10, Math.round((Number(durationSec) || 60) / getBuildingBonusMultiplier("caravanSpeed"))) * 1000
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
        const profit = Math.max(0, Number(c.expectedReturn) || 0);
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
    const placed = getPlacedBuildingsSafe();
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
    return SEASONS[state.seasonIndex] || SEASONS[0];
  }

  function recalcCaps() {
    const darolLvl = getDarolLevel();
    let popCap = 0;
    let storeCap = 500 + Math.max(0, darolLvl - 1) * 150;
    let waterCap = 100 + Math.max(0, darolLvl - 1) * 100;
    let fuelCap = 200 + Math.max(0, darolLvl - 1) * 80;
    let coinsCap = 5000 + Math.max(0, darolLvl - 1) * 1500;
    let satBonus = 0;

    const placed = getPlacedBuildingsSafe();
    const nowMs = Date.now();
    placed.forEach(b => {
      const isInitialBuild = b.workMode === "build" && b.buildEndAt && b.buildEndAt > nowMs;
      if (isInitialBuild) return;
      const lvlIdx = Math.max(0, Math.min(2, (Number(b.level) || 1) - 1));
      if (b.type === "house") popCap += HOUSE_POP_BY_LVL[lvlIdx];
      else if (b.type === "noble_house") popCap += NOBLE_POP_BY_LVL[lvlIdx];
      else if (b.type === "granary") storeCap += 200 * (lvlIdx + 1);
      else if (b.type === "mint") coinsCap += 500 * (lvlIdx + 1);
      else if (b.type === "treasury_house") coinsCap += 1000 * (lvlIdx + 1);
      else if (b.type === "oil_storage") fuelCap += 200 * (lvlIdx + 1);
      if (SAT_BONUS_BY_TYPE[b.type]) satBonus += SAT_BONUS_BY_TYPE[b.type];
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
    state.buildersTotal = Math.min(6, 1 + darolExtraBuilders);
    state.seasonIndex = Math.floor(((state.month || 1) - 1) / 3);

    // اثر مالیات: ۱۰٪ پایه؛ هر ۲٪ بالاتر = −۲ رضایت، هر ۲٪ پایین‌تر = +۲ رضایت
    const taxEffect = -(state.taxRate - 10);
    // اثر منابع: غذا > ۱۰ و آب > ۱۵ -> +۸؛ در غیر این صورت −۲۵ (تا در بحران واقعی رضایت زیر ۳۰ برود)
    const resourceEffect = (state.water > 15 && state.storage.food > 10) ? 8 : -25;
    state.satBreakdown = {
      base: 72,
      buildings: satBonus,
      resources: resourceEffect,
      tax: taxEffect
    };
    state.satisfaction = Math.max(0, Math.min(100, Math.round(72 + satBonus + resourceEffect + taxEffect)));
  }

  function save() {
    try {
      localStorage.setItem(SAVE_PREFIX + currentUid, JSON.stringify(state));
    } catch (e) {}
  }

  function loadForPlayer(playerData) {
    currentUid = (playerData && playerData.uid) ? playerData.uid : "guest";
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
    recalcCaps();
    return Object.assign({ base: 72, buildings: 0, resources: 8, tax: 0 }, state.satBreakdown || {}, { total: state.satisfaction });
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
    const totalProdMult = getBuildingBonusMultiplier("totalProd");
    let taxCoinsPerMin = Math.round(state.population * (state.taxRate / 10) * 2 * taxMult);
    let workshopCoinsPerMin = 0;

    const placed = getPlacedBuildingsSafe();
    const nowMs = Date.now();
    const wf = window.ABADINO_WORKFORCE;

    placed.forEach(b => {
      if (b.workMode === "build" && b.buildEndAt && b.buildEndAt > nowMs) return;
      const lvl = Math.max(1, Math.min(3, Number(b.level) || 1));

      // کارگاه‌های صنعتی ۱۰.۳: فقط با حداقل ۱ کارگر (بدون کارگر = صفر)
      const indTiers = INDUSTRIAL_COIN_TIERS[b.type];
      if (indTiers && wf && !state.workersPausedUnpaid) {
        const hired = wf.getHiredForBuilding ? wf.getHiredForBuilding(b.id) : [];
        if (hired.length > 0) {
          const baseCoin = indTiers[lvl - 1] || indTiers[0];
          const effMult = wf.getBuildingEfficiencyBonus ? wf.getBuildingEfficiencyBonus(b.id) : 1.0;
          workshopCoinsPerMin += Math.round(baseCoin * effMult * totalProdMult);
        }
        return;
      }

      // سازه‌های تولید پایه ۱۰.۱، ۱۰.۲ و ۱۰.۴
      const baseRate = BASE_PROD_RATES[b.type];
      if (baseRate) {
        let canRun = !baseRate.needsWorker;
        let effMult = 1.0;
        if (baseRate.needsWorker && wf && !state.workersPausedUnpaid) {
          const hired = wf.getHiredForBuilding ? wf.getHiredForBuilding(b.id) : [];
          if (hired.length > 0) {
            canRun = true;
            effMult = wf.getBuildingEfficiencyBonus ? wf.getBuildingEfficiencyBonus(b.id) : 1.0;
          }
        }
        if (canRun) {
          const lvlMult = lvl === 3 ? 2.0 : (lvl === 2 ? 1.45 : 1.0);
          const mult = lvlMult * effMult * totalProdMult;
          if (baseRate.water) waterPerMin += Math.round(baseRate.water * lvlMult);
          if (baseRate.wood) woodPerMin += Math.round(baseRate.wood * mult);
          if (baseRate.brick) brickPerMin += Math.round(baseRate.brick * mult);
          if (baseRate.food) foodPerMin += Math.round(baseRate.food * mult * season.farmBonus);
          if (baseRate.fuel) fuelPerMin += Math.round(baseRate.fuel * mult);
          if (baseRate.coins) workshopCoinsPerMin += Math.round(baseRate.coins * mult);
        }
      }
    });

    return {
      waterNet: waterPerMin - Math.round(state.population * 0.6),
      foodNet: foodPerMin - Math.round(state.population * 0.5),
      fuelNet: fuelPerMin - Math.round(state.population * 0.25),
      woodPerMin,
      brickPerMin,
      taxCoinsPerMin,
      workshopCoinsPerMin,
      coinsPerMin: taxCoinsPerMin + workshopCoinsPerMin
    };
  }

  let ecoAccum = 0;
  const PAYROLL_INTERVAL_SEC = 600; // پرداخت خودکار دستمزد هر ۱۰ دقیقه واقعی

  function tick(dt) {
    ecoAccum += dt;
    saveCooldown += dt;
    state.daySecAccum += dt;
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

      // تغییر قطعی جمعیت (بدون شانس) بر اساس رضایت مردم
      recalcCaps();
      if (state.satisfaction > 80 && state.population < state.populationCap && state.water > 15 && state.storage.food > 10) {
        state.population = Math.min(state.populationCap, state.population + 2);
      } else if (state.satisfaction >= 60 && state.population < state.populationCap && state.water > 15 && state.storage.food > 10) {
        state.population = Math.min(state.populationCap, state.population + 1);
      } else if (state.satisfaction < 30 && state.population > 0) {
        state.population = Math.max(0, state.population - 1);
        try { window.ABADINO_VILLAGE_HUD?.onPopulationLeave?.(state.population, state.satisfaction); } catch (e) {}
      }

      // همگام‌سازی مجموع دستمزد ۱۰ دقیقه‌ای کارگران
      state.totalDailyWage = window.ABADINO_WORKFORCE?.getTotalWagePer10Min ? window.ABADINO_WORKFORCE.getTotalWagePer10Min() : 0;

      emit();
    }

    if (ecoAccum < 6) return;
    const factor = ecoAccum / 60;
    ecoAccum = 0;

    const rates = getProductionRates();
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

    // فروش خودکار محصولات کشاورزی (در صورت فعال بودن در کاروان‌سرا)
    try {
      const perms = JSON.parse(localStorage.getItem("abadino_caravan_perm_v1") || "null");
      if (perms && perms.autoSellCrops && window.ABADINO_FARMING) {
        const fm = window.ABADINO_FARMING;
        const inv = fm.getCropInventory ? fm.getCropInventory() : {};
        let autoEarned = 0;
        Object.entries(inv).forEach(([cid, amt]) => {
          const n = Math.floor(Number(amt) || 0);
          if (n > 0 && fm.consumeCropFromInventory(cid, n)) {
            const p = fm.CROPS[cid]?.basePrice || 10;
            autoEarned += n * p;
          }
        });
        if (autoEarned > 0) {
          state.coins = Math.min(state.coinsCap, state.coins + autoEarned);
        }
      }
    } catch (e) {}

    // بررسی بازگشت کاروان‌های تجاری اعزام‌شده
    processArrivedCaravans();

    // ورود و خروج جمعیت به‌صورت قطعی در تیک روزانه انجام می‌شود

    recalcCaps();
    emit();

    // ذخیره فقط هر ۲۵ ثانیه برای جلوگیری از تیک روی موبایل
    if (saveCooldown >= 25) {
      saveCooldown = 0;
      save();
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
    getUpgradeCost,
    getProductionRates,
    getTradeBonusRate,
    getBuildingBonusMultiplier,
    calculateCaravanReturn,
    getActiveCaravans,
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
    setTutorialStep,
    tick,
    subscribe,
    save
  };
})();
