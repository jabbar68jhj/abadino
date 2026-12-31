/* =========================================================
   آبادینو | سیستم جامع کشاورزی اقلیمی ایران، خرمنگاه و استخدام نیروی کار (village-farming.js)
   - پوشش اقلیمی تمام ۳۱ استان ایران با ۱۲ محصول اصیل تاریخ کشاورزی ایران
   - چرخه کامل: شخم -> بذرپاشی -> جوانه -> رشد -> رسیدگی -> درو -> بافه -> خرمن‌کوبی -> انبار و تجارت کاروانی
   - سیستم کامل استخدام نیروی کار با فراخوان کدخدا، متقاضیان با سن/قدرت/توانایی/تخصص/دستمزد و خودکارسازی کار سازه‌ها
   ========================================================= */

window.ABADINO_FARMING = (() => {
  const CROPS_INV_KEY = "abadino_farm_crops_v1";

  const normalizeFa = (str) => String(str || "")
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/‌/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // ۱۲ محصول اصیل و تاریخی ایران قدیم با مشخصات دقیق زراعی، اقلیمی و بصری
  const CROPS = {
    wheat: {
      id: "wheat", name: "گندم", icon: "🌾", category: "غلات راهبردی",
      growSec: 90, growDurationLabel: "۹۰ ثانیه",
      season: "پاییز/بهار", waterNeed: "متوسط", waterNeedLevel: 2,
      climateLabel: "معتدل، نیمه‌خشک و دشت‌های حاصلخیز",
      yieldPerTile: 6, basePrice: 3, needsThreshing: true, isFood: true,
      style: "grain", colorSprout: 0x65a30d, colorGrowing: 0x4d7c0f, colorRipe: 0xeab308,
      desc: "پایه اصلی نان و امنیت غذایی آبادی. پس از درو به‌صورت بافه در مزرعه می‌ماند و باید در خرمنگاه کوبیده شود."
    },
    barley: {
      id: "barley", name: "جو", icon: "🌾", category: "غلات مقاوم",
      growSec: 75, growDurationLabel: "۷۵ ثانیه",
      season: "پاییز", waterNeed: "کم", waterNeedLevel: 1,
      climateLabel: "نیمه‌خشک، کم‌آب و کوهپایه‌ای",
      yieldPerTile: 7, basePrice: 2, needsThreshing: true, isFood: true,
      style: "grain", colorSprout: 0x84cc16, colorGrowing: 0x65a30d, colorRipe: 0xd9a84e,
      desc: "غله‌ای مقاوم در برابر کم‌آبی و سرما، مناسب خوراک دام کاروان‌ها و نان محلی. نیازمند خرمن‌کوبی در خرمنگاه."
    },
    saffron: {
      id: "saffron", name: "زعفران (طلای سرخ)", icon: "🌺", category: "ادویه اشرافی",
      growSec: 180, growDurationLabel: "۱۸۰ ثانیه",
      season: "پاییز", waterNeed: "بسیار کم", waterNeedLevel: 1,
      climateLabel: "گرم و خشک با زمستان خنک (خراسان و فلات مرکزی)",
      yieldPerTile: 3, basePrice: 15, needsThreshing: false, isFood: false,
      style: "saffron", colorSprout: 0x4d7c0f, colorGrowing: 0x15803d, colorRipe: 0x9333ea,
      desc: "گران‌بها‌ترین محصول تجاری جاده ابریشم. نیاز آبی بسیار کمی دارد و کاروان‌ها بهای گزافی برایش می‌پردازند."
    },
    rice: {
      id: "rice", name: "برنج (شلتوک)", icon: "🍚", category: "غلات پرآب",
      growSec: 120, growDurationLabel: "۱۲۰ ثانیه",
      season: "تابستان", waterNeed: "زیاد", waterNeedLevel: 3,
      climateLabel: "معتدل مرطوب خزری یا جلگه‌های پرآب",
      yieldPerTile: 6, basePrice: 6, needsThreshing: true, isFood: true,
      style: "rice", colorSprout: 0x4ade80, colorGrowing: 0x22c55e, colorRipe: 0xfacc15,
      desc: "محصول ممتاز شالیزارهای شمال، لنجان، کامفیروز و خوزستان. پس از برداشت برای جداسازی شلتوک به خرمنگاه می‌رود."
    },
    dates: {
      id: "dates", name: "خرما", icon: "🌴", category: "نخلستان گرمسیری",
      growSec: 150, growDurationLabel: "۱۵۰ ثانیه",
      season: "تابستان", waterNeed: "متوسط", waterNeedLevel: 2,
      climateLabel: "گرم و خشک یا گرم و شرجی جنوب",
      yieldPerTile: 5, basePrice: 5, needsThreshing: false, isFood: true,
      style: "palm", colorSprout: 0x3f7d32, colorGrowing: 0x2f6b24, colorRipe: 0x92400e,
      desc: "میراث نخلستان‌های جنوب و حاشیه کویر. ماندگاری بالا در سفرهای طولانی کاروان‌ها دارد و غذای مقوی است."
    },
    pistachio: {
      id: "pistachio", name: "پسته", icon: "🥜", category: "خشکبار صادراتی",
      growSec: 140, growDurationLabel: "۱۴۰ ثانیه",
      season: "بهار", waterNeed: "کم", waterNeedLevel: 1,
      climateLabel: "گرم و خشک کویری با زمستان سرد",
      yieldPerTile: 4, basePrice: 9, needsThreshing: false, isFood: true,
      style: "tree", colorSprout: 0x65a30d, colorGrowing: 0x4d7c0f, colorRipe: 0x84cc16,
      desc: "محصول شاخص کرمان، یزد و خراسان؛ مقاوم به شوری خاک و بسیار پرطرفدار در تجارت با شهرهای دوردست."
    },
    pomegranate: {
      id: "pomegranate", name: "انار", icon: "🍎", category: "باغ اصیل ایرانی",
      growSec: 110, growDurationLabel: "۱۱۰ ثانیه",
      season: "پاییز", waterNeed: "کم تا متوسط", waterNeedLevel: 1,
      climateLabel: "نیمه‌خشک و معتدل (ساوه، فارس، یزد، خراسان)",
      yieldPerTile: 6, basePrice: 5, needsThreshing: false, isFood: true,
      style: "tree", colorSprout: 0x4d7c0f, colorGrowing: 0x2e6f2a, colorRipe: 0xdc2626,
      desc: "بومی فلات ایران با نیاز آبی کم. هم به‌صورت تازه و هم رب و خشکبار رضایت مردم و رونق بازار را بالا می‌برد."
    },
    cotton: {
      id: "cotton", name: "پنبه (طلای سفید)", icon: "☁️", category: "محصول صنعتی و نساجی",
      growSec: 100, growDurationLabel: "۱۰۰ ثانیه",
      season: "تابستان", waterNeed: "متوسط", waterNeedLevel: 2,
      climateLabel: "گرم و آفتابی با تابستان طولانی",
      yieldPerTile: 5, basePrice: 6, needsThreshing: true, isFood: false,
      style: "bush", colorSprout: 0x65a30d, colorGrowing: 0x3f6212, colorRipe: 0xf8fafc,
      desc: "ماده اولیه کارگاه‌های پارچه‌بافی ایران قدیم. غوزه‌های پنبه پس از برداشت در خرمنگاه حلاجی و پاکسازی می‌شوند."
    },
    tea: {
      id: "tea", name: "چای", icon: "🍵", category: "مزرعه مرطوب خزری",
      growSec: 90, growDurationLabel: "۹۰ ثانیه",
      season: "تابستان", waterNeed: "زیاد", waterNeedLevel: 3,
      climateLabel: "معتدل و پرباران کوهپایه‌های خزر",
      yieldPerTile: 5, basePrice: 7, needsThreshing: false, isFood: false,
      style: "bush", colorSprout: 0x4ade80, colorGrowing: 0x16a34a, colorRipe: 0x15803d,
      desc: "برگ سبز و معطر دامنه‌های گیلان و غرب مازندران. در قهوه‌خانه‌ها و کاروان‌سراهای سراسر ایران مشتری دائمی دارد."
    },
    sugarcane: {
      id: "sugarcane", name: "نیشکر", icon: "🎋", category: "زراعت گرمسیری پرآب",
      growSec: 130, growDurationLabel: "۱۳۰ ثانیه",
      season: "تابستان", waterNeed: "زیاد", waterNeedLevel: 3,
      climateLabel: "گرم و پرآب دشت‌های جنوب‌غرب (خوزستان)",
      yieldPerTile: 7, basePrice: 5, needsThreshing: false, isFood: true,
      style: "cane", colorSprout: 0x84cc16, colorGrowing: 0x4d7c0f, colorRipe: 0x65a30d,
      desc: "از قدیمی‌ترین کشت‌های شوشتر و دشت خوزستان برای تولید شکر سرخ و قند در تجارت داخلی و برون‌مرزی."
    },
    grape: {
      id: "grape", name: "انگور و کشمش", icon: "🍇", category: "تاکستان سنتی",
      growSec: 100, growDurationLabel: "۱۰۰ ثانیه",
      season: "تابستان", waterNeed: "کم تا متوسط", waterNeedLevel: 1,
      climateLabel: "معتدل و کوهستانی (آذربایجان، قزوین، همدان، خراسان، فارس)",
      yieldPerTile: 6, basePrice: 4, needsThreshing: false, isFood: true,
      style: "vine", colorSprout: 0x65a30d, colorGrowing: 0x2f6b24, colorRipe: 0x7e22ce,
      desc: "تاکستان‌های سرسبز ایران باستان؛ منبع تولید شیره انگور و کشمش که در فصل زمستان آذوقه‌ای ارزشمند است."
    },
    walnut_apple: {
      id: "walnut_apple", name: "گردو و سیب کوهستانی", icon: "🍏", category: "باغ سردسیری",
      growSec: 120, growDurationLabel: "۱۲۰ ثانیه",
      season: "بهار", waterNeed: "متوسط", waterNeedLevel: 2,
      climateLabel: "سردسیر و کوهستانی زاگرس و البرز",
      yieldPerTile: 5, basePrice: 6, needsThreshing: false, isFood: true,
      style: "tree", colorSprout: 0x4d7c0f, colorGrowing: 0x15803d, colorRipe: 0xef4444,
      desc: "محصول اصیل مناطق سردسیر و مرتفع ایران. گردو و سیب مرغوب آن در بازارهای گرمسیر قیمت بالایی دارد."
    }
  };

  const CROP_LIST = Object.values(CROPS);

  // نقشه اقلیمی و مزیت کشاورزی تمام ۳۱ استان ایران
  const PROVINCE_PROFILES = {
    "خراسان رضوی": { climate: "گرم و خشک / معتدل شرقی", excellent: ["saffron", "wheat", "pistachio", "grape"], good: ["barley", "pomegranate", "cotton", "walnut_apple"] },
    "خراسان جنوبی": { climate: "گرم و خشک کویری", excellent: ["saffron", "pomegranate", "pistachio", "dates"], good: ["barley", "wheat", "cotton"] },
    "خراسان شمالی": { climate: "کوهستانی نیمه‌خشک", excellent: ["wheat", "barley", "grape", "walnut_apple"], good: ["cotton", "saffron", "pomegranate"] },
    "گیلان": { climate: "معتدل مرطوب خزری", excellent: ["rice", "tea", "pomegranate"], good: ["wheat", "walnut_apple", "grape"] },
    "مازندران": { climate: "معتدل مرطوب خزری", excellent: ["rice", "tea", "wheat"], good: ["pomegranate", "cotton", "barley", "walnut_apple"] },
    "گلستان": { climate: "معتدل خزری و دشت حاصلخیز", excellent: ["wheat", "cotton", "rice", "barley"], good: ["pomegranate", "grape", "walnut_apple"] },
    "کرمان": { climate: "گرم و خشک و واحه‌های جنوبی", excellent: ["pistachio", "dates", "saffron", "pomegranate"], good: ["wheat", "barley", "walnut_apple", "cotton"] },
    "یزد": { climate: "گرم و خشک کویری", excellent: ["pistachio", "pomegranate", "saffron"], good: ["barley", "wheat", "dates", "grape"] },
    "فارس": { climate: "چهارفصل (معتدل، گرم و کوهستانی)", excellent: ["wheat", "pomegranate", "dates", "grape"], good: ["barley", "rice", "cotton", "pistachio", "walnut_apple"] },
    "خوزستان": { climate: "گرم و پرآب جلگه‌ای", excellent: ["dates", "sugarcane", "wheat", "rice"], good: ["barley", "cotton", "pomegranate"] },
    "بوشهر": { climate: "گرم و شرجی ساحلی", excellent: ["dates", "wheat", "barley"], good: ["sugarcane", "pomegranate", "cotton"] },
    "هرمزگان": { climate: "گرم و شرجی خلیج فارس", excellent: ["dates", "sugarcane"], good: ["barley", "wheat", "pomegranate"] },
    "سیستان و بلوچستان": { climate: "گرم و خشک / گرمسیری", excellent: ["dates", "pistachio", "barley"], good: ["wheat", "pomegranate", "rice", "cotton"] },
    "اصفهان": { climate: "نیمه‌خشک فلات مرکزی", excellent: ["pomegranate", "wheat", "saffron", "rice"], good: ["barley", "pistachio", "grape", "walnut_apple", "cotton"] },
    "آذربایجان شرقی": { climate: "سردسیر و کوهستانی", excellent: ["walnut_apple", "grape", "wheat", "barley"], good: ["cotton", "pomegranate"] },
    "آذربایجان غربی": { climate: "سردسیر و کوهستانی پربارش", excellent: ["walnut_apple", "grape", "wheat", "barley"], good: ["cotton", "pomegranate"] },
    "اردبیل": { climate: "سردسیر کوهستانی و دشت مغان", excellent: ["wheat", "barley", "walnut_apple", "cotton"], good: ["grape", "pomegranate"] },
    "کردستان": { climate: "سردسیر کوهستانی زاگرس", excellent: ["wheat", "barley", "walnut_apple", "grape"], good: ["pomegranate"] },
    "همدان": { climate: "سردسیر کوهستانی", excellent: ["grape", "walnut_apple", "wheat", "barley"], good: ["saffron", "pomegranate"] },
    "کرمانشاه": { climate: "کوهستانی معتدل زاگرس", excellent: ["wheat", "barley", "walnut_apple", "grape"], good: ["pomegranate", "dates", "cotton"] },
    "لرستان": { climate: "کوهستانی معتدل و پرآب", excellent: ["wheat", "pomegranate", "walnut_apple", "barley"], good: ["grape", "rice"] },
    "ایلام": { climate: "کوهستانی و گرمسیر مرزی", excellent: ["wheat", "barley", "dates"], good: ["rice", "pomegranate", "grape"] },
    "مرکزی": { climate: "نیمه‌خشک معتدل (ساوه و اراک)", excellent: ["pomegranate", "pistachio", "grape", "wheat"], good: ["barley", "saffron", "walnut_apple"] },
    "قزوین": { climate: "کوهستانی و دشت معتدل", excellent: ["grape", "pistachio", "wheat", "walnut_apple"], good: ["barley", "pomegranate", "rice"] },
    "زنجان": { climate: "سردسیر کوهستانی", excellent: ["grape", "walnut_apple", "wheat", "barley"], good: ["pomegranate"] },
    "سمنان": { climate: "گرم و خشک کویری و کوهپایه‌ای", excellent: ["pistachio", "grape", "pomegranate", "cotton"], good: ["wheat", "barley", "saffron", "walnut_apple"] },
    "قم": { climate: "گرم و خشک مرکزی", excellent: ["pistachio", "pomegranate", "barley"], good: ["wheat", "saffron", "cotton", "grape"] },
    "تهران": { climate: "کوهپایه‌ای معتدل و سردسیر", excellent: ["walnut_apple", "wheat", "pomegranate", "grape"], good: ["barley", "pistachio", "saffron"] },
    "البرز": { climate: "کوهپایه‌ای البرز", excellent: ["walnut_apple", "grape", "wheat", "barley"], good: ["pomegranate", "pistachio"] },
    "چهارمحال و بختیاری": { climate: "سردسیر مرتفع زاگرس", excellent: ["walnut_apple", "wheat", "barley", "grape"], good: ["rice", "pomegranate"] },
    "کهگیلویه و بویراحمد": { climate: "کوهستانی سرد و گرمسیری", excellent: ["walnut_apple", "wheat", "barley", "rice"], good: ["pomegranate", "grape", "dates"] }
  };

  const DEFAULT_PROFILE = {
    climate: "معتدل فلات ایران",
    excellent: ["wheat", "barley", "pomegranate"],
    good: ["grape", "saffron", "pistachio", "cotton", "walnut_apple"]
  };

  function getProvinceProfile(provinceName) {
    const key = normalizeFa(provinceName);
    if (!key) return { name: "فلات ایران", ...DEFAULT_PROFILE };
    for (const [pName, prof] of Object.entries(PROVINCE_PROFILES)) {
      if (normalizeFa(pName) === key || key.includes(normalizeFa(pName)) || normalizeFa(pName).includes(key)) {
        return { name: pName, ...prof };
      }
    }
    return { name: provinceName || "فلات ایران", ...DEFAULT_PROFILE };
  }

  function getCropSuitability(cropId, provinceName) {
    const prof = getProvinceProfile(provinceName);
    const climFarmSpd = Number(window.ABADINO_DATA?.getProvinceClimate?.(provinceName)?.mods?.farmSpeedMult) || 1.0;
    if (prof.excellent.includes(cropId)) {
      return {
        tier: "excellent",
        badge: "★ مزیت برتر اقلیم شما",
        shortBadge: "★ عالی",
        color: "#facc15",
        yieldMult: 1.4,
        speedMult: Number((1.2 * climFarmSpd).toFixed(2)),
        note: `سازگاری عالی با اقلیم ${prof.name} (+۴۰٪ محصول، +۲۰٪ سرعت رشد)`
      };
    }
    if (prof.good.includes(cropId)) {
      return {
        tier: "good",
        badge: "✓ سازگار با منطقه",
        shortBadge: "✓ سازگار",
        color: "#4ade80",
        yieldMult: 1.0,
        speedMult: Number((1.0 * climFarmSpd).toFixed(2)),
        note: `رشد استاندارد و مطمئن در اقلیم ${prof.name}`
      };
    }
    return {
      tier: "poor",
      badge: "⚠️ کم‌بازده در این اقلیم",
      shortBadge: "⚠️ کم‌بازده",
      color: "#fca5a5",
      yieldMult: 0.55,
      speedMult: Number((0.75 * climFarmSpd).toFixed(2)),
      note: `اقلیم ${prof.name} برای این محصول ایده‌آل نیست (-۴۵٪ محصول)؛ بهتر است از کاروان‌ها بخرید.`
    };
  }

  function getSortedCropsForProvince(provinceName) {
    const rank = { excellent: 0, good: 1, poor: 2 };
    return CROP_LIST.map(c => ({
      crop: c,
      suit: getCropSuitability(c.id, provinceName)
    })).sort((a, b) => rank[a.suit.tier] - rank[b.suit.tier]);
  }

  function getCropInventory() {
    try {
      const raw = JSON.parse(localStorage.getItem(CROPS_INV_KEY) || "null");
      if (raw && typeof raw === "object") return raw;
    } catch (e) {}
    return {};
  }

  function saveCropInventory(inv) {
    try { localStorage.setItem(CROPS_INV_KEY, JSON.stringify(inv || {})); } catch (e) {}
  }

  function addCropToInventory(cropId, amount) {
    const amt = Math.max(0, Math.round(Number(amount) || 0));
    if (!cropId || amt <= 0) return 0;
    const inv = getCropInventory();
    inv[cropId] = (Number(inv[cropId]) || 0) + amt;
    saveCropInventory(inv);

    const crop = CROPS[cropId];
    const eco = window.ABADINO_ECONOMY?.getState?.();
    if (eco && crop && crop.isFood) {
      eco.storage = eco.storage || { wood: 0, brick: 0, food: 0 };
      eco.storage.food = Number(eco.storage.food || 0) + Math.max(1, Math.round(amt * 0.5));
      window.ABADINO_ECONOMY?.save?.();
    }
    return inv[cropId];
  }

  function consumeCropFromInventory(cropId, amount) {
    const amt = Math.max(0, Math.round(Number(amount) || 0));
    const inv = getCropInventory();
    const cur = Number(inv[cropId]) || 0;
    if (cur < amt) return false;
    inv[cropId] = cur - amt;
    saveCropInventory(inv);
    return true;
  }

  function getTotalStoredCropsCount() {
    const inv = getCropInventory();
    return Object.values(inv).reduce((acc, v) => acc + Math.max(0, Number(v) || 0), 0);
  }

  function getCaravanTradePrice(cropId, provinceName, mode = "sell") {
    const crop = CROPS[cropId];
    if (!crop) return 10;
    const suit = getCropSuitability(cropId, provinceName);
    if (mode === "sell") {
      const mult = suit.tier === "excellent" ? 1.35 : (suit.tier === "good" ? 1.05 : 0.9);
      const bazaarMult = window.ABADINO_ECONOMY?.getBuildingBonusMultiplier ? window.ABADINO_ECONOMY.getBuildingBonusMultiplier("sellPrice") : 1.0;
      return Math.max(2, Math.round(crop.basePrice * mult * bazaarMult));
    }
    const buyMult = suit.tier === "poor" ? 1.45 : (suit.tier === "good" ? 1.2 : 1.0);
    return Math.max(5, Math.round(crop.basePrice * buyMult));
  }

  function calculateFarmYield(farmBld, provinceName) {
    if (!farmBld || !farmBld.cropType) return 0;
    const crop = CROPS[farmBld.cropType];
    if (!crop) return 0;
    const tiles = Math.max(1, (farmBld.tilesW || 2) * (farmBld.tilesD || 2));
    const lvl = Math.max(1, Math.min(3, Number(farmBld.level) || 1));
    const lvlMult = lvl === 3 ? 1.55 : (lvl === 2 ? 1.25 : 1.0);
    const suit = getCropSuitability(farmBld.cropType, provinceName);
    const workerMult = window.ABADINO_WORKFORCE ? window.ABADINO_WORKFORCE.getBuildingEfficiencyBonus(farmBld.id) : 1.0;
    const pigeonMult = window.ABADINO_ECONOMY?.getBuildingBonusMultiplier ? window.ABADINO_ECONOMY.getBuildingBonusMultiplier("farmYield") : 1.0;
    return Math.max(4, Math.round(tiles * crop.yieldPerTile * lvlMult * suit.yieldMult * workerMult * pigeonMult));
  }

  function getFarmStageInfo(farmBld) {
    if (!farmBld) return { stage: "empty", label: "آماده انتخاب محصول", pct: 0 };
    if (!farmBld.cropType) return { stage: "empty", label: "شخم‌خورده (بدون بذر)", pct: 0 };
    const st = farmBld.farmState || "growing";
    if (st === "harvesting") return { stage: "harvesting", label: "در حال درو کردن...", pct: 100 };
    if (st === "sheaves") return { stage: "sheaves", label: "بافه‌ها آماده انتقال به خرمنگاه", pct: 100 };
    const p = Math.max(0, Math.min(1, Number(farmBld.cropProgress) || 0));
    const pct = Math.round(p * 100);
    if (p >= 1) return { stage: "ripe", label: "رسیده و آماده برداشت!", pct: 100 };
    if (p >= 0.65) return { stage: "growing", label: "در حال رشد و خوشه‌بندی", pct };
    if (p >= 0.30) return { stage: "sprout", label: "جوانه‌زنی از خاک", pct };
    if (p >= 0.08) return { stage: "sowed", label: "بذرپاشی‌شده", pct };
    return { stage: "plowed", label: "شخم‌خورده و آماده رشد", pct };
  }

  function getFarmVisualStageIndex(farmBld) {
    if (!farmBld || !farmBld.cropType) return 0;
    const st = farmBld.farmState || "growing";
    if (st === "sheaves") return 6;
    if (st === "harvesting") return 5;
    const p = Math.max(0, Math.min(1, Number(farmBld.cropProgress) || 0));
    if (p >= 1) return 4;
    if (p >= 0.65) return 3;
    if (p >= 0.30) return 2;
    return 1;
  }

  function resetAll() {
    try { localStorage.removeItem(CROPS_INV_KEY); } catch (e) {}
  }

  return {
    CROPS, CROP_LIST, PROVINCE_PROFILES,
    normalizeFa, getProvinceProfile, getCropSuitability, getSortedCropsForProvince,
    getCropInventory, saveCropInventory, addCropToInventory, consumeCropFromInventory, getTotalStoredCropsCount,
    getCaravanTradePrice, calculateFarmYield, getFarmStageInfo, getFarmVisualStageIndex, resetAll
  };
})();

/* =========================================================
   سیستم مدیریت و استخدام نیروی انسانی آبادی (ABADINO_WORKFORCE)
   - ۵۵+ محل کار با ظرفیت‌های دقیق L1/L2/L3
   - ۵ رده متقاضی (جوان، معمولی، ماهر، استادکار، پیر دانا)
   - پرداخت خودکار هر ۱۰ دقیقه با ۳ هشدار و سپس ترک کارگر
   ========================================================= */
window.ABADINO_WORKFORCE = (() => {
  const WORKFORCE_KEY = "abadino_workforce_v1";

  const WORKPLACE_DEFS = {
    // کشاورزی، آب و انبار
    farm:                 { roleTitle: "کشاورز و دروگر",      specialty: "کشاورزی",       icon: "🌾", maxSlotsByLevel: [1, 2, 3], desc: "برداشت خودکار مزارع، تسریع رشد و انتقال بافه‌ها" },
    threshing_floor:      { roleTitle: "کارگر خرمن‌کوب",      specialty: "خرمن‌کوبی",     icon: "⚙️", maxSlotsByLevel: [1, 2, 3], desc: "انتقال خودکار بافه‌ها و جداسازی دانه از خوشه" },
    warehouse:            { roleTitle: "انباردار و باربر",    specialty: "انبارداری",     icon: "📦", maxSlotsByLevel: [1, 2, 2], desc: "سامان‌دهی انبار و نگهداری آذوقه و مصالح" },
    granary:              { roleTitle: "انباردار غله",        specialty: "انبارداری",     icon: "🧺", maxSlotsByLevel: [1, 2, 3], desc: "نگهداری امن گندم، جو و غلات" },
    hay_barn:             { roleTitle: "مسئول علوفه",         specialty: "کشاورزی",       icon: "🌾", maxSlotsByLevel: [1, 2, 3], desc: "ذخیره و توزیع کاه و علوفه دام‌ها" },
    ab_anbar:             { roleTitle: "میراب آب‌انبار",      specialty: "آبیاری",        icon: "🏺", maxSlotsByLevel: [1, 1, 2], desc: "پایش سطح آب و تأمین پایدار در خشکسالی" },
    qanat_mother_well:    { roleTitle: "مقنی قنات",           specialty: "آبیاری",        icon: "⛏️", maxSlotsByLevel: [1, 2, 2], desc: "لایروبی مجرا و تقویت جریان آب قنات" },
    windcatcher:          { roleTitle: "معمار تهویه",         specialty: "معماری و اقلیم", icon: "🌬️", maxSlotsByLevel: [1, 1, 2], desc: "تنظیم دریچه‌های بادگیر و خنک‌سازی محله" },
    yakhchal:             { roleTitle: "یخچال‌دار",           specialty: "معماری و اقلیم", icon: "❄️", maxSlotsByLevel: [1, 2, 3], desc: "ذخیره و نگهداری یخ برای فصل گرم" },
    windmill:             { roleTitle: "آسیابان بادی",       specialty: "آسیابانی",      icon: "🌀", maxSlotsByLevel: [1, 2, 3], desc: "آرد کردن گندم و جو با نیروی باد" },
    watermill:            { roleTitle: "آسیابان آبی",        specialty: "آسیابانی",      icon: "🌊", maxSlotsByLevel: [1, 2, 3], desc: "آرد کردن غلات با جریان آب" },
    pigeon_tower:         { roleTitle: "کبوتربان",            specialty: "کشاورزی",       icon: "🕊️", maxSlotsByLevel: [1, 2, 3], desc: "جمع‌آوری کود غنی برای تقویت مزارع" },
    coop:                 { roleTitle: "مرغدار",              specialty: "دامپروری",      icon: "🐔", maxSlotsByLevel: [1, 2, 3], desc: "پرورش طیور و تولید تخم‌مرغ" },
    livestock_pen:        { roleTitle: "دامدار",              specialty: "دامپروری",      icon: "🐄", maxSlotsByLevel: [1, 2, 3], desc: "پرورش گاو و گوسفند برای گوشت و لبنیات" },
    stable:               { roleTitle: "مهتر طویله",          specialty: "دامپروری",      icon: "🐎", maxSlotsByLevel: [1, 2, 3], desc: "نگهداری اسب‌ها و چهارپایان بارکش" },

    // حکومتی، دفاعی و تجاری
    darol_hokomeh:        { roleTitle: "منشی و نگهبان دیوان",  specialty: "مدیریت و دیوان", icon: "🏰", maxSlotsByLevel: [1, 2, 3], desc: "مدیریت امور کدخدایی و جمع‌آوری مالیات" },
    mosque:               { roleTitle: "خادم و مؤذن",         specialty: "خدمات فرهنگی",  icon: "🕌", maxSlotsByLevel: [1, 1, 2], desc: "نگهداری مسجد جامع و افزایش رضایت مردم" },
    small_mosque:         { roleTitle: "خادم مسجد محله",      specialty: "خدمات فرهنگی",  icon: "🕌", maxSlotsByLevel: [1, 2, 3], desc: "اداره مسجد محله و آرامش ساکنان" },
    darugheh:             { roleTitle: "گزمه و نگهبان",       specialty: "نگهبانی",       icon: "🛡️", maxSlotsByLevel: [2, 3, 5], desc: "حفظ امنیت محله‌ها و مقابله با ناآرامی" },
    fortress:             { roleTitle: "سرباز قلعه",          specialty: "نگهبانی",       icon: "🏯", maxSlotsByLevel: [1, 2, 3], desc: "دفاع از قلعه و محافظت از اهالی" },
    caravanserai:         { roleTitle: "کاروانسرادار",        specialty: "تجارت",         icon: "🐫", maxSlotsByLevel: [2, 3, 5], desc: "پذیرایی از کاروان‌ها و افزایش سود تجارت" },
    chapar:               { roleTitle: "چاپار و پیک",         specialty: "تجارت",         icon: "🐎", maxSlotsByLevel: [1, 2, 3], desc: "تسریع ارسال پیام و تردد کاروان‌ها" },
    bazaar:               { roleTitle: "بازاری",              specialty: "تجارت",         icon: "🏪", maxSlotsByLevel: [1, 2, 3], desc: "اداره حجره‌های بازارچه و فروش کالا" },
    dokan:                { roleTitle: "دکان‌دار",            specialty: "تجارت",         icon: "🏪", maxSlotsByLevel: [1, 2, 2], desc: "فروش مایحتاج روزانه ساکنان محله" },
    timcheh:              { roleTitle: "حجره‌دار تیمچه",      specialty: "تجارت",         icon: "🏛️", maxSlotsByLevel: [1, 2, 3], desc: "مدیریت تجارت فرش و کالاهای نفیس" },
    mint:                 { roleTitle: "استاد ضراب",          specialty: "مدیریت و دیوان", icon: "🪙", maxSlotsByLevel: [1, 2, 3], desc: "ضرب سکه رسمی و افزایش درآمد خزانه" },
    treasury_house:       { roleTitle: "خزانه‌دار",           specialty: "مدیریت و دیوان", icon: "💰", maxSlotsByLevel: [1, 2, 3], desc: "نگهداری و حسابداری دارایی‌های آبادی" },
    divan_house:          { roleTitle: "منشی دیوان",          specialty: "مدیریت و دیوان", icon: "📜", maxSlotsByLevel: [1, 2, 3], desc: "ثبت اسناد و مکاتبات حکومتی" },
    court_house:          { roleTitle: "قاضی و دبیر",         specialty: "مدیریت و دیوان", icon: "⚖️", maxSlotsByLevel: [1, 2, 3], desc: "رسیدگی به دعاوی و عدالت در آبادی" },
    tax_office:           { roleTitle: "مأمور مالیات",        specialty: "مدیریت و دیوان", icon: "🧾", maxSlotsByLevel: [1, 2, 3], desc: "ثبت و وصول منظم مالیات و عوارض" },
    post_office:          { roleTitle: "پیک و نامه‌رسان",     specialty: "مدیریت و دیوان", icon: "✉️", maxSlotsByLevel: [1, 2, 3], desc: "دریافت و توزیع نامه‌ها و بسته‌ها" },
    gov_guesthouse:       { roleTitle: "مهماندار حکومتی",     specialty: "مدیریت و دیوان", icon: "🏨", maxSlotsByLevel: [1, 2, 3], desc: "پذیرایی از مأموران و مهمانان ویژه" },

    // کارگاه‌ها و صنایع
    woodcutter:           { roleTitle: "هیزم‌شکن",            specialty: "صنعت و کارگاه", icon: "🪓", maxSlotsByLevel: [1, 2, 3], desc: "تأمین چوب و الوار از جنگل" },
    fishery:              { roleTitle: "صیاد",                specialty: "کشاورزی",       icon: "🎣", maxSlotsByLevel: [1, 2, 3], desc: "صید ماهی تازه از رودخانه" },
    brickworks:           { roleTitle: "خشت‌مال",             specialty: "صنعت و کارگاه", icon: "🧱", maxSlotsByLevel: [1, 2, 3], desc: "تولید خشت خام و آجر پخته" },
    stone_quarry:         { roleTitle: "معدن‌چی سنگ",         specialty: "صنعت و کارگاه", icon: "⛏️", maxSlotsByLevel: [1, 2, 3], desc: "استخراج سنگ تراش‌خورده از کوهستان" },
    tileworks:            { roleTitle: "کاشی‌پز",             specialty: "صنعت و کارگاه", icon: "💠", maxSlotsByLevel: [1, 2, 3], desc: "تولید کاشی ساده و فیروزه‌ای ممتاز" },
    weaving_workshop:     { roleTitle: "بافنده",              specialty: "صنعت و کارگاه", icon: "🧵", maxSlotsByLevel: [1, 2, 3], desc: "تولید پارچه و پوشاک سنتی" },
    silk_farm:            { roleTitle: "نوغان‌دار",           specialty: "صنعت و کارگاه", icon: "🐛", maxSlotsByLevel: [1, 2, 3], desc: "پرورش کرم ابریشم و تولید پیله" },
    silk_reeling:         { roleTitle: "ابریشم‌کش",           specialty: "صنعت و کارگاه", icon: "🕸️", maxSlotsByLevel: [1, 2, 3], desc: "تبدیل پیله به نخ ابریشم خام" },
    dyehouse:             { roleTitle: "رنگرز",               specialty: "صنعت و کارگاه", icon: "🎨", maxSlotsByLevel: [1, 2, 3], desc: "رنگرزی طبیعی نخ و پارچه" },
    rosewater_workshop:   { roleTitle: "گلاب‌گیر",            specialty: "صنعت و کارگاه", icon: "🌹", maxSlotsByLevel: [1, 2, 3], desc: "تقطیر گلاب ناب و عرقیات" },
    carpet_workshop:      { roleTitle: "قالی‌باف",            specialty: "صنعت و کارگاه", icon: "🧶", maxSlotsByLevel: [1, 2, 3], desc: "بافت قالی دستباف صادراتی" },
    handicrafts_workshop: { roleTitle: "هنرمند صنایع دستی",   specialty: "صنعت و کارگاه", icon: "🏺", maxSlotsByLevel: [1, 2, 3], desc: "ساخت آثار میناکاری و خاتم" },
    souvenir_workshop:    { roleTitle: "قناد سوغات",          specialty: "صنعت و کارگاه", icon: "🎁", maxSlotsByLevel: [1, 2, 3], desc: "تولید سوغات سنتی استان" },
    coppersmith:          { roleTitle: "مسگر",                specialty: "صنعت و کارگاه", icon: "⚱️", maxSlotsByLevel: [1, 2, 3], desc: "ساخت ظروف مسی بادوام" },
    pottery:              { roleTitle: "سفالگر",              specialty: "صنعت و کارگاه", icon: "🫖", maxSlotsByLevel: [1, 2, 3], desc: "ساخت کوزه و ظروف سفالی" },
    felt_workshop:        { roleTitle: "نمدمال",              specialty: "صنعت و کارگاه", icon: "🧶", maxSlotsByLevel: [1, 2, 3], desc: "تولید زیرانداز و محصولات نمدی" },
    woodturning:          { roleTitle: "خراط",                specialty: "صنعت و کارگاه", icon: "🪵", maxSlotsByLevel: [1, 2, 3], desc: "ساخت وسایل چوبی تراشیده" },
    saddlery:             { roleTitle: "زین‌ساز",             specialty: "صنعت و کارگاه", icon: "🐎", maxSlotsByLevel: [1, 2, 3], desc: "ساخت زین و تجهیزات چرمی اسب" },
    basketry:             { roleTitle: "سبدباف",              specialty: "صنعت و کارگاه", icon: "🧺", maxSlotsByLevel: [1, 2, 3], desc: "بافت سبد با شاخه و الیاف گیاهی" },
    tannery:              { roleTitle: "دباغ",                specialty: "صنعت و کارگاه", icon: "🧥", maxSlotsByLevel: [1, 2, 3], desc: "دباغی پوست و تولید چرم" },
    soap_workshop:        { roleTitle: "صابون‌پز",            specialty: "صنعت و کارگاه", icon: "🧼", maxSlotsByLevel: [1, 2, 3], desc: "تولید صابون سنتی و بهداشتی" },
    candle_workshop:      { roleTitle: "شمع‌ساز",             specialty: "صنعت و کارگاه", icon: "🕯️", maxSlotsByLevel: [1, 2, 3], desc: "تولید شمع برای روشنایی" },
    lime_kiln:            { roleTitle: "کوره‌دار آهک",        specialty: "صنعت و کارگاه", icon: "🔥", maxSlotsByLevel: [1, 2, 3], desc: "تولید آهک و ساروج ساختمانی" },
    harness_workshop:     { roleTitle: "یراق‌ساز",            specialty: "صنعت و کارگاه", icon: "⛓️", maxSlotsByLevel: [1, 2, 3], desc: "ساخت یراق‌آلات فلزی" },
    blacksmith:           { roleTitle: "آهنگر",               specialty: "صنعت و کارگاه", icon: "⚒️", maxSlotsByLevel: [1, 2, 3], desc: "ساخت ابزار فلزی و کشاورزی" },
    bakery:               { roleTitle: "نانوا",               specialty: "صنعت و کارگاه", icon: "🥖", maxSlotsByLevel: [1, 2, 3], desc: "پخت نان تازه برای اهالی" },
    oil_refinery:         { roleTitle: "استاد تصفیه‌خانه",    specialty: "صنعت و کارگاه", icon: "🛢️", maxSlotsByLevel: [1, 2, 3], desc: "تصفیه نفت و تولید سوخت" },

    // فرهنگی، خدماتی و تفریحی
    bathhouse:            { roleTitle: "حمامی",               specialty: "خدمات فرهنگی",  icon: "🛁", maxSlotsByLevel: [1, 2, 3], desc: "اداره حمام عمومی و بهداشت محله" },
    zurkhaneh:            { roleTitle: "مرشد زورخانه",        specialty: "خدمات فرهنگی",  icon: "💪", maxSlotsByLevel: [1, 2, 3], desc: "اداره ورزش پهلوانی و نشاط عمومی" },
    maktab:               { roleTitle: "مکتب‌دار",            specialty: "خدمات فرهنگی",  icon: "📖", maxSlotsByLevel: [1, 2, 3], desc: "آموزش خواندن و نوشتن به کودکان" },
    chaykhaneh:           { roleTitle: "قهوه‌چی",             specialty: "خدمات فرهنگی",  icon: "☕", maxSlotsByLevel: [1, 2, 3], desc: "پذیرایی و همبستگی اهالی" },
    kababi:               { roleTitle: "آشپز کبابی",          specialty: "خدمات فرهنگی",  icon: "🍢", maxSlotsByLevel: [1, 2, 3], desc: "پخت کباب و پذیرایی از اهالی" },
    darolshafa:           { roleTitle: "حکیم و طبیب",         specialty: "خدمات فرهنگی",  icon: "🏥", maxSlotsByLevel: [1, 2, 3], desc: "درمان بیماران و حفظ سلامت آبادی" },
    pharmacy:             { roleTitle: "عطار و داروساز",      specialty: "خدمات فرهنگی",  icon: "🌿", maxSlotsByLevel: [1, 2, 3], desc: "تهیه و عرضه داروهای گیاهی" },
    library:              { roleTitle: "کتابدار و کاتب",      specialty: "خدمات فرهنگی",  icon: "📚", maxSlotsByLevel: [1, 2, 3], desc: "نگهداری نسخ خطی و آموزش" },
    observatory:          { roleTitle: "منجم",                specialty: "خدمات فرهنگی",  icon: "🔭", maxSlotsByLevel: [1, 2, 3], desc: "رصد ستارگان و تقویم‌نگاری" },
    cemetery:             { roleTitle: "نگهبان آرامستان",     specialty: "خدمات فرهنگی",  icon: "🪦", maxSlotsByLevel: [1, 1, 1], desc: "نگهداری و آراستگی آرامستان آبادی" },
    ghassalkhaneh:        { roleTitle: "غسال",                specialty: "خدمات فرهنگی",  icon: "🚿", maxSlotsByLevel: [1, 2, 3], desc: "انجام آیین شست‌وشوی اموات" },
    naqqalkhaneh:         { roleTitle: "نقال و شاهنامه‌خوان", specialty: "خدمات فرهنگی",  icon: "🎭", maxSlotsByLevel: [1, 2, 3], desc: "اجرای داستان‌های حماسی و فرهنگی" },
    wrestling_arena:      { roleTitle: "پهلوان و داور",       specialty: "خدمات فرهنگی",  icon: "🤼", maxSlotsByLevel: [1, 2, 3], desc: "برگزاری مسابقات کشتی پهلوانی" },
    horse_racing:         { roleTitle: "سوارکار و مربی",      specialty: "خدمات فرهنگی",  icon: "🏇", maxSlotsByLevel: [1, 2, 3], desc: "برگزاری مسابقات اسب‌دوانی" },
    persian_garden:       { roleTitle: "باغبان باغ ایرانی",   specialty: "کشاورزی",       icon: "🌳", maxSlotsByLevel: [1, 2, 3], desc: "رسیدگی به باغ ایرانی و حوضچه‌ها" },
    pleasure_garden:      { roleTitle: "باغبان باغ تفرج",     specialty: "کشاورزی",       icon: "🌺", maxSlotsByLevel: [1, 2, 3], desc: "رسیدگی به فضای سبز گردشگاه" },
    royal_menagerie:      { roleTitle: "نگهبان وحش سلطنتی",   specialty: "دامپروری",      icon: "🦁", maxSlotsByLevel: [1, 2, 3], desc: "مراقبت از حیوانات وحشی سلطنتی" }
  };

  // ۵ رده متقاضی دقیق مطابق جدول بخش ۷
  const APPLICANT_TIERS = [
    { id: "young",  icon: "🟢", name: "جوان",     ageMin: 18, ageMax: 25, strMin: 60, strMax: 80, sklMin: 40, sklMax: 60, wageMin: 3,  wageMax: 5,  hireMin: 100, hireMax: 150, specChance: 0.30 },
    { id: "normal", icon: "🔵", name: "معمولی",   ageMin: 25, ageMax: 40, strMin: 60, strMax: 80, sklMin: 60, sklMax: 80, wageMin: 4,  wageMax: 7,  hireMin: 150, hireMax: 250, specChance: 0.60 },
    { id: "skill",  icon: "🟡", name: "ماهر",     ageMin: 30, ageMax: 45, strMin: 70, strMax: 90, sklMin: 75, sklMax: 90, wageMin: 6,  wageMax: 10, hireMin: 250, hireMax: 400, specChance: 0.80 },
    { id: "master", icon: "🟠", name: "استادکار", ageMin: 40, ageMax: 60, strMin: 70, strMax: 90, sklMin: 85, sklMax: 95, wageMin: 10, wageMax: 15, hireMin: 400, hireMax: 600, specChance: 1.00 },
    { id: "elder",  icon: "🔴", name: "پیر دانا", ageMin: 55, ageMax: 75, strMin: 40, strMax: 60, sklMin: 80, sklMax: 95, wageMin: 7,  wageMax: 12, hireMin: 350, hireMax: 500, specChance: 0.90 }
  ];

  const FIRST_NAMES = [
    "حسین", "حسن", "اکبر", "اصغر", "رضا", "قاسم", "باقر", "جعفر", "یونس", "مهدی",
    "محمود", "کریم", "رحیم", "تقی", "نقی", "ابراهیم", "اسماعیل", "سلیمان", "عباس", "حیدر",
    "بهمن", "فرهاد", "کاظم", "صادق", "داوود", "موسی", "نصرالله", "عبدالله", "مرتضی", "مصطفی"
  ];

  const TITLES_YOUNG = ["جوانمرد", "پهلوان", "کوشا", "چابک"];
  const TITLES_MID = ["استاد", "مشهدی", "کربلایی", "اوستا", "حاج"];
  const TITLES_ELDER = ["بابا", "عمو", "کربلایی", "پیرمردِ", "حاج"];

  const SPECIALTIES = [
    "کشاورزی", "خرمن‌کوبی", "آبیاری", "انبارداری", "معماری و اقلیم", "مدیریت و دیوان",
    "خدمات فرهنگی", "نگهبانی", "تجارت", "صنعت و کارگاه", "دامپروری", "آسیابانی", "کارگر عمومی"
  ];

  let _stateCache = null;

  const randInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

  function loadState() {
    if (_stateCache) return _stateCache;
    try {
      const raw = JSON.parse(localStorage.getItem(WORKFORCE_KEY) || "null");
      if (raw && typeof raw === "object") {
        _stateCache = {
          requests: Array.isArray(raw.requests) ? raw.requests : [],
          applicants: Array.isArray(raw.applicants) ? raw.applicants : [],
          hired: Array.isArray(raw.hired) ? raw.hired : [],
          nextId: Number(raw.nextId) || 1
        };
        return _stateCache;
      }
    } catch (e) {}
    _stateCache = { requests: [], applicants: [], hired: [], nextId: 1 };
    return _stateCache;
  }

  function saveState() {
    if (!_stateCache) return;
    try { localStorage.setItem(WORKFORCE_KEY, JSON.stringify(_stateCache)); } catch (e) {}
    window.ABADINO_CLOUD?.scheduleSave?.(4000);
  }

  function getPlacedBuildingsSafe() {
    if (window.ABADINO_VILLAGE_ENGINE?.getSavedBuildings) return window.ABADINO_VILLAGE_ENGINE.getSavedBuildings();
    try {
      const l = JSON.parse(localStorage.getItem("abadino_placed_buildings_v1") || "[]");
      return Array.isArray(l) ? l : [];
    } catch (e) { return []; }
  }

  function getMaxSlotsForBuilding(b) {
    if (!b || !WORKPLACE_DEFS[b.type]) return 0;
    const rawLvl = Math.max(1, Number(b.level) || 1);
    if (b.type === "darol_hokomeh") {
      if (rawLvl >= 10) return 3;
      if (rawLvl >= 5) return 2;
      return 1;
    }
    const def = WORKPLACE_DEFS[b.type];
    const lvl = Math.min(3, rawLvl);
    return def.maxSlotsByLevel[lvl - 1] || 1;
  }

  function cleanupOrphanedRecords() {
    const st = loadState();
    const ids = new Set(getPlacedBuildingsSafe().map(b => b.id));
    const prevR = st.requests.length, prevA = st.applicants.length, prevH = st.hired.length;
    st.requests = st.requests.filter(r => ids.has(r.buildingId));
    st.applicants = st.applicants.filter(a => ids.has(a.targetBuildingId));
    st.hired = st.hired.filter(h => ids.has(h.buildingId));
    if (st.requests.length !== prevR || st.applicants.length !== prevA || st.hired.length !== prevH) {
      saveState();
    }
  }

  function getHiredForBuilding(buildingId) {
    cleanupOrphanedRecords();
    return loadState().hired.filter(w => w.buildingId === buildingId);
  }

  function getAllHired() {
    cleanupOrphanedRecords();
    return loadState().hired.slice();
  }

  function getTotalWagePer10Min() {
    return getAllHired().reduce((acc, w) => acc + Math.max(0, Number(w.wagePer10Min ?? w.dailyWage) || 0), 0);
  }

  function getBuildingEfficiencyBonus(buildingId) {
    const workers = getHiredForBuilding(buildingId);
    if (!workers.length) return 1.0;
    let bonus = 0;
    for (const w of workers) {
      const base = ((w.workAbility * 0.6 + w.strength * 0.4) / 100) * 0.35;
      bonus += w.isSpecialtyMatch ? base * 1.35 : base;
    }
    return 1 + Math.min(1.5, bonus);
  }

  function getBuildingSpeedMultiplier(buildingId) {
    const workers = getHiredForBuilding(buildingId);
    if (!workers.length) return 1.0;
    let bonus = 0;
    for (const w of workers) {
      const base = ((w.workAbility * 0.55 + w.strength * 0.45) / 100) * 0.45;
      bonus += w.isSpecialtyMatch ? base * 1.3 : base;
    }
    return 1 + Math.min(2.2, bonus);
  }

  function generateApplicant(targetBld, idxHint = 0) {
    const st = loadState();
    const def = WORKPLACE_DEFS[targetBld.type] || { roleTitle: "کارگر", specialty: "کارگر عمومی" };
    const id = "app_" + Date.now() + "_" + (st.nextId++);

    const tier = APPLICANT_TIERS[idxHint % APPLICANT_TIERS.length];
    const age = randInt(tier.ageMin, tier.ageMax);
    const strength = randInt(tier.strMin, tier.strMax);
    const workAbility = randInt(tier.sklMin, tier.sklMax);

    const isMatch = Math.random() < tier.specChance;
    const specialty = isMatch ? def.specialty : SPECIALTIES[Math.floor(Math.random() * SPECIALTIES.length)];

    const ratio = ((strength - tier.strMin) + (workAbility - tier.sklMin)) / Math.max(1, (tier.strMax - tier.strMin) + (tier.sklMax - tier.sklMin));
    const wagePer10Min = Math.round(tier.wageMin + ratio * (tier.wageMax - tier.wageMin));
    const hireCost = Math.round((tier.hireMin + ratio * (tier.hireMax - tier.hireMin)) / 5) * 5;

    const fName = FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
    const titlePool = age >= 55 ? TITLES_ELDER : (age >= 32 ? TITLES_MID : TITLES_YOUNG);
    const title = titlePool[Math.floor(Math.random() * titlePool.length)];

    return {
      id,
      name: `${title} ${fName}`,
      age,
      strength,
      workAbility,
      specialty,
      tierId: tier.id,
      tierIcon: tier.icon,
      skillTier: `${tier.icon} ${tier.name}`,
      isSpecialtyMatch: specialty === def.specialty,
      hireCost,
      wagePer10Min,
      dailyWage: wagePer10Min,
      targetBuildingId: targetBld.id,
      targetBuildingName: targetBld.name,
      targetRoleTitle: def.roleTitle,
      createdAt: Date.now()
    };
  }

  function getWorkplacesSummary() {
    cleanupOrphanedRecords();
    const st = loadState();
    const placed = getPlacedBuildingsSafe();
    const now = Date.now();

    return placed
      .filter(b => WORKPLACE_DEFS[b.type] && !(b.buildEndAt && b.buildEndAt > now))
      .map(b => {
        const def = WORKPLACE_DEFS[b.type];
        const maxSlots = getMaxSlotsForBuilding(b);
        const hiredList = st.hired.filter(w => w.buildingId === b.id);
        const req = st.requests.find(r => r.buildingId === b.id) || null;
        const appList = st.applicants.filter(a => a.targetBuildingId === b.id);
        return {
          building: b,
          def,
          maxSlots,
          hiredCount: hiredList.length,
          openSlots: Math.max(0, maxSlots - hiredList.length),
          hasRequest: Boolean(req),
          applicantsCount: appList.length,
          hiredList
        };
      });
  }

  function issueRecruitmentRequest(buildingId) {
    cleanupOrphanedRecords();
    const st = loadState();
    const b = getPlacedBuildingsSafe().find(x => x.id === buildingId);
    if (!b || !WORKPLACE_DEFS[b.type]) return { ok: false, reason: "این سازه نیاز به استخدام ندارد" };
    const maxSlots = getMaxSlotsForBuilding(b);
    const hiredCount = st.hired.filter(w => w.buildingId === buildingId).length;
    if (hiredCount >= maxSlots) return { ok: false, reason: "ظرفیت نیروی کار این سازه تکمیل است؛ برای ظرفیت بیشتر سازه را ارتقا دهید" };

    st.requests = st.requests.filter(r => r.buildingId !== buildingId);
    st.applicants = st.applicants.filter(a => a.targetBuildingId !== buildingId);

    // تولید ۵ متقاضی از ۵ رده مختلف (جوان، معمولی، ماهر، استادکار، پیر دانا)
    const newApps = [];
    for (let i = 0; i < 5; i++) {
      newApps.push(generateApplicant(b, i));
    }

    st.requests.push({
      id: "req_" + Date.now(),
      buildingId: b.id,
      buildingName: b.name,
      roleTitle: WORKPLACE_DEFS[b.type].roleTitle,
      createdAt: Date.now(),
      applicantsCount: newApps.length
    });
    st.applicants.push(...newApps);
    saveState();

    return { ok: true, count: newApps.length, applicants: newApps };
  }

  function cancelRecruitmentRequest(buildingId) {
    const st = loadState();
    st.requests = st.requests.filter(r => r.buildingId !== buildingId);
    st.applicants = st.applicants.filter(a => a.targetBuildingId !== buildingId);
    saveState();
    return true;
  }

  function getApplicants(buildingId = null) {
    cleanupOrphanedRecords();
    const st = loadState();
    return buildingId ? st.applicants.filter(a => a.targetBuildingId === buildingId) : st.applicants.slice();
  }

  function hireApplicant(applicantId) {
    cleanupOrphanedRecords();
    const st = loadState();
    const idx = st.applicants.findIndex(a => a.id === applicantId);
    if (idx < 0) return { ok: false, reason: "متقاضی پیدا نشد" };
    const app = st.applicants[idx];
    const b = getPlacedBuildingsSafe().find(x => x.id === app.targetBuildingId);
    if (!b) return { ok: false, reason: "سازه مقصد دیگر وجود ندارد" };

    const maxSlots = getMaxSlotsForBuilding(b);
    const hiredCount = st.hired.filter(w => w.buildingId === b.id).length;
    if (hiredCount >= maxSlots) return { ok: false, reason: "ظرفیت نیروی کار این سازه پر شده است" };

    const eco = window.ABADINO_ECONOMY?.getState?.();
    const coins = Number(eco?.coins || 0);
    if (eco) {
      if (coins < app.hireCost) {
        return { ok: false, reason: `سکه کافی ندارید! هزینه استخدام ${app.hireCost} سکه است.` };
      }
      eco.coins = Math.max(0, coins - app.hireCost);
      window.ABADINO_ECONOMY?.save?.();
    }

    const wage = Number(app.wagePer10Min ?? app.dailyWage) || 4;
    const worker = {
      id: "wrk_" + Date.now() + "_" + (st.nextId++),
      name: app.name,
      age: app.age,
      strength: app.strength,
      workAbility: app.workAbility,
      specialty: app.specialty,
      tierId: app.tierId || "normal",
      tierIcon: app.tierIcon || "🔵",
      skillTier: app.skillTier,
      isSpecialtyMatch: app.isSpecialtyMatch,
      wagePer10Min: wage,
      dailyWage: wage,
      unpaidStrikes: 0,
      buildingId: b.id,
      buildingName: b.name,
      buildingType: b.type,
      roleTitle: WORKPLACE_DEFS[b.type]?.roleTitle || "کارگر",
      status: "مشغول به کار",
      hiredAt: Date.now()
    };

    st.hired.push(worker);
    st.applicants.splice(idx, 1);

    if (hiredCount + 1 >= maxSlots) {
      st.requests = st.requests.filter(r => r.buildingId !== b.id);
      st.applicants = st.applicants.filter(a => a.targetBuildingId !== b.id);
    }

    saveState();
    return { ok: true, worker };
  }

  function processTenMinutePayroll(ecoState) {
    cleanupOrphanedRecords();
    const st = loadState();
    if (!st.hired.length) return { paid: true, totalWage: 0, quitCount: 0, maxStrikes: 0 };

    const totalWage = st.hired.reduce((acc, w) => acc + Math.max(0, Number(w.wagePer10Min ?? w.dailyWage) || 0), 0);
    if (ecoState && Number(ecoState.coins || 0) >= totalWage) {
      ecoState.coins -= totalWage;
      st.hired.forEach(w => {
        w.unpaidStrikes = 0;
        w.status = "مشغول به کار";
      });
      saveState();
      return { paid: true, totalWage, quitCount: 0, maxStrikes: 0 };
    }

    let maxStrikes = 0;
    const remaining = [];
    let quitCount = 0;
    for (const w of st.hired) {
      w.unpaidStrikes = (Number(w.unpaidStrikes) || 0) + 1;
      if (w.unpaidStrikes > 3) {
        quitCount++;
      } else {
        w.status = `⚠️ هشدار پرداخت (${w.unpaidStrikes}/۳)`;
        if (w.unpaidStrikes > maxStrikes) maxStrikes = w.unpaidStrikes;
        remaining.push(w);
      }
    }
    st.hired = remaining;
    saveState();
    return { paid: false, totalWage, quitCount, maxStrikes };
  }

  function dismissWorker(workerId) {
    const st = loadState();
    const prevLen = st.hired.length;
    st.hired = st.hired.filter(w => w.id !== workerId);
    if (st.hired.length !== prevLen) {
      saveState();
      return true;
    }
    return false;
  }

  function getRequests() {
    cleanupOrphanedRecords();
    return loadState().requests.slice();
  }

  function resetAll() {
    _stateCache = { requests: [], applicants: [], hired: [], nextId: 1 };
    try { localStorage.removeItem(WORKFORCE_KEY); } catch (e) {}
  }

  function reloadFromStorage() {
    _stateCache = null;
    return loadState();
  }

  return {
    WORKPLACE_DEFS,
    APPLICANT_TIERS,
    getWorkplacesSummary, issueRecruitmentRequest, cancelRecruitmentRequest, getRequests, getApplicants,
    hireApplicant, dismissWorker, getHiredForBuilding, getAllHired, getTotalWagePer10Min,
    processTenMinutePayroll, getBuildingEfficiencyBonus, getBuildingSpeedMultiplier, getMaxSlotsForBuilding,
    resetAll, reloadFromStorage
  };
})();
