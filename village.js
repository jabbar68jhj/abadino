/* =========================================================
   آبادینو | موتور سه‌بعدی فوق‌باکیفیت (۳ برابر وسعت + جزئیات ۵ برابری) (village.js)
   - زمین ۴۸۰۰۰×۴۸۰۰۰ با بافت ۲۰۴۸px و سایه‌زنی پویا و شارپ در زوم نزدیک
   - منطقه مرکزی مسطح و آماده ساخت‌وساز با مرز سنگی قابل گسترش
   - اسب‌های پرجزئیات (سم، یال، دم مویی رشته‌ای)، آهو، کل و بز، و ۴ گونه ماهی
   - سیستم صوتی کامل (۱۸ صدا) با قانون زوم اختصاصی ضدتداخل و اذان به افق شهر پس از ساخت مسجد
   ========================================================= */

window.ABADINO_VILLAGE = (() => {
  let api = null;
  let playerData = null;
  let canvas = null;
  let animId = null;

  let THREE_LIB = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let terrainMesh = null;
  let waterMesh = null;
  let streamMesh = null;
  let habitableRingGroup = null;
  let sunLight = null;
  let hemiLight = null;
  let lightningLight = null;
  let rainPoints = null;
  let snowPoints = null;
  let dustPoints = null;
  let isSceneBuilt = false;

  // ---- ابعاد جدید: ۳ برابر بزرگ‌تر (مربع داخلی ۴۸۰۰۰ در ۴۸۰۰۰) ----
  const VALLEY_CENTER_X = 0;
  const VALLEY_CENTER_Z = 23700;
  const VALLEY_HALF = 24000;
  const TERRAIN_SIZE = 78000;
  const TERRAIN_SEGS = 360;

  // منطقه مرکزی آماده ساخت‌وساز (قابل گسترش توسط بازیکن)
  let habitableRadius = 2200;
  let villageBuiltRadius = 0;

  // دوربین: زوم خیلی نزدیک (26) تا دورنمایی کل دشت عظیم (115000)
  let targetX = 0;
  let targetZ = VALLEY_CENTER_Z;
  let currentLookY = 0;
  let camDist = 1400;
  let targetCamDist = 1400;
  const MIN_CAM_DIST = 26;
  const MAX_CAM_DIST = 115000;

  const PAN_MIN_X = -29500;
  const PAN_MAX_X = 29500;
  const PAN_MIN_Z = -4800;
  const PAN_MAX_Z = 52800;

  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let pinchStartDist = 0;
  let pinchStartCamDist = 1400;

  // موجودیت‌های زنده متحرک
  let wildlifeList = [];
  let birdsList = [];
  let butterfliesList = [];
  let firefliesPoints = null;

  // لیست بناهای ساخته‌شده در آبادی برای صدای اختصاصی و شرط مسجد
  // ساختار هر آیتم: { id, type, x, z }
  let villageBuildings = [];

  // وضعیت آب‌وهوا: 0 = صاف (طولانی)، 1 = ابری، 2 = بارانی، 3 = برفی
  let weatherState = 0;
  let weatherTimer = 270;
  let overcastFactor = 0;
  let rainIntensity = 0;
  let snowIntensity = 0;
  let lightningTimer = 5;
  let lightningFlash = 0;

  // جویبارهای کوهستان جنوب (۸ جویبار باریک و آبی در عرض ۴۸۰۰۰ واحدی)
  const SOUTH_STREAMS_X = [-19800, -14200, -8600, -3100, 2900, 8400, 14100, 19600];

  // مختصات جغرافیایی شهرها و استان‌های ایران برای محاسبه دقیق افق و اذان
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

  // ---- مدیریت کامل فایل‌های صوتی (۱۸ صدا) ----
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

  let riverSoundEl = null;
  let rainSoundEl = null;
  let thunderSoundEl = null;
  let roosterSoundEl = null;
  let azanSoundEl = null;
  let caravanSoundEl = null;
  const buildingSoundEls = {};

  let audioInitialized = false;
  let lastRoosterDateKey = "";
  let playedAzanKeys = {};

  // لایه ابرهای گذار هنگام ورود به آبادی
  let cloudCanvas = null;
  let cloudCtx = null;
  let cloudActive = false;
  let cloudPhase = "in";
  let cloudProgress = 0;
  let cloudPuffs = [];
  let onCloudsCoveredCallback = null;

  // ---- توابع نویز و ریاضی ----
  function hash2(x, y) {
    const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return h - Math.floor(h);
  }

  function noise2D(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy);
    const b = hash2(ix + 1, iy);
    const c = hash2(ix, iy + 1);
    const d = hash2(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  function fbm(x, y, octaves = 4) {
    let val = 0, amp = 0.5, freq = 1;
    for (let i = 0; i < octaves; i++) {
      val += amp * noise2D(x * freq, y * freq);
      freq *= 2.07;
      amp *= 0.48;
    }
    return val;
  }

  function ridgedNoise(x, y, octaves = 4) {
    let val = 0, amp = 0.55, freq = 1;
    for (let i = 0; i < octaves; i++) {
      const n = noise2D(x * freq, y * freq) * 2 - 1;
      val += amp * (1 - Math.abs(n));
      freq *= 2.13;
      amp *= 0.46;
    }
    return val;
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function riverCenterZ(x) {
    const n1 = (noise2D(x * 0.00025, 11.3) - 0.5) * 260;
    const n2 = (noise2D(x * 0.0009, 47.8) - 0.5) * 75;
    return -95 + n1 + n2;
  }

  function riverHalfWidth(x) {
    return 68 + noise2D(x * 0.0006, 5.7) * 34;
  }

  function getSouthStreamFactor(x, z) {
    const southEdgeZ = VALLEY_CENTER_Z + VALLEY_HALF;
    if (z < southEdgeZ - 1900 || z > southEdgeZ + 4800) return 0;
    let best = 0;
    for (let i = 0; i < SOUTH_STREAMS_X.length; i++) {
      const sx = SOUTH_STREAMS_X[i] + Math.sin(z * 0.0011 + i) * 240;
      const dist = Math.abs(x - sx);
      if (dist < 62) {
        const f = 1 - dist / 62;
        if (f > best) best = f;
      }
    }
    return best;
  }

  // بررسی اینکه آیا یک نقطه داخل محدوده مرکزی قابل ساخت‌وساز است یا خیر
  function isPointBuildable(x, z) {
    const d = Math.hypot(x - VALLEY_CENTER_X, z - VALLEY_CENTER_Z);
    return d <= habitableRadius - 60;
  }

  function getTerrainHeight(x, z) {
    // ناهمواری‌های طبیعی زمین بکر
    let h = (fbm(x * 0.00075, z * 0.00075, 4) - 0.5) * 28;
    h += (fbm(x * 0.0028, z * 0.0028, 2) - 0.5) * 7;

    // مسطح‌سازی نرم و طبیعی منطقه مرکزی قابل ساخت‌وساز (برای قرارگیری تمیز سازه‌ها)
    const distFromCenter = Math.hypot(x - VALLEY_CENTER_X, z - VALLEY_CENTER_Z);
    const flatBlend = 1 - smoothstep(habitableRadius * 0.85, habitableRadius * 1.35, distFromCenter);
    h = h * (1 - flatBlend * 0.92) + 2.0 * (flatBlend * 0.92);

    const northDist = (VALLEY_CENTER_Z - VALLEY_HALF) - z;
    const southDist = z - (VALLEY_CENTER_Z + VALLEY_HALF);
    const westDist = (VALLEY_CENTER_X - VALLEY_HALF) - x;
    const eastDist = x - (VALLEY_CENTER_X + VALLEY_HALF);

    let fNorth = smoothstep(-450, 3200, northDist);
    let fWest = smoothstep(-550, 2600, westDist);
    let fEast = smoothstep(-550, 2600, eastDist);

    let mNorth = smoothstep(2200, 6800, northDist);
    let mSouth = smoothstep(320, 4800, southDist);
    let mWest = smoothstep(1600, 6200, westDist);
    let mEast = smoothstep(1600, 6200, eastDist);

    const distFromPassCenter = Math.abs(z - VALLEY_CENTER_Z);
    const passOpening = smoothstep(240, 640, distFromPassCenter);
    fWest *= passOpening;
    fEast *= passOpening;
    mWest *= passOpening;
    mEast *= passOpening;

    const streamFactor = getSouthStreamFactor(x, z);
    if (streamFactor > 0.01) mSouth *= (1 - streamFactor * 0.65);

    const foothillMask = Math.max(fNorth, fWest, fEast);
    const mountainMask = Math.max(mNorth, mSouth, mWest, mEast);

    if (foothillMask > 0.001) {
      const hillWave = 0.55 + fbm(x * 0.00045, z * 0.00045, 3) * 0.95;
      h += Math.pow(foothillMask, 1.3) * 460 * hillWave;
    }

    if (mountainMask > 0.001) {
      const rangeVar = 0.68 + fbm(x * 0.00022, z * 0.00022, 3) * 1.15;
      const ridge = ridgedNoise(x * 0.00042, z * 0.00042, 4);
      const crag = fbm(x * 0.0018, z * 0.0018, 3) * 175;
      h += mountainMask * (Math.pow(ridge, 1.32) * 2300 * rangeVar + crag + 240);
    }

    if (streamFactor > 0.2) h -= Math.pow(streamFactor, 1.5) * 10;

    const rw = riverHalfWidth(x);
    const distRiver = Math.abs(z - riverCenterZ(x));
    if (distRiver < rw + 86) {
      const bankBlend = smoothstep(rw + 86, rw - 4, distRiver);
      h = h * (1 - bankBlend) + (-22) * bankBlend;
    }

    return h;
  }

  function loadThreeJS() {
    return new Promise((resolve, reject) => {
      if (window.THREE) return resolve(window.THREE);
      const s = document.createElement("script");
      s.src = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
      s.onload = () => resolve(window.THREE);
      s.onerror = () => reject(new Error("Three.js load failed"));
      document.head.appendChild(s);
    });
  }

  // ---- محاسبه نجومی دقیق اوقات شرعی (اذان صبح، ظهر، مغرب) به افق شهر بازیکن ----
  function resolvePlayerLocation(data) {
    if (!data) return;
    if (typeof data.lat === "number" && typeof data.lon === "number") {
      villageLat = data.lat;
      villageLon = data.lon;
      return;
    }
    const locName = (data.city || data.province || data.region || data.location || "").trim();
    if (locName) {
      for (const key of Object.keys(IRAN_CITIES_COORDS)) {
        if (locName.includes(key) || key.includes(locName)) {
          villageLat = IRAN_CITIES_COORDS[key][0];
          villageLon = IRAN_CITIES_COORDS[key][1];
          return;
        }
      }
    }
  }

  function computePrayerMinutesForDate(date, lat, lon) {
    const startOfYear = new Date(date.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((date - startOfYear) / 86400000);
    const tzHours = -date.getTimezoneOffset() / 60; // معمولاً +3.5 در ایران

    const rad = Math.PI / 180;
    const deg = 180 / Math.PI;
    const B = (2 * Math.PI * (dayOfYear - 81)) / 365;
    const eqTime = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B); // دقیقه
    const decl = 23.45 * Math.sin((2 * Math.PI * (284 + dayOfYear)) / 365) * rad;
    const latRad = lat * rad;

    const dhuhrHours = 12 + tzHours - lon / 15 - eqTime / 60;

    function hourAngleForElev(elevDeg) {
      const cosH = (Math.sin(elevDeg * rad) - Math.sin(latRad) * Math.sin(decl)) / (Math.cos(latRad) * Math.cos(decl));
      if (cosH < -1 || cosH > 1) return null;
      return (Math.acos(cosH) * deg) / 15;
    }

    // روش موسسه ژئوفیزیک تهران: صبح -17.7 درجه، مغرب -4.5 درجه
    const fajrH = hourAngleForElev(-17.7);
    const maghribH = hourAngleForElev(-4.5);

    const toMin = h => Math.round(h * 60);
    return {
      fajr: fajrH !== null ? toMin(dhuhrHours - fajrH) : 300,
      dhuhr: toMin(dhuhrHours + 2 / 60),
      maghrib: maghribH !== null ? toMin(dhuhrHours + maghribH) : 1080
    };
  }

  function hasMosqueBuilt() {
    return villageBuildings.some(b => b.type === "mosque");
  }

  function isAzanPlaying() {
    return !!(azanSoundEl && !azanSoundEl.paused && !azanSoundEl.ended);
  }

  // ---- مدیریت کامل صداهای محیط و صداهای اختصاصی بناها ----
  function initEnvironmentAudio() {
    if (!audioInitialized) {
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

      audioInitialized = true;
    }
  }

  function playCaravanSound() {
    initEnvironmentAudio();
    if (caravanSoundEl) {
      caravanSoundEl.currentTime = 0;
      caravanSoundEl.play().catch(() => {});
    }
  }

  function updateSpatialAudio(dt) {
    if (!audioInitialized) return;

    // ۱. صدای رودخانه فقط هنگام زوم بسیار نزدیک و اختصاصی روی رودخانه شمال
    if (riverSoundEl) {
      const distToRiverZ = Math.abs(targetZ - riverCenterZ(targetX));
      let targetVol = 0;
      if (camDist < 540 && distToRiverZ < 240) {
        const zf = Math.max(0, 1 - (camDist - MIN_CAM_DIST) / 514);
        const hf = Math.max(0, 1 - distToRiverZ / 240);
        targetVol = Math.min(0.85, Math.pow(zf, 1.6) * hf * 0.85);
      }
      riverSoundEl.volume += (targetVol - riverSoundEl.volume) * Math.min(1, dt * 6);
      if (riverSoundEl.volume > 0.01 && riverSoundEl.paused) {
        riverSoundEl.play().catch(() => {});
      } else if (riverSoundEl.volume <= 0.005 && !riverSoundEl.paused) {
        riverSoundEl.pause();
      }
    }

    // ۲. قانون «زوم بسیار نزدیک و اختصاصی روی تک‌بنا» برای جلوگیری از قاطی شدن صداها
    // فقط نزدیک‌ترین بنا در شعاع بسیار کوچک (فقط وقتی همان بنا در کادر دوربین است) مجاز به پخش صداست
    let activeType = null;
    let activeTargetVol = 0;

    if (camDist < 340 && villageBuildings.length > 0) {
      let closest = null;
      let bestDist = Infinity;
      for (let i = 0; i < villageBuildings.length; i++) {
        const b = villageBuildings[i];
        if (!BUILDING_SOUND_FILES[b.type]) continue;
        const d = Math.hypot(targetX - b.x, targetZ - b.z);
        if (d < bestDist) {
          bestDist = d;
          closest = b;
        }
      }
      if (closest && bestDist < 170) {
        // اگر مسجد است و اذان در حال پخش است، صدای قرآن پخش نشود تا تداخل نکند
        if (!(closest.type === "mosque" && isAzanPlaying())) {
          const zf = Math.max(0, 1 - (camDist - MIN_CAM_DIST) / 314);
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

  function stopEnvironmentAudio() {
    if (riverSoundEl) { riverSoundEl.volume = 0; riverSoundEl.pause(); }
    if (rainSoundEl) { rainSoundEl.volume = 0; rainSoundEl.pause(); }
    if (azanSoundEl) { azanSoundEl.pause(); }
    if (caravanSoundEl) { caravanSoundEl.pause(); }
    for (const el of Object.values(buildingSoundEls)) {
      el.volume = 0;
      el.pause();
    }
  }

  // حذف دکمه برگشت و نام آبادی + قطب‌نمای سه‌بعدی «شمال» کنار دکمه‌های زوم
  function setupVillageHUD() {
    const backBtn = document.getElementById("btn-village-back");
    if (backBtn && backBtn.parentElement) {
      backBtn.parentElement.style.display = "none";
    }

    const oldCompass = document.getElementById("village-north-compass");
    if (oldCompass) oldCompass.remove();

    const zoomInBtn = document.getElementById("btn-village-zoom-in");
    if (!zoomInBtn || !zoomInBtn.parentElement) return;

    const compassBtn = document.createElement("button");
    compassBtn.id = "village-north-compass";
    compassBtn.className = "map-ctrl-btn";
    compassBtn.title = "جهت شمال و رودخانه";
    compassBtn.style.cssText =
      "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:4px 0;line-height:1;";
    compassBtn.innerHTML =
      '<svg width="11" height="11" viewBox="0 0 24 24">' +
      '<polygon points="12,2 20,20 12,15 4,20" fill="#f5b942"/>' +
      '</svg>' +
      '<span style="font-family:Vazirmatn,sans-serif;font-size:10px;font-weight:800;color:#fff6c4;">شمال</span>';

    compassBtn.addEventListener("click", () => {
      initEnvironmentAudio();
      targetX = 0;
      targetZ = -95;
      targetCamDist = 380;
      if (api && api.playChime) api.playChime(587.33, 0.08);
    });

    zoomInBtn.parentElement.insertBefore(compassBtn, zoomInBtn);
  }

  // ---- بافت فوق‌باکیفیت ۲۰۴۸×۲۰۴۸ زمین با ریزجزئیات شن، سنگ‌ریزه و برجستگی واقعی ----
  function createUltraResDesertTextures(THREE, maxAniso) {
    const size = 2048;
    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = colorCanvas.height = size;
    const cg = colorCanvas.getContext("2d");

    const bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = bumpCanvas.height = size;
    const bg = bumpCanvas.getContext("2d");

    cg.fillStyle = "#e2c384";
    cg.fillRect(0, 0, size, size);
    bg.fillStyle = "#808080";
    bg.fillRect(0, 0, size, size);

    // شیارهای ریز بادی روی خاک و شن
    for (let y = 0; y < size; y += 12) {
      const alpha = 0.04 + (y % 24 === 0 ? 0.04 : 0);
      cg.strokeStyle = `rgba(155, 110, 44, ${alpha})`;
      cg.lineWidth = 4;
      cg.beginPath();
      for (let x = 0; x <= size; x += 32) {
        const wy = y + Math.sin(x * 0.015 + y * 0.025) * 4.5;
        if (x === 0) cg.moveTo(x, wy); else cg.lineTo(x, wy);
      }
      cg.stroke();

      bg.strokeStyle = "rgba(220, 220, 220, 0.28)";
      bg.lineWidth = 4;
      bg.beginPath();
      for (let x = 0; x <= size; x += 32) {
        const wy = y + Math.sin(x * 0.015 + y * 0.025) * 4.5;
        if (x === 0) bg.moveTo(x, wy); else bg.lineTo(x, wy);
      }
      bg.stroke();
    }

    // دانه‌بندی ریز خاک و سنگ‌ریزه‌های واضح در زوم نزدیک
    for (let i = 0; i < 110000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 1 + Math.random() * 2.2;
      const bright = Math.random() > 0.48;
      cg.fillStyle = bright ? "rgba(255, 249, 230, 0.26)" : "rgba(118, 78, 28, 0.25)";
      cg.fillRect(x, y, r, r);
      bg.fillStyle = bright ? "rgba(242, 242, 242, 0.42)" : "rgba(50, 50, 50, 0.42)";
      bg.fillRect(x, y, r, r);
    }

    // سنگ‌ریزه‌های درشت‌تر طبیعی
    for (let i = 0; i < 4200; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const rx = 2.5 + Math.random() * 4.5;
      const ry = 1.8 + Math.random() * 3.2;
      cg.fillStyle = Math.random() > 0.5 ? "rgba(135, 112, 82, 0.35)" : "rgba(182, 160, 124, 0.35)";
      cg.beginPath();
      cg.ellipse(x, y, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
      cg.fill();

      bg.fillStyle = "rgba(250, 250, 250, 0.55)";
      bg.beginPath();
      bg.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      bg.fill();
    }

    const mapTex = new THREE.CanvasTexture(colorCanvas);
    mapTex.wrapS = mapTex.wrapT = THREE.RepeatWrapping;
    mapTex.repeat.set(760, 760);
    mapTex.anisotropy = maxAniso;

    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(760, 760);
    bumpTex.anisotropy = maxAniso;

    return { mapTex, bumpTex };
  }

  function createWaterFlowTexture(THREE, maxAniso, repeatX = 480) {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 512;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, "rgba(72, 190, 218, 0.82)");
    grad.addColorStop(0.2, "rgba(24, 138, 174, 0.90)");
    grad.addColorStop(0.5, "rgba(12, 98, 132, 0.95)");
    grad.addColorStop(0.8, "rgba(24, 138, 174, 0.90)");
    grad.addColorStop(1, "rgba(72, 190, 218, 0.82)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 512);

    // موجک‌ها و کف‌های ظریف جریان آب
    for (let i = 0; i < 380; i++) {
      const x = Math.random() * 940;
      const y = Math.random() * 500;
      const len = 35 + Math.random() * 95;
      g.fillStyle = Math.random() > 0.35 ? "rgba(210, 246, 255, 0.48)" : "rgba(255, 255, 255, 0.36)";
      g.fillRect(x, y, len, 3.2);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, 1.5);
    tex.anisotropy = maxAniso;
    return tex;
  }

  function createFoliageTexture(THREE, baseHex, lightHex, darkHex) {
    const size = 512;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    g.fillStyle = darkHex;
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 3600; i++) {
      const lx = Math.random() * size;
      const ly = Math.random() * size;
      const rx = 4.2 + Math.random() * 5.2;
      const ry = 2.0 + Math.random() * 2.8;
      const ang = Math.random() * Math.PI;
      const rPick = Math.random();
      g.fillStyle = rPick > 0.62 ? lightHex : (rPick > 0.25 ? baseHex : darkHex);
      g.save();
      g.translate(lx, ly);
      g.rotate(ang);
      g.beginPath();
      g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }

  function createSnowflakeTexture(THREE) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(32, 32, 3, 32, 32, 28);
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(0.45, "rgba(245, 250, 255, 0.85)");
    grad.addColorStop(0.75, "rgba(225, 240, 255, 0.35)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  function createRaindropTexture(THREE) {
    const c = document.createElement("canvas");
    c.width = 16; c.height = 64;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(8, 0, 8, 64);
    grad.addColorStop(0, "rgba(200, 235, 255, 0)");
    grad.addColorStop(0.5, "rgba(210, 240, 255, 0.85)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0.2)");
    g.fillStyle = grad;
    g.fillRect(6, 0, 4, 64);
    return new THREE.CanvasTexture(c);
  }

  function createSoftDotTexture(THREE, innerColor) {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(16, 16, 1, 16, 16, 15);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  }

  // ---- ساخت نشانگر مرزی منطقه مرکزی آماده ساخت‌وساز (سنگ‌چین و ستونک‌های مرزی اصیل) ----
  function buildHabitableBoundaryMarkers(THREE) {
    if (habitableRingGroup) {
      scene.remove(habitableRingGroup);
    }
    habitableRingGroup = new THREE.Group();

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xb09a78, roughness: 0.9 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x6b4728, roughness: 0.88 });
    const flagMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.6, side: THREE.DoubleSide });

    const markerCount = 64;
    for (let i = 0; i < markerCount; i++) {
      const ang = (i / markerCount) * Math.PI * 2;
      const mx = VALLEY_CENTER_X + Math.cos(ang) * habitableRadius;
      const mz = VALLEY_CENTER_Z + Math.sin(ang) * habitableRadius;
      const my = getTerrainHeight(mx, mz);

      const cairn = new THREE.Mesh(new THREE.DodecahedronGeometry(12, 0), stoneMat);
      cairn.scale.set(1.3, 0.65, 1.1);
      cairn.position.set(mx, my + 4, mz);
      cairn.castShadow = true;
      cairn.receiveShadow = true;
      habitableRingGroup.add(cairn);

      // هر ۸ سنگ یک تیرک مرزی چوبی با پرچمک طلایی کوچک
      if (i % 8 === 0) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.5, 42, 7), postMat);
        post.position.set(mx, my + 22, mz);
        post.castShadow = true;
        habitableRingGroup.add(post);

        const flag = new THREE.Mesh(new THREE.PlaneGeometry(18, 10), flagMat);
        flag.position.set(mx + 9, my + 37, mz);
        habitableRingGroup.add(flag);
      }
    }

    // حلقه ظریف خاکی-طلایی روی زمین برای تشخیص دقیق قلمرو ساخت‌وساز
    const ringGeo = new THREE.RingGeometry(habitableRadius - 12, habitableRadius + 12, 128);
    ringGeo.rotateX(-Math.PI * 0.5);
    const ringMesh = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({ color: 0xeab308, transparent: true, opacity: 0.24, side: THREE.DoubleSide })
    );
    ringMesh.position.set(VALLEY_CENTER_X, 3.6, VALLEY_CENTER_Z);
    habitableRingGroup.add(ringMesh);

    scene.add(habitableRingGroup);
  }

  function buildSouthForestAndStreams(THREE, maxAniso) {
    const southEdgeZ = VALLEY_CENTER_Z + VALLEY_HALF;

    // جویبارهای باریک و آبی در کوه‌های جنوب منتهی به جنگل
    const streamPositions = [];
    const streamUvs = [];
    SOUTH_STREAMS_X.forEach((baseX, sIdx) => {
      const zStart = southEdgeZ - 1700;
      const zEnd = southEdgeZ + 4400;
      const steps = 80;
      for (let i = 0; i < steps; i++) {
        const t1 = i / steps;
        const t2 = (i + 1) / steps;
        const z1 = zStart + (zEnd - zStart) * t1;
        const z2 = zStart + (zEnd - zStart) * t2;
        const x1 = baseX + Math.sin(z1 * 0.0011 + sIdx) * 240;
        const x2 = baseX + Math.sin(z2 * 0.0011 + sIdx) * 240;
        const y1 = getTerrainHeight(x1, z1) + 4.2;
        const y2 = getTerrainHeight(x2, z2) + 4.2;
        const w = 12;
        streamPositions.push(
          x1 - w, y1, z1,  x1 + w, y1, z1,  x2 - w, y2, z2,
          x1 + w, y1, z1,  x2 + w, y2, z2,  x2 - w, y2, z2
        );
        streamUvs.push(0, t1 * 36, 1, t1 * 36, 0, t2 * 36, 1, t1 * 36, 1, t2 * 36, 0, t2 * 36);
      }
    });
    const streamGeo = new THREE.BufferGeometry();
    streamGeo.setAttribute("position", new THREE.Float32BufferAttribute(streamPositions, 3));
    streamGeo.setAttribute("uv", new THREE.Float32BufferAttribute(streamUvs, 2));
    streamGeo.computeVertexNormals();
    const streamTex = createWaterFlowTexture(THREE, maxAniso, 1);
    streamTex.repeat.set(1, 1);
    streamMesh = new THREE.Mesh(
      streamGeo,
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        map: streamTex,
        roughness: 0.12,
        metalness: 0.25,
        transparent: true,
        opacity: 0.94
      })
    );
    scene.add(streamMesh);

    const trunkGeo = new THREE.CylinderGeometry(3.2, 6.8, 38, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x593a20, roughness: 0.95 });
    const canopyGeo = new THREE.IcosahedronGeometry(28, 2);
    const dummy = new THREE.Object3D();

    const oakCount = 1500;
    const oakLeafMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#376e26", "#589c3b", "#1e4214"), roughness: 0.82 });
    const oakTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, oakCount);
    const oakC1 = new THREE.InstancedMesh(canopyGeo, oakLeafMat, oakCount);
    const oakC2 = new THREE.InstancedMesh(canopyGeo, oakLeafMat, oakCount);
    const oakC3 = new THREE.InstancedMesh(canopyGeo, oakLeafMat, oakCount);
    oakTrunks.castShadow = oakC1.castShadow = oakC2.castShadow = true;

    for (let i = 0; i < oakCount; i++) {
      const tx = -VALLEY_HALF + 300 + Math.random() * (VALLEY_HALF * 2 - 600);
      const tz = southEdgeZ - 1750 + Math.random() * 2100;
      const ty = getTerrainHeight(tx, tz);
      const sc = 0.85 + Math.random() * 1.3;
      const rot = Math.random() * Math.PI * 2;

      dummy.position.set(tx, ty + 18 * sc, tz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      oakTrunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 48 * sc, tz);
      dummy.scale.set(sc * 1.12, sc * 0.88, sc * 1.05);
      dummy.updateMatrix();
      oakC1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx + Math.cos(rot) * 15 * sc, ty + 39 * sc, tz + Math.sin(rot) * 15 * sc);
      dummy.scale.set(sc * 0.78, sc * 0.68, sc * 0.78);
      dummy.updateMatrix();
      oakC2.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx - Math.cos(rot) * 14 * sc, ty + 41 * sc, tz - Math.sin(rot) * 14 * sc);
      dummy.scale.set(sc * 0.72, sc * 0.65, sc * 0.72);
      dummy.updateMatrix();
      oakC3.setMatrixAt(i, dummy.matrix);
    }
    [oakTrunks, oakC1, oakC2, oakC3].forEach(m => { m.instanceMatrix.needsUpdate = true; scene.add(m); });

    const cypressCount = 1300;
    const cyLeafMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#265423", "#3d7a36", "#143312"), roughness: 0.84 });
    const cyTierGeo = new THREE.DodecahedronGeometry(20, 1);
    const cyTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, cypressCount);
    const cyT1 = new THREE.InstancedMesh(cyTierGeo, cyLeafMat, cypressCount);
    const cyT2 = new THREE.InstancedMesh(cyTierGeo, cyLeafMat, cypressCount);
    const cyT3 = new THREE.InstancedMesh(cyTierGeo, cyLeafMat, cypressCount);
    cyTrunks.castShadow = cyT1.castShadow = true;

    for (let i = 0; i < cypressCount; i++) {
      const tx = -VALLEY_HALF + 300 + Math.random() * (VALLEY_HALF * 2 - 600);
      const tz = southEdgeZ - 1650 + Math.random() * 2000;
      const ty = getTerrainHeight(tx, tz);
      const sc = 0.9 + Math.random() * 1.35;
      dummy.position.set(tx, ty + 20 * sc, tz);
      dummy.rotation.set(0, Math.random() * 6, 0);
      dummy.scale.set(sc * 0.85, sc * 1.25, sc * 0.85);
      dummy.updateMatrix();
      cyTrunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 44 * sc, tz);
      dummy.scale.set(sc * 1.15, sc * 1.1, sc * 1.15);
      dummy.updateMatrix();
      cyT1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 66 * sc, tz);
      dummy.scale.set(sc * 0.88, sc * 1.15, sc * 0.88);
      dummy.updateMatrix();
      cyT2.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 86 * sc, tz);
      dummy.scale.set(sc * 0.56, sc * 1.1, sc * 0.56);
      dummy.updateMatrix();
      cyT3.setMatrixAt(i, dummy.matrix);
    }
    [cyTrunks, cyT1, cyT2, cyT3].forEach(m => { m.instanceMatrix.needsUpdate = true; scene.add(m); });

    // محراب سنگی رازآلود و کرم‌های شب‌تاب در عمق جنگل جنوب
    const shrineX = -2400;
    const shrineZ = southEdgeZ - 520;
    const shrineGrp = new THREE.Group();
    shrineGrp.position.set(shrineX, getTerrainHeight(shrineX, shrineZ), shrineZ);
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 });
    const runeMat = new THREE.MeshBasicMaterial({ color: 0x2dd4bf });
    const baseStone = new THREE.Mesh(new THREE.CylinderGeometry(36, 44, 10, 8), stoneMat);
    baseStone.position.y = 5;
    shrineGrp.add(baseStone);
    for (let p = 0; p < 5; p++) {
      const ang = (p / 5) * Math.PI * 2;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(8, 34 + (p % 2) * 10, 8), stoneMat);
      pillar.position.set(Math.cos(ang) * 26, 20, Math.sin(ang) * 26);
      pillar.rotation.z = (p - 2) * 0.06;
      shrineGrp.add(pillar);
    }
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(9, 0), runeMat);
    crystal.position.y = 28;
    shrineGrp.add(crystal);
    scene.add(shrineGrp);

    const ffGeo = new THREE.BufferGeometry();
    const ffCount = 500;
    const ffPos = new Float32Array(ffCount * 3);
    for (let i = 0; i < ffCount; i++) {
      const fx = -VALLEY_HALF + 600 + Math.random() * (VALLEY_HALF * 2 - 1200);
      const fz = southEdgeZ - 1500 + Math.random() * 1800;
      ffPos[i * 3] = fx;
      ffPos[i * 3 + 1] = getTerrainHeight(fx, fz) + 14 + Math.random() * 60;
      ffPos[i * 3 + 2] = fz;
    }
    ffGeo.setAttribute("position", new THREE.BufferAttribute(ffPos, 3));
    firefliesPoints = new THREE.Points(
      ffGeo,
      new THREE.PointsMaterial({
        map: createSoftDotTexture(THREE, "rgba(254, 240, 138, 1)"),
        size: 18,
        transparent: true,
        opacity: 0.9,
        depthWrite: false
      })
    );
    scene.add(firefliesPoints);
  }

  function buildDesertDetails(THREE) {
    const dummy = new THREE.Object3D();

    // بوته‌ها و خارهای صحرایی فقط بیرون از محدوده صافِ ساخت‌وساز مرکزی
    const scrubCount = 3200;
    const bushes = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(4.5, 1), new THREE.MeshStandardMaterial({ color: 0x8a7640, roughness: 0.95 }), scrubCount);
    const thorns = new THREE.InstancedMesh(new THREE.ConeGeometry(1.7, 9, 5), new THREE.MeshStandardMaterial({ color: 0x6e5e33, roughness: 0.95 }), scrubCount);
    let placed = 0;
    for (let i = 0; i < scrubCount * 2 && placed < scrubCount; i++) {
      const bx = (Math.random() - 0.5) * (VALLEY_HALF * 1.94);
      const bz = 260 + Math.random() * (VALLEY_HALF * 1.88);
      if (Math.hypot(bx - VALLEY_CENTER_X, bz - VALLEY_CENTER_Z) < habitableRadius + 80) continue;
      const by = getTerrainHeight(bx, bz);
      const sc = 0.7 + Math.random() * 1.35;
      dummy.position.set(bx, by + 1.8 * sc, bz);
      dummy.rotation.set(0, Math.random() * 6, 0);
      dummy.scale.set(sc * 1.25, sc * 0.65, sc);
      dummy.updateMatrix();
      bushes.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(bx + 2.5, by + 3.4 * sc, bz - 1.5);
      dummy.rotation.set(0.2, Math.random() * 6, -0.15);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      thorns.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    bushes.count = thorns.count = placed;
    bushes.instanceMatrix.needsUpdate = thorns.instanceMatrix.needsUpdate = true;
    scene.add(bushes, thorns);

    // نیزارهای پرپشت حاشیه رودخانه شمال
    const reedCoords = [];
    for (let x = -VALLEY_HALF + 300; x <= VALLEY_HALF - 300; x += 72) {
      const rz = riverCenterZ(x);
      const rw = riverHalfWidth(x);
      [-1, 1].forEach(side => {
        if (Math.random() < 0.35) return;
        const rx = x + (Math.random() - 0.5) * 32;
        const rzPos = rz + side * (rw + 8 + Math.random() * 20);
        const ry = getTerrainHeight(rx, rzPos);
        if (ry > -6 && ry < 18) reedCoords.push({ rx, ry, rz: rzPos, sc: 0.9 + Math.random() * 0.9 });
      });
    }
    if (reedCoords.length > 0) {
      const reedGeo = new THREE.CylinderGeometry(0.55, 0.9, 20, 6);
      const reedMat = new THREE.MeshStandardMaterial({ color: 0x587d30, roughness: 0.86 });
      const reeds = new THREE.InstancedMesh(reedGeo, reedMat, reedCoords.length);
      reedCoords.forEach((r, idx) => {
        dummy.position.set(r.rx, r.ry + 9 * r.sc, r.rz);
        dummy.rotation.set((Math.random() - 0.5) * 0.22, Math.random() * 6, (Math.random() - 0.5) * 0.22);
        dummy.scale.set(r.sc, r.sc, r.sc);
        dummy.updateMatrix();
        reeds.setMatrixAt(idx, dummy.matrix);
      });
      reeds.instanceMatrix.needsUpdate = true;
      scene.add(reeds);
    }

    // صخره‌ها و تخته‌سنگ‌های پراکنده در دشت بکر و دامنه‌ها
    const rockCount = 1100;
    const rockGeo = new THREE.DodecahedronGeometry(12, 1);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x847461, roughness: 0.95 });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    let rPlaced = 0;
    for (let i = 0; i < rockCount * 2 && rPlaced < rockCount; i++) {
      const rx = (Math.random() - 0.5) * 48000;
      const rz = (i % 3 === 0)
        ? (-500 - Math.random() * 2800)
        : (350 + Math.random() * 46500);
      if (Math.hypot(rx - VALLEY_CENTER_X, rz - VALLEY_CENTER_Z) < habitableRadius + 160) continue;
      const ry = getTerrainHeight(rx, rz);
      const sc = 0.8 + Math.random() * 2.4;
      dummy.position.set(rx, ry + sc * 2.4, rz);
      dummy.rotation.set(Math.random() * 3, Math.random() * 6, Math.random() * 3);
      dummy.scale.set(sc * 1.35, sc * 0.72, sc);
      dummy.updateMatrix();
      rocks.setMatrixAt(rPlaced, dummy.matrix);
      rPlaced++;
    }
    rocks.count = rPlaced;
    rocks.instanceMatrix.needsUpdate = true;
    scene.add(rocks);
  }

  // ---- حیات‌وحش فوق‌دقیق: اسب‌های پرجزئیات (سم، یال و دم مویی رشته‌ای)، آهو، کل و بز و ۴ گونه ماهی ----
  function buildWildlifeAndBirds(THREE) {
    wildlifeList = [];
    birdsList = [];
    butterfliesList = [];

    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const eyePupilMat = new THREE.MeshBasicMaterial({ color: 0x0f0f0f });
    const hoofMat = new THREE.MeshStandardMaterial({ color: 0x1c1714, roughness: 0.35, metalness: 0.1 });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0x261d18, roughness: 0.45 });

    // ۱. ۱۲۰ ماهی در ۴ گونه واقعی داخل رودخانه شمال
    const fishSpecies = [
      // قزل‌آلای خال‌قرمز
      { name: "trout", body: 0x6b8e78, belly: 0xdbe7df, fin: 0xd97706, spot: 0xdc2626, scale: [0.58, 0.85, 2.35] },
      // کپور طلایی
      { name: "carp", body: 0xf59e0b, belly: 0xfef3c7, fin: 0xea580c, spot: 0xb45309, scale: [0.75, 1.05, 2.15] },
      // ماهی سفید رودخانه‌ای
      { name: "whitefish", body: 0x94a3b8, belly: 0xf1f5f9, fin: 0x38bdf8, spot: 0x64748b, scale: [0.52, 0.82, 2.45] },
      // زردپر ایرانی
      { name: "shirbot", body: 0x787148, belly: 0xe7e5d0, fin: 0xfacc15, spot: 0x4d492c, scale: [0.64, 0.92, 2.3] }
    ];

    const baseFishGeo = new THREE.SphereGeometry(1.6, 16, 12);
    const finTriGeo = new THREE.ConeGeometry(0.95, 2.1, 4);

    for (let i = 0; i < 120; i++) {
      const sp = fishSpecies[i % fishSpecies.length];
      const fGrp = new THREE.Group();

      const bodyMat = new THREE.MeshStandardMaterial({ color: sp.body, roughness: 0.18, metalness: 0.55 });
      const bellyMat = new THREE.MeshStandardMaterial({ color: sp.belly, roughness: 0.25, metalness: 0.35 });
      const finMat = new THREE.MeshStandardMaterial({ color: sp.fin, roughness: 0.3, metalness: 0.2, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
      const spotMat = new THREE.MeshBasicMaterial({ color: sp.spot });

      const body = new THREE.Mesh(baseFishGeo, bodyMat);
      body.scale.set(sp.scale[0], sp.scale[1], sp.scale[2]);
      fGrp.add(body);

      // شکم روشن‌تر
      const belly = new THREE.Mesh(baseFishGeo, bellyMat);
      belly.scale.set(sp.scale[0] * 0.86, sp.scale[1] * 0.55, sp.scale[2] * 0.88);
      belly.position.set(0, -0.45, 0.1);
      fGrp.add(belly);

      // خال‌های رنگی روی بدنه (به‌ویژه در قزل‌آلا و کپور)
      for (let s = 0; s < 4; s++) {
        [-1, 1].forEach(side => {
          const spot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 6, 6), spotMat);
          spot.position.set(side * sp.scale[0] * 1.48, 0.2 + (s % 2) * 0.35, -1.2 + s * 0.9);
          fGrp.add(spot);
        });
      }

      // باله پشتی
      const dorsal = new THREE.Mesh(finTriGeo, finMat);
      dorsal.scale.set(0.2, 1.1, 1.3);
      dorsal.position.set(0, 1.45, -0.2);
      dorsal.rotation.x = -0.55;
      fGrp.add(dorsal);

      // باله‌های سینه‌ای چپ و راست
      [-1, 1].forEach(side => {
        const pec = new THREE.Mesh(finTriGeo, finMat);
        pec.scale.set(0.18, 0.85, 0.75);
        pec.position.set(side * 0.95, -0.45, 0.85);
        pec.rotation.z = side * 0.95;
        pec.rotation.x = -0.5;
        fGrp.add(pec);
      });

      // دم دوشاخه متحرک
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0, -sp.scale[2] * 1.45);
      [-1, 1].forEach(up => {
        const lobe = new THREE.Mesh(finTriGeo, finMat);
        lobe.scale.set(0.16, 1.15, 0.85);
        lobe.position.set(0, up * 0.52, -0.85);
        lobe.rotation.x = up > 0 ? -1.15 : -2.0;
        tailPivot.add(lobe);
      });
      fGrp.add(tailPivot);

      // چشم‌های واضح
      [-0.72, 0.72].forEach(ex => {
        const ew = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), eyeWhiteMat);
        ew.position.set(ex, 0.35, 2.35);
        const ep = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 8), eyePupilMat);
        ep.position.set(ex * 1.12, 0.35, 2.52);
        fGrp.add(ew, ep);
      });

      const x = (Math.random() - 0.5) * 44000;
      const z = riverCenterZ(x) + (Math.random() - 0.5) * 58;
      fGrp.position.set(x, -7.2 + Math.random() * 2.2, z);
      fGrp.scale.setScalar(1.35 + Math.random() * 0.65);
      scene.add(fGrp);

      wildlifeList.push({
        type: "fish", mesh: fGrp, tailPivot,
        speed: 14 + Math.random() * 18, dir: Math.random() > 0.5 ? 1 : -1, phase: Math.random() * 10
      });
    }

    // ۲. اسب‌های فوق‌دقیق با سم، مفاصل پا، یال لایه‌لایه و دم مویی رشته‌ای
    function createDetailedHorse(coat) {
      const g = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: coat.body, roughness: 0.68 });
      const maneMat = new THREE.MeshStandardMaterial({ color: coat.mane, roughness: 0.92 });
      const sockMat = new THREE.MeshStandardMaterial({ color: coat.sock || coat.mane, roughness: 0.8 });

      // سینه، تنه و کپل عضلانی
      const chest = new THREE.Mesh(new THREE.SphereGeometry(2.75, 16, 12), bodyMat);
      chest.scale.set(0.86, 0.95, 1.15);
      chest.position.set(0, 6.8, 2.6);
      chest.castShadow = true;
      g.add(chest);

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.55, 5.6, 16), bodyMat);
      barrel.rotation.x = Math.PI * 0.5;
      barrel.scale.set(0.88, 1, 0.96);
      barrel.position.set(0, 6.6, 0);
      barrel.castShadow = true;
      g.add(barrel);

      const croup = new THREE.Mesh(new THREE.SphereGeometry(2.8, 16, 12), bodyMat);
      croup.scale.set(0.88, 0.96, 1.2);
      croup.position.set(0, 6.85, -2.8);
      croup.castShadow = true;
      g.add(croup);

      // گردن قوس‌دار و کشیده
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 2.05, 4.9, 14), bodyMat);
      neck.position.set(0, 9.2, 4.4);
      neck.rotation.x = 0.54;
      neck.castShadow = true;
      g.add(neck);

      // یال پرپشت با رشته‌های لایه‌لایه روی گردن + کاکل پیشانی
      for (let m = 0; m < 7; m++) {
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.85, 6), maneMat);
        const t = m / 6;
        tuft.position.set(0.18 * (m % 2 === 0 ? 1 : -1), 11.1 - t * 2.9, 5.2 - t * 2.5);
        tuft.rotation.x = -0.85;
        tuft.rotation.z = (m % 2 === 0 ? -0.35 : 0.35);
        g.add(tuft);
      }
      const forelock = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.35, 6), maneMat);
      forelock.position.set(0, 11.4, 6.45);
      forelock.rotation.x = 0.75;
      g.add(forelock);

      // سر، فک، پوزه و منخرین
      const cranium = new THREE.Mesh(new THREE.SphereGeometry(1.45, 14, 12), bodyMat);
      cranium.scale.set(0.85, 0.95, 1.1);
      cranium.position.set(0, 11.1, 6.0);
      g.add(cranium);

      const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 1.15, 2.8, 12), bodyMat);
      muzzle.rotation.x = Math.PI * 0.55;
      muzzle.position.set(0, 10.35, 7.85);
      g.add(muzzle);

      const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 10), noseMat);
      noseTip.scale.set(0.95, 0.85, 0.8);
      noseTip.position.set(0, 10.1, 9.1);
      g.add(noseTip);

      // چشم‌ها و گوش‌های تیز
      [-0.95, 0.95].forEach(ex => {
        const ew = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), eyeWhiteMat);
        ew.position.set(ex, 11.2, 6.95);
        const ep = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), eyePupilMat);
        ep.position.set(ex * 1.07, 11.22, 7.15);
        g.add(ew, ep);

        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.45, 8), bodyMat);
        ear.position.set(ex * 0.95, 12.55, 5.75);
        ear.rotation.z = -Math.sign(ex) * 0.22;
        ear.rotation.x = 0.2;
        g.add(ear);
      });

      // دم مویی واقعی متشکل از رشته‌های جداگانه مو که هنگام راه رفتن تکان می‌خورد
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 7.5, -5.4);

      const tailDock = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.4, 8), maneMat);
      tailDock.position.set(0, -0.45, -0.45);
      tailDock.rotation.x = 0.65;
      tailPivot.add(tailDock);

      // ۱۱ رشته بلند و نازک مو برای دم پرپشت و طبیعی اسب
      for (let s = 0; s < 11; s++) {
        const angle = (s / 11) * Math.PI * 2;
        const spread = s === 0 ? 0 : 0.34;
        const len = 4.2 + (s % 3) * 0.65;
        const strand = new THREE.Mesh(new THREE.ConeGeometry(0.22, len, 6), maneMat);
        strand.rotation.x = Math.PI + 0.14 + (s % 2) * 0.08;
        strand.rotation.z = Math.cos(angle) * 0.1;
        strand.position.set(Math.cos(angle) * spread, -0.95 - len * 0.42, -0.85 - Math.sin(angle) * spread * 0.6);
        tailPivot.add(strand);
      }
      g.add(tailPivot);

      // ۴ پای مفصلی (ران، زانو، ساق، بخلق و سم تیره واقعی)
      const legs = [];
      const legOffsets = [
        [-1.45, 3.6, 0], [1.45, 3.6, Math.PI],
        [-1.45, -3.7, Math.PI], [1.45, -3.7, 0]
      ];
      legOffsets.forEach(([lx, lz, phaseOffset]) => {
        const pivot = new THREE.Group();
        pivot.position.set(lx, 6.2, lz);

        // بخش بالای پا (بازو / ران)
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.52, 2.8, 10), bodyMat);
        upper.position.y = -1.3;
        upper.castShadow = true;
        pivot.add(upper);

        // مفصل زانو
        const knee = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), bodyMat);
        knee.position.y = -2.7;
        pivot.add(knee);

        // ساق باریک‌تر
        const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.34, 2.6, 10), sockMat);
        cannon.position.y = -4.0;
        cannon.castShadow = true;
        pivot.add(cannon);

        // مچ پا (بخلق)
        const fetlock = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 8), sockMat);
        fetlock.position.set(0, -5.3, 0.08);
        pivot.add(fetlock);

        // سم واقعی و مستحکم
        const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.56, 0.72, 10), hoofMat);
        hoof.position.set(0, -5.85, 0.16);
        pivot.add(hoof);

        g.add(pivot);
        legs.push({ pivot, phaseOffset });
      });

      g.scale.setScalar(1.75);
      return { mesh: g, legs, tailPivot };
    }

    const horseCoats = [
      { body: 0x6b381f, mane: 0x1a110c, sock: 0x291a12 }, // کهر
      { body: 0xebe6dc, mane: 0xd0c9bc, sock: 0xd8d2c7 }, // نیله سفید
      { body: 0x9c5525, mane: 0x4a240e, sock: 0x6b3a1b }, // کرنگ
      { body: 0x24201d, mane: 0x110f0d, sock: 0x181513 }, // قره‌کهر
      { body: 0x875c3b, mane: 0x221710, sock: 0xe6dfd3 }  // کهر قلم‌سفید
    ];

    for (let i = 0; i < 48; i++) {
      const coat = horseCoats[i % horseCoats.length];
      const hObj = createDetailedHorse(coat);
      let x = (Math.random() - 0.5) * 42000;
      let z = 600 + Math.random() * 44000;
      // جلوگیری از رها شدن اسب‌های وحشی دقیقاً روی خاک مرکزی ساخت‌وساز
      if (Math.hypot(x - VALLEY_CENTER_X, z - VALLEY_CENTER_Z) < habitableRadius + 300) {
        x += (x >= 0 ? 1 : -1) * (habitableRadius + 500);
      }
      hObj.mesh.position.set(x, getTerrainHeight(x, z), z);
      scene.add(hObj.mesh);
      wildlifeList.push({
        type: "valley_animal", mesh: hObj.mesh, legs: hObj.legs, tailPivot: hObj.tailPivot,
        homeX: x, homeZ: z, angle: Math.random() * 6, speed: 22 + Math.random() * 14, radius: 420, phase: Math.random() * 10
      });
    }

    // ۳. آهوها و کل و بزهای کوهی با جزئیات کامل‌تر
    function createDetailedHornedAnimal(opts) {
      const { bodyHex, bellyHex, scale, curvedHorns } = opts;
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.8 });
      const bellyMat = new THREE.MeshStandardMaterial({ color: bellyHex, roughness: 0.85 });
      const hornMat = new THREE.MeshStandardMaterial({ color: 0x241f1b, roughness: 0.45 });

      const torso = new THREE.Mesh(new THREE.SphereGeometry(2.2, 14, 10), mat);
      torso.scale.set(0.72, 0.82, 1.85);
      torso.position.set(0, 5.4, 0);
      torso.castShadow = true;
      g.add(torso);

      const belly = new THREE.Mesh(new THREE.SphereGeometry(2.0, 12, 8), bellyMat);
      belly.scale.set(0.65, 0.45, 1.6);
      belly.position.set(0, 4.65, 0);
      g.add(belly);

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 1.28, 3.6, 10), mat);
      neck.position.set(0, 7.5, 3.4);
      neck.rotation.x = 0.44;
      g.add(neck);

      const head = new THREE.Mesh(new THREE.SphereGeometry(1.22, 12, 10), mat);
      head.position.set(0, 9.2, 4.55);
      g.add(head);

      const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.78, 1.75, 10), mat);
      snout.rotation.x = Math.PI * 0.5;
      snout.position.set(0, 8.8, 5.85);
      g.add(snout);

      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), noseMat);
      nose.position.set(0, 8.9, 6.72);
      g.add(nose);

      [-0.78, 0.78].forEach(ex => {
        const ew = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), eyeWhiteMat);
        ew.position.set(ex, 9.45, 5.4);
        const ep = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), eyePupilMat);
        ep.position.set(ex * 1.08, 9.47, 5.58);
        g.add(ew, ep);

        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.35, 7), mat);
        ear.position.set(ex * 1.05, 10.35, 4.15);
        ear.rotation.z = -Math.sign(ex) * 0.35;
        g.add(ear);

        const h1 = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.3, curvedHorns ? 3.5 : 2.8, 8), hornMat);
        h1.position.set(ex * 0.62, 11.25, 4.05);
        h1.rotation.x = -0.55;
        h1.rotation.z = -Math.sign(ex) * 0.22;
        g.add(h1);
        if (curvedHorns) {
          const h2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 3.1, 8), hornMat);
          h2.position.set(ex * 0.92, 12.4, 2.25);
          h2.rotation.x = -1.3;
          g.add(h2);
        }
      });

      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.5, 6), bellyMat);
      tail.position.set(0, 5.5, -4.3);
      tail.rotation.x = Math.PI - 0.35;
      g.add(tail);

      const legs = [];
      [[-1.15, 2.9, 0], [1.15, 2.9, Math.PI], [-1.15, -2.9, Math.PI], [1.15, -2.9, 0]].forEach(([lx, lz, phaseOffset]) => {
        const pivot = new THREE.Group();
        pivot.position.set(lx, 5.2, lz);
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.32, 2.6, 8), mat);
        upper.position.y = -1.3;
        upper.castShadow = true;
        const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 2.3, 8), mat);
        lower.position.y = -3.7;
        const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 0.45, 8), hoofMat);
        hoof.position.set(0, -5.0, 0.08);
        pivot.add(upper, lower, hoof);
        g.add(pivot);
        legs.push({ pivot, phaseOffset });
      });

      g.scale.setScalar(scale);
      return { mesh: g, legs };
    }

    for (let i = 0; i < 48; i++) {
      const a = createDetailedHornedAnimal({ bodyHex: 0xc99653, bellyHex: 0xf5ebd6, scale: 1.52, curvedHorns: false });
      let x = (Math.random() - 0.5) * 42000;
      let z = 500 + Math.random() * 44000;
      if (Math.hypot(x - VALLEY_CENTER_X, z - VALLEY_CENTER_Z) < habitableRadius + 300) {
        z += (z >= VALLEY_CENTER_Z ? 1 : -1) * (habitableRadius + 450);
      }
      a.mesh.position.set(x, getTerrainHeight(x, z), z);
      scene.add(a.mesh);
      wildlifeList.push({
        type: "valley_animal", mesh: a.mesh, legs: a.legs,
        homeX: x, homeZ: z, angle: Math.random() * 6, speed: 18 + Math.random() * 11, radius: 340, phase: Math.random() * 10
      });
    }

    for (let i = 0; i < 40; i++) {
      const a = createDetailedHornedAnimal({ bodyHex: 0x878077, bellyHex: 0xd6d0c7, scale: 1.62, curvedHorns: true });
      const x = (Math.random() - 0.5) * 44000;
      const z = -680 - Math.random() * 2800;
      a.mesh.position.set(x, getTerrainHeight(x, z), z);
      scene.add(a.mesh);
      wildlifeList.push({
        type: "mountain_animal", mesh: a.mesh, legs: a.legs,
        homeX: x, homeZ: z, angle: Math.random() * 6, speed: 11 + Math.random() * 8, radius: 260, phase: Math.random() * 10
      });
    }

    // ۴. پرندگان و عقاب‌ها در آسمان
    const birdMat = new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.7 });
    const wingGeo = new THREE.BoxGeometry(11, 0.42, 4.0);
    wingGeo.translate(5.5, 0, 0);
    for (let i = 0; i < 48; i++) {
      const bGrp = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(1.7, 8, 6), birdMat);
      body.scale.set(0.8, 0.7, 2.4);
      bGrp.add(body);

      const leftWingPivot = new THREE.Group();
      const lw = new THREE.Mesh(wingGeo, birdMat);
      lw.scale.x = -1;
      leftWingPivot.add(lw);

      const rightWingPivot = new THREE.Group();
      rightWingPivot.add(new THREE.Mesh(wingGeo, birdMat));

      bGrp.add(leftWingPivot, rightWingPivot);
      const bx = (Math.random() - 0.5) * 42000;
      const bz = Math.random() * 44000;
      const by = 520 + Math.random() * 1200;
      bGrp.position.set(bx, by, bz);
      bGrp.scale.setScalar(2.6 + Math.random() * 1.5);
      scene.add(bGrp);

      birdsList.push({
        mesh: bGrp, leftWingPivot, rightWingPivot,
        centerX: bx, centerZ: bz, alt: by,
        radius: 850 + Math.random() * 1400,
        angle: Math.random() * Math.PI * 2,
        speed: 0.14 + Math.random() * 0.12,
        flapSpeed: 5.5 + Math.random() * 3.5,
        phase: Math.random() * 10
      });
    }

    // ۵. پروانه‌های رنگارنگ در حاشیه رودخانه و جنگل جنوب
    const bfColors = [0xfacc15, 0xf472b6, 0x38bdf8, 0xfb923c];
    const bfWingGeo = new THREE.PlaneGeometry(3.4, 2.6);
    bfWingGeo.translate(1.7, 0, 0);
    for (let i = 0; i < 60; i++) {
      const bfGrp = new THREE.Group();
      const bfMat = new THREE.MeshBasicMaterial({ color: bfColors[i % bfColors.length], side: THREE.DoubleSide });
      const lw = new THREE.Mesh(bfWingGeo, bfMat);
      lw.scale.x = -1;
      const rw = new THREE.Mesh(bfWingGeo, bfMat);
      bfGrp.add(lw, rw);

      const nearRiver = i % 2 === 0;
      const bx = (Math.random() - 0.5) * 38000;
      const bz = nearRiver ? (riverCenterZ(bx) + (Math.random() - 0.5) * 180) : (VALLEY_CENTER_Z + VALLEY_HALF - 900 + Math.random() * 800);
      const by = getTerrainHeight(bx, bz) + 12 + Math.random() * 20;
      bfGrp.position.set(bx, by, bz);
      scene.add(bfGrp);

      butterfliesList.push({
        mesh: bfGrp, lw, rw, homeX: bx, homeZ: bz, baseY: by,
        angle: Math.random() * 6, phase: Math.random() * 10
      });
    }
  }

  function buildWeatherEffects(THREE) {
    const rainCount = 2600;
    const rainGeo = new THREE.BufferGeometry();
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 2600;
      rainPos[i * 3 + 1] = Math.random() * 1200;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 2600;
    }
    rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
    rainPoints = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({
        map: createRaindropTexture(THREE),
        size: 18,
        transparent: true,
        opacity: 0,
        depthWrite: false
      })
    );
    scene.add(rainPoints);

    const snowCount = 2000;
    const snowGeo = new THREE.BufferGeometry();
    const snowPos = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      snowPos[i * 3] = (Math.random() - 0.5) * 2600;
      snowPos[i * 3 + 1] = Math.random() * 1200;
      snowPos[i * 3 + 2] = (Math.random() - 0.5) * 2600;
    }
    snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
    snowPoints = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({
        map: createSnowflakeTexture(THREE),
        size: 16,
        transparent: true,
        opacity: 0,
        depthWrite: false
      })
    );
    scene.add(snowPoints);

    const dustCount = 500;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 2400;
      dustPos[i * 3 + 1] = 10 + Math.random() * 350;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 2400;
    }
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    dustPoints = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        map: createSoftDotTexture(THREE, "rgba(255, 236, 179, 0.75)"),
        size: 10,
        transparent: true,
        opacity: 0.42,
        depthWrite: false
      })
    );
    scene.add(dustPoints);
  }

  function updateTimeAndWeather(dt, nowSec) {
    if (!scene || !sunLight || !hemiLight) return;

    weatherTimer -= dt;
    if (weatherTimer <= 0) {
      if (weatherState === 0) {
        const r = Math.random();
        weatherState = r < 0.4 ? 1 : (r < 0.8 ? 2 : 3);
        weatherTimer = 25 + Math.random() * 18;
      } else {
        weatherState = 0;
        weatherTimer = 250 + Math.random() * 150;
      }
    }

    const targetOvercast = weatherState === 0 ? 0.0 : (weatherState === 1 ? 0.72 : 0.9);
    const targetRain = weatherState === 2 ? 1.0 : 0.0;
    const targetSnow = weatherState === 3 ? 1.0 : 0.0;
    overcastFactor += (targetOvercast - overcastFactor) * dt * 0.4;
    rainIntensity += (targetRain - rainIntensity) * dt * 0.55;
    snowIntensity += (targetSnow - snowIntensity) * dt * 0.55;

    if (rainIntensity > 0.55) {
      lightningTimer -= dt;
      if (lightningTimer <= 0) {
        lightningFlash = 1.0;
        lightningTimer = 7 + Math.random() * 12;
        if (thunderSoundEl) {
          thunderSoundEl.currentTime = 0;
          thunderSoundEl.play().catch(() => {});
        }
        if (api && api.onLightningFlash) api.onLightningFlash();
      }
    }
    if (lightningFlash > 0) lightningFlash = Math.max(0, lightningFlash - dt * 3.8);
    if (lightningLight) {
      const pulse = lightningFlash > 0.45 && lightningFlash < 0.65 ? 0.2 : lightningFlash;
      lightningLight.intensity = pulse * 3.2;
    }

    const now = new Date();
    const hour = now.getHours() + now.getMinutes() / 60;
    const dateKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;

    // صدای نرم قوقولی ساعت ۶ صبح واقعی
    if (now.getHours() === 6 && now.getMinutes() <= 5 && lastRoosterDateKey !== dateKey) {
      lastRoosterDateKey = dateKey;
      if (roosterSoundEl) {
        roosterSoundEl.currentTime = 0;
        roosterSoundEl.play().catch(() => {});
      }
    }

    // پخش اذان به افق شهر انتخاب‌شده (فقط در صورت ساخته‌شدن مسجد)
    if (hasMosqueBuilt() && azanSoundEl) {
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

    const dayAngle = ((hour - 6) / 12) * Math.PI;
    const sunElev = Math.sin(dayAngle);
    const isNight = sunElev <= 0;
    const dayFactor = Math.max(0, sunElev);
    const twilight = Math.max(0, 1 - Math.abs(sunElev) * 5.0);

    const skyDay = new THREE_LIB.Color(0xcfb586);
    const skyDusk = new THREE_LIB.Color(0xc27a56);
    const skyNight = new THREE_LIB.Color(0x1f2d45);
    const skyOvercast = new THREE_LIB.Color(0x6d7885);

    const skyCol = new THREE_LIB.Color();
    if (isNight) {
      skyCol.copy(skyNight).lerp(skyDusk, twilight * 0.35);
      skyCol.lerp(skyOvercast, overcastFactor * 0.25);
    } else {
      skyCol.copy(skyDusk).lerp(skyDay, Math.min(1, dayFactor * 2.2));
      skyCol.lerp(skyOvercast, overcastFactor * 0.5);
    }
    if (lightningFlash > 0.05) {
      skyCol.lerp(new THREE_LIB.Color(0xdbeafe), lightningFlash * 0.45);
    }
    scene.background.copy(skyCol);

    // به‌روزرسانی پویا و شارپ سایه خورشید روی نقطه دید فعلی دوربین
    const shadowHalf = Math.min(9000, Math.max(260, camDist * 1.45));
    sunLight.shadow.camera.left = -shadowHalf;
    sunLight.shadow.camera.right = shadowHalf;
    sunLight.shadow.camera.top = shadowHalf;
    sunLight.shadow.camera.bottom = -shadowHalf;
    sunLight.shadow.camera.updateProjectionMatrix();
    sunLight.target.position.set(targetX, currentLookY, targetZ);

    const overcastDim = 1 - overcastFactor * 0.32;
    const sunOffsetDist = Math.max(3600, camDist * 2.2);
    if (isNight) {
      sunLight.color.setHex(0x9ec5f8);
      sunLight.intensity = 0.62 * overcastDim;
      sunLight.position.set(targetX - sunOffsetDist * 0.55, currentLookY + sunOffsetDist * 0.75, targetZ + sunOffsetDist * 0.35);
      hemiLight.color.setHex(0x8aa8d6);
      hemiLight.groundColor.setHex(0x3a4659);
      hemiLight.intensity = 0.68 * overcastDim;
    } else {
      sunLight.color.setHex(0xfff1cc);
      sunLight.intensity = Math.max(0.82, (0.9 + dayFactor * 0.65) * overcastDim);
      const sx = targetX + Math.cos(dayAngle) * sunOffsetDist;
      const sy = currentLookY + Math.max(520, Math.sin(dayAngle) * sunOffsetDist);
      const sz = targetZ + sunOffsetDist * 0.32;
      sunLight.position.set(sx, sy, sz);
      hemiLight.color.setHex(0xfff6dd);
      hemiLight.groundColor.setHex(0x8a6a3d);
      hemiLight.intensity = (0.55 + dayFactor * 0.25) * overcastDim;
    }

    if (rainPoints) {
      rainPoints.material.opacity = rainIntensity * 0.72;
      rainPoints.visible = rainIntensity > 0.05;
      if (rainPoints.visible && camera) {
        rainPoints.position.set(camera.position.x, Math.max(0, camera.position.y - 450), camera.position.z);
        const pos = rainPoints.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          let y = pos.getY(i) - dt * 1050;
          if (y < 0) y = 1200;
          pos.setY(i, y);
        }
        pos.needsUpdate = true;
      }
    }
    if (rainSoundEl) {
      const targetRainVol = Math.min(0.75, rainIntensity * 0.65);
      rainSoundEl.volume += (targetRainVol - rainSoundEl.volume) * Math.min(1, dt * 3);
      if (rainSoundEl.volume > 0.01 && rainSoundEl.paused) {
        rainSoundEl.play().catch(() => {});
      } else if (rainSoundEl.volume <= 0.005 && !rainSoundEl.paused) {
        rainSoundEl.pause();
      }
    }

    if (snowPoints) {
      snowPoints.material.opacity = snowIntensity * 0.88;
      snowPoints.visible = snowIntensity > 0.05;
      if (snowPoints.visible && camera) {
        snowPoints.position.set(camera.position.x, Math.max(0, camera.position.y - 450), camera.position.z);
        const pos = snowPoints.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          let y = pos.getY(i) - dt * 135;
          let x = pos.getX(i) + Math.sin(nowSec * 1.4 + i) * dt * 28;
          if (y < 0) y = 1200;
          pos.setY(i, y);
          pos.setX(i, x);
        }
        pos.needsUpdate = true;
      }
    }

    if (dustPoints && camera) {
      dustPoints.visible = !isNight && rainIntensity < 0.2 && snowIntensity < 0.2;
      if (dustPoints.visible) {
        dustPoints.position.set(camera.position.x, Math.max(0, camera.position.y - 250), camera.position.z);
        const pos = dustPoints.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          let x = pos.getX(i) + dt * 45;
          if (x > 1200) x = -1200;
          pos.setX(i, x);
        }
        pos.needsUpdate = true;
      }
    }
  }

  function buildScene(THREE) {
    if (isSceneBuilt) return;
    THREE_LIB = THREE;

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 3));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 4);
    const shadowRes = (renderer.capabilities.maxTextureSize >= 4096) ? 4096 : 2048;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xcfb586);

    camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 2.5, 360000);

    hemiLight = new THREE.HemisphereLight(0xfff6dd, 0x8a6a3d, 0.76);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfff1cc, 1.45);
    sunLight.position.set(2400, 3800, VALLEY_CENTER_Z + 2000);
    sunLight.target.position.set(VALLEY_CENTER_X, 0, VALLEY_CENTER_Z);
    scene.add(sunLight.target);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = shadowRes;
    sunLight.shadow.mapSize.height = shadowRes;
    sunLight.shadow.camera.near = 100;
    sunLight.shadow.camera.far = 65000;
    sunLight.shadow.bias = -0.0004;
    scene.add(sunLight);

    lightningLight = new THREE.DirectionalLight(0xdbeafe, 0);
    lightningLight.position.set(VALLEY_CENTER_X, 12000, VALLEY_CENTER_Z);
    scene.add(lightningLight);

    const { mapTex, bumpTex } = createUltraResDesertTextures(THREE, maxAniso);
    const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGS, TERRAIN_SEGS);
    geo.rotateX(-Math.PI * 0.5);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const cHabitable = new THREE.Color(0xd9ba7c); // خاک هموار و حاصلخیز آماده ساخت‌وساز
    const cHabitableGrass = new THREE.Color(0x9fb268);
    const cDesert = new THREE.Color(0xdfb86e);
    const cDesertWild = new THREE.Color(0xc6964c);
    const cFoothill = new THREE.Color(0xb38a56);
    const cMountainRock = new THREE.Color(0x75604d);
    const cMountainGreen = new THREE.Color(0x46732d);
    const cLushRiverGreen = new THREE.Color(0x4c8a2e);
    const cForestFloor = new THREE.Color(0x3f6e27);
    const cPeakSnow = new THREE.Color(0xd6cfc2);
    const cWetSand = new THREE.Color(0x967340);
    const cPassDirt = new THREE.Color(0xc49a5c);
    const tmpCol = new THREE.Color();

    const southEdgeZ = VALLEY_CENTER_Z + VALLEY_HALF;

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + VALLEY_CENTER_X;
      const wz = pos.getZ(i) + VALLEY_CENTER_Z;
      const y = getTerrainHeight(wx, wz);
      pos.setY(i, y);

      const rw = riverHalfWidth(wx);
      const distRiver = Math.abs(wz - riverCenterZ(wx));
      const inPassX = Math.abs(wx) > VALLEY_HALF - 280;
      const inPassZ = Math.abs(wz - VALLEY_CENTER_Z) < 280;
      const organicNoise = fbm(wx * 0.0009, wz * 0.0009, 3);
      const streamFactor = getSouthStreamFactor(wx, wz);
      const distCenter = Math.hypot(wx - VALLEY_CENTER_X, wz - VALLEY_CENTER_Z);

      const forestEdgeWave = southEdgeZ - 1850 + (organicNoise - 0.5) * 900;
      const inSouthForest = wz > forestEdgeWave && wz < southEdgeZ + 600 && Math.abs(wx) < VALLEY_HALF + 400;

      if (distRiver < rw + 10 || streamFactor > 0.4) {
        tmpCol.copy(cWetSand);
      } else if (distRiver < rw + 280 + (organicNoise - 0.5) * 200 && y < 180) {
        const greenReach = rw + 280 + (organicNoise - 0.5) * 200;
        const gBlend = smoothstep(greenReach, rw + 18, distRiver) * (0.55 + organicNoise * 0.55);
        tmpCol.copy(y > 26 ? cFoothill : cDesert).lerp(cLushRiverGreen, Math.min(0.92, gBlend));
      } else if (inSouthForest && y < 260) {
        const fBlend = smoothstep(forestEdgeWave, forestEdgeWave + 750, wz) * (0.65 + organicNoise * 0.45);
        tmpCol.copy(cDesert).lerp(cForestFloor, Math.min(0.88, fBlend));
      } else if (y > 760) {
        tmpCol.copy(cMountainRock).lerp(cPeakSnow, Math.min(1, (y - 760) / 1100));
        if (y < 1400 && organicNoise > 0.52) tmpCol.lerp(cMountainGreen, Math.min(0.6, (organicNoise - 0.52) * 2.4));
      } else if (y > 32) {
        const slopeT = Math.min(1, (y - 32) / 728);
        tmpCol.copy(cFoothill).lerp(cMountainRock, slopeT);
        if (organicNoise > 0.44) tmpCol.lerp(cMountainGreen, Math.min(0.76, (organicNoise - 0.44) * 2.5));
      } else if (inPassX && inPassZ) {
        tmpCol.copy(cPassDirt);
      } else if (distCenter < habitableRadius * 1.08) {
        // رنگ‌دهی متمایز و دلنشین برای محدوده مرکزی آماده ساخت‌وساز
        const hBlend = 1 - smoothstep(habitableRadius * 0.85, habitableRadius * 1.08, distCenter);
        const lushTint = fbm(wx * 0.0014, wz * 0.0014, 2) * 0.28;
        tmpCol.copy(cDesert).lerp(cHabitable, hBlend).lerp(cHabitableGrass, lushTint * hBlend);
      } else {
        const n = fbm(wx * 0.0008, wz * 0.0008, 2);
        tmpCol.copy(cDesert).lerp(cDesertWild, n * 0.72);
      }

      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }

    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    terrainMesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: mapTex,
        bumpMap: bumpTex,
        bumpScale: 2.6,
        roughness: 0.9,
        metalness: 0.03
      })
    );
    terrainMesh.position.set(VALLEY_CENTER_X, 0, VALLEY_CENTER_Z);
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    const waterGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, 2, 420, 2);
    waterGeo.rotateX(-Math.PI * 0.5);
    const wPos = waterGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const wx = wPos.getX(i) + VALLEY_CENTER_X;
      const rw = riverHalfWidth(wx);
      const band = Math.sign(wPos.getZ(i));
      wPos.setZ(i, riverCenterZ(wx) + band * (rw + 22));
      wPos.setY(i, -4.2);
    }
    waterGeo.computeVertexNormals();
    waterMesh = new THREE.Mesh(
      waterGeo,
      new THREE.MeshStandardMaterial({
        color: 0x2299ba,
        map: createWaterFlowTexture(THREE, maxAniso, 480),
        roughness: 0.12,
        metalness: 0.28,
        transparent: true,
        opacity: 0.80
      })
    );
    waterMesh.receiveShadow = true;
    scene.add(waterMesh);

    buildHabitableBoundaryMarkers(THREE);
    buildSouthForestAndStreams(THREE, maxAniso);
    buildDesertDetails(THREE);
    buildWildlifeAndBirds(THREE);
    buildWeatherEffects(THREE);

    isSceneBuilt = true;
  }

  function updateWildlifeAndBirds(dt, nowSec) {
    for (let i = 0; i < wildlifeList.length; i++) {
      const w = wildlifeList[i];
      if (w.type === "fish") {
        w.mesh.position.x += w.dir * w.speed * dt;
        if (w.mesh.position.x > 22500) w.dir = -1;
        if (w.mesh.position.x < -22500) w.dir = 1;
        w.mesh.position.z = riverCenterZ(w.mesh.position.x) + Math.sin(nowSec * 1.4 + w.phase) * 24;
        w.mesh.rotation.y = w.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        if (w.tailPivot) w.tailPivot.rotation.y = Math.sin(nowSec * 13 + w.phase) * 0.48;
      } else {
        if (w.type === "valley_animal" && villageBuiltRadius > 0) {
          const distFromCenter = Math.hypot(w.homeX - VALLEY_CENTER_X, w.homeZ - VALLEY_CENTER_Z);
          if (distFromCenter < villageBuiltRadius + 600) {
            w.homeZ = -900 - Math.random() * 1400;
          }
        }
        w.angle += (w.speed / w.radius) * dt;
        const nx = w.homeX + Math.cos(w.angle) * w.radius;
        const nz = w.homeZ + Math.sin(w.angle) * w.radius;
        const ny = getTerrainHeight(nx, nz);
        w.mesh.rotation.y = Math.atan2(nx - w.mesh.position.x, nz - w.mesh.position.z);
        w.mesh.position.set(nx, ny, nz);
        if (w.legs) {
          for (let l = 0; l < w.legs.length; l++) {
            w.legs[l].pivot.rotation.x = Math.sin(nowSec * (w.speed * 0.4) + w.legs[l].phaseOffset) * 0.46;
          }
        }
        // حرکت نرم دم مویی اسب‌ها هنگام راه رفتن
        if (w.tailPivot) {
          w.tailPivot.rotation.z = Math.sin(nowSec * 3.8 + w.phase) * 0.18;
          w.tailPivot.rotation.x = Math.sin(nowSec * 2.1 + w.phase) * 0.08;
        }
      }
    }

    for (let i = 0; i < birdsList.length; i++) {
      const b = birdsList[i];
      b.angle += b.speed * dt;
      const nx = b.centerX + Math.cos(b.angle) * b.radius;
      const nz = b.centerZ + Math.sin(b.angle) * b.radius;
      const ny = b.alt + Math.sin(nowSec * 0.9 + b.phase) * 45;
      b.mesh.rotation.y = Math.atan2(nx - b.mesh.position.x, nz - b.mesh.position.z);
      b.mesh.position.set(nx, ny, nz);
      const flap = Math.sin(nowSec * b.flapSpeed + b.phase) * 0.55;
      b.leftWingPivot.rotation.z = -flap;
      b.rightWingPivot.rotation.z = flap;
    }

    for (let i = 0; i < butterfliesList.length; i++) {
      const bf = butterfliesList[i];
      bf.angle += dt * 0.9;
      bf.mesh.position.set(
        bf.homeX + Math.cos(bf.angle) * 52,
        bf.baseY + Math.sin(nowSec * 4 + bf.phase) * 7,
        bf.homeZ + Math.sin(bf.angle) * 52
      );
      const flap = Math.sin(nowSec * 16 + bf.phase) * 0.95;
      bf.lw.rotation.y = flap;
      bf.rw.rotation.y = -flap;
    }

    if (firefliesPoints) firefliesPoints.position.y = Math.sin(nowSec * 1.8) * 4.0;
  }

  function ensureCloudLayer() {
    if (cloudCanvas) return;
    cloudCanvas = document.createElement("canvas");
    cloudCanvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:9999;pointer-events:none;";
    document.body.appendChild(cloudCanvas);
    cloudCtx = cloudCanvas.getContext("2d");
  }

  function startCloudTransition(onCovered) {
    ensureCloudLayer();
    cloudCanvas.width = window.innerWidth;
    cloudCanvas.height = window.innerHeight;
    onCloudsCoveredCallback = onCovered;

    cloudPuffs = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 7; c++) {
        cloudPuffs.push({
          nx: (c + 0.5) / 7 + (Math.random() - 0.5) * 0.08,
          ny: (r + 0.5) / 5 + (Math.random() - 0.5) * 0.08,
          rad: 185 + Math.random() * 95,
          speed: 0.82 + Math.random() * 0.4,
          bright: Math.random() > 0.45
        });
      }
    }
    cloudActive = true;
    cloudPhase = "in";
    cloudProgress = 0;
  }

  function renderClouds(dt) {
    if (!cloudActive || !cloudCtx) return;
    const w = cloudCanvas.width;
    const h = cloudCanvas.height;
    const diag = Math.hypot(w, h);
    cloudCtx.clearRect(0, 0, w, h);

    if (cloudPhase === "in") {
      cloudProgress = Math.min(1, cloudProgress + dt * 1.65);
      if (cloudProgress >= 1) {
        if (onCloudsCoveredCallback) { const cb = onCloudsCoveredCallback; onCloudsCoveredCallback = null; cb(); }
        cloudPhase = "out";
        cloudProgress = 0;
      }
    } else {
      cloudProgress = Math.min(1, cloudProgress + dt * 1.15);
      if (cloudProgress >= 1) { cloudActive = false; cloudCtx.clearRect(0, 0, w, h); return; }
    }

    for (const p of cloudPuffs) {
      let cx = p.nx * w;
      let cy = p.ny * h;
      let alpha = 0.98;
      if (cloudPhase === "in") {
        const ease = 1 - Math.pow(1 - cloudProgress, 3);
        const off = (1 - ease) * diag * 0.65 * p.speed;
        cx += (cx < w * 0.5 ? -off : off);
        cy += (cy < h * 0.5 ? -off * 0.4 : off * 0.4);
        alpha = Math.min(0.99, ease * 1.2);
      } else {
        const ease = Math.pow(cloudProgress, 2.1);
        const off = ease * diag * 0.88 * p.speed;
        cx += (cx < w * 0.5 ? -off : off);
        cy += (cy < h * 0.5 ? -off * 0.35 : off * 0.35);
        alpha = Math.max(0, 1 - ease * 1.05);
      }
      const r = p.rad * Math.max(w, h) / 560;
      const grad = cloudCtx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
      grad.addColorStop(0, p.bright ? `rgba(255,252,245,${alpha})` : `rgba(240,234,222,${alpha})`);
      grad.addColorStop(0.6, `rgba(218,209,194,${alpha * 0.82})`);
      grad.addColorStop(1, "rgba(180,168,150,0)");
      cloudCtx.fillStyle = grad;
      cloudCtx.beginPath();
      cloudCtx.arc(cx, cy, r, 0, Math.PI * 2);
      cloudCtx.fill();
    }
  }

  function updateCamera() {
    if (!camera) return;
    camDist += (targetCamDist - camDist) * 0.14;

    const desiredGroundY = Math.max(0, getTerrainHeight(targetX, targetZ));
    currentLookY += (desiredGroundY - currentLookY) * 0.16;

    const zoomRatio = Math.min(1, Math.max(0, (camDist - 560) / 90000));
    const pitch = 0.60 + zoomRatio * 0.68;

    const camY = currentLookY + Math.sin(pitch) * camDist;
    const camOffsetZ = Math.cos(pitch) * camDist;
    camera.position.set(targetX, camY, targetZ + camOffsetZ);
    camera.lookAt(targetX, currentLookY, targetZ);
  }

  let lastTime = performance.now();
  function animate(now) {
    const dt = Math.min(0.05, (now - lastTime) * 0.001);
    lastTime = now;
    const nowSec = now * 0.001;

    if (renderer && scene && camera) {
      updateCamera();
      updateTimeAndWeather(dt, nowSec);
      updateWildlifeAndBirds(dt, nowSec);
      updateSpatialAudio(dt);
      if (waterMesh && waterMesh.material && waterMesh.material.map) {
        waterMesh.material.map.offset.x -= dt * 0.65;
      }
      if (streamMesh && streamMesh.material && streamMesh.material.map) {
        streamMesh.material.map.offset.y += dt * 0.85;
      }
      renderer.render(scene, camera);
    }
    renderClouds(dt);
    animId = requestAnimationFrame(animate);
  }

  function bindControls() {
    window.addEventListener("resize", () => {
      if (renderer && camera) {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
      }
      if (cloudCanvas) { cloudCanvas.width = window.innerWidth; cloudCanvas.height = window.innerHeight; }
    });

    canvas.addEventListener("mousedown", e => {
      initEnvironmentAudio();
      isDragging = true; dragStartX = e.clientX; dragStartY = e.clientY;
    });
    window.addEventListener("mousemove", e => {
      if (!isDragging) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      const panSpeed = camDist * 0.0016;
      targetX = Math.max(PAN_MIN_X, Math.min(PAN_MAX_X, targetX - dx * panSpeed));
      targetZ = Math.max(PAN_MIN_Z, Math.min(PAN_MAX_Z, targetZ - dy * panSpeed * 1.25));
      dragStartX = e.clientX; dragStartY = e.clientY;
    });
    window.addEventListener("mouseup", () => { isDragging = false; });

    canvas.addEventListener("wheel", e => {
      e.preventDefault();
      initEnvironmentAudio();
      const factor = e.deltaY > 0 ? 1.25 : 0.78;
      targetCamDist = Math.max(MIN_CAM_DIST, Math.min(MAX_CAM_DIST, targetCamDist * factor));
    }, { passive: false });

    canvas.addEventListener("touchstart", e => {
      initEnvironmentAudio();
      if (e.touches.length === 1) {
        isDragging = true; dragStartX = e.touches[0].clientX; dragStartY = e.touches[0].clientY;
      } else if (e.touches.length === 2) {
        isDragging = false;
        pinchStartDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        pinchStartCamDist = targetCamDist;
      }
    }, { passive: true });

    canvas.addEventListener("touchmove", e => {
      if (e.touches.length === 1 && isDragging) {
        const dx = e.touches[0].clientX - dragStartX;
        const dy = e.touches[0].clientY - dragStartY;
        const panSpeed = camDist * 0.00175;
        targetX = Math.max(PAN_MIN_X, Math.min(PAN_MAX_X, targetX - dx * panSpeed));
        targetZ = Math.max(PAN_MIN_Z, Math.min(PAN_MAX_Z, targetZ - dy * panSpeed * 1.25));
        dragStartX = e.touches[0].clientX; dragStartY = e.touches[0].clientY;
      } else if (e.touches.length === 2 && pinchStartDist > 0) {
        const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        targetCamDist = Math.max(MIN_CAM_DIST, Math.min(MAX_CAM_DIST, pinchStartCamDist * (pinchStartDist / Math.max(10, dist))));
      }
    }, { passive: true });

    canvas.addEventListener("touchend", () => { isDragging = false; pinchStartDist = 0; });

    document.getElementById("btn-village-zoom-in").addEventListener("click", () => {
      initEnvironmentAudio();
      targetCamDist = Math.max(MIN_CAM_DIST, targetCamDist * 0.62);
      if (api && api.playChime) api.playChime(622, 0.08);
    });
    document.getElementById("btn-village-zoom-out").addEventListener("click", () => {
      initEnvironmentAudio();
      targetCamDist = Math.min(MAX_CAM_DIST, targetCamDist * 1.6);
      if (api && api.playChime) api.playChime(440, 0.08);
    });
    document.getElementById("btn-village-center").addEventListener("click", () => {
      initEnvironmentAudio();
      targetX = VALLEY_CENTER_X;
      targetZ = VALLEY_CENTER_Z;
      targetCamDist = 3600;
      if (api && api.playChime) api.playChime(523.25, 0.1);
    });
    const closeCardBtn = document.getElementById("btn-close-ruin-card");
    if (closeCardBtn) {
      closeCardBtn.addEventListener("click", () => {
        const card = document.getElementById("village-ruin-card");
        if (card) card.classList.add("hidden");
      });
    }
  }

  function close() {
    if (animId) cancelAnimationFrame(animId);
    animId = null;
    cloudActive = false;
    stopEnvironmentAudio();
    if (cloudCtx && cloudCanvas) cloudCtx.clearRect(0, 0, cloudCanvas.width, cloudCanvas.height);
    const stage = document.getElementById("stage-village");
    if (stage) stage.classList.add("hidden");
  }

  return {
    init(callbacks) {
      api = callbacks;
      canvas = document.getElementById("village-canvas");
      if (!canvas) return;
      setupVillageHUD();
      bindControls();
    },
    setVillageBuiltRadius(r) {
      villageBuiltRadius = Math.max(0, Number(r) || 0);
    },
    getHabitableRadius() {
      return habitableRadius;
    },
    setHabitableRadius(r) {
      habitableRadius = Math.max(1200, Math.min(VALLEY_HALF - 1500, Number(r) || 2200));
      if (isSceneBuilt && THREE_LIB) buildHabitableBoundaryMarkers(THREE_LIB);
    },
    isPointBuildable,
    registerBuilding(id, type, x, z) {
      const idx = villageBuildings.findIndex(b => b.id === id);
      const item = { id, type, x, z };
      if (idx >= 0) villageBuildings[idx] = item;
      else villageBuildings.push(item);
    },
    setBuildings(list) {
      villageBuildings = Array.isArray(list) ? list.slice() : [];
    },
    playCaravanSound,
    setLocation(lat, lon) {
      if (typeof lat === "number" && typeof lon === "number") {
        villageLat = lat;
        villageLon = lon;
      }
    },
    openWithClouds(data, worldAbadisList, onSwitchScreen) {
      playerData = data || {};
      resolvePlayerLocation(playerData);
      // شروع دوربین دقیقاً روی مرکز آماده ساخت‌وساز آبادی
      targetX = VALLEY_CENTER_X;
      targetZ = VALLEY_CENTER_Z;
      currentLookY = 2;
      camDist = 1800;
      targetCamDist = 1800;

      const threePromise = loadThreeJS();

      startCloudTransition(async () => {
        if (onSwitchScreen) onSwitchScreen();
        setupVillageHUD();
        const stage = document.getElementById("stage-village");
        if (stage) stage.classList.remove("hidden");

        try {
          const THREE = await threePromise;
          buildScene(THREE);
          if (renderer && camera) {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
          }
        } catch (e) {}
      });

      lastTime = performance.now();
      if (animId) cancelAnimationFrame(animId);
      animId = requestAnimationFrame(animate);
    },
    close
  };
})();
