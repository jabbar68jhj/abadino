/* =========================================================
   آبادینو | ماژول مستقل صداها، افق اذان و زوم اختصاصی بناها (village-audio.js)
   - مدیریت ۱۸ فایل صوتی محیط و بناها بدون تداخل
   - محاسبه نجومی اذان صبح، ظهر و مغرب به افق شهر/استان بازیکن
   - فعال شدن اذان فقط پس از ساخته شدن مسجد در آبادی
   ========================================================= */

window.ABADINO_AUDIO = (() => {
  const BUILDING_SOUND_FILES = {
    zurkhaneh: "zurkhaneh.mp3",
    mosque: "quran.mp3",
    chapar: "horse_chapar.mp3",
    sheep_fold: "sheep_fold.mp3",
    cow_barn: "cow_barn.mp3",
    pigeon_tower: "pigeon_tower.mp3",
    coop: "coop.mp3",
    darugheh: "darugheh.mp3",
    maktab: "maktab.mp3",
    chaykhaneh: "chaykhaneh.mp3",
    mine: "mine.mp3",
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
    caravanSoundEl.volume = 0.78;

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
    if (thunderSoundEl) {
      thunderSoundEl.currentTime = 0;
      thunderSoundEl.play().catch(() => {});
    }
  }

  function playCaravan() {
    init();
    if (caravanSoundEl) {
      caravanSoundEl.currentTime = 0;
      caravanSoundEl.play().catch(() => {});
    }
  }

  function updateScheduledEvents(now, hasMosque) {
    if (!initialized) return;
    const dateKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;

    // صدای نرم قوقولی در ساعت ۶ صبح
    if (now.getHours() === 6 && now.getMinutes() <= 5 && lastRoosterDateKey !== dateKey) {
      lastRoosterDateKey = dateKey;
      if (roosterSoundEl) {
        roosterSoundEl.currentTime = 0;
        roosterSoundEl.play().catch(() => {});
      }
    }

    // پخش اذان به افق شهر فقط پس از ساخته شدن مسجد
    if (hasMosque && azanSoundEl) {
      const curMin = now.getHours() * 60 + now.getMinutes();
      const prayers = computePrayerMinutesForDate(now, villageLat, villageLon);
      for (const pName of ["fajr", "dhuhr", "maghrib"]) {
        const pKey = `${dateKey}-${pName}`;
        if (!playedAzanKeys[pKey] && curMin >= prayers[pName] && curMin <= prayers[pName] + 3) {
          playedAzanKeys[pKey] = true;
          azanSoundEl.currentTime = 0;
          azanSoundEl.play().catch(() => {});
        }
      }
    }
  }

  function updateSpatial(dt, opts) {
    if (!initialized) return;
    const {
      targetX,
      targetZ,
      camDist,
      minCamDist = 26,
      riverZAtX,
      rainIntensity = 0,
      buildings = []
    } = opts;

    // صدای روان رودخانه هنگام زوم بسیار نزدیک روی رود
    if (riverSoundEl && typeof riverZAtX === "number") {
      const distToRiverZ = Math.abs(targetZ - riverZAtX);
      let targetVol = 0;
      if (camDist < 540 && distToRiverZ < 260) {
        const zf = Math.max(0, 1 - (camDist - minCamDist) / Math.max(1, 540 - minCamDist));
        const hf = Math.max(0, 1 - distToRiverZ / 260);
        targetVol = Math.min(0.85, Math.pow(zf, 1.6) * hf * 0.85);
      }
      riverSoundEl.volume += (targetVol - riverSoundEl.volume) * Math.min(1, dt * 6);
      if (riverSoundEl.volume > 0.01 && riverSoundEl.paused) {
        riverSoundEl.play().catch(() => {});
      } else if (riverSoundEl.volume <= 0.005 && !riverSoundEl.paused) {
        riverSoundEl.pause();
      }
    }

    // صدای بارش باران
    if (rainSoundEl) {
      const targetRainVol = Math.min(0.75, rainIntensity * 0.65);
      rainSoundEl.volume += (targetRainVol - rainSoundEl.volume) * Math.min(1, dt * 3);
      if (rainSoundEl.volume > 0.01 && rainSoundEl.paused) {
        rainSoundEl.play().catch(() => {});
      } else if (rainSoundEl.volume <= 0.005 && !rainSoundEl.paused) {
        rainSoundEl.pause();
      }
    }

    // قانون زوم بسیار نزدیک و اختصاصی روی تک‌بنا تا صداها با هم قاطی نشوند
    let activeType = null;
    let activeTargetVol = 0;

    if (camDist < 340 && buildings.length > 0) {
      let closest = null;
      let bestDist = Infinity;
      for (let i = 0; i < buildings.length; i++) {
        const b = buildings[i];
        if (!BUILDING_SOUND_FILES[b.type]) continue;
        const d = Math.hypot(targetX - b.x, targetZ - b.z);
        if (d < bestDist) {
          bestDist = d;
          closest = b;
        }
      }
      if (closest && bestDist < 170) {
        if (!(closest.type === "mosque" && isAzanPlaying())) {
          const zf = Math.max(0, 1 - (camDist - minCamDist) / Math.max(1, 340 - minCamDist));
          const hf = Math.max(0, 1 - bestDist / 170);
          activeType = closest.type;
          activeTargetVol = Math.min(0.8, Math.pow(zf, 1.5) * hf * 0.8);
        }
      }
    }

    for (const [bType, el] of Object.entries(buildingSoundEls)) {
      const targetVol = (bType === activeType) ? activeTargetVol : 0;
      el.volume += (targetVol - el.volume) * Math.min(1, dt * 7);
      if (el.volume > 0.01 && el.paused) {
        el.play().catch(() => {});
      } else if (el.volume <= 0.005 && !el.paused) {
        el.pause();
      }
    }
  }

  function stopAll() {
    if (riverSoundEl) { riverSoundEl.volume = 0; riverSoundEl.pause(); }
    if (rainSoundEl) { rainSoundEl.volume = 0; rainSoundEl.pause(); }
    if (azanSoundEl) { azanSoundEl.pause(); }
    if (caravanSoundEl) { caravanSoundEl.pause(); }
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
    updateScheduledEvents,
    updateSpatial,
    stopAll
  };
})();
