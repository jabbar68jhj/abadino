/* =========================================================
   آبادینو | موتور سه‌بعدی پرسرعت، شارپ و صیقلی (village.js)
   - متصل به ماژول صداها (village-audio.js) و حیات‌وحش (village-wildlife.js)
   - نرخ فریم بالا + وضوح پیکسل بالا (PixelRatio تا 2.5)
   - رفع زیرزمین رفتن رودخانه + مربع مرکزی صرفاً با تفاوت رنگ خاک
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
  let detailPropsGroup = null;
  let sunLight = null;
  let hemiLight = null;
  let lightningLight = null;
  let rainPoints = null;
  let snowPoints = null;
  let dustPoints = null;
  let isSceneBuilt = false;

  const VALLEY_CENTER_X = 0;
  const VALLEY_CENTER_Z = 23700;
  const VALLEY_HALF = 24000;
  const TERRAIN_SIZE = 78000;
  const TERRAIN_SEGS = 300;

  let habitableHalfSize = 2200;
  let villageBuiltRadius = 0;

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

  let lastShadowCamX = 999999;
  let lastShadowCamZ = 999999;
  let lastShadowHalf = -1;

  let firefliesPoints = null;
  let villageBuildings = [];

  let weatherState = 0;
  let weatherTimer = 270;
  let overcastFactor = 0;
  let rainIntensity = 0;
  let snowIntensity = 0;
  let lightningTimer = 5;
  let lightningFlash = 0;

  const SOUTH_STREAMS_X = [-19800, -14200, -8600, -3100, 2900, 8400, 14100, 19600];

  let cloudCanvas = null;
  let cloudCtx = null;
  let cloudActive = false;
  let cloudPhase = "in";
  let cloudProgress = 0;
  let cloudPuffs = [];
  let onCloudsCoveredCallback = null;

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
    const n1 = (noise2D(x * 0.00022, 11.3) - 0.5) * 240;
    const n2 = (noise2D(x * 0.00075, 47.8) - 0.5) * 65;
    return -95 + n1 + n2;
  }

  function riverHalfWidth(x) {
    return 82 + noise2D(x * 0.00055, 5.7) * 34;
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

  function squareDistFromCenter(x, z) {
    return Math.max(Math.abs(x - VALLEY_CENTER_X), Math.abs(z - VALLEY_CENTER_Z));
  }

  function isPointBuildable(x, z) {
    return squareDistFromCenter(x, z) <= habitableHalfSize - 60;
  }

  function getTerrainHeight(x, z) {
    let h = (fbm(x * 0.00075, z * 0.00075, 4) - 0.5) * 26;
    h += (fbm(x * 0.0028, z * 0.0028, 2) - 0.5) * 6;

    const sqDist = squareDistFromCenter(x, z);
    const flatBlend = 1 - smoothstep(habitableHalfSize * 0.92, habitableHalfSize * 1.22, sqDist);
    h = h * (1 - flatBlend * 0.95) + 2.0 * (flatBlend * 0.95);

    const northDist = (VALLEY_CENTER_Z - VALLEY_HALF) - z;
    const southDist = z - (VALLEY_CENTER_Z + VALLEY_HALF);
    const westDist = (VALLEY_CENTER_X - VALLEY_HALF) - x;
    const eastDist = x - (VALLEY_CENTER_X + VALLEY_HALF);

    let fNorth = smoothstep(-300, 3200, northDist);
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
    const outerBank = rw + 300;
    const innerBed = rw + 120;
    if (distRiver < outerBank) {
      const bankBlend = smoothstep(outerBank, innerBed, distRiver);
      h = h * (1 - bankBlend) + (-34) * bankBlend;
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

  function hasMosqueBuilt() {
    return villageBuildings.some(b => b.type === "mosque");
  }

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
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      targetX = 0;
      targetZ = -95;
      targetCamDist = 360;
      if (api && api.playChime) api.playChime(587.33, 0.08);
    });

    zoomInBtn.parentElement.insertBefore(compassBtn, zoomInBtn);
  }

  function freezeStatic(obj) {
    obj.matrixAutoUpdate = false;
    obj.updateMatrix();
  }

  function createPolishedTerrainTextures(THREE, maxAniso) {
    const size = 1024;
    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = colorCanvas.height = size;
    const cg = colorCanvas.getContext("2d");

    const bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = bumpCanvas.height = size;
    const bg = bumpCanvas.getContext("2d");

    cg.fillStyle = "#e2c385";
    cg.fillRect(0, 0, size, size);
    bg.fillStyle = "#808080";
    bg.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y += 8) {
      const alpha = 0.032 + (y % 16 === 0 ? 0.032 : 0);
      cg.strokeStyle = `rgba(145, 102, 40, ${alpha})`;
      cg.lineWidth = 2.4;
      cg.beginPath();
      for (let x = 0; x <= size; x += 24) {
        const wy = y + Math.sin(x * 0.02 + y * 0.03) * 3.0;
        if (x === 0) cg.moveTo(x, wy); else cg.lineTo(x, wy);
      }
      cg.stroke();

      bg.strokeStyle = "rgba(212, 212, 212, 0.24)";
      bg.lineWidth = 2.4;
      bg.beginPath();
      for (let x = 0; x <= size; x += 24) {
        const wy = y + Math.sin(x * 0.02 + y * 0.03) * 3.0;
        if (x === 0) bg.moveTo(x, wy); else bg.lineTo(x, wy);
      }
      bg.stroke();
    }

    for (let i = 0; i < 46000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 1 + Math.random() * 1.7;
      const bright = Math.random() > 0.48;
      cg.fillStyle = bright ? "rgba(255, 249, 232, 0.22)" : "rgba(116, 78, 28, 0.20)";
      cg.fillRect(x, y, r, r);
      bg.fillStyle = bright ? "rgba(240, 240, 240, 0.36)" : "rgba(55, 55, 55, 0.36)";
      bg.fillRect(x, y, r, r);
    }

    for (let i = 0; i < 1500; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const rx = 1.8 + Math.random() * 3.0;
      const ry = 1.2 + Math.random() * 2.1;
      cg.fillStyle = Math.random() > 0.5 ? "rgba(130, 108, 78, 0.30)" : "rgba(178, 156, 120, 0.30)";
      cg.beginPath();
      cg.ellipse(x, y, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
      cg.fill();

      bg.fillStyle = "rgba(246, 246, 246, 0.48)";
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

  function createWaterFlowTexture(THREE, maxAniso, repeatX = 480) {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 512;
    const g = c.getContext("2d");

    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, "rgba(186, 236, 244, 0.60)");
    grad.addColorStop(0.10, "rgba(56, 182, 206, 0.84)");
    grad.addColorStop(0.30, "rgba(18, 130, 166, 0.92)");
    grad.addColorStop(0.50, "rgba(10, 92, 128, 0.96)");
    grad.addColorStop(0.70, "rgba(18, 130, 166, 0.92)");
    grad.addColorStop(0.90, "rgba(56, 182, 206, 0.84)");
    grad.addColorStop(1.0, "rgba(186, 236, 244, 0.60)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 512);

    for (let i = 0; i < 260; i++) {
      const x = Math.random() * 900;
      const y = 30 + Math.random() * 452;
      const len = 60 + Math.random() * 140;
      const w = 1.6 + Math.random() * 3.4;
      g.fillStyle = Math.random() > 0.45 ? "rgba(175, 240, 255, 0.24)" : "rgba(8, 62, 92, 0.18)";
      g.beginPath();
      g.ellipse(x + len * 0.5, y, len * 0.5, w, 0, 0, Math.PI * 2);
      g.fill();
    }

    for (let i = 0; i < 180; i++) {
      const x = Math.random() * 1000;
      const topSide = i % 2 === 0;
      const y = topSide ? (6 + Math.random() * 32) : (474 + Math.random() * 32);
      g.fillStyle = "rgba(238, 252, 255, 0.42)";
      g.beginPath();
      g.ellipse(x, y, 16 + Math.random() * 28, 2.4, 0, 0, Math.PI * 2);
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
      g.strokeStyle = "rgba(232, 250, 255, 0.34)";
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
        const y1 = getTerrainHeight(x1, z1) + 4.5;
        const y2 = getTerrainHeight(x2, z2) + 4.5;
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
    freezeStatic(streamMesh);
    scene.add(streamMesh);

    const trunkGeo = new THREE.CylinderGeometry(3.2, 6.8, 38, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x634022, roughness: 0.92 });
    const canopyGeo = new THREE.SphereGeometry(27, 10, 8);
    const dummy = new THREE.Object3D();

    const oakCount = 1250;
    const oakLeafMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#3d7a28", "#65ad40", "#224a16"), roughness: 0.78 });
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
    [oakTrunks, oakC1, oakC2].forEach(m => { m.instanceMatrix.needsUpdate = true; freezeStatic(m); scene.add(m); });

    const cypressCount = 1050;
    const cyLeafMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#2c6126", "#488c3e", "#173b14"), roughness: 0.8 });
    const cyTierGeo = new THREE.SphereGeometry(20, 10, 8);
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
      dummy.scale.set(sc * 1.05, sc * 1.35, sc * 1.05);
      dummy.updateMatrix();
      cyT1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 74 * sc, tz);
      dummy.scale.set(sc * 0.65, sc * 1.3, sc * 0.65);
      dummy.updateMatrix();
      cyT2.setMatrixAt(i, dummy.matrix);
    }
    [cyTrunks, cyT1, cyT2].forEach(m => { m.instanceMatrix.needsUpdate = true; freezeStatic(m); scene.add(m); });

    const shrineX = -2400;
    const shrineZ = southEdgeZ - 520;
    const shrineGrp = new THREE.Group();
    shrineGrp.position.set(shrineX, getTerrainHeight(shrineX, shrineZ), shrineZ);
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x5c5751, roughness: 0.88 });
    const runeMat = new THREE.MeshBasicMaterial({ color: 0x2dd4bf });
    const baseStone = new THREE.Mesh(new THREE.CylinderGeometry(36, 44, 10, 12), stoneMat);
    baseStone.position.y = 5;
    shrineGrp.add(baseStone);
    for (let p = 0; p < 5; p++) {
      const ang = (p / 5) * Math.PI * 2;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.0, 34 + (p % 2) * 10, 10), stoneMat);
      pillar.position.set(Math.cos(ang) * 26, 20, Math.sin(ang) * 26);
      pillar.rotation.z = (p - 2) * 0.06;
      shrineGrp.add(pillar);
    }
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(9, 0), runeMat);
    crystal.position.y = 28;
    shrineGrp.add(crystal);
    freezeStatic(shrineGrp);
    scene.add(shrineGrp);

    const ffGeo = new THREE.BufferGeometry();
    const ffCount = 400;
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

    const scrubCount = 2200;
    const bushes = new THREE.InstancedMesh(new THREE.SphereGeometry(4.0, 8, 6), new THREE.MeshStandardMaterial({ color: 0x877442, roughness: 0.94 }), scrubCount);
    const thorns = new THREE.InstancedMesh(new THREE.ConeGeometry(1.5, 8.2, 6), new THREE.MeshStandardMaterial({ color: 0x6b5c33, roughness: 0.94 }), scrubCount);
    let placed = 0;
    for (let i = 0; i < scrubCount * 2 && placed < scrubCount; i++) {
      const bx = (Math.random() - 0.5) * (VALLEY_HALF * 1.94);
      const bz = 260 + Math.random() * (VALLEY_HALF * 1.88);
      if (squareDistFromCenter(bx, bz) < habitableHalfSize + 100) continue;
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
    freezeStatic(bushes);
    freezeStatic(thorns);
    detailPropsGroup.add(bushes, thorns);

    const reedCoords = [];
    for (let x = -VALLEY_HALF + 300; x <= VALLEY_HALF - 300; x += 82) {
      const rz = riverCenterZ(x);
      const rw = riverHalfWidth(x);
      [-1, 1].forEach(side => {
        if (Math.random() < 0.35) return;
        const rx = x + (Math.random() - 0.5) * 32;
        const rzPos = rz + side * (rw + 45 + Math.random() * 24);
        const ry = getTerrainHeight(rx, rzPos);
        if (ry > -4 && ry < 20) reedCoords.push({ rx, ry, rz: rzPos, sc: 0.9 + Math.random() * 0.9 });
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
      freezeStatic(reeds);
      detailPropsGroup.add(reeds);
    }

    const rockCount = 900;
    const rockGeo = createRockGeometry(THREE, 12);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x857562, roughness: 0.92, flatShading: true });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    let rPlaced = 0;
    for (let i = 0; i < rockCount * 2 && rPlaced < rockCount; i++) {
      const rx = (Math.random() - 0.5) * 48000;
      const rz = (i % 3 === 0)
        ? (-550 - Math.random() * 2800)
        : (420 + Math.random() * 46400);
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
    freezeStatic(rocks);
    detailPropsGroup.add(rocks);

    scene.add(detailPropsGroup);
  }

  function buildWeatherEffects(THREE) {
    const rainCount = 2200;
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

    const snowCount = 1600;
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

    const dustCount = 380;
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
        if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.playThunder();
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
    if (window.ABADINO_AUDIO) {
      window.ABADINO_AUDIO.updateScheduledEvents(now, hasMosqueBuilt());
    }

    const dayAngle = ((hour - 6) / 12) * Math.PI;
    const sunElev = Math.sin(dayAngle);
    const isNight = sunElev <= 0;
    const dayFactor = Math.max(0, sunElev);
    const twilight = Math.max(0, 1 - Math.abs(sunElev) * 5.0);

    const skyDay = new THREE_LIB.Color(0xd1b88a);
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

    const shouldCastShadow = camDist < 12000;
    if (sunLight.castShadow !== shouldCastShadow) {
      sunLight.castShadow = shouldCastShadow;
    }
    if (shouldCastShadow) {
      const shadowHalf = Math.min(4200, Math.max(240, Math.round((camDist * 1.3) / 80) * 80));
      const movedEnough = Math.abs(targetX - lastShadowCamX) > shadowHalf * 0.14 ||
                          Math.abs(targetZ - lastShadowCamZ) > shadowHalf * 0.14 ||
                          Math.abs(shadowHalf - lastShadowHalf) > 140;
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
    const sunOffsetDist = Math.min(16000, Math.max(3600, camDist * 1.8));
    if (isNight) {
      sunLight.color.setHex(0x9ec5f8);
      sunLight.intensity = 0.62 * overcastDim;
      sunLight.position.set(targetX - sunOffsetDist * 0.55, currentLookY + sunOffsetDist * 0.75, targetZ + sunOffsetDist * 0.35);
      hemiLight.color.setHex(0x8aa8d6);
      hemiLight.groundColor.setHex(0x3a4659);
      hemiLight.intensity = 0.68 * overcastDim;
    } else {
      sunLight.color.setHex(0xfff3d4);
      sunLight.intensity = Math.max(0.86, (0.94 + dayFactor * 0.65) * overcastDim);
      const sx = targetX + Math.cos(dayAngle) * sunOffsetDist;
      const sy = currentLookY + Math.max(520, Math.sin(dayAngle) * sunOffsetDist);
      const sz = targetZ + sunOffsetDist * 0.32;
      sunLight.position.set(sx, sy, sz);
      hemiLight.color.setHex(0xfff8e6);
      hemiLight.groundColor.setHex(0x8f6f42);
      hemiLight.intensity = (0.58 + dayFactor * 0.26) * overcastDim;
    }

    if (rainPoints) {
      rainPoints.material.opacity = rainIntensity * 0.72;
      rainPoints.visible = rainIntensity > 0.05 && camDist < 14000;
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

    if (snowPoints) {
      snowPoints.material.opacity = snowIntensity * 0.88;
      snowPoints.visible = snowIntensity > 0.05 && camDist < 14000;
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
      dustPoints.visible = !isNight && rainIntensity < 0.2 && snowIntensity < 0.2 && camDist < 5500;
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
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 4);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd1b88a);

    camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 3, 360000);

    hemiLight = new THREE.HemisphereLight(0xfff8e6, 0x8f6f42, 0.8);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfff3d4, 1.48);
    sunLight.position.set(2400, 3800, VALLEY_CENTER_Z + 2000);
    sunLight.target.position.set(VALLEY_CENTER_X, 0, VALLEY_CENTER_Z);
    scene.add(sunLight.target);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 100;
    sunLight.shadow.camera.far = 40000;
    sunLight.shadow.bias = -0.0004;
    scene.add(sunLight);

    lightningLight = new THREE.DirectionalLight(0xdbeafe, 0);
    lightningLight.position.set(VALLEY_CENTER_X, 12000, VALLEY_CENTER_Z);
    scene.add(lightningLight);

    const { mapTex, bumpTex } = createPolishedTerrainTextures(THREE, maxAniso);
    const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGS, TERRAIN_SEGS);
    geo.rotateX(-Math.PI * 0.5);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const cHabitable = new THREE.Color(0x9fc263);
    const cHabitableSoil = new THREE.Color(0xcab678);
    const cDesert = new THREE.Color(0xe1ba70);
    const cDesertWild = new THREE.Color(0xc7984e);
    const cFoothill = new THREE.Color(0xb58d58);
    const cMountainRock = new THREE.Color(0x78624f);
    const cMountainGreen = new THREE.Color(0x4a7a2e);
    const cLushRiverGreen = new THREE.Color(0x4f9130);
    const cForestFloor = new THREE.Color(0x417328);
    const cPeakSnow = new THREE.Color(0xd9d2c5);
    const cWetSand = new THREE.Color(0x9a7743);
    const cPassDirt = new THREE.Color(0xc79d5e);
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

      if (distRiver < rw + 60 || streamFactor > 0.4) {
        tmpCol.copy(cWetSand);
      } else if (distRiver < rw + 360 + (organicNoise - 0.5) * 200 && y < 180) {
        const greenReach = rw + 360 + (organicNoise - 0.5) * 200;
        const gBlend = smoothstep(greenReach, rw + 70, distRiver) * (0.55 + organicNoise * 0.55);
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
      } else if (sqDist < habitableHalfSize * 1.04) {
        const hBlend = 1 - smoothstep(habitableHalfSize * 0.94, habitableHalfSize * 1.04, sqDist);
        const soilMix = fbm(wx * 0.0014, wz * 0.0014, 2) * 0.45;
        tmpCol.copy(cHabitable).lerp(cHabitableSoil, soilMix);
        tmpCol.lerp(cDesert, 1 - hBlend);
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
        bumpScale: 2.3,
        roughness: 0.9,
        metalness: 0.03
      })
    );
    terrainMesh.position.set(VALLEY_CENTER_X, 0, VALLEY_CENTER_Z);
    terrainMesh.receiveShadow = true;
    freezeStatic(terrainMesh);
    scene.add(terrainMesh);

    const waterGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, 2, 420, 2);
    waterGeo.rotateX(-Math.PI * 0.5);
    const wPos = waterGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const wx = wPos.getX(i) + VALLEY_CENTER_X;
      const rw = riverHalfWidth(wx);
      const band = Math.sign(wPos.getZ(i));
      wPos.setZ(i, riverCenterZ(wx) + band * (rw + 55));
      wPos.setY(i, -2.5);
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
        opacity: 0.86
      })
    );
    waterMesh.receiveShadow = true;
    freezeStatic(waterMesh);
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
    waterShimmerMesh.position.y = 0.7;
    freezeStatic(waterShimmerMesh);
    scene.add(waterShimmerMesh);

    buildSouthForestAndStreams(THREE, maxAniso);
    buildDesertDetails(THREE);

    if (window.ABADINO_WILDLIFE) {
      window.ABADINO_WILDLIFE.buildAll(THREE, {
        scene,
        valleyCenterX: VALLEY_CENTER_X,
        valleyCenterZ: VALLEY_CENTER_Z,
        valleyHalf: VALLEY_HALF,
        habitableHalfSize,
        getTerrainHeight,
        riverCenterZ,
        squareDistFromCenter
      });
    }

    buildWeatherEffects(THREE);
    isSceneBuilt = true;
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
    const smooth = 1 - Math.exp(-9.5 * dt);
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

      if (detailPropsGroup) detailPropsGroup.visible = camDist < 26000;
      if (firefliesPoints) firefliesPoints.position.y = Math.sin(nowSec * 1.8) * 4.0;

      if (window.ABADINO_WILDLIFE) {
        window.ABADINO_WILDLIFE.update(dt, nowSec, {
          camDist,
          targetX,
          targetZ,
          valleyCenterX: VALLEY_CENTER_X,
          valleyCenterZ: VALLEY_CENTER_Z,
          villageBuiltRadius,
          getTerrainHeight,
          riverCenterZ,
          squareDistFromCenter
        });
      }

      if (window.ABADINO_AUDIO) {
        window.ABADINO_AUDIO.updateSpatial(dt, {
          targetX,
          targetZ,
          camDist,
          minCamDist: MIN_CAM_DIST,
          riverZAtX: riverCenterZ(targetX),
          rainIntensity,
          buildings: villageBuildings
        });
      }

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
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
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
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      const factor = e.deltaY > 0 ? 1.22 : 0.80;
      targetCamDist = Math.max(MIN_CAM_DIST, Math.min(MAX_CAM_DIST, targetCamDist * factor));
    }, { passive: false });

    canvas.addEventListener("touchstart", e => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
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
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      targetCamDist = Math.max(MIN_CAM_DIST, targetCamDist * 0.64);
      if (api && api.playChime) api.playChime(622, 0.08);
    });
    document.getElementById("btn-village-zoom-out").addEventListener("click", () => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      targetCamDist = Math.min(MAX_CAM_DIST, targetCamDist * 1.55);
      if (api && api.playChime) api.playChime(440, 0.08);
    });
    document.getElementById("btn-village-center").addEventListener("click", () => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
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
    if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.stopAll();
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
    },
    getHabitableRadius() {
      return habitableHalfSize;
    },
    setHabitableRadius(r) {
      habitableHalfSize = Math.max(1200, Math.min(VALLEY_HALF - 1500, Number(r) || 2200));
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
    playCaravanSound() {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.playCaravan();
    },
    setLocation(lat, lon) {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.setLocation(lat, lon);
    },
    openWithClouds(data, worldAbadisList, onSwitchScreen) {
      playerData = data || {};
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.resolvePlayerLocation(playerData);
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
