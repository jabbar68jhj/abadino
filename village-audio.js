/* =========================================================
   آبادینو | ماژول مستقل صداها، افق اذان و زوم دقیق مرکز تصویر (village-audio.js)
   - پخش صدای اختصاصی سازه‌ها فقط وقتی سازه دقیقاً در مرکز تصویر و در حالت زوم باشد
   - قطع قطعی و فوری صدای کاروان‌های عبوری هنگام دور شدن یا زوم‌اوت دوربین
   - پشتیبانی صوتی سازه‌های جدید + محاسبه نجومی اذان به افق شهر/استان بازیکن
   ========================================================= */

window.ABADINO_AUDIO = (() => {
  const BUILDING_SOUND_FILES = {
    zurkhaneh: "zurkhaneh.mp3",
    mosque: "quran.mp3",
    chapar: "horse_chapar.mp3",
    sheep_fold: "sheep_fold.mp3",
    livestock_pen: "sheep_fold.mp3",
    cow_barn: "cow_barn.mp3",
    pigeon_tower: "pigeon_tower.mp3",
    coop: "coop.mp3",
    darugheh: "darugheh.mp3",
    maktab: "maktab.mp3",
    chaykhaneh: "chaykhaneh.mp3",
    mine: "mine.mp3",
    stone_quarry: "mine.mp3",
    naqqareh: "naqqareh.mp3"
  };

  const IRAN_CITIES_COORDS = {
    "تهران": [35.6892, 51.3890], "مشهد": [36.2605, 59.6168], "خراسان رضوی": [36.2605, 59.6168],
    "اصفهان": [32.6546, 51.6680], "شیراز": [29.5918, 52.5837], "فارس": [29.5918, 52.5837],
    "تبریز": [38.0962, 46.2738], "آذربایجان شرقی": [38.0962, 46.2738], "اهواز": [31.3183, 48.6706],
    "خوزستان": [31.3183, 48.6706], "قم": [34.6416, 50.8746], "کرج": [35.8400, 50.9391],
    "البرز": [35.8400, 50.9391], "کرمان": [30.2839, 57.0834], "یزد": [31.8974, 54.3569],
    "رشت": [37.2808, 49.5832], "گیلان": [37.2808, 49.5832], "ساری": [36.5633, 53.0601],
    "مازندران": [36.5633, 53.0601], "ارومیه": [37.5527, 45.0761], "آذربایجان غربی": [37.5527, 45.0761],
    "کرمانشاه": [34.3142, 47.0650], "همدان": [34.7989, 48.5150], "قزوین": [36.2688, 50.0041],
    "زنجان": [36.6769, 48.4963], "سنندج": [35.3219, 46.9862], "کردستان": [35.3219, 46.9862],
    "خرم‌آباد": [33.4878, 48.3558], "لرستان": [33.4878, 48.3558], "بوشهر": [28.9234, 50.8203],
    "بندرعباس": [27.1832, 56.2666], "هرمزگان": [27.1832, 56.2666], "زاهدان": [29.4963, 60.8629],
    "سیستان و بلوچستان": [29.4963, 60.8629], "بیرجند": [32.8663, 59.2211], "خراسان جنوبی": [32.8663, 59.2211],
    "بجنورد": [37.4747, 57.3290], "خراسان شمالی": [37.4747, 57.3290], "سمنان": [35.5769, 53.3920],
    "گرگان": [36.8427, 54.4439], "گلستان": [36.8427, 54.4439], "ایلام": [33.6374, 46.4227],
    "شهرکرد": [32.3256, 50.8644], "چهارمحال و بختیاری": [32.3256, 50.8644], "یاسوج": [30.6682, 51.5880],
    "کهگیلویه و بویراحمد": [30.6682, 51.5880], "اراک": [34.0954, 49.7013], "مرکزی": [34.0954, 49.7013],
    "اردبیل": [38.2498, 48.2933]
  };

  let villageLat = 35.6892;
  let villageLon = 51.3890;

  let riverSoundEl = null;
  let rainSoundEl = null;
  let thunderSoundEl = null;
  let roosterSoundEl = null;
  let azanSoundEl = null;
  let caravanSoundEl = null;
  const buildingSoundEls = {};

  let initialized = false;
  let lastRoosterDateKey = "";
  const playedAzanKeys = {};
  let cachedVolScale = 0.8;
  let lastVolReadMs = 0;

  // وضعیت پخش فضایی کاروان‌های در حال حرکت
  let lastCaravanProximityPlayMs = 0;
  let wasNearMovingCaravan = false;
  const CARAVAN_PROXIMITY_COOLDOWN_MS = 12000;

  function getSfxScale() {
    const now = performance.now();
    if (now - lastVolReadMs < 1200) return cachedVolScale;
    lastVolReadMs = now;
    try {
      const s = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null");
      if (s && s.muted) { cachedVolScale = 0; return 0; }
      const m = s && s.masterVol != null ? Number(s.masterVol) : 85;
      const fx = s && s.sfxVol != null ? Number(s.sfxVol) : 80;
      cachedVolScale = Math.max(0, Math.min(1, (m / 100) * (fx / 100)));
    } catch (e) {
      cachedVolScale = 0.8;
    }
    return cachedVolScale;
  }

  function resolvePlayerLocation(data) {
    if (!data) return;
    if (typeof data.lat === "number" && typeof data.lon === "number") {
      villageLat = data.lat;
      villageLon = data.lon;
      return;
    }
    const locName = (data.city || data.province || data.region || data.location || "").trim();
    if (!locName) return;
    for (const key of Object.keys(IRAN_CITIES_COORDS)) {
      if (locName.includes(key) || key.includes(locName)) {
        villageLat = IRAN_CITIES_COORDS[key][0];
        villageLon = IRAN_CITIES_COORDS[key][1];
        return;
      }
    }
  }

  function computePrayerMinutesForDate(date, lat, lon) {
    const startOfYear = new Date(date.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((date - startOfYear) / 86400000);
    const tzHours = -date.getTimezoneOffset() / 60;

    const rad = Math.PI / 180;
    const deg = 180 / Math.PI;
    const B = (2 * Math.PI * (dayOfYear - 81)) / 365;
    const eqTime = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
    const decl = 23.45 * Math.sin((2 * Math.PI * (284 + dayOfYear)) / 365) * rad;
    const latRad = lat * rad;

    const dhuhrHours = 12 + tzHours - lon / 15 - eqTime / 60;

    function hourAngleForElev(elevDeg) {
      const cosH = (Math.sin(elevDeg * rad) - Math.sin(latRad) * Math.sin(decl)) / (Math.cos(latRad) * Math.cos(decl));
      if (cosH < -1 || cosH > 1) return null;
      return (Math.acos(cosH) * deg) / 15;
    }

    const fajrH = hourAngleForElev(-17.7);
    const maghribH = hourAngleForElev(-4.5);
    const toMin = h => Math.round(h * 60);

    return {
      fajr: fajrH !== null ? toMin(dhuhrHours - fajrH) : 300,
      dhuhr: toMin(dhuhrHours + 2 / 60),
      maghrib: maghribH !== null ? toMin(dhuhrHours + maghribH) : 1080
    };
  }

  function isAzanPlaying() {
    return !!(azanSoundEl && !azanSoundEl.paused && !azanSoundEl.ended);
  }

  function init() {
    if (initialized) return;

    riverSoundEl = new Audio("river.mp3");
    riverSoundEl.loop = true;
    riverSoundEl.preload = "auto";
    riverSoundEl.volume = 0;

    rainSoundEl = new Audio("rain.mp3");
    rainSoundEl.loop = true;
    rainSoundEl.preload = "auto";
    rainSoundEl.volume = 0;

    thunderSoundEl = new Audio("thunder.mp3");
    thunderSoundEl.preload = "auto";
    thunderSoundEl.volume = 0.85;

    roosterSoundEl = new Audio("rooster.mp3");
    roosterSoundEl.preload = "auto";
    roosterSoundEl.volume = 0.45;

    azanSoundEl = new Audio("azan.mp3");
    azanSoundEl.preload = "auto";
    azanSoundEl.volume = 0.72;

    caravanSoundEl = new Audio("caravan.mp3");
    caravanSoundEl.preload = "auto";
    caravanSoundEl.volume = 0;

    for (const [bType, filename] of Object.entries(BUILDING_SOUND_FILES)) {
      const el = new Audio(filename);
      el.loop = true;
      el.preload = "none";
      el.volume = 0;
      buildingSoundEls[bType] = el;
    }

    initialized = true;
  }

  function playThunder() {
    init();
    const sc = getSfxScale();
    if (sc <= 0.005) return;
    if (thunderSoundEl) {
      try {
        const el = thunderSoundEl.paused ? thunderSoundEl : thunderSoundEl.cloneNode();
        el.volume = Math.min(1, 0.92 * sc);
        el.currentTime = 0;
        el.play().catch(() => {});
      } catch (e) {}
    }
  }

  function playCaravan(volMultiplier = 1) {
    init();
    const sc = getSfxScale();
    if (caravanSoundEl && sc > 0.01) {
      const mult = Math.max(0.1, Math.min(1.2, Number(volMultiplier) || 1));
      caravanSoundEl.volume = Math.min(1, 0.78 * sc * mult);
      caravanSoundEl.currentTime = 0;
      caravanSoundEl.play().catch(() => {});
    }
  }

  function stopCaravanSoundImmediate() {
    if (!caravanSoundEl) return;
    if (!caravanSoundEl.paused) {
      caravanSoundEl.volume = 0;
      caravanSoundEl.pause();
      try { caravanSoundEl.currentTime = 0; } catch (e) {}
    } else {
      caravanSoundEl.volume = 0;
    }
  }

  /**
   * بررسی لحظه‌ای و پیوسته نزدیکی دوربین به کاروان‌های در حال حرکت
   * با دور شدن دوربین یا زوم‌اوت، صدا سریعاً کم و به‌طور کامل متوقف می‌شود
   */
  function updateCaravanProximity(dt = 0.016, opts = {}) {
    if (!initialized || !caravanSoundEl) return false;
    const sc = getSfxScale();
    if (sc <= 0.01) {
      wasNearMovingCaravan = false;
      stopCaravanSoundImmediate();
      return false;
    }

    const {
      targetX = 0,
      targetZ = 0,
      camDist = 999999,
      caravans = [],
      maxRange = 210,
      maxZoom = 780
    } = opts;

    let bestDist = Infinity;
    if (Array.isArray(caravans) && caravans.length > 0) {
      for (let i = 0; i < caravans.length; i++) {
        const c = caravans[i];
        if (!c || typeof c.x !== "number" || typeof c.z !== "number") continue;
        const d = Math.hypot(targetX - c.x, targetZ - c.z);
        if (d < bestDist) bestDist = d;
      }
    }

    const isNear = bestDist <= maxRange && camDist <= maxZoom;
    if (!isNear) {
      wasNearMovingCaravan = false;
      if (!caravanSoundEl.paused) {
        caravanSoundEl.volume = Math.max(0, caravanSoundEl.volume - dt * 2.8);
        if (caravanSoundEl.volume <= 0.015) stopCaravanSoundImmediate();
      }
      return false;
    }

    const df = Math.max(0, 1 - bestDist / Math.max(1, maxRange));
    const zf = Math.max(0, 1 - camDist / Math.max(1, maxZoom));
    const targetVol = Math.min(0.82, Math.pow(df, 0.9) * Math.pow(zf, 1.1) * 0.85 * sc);

    const nowMs = Date.now();
    const stillPlaying = !caravanSoundEl.paused && !caravanSoundEl.ended;
    const cooldownPassed = (nowMs - lastCaravanProximityPlayMs) >= CARAVAN_PROXIMITY_COOLDOWN_MS;

    if (stillPlaying) {
      caravanSoundEl.volume += (targetVol - caravanSoundEl.volume) * Math.min(1, dt * 8);
    } else if (!wasNearMovingCaravan || cooldownPassed) {
      caravanSoundEl.volume = Math.max(0.05, targetVol);
      caravanSoundEl.currentTime = 0;
      caravanSoundEl.play().catch(() => {});
      lastCaravanProximityPlayMs = nowMs;
    }

    wasNearMovingCaravan = true;
    return true;
  }

  function updateScheduledEvents(now, hasMosque) {
    if (!initialized) return;
    const sc = getSfxScale();
    if (sc <= 0.01) return;
    const dateKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;

    if (now.getHours() === 6 && now.getMinutes() <= 5 && lastRoosterDateKey !== dateKey) {
      lastRoosterDateKey = dateKey;
      if (roosterSoundEl) {
        roosterSoundEl.volume = Math.min(1, 0.45 * sc);
        roosterSoundEl.currentTime = 0;
        roosterSoundEl.play().catch(() => {});
      }
    }

    if (hasMosque && azanSoundEl) {
      const curMin = now.getHours() * 60 + now.getMinutes();
      const prayers = computePrayerMinutesForDate(now, villageLat, villageLon);
      for (const pName of ["fajr", "dhuhr", "maghrib"]) {
        const pKey = `${dateKey}-${pName}`;
        if (!playedAzanKeys[pKey] && curMin >= prayers[pName] && curMin <= prayers[pName] + 3) {
          playedAzanKeys[pKey] = true;
          azanSoundEl.volume = Math.min(1, 0.75 * sc);
          azanSoundEl.currentTime = 0;
          azanSoundEl.play().catch(() => {});
        }
      }
    }
  }

  function updateSpatial(dt, opts) {
    if (!initialized) return;
    const sc = getSfxScale();
    const {
      targetX,
      targetZ,
      camDist,
      minCamDist = 26,
      riverZAtX,
      rainIntensity = 0,
      buildings = [],
      caravans = []
    } = opts;

    if (riverSoundEl && typeof riverZAtX === "number") {
      const distToRiverZ = Math.abs(targetZ - riverZAtX);
      let targetVol = 0;
      if (sc > 0.01 && camDist < 540 && distToRiverZ < 260) {
        const zf = Math.max(0, 1 - (camDist - minCamDist) / Math.max(1, 540 - minCamDist));
        const hf = Math.max(0, 1 - distToRiverZ / 260);
        targetVol = Math.min(0.85, Math.pow(zf, 1.6) * hf * 0.85 * sc);
      }
      riverSoundEl.volume += (targetVol - riverSoundEl.volume) * Math.min(1, dt * 6);
      if (riverSoundEl.volume > 0.01 && riverSoundEl.paused) {
        riverSoundEl.play().catch(() => {});
      } else if (riverSoundEl.volume <= 0.005 && !riverSoundEl.paused) {
        riverSoundEl.pause();
      }
    }

    if (!rainSoundEl && rainIntensity > 0.02) init();
    if (rainSoundEl) {
      // صدای باران در هر دو حالت زوم نزدیک و کوچک‌نمایی کامل شنیده می‌شود
      const targetRainVol = (rainIntensity > 0.02 && sc > 0.005)
        ? Math.min(0.82, Math.max(0.18 * sc, rainIntensity * 0.72 * sc))
        : 0;
      rainSoundEl.volume += (targetRainVol - rainSoundEl.volume) * Math.min(1, dt * 3.5);
      if (rainSoundEl.volume > 0.01 && rainSoundEl.paused) {
        rainSoundEl.play().catch(() => {});
      } else if (rainSoundEl.volume <= 0.005 && !rainSoundEl.paused) {
        rainSoundEl.pause();
      }
    }

    // پخش صوت اختصاصی فقط وقتی سازه دقیقاً در مرکز تصویر و در حالت زوم باشد
    let activeType = null;
    let activeTargetVol = 0;
    const MAX_SOUND_ZOOM = 640;
    const GRID_SIZE = 36;

    if (sc > 0.01 && camDist < MAX_SOUND_ZOOM && buildings.length > 0) {
      let closest = null;
      let bestNormDist = Infinity;

      for (let i = 0; i < buildings.length; i++) {
        const b = buildings[i];
        if (!BUILDING_SOUND_FILES[b.type]) continue;
        const hw = ((b.tilesW || 3) * GRID_SIZE) * 0.5 + 16;
        const hd = ((b.tilesD || 3) * GRID_SIZE) * 0.5 + 16;
        const dx = Math.abs(targetX - b.x);
        const dz = Math.abs(targetZ - b.z);
        // فقط اگر مرکز دید دوربین دقیقاً روی خود محدوده سازه باشد
        if (dx <= hw && dz <= hd) {
          const normDist = Math.hypot(dx / Math.max(1, hw), dz / Math.max(1, hd));
          if (normDist < bestNormDist) {
            bestNormDist = normDist;
            closest = b;
          }
        }
      }

      if (closest) {
        if (!(closest.type === "mosque" && isAzanPlaying())) {
          const zf = Math.max(0, 1 - (camDist - minCamDist) / Math.max(1, MAX_SOUND_ZOOM - minCamDist));
          const hf = Math.max(0.2, 1 - bestNormDist * 0.75);
          activeType = closest.type;
          activeTargetVol = Math.min(0.85, Math.pow(zf, 1.1) * hf * 0.85 * sc);
        }
      }
    }

    for (const [bType, el] of Object.entries(buildingSoundEls)) {
      const targetVol = (bType === activeType) ? activeTargetVol : 0;
      const fadeSpeed = targetVol === 0 ? 12 : 7;
      el.volume += (targetVol - el.volume) * Math.min(1, dt * fadeSpeed);
      if (el.volume > 0.012 && el.paused) {
        el.play().catch(() => {});
      } else if (el.volume <= 0.008 && !el.paused) {
        el.volume = 0;
        el.pause();
      }
    }

    // بررسی پیوسته نزدیکی به کاروان‌های در حال حرکت (همیشه فراخوانی می‌شود تا هنگام دور شدن صدا قطع شود)
    updateCaravanProximity(dt, { targetX, targetZ, camDist, caravans });
  }

  function stopAll() {
    wasNearMovingCaravan = false;
    if (riverSoundEl) { riverSoundEl.volume = 0; riverSoundEl.pause(); }
    if (rainSoundEl) { rainSoundEl.volume = 0; rainSoundEl.pause(); }
    if (azanSoundEl) { azanSoundEl.pause(); }
    stopCaravanSoundImmediate();
    for (const el of Object.values(buildingSoundEls)) {
      el.volume = 0;
      el.pause();
    }
  }

  function setLocation(lat, lon) {
    if (typeof lat === "number" && typeof lon === "number") {
      villageLat = lat;
      villageLon = lon;
    }
  }

  return {
    init,
    setLocation,
    resolvePlayerLocation,
    playThunder,
    playCaravan,
    updateCaravanProximity,
    updateScheduledEvents,
    updateSpatial,
    stopAll
  };
})();
