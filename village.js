/* =========================================================
   آبادینو | موتور سه‌بعدی روان و واقع‌گرایانه (village.js)
   - رفع کامل لگ در دورنمایی حداکثری با سیستم LOD و بهینه‌سازی سایه
   - آناتومی واقعی اسب، آهو، بز کوهی، سنگ‌های طبیعی و جریان آب دولایه رودخانه
   - منطقه مرکزی قابل ساخت‌وساز به شکل مربع با مرز سنگی و قابل گسترش
   - سیستم صوتی کامل (۱۸ صدا) با قانون زوم اختصاصی و اذان به افق شهر پس از ساخت مسجد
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
  let waterShimmerMesh = null;
  let streamMesh = null;
  let habitableSquareGroup = null;
  let wildlifeRootGroup = null;
  let detailPropsGroup = null;
  let sunLight = null;
  let hemiLight = null;
  let lightningLight = null;
  let rainPoints = null;
  let snowPoints = null;
  let dustPoints = null;
  let isSceneBuilt = false;

  // ---- ابعاد نقشه (مربع داخلی ۴۸۰۰۰ در ۴۸۰۰۰) ----
  const VALLEY_CENTER_X = 0;
  const VALLEY_CENTER_Z = 23700;
  const VALLEY_HALF = 24000;
  const TERRAIN_SIZE = 78000;
  const TERRAIN_SEGS = 280;

  // منطقه مرکزی آماده ساخت‌وساز به شکل مربع (نصف ضلع = ۲۲۰۰ => مربع ۴۴۰۰×۴۴۰۰)
  let habitableHalfSize = 2200;
  let villageBuiltRadius = 0;

  // دوربین: زوم خیلی نزدیک (26) تا دورنمایی کامل (115000)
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

  // بهینه‌سازی سایه (جلوگیری از آپدیت سنگین در هر فریم)
  let lastShadowCamX = 999999;
  let lastShadowCamZ = 999999;
  let lastShadowHalf = -1;

  // موجودیت‌های زنده متحرک
  let wildlifeList = [];
  let birdsList = [];
  let butterfliesList = [];
  let firefliesPoints = null;

  // لیست بناهای ساخته‌شده در آبادی: { id, type, x, z }
  let villageBuildings = [];

  // وضعیت آب‌وهوا: 0 = صاف، 1 = ابری، 2 = بارانی، 3 = برفی
  let weatherState = 0;
  let weatherTimer = 270;
  let overcastFactor = 0;
  let rainIntensity = 0;
  let snowIntensity = 0;
  let lightningTimer = 5;
  let lightningFlash = 0;

  const SOUTH_STREAMS_X = [-19800, -14200, -8600, -3100, 2900, 8400, 14100, 19600];

  // مختصات شهرها و استان‌های ایران برای محاسبه دقیق افق و اذان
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

  // لایه ابرهای گذار هنگام ورود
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

  // فاصله مربعی (Chebyshev) از مرکز آبادی
  function squareDistFromCenter(x, z) {
    return Math.max(Math.abs(x - VALLEY_CENTER_X), Math.abs(z - VALLEY_CENTER_Z));
  }

  // بررسی قرارگیری در مربع مرکزی آماده ساخت‌وساز
  function isPointBuildable(x, z) {
    return squareDistFromCenter(x, z) <= habitableHalfSize - 60;
  }

  function getTerrainHeight(x, z) {
    let h = (fbm(x * 0.00075, z * 0.00075, 4) - 0.5) * 28;
    h += (fbm(x * 0.0028, z * 0.0028, 2) - 0.5) * 7;

    // مسطح‌سازی نرم و دقیق برای مربع مرکزی قابل ساخت‌وساز
    const sqDist = squareDistFromCenter(x, z);
    const flatBlend = 1 - smoothstep(habitableHalfSize * 0.92, habitableHalfSize * 1.25, sqDist);
    h = h * (1 - flatBlend * 0.94) + 2.0 * (flatBlend * 0.94);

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

  // ---- محاسبه نجومی دقیق اوقات شرعی به افق شهر بازیکن ----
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

  // قطب‌نمای سه‌بعدی «شمال» کنار دکمه‌های زوم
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
      targetCamDist = 360;
      if (api && api.playChime) api.playChime(587.33, 0.08);
    });

    zoomInBtn.parentElement.insertBefore(compassBtn, zoomInBtn);
  }

  // ---- بافت طبیعی و فوق‌دقیق زمین ----
  function createUltraResDesertTextures(THREE, maxAniso) {
    const size = 1024;
    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = colorCanvas.height = size;
    const cg = colorCanvas.getContext("2d");

    const bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = bumpCanvas.height = size;
    const bg = bumpCanvas.getContext("2d");

    cg.fillStyle = "#e0c082";
    cg.fillRect(0, 0, size, size);
    bg.fillStyle = "#808080";
    bg.fillRect(0, 0, size, size);

    // شیارهای طبیعی باد و بافت خاک
    for (let y = 0; y < size; y += 8) {
      const alpha = 0.035 + (y % 16 === 0 ? 0.035 : 0);
      cg.strokeStyle = `rgba(148, 104, 42, ${alpha})`;
      cg.lineWidth = 2.6;
      cg.beginPath();
      for (let x = 0; x <= size; x += 24) {
        const wy = y + Math.sin(x * 0.02 + y * 0.03) * 3.2;
        if (x === 0) cg.moveTo(x, wy); else cg.lineTo(x, wy);
      }
      cg.stroke();

      bg.strokeStyle = "rgba(212, 212, 212, 0.25)";
      bg.lineWidth = 2.6;
      bg.beginPath();
      for (let x = 0; x <= size; x += 24) {
        const wy = y + Math.sin(x * 0.02 + y * 0.03) * 3.2;
        if (x === 0) bg.moveTo(x, wy); else bg.lineTo(x, wy);
      }
      bg.stroke();
    }

    // دانه‌بندی ریز خاک و سنگ‌ریزه
    for (let i = 0; i < 48000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 1 + Math.random() * 1.8;
      const bright = Math.random() > 0.48;
      cg.fillStyle = bright ? "rgba(255, 248, 228, 0.22)" : "rgba(115, 76, 28, 0.22)";
      cg.fillRect(x, y, r, r);
      bg.fillStyle = bright ? "rgba(240, 240, 240, 0.38)" : "rgba(52, 52, 52, 0.38)";
      bg.fillRect(x, y, r, r);
    }

    // سنگ‌ریزه‌های طبیعی پراکنده
    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const rx = 1.8 + Math.random() * 3.2;
      const ry = 1.2 + Math.random() * 2.2;
      cg.fillStyle = Math.random() > 0.5 ? "rgba(128, 106, 78, 0.34)" : "rgba(176, 154, 118, 0.34)";
      cg.beginPath();
      cg.ellipse(x, y, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
      cg.fill();

      bg.fillStyle = "rgba(248, 248, 248, 0.52)";
      bg.beginPath();
      bg.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      bg.fill();
    }

    const mapTex = new THREE.CanvasTexture(colorCanvas);
    mapTex.wrapS = mapTex.wrapT = THREE.RepeatWrapping;
    mapTex.repeat.set(780, 780);
    mapTex.anisotropy = maxAniso;

    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(780, 780);
    bumpTex.anisotropy = maxAniso;

    return { mapTex, bumpTex };
  }

  // ---- بافت دولایه طبیعی جریان آب رودخانه (عمق + موجک و کف لبه‌ها) ----
  function createWaterFlowTexture(THREE, maxAniso, repeatX = 480) {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 512;
    const g = c.getContext("2d");

    // طیف عمق طبیعی: کناره‌ها کم‌عمق و فیروزه‌ای روشن، وسط عمیق و آبی-سبز
    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, "rgba(180, 232, 240, 0.55)");
    grad.addColorStop(0.08, "rgba(62, 178, 198, 0.80)");
    grad.addColorStop(0.28, "rgba(20, 124, 156, 0.90)");
    grad.addColorStop(0.50, "rgba(11, 86, 118, 0.95)");
    grad.addColorStop(0.72, "rgba(20, 124, 156, 0.90)");
    grad.addColorStop(0.92, "rgba(62, 178, 198, 0.80)");
    grad.addColorStop(1.0, "rgba(180, 232, 240, 0.55)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 512);

    // جریان‌های طولی نرم و طبیعی آب
    for (let i = 0; i < 260; i++) {
      const x = Math.random() * 900;
      const y = 30 + Math.random() * 452;
      const len = 60 + Math.random() * 140;
      const w = 1.5 + Math.random() * 3.5;
      g.fillStyle = Math.random() > 0.45 ? "rgba(170, 236, 250, 0.22)" : "rgba(8, 60, 88, 0.20)";
      g.beginPath();
      g.ellipse(x + len * 0.5, y, len * 0.5, w, 0, 0, Math.PI * 2);
      g.fill();
    }

    // کف ملایم کنار ساحل‌ها
    for (let i = 0; i < 180; i++) {
      const x = Math.random() * 1000;
      const topSide = i % 2 === 0;
      const y = topSide ? (6 + Math.random() * 32) : (474 + Math.random() * 32);
      g.fillStyle = "rgba(235, 250, 255, 0.36)";
      g.beginPath();
      g.ellipse(x, y, 16 + Math.random() * 28, 2.2, 0, 0, Math.PI * 2);
      g.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, 1);
    tex.anisotropy = maxAniso;
    return tex;
  }

  function createWaterShimmerTexture(THREE, maxAniso, repeatX = 340) {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 256;
    const g = c.getContext("2d");
    g.clearRect(0, 0, 512, 256);

    for (let i = 0; i < 190; i++) {
      const x = Math.random() * 460;
      const y = 18 + Math.random() * 220;
      const len = 24 + Math.random() * 64;
      g.strokeStyle = "rgba(225, 248, 255, 0.30)";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + len * 0.5, y + (Math.random() - 0.5) * 8, x + len, y);
      g.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, 1);
    tex.anisotropy = maxAniso;
    return tex;
  }

  function createFoliageTexture(THREE, baseHex, lightHex, darkHex) {
    const size = 256;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    g.fillStyle = darkHex;
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 1800; i++) {
      const lx = Math.random() * size;
      const ly = Math.random() * size;
      const rx = 3.5 + Math.random() * 4.5;
      const ry = 1.8 + Math.random() * 2.4;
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

  function createRockGeometry(THREE, radius) {
    const geo = new THREE.IcosahedronGeometry(radius, 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n1 = Math.sin(vx * 0.35 + vy * 0.27) * Math.cos(vz * 0.31 - vx * 0.21);
      const n2 = Math.sin(vy * 0.72 + vz * 0.65) * 0.12;
      const scale = 0.85 + n1 * 0.22 + n2;
      // تخت کردن نسبی کف سنگ برای نشستن طبیعی روی زمین
      const flatY = vy < -radius * 0.35 ? vy * 0.62 : vy * scale;
      pos.setXYZ(i, vx * scale, flatY, vz * scale);
    }
    geo.computeVertexNormals();
    return geo;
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

  // ---- مرز مربعی منطقه مرکزی آماده ساخت‌وساز ----
  function buildHabitableSquareMarkers(THREE) {
    if (habitableSquareGroup) {
      scene.remove(habitableSquareGroup);
    }
    habitableSquareGroup = new THREE.Group();

    const h = habitableHalfSize;
    const stoneGeo = createRockGeometry(THREE, 11);
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xa38e6d, roughness: 0.94, flatShading: true });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x634022, roughness: 0.88 });
    const flagMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, roughness: 0.6, side: THREE.DoubleSide });
    const borderMat = new THREE.MeshBasicMaterial({ color: 0xeab308, transparent: true, opacity: 0.28, side: THREE.DoubleSide });

    // ۴ ضلع مربع روی زمین (خط مرزی ظریف)
    const borderWidth = 16;
    const fullLen = h * 2 + borderWidth;
    const horizGeo = new THREE.PlaneGeometry(fullLen, borderWidth);
    horizGeo.rotateX(-Math.PI * 0.5);
    const vertGeo = new THREE.PlaneGeometry(borderWidth, fullLen);
    vertGeo.rotateX(-Math.PI * 0.5);

    const northLine = new THREE.Mesh(horizGeo, borderMat);
    northLine.position.set(VALLEY_CENTER_X, 3.4, VALLEY_CENTER_Z - h);
    const southLine = new THREE.Mesh(horizGeo, borderMat);
    southLine.position.set(VALLEY_CENTER_X, 3.4, VALLEY_CENTER_Z + h);
    const westLine = new THREE.Mesh(vertGeo, borderMat);
    westLine.position.set(VALLEY_CENTER_X - h, 3.4, VALLEY_CENTER_Z);
    const eastLine = new THREE.Mesh(vertGeo, borderMat);
    eastLine.position.set(VALLEY_CENTER_X + h, 3.4, VALLEY_CENTER_Z);
    habitableSquareGroup.add(northLine, southLine, westLine, eastLine);

    // سنگ‌چین و تیرک‌های مرزی روی هر ۴ ضلع مربع
    const stepsPerSide = 16;
    for (let side = 0; side < 4; side++) {
      for (let i = 0; i < stepsPerSide; i++) {
        const t = -1 + (2 * i) / stepsPerSide;
        let mx = VALLEY_CENTER_X;
        let mz = VALLEY_CENTER_Z;
        if (side === 0) { mx += t * h; mz -= h; }
        else if (side === 1) { mx += h; mz += t * h; }
        else if (side === 2) { mx -= t * h; mz += h; }
        else { mx -= h; mz -= t * h; }

        const my = getTerrainHeight(mx, mz);
        const cairn = new THREE.Mesh(stoneGeo, stoneMat);
        cairn.scale.set(1.2, 0.65, 1.0);
        cairn.rotation.y = i * 1.1;
        cairn.position.set(mx, my + 3.5, mz);
        cairn.castShadow = true;
        cairn.receiveShadow = true;
        habitableSquareGroup.add(cairn);

        // تیرک پرچم‌دار در ۴ گوشه و میانه هر ضلع
        if (i === 0 || i === stepsPerSide / 2) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.6, 44, 7), postMat);
          post.position.set(mx, my + 22, mz);
          post.castShadow = true;
          habitableSquareGroup.add(post);

          const flag = new THREE.Mesh(new THREE.PlaneGeometry(18, 10), flagMat);
          flag.position.set(mx + 9, my + 38, mz);
          habitableSquareGroup.add(flag);
        }
      }
    }

    scene.add(habitableSquareGroup);
  }

  function buildSouthForestAndStreams(THREE, maxAniso) {
    const southEdgeZ = VALLEY_CENTER_Z + VALLEY_HALF;

    const streamPositions = [];
    const streamUvs = [];
    SOUTH_STREAMS_X.forEach((baseX, sIdx) => {
      const zStart = southEdgeZ - 1700;
      const zEnd = southEdgeZ + 4400;
      const steps = 70;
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

    const trunkGeo = new THREE.CylinderGeometry(3.2, 6.8, 38, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x593a20, roughness: 0.95 });
    const canopyGeo = new THREE.IcosahedronGeometry(28, 1);
    const dummy = new THREE.Object3D();

    const oakCount = 1300;
    const oakLeafMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#376e26", "#589c3b", "#1e4214"), roughness: 0.82 });
    const oakTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, oakCount);
    const oakC1 = new THREE.InstancedMesh(canopyGeo, oakLeafMat, oakCount);
    const oakC2 = new THREE.InstancedMesh(canopyGeo, oakLeafMat, oakCount);
    oakTrunks.castShadow = oakC1.castShadow = true;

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
    }
    [oakTrunks, oakC1, oakC2].forEach(m => { m.instanceMatrix.needsUpdate = true; scene.add(m); });

    const cypressCount = 1100;
    const cyLeafMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#265423", "#3d7a36", "#143312"), roughness: 0.84 });
    const cyTierGeo = new THREE.DodecahedronGeometry(20, 1);
    const cyTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, cypressCount);
    const cyT1 = new THREE.InstancedMesh(cyTierGeo, cyLeafMat, cypressCount);
    const cyT2 = new THREE.InstancedMesh(cyTierGeo, cyLeafMat, cypressCount);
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

      dummy.position.set(tx, ty + 46 * sc, tz);
      dummy.scale.set(sc * 1.15, sc * 1.2, sc * 1.15);
      dummy.updateMatrix();
      cyT1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 74 * sc, tz);
      dummy.scale.set(sc * 0.72, sc * 1.25, sc * 0.72);
      dummy.updateMatrix();
      cyT2.setMatrixAt(i, dummy.matrix);
    }
    [cyTrunks, cyT1, cyT2].forEach(m => { m.instanceMatrix.needsUpdate = true; scene.add(m); });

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
    const ffCount = 420;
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
    detailPropsGroup = new THREE.Group();
    const dummy = new THREE.Object3D();

    // بوته‌ها و خارهای صحرایی بیرون از مربع ساخت‌وساز
    const scrubCount = 2400;
    const bushes = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(4.2, 1), new THREE.MeshStandardMaterial({ color: 0x877442, roughness: 0.96 }), scrubCount);
    const thorns = new THREE.InstancedMesh(new THREE.ConeGeometry(1.6, 8.5, 5), new THREE.MeshStandardMaterial({ color: 0x6b5c33, roughness: 0.95 }), scrubCount);
    let placed = 0;
    for (let i = 0; i < scrubCount * 2 && placed < scrubCount; i++) {
      const bx = (Math.random() - 0.5) * (VALLEY_HALF * 1.94);
      const bz = 260 + Math.random() * (VALLEY_HALF * 1.88);
      if (squareDistFromCenter(bx, bz) < habitableHalfSize + 90) continue;
      const by = getTerrainHeight(bx, bz);
      const sc = 0.7 + Math.random() * 1.3;
      dummy.position.set(bx, by + 1.8 * sc, bz);
      dummy.rotation.set(0, Math.random() * 6, 0);
      dummy.scale.set(sc * 1.25, sc * 0.65, sc);
      dummy.updateMatrix();
      bushes.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(bx + 2.4, by + 3.2 * sc, bz - 1.4);
      dummy.rotation.set(0.2, Math.random() * 6, -0.15);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      thorns.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    bushes.count = thorns.count = placed;
    bushes.instanceMatrix.needsUpdate = thorns.instanceMatrix.needsUpdate = true;
    detailPropsGroup.add(bushes, thorns);

    // نیزارهای حاشیه رودخانه شمال
    const reedCoords = [];
    for (let x = -VALLEY_HALF + 300; x <= VALLEY_HALF - 300; x += 78) {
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
      detailPropsGroup.add(reeds);
    }

    // صخره‌ها و تخته‌سنگ‌های طبیعی و لایه‌دار (شکل‌دهی‌شده با نویز)
    const rockCount = 950;
    const rockGeo = createRockGeometry(THREE, 12);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x82725f, roughness: 0.94, flatShading: true });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    let rPlaced = 0;
    for (let i = 0; i < rockCount * 2 && rPlaced < rockCount; i++) {
      const rx = (Math.random() - 0.5) * 48000;
      const rz = (i % 3 === 0)
        ? (-500 - Math.random() * 2800)
        : (350 + Math.random() * 46500);
      if (squareDistFromCenter(rx, rz) < habitableHalfSize + 180) continue;
      const ry = getTerrainHeight(rx, rz);
      const sc = 0.8 + Math.random() * 2.3;
      dummy.position.set(rx, ry + sc * 2.2, rz);
      dummy.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * 6, (Math.random() - 0.5) * 0.4);
      dummy.scale.set(sc * (1.1 + Math.random() * 0.4), sc * (0.65 + Math.random() * 0.35), sc);
      dummy.updateMatrix();
      rocks.setMatrixAt(rPlaced, dummy.matrix);
      rPlaced++;
    }
    rocks.count = rPlaced;
    rocks.instanceMatrix.needsUpdate = true;
    detailPropsGroup.add(rocks);

    scene.add(detailPropsGroup);
  }

  // ---- حیات‌وحش واقع‌گرایانه و آناتومیک (بدون چهره کارتونی) ----
  function buildWildlifeAndBirds(THREE) {
    wildlifeRootGroup = new THREE.Group();
    scene.add(wildlifeRootGroup);

    wildlifeList = [];
    birdsList = [];
    butterfliesList = [];

    const darkEyeMat = new THREE.MeshStandardMaterial({ color: 0x120d0a, roughness: 0.12, metalness: 0.25 });
    const hoofMat = new THREE.MeshStandardMaterial({ color: 0x1c1714, roughness: 0.38, metalness: 0.1 });
    const muzzleDarkMat = new THREE.MeshStandardMaterial({ color: 0x261e1a, roughness: 0.55 });

    // ۱. ۱۲۰ ماهی در ۴ گونه واقعی داخل رودخانه شمال
    const fishSpecies = [
      { body: 0x628570, belly: 0xdbe7df, fin: 0xc26e17, spot: 0xb91c1c, scale: [0.52, 0.82, 2.4] },
      { body: 0xd98a18, belly: 0xfef3c7, fin: 0xc2410c, spot: 0x92400e, scale: [0.68, 0.98, 2.2] },
      { body: 0x8fa0b2, belly: 0xf1f5f9, fin: 0x38bdf8, spot: 0x475569, scale: [0.48, 0.78, 2.5] },
      { body: 0x726b44, belly: 0xe7e5d0, fin: 0xd4a91a, spot: 0x4d492c, scale: [0.60, 0.88, 2.3] }
    ];
    const baseFishGeo = new THREE.SphereGeometry(1.5, 14, 10);
    const finTriGeo = new THREE.ConeGeometry(0.9, 2.0, 4);

    for (let i = 0; i < 120; i++) {
      const sp = fishSpecies[i % fishSpecies.length];
      const fGrp = new THREE.Group();

      const bodyMat = new THREE.MeshStandardMaterial({ color: sp.body, roughness: 0.2, metalness: 0.5 });
      const bellyMat = new THREE.MeshStandardMaterial({ color: sp.belly, roughness: 0.28, metalness: 0.3 });
      const finMat = new THREE.MeshStandardMaterial({ color: sp.fin, roughness: 0.3, transparent: true, opacity: 0.85, side: THREE.DoubleSide });

      const body = new THREE.Mesh(baseFishGeo, bodyMat);
      body.scale.set(sp.scale[0], sp.scale[1], sp.scale[2]);
      fGrp.add(body);

      const belly = new THREE.Mesh(baseFishGeo, bellyMat);
      belly.scale.set(sp.scale[0] * 0.84, sp.scale[1] * 0.52, sp.scale[2] * 0.86);
      belly.position.set(0, -0.42, 0.08);
      fGrp.add(belly);

      const dorsal = new THREE.Mesh(finTriGeo, finMat);
      dorsal.scale.set(0.18, 1.0, 1.25);
      dorsal.position.set(0, 1.35, -0.2);
      dorsal.rotation.x = -0.55;
      fGrp.add(dorsal);

      [-1, 1].forEach(side => {
        const pec = new THREE.Mesh(finTriGeo, finMat);
        pec.scale.set(0.16, 0.8, 0.7);
        pec.position.set(side * 0.88, -0.42, 0.8);
        pec.rotation.z = side * 0.95;
        pec.rotation.x = -0.5;
        fGrp.add(pec);
      });

      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0, -sp.scale[2] * 1.38);
      [-1, 1].forEach(up => {
        const lobe = new THREE.Mesh(finTriGeo, finMat);
        lobe.scale.set(0.14, 1.1, 0.8);
        lobe.position.set(0, up * 0.48, -0.8);
        lobe.rotation.x = up > 0 ? -1.15 : -2.0;
        tailPivot.add(lobe);
      });
      fGrp.add(tailPivot);

      const x = (Math.random() - 0.5) * 44000;
      const z = riverCenterZ(x) + (Math.random() - 0.5) * 58;
      fGrp.position.set(x, -7.2 + Math.random() * 2.2, z);
      fGrp.scale.setScalar(1.3 + Math.random() * 0.6);
      wildlifeRootGroup.add(fGrp);

      wildlifeList.push({
        type: "fish", mesh: fGrp, tailPivot,
        speed: 14 + Math.random() * 18, dir: Math.random() > 0.5 ? 1 : -1, phase: Math.random() * 10
      });
    }

    // ۲. اسب واقع‌گرایانه با تناسب دقیق آناتومیک، سر کشیده، گردن قوس‌دار و دم مویی رشته‌ای
    function createRealisticHorse(coat) {
      const g = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: coat.body, roughness: 0.66, metalness: 0.04 });
      const maneMat = new THREE.MeshStandardMaterial({ color: coat.mane, roughness: 0.92 });
      const sockMat = new THREE.MeshStandardMaterial({ color: coat.sock || coat.mane, roughness: 0.78 });

      // تنه پیوسته و عضلانی (سینه، قفسه سینه، کمر و کپل)
      const torsoCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 6.7, -3.5),
        new THREE.Vector3(0, 6.45, -1.0),
        new THREE.Vector3(0, 6.55, 1.6),
        new THREE.Vector3(0, 7.0, 3.2)
      ]);
      const torsoTube = new THREE.Mesh(new THREE.TubeGeometry(torsoCurve, 14, 2.05, 14, false), bodyMat);
      torsoTube.scale.set(0.86, 1.06, 1.0);
      torsoTube.castShadow = true;
      g.add(torsoTube);

      // سینه و کپل گرد و پیوسته
      const chestCap = new THREE.Mesh(new THREE.SphereGeometry(2.0, 14, 12), bodyMat);
      chestCap.scale.set(0.84, 1.08, 1.05);
      chestCap.position.set(0, 6.85, 3.15);
      chestCap.castShadow = true;
      g.add(chestCap);

      const croupCap = new THREE.Mesh(new THREE.SphereGeometry(2.08, 14, 12), bodyMat);
      croupCap.scale.set(0.86, 1.06, 1.15);
      croupCap.position.set(0, 6.8, -3.45);
      croupCap.castShadow = true;
      g.add(croupCap);

      // جدوگاه و گردن قوس‌دار واقعی
      const neckCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 7.45, 2.85),
        new THREE.Vector3(0, 9.1, 4.35),
        new THREE.Vector3(0, 10.65, 5.45)
      ]);
      const neckGeo = new THREE.TubeGeometry(neckCurve, 12, 1.25, 12, false);
      // باریک شدن طبیعی گردن به سمت سر
      const nPos = neckGeo.attributes.position;
      for (let i = 0; i < nPos.count; i++) {
        const ny = nPos.getY(i);
        const t = Math.max(0, Math.min(1, (ny - 7.4) / 3.4));
        const taper = 1.08 - t * 0.44;
        nPos.setX(i, nPos.getX(i) * taper * 0.78);
      }
      neckGeo.computeVertexNormals();
      const neckMesh = new THREE.Mesh(neckGeo, bodyMat);
      neckMesh.castShadow = true;
      g.add(neckMesh);

      // یال طبیعی و رشته‌ای روی تیغه گردن
      for (let m = 0; m < 10; m++) {
        const t = m / 9;
        const pt = neckCurve.getPoint(t);
        const maneStrand = new THREE.Mesh(
          new THREE.ConeGeometry(0.24, 1.55, 5),
          maneMat
        );
        maneStrand.position.set(0.32, pt.y + 0.35, pt.z - 0.55);
        maneStrand.rotation.z = -0.55;
        maneStrand.rotation.x = -0.35;
        g.add(maneStrand);
      }

      // سر آناتومیک و کشیده اسب (فک، پیشانی و پوزه باریک بدون فرم کارتونی)
      const headGroup = new THREE.Group();
      headGroup.position.set(0, 10.75, 5.65);
      headGroup.rotation.x = 0.58; // زاویه طبیعی سر اسب

      const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 10), bodyMat);
      jaw.scale.set(0.76, 0.92, 1.05);
      jaw.position.set(0, 0.05, 0.2);
      headGroup.add(jaw);

      const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.84, 2.75, 12), bodyMat);
      bridge.rotation.x = Math.PI * 0.5;
      bridge.scale.set(0.78, 1.0, 0.95);
      bridge.position.set(0, -0.05, 1.55);
      bridge.castShadow = true;
      headGroup.add(bridge);

      const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.48, 10, 10), muzzleDarkMat);
      muzzle.scale.set(0.84, 0.92, 1.0);
      muzzle.position.set(0, -0.1, 2.95);
      headGroup.add(muzzle);

      // چشم‌های تیره و طبیعی داخل کاسه سر (بدون سفیدی کارتونی)
      [-0.58, 0.58].forEach(ex => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), darkEyeMat);
        eye.scale.set(0.65, 0.9, 1.15);
        eye.position.set(ex, 0.34, 0.88);
        headGroup.add(eye);

        // گوش‌های تیز و ظریف اسب
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.05, 7), bodyMat);
        ear.position.set(ex * 0.78, 1.15, -0.15);
        ear.rotation.x = -0.35;
        ear.rotation.z = -Math.sign(ex) * 0.18;
        headGroup.add(ear);
      });

      // کاکل پیشانی
      const forelock = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.1, 5), maneMat);
      forelock.position.set(0, 0.95, 0.52);
      forelock.rotation.x = 0.85;
      headGroup.add(forelock);

      g.add(headGroup);

      // دم مویی واقعی با رشته‌های خمیده و آبشاری (TubeGeometry)
      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 7.35, -5.25);

      for (let s = 0; s < 9; s++) {
        const angle = (s / 9) * Math.PI * 2;
        const spread = s === 0 ? 0 : 0.22;
        const len = 4.0 + (s % 3) * 0.55;
        const tCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(Math.cos(angle) * spread * 0.7, -0.8, -0.65),
          new THREE.Vector3(Math.cos(angle) * spread * 1.4, -len * 0.55, -0.95 - Math.sin(angle) * spread),
          new THREE.Vector3(Math.cos(angle) * spread * 1.8, -len, -0.75 - Math.sin(angle) * spread * 1.2)
        ]);
        const strand = new THREE.Mesh(new THREE.TubeGeometry(tCurve, 8, 0.14, 5, false), maneMat);
        tailPivot.add(strand);
      }
      g.add(tailPivot);

      // ۴ پای آناتومیک و کشیده با ران/بازو، زانو/مفصل، ساق باریک، بخلق و سم
      const legs = [];
      const legOffsets = [
        [-1.12, 3.1, 0, true], [1.12, 3.1, Math.PI, true],
        [-1.12, -3.35, Math.PI, false], [1.12, -3.35, 0, false]
      ];
      legOffsets.forEach(([lx, lz, phaseOffset, isFront]) => {
        const pivot = new THREE.Group();
        pivot.position.set(lx, 6.2, lz);

        const upper = new THREE.Mesh(
          new THREE.CylinderGeometry(isFront ? 0.58 : 0.72, 0.36, 2.7, 10),
          bodyMat
        );
        upper.position.set(0, -1.25, isFront ? 0 : -0.15);
        upper.rotation.x = isFront ? 0.05 : -0.16;
        upper.castShadow = true;
        pivot.add(upper);

        const knee = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), bodyMat);
        knee.position.set(0, -2.6, isFront ? 0.06 : -0.36);
        pivot.add(knee);

        const cannon = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 2.65, 10), sockMat);
        cannon.position.set(0, -3.95, isFront ? 0.04 : -0.22);
        cannon.rotation.x = isFront ? 0 : 0.1;
        cannon.castShadow = true;
        pivot.add(cannon);

        const pastern = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.25, 0.65, 8), sockMat);
        pastern.position.set(0, -5.45, isFront ? 0.16 : -0.02);
        pastern.rotation.x = -0.35;
        pivot.add(pastern);

        const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.4, 0.52, 10), hoofMat);
        hoof.position.set(0, -5.92, isFront ? 0.28 : 0.1);
        pivot.add(hoof);

        g.add(pivot);
        legs.push({ pivot, phaseOffset });
      });

      g.scale.setScalar(1.78);
      return { mesh: g, legs, tailPivot };
    }

    const horseCoats = [
      { body: 0x61331b, mane: 0x160e0a, sock: 0x24160f },
      { body: 0xe6e0d5, mane: 0xc9c2b6, sock: 0xd4cec2 },
      { body: 0x8f4c21, mane: 0x3b1c0b, sock: 0x5c3016 },
      { body: 0x211d1a, mane: 0x0e0c0b, sock: 0x161311 },
      { body: 0x7c5335, mane: 0x1c130d, sock: 0xe0d9cd }
    ];

    for (let i = 0; i < 44; i++) {
      const coat = horseCoats[i % horseCoats.length];
      const hObj = createRealisticHorse(coat);
      let x = (Math.random() - 0.5) * 42000;
      let z = 600 + Math.random() * 44000;
      if (squareDistFromCenter(x, z) < habitableHalfSize + 350) {
        x += (x >= 0 ? 1 : -1) * (habitableHalfSize + 600);
      }
      hObj.mesh.position.set(x, getTerrainHeight(x, z), z);
      wildlifeRootGroup.add(hObj.mesh);
      wildlifeList.push({
        type: "valley_animal", mesh: hObj.mesh, legs: hObj.legs, tailPivot: hObj.tailPivot,
        homeX: x, homeZ: z, angle: Math.random() * 6, speed: 22 + Math.random() * 14, radius: 420, phase: Math.random() * 10
      });
    }

    // ۳. آهو و کل و بز کوهی واقعی (سر ظریف، چشم تیره طبیعی، شاخ‌های قوس‌دار)
    function createRealisticHornedAnimal(opts) {
      const { bodyHex, bellyHex, scale, curvedHorns } = opts;
      const g = new THREE.Group();
      const mat = new THREE.MeshStandardMaterial({ color: bodyHex, roughness: 0.78 });
      const bellyMat = new THREE.MeshStandardMaterial({ color: bellyHex, roughness: 0.85 });
      const hornMat = new THREE.MeshStandardMaterial({ color: 0x241e19, roughness: 0.52 });

      const torso = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.5, 5.2, 12), mat);
      torso.rotation.x = Math.PI * 0.5;
      torso.scale.set(0.76, 1.0, 0.94);
      torso.position.set(0, 5.3, 0);
      torso.castShadow = true;
      g.add(torso);

      const frontCap = new THREE.Mesh(new THREE.SphereGeometry(1.45, 10, 10), mat);
      frontCap.scale.set(0.76, 0.94, 0.95);
      frontCap.position.set(0, 5.35, 2.45);
      const backCap = new THREE.Mesh(new THREE.SphereGeometry(1.5, 10, 10), mat);
      backCap.scale.set(0.76, 0.95, 1.0);
      backCap.position.set(0, 5.32, -2.45);
      g.add(frontCap, backCap);

      const belly = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.2, 4.6, 10), bellyMat);
      belly.rotation.x = Math.PI * 0.5;
      belly.scale.set(0.72, 1, 0.55);
      belly.position.set(0, 4.55, 0);
      g.add(belly);

      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 1.05, 3.4, 10), mat);
      neck.position.set(0, 7.25, 3.15);
      neck.rotation.x = 0.42;
      g.add(neck);

      const headGrp = new THREE.Group();
      headGrp.position.set(0, 8.85, 4.1);
      headGrp.rotation.x = 0.45;

      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.76, 10, 10), mat);
      skull.scale.set(0.78, 0.88, 1.05);
      headGrp.add(skull);

      const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.62, 1.65, 10), mat);
      snout.rotation.x = Math.PI * 0.5;
      snout.position.set(0, -0.08, 1.05);
      headGrp.add(snout);

      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), muzzleDarkMat);
      nose.position.set(0, -0.1, 1.88);
      headGrp.add(nose);

      [-0.48, 0.48].forEach(ex => {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), darkEyeMat);
        eye.position.set(ex, 0.22, 0.55);
        headGrp.add(eye);

        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.15, 6), mat);
        ear.position.set(ex * 1.1, 0.85, -0.2);
        ear.rotation.z = -Math.sign(ex) * 0.42;
        headGrp.add(ear);

        // شاخ‌های خمیده واقعی با TubeGeometry
        const hCurve = curvedHorns
          ? new THREE.CatmullRomCurve3([
              new THREE.Vector3(ex * 0.45, 0.65, 0.1),
              new THREE.Vector3(ex * 0.85, 2.4, -0.8),
              new THREE.Vector3(ex * 1.15, 3.1, -2.5),
              new THREE.Vector3(ex * 1.2, 2.0, -3.6)
            ])
          : new THREE.CatmullRomCurve3([
              new THREE.Vector3(ex * 0.42, 0.65, 0.1),
              new THREE.Vector3(ex * 0.65, 2.0, -0.4),
              new THREE.Vector3(ex * 0.52, 3.0, -0.15)
            ]);
        const hornMesh = new THREE.Mesh(new THREE.TubeGeometry(hCurve, 10, curvedHorns ? 0.16 : 0.11, 6, false), hornMat);
        headGrp.add(hornMesh);
      });

      g.add(headGrp);

      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.2, 6), bellyMat);
      tail.position.set(0, 5.4, -3.95);
      tail.rotation.x = Math.PI - 0.35;
      g.add(tail);

      const legs = [];
      [[-0.88, 2.35, 0], [0.88, 2.35, Math.PI], [-0.88, -2.45, Math.PI], [0.88, -2.45, 0]].forEach(([lx, lz, phaseOffset]) => {
        const pivot = new THREE.Group();
        pivot.position.set(lx, 5.1, lz);
        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.24, 2.5, 8), mat);
        upper.position.y = -1.25;
        upper.castShadow = true;
        const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 2.3, 8), mat);
        lower.position.y = -3.65;
        const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.25, 0.4, 8), hoofMat);
        hoof.position.set(0, -4.95, 0.06);
        pivot.add(upper, lower, hoof);
        g.add(pivot);
        legs.push({ pivot, phaseOffset });
      });

      g.scale.setScalar(scale);
      return { mesh: g, legs };
    }

    for (let i = 0; i < 42; i++) {
      const a = createRealisticHornedAnimal({ bodyHex: 0xc29050, bellyHex: 0xf2e8d2, scale: 1.52, curvedHorns: false });
      let x = (Math.random() - 0.5) * 42000;
      let z = 500 + Math.random() * 44000;
      if (squareDistFromCenter(x, z) < habitableHalfSize + 350) {
        z += (z >= VALLEY_CENTER_Z ? 1 : -1) * (habitableHalfSize + 550);
      }
      a.mesh.position.set(x, getTerrainHeight(x, z), z);
      wildlifeRootGroup.add(a.mesh);
      wildlifeList.push({
        type: "valley_animal", mesh: a.mesh, legs: a.legs,
        homeX: x, homeZ: z, angle: Math.random() * 6, speed: 18 + Math.random() * 11, radius: 340, phase: Math.random() * 10
      });
    }

    for (let i = 0; i < 36; i++) {
      const a = createRealisticHornedAnimal({ bodyHex: 0x827b72, bellyHex: 0xd1cbc1, scale: 1.62, curvedHorns: true });
      const x = (Math.random() - 0.5) * 44000;
      const z = -680 - Math.random() * 2800;
      a.mesh.position.set(x, getTerrainHeight(x, z), z);
      wildlifeRootGroup.add(a.mesh);
      wildlifeList.push({
        type: "mountain_animal", mesh: a.mesh, legs: a.legs,
        homeX: x, homeZ: z, angle: Math.random() * 6, speed: 11 + Math.random() * 8, radius: 260, phase: Math.random() * 10
      });
    }

    // ۴. پرندگان و عقاب‌ها
    const birdMat = new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.7 });
    const wingGeo = new THREE.BoxGeometry(11, 0.42, 4.0);
    wingGeo.translate(5.5, 0, 0);
    for (let i = 0; i < 42; i++) {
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
      wildlifeRootGroup.add(bGrp);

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

    // ۵. پروانه‌ها
    const bfColors = [0xfacc15, 0xf472b6, 0x38bdf8, 0xfb923c];
    const bfWingGeo = new THREE.PlaneGeometry(3.4, 2.6);
    bfWingGeo.translate(1.7, 0, 0);
    for (let i = 0; i < 48; i++) {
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
      wildlifeRootGroup.add(bfGrp);

      butterfliesList.push({
        mesh: bfGrp, lw, rw, homeX: bx, homeZ: bz, baseY: by,
        angle: Math.random() * 6, phase: Math.random() * 10
      });
    }
  }

  function buildWeatherEffects(THREE) {
    const rainCount = 2400;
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

    const snowCount = 1800;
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

    const dustCount = 420;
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

    if (now.getHours() === 6 && now.getMinutes() <= 5 && lastRoosterDateKey !== dateKey) {
      lastRoosterDateKey = dateKey;
      if (roosterSoundEl) {
        roosterSoundEl.currentTime = 0;
        roosterSoundEl.play().catch(() => {});
      }
    }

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

    // بهینه‌سازی هوشمند سایه برای جلوگیری از لگ در دورنمایی کامل
    const shouldCastShadow = camDist < 14000;
    if (sunLight.castShadow !== shouldCastShadow) {
      sunLight.castShadow = shouldCastShadow;
    }
    if (shouldCastShadow) {
      const shadowHalf = Math.min(4800, Math.max(240, Math.round((camDist * 1.35) / 60) * 60));
      const movedEnough = Math.abs(targetX - lastShadowCamX) > shadowHalf * 0.12 ||
                          Math.abs(targetZ - lastShadowCamZ) > shadowHalf * 0.12 ||
                          Math.abs(shadowHalf - lastShadowHalf) > 120;
      if (movedEnough) {
        lastShadowCamX = targetX;
        lastShadowCamZ = targetZ;
        lastShadowHalf = shadowHalf;
        sunLight.shadow.camera.left = -shadowHalf;
        sunLight.shadow.camera.right = shadowHalf;
        sunLight.shadow.camera.top = shadowHalf;
        sunLight.shadow.camera.bottom = -shadowHalf;
        sunLight.shadow.camera.updateProjectionMatrix();
        sunLight.target.position.set(targetX, currentLookY, targetZ);
      }
    }

    const overcastDim = 1 - overcastFactor * 0.32;
    const sunOffsetDist = Math.min(18000, Math.max(3600, camDist * 1.8));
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
      rainPoints.visible = rainIntensity > 0.05 && camDist < 16000;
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
      snowPoints.visible = snowIntensity > 0.05 && camDist < 16000;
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
      dustPoints.visible = !isNight && rainIntensity < 0.2 && snowIntensity < 0.2 && camDist < 6500;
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
    // محدود کردن pixelRatio به ۲ برای فریم‌ریت ۶۰ ثابت بدون افت وضوح
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 4);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xcfb586);

    camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 3, 360000);

    hemiLight = new THREE.HemisphereLight(0xfff6dd, 0x8a6a3d, 0.76);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfff1cc, 1.45);
    sunLight.position.set(2400, 3800, VALLEY_CENTER_Z + 2000);
    sunLight.target.position.set(VALLEY_CENTER_X, 0, VALLEY_CENTER_Z);
    scene.add(sunLight.target);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 100;
    sunLight.shadow.camera.far = 42000;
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

    const cHabitable = new THREE.Color(0xd9ba7c);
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
      const sqDist = squareDistFromCenter(wx, wz);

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
      } else if (sqDist < habitableHalfSize * 1.06) {
        const hBlend = 1 - smoothstep(habitableHalfSize * 0.90, habitableHalfSize * 1.06, sqDist);
        const lushTint = fbm(wx * 0.0014, wz * 0.0014, 2) * 0.25;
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
        bumpScale: 2.4,
        roughness: 0.9,
        metalness: 0.03
      })
    );
    terrainMesh.position.set(VALLEY_CENTER_X, 0, VALLEY_CENTER_Z);
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    // لایه اصلی رودخانه + لایه موجک و درخشش سطحی برای جریان طبیعی آب
    const waterGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, 2, 380, 2);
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
        color: 0x2ca8c8,
        map: createWaterFlowTexture(THREE, maxAniso, 480),
        roughness: 0.12,
        metalness: 0.25,
        transparent: true,
        opacity: 0.84
      })
    );
    waterMesh.receiveShadow = true;
    scene.add(waterMesh);

    waterShimmerMesh = new THREE.Mesh(
      waterGeo,
      new THREE.MeshBasicMaterial({
        map: createWaterShimmerTexture(THREE, maxAniso, 340),
        transparent: true,
        opacity: 0.65,
        depthWrite: false
      })
    );
    waterShimmerMesh.position.y = 0.6;
    scene.add(waterShimmerMesh);

    buildHabitableSquareMarkers(THREE);
    buildSouthForestAndStreams(THREE, maxAniso);
    buildDesertDetails(THREE);
    buildWildlifeAndBirds(THREE);
    buildWeatherEffects(THREE);

    isSceneBuilt = true;
  }

  function updateWildlifeAndBirds(dt, nowSec) {
    // سیستم LOD: در دورنمایی خیلی بالا، موجودات ریز و بوته‌های خیلی کوچک پردازش نشوند تا لگ صفر شود
    const showWildlife = camDist < 12000;
    if (wildlifeRootGroup) wildlifeRootGroup.visible = showWildlife;
    if (detailPropsGroup) detailPropsGroup.visible = camDist < 28000;
    if (!showWildlife) return;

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
          const distFromCenter = squareDistFromCenter(w.homeX, w.homeZ);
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
            w.legs[l].pivot.rotation.x = Math.sin(nowSec * (w.speed * 0.36) + w.legs[l].phaseOffset) * 0.42;
          }
        }
        if (w.tailPivot) {
          w.tailPivot.rotation.z = Math.sin(nowSec * 3.4 + w.phase) * 0.16;
          w.tailPivot.rotation.x = Math.sin(nowSec * 2.0 + w.phase) * 0.06;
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

  function updateCamera(dt) {
    if (!camera) return;
    // نرم‌سازی مستقل از فریم‌ریت برای زوم و دورنمایی کاملاً روان
    const smooth = 1 - Math.exp(-9 * dt);
    camDist += (targetCamDist - camDist) * smooth;

    const desiredGroundY = Math.max(0, getTerrainHeight(targetX, targetZ));
    currentLookY += (desiredGroundY - currentLookY) * smooth;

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
      updateCamera(dt);
      updateTimeAndWeather(dt, nowSec);
      updateWildlifeAndBirds(dt, nowSec);
      updateSpatialAudio(dt);
      if (waterMesh && waterMesh.material && waterMesh.material.map) {
        waterMesh.material.map.offset.x -= dt * 0.58;
      }
      if (waterShimmerMesh && waterShimmerMesh.material && waterShimmerMesh.material.map) {
        waterShimmerMesh.material.map.offset.x -= dt * 0.92;
        waterShimmerMesh.material.map.offset.y = Math.sin(nowSec * 0.8) * 0.03;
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
      const factor = e.deltaY > 0 ? 1.22 : 0.80;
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
      targetCamDist = Math.max(MIN_CAM_DIST, targetCamDist * 0.64);
      if (api && api.playChime) api.playChime(622, 0.08);
    });
    document.getElementById("btn-village-zoom-out").addEventListener("click", () => {
      initEnvironmentAudio();
      targetCamDist = Math.min(MAX_CAM_DIST, targetCamDist * 1.55);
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
    getHabitableHalfSize() {
      return habitableHalfSize;
    },
    setHabitableHalfSize(r) {
      habitableHalfSize = Math.max(1200, Math.min(VALLEY_HALF - 1500, Number(r) || 2200));
      if (isSceneBuilt && THREE_LIB) buildHabitableSquareMarkers(THREE_LIB);
    },
    getHabitableRadius() {
      return habitableHalfSize;
    },
    setHabitableRadius(r) {
      habitableHalfSize = Math.max(1200, Math.min(VALLEY_HALF - 1500, Number(r) || 2200));
      if (isSceneBuilt && THREE_LIB) buildHabitableSquareMarkers(THREE_LIB);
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
