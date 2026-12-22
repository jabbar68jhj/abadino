/* =========================================================
   آبادینو | ماژول مستقل زمین، کوهپایه قهوه‌ای و سیستم خشکسالی (village-terrain.js)
   - رنگ شطرنجی دقیق (#a37e3f / #967237) روی زمین اصلی و تفکیک واضح کوهپایه قهوه‌ای
   - بهینه‌سازی سنگین برای موبایل (کاهش شدید مصرف رم GPU و افزایش چشمگیر فریم‌ریت)
   - توابع دقیق لبه‌های شمالی و جنوبی رودخانه برای اتصال راه و تأمین آب جوی‌ها
   - سیستم خشکسالی: قطع کامل بارش و خشک شدن تدریجی آب رودخانه
   ========================================================= */

window.ABADINO_TERRAIN = (() => {
  const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");

  const VALLEY_CENTER_X = 0;
  const VALLEY_CENTER_Z = 0;
  const NORTH_MOUNTAIN_Z = -50000;
  const SOUTH_RIVER_Z = 50000;
  const PLAYABLE_HALF_X = 50000;

  // مرزهای دقیق کوهپایه قهوه‌ای (جدا از زمین اصلی) و نوار مجاز مادرچاه
  const FOOTHILL_START_Z = -34000;
  const FOOTHILL_MOTHER_WELL_MAX_Z = -35200; // بلافاصله بعد از مرز زمین اصلی داخل کوهپایه قهوه‌ای
  const FOOTHILL_MOTHER_WELL_MIN_Z = -39600; // اجازه ندادن به ساخت مادرچاه خیلی بالاتر روی کوه
  const FOOTHILL_MAX_BUILD_Z = -41500;       // سقف ساخت‌وساز داخل کوهپایه (قبل از صخره‌های تند کوه)

  const TERRAIN_SIZE = 200000;
  const TERRAIN_SEGS = isMobileDevice ? 150 : 220;

  let terrainMesh = null;
  let terrainHeightGrid = null;
  let waterMesh = null;
  let waterShimmerMesh = null;
  let rainPoints = null;
  let snowPoints = null;
  let dustPoints = null;
  let forestMeshes = [];
  let forestBaseMatrices = [];
  let forestVisTimer = 0;
  let lastForestCamX = 1e9, lastForestCamZ = 1e9;
  let zeroMatrix = null;

  let weatherState = 0;
  let weatherTimer = 270;
  let overcastFactor = 0;
  let rainIntensity = 0;
  let snowIntensity = 0;
  let lightningTimer = 5;
  let lightningFlash = 0;

  // سیستم خشکسالی دوره‌ای
  let droughtActive = false;
  let droughtTimer = 420; // شروع اولین خشکسالی پس از ۷ دقیقه
  let droughtFactor = 0;

  // کش تنظیمات و رنگ‌های آماده برای حذف تخصیص حافظه در هر فریم (افزایش FPS)
  let cachedRealDayNight = false;
  let lastSettingsCheckMs = 0;
  let tmpSkyCol = null;
  let tmpOvercastCol = null;
  let tmpDroughtCol = null;
  let tmpLightningCol = null;

  function isDroughtActive() { return droughtActive; }
  function getDroughtInfo() {
    return { active: droughtActive, remainingSec: Math.max(0, Math.ceil(droughtTimer)), factor: droughtFactor };
  }

  function isRealDayNightEnabled() {
    const now = performance.now();
    if (now - lastSettingsCheckMs < 1500) return cachedRealDayNight;
    lastSettingsCheckMs = now;
    try {
      const s = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null");
      cachedRealDayNight = Boolean(s && s.realDayNight);
    } catch (e) { cachedRealDayNight = false; }
    return cachedRealDayNight;
  }

  function hash2(x, y) {
    const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return h - Math.floor(h);
  }

  function noise2D(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  function fbm(x, y, octaves = 3) {
    let val = 0, amp = 0.5, freq = 1;
    for (let i = 0; i < octaves; i++) { val += amp * noise2D(x * freq, y * freq); freq *= 2.07; amp *= 0.48; }
    return val;
  }

  function ridgedNoise(x, y, octaves = 3) {
    let val = 0, amp = 0.55, freq = 1;
    for (let i = 0; i < octaves; i++) { const n = noise2D(x * freq, y * freq) * 2 - 1; val += amp * (1 - Math.abs(n)); freq *= 2.13; amp *= 0.46; }
    return val;
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function riverCenterZ(x) {
    return (SOUTH_RIVER_Z - 1400) + Math.sin(x * 0.000055) * 1800 + Math.cos(x * 0.000025 + 1.2) * 1200 + (fbm(x * 0.00012, 19.7, 3) - 0.5) * 1600;
  }

  function riverHalfWidth(x) {
    return 1120 + Math.pow(fbm(x * 0.000085, 8.3, 3), 1.15) * 1350 + ((Math.sin(x * 0.00011 + 0.7) + 1) * 0.5) * 380;
  }

  // لبه دقیق شمالی و جنوبی آب رودخانه (هماهنگ با مش واقعی آب برای اتصال راه و جوی آب به رودخانه)
  function getRiverNorthBankZ(x) {
    return riverCenterZ(x) - (riverHalfWidth(x) * 1.6 + 60);
  }

  function getRiverSouthBankZ(x) {
    return riverCenterZ(x) + (riverHalfWidth(x) + 60);
  }

  function isPointInRiverWater(x, z, margin = 0) {
    return z >= (getRiverNorthBankZ(x) - margin) && z <= (getRiverSouthBankZ(x) + margin);
  }

  function getSouthForestDepth(x) {
    return 11500 + Math.sin(x * 0.000048 + 0.9) * 3200 + fbm(x * 0.000075, 41.2, 3) * 10500;
  }

  function squareDistFromCenter(x, z) {
    return Math.max(Math.abs(x - VALLEY_CENTER_X), Math.abs(z - VALLEY_CENTER_Z));
  }

  function getFoothillBounds() {
    return {
      startZ: FOOTHILL_START_Z,
      motherWellMaxZ: FOOTHILL_MOTHER_WELL_MAX_Z,
      motherWellMinZ: FOOTHILL_MOTHER_WELL_MIN_Z,
      maxBuildZ: FOOTHILL_MAX_BUILD_Z
    };
  }

  // آیا نقطه دقیقاً در محدوده کوهپایه قهوه‌ای (جدا از زمین اصلی) قرار دارد؟
  function isInFoothillZone(x, z) {
    if (x < -PLAYABLE_HALF_X + 500 || x > PLAYABLE_HALF_X - 500) return false;
    return z <= FOOTHILL_START_Z - 180 && z >= FOOTHILL_MAX_BUILD_Z;
  }

  // آیا نقطه در نوار مجاز ساخت مادرچاه (کوهپایه قهوه‌ای، درست بعد از مرز زمین و نه خیلی بالاتر) است؟
  function isMotherWellZone(x, z) {
    if (x < -PLAYABLE_HALF_X + 500 || x > PLAYABLE_HALF_X - 500) return false;
    return z <= FOOTHILL_MOTHER_WELL_MAX_Z && z >= FOOTHILL_MOTHER_WELL_MIN_Z;
  }

  // آیا نقطه در زمین اصلی دشت (پایین‌تر از مرز کوهپایه) قرار دارد؟
  function isInMainPlainZone(x, z) {
    if (Math.abs(z) < 108) return false;
    return x >= -PLAYABLE_HALF_X + 500 && x <= PLAYABLE_HALF_X - 500 && z > FOOTHILL_START_Z && z <= 46500;
  }

  function isPointBuildable(x, z) {
    if (Math.abs(z) < 108) return false;
    return x >= -PLAYABLE_HALF_X + 500 && x <= PLAYABLE_HALF_X - 500 && z >= FOOTHILL_MAX_BUILD_Z && z <= 46500;
  }

  function getTerrainHeight(x, z) {
    let h = 0;
    const foothillStartZ = FOOTHILL_START_Z, foothillPeakZ = -52000;
    if (z < foothillStartZ && z > -64000) {
      const slopeT = smoothstep(foothillStartZ, foothillPeakZ, z) * (1 - smoothstep(-57000, -64000, z));
      h += Math.pow(slopeT, 1.55) * 920 * (0.72 + fbm(x * 0.00014, z * 0.00014, 3) * 0.56);
    }

    const rows = [
      { zOff: 3200,  amp: 0.75, freq: 0.00028, wScale: 0.68, seed: 3.1 },
      { zOff: -2400, amp: 1.38, freq: 0.00023, wScale: 0.72, seed: 12.4 },
      { zOff: -8200, amp: 1.52, freq: 0.00020, wScale: 0.70, seed: 27.9 }
    ];

    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const spineZ = (NORTH_MOUNTAIN_Z + row.zOff) + Math.sin(x * 0.000045 + r * 1.4) * 2200 + (noise2D(x * 0.00009, row.seed) - 0.5) * 3600;
      const thickness = (6400 + noise2D(x * 0.00008, row.seed + 5) * 5800) * row.wScale;
      const distRow = Math.abs(z - spineZ);
      if (distRow < thickness) {
        const mask = 1 - smoothstep(thickness * 0.06, thickness, distRow);
        const macroPeaks = 0.42 + Math.pow(noise2D(x * 0.00007 + r, z * 0.00007), 1.35) * 1.85;
        const peakH = (Math.pow(ridgedNoise(x * row.freq, z * row.freq, 3), 1.28) * 5800 * macroPeaks + ridgedNoise(x * (row.freq * 2.2), z * (row.freq * 2.2), 2) * 980 + 240) * row.amp;
        h += Math.pow(mask, 1.25) * peakH;
      }
    }

    const rz = riverCenterZ(x), rw = riverHalfWidth(x), dzRiver = z - rz;
    const absRiverDist = dzRiver < 0 ? Math.abs(dzRiver) / 1.6 : dzRiver;
    if (absRiverDist < rw + 280) {
      const dropT = Math.pow(smoothstep(rw + 280, rw - 160, absRiverDist), 1.3);
      h = h * (1 - dropT) + (-38) * dropT;
    }

    const edgeDist = Math.max(Math.abs(x - VALLEY_CENTER_X), Math.abs(z - VALLEY_CENTER_Z));
    const edgeBlend = smoothstep(TERRAIN_SIZE * 0.44, TERRAIN_SIZE * 0.495, edgeDist);
    return h * (1 - edgeBlend) + (-18) * edgeBlend;
  }

  // محاسبه دقیق ارتفاع روی مثلث‌های واقعی مش زمین (رفع کامل باگ فرورفتن سازه‌ها در شیب کوهپایه)
  function getRenderedTerrainHeight(x, z) {
    if (!terrainHeightGrid) return getTerrainHeight(x, z);
    const half = TERRAIN_SIZE * 0.5;
    const cellSize = TERRAIN_SIZE / TERRAIN_SEGS;
    const gx = (x - VALLEY_CENTER_X + half) / cellSize;
    const gz = (z - VALLEY_CENTER_Z + half) / cellSize;
    if (gx < 0 || gz < 0 || gx >= TERRAIN_SEGS || gz >= TERRAIN_SEGS) {
      return getTerrainHeight(x, z);
    }

    const ix = Math.floor(gx);
    const iz = Math.floor(gz);
    const fx = gx - ix;
    const fz = gz - iz;
    const stride = TERRAIN_SEGS + 1;

    const ya = terrainHeightGrid[iz * stride + ix];
    const yb = terrainHeightGrid[(iz + 1) * stride + ix];
    const yc = terrainHeightGrid[(iz + 1) * stride + (ix + 1)];
    const yd = terrainHeightGrid[iz * stride + (ix + 1)];

    // مطابق با مثلث‌بندی دقیق PlaneGeometry در Three.js: (a, b, d) و (b, c, d)
    if (fx + fz <= 1) {
      return ya + (yd - ya) * fx + (yb - ya) * fz;
    }
    return yc + (yb - yc) * (1 - fx) + (yd - yc) * (1 - fz);
  }

  // محاسبه اطلاعات کامل استقرار سازه روی شیب (حداکثر ارتفاع برای جلوگیری از فرورفتن، عمق پی، و زاویه شیب)
  function getTerrainPlacementData(x, z, halfW = 18, halfD = 18) {
    const hw = Math.max(6, Number(halfW) || 18);
    const hd = Math.max(6, Number(halfD) || 18);
    const centerY = getRenderedTerrainHeight(x, z);
    const yNW = getRenderedTerrainHeight(x - hw, z - hd);
    const yNE = getRenderedTerrainHeight(x + hw, z - hd);
    const ySW = getRenderedTerrainHeight(x - hw, z + hd);
    const ySE = getRenderedTerrainHeight(x + hw, z + hd);
    const yN = getRenderedTerrainHeight(x, z - hd);
    const yS = getRenderedTerrainHeight(x, z + hd);
    const yW = getRenderedTerrainHeight(x - hw, z);
    const yE = getRenderedTerrainHeight(x + hw, z);

    const maxY = Math.max(centerY, yNW, yNE, ySW, ySE, yN, yS, yW, yE);
    const minY = Math.min(centerY, yNW, yNE, ySW, ySE, yN, yS, yW, yE);
    const avgY = (centerY + yNW + yNE + ySW + ySE) / 5;
    const slopeX = Math.atan2(yE - yW, hw * 2);
    const slopeZ = Math.atan2(yS - yN, hd * 2);
    const drop = Math.max(0, maxY - minY);

    return {
      centerY,
      minY,
      maxY,
      avgY,
      slopeX,
      slopeZ,
      drop,
      skirtHeight: drop > 0.5 ? drop + 6 : 0
    };
  }

  function freezeStatic(obj) { obj.matrixAutoUpdate = false; obj.updateMatrix(); }

  function createKarizCheckerTextures(THREE, maxAniso) {
    const size = isMobileDevice ? 128 : 256, c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d"), half = size / 2;
    ctx.fillStyle = "#a37e3f"; ctx.fillRect(0, 0, half, half); ctx.fillRect(half, half, half, half);
    ctx.fillStyle = "#967237"; ctx.fillRect(half, 0, half, half); ctx.fillRect(0, half, half, half);

    const mapTex = new THREE.CanvasTexture(c);
    mapTex.wrapS = mapTex.wrapT = THREE.RepeatWrapping;
    const rep = TERRAIN_SIZE / 72, alignOff = -((rep * 0.5) % 1);
    mapTex.repeat.set(rep, rep); mapTex.offset.set(alignOff, alignOff); mapTex.anisotropy = maxAniso;

    const infiniteMapTex = new THREE.CanvasTexture(c);
    infiniteMapTex.wrapS = infiniteMapTex.wrapT = THREE.RepeatWrapping;
    const infRep = 1800000 / 72, infOff = -((infRep * 0.5) % 1);
    infiniteMapTex.repeat.set(infRep, infRep); infiniteMapTex.offset.set(infOff, infOff); infiniteMapTex.anisotropy = maxAniso;
    return { mapTex, infiniteMapTex };
  }

  function createFoliageTexture(THREE, baseHex, lightHex, darkHex) {
    const size = isMobileDevice ? 128 : 256, c = document.createElement("canvas"); c.width = c.height = size;
    const g = c.getContext("2d"); g.fillStyle = darkHex; g.fillRect(0, 0, size, size);
    const dots = isMobileDevice ? 520 : 1400;
    for (let i = 0; i < dots; i++) {
      g.fillStyle = Math.random() > 0.62 ? lightHex : (Math.random() > 0.25 ? baseHex : darkHex);
      g.save(); g.translate(Math.random() * size, Math.random() * size); g.rotate(Math.random() * Math.PI);
      g.beginPath(); g.ellipse(0, 0, 3.2 + Math.random() * 4.5, 1.6 + Math.random() * 2.4, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2); return tex;
  }

  function createWaterFlowTexture(THREE, maxAniso, repeatX = 120) {
    const c = document.createElement("canvas"); c.width = isMobileDevice ? 256 : 512; c.height = isMobileDevice ? 128 : 256;
    const g = c.getContext("2d"), grad = g.createLinearGradient(0, 0, 0, c.height);
    grad.addColorStop(0.0, "rgba(64, 200, 220, 0.0)"); grad.addColorStop(0.12, "rgba(32, 174, 204, 0.72)");
    grad.addColorStop(0.48, "rgba(18, 146, 180, 0.85)"); grad.addColorStop(0.88, "rgba(32, 174, 204, 0.72)"); grad.addColorStop(1.0, "rgba(64, 200, 220, 0.0)");
    g.fillStyle = grad; g.fillRect(0, 0, c.width, c.height);
    const scaleX = c.width / 512, scaleY = c.height / 256;
    for (let i = 0; i < 140; i++) {
      const x = Math.random() * 440 * scaleX, y = (26 + Math.random() * 204) * scaleY, len = (42 + Math.random() * 90) * scaleX;
      g.fillStyle = Math.random() > 0.4 ? "rgba(185, 246, 255, 0.36)" : "rgba(10, 92, 124, 0.24)";
      g.beginPath(); g.ellipse(x + len * 0.5, y, len * 0.5, (1.8 + Math.random() * 2.8) * scaleY, 0, 0, Math.PI * 2); g.fill();
    }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(repeatX, 1); tex.anisotropy = maxAniso; return tex;
  }

  function createWaterShimmerTexture(THREE, maxAniso, repeatX = 95) {
    const c = document.createElement("canvas"); c.width = isMobileDevice ? 256 : 512; c.height = isMobileDevice ? 128 : 256;
    const g = c.getContext("2d");
    const scaleX = c.width / 512, scaleY = c.height / 256;
    for (let i = 0; i < 120; i++) {
      const x = Math.random() * 440 * scaleX, y = (32 + Math.random() * 192) * scaleY, len = (32 + Math.random() * 78) * scaleX;
      g.strokeStyle = "rgba(230, 252, 255, 0.48)"; g.lineWidth = 2.0 * scaleY;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len * 0.5, y + (Math.random() - 0.5) * 10 * scaleY, x + len, y); g.stroke();
    }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(repeatX, 1); tex.anisotropy = maxAniso; return tex;
  }

  function createSnowflakeTexture(THREE) {
    const c = document.createElement("canvas"); c.width = c.height = 32;
    const g = c.getContext("2d"), grad = g.createRadialGradient(16, 16, 2, 16, 16, 14);
    grad.addColorStop(0, "rgba(255,255,255,1)"); grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c);
  }

  function createRaindropTexture(THREE) {
    const c = document.createElement("canvas"); c.width = 8; c.height = 32;
    const g = c.getContext("2d"), grad = g.createLinearGradient(4, 0, 4, 32);
    grad.addColorStop(0, "rgba(200,235,255,0)"); grad.addColorStop(0.5, "rgba(210,240,255,0.85)"); grad.addColorStop(1, "rgba(255,255,255,0.2)");
    g.fillStyle = grad; g.fillRect(3, 0, 2, 32); return new THREE.CanvasTexture(c);
  }

  function createSoftDotTexture(THREE, innerColor) {
    const c = document.createElement("canvas"); c.width = c.height = 32;
    const g = c.getContext("2d"), grad = g.createRadialGradient(16, 16, 1, 16, 16, 15);
    grad.addColorStop(0, innerColor); grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c);
  }

  // جنگل جنوب با بهینه‌سازی ویژه موبایل (جلوگیری از فشار شدید به GPU و بسته شدن ناگهانی اپ)
  function buildSouthVastForest(THREE, scene) {
    const trunkGeo = new THREE.CylinderGeometry(4.0, 8.0, 46, isMobileDevice ? 5 : 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.92, flatShading: true });
    const icoDetail = isMobileDevice ? 0 : 1;
    const canopyGeo = new THREE.IcosahedronGeometry(34, icoDetail);
    const cyTierGeo = new THREE.IcosahedronGeometry(25, icoDetail);
    const undergrowthGeo = new THREE.IcosahedronGeometry(17, 0);
    const dummy = new THREE.Object3D(), forestSpanX = TERRAIN_SIZE * 0.94;
    const sizeBoost = isMobileDevice ? 1.28 : 1.0;

    const oakCount = isMobileDevice ? 600 : 3800;
    const oakLeafMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#2f661e", "#4e8f30", "#18380e"), roughness: 0.82, flatShading: true });
    const oakTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, oakCount);
    const oakC1 = new THREE.InstancedMesh(canopyGeo, oakLeafMat, oakCount);
    const oakC2 = new THREE.InstancedMesh(canopyGeo, oakLeafMat, oakCount);
    for (let i = 0; i < oakCount; i++) {
      const tx = (Math.random() - 0.5) * forestSpanX, tz = riverCenterZ(tx) + riverHalfWidth(tx) + 200 + Math.pow(Math.random(), 0.85) * getSouthForestDepth(tx), ty = getRenderedTerrainHeight(tx, tz), sc = (0.9 + Math.random() * 1.65) * sizeBoost, rot = Math.random() * Math.PI * 2;
      dummy.position.set(tx, ty + 21 * sc, tz); dummy.rotation.set(0, rot, 0); dummy.scale.set(sc, sc, sc); dummy.updateMatrix(); oakTrunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, ty + 56 * sc, tz); dummy.scale.set(sc * 1.2, sc * 0.94, sc * 1.14); dummy.updateMatrix(); oakC1.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx + Math.cos(rot) * 18 * sc, ty + 45 * sc, tz + Math.sin(rot) * 18 * sc); dummy.scale.set(sc * 0.86, sc * 0.76, sc * 0.86); dummy.updateMatrix(); oakC2.setMatrixAt(i, dummy.matrix);
    }
    [oakTrunks, oakC1, oakC2].forEach(m => {
      m.instanceMatrix.needsUpdate = true;
      freezeStatic(m);
      scene.add(m);
      forestMeshes.push(m);
      forestBaseMatrices.push(new Float32Array(m.instanceMatrix.array));
    });

    const cypressCount = isMobileDevice ? 400 : 3000;
    const cyLeafMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#204d1b", "#387330", "#102b0d"), roughness: 0.84, flatShading: true });
    const cyTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, cypressCount);
    const cyT1 = new THREE.InstancedMesh(cyTierGeo, cyLeafMat, cypressCount);
    const cyT2 = new THREE.InstancedMesh(cyTierGeo, cyLeafMat, cypressCount);
    for (let i = 0; i < cypressCount; i++) {
      const tx = (Math.random() - 0.5) * forestSpanX, tz = riverCenterZ(tx) + riverHalfWidth(tx) + 240 + Math.pow(Math.random(), 0.9) * getSouthForestDepth(tx), ty = getRenderedTerrainHeight(tx, tz), sc = (0.95 + Math.random() * 1.7) * sizeBoost;
      dummy.position.set(tx, ty + 23 * sc, tz); dummy.rotation.set(0, Math.random() * 6, 0); dummy.scale.set(sc * 0.86, sc * 1.34, sc * 0.86); dummy.updateMatrix(); cyTrunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, ty + 54 * sc, tz); dummy.scale.set(sc * 1.14, sc * 1.44, sc * 1.14); dummy.updateMatrix(); cyT1.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, ty + 88 * sc, tz); dummy.scale.set(sc * 0.74, sc * 1.38, sc * 0.74); dummy.updateMatrix(); cyT2.setMatrixAt(i, dummy.matrix);
    }
    [cyTrunks, cyT1, cyT2].forEach(m => {
      m.instanceMatrix.needsUpdate = true;
      freezeStatic(m);
      scene.add(m);
      forestMeshes.push(m);
      forestBaseMatrices.push(new Float32Array(m.instanceMatrix.array));
    });

    const undergrowthCount = isMobileDevice ? 300 : 2200;
    const undergrowth = new THREE.InstancedMesh(undergrowthGeo, new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#285c1e", "#468531", "#14330e"), roughness: 0.88, flatShading: true }), undergrowthCount);
    for (let i = 0; i < undergrowthCount; i++) {
      const ux = (Math.random() - 0.5) * forestSpanX, uz = riverCenterZ(ux) + riverHalfWidth(ux) + 180 + Math.random() * getSouthForestDepth(ux), uy = getRenderedTerrainHeight(ux, uz), sc = (0.85 + Math.random() * 1.6) * sizeBoost;
      dummy.position.set(ux, uy + 7.5 * sc, uz); dummy.rotation.set(0, Math.random() * 6, 0); dummy.scale.set(sc * 1.4, sc * 0.7, sc * 1.3); dummy.updateMatrix(); undergrowth.setMatrixAt(i, dummy.matrix);
    }
    undergrowth.instanceMatrix.needsUpdate = true;
    freezeStatic(undergrowth);
    scene.add(undergrowth);
    forestMeshes.push(undergrowth);
    forestBaseMatrices.push(new Float32Array(undergrowth.instanceMatrix.array));
  }

  function buildWeatherEffects(THREE, scene) {
    const rainCount = isMobileDevice ? 650 : 1200, rainGeo = new THREE.BufferGeometry(), rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) { rainPos[i * 3] = (Math.random() - 0.5) * 3200; rainPos[i * 3 + 1] = Math.random() * 1400; rainPos[i * 3 + 2] = (Math.random() - 0.5) * 3200; }
    rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
    rainPoints = new THREE.Points(rainGeo, new THREE.PointsMaterial({ map: createRaindropTexture(THREE), size: 18, transparent: true, opacity: 0, depthWrite: false }));
    scene.add(rainPoints);

    const snowCount = isMobileDevice ? 450 : 900, snowGeo = new THREE.BufferGeometry(), snowPos = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) { snowPos[i * 3] = (Math.random() - 0.5) * 3200; snowPos[i * 3 + 1] = Math.random() * 1400; snowPos[i * 3 + 2] = (Math.random() - 0.5) * 3200; }
    snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
    snowPoints = new THREE.Points(snowGeo, new THREE.PointsMaterial({ map: createSnowflakeTexture(THREE), size: 16, transparent: true, opacity: 0, depthWrite: false }));
    scene.add(snowPoints);

    const dustCount = isMobileDevice ? 110 : 220, dustGeo = new THREE.BufferGeometry(), dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) { dustPos[i * 3] = (Math.random() - 0.5) * 2800; dustPos[i * 3 + 1] = 10 + Math.random() * 400; dustPos[i * 3 + 2] = (Math.random() - 0.5) * 2800; }
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    dustPoints = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: createSoftDotTexture(THREE, "rgba(255, 240, 190, 0.55)"), size: 9, transparent: true, opacity: 0.28, depthWrite: false }));
    scene.add(dustPoints);
  }

  function buildScene(THREE, scene, renderer, habitableHalfSize) {
    forestMeshes = [];
    forestBaseMatrices = [];
    forestVisTimer = 0;
    lastForestCamX = 1e9;
    lastForestCamZ = 1e9;
    zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
    const maxAniso = Math.min(isMobileDevice ? 2 : 6, renderer.capabilities.getMaxAnisotropy() || 2);
    const { mapTex, infiniteMapTex } = createKarizCheckerTextures(THREE, maxAniso);

    const infiniteGroundGeo = new THREE.PlaneGeometry(1800000, 1800000);
    infiniteGroundGeo.rotateX(-Math.PI * 0.5);
    const infiniteGround = new THREE.Mesh(
      infiniteGroundGeo,
      new THREE.MeshStandardMaterial({ color: 0x8f7343, map: infiniteMapTex, roughness: 0.96, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 4 })
    );
    infiniteGround.position.set(VALLEY_CENTER_X, -22, VALLEY_CENTER_Z);
    freezeStatic(infiniteGround);
    scene.add(infiniteGround);

    const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGS, TERRAIN_SEGS);
    geo.rotateX(-Math.PI * 0.5);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const foothillMasks = new Float32Array(pos.count);
    terrainHeightGrid = new Float32Array(pos.count);

    const cPlain = new THREE.Color(0xffffff);
    const cLockedDarker = new THREE.Color(0x8f7343);
    const cBeachSand = new THREE.Color(0xc9ab70);
    const cRiverShoreGreen = new THREE.Color(0x4b7d31);
    const cForestFloor = new THREE.Color(0x325920);
    const cRiverBed = new THREE.Color(0x6e5938);

    // رنگ قهوه‌ای خالص و طبیعی کوهپایه (کاملاً متمایز از زمین اصلی و بدون هیچ نوار سفیدی)
    const cFoothillBase = new THREE.Color(0x7c5332);
    const cFoothillWarm = new THREE.Color(0x8e623d);
    const cFoothillDark = new THREE.Color(0x644025);
    const cMountainBrown = new THREE.Color(0x5e3420);
    const cMountainDarkBrown = new THREE.Color(0x422315);
    const cMountainGray = new THREE.Color(0x544b48);
    const cMountainSnow = new THREE.Color(0xf4f6fa);
    const tmpCol = new THREE.Color(), mtnCol = new THREE.Color(), fhCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + VALLEY_CENTER_X, wz = pos.getZ(i) + VALLEY_CENTER_Z;
      const y = getTerrainHeight(wx, wz);
      pos.setY(i, y);
      terrainHeightGrid[i] = y;

      const rz = riverCenterZ(wx), rw = riverHalfWidth(wx), dzRiver = wz - rz;
      const absRiverDist = dzRiver < 0 ? Math.abs(dzRiver) / 1.6 : dzRiver;
      const southForestStart = rz + rw + 140, southForestEnd = southForestStart + getSouthForestDepth(wx);
      const organicNoise = noise2D(wx * 0.00045, wz * 0.00045);
      const borderNoise = (fbm(wx * 0.00012, wz * 0.00012, 2) - 0.5) * 3200;

      tmpCol.copy(cPlain);
      if (absRiverDist < rw - 120) tmpCol.copy(cRiverBed);
      else if (absRiverDist < rw + 380) tmpCol.copy(cBeachSand).lerp(cRiverBed, smoothstep(rw + 380, rw - 120, absRiverDist) * 0.72);
      else if (wz >= southForestStart - 400 && wz <= southForestEnd + 2400) {
        const fBlend = smoothstep(southForestStart - 400, southForestStart + 900, wz + borderNoise * 0.3) * (1 - smoothstep(southForestEnd - 2400, southForestEnd + 2400, wz)) * (0.75 + organicNoise * 0.25);
        tmpCol.lerp(cForestFloor, Math.min(0.95, fBlend));
      } else if (wz < rz && absRiverDist < rw + 3600 + borderNoise * 0.4 && y < 140) {
        const shoreT = smoothstep(rw + 3400 + borderNoise * 0.4, rw + 300, absRiverDist);
        const greenPatch = smoothstep(0.36, 0.72, organicNoise) * smoothstep(rw + 2800, rw + 900, absRiverDist);
        tmpCol.lerp(cBeachSand, shoreT * 0.65).lerp(cRiverShoreGreen, greenPatch * 0.65);
      }

      // ماسک یکپارچه مرز کوهپایه: دقیقاً از مرز FOOTHILL_START_Z شروع می‌شود تا کوهپایه کاملاً از زمین جدا و قهوه‌ای باشد
      const zFoothillMask = smoothstep(FOOTHILL_START_Z + 120, FOOTHILL_START_Z - 420, wz);
      const elevFoothillMask = smoothstep(3.0, 26.0, y);
      const foothillMask = Math.max(zFoothillMask, elevFoothillMask);
      foothillMasks[i] = foothillMask;

      if (foothillMask > 0.001) {
        const detailNoise = fbm(wx * 0.00024, wz * 0.00024, 2);
        fhCol.copy(cFoothillBase)
          .lerp(cFoothillWarm, smoothstep(0.32, 0.78, organicNoise) * 0.55)
          .lerp(cFoothillDark, smoothstep(0.45, 0.85, detailNoise) * 0.42);
        tmpCol.lerp(fhCol, foothillMask);

        // انتقال نرم از کوهپایه قهوه‌ای به صخره‌های کوهستان در ارتفاعات بالاتر
        const mtnBlend = smoothstep(380, 1450, y + (detailNoise - 0.5) * 140);
        if (mtnBlend > 0.001) {
          const rockMix = noise2D(wx * 0.00032, wz * 0.00032);
          mtnCol.copy(cMountainBrown)
            .lerp(cMountainDarkBrown, smoothstep(0.3, 0.8, organicNoise) * 0.65)
            .lerp(cMountainGray, smoothstep(0.5, 0.88, rockMix) * 0.35);

          // برف فقط روی قله‌های خیلی مرتفع کوهستان (هرگز وارد کوهپایه نشود تا سازه‌ها محو نشوند)
          const totalSnow = Math.min(
            0.92,
            Math.max(
              smoothstep(3150, 4400, y),
              smoothstep(2650, 3600, y) * smoothstep(0.60, 0.82, fbm(wx * 0.00038, wz * 0.00038, 3)) * 0.55
            )
          );
          if (totalSnow > 0.01) mtnCol.lerp(cMountainSnow, totalSnow);
          tmpCol.lerp(mtnCol, mtnBlend);
        }
      }

      const behindMountainBlend = smoothstep(-58500, -64000, wz + borderNoise * 0.5);
      if (behindMountainBlend > 0.001 && y < 120) tmpCol.lerp(cLockedDarker, behindMountainBlend);

      const sideLockBlend = smoothstep(PLAYABLE_HALF_X - 4500, PLAYABLE_HALF_X + 4500, Math.abs(wx) + borderNoise);
      if (sideLockBlend > 0.001 && absRiverDist >= rw + 240 && foothillMask < 0.1 && !(wz >= southForestStart && wz <= southForestEnd)) {
        tmpCol.lerp(cLockedDarker, sideLockBlend * 0.75);
      }

      const edgeDist = Math.max(Math.abs(wx - VALLEY_CENTER_X), Math.abs(wz - VALLEY_CENTER_Z));
      tmpCol.lerp(cLockedDarker, smoothstep(TERRAIN_SIZE * 0.41, TERRAIN_SIZE * 0.495, edgeDist + borderNoise));

      const idx = i * 3;
      colors[idx] = tmpCol.r; colors[idx + 1] = tmpCol.g; colors[idx + 2] = tmpCol.b;
    }

    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.setAttribute("aFoothillMask", new THREE.BufferAttribute(foothillMasks, 1));
    geo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: mapTex, roughness: 0.95, metalness: 0.0 });
    terrainMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aFoothillMask;\nvarying float vFoothillMask;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFoothillMask = aFoothillMask;");
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vFoothillMask;")
        .replace(
          "#include <map_fragment>",
          `#ifdef USE_MAP
            vec4 texelColor = texture2D( map, vUv );
            texelColor = mapTexelToLinear( texelColor );
            diffuseColor *= mix( texelColor, vec4( 1.0 ), clamp( vFoothillMask, 0.0, 1.0 ) );
          #endif`
        );
    };

    terrainMesh = new THREE.Mesh(geo, terrainMat);
    terrainMesh.position.set(VALLEY_CENTER_X, 0, VALLEY_CENTER_Z);
    terrainMesh.receiveShadow = true;
    freezeStatic(terrainMesh);
    scene.add(terrainMesh);

    const waterSegs = isMobileDevice ? 160 : 280;
    const waterGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, 2, waterSegs, 2);
    waterGeo.rotateX(-Math.PI * 0.5);
    const wPos = waterGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const wx = wPos.getX(i) + VALLEY_CENTER_X, rw = riverHalfWidth(wx), band = Math.sign(wPos.getZ(i));
      wPos.setZ(i, riverCenterZ(wx) + (band < 0 ? -(rw * 1.6 + 60) : (rw + 60)));
      wPos.setY(i, -6.5);
    }
    waterGeo.computeVertexNormals();

    waterMesh = new THREE.Mesh(waterGeo, new THREE.MeshStandardMaterial({ color: 0x1e9eb5, map: createWaterFlowTexture(THREE, maxAniso, 120), roughness: 0.16, metalness: 0.15, transparent: true, opacity: 0.84, depthWrite: false }));
    waterMesh.receiveShadow = true; freezeStatic(waterMesh); scene.add(waterMesh);

    waterShimmerMesh = new THREE.Mesh(waterGeo, new THREE.MeshBasicMaterial({ map: createWaterShimmerTexture(THREE, maxAniso, 95), transparent: true, opacity: 0.45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    waterShimmerMesh.position.y = 0.9; freezeStatic(waterShimmerMesh); scene.add(waterShimmerMesh);

    buildSouthVastForest(THREE, scene);
    buildWeatherEffects(THREE, scene);
  }

  function update(dt, nowSec, opts) {
    const { THREE, scene, camera, sunLight, hemiLight, lightningLight, targetX, targetZ, currentLookY, camDist, onLightning, onWeatherRainChange, onDroughtChange } = opts;

    // به‌روزرسانی چرخه خشکسالی
    droughtTimer -= dt;
    if (droughtTimer <= 0) {
      droughtActive = !droughtActive;
      droughtTimer = droughtActive ? 110 : 420; // خشکسالی حدود ۲ دقیقه، سپس ۷ دقیقه عادی
      if (droughtActive) { weatherState = 0; weatherTimer = 120; }
      if (typeof onDroughtChange === "function") onDroughtChange(droughtActive);
    }
    droughtFactor += ((droughtActive ? 1 : 0) - droughtFactor) * Math.min(1, dt * 0.45);

    // خشک شدن تدریجی آب رودخانه در زمان خشکسالی
    if (waterMesh?.material) {
      waterMesh.material.opacity = Math.max(0, 0.84 * (1 - droughtFactor));
      waterMesh.visible = waterMesh.material.opacity > 0.02;
      if (waterMesh.visible && waterMesh.material.map) { waterMesh.material.map.offset.x -= dt * 0.42; waterMesh.material.map.offset.y = Math.sin(nowSec * 1.1) * 0.018; }
    }
    if (waterShimmerMesh?.material) {
      waterShimmerMesh.material.opacity = Math.max(0, 0.45 * (1 - droughtFactor));
      waterShimmerMesh.visible = waterShimmerMesh.material.opacity > 0.02;
      if (waterShimmerMesh.visible && waterShimmerMesh.material.map) { waterShimmerMesh.material.map.offset.x -= dt * 0.72; waterShimmerMesh.material.map.offset.y = Math.cos(nowSec * 1.35) * 0.032; }
    }

    if (!scene || !sunLight || !hemiLight) return;

    // در دوران خشکسالی هیچ بارشی اتفاق نمی‌افتد
    if (droughtActive) {
      weatherState = 0;
    } else {
      weatherTimer -= dt;
      if (weatherTimer <= 0) {
        if (weatherState === 0) { const r = Math.random(); weatherState = r < 0.4 ? 1 : (r < 0.8 ? 2 : 3); weatherTimer = 25 + Math.random() * 18; }
        else { weatherState = 0; weatherTimer = 250 + Math.random() * 150; }
      }
    }

    overcastFactor += ((weatherState === 0 ? 0 : (weatherState === 1 ? 0.72 : 0.9)) - overcastFactor) * dt * 0.4;
    rainIntensity += ((weatherState === 2 && !droughtActive ? 1 : 0) - rainIntensity) * dt * 0.55;
    snowIntensity += ((weatherState === 3 && !droughtActive ? 1 : 0) - snowIntensity) * dt * 0.55;
    if (typeof onWeatherRainChange === "function") onWeatherRainChange(rainIntensity);

    if (rainIntensity > 0.55) {
      lightningTimer -= dt;
      if (lightningTimer <= 0) { lightningFlash = 1.0; lightningTimer = 7 + Math.random() * 12; if (typeof onLightning === "function") onLightning(); }
    }
    if (lightningFlash > 0) lightningFlash = Math.max(0, lightningFlash - dt * 3.8);
    if (lightningLight) lightningLight.intensity = (lightningFlash > 0.45 && lightningFlash < 0.65 ? 0.2 : lightningFlash) * 3.2;

    const useRealNight = isRealDayNightEnabled();
    const hour = new Date().getHours() + new Date().getMinutes() / 60;
    const isNight = useRealNight && (hour < 6 || hour >= 19);

    if (!tmpSkyCol) {
      tmpSkyCol = new THREE.Color();
      tmpOvercastCol = new THREE.Color(0x7c8280);
      tmpDroughtCol = new THREE.Color(0xd9a86c);
      tmpLightningCol = new THREE.Color(0xdbeafe);
    }

    tmpSkyCol.setHex(isNight ? 0x6c7587 : 0xc8a96e).lerp(tmpOvercastCol, overcastFactor * 0.45);
    if (droughtFactor > 0.05 && !isNight) tmpSkyCol.lerp(tmpDroughtCol, droughtFactor * 0.35);
    if (lightningFlash > 0.05) tmpSkyCol.lerp(tmpLightningCol, lightningFlash * 0.45);
    scene.background.copy(tmpSkyCol);
    if (scene.fog) { scene.fog.color.copy(tmpSkyCol); if (scene.fog.isFogExp2) scene.fog.density = 0.0000012; }

    const overcastDim = 1 - overcastFactor * 0.25, sunOffsetDist = Math.min(32000, Math.max(4500, camDist * 1.8));
    if (isNight) {
      sunLight.color.setHex(0xc8d8f0); sunLight.intensity = 0.48 * overcastDim;
      sunLight.position.set(targetX - sunOffsetDist * 0.4, currentLookY + sunOffsetDist * 0.85, targetZ + sunOffsetDist * 0.35);
      hemiLight.color.setHex(0xb4c4de); hemiLight.groundColor.setHex(0x6e604a); hemiLight.intensity = 0.48 * overcastDim;
    } else {
      sunLight.color.setHex(0xf9dda0); sunLight.intensity = (0.76 + droughtFactor * 0.08) * overcastDim;
      sunLight.position.set(targetX + sunOffsetDist * 0.52, currentLookY + sunOffsetDist * 0.92, targetZ + sunOffsetDist * 0.38);
      hemiLight.color.setHex(0xf6e3bc); hemiLight.groundColor.setHex(0x8a6a3d); hemiLight.intensity = 0.58 * overcastDim;
    }

    if (rainPoints) {
      rainPoints.material.opacity = rainIntensity * 0.72;
      rainPoints.visible = rainIntensity > 0.05 && camDist < 18000;
      if (rainPoints.visible && camera) {
        rainPoints.position.set(camera.position.x, Math.max(0, camera.position.y - 500), camera.position.z);
        const pos = rainPoints.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) { let y = pos.getY(i) - dt * 1050; if (y < 0) y = 1400; pos.setY(i, y); }
        pos.needsUpdate = true;
      }
    }

    if (snowPoints) {
      snowPoints.material.opacity = snowIntensity * 0.88;
      snowPoints.visible = snowIntensity > 0.05 && camDist < 18000;
      if (snowPoints.visible && camera) {
        snowPoints.position.set(camera.position.x, Math.max(0, camera.position.y - 500), camera.position.z);
        const pos = snowPoints.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) { let y = pos.getY(i) - dt * 135; if (y < 0) y = 1400; pos.setY(i, y); pos.setX(i, pos.getX(i) + Math.sin(nowSec * 1.4 + i) * dt * 28); }
        pos.needsUpdate = true;
      }
    }

    if (dustPoints && camera) {
      dustPoints.visible = !isNight && rainIntensity < 0.2 && snowIntensity < 0.2 && camDist < 7500;
      if (dustPoints.visible) {
        dustPoints.position.set(camera.position.x, Math.max(0, camera.position.y - 280), camera.position.z);
        dustPoints.material.opacity = 0.28 + droughtFactor * 0.28;
        const pos = dustPoints.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) { let x = pos.getX(i) + dt * 45; if (x > 1400) x = -1400; pos.setX(i, x); }
  function updateForestVisibility(camX, camZ, camDist) {
    if (!forestMeshes.length || !zeroMatrix) return;
    if (camDist > 72000) {
      for (let m = 0; m < forestMeshes.length; m++) {
        if (forestMeshes[m].visible) forestMeshes[m].visible = false;
      }
      return;
    }
    const maxDist = isMobileDevice ? 8000 : 18000;
    const maxDistSq = maxDist * maxDist;

    for (let m = 0; m < forestMeshes.length; m++) {
      const mesh = forestMeshes[m];
      const baseArr = forestBaseMatrices[m];
      if (!mesh || !baseArr) continue;
      if (!mesh.visible) mesh.visible = true;

      const count = mesh.count;
      const arr = mesh.instanceMatrix.array;
      let changed = false;
      for (let i = 0; i < count; i++) {
        const off = i * 16;
        const x = baseArr[off + 12];
        const z = baseArr[off + 14];
        const dx = x - camX;
        const dz = z - camZ;
        const hide = (dx * dx + dz * dz) > maxDistSq;
        const isCurrentlyZero = arr[off] === 0 && arr[off + 5] === 0 && arr[off + 10] === 0;
        if (hide && !isCurrentlyZero) {
          for (let k = 0; k < 16; k++) arr[off + k] = 0;
          changed = true;
        } else if (!hide && isCurrentlyZero) {
          for (let k = 0; k < 16; k++) arr[off + k] = baseArr[off + k];
          changed = true;
        }
      }
      if (changed) mesh.instanceMatrix.needsUpdate = true;
    }
  }

        pos.needsUpdate = true;
      }
    }

    forestVisTimer += dt;
    if (forestVisTimer >= 2.0) {
      forestVisTimer = 0;
      const refX = camera ? camera.position.x : targetX;
      const refZ = camera ? camera.position.z : targetZ;
      if (Math.hypot(refX - lastForestCamX, refZ - lastForestCamZ) > 350 || lastForestCamX > 1e8) {
        lastForestCamX = refX;
        lastForestCamZ = refZ;
        updateForestVisibility(refX, refZ, camDist);
      }
    }
  }

  return {
    VALLEY_CENTER_X, VALLEY_CENTER_Z, VALLEY_HALF: PLAYABLE_HALF_X,
    NORTH_MOUNTAIN_Z, SOUTH_RIVER_Z,
    FOOTHILL_START_Z, FOOTHILL_MOTHER_WELL_MAX_Z, FOOTHILL_MOTHER_WELL_MIN_Z, FOOTHILL_MAX_BUILD_Z,
    getFoothillBounds, isInFoothillZone, isMotherWellZone, isInMainPlainZone,
    riverCenterZ, riverHalfWidth, getRiverNorthBankZ, getRiverSouthBankZ, isPointInRiverWater, squareDistFromCenter,
    isPointBuildable, getTerrainHeight, getRenderedTerrainHeight, getTerrainPlacementData,
    isDroughtActive, getDroughtInfo, buildScene, update
  };
})();
