/* =========================================================
   آبادینو | سیستم جامع کشاورزی اقلیمی ایران، خرمنگاه و استخدام نیروی کار (village-farming.js)
   - پوشش اقلیمی تمام ۳۱ استان ایران با ۱۲ محصول اصیل تاریخ کشاورزی ایران
   - چرخه کامل: شخم -> بذرپاشی -> جوانه -> رشد -> رسیدگی -> درو -> بافه -> خرمن‌کوبی در خرمنگاه -> انبار و تجارت کاروانی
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
      growSec: 55, growDurationLabel: "پاییز تا اواخر بهار (۵۵ ثانیه در بازی)",
      season: "پاییز و اوایل بهار", waterNeed: "متوسط", waterNeedLevel: 2,
      climateLabel: "معتدل، نیمه‌خشک و دشت‌های حاصلخیز",
      yieldPerTile: 6, basePrice: 12, needsThreshing: true, isFood: true,
      style: "grain", colorSprout: 0x65a30d, colorGrowing: 0x4d7c0f, colorRipe: 0xeab308,
      desc: "پایه اصلی نان و امنیت غذایی آبادی. پس از درو به‌صورت بافه در مزرعه می‌ماند و باید در خرمنگاه کوبیده شود."
    },
    barley: {
      id: "barley", name: "جو", icon: "🌾", category: "غلات مقاوم",
      growSec: 45, growDurationLabel: "پاییز تا بهار (۴۵ ثانیه در بازی)",
      season: "پاییز و زمستان", waterNeed: "کم", waterNeedLevel: 1,
      climateLabel: "نیمه‌خشک، کم‌آب و کوهپایه‌ای",
      yieldPerTile: 7, basePrice: 9, needsThreshing: true, isFood: true,
      style: "grain", colorSprout: 0x84cc16, colorGrowing: 0x65a30d, colorRipe: 0xd9a84e,
      desc: "غله‌ای مقاوم در برابر کم‌آبی و سرما، مناسب خوراک دام کاروان‌ها و نان محلی. نیازمند خرمن‌کوبی در خرمنگاه."
    },
    saffron: {
      id: "saffron", name: "زعفران (طلای سرخ)", icon: "🌺", category: "ادویه اشرافی",
      growSec: 85, growDurationLabel: "تابستان تا آبان (۸۵ ثانیه در بازی)",
      season: "اواخر تابستان و پاییز", waterNeed: "بسیار کم", waterNeedLevel: 1,
      climateLabel: "گرم و خشک با زمستان خنک (خراسان و فلات مرکزی)",
      yieldPerTile: 3, basePrice: 46, needsThreshing: false, isFood: false,
      style: "saffron", colorSprout: 0x4d7c0f, colorGrowing: 0x15803d, colorRipe: 0x9333ea,
      desc: "گران‌بها‌ترین محصول تجاری جاده ابریشم. نیاز آبی بسیار کمی دارد و کاروان‌ها بهای گزافی برایش می‌پردازند."
    },
    rice: {
      id: "rice", name: "برنج (شلتوک)", icon: "🍚", category: "غلات پرآب",
      growSec: 75, growDurationLabel: "بهار تا اواخر تابستان (۷۵ ثانیه در بازی)",
      season: "بهار و تابستان", waterNeed: "زیاد", waterNeedLevel: 3,
      climateLabel: "معتدل مرطوب خزری یا جلگه‌های پرآب",
      yieldPerTile: 6, basePrice: 22, needsThreshing: true, isFood: true,
      style: "rice", colorSprout: 0x4ade80, colorGrowing: 0x22c55e, colorRipe: 0xfacc15,
      desc: "محصول ممتاز شالیزارهای شمال، لنجان، کامفیروز و خوزستان. پس از برداشت برای جداسازی شلتوک به خرمنگاه می‌رود."
    },
    dates: {
      id: "dates", name: "خرما", icon: "🌴", category: "نخلستان گرمسیری",
      growSec: 95, growDurationLabel: "بهار تا اواخر تابستان (۹۵ ثانیه در بازی)",
      season: "بهار و تابستان", waterNeed: "متوسط", waterNeedLevel: 2,
      climateLabel: "گرم و خشک یا گرم و شرجی جنوب",
      yieldPerTile: 5, basePrice: 26, needsThreshing: false, isFood: true,
      style: "palm", colorSprout: 0x3f7d32, colorGrowing: 0x2f6b24, colorRipe: 0x92400e,
      desc: "میراث نخلستان‌های جنوب و حاشیه کویر. ماندگاری بالا در سفرهای طولانی کاروان‌ها دارد و غذای مقوی است."
    },
    pistachio: {
      id: "pistachio", name: "پسته", icon: "🥜", category: "خشکبار صادراتی",
      growSec: 90, growDurationLabel: "بهار تا شهریور (۹۰ ثانیه در بازی)",
      season: "بهار و تابستان", waterNeed: "کم", waterNeedLevel: 1,
      climateLabel: "گرم و خشک کویری با زمستان سرد",
      yieldPerTile: 4, basePrice: 36, needsThreshing: false, isFood: true,
      style: "tree", colorSprout: 0x65a30d, colorGrowing: 0x4d7c0f, colorRipe: 0x84cc16,
      desc: "محصول شاخص کرمان، یزد و خراسان؛ مقاوم به شوری خاک و بسیار پرطرفدار در تجارت با شهرهای دوردست."
    },
    pomegranate: {
      id: "pomegranate", name: "انار", icon: "🍎", category: "باغ اصیل ایرانی",
      growSec: 70, growDurationLabel: "بهار تا پاییز (۷۰ ثانیه در بازی)",
      season: "بهار و پاییز", waterNeed: "کم تا متوسط", waterNeedLevel: 1,
      climateLabel: "نیمه‌خشک و معتدل (ساوه، فارس، یزد، خراسان)",
      yieldPerTile: 6, basePrice: 20, needsThreshing: false, isFood: true,
      style: "tree", colorSprout: 0x4d7c0f, colorGrowing: 0x2e6f2a, colorRipe: 0xdc2626,
      desc: "بومی فلات ایران با نیاز آبی کم. هم به‌صورت تازه و هم رب و خشکبار رضایت مردم و رونق بازار را بالا می‌برد."
    },
    cotton: {
      id: "cotton", name: "پنبه (طلای سفید)", icon: "☁️", category: "محصول صنعتی و نساجی",
      growSec: 65, growDurationLabel: "اردیبهشت تا مهر (۶۵ ثانیه در بازی)",
      season: "بهار و تابستان", waterNeed: "متوسط", waterNeedLevel: 2,
      climateLabel: "گرم و آفتابی با تابستان طولانی",
      yieldPerTile: 5, basePrice: 24, needsThreshing: true, isFood: false,
      style: "bush", colorSprout: 0x65a30d, colorGrowing: 0x3f6212, colorRipe: 0xf8fafc,
      desc: "ماده اولیه کارگاه‌های پارچه‌بافی ایران قدیم. غوزه‌های پنبه پس از برداشت در خرمنگاه حلاجی و پاکسازی می‌شوند."
    },
    tea: {
      id: "tea", name: "چای", icon: "🍵", category: "مزرعه مرطوب خزری",
      growSec: 65, growDurationLabel: "بهار تا پاییز (۶۵ ثانیه در بازی)",
      season: "بهار و تابستان", waterNeed: "زیاد", waterNeedLevel: 3,
      climateLabel: "معتدل و پرباران کوهپایه‌های خزر",
      yieldPerTile: 5, basePrice: 28, needsThreshing: false, isFood: false,
      style: "bush", colorSprout: 0x4ade80, colorGrowing: 0x16a34a, colorRipe: 0x15803d,
      desc: "برگ سبز و معطر دامنه‌های گیلان و غرب مازندران. در قهوه‌خانه‌ها و کاروان‌سراهای سراسر ایران مشتری دائمی دارد."
    },
    sugarcane: {
      id: "sugarcane", name: "نیشکر", icon: "🎋", category: "زراعت گرمسیری پرآب",
      growSec: 80, growDurationLabel: "بهار تا پاییز (۸۰ ثانیه در بازی)",
      season: "بهار و تابستان", waterNeed: "زیاد", waterNeedLevel: 3,
      climateLabel: "گرم و پرآب دشت‌های جنوب‌غرب (خوزستان)",
      yieldPerTile: 7, basePrice: 21, needsThreshing: false, isFood: true,
      style: "cane", colorSprout: 0x84cc16, colorGrowing: 0x4d7c0f, colorRipe: 0x65a30d,
      desc: "از قدیمی‌ترین کشت‌های شوشتر و دشت خوزستان برای تولید شکر سرخ و قند در تجارت داخلی و برون‌مرزی."
    },
    grape: {
      id: "grape", name: "انگور و کشمش", icon: "🍇", category: "تاکستان سنتی",
      growSec: 70, growDurationLabel: "بهار تا اوایل پاییز (۷۰ ثانیه در بازی)",
      season: "بهار و تابستان", waterNeed: "کم تا متوسط", waterNeedLevel: 1,
      climateLabel: "معتدل و کوهستانی (آذربایجان، قزوین، همدان، خراسان، فارس)",
      yieldPerTile: 6, basePrice: 19, needsThreshing: false, isFood: true,
      style: "vine", colorSprout: 0x65a30d, colorGrowing: 0x2f6b24, colorRipe: 0x7e22ce,
      desc: "تاکستان‌های سرسبز ایران باستان؛ منبع تولید شیره انگور و کشمش که در فصل زمستان آذوقه‌ای ارزشمند است."
    },
    walnut_apple: {
      id: "walnut_apple", name: "گردو و سیب کوهستانی", icon: "🍏", category: "باغ سردسیری",
      growSec: 80, growDurationLabel: "بهار تا مهر (۸۰ ثانیه در بازی)",
      season: "بهار و تابستان", waterNeed: "متوسط", waterNeedLevel: 2,
      climateLabel: "سردسیر و کوهستانی زاگرس و البرز",
      yieldPerTile: 5, basePrice: 25, needsThreshing: false, isFood: true,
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
    if (prof.excellent.includes(cropId)) {
      return {
        tier: "excellent",
        badge: "★ مزیت برتر اقلیم شما",
        shortBadge: "★ عالی",
        color: "#facc15",
        yieldMult: 1.4,
        speedMult: 1.2,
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
        speedMult: 1.0,
        note: `رشد استاندارد و مطمئن در اقلیم ${prof.name}`
      };
    }
    return {
      tier: "poor",
      badge: "⚠️ کم‌بازده در این اقلیم",
      shortBadge: "⚠️ کم‌بازده",
      color: "#fca5a5",
      yieldMult: 0.55,
      speedMult: 0.75,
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

    // افزودن محصولات خوراکی به ذخیره نان/آذوقه انبار کلی آبادی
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

  // محاسبه قیمت منطقه‌ای خریدوفروش کاروان‌ها (محصولاتی که در منطقه تولید نمی‌شوند ارزش تجاری بالاتری دارند)
  function getCaravanTradePrice(cropId, provinceName, mode = "sell") {
    const crop = CROPS[cropId];
    if (!crop) return 10;
    const suit = getCropSuitability(cropId, provinceName);
    if (mode === "sell") {
      // محصول ممتاز منطقه شما در شهرهای دیگر مشتری عالی دارد
      const mult = suit.tier === "excellent" ? 1.35 : (suit.tier === "good" ? 1.05 : 0.9);
      return Math.max(4, Math.round(crop.basePrice * mult));
    }
    // خرید از کاروان: محصولاتی که در منطقه شما کمیاب‌اند هزینه حمل بیشتری دارند
    const buyMult = suit.tier === "poor" ? 1.45 : (suit.tier === "good" ? 1.2 : 1.0);
    return Math.max(5, Math.round(crop.basePrice * buyMult));
  }

  // محاسبه میزان برداشت یک مزرعه با در نظر گرفتن ابعاد، سطح مزرعه، اقلیم و نیروی کار
  function calculateFarmYield(farmBld, provinceName) {
    if (!farmBld || !farmBld.cropType) return 0;
    const crop = CROPS[farmBld.cropType];
    if (!crop) return 0;
    const tiles = Math.max(1, (farmBld.tilesW || 2) * (farmBld.tilesD || 2));
    const lvl = Math.max(1, Math.min(3, Number(farmBld.level) || 1));
    const lvlMult = lvl === 3 ? 1.55 : (lvl === 2 ? 1.25 : 1.0);
    const suit = getCropSuitability(farmBld.cropType, provinceName);
    const workerMult = window.ABADINO_WORKFORCE ? window.ABADINO_WORKFORCE.getBuildingEfficiencyBonus(farmBld.id) : 1.0;
    return Math.max(4, Math.round(tiles * crop.yieldPerTile * lvlMult * suit.yieldMult * workerMult));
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
    if (!farmBld || !farmBld.cropType) return 0; // شخم‌خورده خالی
    const st = farmBld.farmState || "growing";
    if (st === "sheaves") return 6;
    if (st === "harvesting") return 5;
    const p = Math.max(0, Math.min(1, Number(farmBld.cropProgress) || 0));
    if (p >= 1) return 4;     // طلایی و پُرپشت (رسیده)
    if (p >= 0.65) return 3;  // رشد بلند
    if (p >= 0.30) return 2;  // جوانه‌های کوچک
    return 1;                 // بذرپاشی‌شده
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
   ========================================================= */
window.ABADINO_WORKFORCE = (() => {
  const WORKFORCE_KEY = "abadino_workforce_v1";

  const WORKPLACE_DEFS = {
    farm:              { roleTitle: "کشاورز و دروگر",     specialty: "کشاورزی",       icon: "🌾", maxSlotsByLevel: [1, 2, 3], desc: "برداشت خودکار مزارع، تسریع رشد و انتقال بافه‌ها" },
    threshing_floor:   { roleTitle: "کارگر خرمن‌کوب",     specialty: "خرمن‌کوبی",     icon: "⚙️", maxSlotsByLevel: [1, 2, 3], desc: "انتقال خودکار بافه‌ها از مزرعه و جداسازی دانه از خوشه" },
    warehouse:         { roleTitle: "انباردار و باربر",   specialty: "انبارداری",     icon: "📦", maxSlotsByLevel: [1, 2, 2], desc: "سامان‌دهی انبار و نگهداری بهتر آذوقه و محصولات" },
    ab_anbar:          { roleTitle: "میراب آب‌انبار",     specialty: "آبیاری",        icon: "🏺", maxSlotsByLevel: [1, 1, 2], desc: "پایش سطح آب و تأمین پایدار در روزهای خشکسالی" },
    qanat_mother_well: { roleTitle: "مقنی قنات",          specialty: "آبیاری",        icon: "⛏️", maxSlotsByLevel: [1, 2, 2], desc: "لایروبی مجرا و تقویت جریان آب قنات" },
    windcatcher:       { roleTitle: "معمار تهویه",        specialty: "معماری و اقلیم", icon: "🌬️", maxSlotsByLevel: [1, 1, 2], desc: "تنظیم دریچه‌های بادگیر و افزایش خنکای محله" },
    darol_hokomeh:     { roleTitle: "منشی و نگهبان دیوان", specialty: "مدیریت و دیوان", icon: "🏰", maxSlotsByLevel: [1, 2, 3], desc: "مدیریت امور کدخدایی و جمع‌آوری منظم مالیات" },
    mosque:            { roleTitle: "خادم و مؤذن",        specialty: "خدمات فرهنگی",  icon: "🕌", maxSlotsByLevel: [1, 1, 2], desc: "نگهداری مسجد و بالا بردن آرامش و رضایت مردم" }
  };

  const FIRST_NAMES = [
    "حسین", "حسن", "اکبر", "اصغر", "رضا", "قاسم", "باقر", "جعفر", "یونس", "مهدی",
    "محمود", "کریم", "رحیم", "تقی", "نقی", "ابراهیم", "اسماعیل", "سلیمان", "عباس", "حیدر",
    "بهمن", "فرهاد", "کاظم", "صادق", "داوود", "موسی", "نصرالله", "عبدالله", "مرتضی", "مصطفی"
  ];

  const TITLES_YOUNG = ["جوانمرد", "پهلوان", "استادکار", "کوشا", "چابک"];
  const TITLES_MID = ["استاد", "مشهدی", "کربلایی", "اوستا", "حاج"];
  const TITLES_ELDER = ["بابا", "عمو", "کربلایی", "پیرمردِ", "حاج"];

  const SPECIALTIES = [
    "کشاورزی", "خرمن‌کوبی", "آبیاری", "انبارداری", "معماری و اقلیم", "مدیریت و دیوان", "خدمات فرهنگی", "کارگر عمومی"
  ];

  let _stateCache = null;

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
    try {
      const l = JSON.parse(localStorage.getItem("abadino_placed_buildings_v1") || "[]");
      return Array.isArray(l) ? l : [];
    } catch (e) { return []; }
  }

  function getMaxSlotsForBuilding(b) {
    if (!b || !WORKPLACE_DEFS[b.type]) return 0;
    const def = WORKPLACE_DEFS[b.type];
    const lvl = Math.max(1, Math.min(3, Number(b.level) || 1));
    return def.maxSlotsByLevel[lvl - 1] || 1;
  }

  function cleanupOrphanedRecords() {
    const st = loadState();
    const ids = new Set(getPlacedBuildingsSafe().map(b => b.id));
    let changed = false;
    const prevR = st.requests.length, prevA = st.applicants.length, prevH = st.hired.length;
    st.requests = st.requests.filter(r => ids.has(r.buildingId));
    st.applicants = st.applicants.filter(a => ids.has(a.targetBuildingId));
    st.hired = st.hired.filter(h => ids.has(h.buildingId));
    if (st.requests.length !== prevR || st.applicants.length !== prevA || st.hired.length !== prevH) changed = true;
    if (changed) saveState();
  }

  function getHiredForBuilding(buildingId) {
    cleanupOrphanedRecords();
    return loadState().hired.filter(w => w.buildingId === buildingId);
  }

  function getAllHired() {
    cleanupOrphanedRecords();
    return loadState().hired.slice();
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

  // ساخت متقاضی با ویژگی‌های متنوع (سن به‌تنهایی تعیین‌کننده توانایی نیست)
  function generateApplicant(targetBld, idxHint = 0) {
    const st = loadState();
    const def = WORKPLACE_DEFS[targetBld.type] || { roleTitle: "کارگر", specialty: "کارگر عمومی" };
    const id = "app_" + Date.now() + "_" + (st.nextId++);

    // توزیع متنوع سن و ویژگی‌ها (جوان پرانرژی، میانسال باتجربه، پیرمرد ارزان یا استادکار باتجربه)
    const archetypeRoll = (idxHint % 4);
    let age, strength, workAbility, specialty, skillTier;

    if (archetypeRoll === 0) {
      // جوان و پرقدرت
      age = 19 + Math.floor(Math.random() * 13);
      strength = 72 + Math.floor(Math.random() * 26);
      workAbility = 58 + Math.floor(Math.random() * 34);
      specialty = Math.random() < 0.6 ? def.specialty : "کارگر عمومی";
      skillTier = workAbility >= 80 ? "ماهر" : "پرانرژی";
    } else if (archetypeRoll === 1) {
      // استادکار متخصص
      age = 32 + Math.floor(Math.random() * 22);
      strength = 56 + Math.floor(Math.random() * 30);
      workAbility = 80 + Math.floor(Math.random() * 19);
      specialty = def.specialty;
      skillTier = "استادکار";
    } else if (archetypeRoll === 2) {
      // پیرمرد با دستمزد کمتر (گاهی پرتجربه و گاهی با توان بدنی کمتر)
      age = 55 + Math.floor(Math.random() * 14);
      strength = 32 + Math.floor(Math.random() * 28);
      workAbility = 46 + Math.floor(Math.random() * 40);
      specialty = Math.random() < 0.45 ? def.specialty : "کارگر عمومی";
      skillTier = workAbility >= 75 ? "پرتجربه" : "کم‌هزینه";
    } else {
      // متقاضی متعادل و تصادفی
      age = 24 + Math.floor(Math.random() * 26);
      strength = 48 + Math.floor(Math.random() * 42);
      workAbility = 52 + Math.floor(Math.random() * 40);
      specialty = Math.random() < 0.55 ? def.specialty : SPECIALTIES[Math.floor(Math.random() * SPECIALTIES.length)];
      skillTier = workAbility >= 78 ? "ماهر" : "متعادل";
    }

    const fName = FIRST_NAMES[Math.floor(Math.random() * FIRST_NAMES.length)];
    const titlePool = age >= 55 ? TITLES_ELDER : (age >= 34 ? TITLES_MID : TITLES_YOUNG);
    const title = titlePool[Math.floor(Math.random() * titlePool.length)];
    const isMatch = specialty === def.specialty;

    // محاسبه دستمزد متناسب با قدرت بدنی، توانایی کار و تخصص
    const powerScore = strength * 0.42 + workAbility * 0.58 + (isMatch ? 18 : 0);
    const hireCost = Math.max(20, Math.round((powerScore * 1.15) / 5) * 5);
    const dailyWage = Math.max(4, Math.round(powerScore * 0.16));

    return {
      id,
      name: `${title} ${fName}`,
      age,
      strength,
      workAbility,
      specialty,
      skillTier,
      isSpecialtyMatch: isMatch,
      hireCost,
      dailyWage,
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

    // ثبت درخواست کدخدا و تولید ۳ تا ۵ متقاضی آماده همکاری
    st.requests = st.requests.filter(r => r.buildingId !== buildingId);
    st.applicants = st.applicants.filter(a => a.targetBuildingId !== buildingId);

    const count = 3 + Math.floor(Math.random() * 3); // ۳ تا ۵ نفر
    const newApps = [];
    for (let i = 0; i < count; i++) {
      newApps.push(generateApplicant(b, i));
    }

    st.requests.push({
      id: "req_" + Date.now(),
      buildingId: b.id,
      buildingName: b.name,
      roleTitle: WORKPLACE_DEFS[b.type].roleTitle,
      createdAt: Date.now(),
      applicantsCount: count
    });
    st.applicants.push(...newApps);
    saveState();

    return { ok: true, count, applicants: newApps };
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
    if (eco && coins >= app.hireCost) {
      eco.coins = Math.max(0, coins - app.hireCost);
      window.ABADINO_ECONOMY?.save?.();
    } else if (eco && coins > 0 && coins < app.hireCost) {
      return { ok: false, reason: `سکه کافی ندارید! دستمزد استخدام ${app.hireCost} سکه است.` };
    }

    const worker = {
      id: "wrk_" + Date.now() + "_" + (st.nextId++),
      name: app.name,
      age: app.age,
      strength: app.strength,
      workAbility: app.workAbility,
      specialty: app.specialty,
      skillTier: app.skillTier,
      isSpecialtyMatch: app.isSpecialtyMatch,
      dailyWage: app.dailyWage,
      buildingId: b.id,
      buildingName: b.name,
      buildingType: b.type,
      roleTitle: WORKPLACE_DEFS[b.type]?.roleTitle || "کارگر",
      status: "مشغول به کار",
      hiredAt: Date.now()
    };

    st.hired.push(worker);
    st.applicants.splice(idx, 1);

    // اگر ظرفیت سازه تکمیل شد، درخواست و بقیه متقاضیان آن بسته شوند
    if (hiredCount + 1 >= maxSlots) {
      st.requests = st.requests.filter(r => r.buildingId !== b.id);
      st.applicants = st.applicants.filter(a => a.targetBuildingId !== b.id);
    }

    saveState();
    return { ok: true, worker };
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
    getWorkplacesSummary, issueRecruitmentRequest, getRequests, getApplicants,
    hireApplicant, dismissWorker, getHiredForBuilding, getAllHired,
    getBuildingEfficiencyBonus, getBuildingSpeedMultiplier, getMaxSlotsForBuilding,
    resetAll, reloadFromStorage
  };
})();
