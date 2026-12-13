/* =========================================================
   آبادینو | موتور سه‌بعدی شفاف (بدون مه)، قطب‌نما کنار دکمه‌های زوم و صدای زنده رودخانه (village.js)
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
  let sunLight = null;
  let hemiLight = null;
  let lightningLight = null;
  let rainPoints = null;
  let snowPoints = null;
  let dustPoints = null;
  let isSceneBuilt = false;

  // موتور صدای رودخانه (Web Audio API — فعال هنگام زوم نزدیک به رود)
  let riverAudioCtx = null;
  let riverGainNode = null;
  let riverAudioReady = false;

  // موجودیت‌های زنده متحرک
  let wildlifeList = [];
  let birdsList = [];
  let butterfliesList = [];
  let firefliesPoints = null;

  let villageBuiltRadius = 0;

  // وضعیت آب‌وهوا: 0 = صاف (طولانی)، 1 = ابری، 2 = بارانی، 3 = برفی
  let weatherState = 0;
  let weatherTimer = 260;
  let overcastFactor = 0;
  let rainIntensity = 0;
  let snowIntensity = 0;

  // فلش نور رعد و برق هنگام بارندگی
  let lightningTimer = 5;
  let lightningFlash = 0;

  // ابعاد مربع داخلی آبادی: ۱۶۰۰۰ در ۱۶۰۰۰ واحد
  const VALLEY_CENTER_X = 0;
  const VALLEY_CENTER_Z = 7700;
  const VALLEY_HALF = 8000;
  const TERRAIN_SIZE = 28000;
  const TERRAIN_SEGS = 250;

  // دوربین: زوم نزدیک (34) تا دورنمایی کامل کل مربع عظیم (42000)
  let targetX = 0;
  let targetZ = 220;
  let currentLookY = 0;
  let camDist = 560;
  let targetCamDist = 560;
  const MAX_CAM_DIST = 42000;

  // قفل دوربین فقط در خط‌الرأس انتهایی کوه‌ها
  const PAN_MIN_X = -10200;
  const PAN_MAX_X = 10200;
  const PAN_MIN_Z = -3100;
  const PAN_MAX_Z = 17800;

  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let pinchStartDist = 0;
  let pinchStartCamDist = 560;

  // لایه ابرهای گذار هنگام ورود به آبادی
  let cloudCanvas = null;
  let cloudCtx = null;
  let cloudActive = false;
  let cloudPhase = "in";
  let cloudProgress = 0;
  let cloudPuffs = [];
  let onCloudsCoveredCallback = null;

  const SOUTH_STREAMS_X = [-5400, -1950, 1750, 5250];

  // ---- توابع نویز ----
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
    const n1 = (noise2D(x * 0.00045, 11.3) - 0.5) * 145;
    const n2 = (noise2D(x * 0.0014, 47.8) - 0.5) * 48;
    return -95 + n1 + n2;
  }

  function riverHalfWidth(x) {
    return 42 + noise2D(x * 0.001, 5.7) * 20;
  }

  function getSouthStreamFactor(x, z) {
    const southEdgeZ = VALLEY_CENTER_Z + VALLEY_HALF;
    if (z < southEdgeZ - 950 || z > southEdgeZ + 2400) return 0;
    let best = 0;
    for (let i = 0; i < SOUTH_STREAMS_X.length; i++) {
      const sx = SOUTH_STREAMS_X[i] + Math.sin(z * 0.0018 + i) * 140;
      const dist = Math.abs(x - sx);
      if (dist < 48) {
        const f = 1 - dist / 48;
        if (f > best) best = f;
      }
    }
    return best;
  }

  function getTerrainHeight(x, z) {
    let h = (fbm(x * 0.0011, z * 0.0011, 3) - 0.5) * 9;

    const northDist = (VALLEY_CENTER_Z - VALLEY_HALF) - z;
    const southDist = z - (VALLEY_CENTER_Z + VALLEY_HALF);
    const westDist = (VALLEY_CENTER_X - VALLEY_HALF) - x;
    const eastDist = x - (VALLEY_CENTER_X + VALLEY_HALF);

    let fNorth = smoothstep(-220, 1650, northDist);
    let fWest = smoothstep(-280, 1200, westDist);
    let fEast = smoothstep(-280, 1200, eastDist);

    let mNorth = smoothstep(1050, 3200, northDist);
    let mSouth = smoothstep(160, 2200, southDist);
    let mWest = smoothstep(700, 2700, westDist);
    let mEast = smoothstep(700, 2700, eastDist);

    const distFromPassCenter = Math.abs(z - VALLEY_CENTER_Z);
    const passOpening = smoothstep(95, 255, distFromPassCenter);
    fWest *= passOpening;
    fEast *= passOpening;
    mWest *= passOpening;
    mEast *= passOpening;

    const streamFactor = getSouthStreamFactor(x, z);
    if (streamFactor > 0.01) mSouth *= (1 - streamFactor * 0.65);

    const foothillMask = Math.max(fNorth, fWest, fEast);
    const mountainMask = Math.max(mNorth, mSouth, mWest, mEast);

    if (foothillMask > 0.001) {
      const hillWave = 0.55 + fbm(x * 0.00095, z * 0.00095, 3) * 0.95;
      h += Math.pow(foothillMask, 1.32) * 240 * hillWave;
    }

    if (mountainMask > 0.001) {
      const rangeVar = 0.68 + fbm(x * 0.00038, z * 0.00038, 3) * 1.15;
      const ridge = ridgedNoise(x * 0.0008, z * 0.0008, 4);
      const crag = fbm(x * 0.003, z * 0.003, 3) * 95;
      h += mountainMask * (Math.pow(ridge, 1.35) * 1150 * rangeVar + crag + 120);
    }

    if (streamFactor > 0.2) h -= Math.pow(streamFactor, 1.5) * 8;

    const rw = riverHalfWidth(x);
    const distRiver = Math.abs(z - riverCenterZ(x));
    if (distRiver < rw + 56) {
      const bankBlend = smoothstep(rw + 56, rw - 2, distRiver);
      h = h * (1 - bankBlend) + (-18) * bankBlend;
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

  // ---- ساخت صدای طبیعی آب روان رودخانه با Web Audio API ----
  function initRiverAudio() {
    if (riverAudioReady) {
      if (riverAudioCtx && riverAudioCtx.state === "suspended") {
        riverAudioCtx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      riverAudioCtx = new AudioCtx();

      // تولید نویز نرم (Brown/Pink) برای صدای طبیعی جریان آب
      const sampleRate = riverAudioCtx.sampleRate;
      const length = sampleRate * 3;
      const buffer = riverAudioCtx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.04 * white) / 1.04;
        lastOut = data[i];
        data[i] *= 2.8;
      }

      const source = riverAudioCtx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;

      // فیلتر صدای عمیق جریان آب
      const lowFilter = riverAudioCtx.createBiquadFilter();
      lowFilter.type = "lowpass";
      lowFilter.frequency.value = 420;

      // فیلتر صدای شرشر و قل‌قل سطح آب
      const babbleFilter = riverAudioCtx.createBiquadFilter();
      babbleFilter.type = "bandpass";
      babbleFilter.frequency.value = 950;
      babbleFilter.Q.value = 1.4;

      const lfo = riverAudioCtx.createOscillator();
      lfo.frequency.value = 0.35;
      const lfoGain = riverAudioCtx.createGain();
      lfoGain.gain.value = 260;
      lfo.connect(lfoGain);
      lfoGain.connect(babbleFilter.frequency);
      lfo.start();

      riverGainNode = riverAudioCtx.createGain();
      riverGainNode.gain.value = 0;

      source.connect(lowFilter);
      source.connect(babbleFilter);
      lowFilter.connect(riverGainNode);
      babbleFilter.connect(riverGainNode);
      riverGainNode.connect(riverAudioCtx.destination);
      source.start();

      riverAudioReady = true;
    } catch (e) {}
  }

  function updateRiverAudio() {
    if (!riverAudioReady || !riverGainNode || !riverAudioCtx) return;
    // محاسبه فاصله دوربین تا رودخانه شمال
    const distToRiverZ = Math.abs(targetZ - riverCenterZ(targetX));
    let targetVol = 0;

    // فقط وقتی روی رودخانه و خیلی نزدیک زوم شده باشد، صدای رودخانه به نرمی شنیده شود
    if (camDist < 720 && distToRiverZ < 380) {
      const zoomFactor = Math.max(0, 1 - (camDist - 40) / 680);
      const horizFactor = Math.max(0, 1 - distToRiverZ / 380);
      targetVol = Math.pow(zoomFactor, 1.5) * horizFactor * 0.42;
    }

    riverGainNode.gain.setTargetAtTime(targetVol, riverAudioCtx.currentTime, 0.15);
  }

  // تنظیم رابط کاربری: حذف دکمه برگشت و نام آبادی + قرار دادن دکمه «شمال» دقیقاً کنار دکمه‌های زوم با همان استایل سه‌بعدی
  function setupVillageHUD() {
    const backBtn = document.getElementById("btn-village-back");
    if (backBtn && backBtn.parentElement) {
      backBtn.parentElement.style.display = "none";
    }

    // حذف نسخه قدیمی قطب‌نما در بالا سمت چپ اگر وجود داشت
    const oldCompass = document.getElementById("village-north-compass");
    if (oldCompass) oldCompass.remove();

    const zoomInBtn = document.getElementById("btn-village-zoom-in");
    if (!zoomInBtn || !zoomInBtn.parentElement) return;

    const compassBtn = document.createElement("button");
    compassBtn.id = "village-north-compass";
    compassBtn.className = "map-ctrl-btn";
    compassBtn.title = "جهت شمال";
    compassBtn.style.cssText =
      "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:4px 0;line-height:1;";
    compassBtn.innerHTML =
      '<svg width="11" height="11" viewBox="0 0 24 24">' +
      '<polygon points="12,2 20,20 12,15 4,20" fill="#f5b942"/>' +
      '</svg>' +
      '<span style="font-family:Vazirmatn,sans-serif;font-size:10px;font-weight:800;color:#fff6c4;">شمال</span>';

    // با لمس دکمه شمال، دوربین به سمت رودخانه و کوهستان شمال می‌رود
    compassBtn.addEventListener("click", () => {
      initRiverAudio();
      targetX = 0;
      targetZ = -95;
      targetCamDist = 420;
      if (api && api.playChime) api.playChime(587.33, 0.08);
    });

    zoomInBtn.parentElement.insertBefore(compassBtn, zoomInBtn);
  }

  function createHighResDesertTextures(THREE, maxAniso) {
    const size = 1024;
    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = colorCanvas.height = size;
    const cg = colorCanvas.getContext("2d");

    const bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = bumpCanvas.height = size;
    const bg = bumpCanvas.getContext("2d");

    cg.fillStyle = "#e3c588";
    cg.fillRect(0, 0, size, size);
    bg.fillStyle = "#808080";
    bg.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y += 10) {
      const alpha = 0.045 + (y % 20 === 0 ? 0.04 : 0);
      cg.strokeStyle = `rgba(160, 115, 48, ${alpha})`;
      cg.lineWidth = 3.5;
      cg.beginPath();
      for (let x = 0; x <= size; x += 28) {
        const wy = y + Math.sin(x * 0.02 + y * 0.03) * 3.5;
        if (x === 0) cg.moveTo(x, wy); else cg.lineTo(x, wy);
      }
      cg.stroke();

      bg.strokeStyle = "rgba(218, 218, 218, 0.25)";
      bg.lineWidth = 3.5;
      bg.beginPath();
      for (let x = 0; x <= size; x += 28) {
        const wy = y + Math.sin(x * 0.02 + y * 0.03) * 3.5;
        if (x === 0) bg.moveTo(x, wy); else bg.lineTo(x, wy);
      }
      bg.stroke();
    }

    for (let i = 0; i < 32000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 1 + Math.random() * 2;
      const bright = Math.random() > 0.48;
      cg.fillStyle = bright ? "rgba(255, 248, 226, 0.24)" : "rgba(126, 84, 30, 0.24)";
      cg.fillRect(x, y, r, r);
      bg.fillStyle = bright ? "rgba(240, 240, 240, 0.38)" : "rgba(55, 55, 55, 0.38)";
      bg.fillRect(x, y, r, r);
    }

    const mapTex = new THREE.CanvasTexture(colorCanvas);
    mapTex.wrapS = mapTex.wrapT = THREE.RepeatWrapping;
    mapTex.repeat.set(280, 280);
    mapTex.anisotropy = maxAniso;

    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(280, 280);
    bumpTex.anisotropy = maxAniso;

    return { mapTex, bumpTex };
  }

  function createWaterFlowTexture(THREE, maxAniso, repeatX = 170) {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 256;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "rgba(32, 152, 186, 0.85)");
    grad.addColorStop(0.5, "rgba(14, 108, 140, 0.92)");
    grad.addColorStop(1, "rgba(32, 152, 186, 0.85)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 256);

    for (let i = 0; i < 140; i++) {
      const x = Math.random() * 470;
      const y = Math.random() * 250;
      const len = 26 + Math.random() * 62;
      g.fillStyle = Math.random() > 0.35 ? "rgba(196, 242, 255, 0.5)" : "rgba(255, 255, 255, 0.38)";
      g.fillRect(x, y, len, 2.8);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, 1.4);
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
    for (let i = 0; i < 1400; i++) {
      const lx = Math.random() * size;
      const ly = Math.random() * size;
      const rx = 3.5 + Math.random() * 4.5;
      const ry = 1.8 + Math.random() * 2.5;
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

  function buildSouthForestAndStreams(THREE, maxAniso) {
    const southEdgeZ = VALLEY_CENTER_Z + VALLEY_HALF;

    // جویبارهای باریک و آبی از کوه‌های جنوب به سمت جنگل
    const streamPositions = [];
    const streamUvs = [];
    SOUTH_STREAMS_X.forEach((baseX, sIdx) => {
      const zStart = southEdgeZ - 760;
      const zEnd = southEdgeZ + 1950;
      const steps = 60;
      for (let i = 0; i < steps; i++) {
        const t1 = i / steps;
        const t2 = (i + 1) / steps;
        const z1 = zStart + (zEnd - zStart) * t1;
        const z2 = zStart + (zEnd - zStart) * t2;
        const x1 = baseX + Math.sin(z1 * 0.0018 + sIdx) * 140;
        const x2 = baseX + Math.sin(z2 * 0.0018 + sIdx) * 140;
        const y1 = getTerrainHeight(x1, z1) + 3.2;
        const y2 = getTerrainHeight(x2, z2) + 3.2;
        const w = 9.5;
        streamPositions.push(
          x1 - w, y1, z1,  x1 + w, y1, z1,  x2 - w, y2, z2,
          x1 + w, y1, z1,  x2 + w, y2, z2,  x2 - w, y2, z2
        );
        streamUvs.push(0, t1 * 24, 1, t1 * 24, 0, t2 * 24, 1, t1 * 24, 1, t2 * 24, 0, t2 * 24);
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

    const trunkGeo = new THREE.CylinderGeometry(2.6, 5.4, 30, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x593a20, roughness: 0.95 });
    const canopyGeo = new THREE.IcosahedronGeometry(22, 2);
    const dummy = new THREE.Object3D();

    const oakCount = 750;
    const oakLeafMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#376e26", "#589c3b", "#1e4214"), roughness: 0.82 });
    const oakTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, oakCount);
    const oakC1 = new THREE.InstancedMesh(canopyGeo, oakLeafMat, oakCount);
    const oakC2 = new THREE.InstancedMesh(canopyGeo, oakLeafMat, oakCount);
    const oakC3 = new THREE.InstancedMesh(canopyGeo, oakLeafMat, oakCount);
    oakTrunks.castShadow = oakC1.castShadow = oakC2.castShadow = true;

    for (let i = 0; i < oakCount; i++) {
      const tx = -VALLEY_HALF + 140 + Math.random() * (VALLEY_HALF * 2 - 280);
      const tz = southEdgeZ - 720 + Math.random() * 880;
      const ty = getTerrainHeight(tx, tz);
      const sc = 0.8 + Math.random() * 1.15;
      const rot = Math.random() * Math.PI * 2;

      dummy.position.set(tx, ty + 14 * sc, tz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      oakTrunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 38 * sc, tz);
      dummy.scale.set(sc * 1.1, sc * 0.88, sc * 1.05);
      dummy.updateMatrix();
      oakC1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx + Math.cos(rot) * 12 * sc, ty + 31 * sc, tz + Math.sin(rot) * 12 * sc);
      dummy.scale.set(sc * 0.78, sc * 0.68, sc * 0.78);
      dummy.updateMatrix();
      oakC2.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx - Math.cos(rot) * 11 * sc, ty + 33 * sc, tz - Math.sin(rot) * 11 * sc);
      dummy.scale.set(sc * 0.72, sc * 0.65, sc * 0.72);
      dummy.updateMatrix();
      oakC3.setMatrixAt(i, dummy.matrix);
    }
    [oakTrunks, oakC1, oakC2, oakC3].forEach(m => { m.instanceMatrix.needsUpdate = true; scene.add(m); });

    const cypressCount = 650;
    const cyLeafMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#265423", "#3d7a36", "#143312"), roughness: 0.84 });
    const cyTierGeo = new THREE.DodecahedronGeometry(16, 1);
    const cyTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, cypressCount);
    const cyT1 = new THREE.InstancedMesh(cyTierGeo, cyLeafMat, cypressCount);
    const cyT2 = new THREE.InstancedMesh(cyTierGeo, cyLeafMat, cypressCount);
    const cyT3 = new THREE.InstancedMesh(cyTierGeo, cyLeafMat, cypressCount);
    cyTrunks.castShadow = cyT1.castShadow = true;

    for (let i = 0; i < cypressCount; i++) {
      const tx = -VALLEY_HALF + 140 + Math.random() * (VALLEY_HALF * 2 - 280);
      const tz = southEdgeZ - 660 + Math.random() * 820;
      const ty = getTerrainHeight(tx, tz);
      const sc = 0.85 + Math.random() * 1.25;
      dummy.position.set(tx, ty + 16 * sc, tz);
      dummy.rotation.set(0, Math.random() * 6, 0);
      dummy.scale.set(sc * 0.85, sc * 1.2, sc * 0.85);
      dummy.updateMatrix();
      cyTrunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 34 * sc, tz);
      dummy.scale.set(sc * 1.15, sc * 1.1, sc * 1.15);
      dummy.updateMatrix();
      cyT1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 52 * sc, tz);
      dummy.scale.set(sc * 0.88, sc * 1.15, sc * 0.88);
      dummy.updateMatrix();
      cyT2.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 68 * sc, tz);
      dummy.scale.set(sc * 0.56, sc * 1.1, sc * 0.56);
      dummy.updateMatrix();
      cyT3.setMatrixAt(i, dummy.matrix);
    }
    [cyTrunks, cyT1, cyT2, cyT3].forEach(m => { m.instanceMatrix.needsUpdate = true; scene.add(m); });

    const autumnCount = 260;
    const auMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#8a6d24", "#c49a35", "#574212"), roughness: 0.85 });
    const auTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, autumnCount);
    const auCanopy = new THREE.InstancedMesh(canopyGeo, auMat, autumnCount);
    for (let i = 0; i < autumnCount; i++) {
      const tx = -VALLEY_HALF + 200 + Math.random() * (VALLEY_HALF * 2 - 400);
      const tz = southEdgeZ - 580 + Math.random() * 740;
      const ty = getTerrainHeight(tx, tz);
      const sc = 0.9 + Math.random() * 1.2;
      dummy.position.set(tx, ty + 15 * sc, tz);
      dummy.rotation.set(0, Math.random() * 6, 0);
      dummy.scale.set(sc * 1.1, sc, sc * 1.1);
      dummy.updateMatrix();
      auTrunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 40 * sc, tz);
      dummy.scale.set(sc * 1.25, sc * 0.92, sc * 1.25);
      dummy.updateMatrix();
      auCanopy.setMatrixAt(i, dummy.matrix);
    }
    auTrunks.instanceMatrix.needsUpdate = auCanopy.instanceMatrix.needsUpdate = true;
    scene.add(auTrunks);
    scene.add(auCanopy);

    // محراب سنگی رازآلود و کرم‌های شب‌تاب در عمق جنگل
    const shrineX = -820;
    const shrineZ = southEdgeZ - 260;
    const shrineGrp = new THREE.Group();
    shrineGrp.position.set(shrineX, getTerrainHeight(shrineX, shrineZ), shrineZ);
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 });
    const runeMat = new THREE.MeshBasicMaterial({ color: 0x2dd4bf });
    const baseStone = new THREE.Mesh(new THREE.CylinderGeometry(28, 34, 8, 8), stoneMat);
    baseStone.position.y = 4;
    shrineGrp.add(baseStone);
    for (let p = 0; p < 5; p++) {
      const ang = (p / 5) * Math.PI * 2;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(6, 26 + (p % 2) * 8, 6), stoneMat);
      pillar.position.set(Math.cos(ang) * 20, 15, Math.sin(ang) * 20);
      pillar.rotation.z = (p - 2) * 0.06;
      shrineGrp.add(pillar);
    }
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(7, 0), runeMat);
    crystal.position.y = 22;
    shrineGrp.add(crystal);
    scene.add(shrineGrp);

    const ffGeo = new THREE.BufferGeometry();
    const ffCount = 300;
    const ffPos = new Float32Array(ffCount * 3);
    for (let i = 0; i < ffCount; i++) {
      const fx = -VALLEY_HALF + 300 + Math.random() * (VALLEY_HALF * 2 - 600);
      const fz = southEdgeZ - 620 + Math.random() * 750;
      ffPos[i * 3] = fx;
      ffPos[i * 3 + 1] = getTerrainHeight(fx, fz) + 12 + Math.random() * 48;
      ffPos[i * 3 + 2] = fz;
    }
    ffGeo.setAttribute("position", new THREE.BufferAttribute(ffPos, 3));
    firefliesPoints = new THREE.Points(
      ffGeo,
      new THREE.PointsMaterial({
        map: createSoftDotTexture(THREE, "rgba(254, 240, 138, 1)"),
        size: 16,
        transparent: true,
        opacity: 0.9,
        depthWrite: false
      })
    );
    scene.add(firefliesPoints);
  }

  function buildDesertDetails(THREE) {
    const dummy = new THREE.Object3D();

    const scrubCount = 1200;
    const bushes = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(3.8, 0), new THREE.MeshStandardMaterial({ color: 0x8f7a44, roughness: 0.96 }), scrubCount);
    const thorns = new THREE.InstancedMesh(new THREE.ConeGeometry(1.4, 7, 5), new THREE.MeshStandardMaterial({ color: 0x736336, roughness: 0.95 }), scrubCount);
    for (let i = 0; i < scrubCount; i++) {
      const bx = (Math.random() - 0.5) * (VALLEY_HALF * 1.9);
      const bz = 140 + Math.random() * (VALLEY_HALF * 1.82);
      const by = getTerrainHeight(bx, bz);
      const sc = 0.6 + Math.random() * 1.1;
      dummy.position.set(bx, by + 1.5 * sc, bz);
      dummy.rotation.set(0, Math.random() * 6, 0);
      dummy.scale.set(sc * 1.2, sc * 0.65, sc);
      dummy.updateMatrix();
      bushes.setMatrixAt(i, dummy.matrix);

      dummy.position.set(bx + 2, by + 2.8 * sc, bz - 1);
      dummy.rotation.set(0.2, Math.random() * 6, -0.15);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      thorns.setMatrixAt(i, dummy.matrix);
    }
    bushes.instanceMatrix.needsUpdate = thorns.instanceMatrix.needsUpdate = true;
    scene.add(bushes, thorns);

    const reedCoords = [];
    for (let x = -VALLEY_HALF + 200; x <= VALLEY_HALF - 200; x += 48) {
      const rz = riverCenterZ(x);
      const rw = riverHalfWidth(x);
      [-1, 1].forEach(side => {
        if (Math.random() < 0.4) return;
        const rx = x + (Math.random() - 0.5) * 24;
        const rzPos = rz + side * (rw + 6 + Math.random() * 14);
        const ry = getTerrainHeight(rx, rzPos);
        if (ry > -4 && ry < 14) reedCoords.push({ rx, ry, rz: rzPos, sc: 0.8 + Math.random() * 0.7 });
      });
    }
    if (reedCoords.length > 0) {
      const reedGeo = new THREE.CylinderGeometry(0.45, 0.75, 16, 5);
      const reedMat = new THREE.MeshStandardMaterial({ color: 0x5c8032, roughness: 0.88 });
      const reeds = new THREE.InstancedMesh(reedGeo, reedMat, reedCoords.length);
      reedCoords.forEach((r, idx) => {
        dummy.position.set(r.rx, r.ry + 7 * r.sc, r.rz);
        dummy.rotation.set((Math.random() - 0.5) * 0.2, Math.random() * 6, (Math.random() - 0.5) * 0.2);
        dummy.scale.set(r.sc, r.sc, r.sc);
        dummy.updateMatrix();
        reeds.setMatrixAt(idx, dummy.matrix);
      });
      reeds.instanceMatrix.needsUpdate = true;
      scene.add(reeds);
    }

    const rockCount = 420;
    const rockGeo = new THREE.DodecahedronGeometry(9, 1);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x877763, roughness: 0.95 });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    for (let i = 0; i < rockCount; i++) {
      const rx = (Math.random() - 0.5) * 16000;
      const rz = i % 2 === 0 ? (-320 - Math.random() * 1400) : (VALLEY_CENTER_Z + VALLEY_HALF - 400 + Math.random() * 700);
      const ry = getTerrainHeight(rx, rz);
      const sc = 0.7 + Math.random() * 1.9;
      dummy.position.set(rx, ry + sc * 2, rz);
      dummy.rotation.set(Math.random() * 3, Math.random() * 6, Math.random() * 3);
      dummy.scale.set(sc * 1.3, sc * 0.75, sc);
      dummy.updateMatrix();
      rocks.setMatrixAt(i, dummy.matrix);
    }
    rocks.instanceMatrix.needsUpdate = true;
    scene.add(rocks);
  }

  function buildWildlifeAndBirds(THREE) {
    wildlifeList = [];
    birdsList = [];
    butterfliesList = [];

    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const eyePupilMat = new THREE.MeshBasicMaterial({ color: 0x111111 });
    const noseMat = new THREE.MeshStandardMaterial({ color: 0x1f1916, roughness: 0.4 });

    const fishBodyGeo = new THREE.SphereGeometry(1.6, 12, 10);
    fishBodyGeo.scale(0.65, 0.9, 2.3);
    const fishTailGeo = new THREE.ConeGeometry(1.4, 2.8, 4);
    fishTailGeo.rotateX(-Math.PI * 0.5);
    fishTailGeo.scale(0.25, 1, 1);
    const fishFinGeo = new THREE.ConeGeometry(0.9, 1.8, 3);
    const fishMat1 = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.6 });
    const fishMat2 = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.5 });

    for (let i = 0; i < 55; i++) {
      const fGrp = new THREE.Group();
      const mat = i % 3 === 0 ? fishMat2 : fishMat1;
      fGrp.add(new THREE.Mesh(fishBodyGeo, mat));

      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0, -3.2);
      const tail = new THREE.Mesh(fishTailGeo, mat);
      tail.position.z = -1.1;
      tailPivot.add(tail);
      fGrp.add(tailPivot);

      const dorsal = new THREE.Mesh(fishFinGeo, mat);
      dorsal.position.set(0, 1.5, -0.3);
      dorsal.rotation.x = -0.5;
      fGrp.add(dorsal);

      [-0.75, 0.75].forEach(ex => {
        const ew = new THREE.Mesh(new THREE.SphereGeometry(0.32, 6, 6), eyeWhiteMat);
        ew.position.set(ex, 0.35, 2.2);
        const ep = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), eyePupilMat);
        ep.position.set(ex * 1.12, 0.35, 2.38);
        fGrp.add(ew, ep);
      });

      const x = (Math.random() - 0.5) * 14000;
      const z = riverCenterZ(x) + (Math.random() - 0.5) * 32;
      fGrp.position.set(x, -6.2, z);
      fGrp.scale.setScalar(1.35 + Math.random() * 0.5);
      scene.add(fGrp);
      wildlifeList.push({
        type: "fish", mesh: fGrp, tailPivot,
        speed: 16 + Math.random() * 14, dir: Math.random() > 0.5 ? 1 : -1, phase: Math.random() * 10
      });
    }

    function createSculptedAnimal(opts) {
      const { mat, maneMat, scale, isHorse, hasHorns, hornCurve } = opts;
      const g = new THREE.Group();

      const torsoGeo = new THREE.SphereGeometry(isHorse ? 2.9 : 2.3, 14, 10);
      torsoGeo.scale(isHorse ? 0.82 : 0.75, isHorse ? 0.88 : 0.82, isHorse ? 1.95 : 1.75);
      const torso = new THREE.Mesh(torsoGeo, mat);
      torso.position.set(0, isHorse ? 6.4 : 5.4, 0);
      torso.castShadow = true;
      g.add(torso);

      const neck = new THREE.Mesh(
        new THREE.CylinderGeometry(isHorse ? 1.25 : 0.95, isHorse ? 1.9 : 1.35, isHorse ? 4.4 : 3.5, 10),
        mat
      );
      neck.position.set(0, isHorse ? 8.8 : 7.4, isHorse ? 4.5 : 3.5);
      neck.rotation.x = isHorse ? 0.52 : 0.42;
      g.add(neck);

      if (isHorse && maneMat) {
        const mane = new THREE.Mesh(new THREE.BoxGeometry(0.65, 4.2, 1.3), maneMat);
        mane.position.set(0, 9.2, 3.6);
        mane.rotation.x = 0.52;
        g.add(mane);
      }

      const head = new THREE.Mesh(new THREE.SphereGeometry(isHorse ? 1.55 : 1.35, 12, 10), mat);
      head.position.set(0, isHorse ? 10.6 : 9.1, isHorse ? 5.9 : 4.7);
      g.add(head);

      const snout = new THREE.Mesh(
        new THREE.CylinderGeometry(isHorse ? 0.65 : 0.5, isHorse ? 1.05 : 0.85, isHorse ? 2.5 : 1.7, 10),
        mat
      );
      snout.rotation.x = Math.PI * 0.5;
      snout.position.set(0, isHorse ? 10.1 : 8.7, isHorse ? 7.6 : 6.0);
      g.add(snout);

      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 8), noseMat);
      nose.position.set(0, isHorse ? 10.2 : 8.85, isHorse ? 8.85 : 6.85);
      g.add(nose);

      const eyeX = isHorse ? 0.98 : 0.84;
      [-eyeX, eyeX].forEach(ex => {
        const ew = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 8), eyeWhiteMat);
        ew.position.set(ex, isHorse ? 10.9 : 9.45, isHorse ? 6.8 : 5.65);
        const ep = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 8), eyePupilMat);
        ep.position.set(ex * 1.08, isHorse ? 10.92 : 9.47, isHorse ? 7.02 : 5.85);
        g.add(ew, ep);
      });

      [-1, 1].forEach(s => {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.62, 8, 8), mat);
        ear.scale.set(0.5, 1.35, 0.45);
        ear.position.set(s * (isHorse ? 1.05 : 0.92), isHorse ? 12.1 : 10.3, isHorse ? 5.5 : 4.2);
        ear.rotation.z = -s * 0.28;
        g.add(ear);
      });

      if (hasHorns) {
        const hMat = new THREE.MeshStandardMaterial({ color: 0x26211d, roughness: 0.5 });
        [-0.52, 0.52].forEach(sx => {
          const horn1 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, hornCurve ? 3.2 : 2.6, 7), hMat);
          horn1.position.set(sx, 11.2, 4.2);
          horn1.rotation.x = -0.55;
          horn1.rotation.z = -sx * 0.25;
          g.add(horn1);
          if (hornCurve) {
            const horn2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 2.8, 7), hMat);
            horn2.position.set(sx * 1.35, 12.2, 2.6);
            horn2.rotation.x = -1.25;
            g.add(horn2);
          }
        });
      }

      const tailMat = isHorse && maneMat ? maneMat : mat;
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.28, isHorse ? 0.55 : 0.3, isHorse ? 4.6 : 1.7, 7), tailMat);
      tail.position.set(0, isHorse ? 5.2 : 5.3, isHorse ? -6.2 : -4.6);
      tail.rotation.x = isHorse ? -0.35 : -0.4;
      g.add(tail);

      const legs = [];
      const legPositions = isHorse
        ? [[-1.55, 3.8], [1.55, 3.8], [-1.55, -3.8], [1.55, -3.8]]
        : [[-1.25, 3.0], [1.25, 3.0], [-1.25, -3.0], [1.25, -3.0]];
      const legLen = isHorse ? 6.0 : 5.2;
      const legGeo = new THREE.CylinderGeometry(isHorse ? 0.55 : 0.42, isHorse ? 0.4 : 0.3, legLen, 8);
      const pawGeo = new THREE.SphereGeometry(isHorse ? 0.5 : 0.42, 8, 6);

      legPositions.forEach(([lx, lz], idx) => {
        const pivot = new THREE.Group();
        pivot.position.set(lx, legLen, lz);
        const legMesh = new THREE.Mesh(legGeo, mat);
        legMesh.position.y = -legLen * 0.5;
        legMesh.castShadow = true;
        const paw = new THREE.Mesh(pawGeo, noseMat);
        paw.position.set(0, -legLen + 0.3, 0.15);
        pivot.add(legMesh, paw);
        g.add(pivot);
        legs.push({ pivot, phaseOffset: idx % 2 === 0 ? 0 : Math.PI });
      });

      g.scale.setScalar(scale);
      return { mesh: g, legs };
    }

    const horseCoats = [
      { body: 0x6b3e26, mane: 0x1f140e },
      { body: 0xf1ece1, mane: 0xd6cfc2 },
      { body: 0x9c5a2d, mane: 0x2b180c },
      { body: 0x262320, mane: 0x12100e }
    ];
    for (let i = 0; i < 20; i++) {
      const coat = horseCoats[i % horseCoats.length];
      const a = createSculptedAnimal({
        mat: new THREE.MeshStandardMaterial({ color: coat.body, roughness: 0.75 }),
        maneMat: new THREE.MeshStandardMaterial({ color: coat.mane, roughness: 0.9 }),
        scale: 1.65, isHorse: true, hasHorns: false, hornCurve: false
      });
      const x = (Math.random() - 0.5) * 13000;
      const z = 500 + Math.random() * 13500;
      a.mesh.position.set(x, getTerrainHeight(x, z), z);
      scene.add(a.mesh);
      wildlifeList.push({
        type: "valley_animal", mesh: a.mesh, legs: a.legs,
        homeX: x, homeZ: z, angle: Math.random() * 6, speed: 20 + Math.random() * 12, radius: 320
      });
    }

    const gazelleMat = new THREE.MeshStandardMaterial({ color: 0xc99653, roughness: 0.82 });
    for (let i = 0; i < 24; i++) {
      const a = createSculptedAnimal({ mat: gazelleMat, scale: 1.48, isHorse: false, hasHorns: true, hornCurve: false });
      const x = (Math.random() - 0.5) * 13000;
      const z = 400 + Math.random() * 13500;
      a.mesh.position.set(x, getTerrainHeight(x, z), z);
      scene.add(a.mesh);
      wildlifeList.push({
        type: "valley_animal", mesh: a.mesh, legs: a.legs,
        homeX: x, homeZ: z, angle: Math.random() * 6, speed: 15 + Math.random() * 10, radius: 240
      });
    }

    const ibexMat = new THREE.MeshStandardMaterial({ color: 0x8d877e, roughness: 0.88 });
    for (let i = 0; i < 22; i++) {
      const a = createSculptedAnimal({ mat: ibexMat, scale: 1.55, isHorse: false, hasHorns: true, hornCurve: true });
      const x = (Math.random() - 0.5) * 15000;
      const z = -480 - Math.random() * 1800;
      a.mesh.position.set(x, getTerrainHeight(x, z), z);
      scene.add(a.mesh);
      wildlifeList.push({
        type: "mountain_animal", mesh: a.mesh, legs: a.legs,
        homeX: x, homeZ: z, angle: Math.random() * 6, speed: 10 + Math.random() * 7, radius: 190
      });
    }

    const birdMat = new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.7 });
    const wingGeo = new THREE.BoxGeometry(10, 0.4, 3.6);
    wingGeo.translate(5, 0, 0);
    for (let i = 0; i < 28; i++) {
      const bGrp = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6), birdMat);
      body.scale.set(0.8, 0.7, 2.4);
      bGrp.add(body);

      const leftWingPivot = new THREE.Group();
      const lw = new THREE.Mesh(wingGeo, birdMat);
      lw.scale.x = -1;
      leftWingPivot.add(lw);

      const rightWingPivot = new THREE.Group();
      rightWingPivot.add(new THREE.Mesh(wingGeo, birdMat));

      bGrp.add(leftWingPivot, rightWingPivot);
      const bx = (Math.random() - 0.5) * 14000;
      const bz = Math.random() * 14000;
      const by = 450 + Math.random() * 950;
      bGrp.position.set(bx, by, bz);
      bGrp.scale.setScalar(2.4 + Math.random() * 1.4);
      scene.add(bGrp);

      birdsList.push({
        mesh: bGrp, leftWingPivot, rightWingPivot,
        centerX: bx, centerZ: bz, alt: by,
        radius: 600 + Math.random() * 900,
        angle: Math.random() * Math.PI * 2,
        speed: 0.16 + Math.random() * 0.14,
        flapSpeed: 5.5 + Math.random() * 3.5,
        phase: Math.random() * 10
      });
    }

    const bfColors = [0xfacc15, 0xf472b6, 0x38bdf8, 0xfb923c];
    const bfWingGeo = new THREE.PlaneGeometry(3.2, 2.4);
    bfWingGeo.translate(1.6, 0, 0);
    for (let i = 0; i < 36; i++) {
      const bfGrp = new THREE.Group();
      const bfMat = new THREE.MeshBasicMaterial({ color: bfColors[i % bfColors.length], side: THREE.DoubleSide });
      const lw = new THREE.Mesh(bfWingGeo, bfMat);
      lw.scale.x = -1;
      const rw = new THREE.Mesh(bfWingGeo, bfMat);
      bfGrp.add(lw, rw);

      const nearRiver = i % 2 === 0;
      const bx = (Math.random() - 0.5) * 12000;
      const bz = nearRiver ? (riverCenterZ(bx) + (Math.random() - 0.5) * 140) : (VALLEY_CENTER_Z + VALLEY_HALF - 450 + Math.random() * 400);
      const by = getTerrainHeight(bx, bz) + 12 + Math.random() * 18;
      bfGrp.position.set(bx, by, bz);
      scene.add(bfGrp);

      butterfliesList.push({
        mesh: bfGrp, lw, rw, homeX: bx, homeZ: bz, baseY: by,
        angle: Math.random() * 6, phase: Math.random() * 10
      });
    }
  }

  function buildWeatherEffects(THREE) {
    const rainCount = 2200;
    const rainGeo = new THREE.BufferGeometry();
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 2400;
      rainPos[i * 3 + 1] = Math.random() * 1200;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 2400;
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
      snowPos[i * 3] = (Math.random() - 0.5) * 2400;
      snowPos[i * 3 + 1] = Math.random() * 1200;
      snowPos[i * 3 + 2] = (Math.random() - 0.5) * 2400;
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

    const dustCount = 450;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 2200;
      dustPos[i * 3 + 1] = 10 + Math.random() * 350;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 2200;
    }
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    dustPoints = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        map: createSoftDotTexture(THREE, "rgba(255, 236, 179, 0.75)"),
        size: 10,
        transparent: true,
        opacity: 0.45,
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
        weatherTimer = 240 + Math.random() * 140;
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

    const overcastDim = 1 - overcastFactor * 0.32;
    if (isNight) {
      sunLight.color.setHex(0x9ec5f8);
      sunLight.intensity = 0.62 * overcastDim;
      sunLight.position.set(VALLEY_CENTER_X - 2400, 3400, VALLEY_CENTER_Z + 1800);
      hemiLight.color.setHex(0x8aa8d6);
      hemiLight.groundColor.setHex(0x3a4659);
      hemiLight.intensity = 0.68 * overcastDim;
    } else {
      sunLight.color.setHex(0xfff1cc);
      sunLight.intensity = Math.max(0.78, (0.88 + dayFactor * 0.62) * overcastDim);
      const sunRadius = 6500;
      const sunX = VALLEY_CENTER_X + Math.cos(dayAngle) * sunRadius;
      const sunY = Math.max(550, Math.sin(dayAngle) * sunRadius);
      const sunZ = VALLEY_CENTER_Z + 2200;
      sunLight.position.set(sunX, sunY, sunZ);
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
          if (x > 1100) x = -1100;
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
    renderer.toneMappingExposure = 1.08;

    const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 4);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xcfb586);
    // حذف کامل مه (scene.fog = null) برای جلوگیری از هرگونه هاله و افت دید در تمام سطوح زوم

    camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 3, 140000);

    hemiLight = new THREE.HemisphereLight(0xfff6dd, 0x8a6a3d, 0.76);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfff1cc, 1.4);
    sunLight.position.set(2400, 3800, 2000);
    sunLight.target.position.set(VALLEY_CENTER_X, 0, VALLEY_CENTER_Z);
    scene.add(sunLight.target);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 200;
    sunLight.shadow.camera.far = 22000;
    const dShadow = 8500;
    sunLight.shadow.camera.left = -dShadow;
    sunLight.shadow.camera.right = dShadow;
    sunLight.shadow.camera.top = dShadow;
    sunLight.shadow.camera.bottom = -dShadow;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    lightningLight = new THREE.DirectionalLight(0xdbeafe, 0);
    lightningLight.position.set(VALLEY_CENTER_X, 6000, VALLEY_CENTER_Z);
    scene.add(lightningLight);

    const { mapTex, bumpTex } = createHighResDesertTextures(THREE, maxAniso);
    const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGS, TERRAIN_SEGS);
    geo.rotateX(-Math.PI * 0.5);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const cDesert = new THREE.Color(0xe1bc74);
    const cDesertWarm = new THREE.Color(0xcfa055);
    const cFoothill = new THREE.Color(0xb8905c);
    const cMountainRock = new THREE.Color(0x7a6552);
    const cMountainGreen = new THREE.Color(0x46732d);
    const cLushRiverGreen = new THREE.Color(0x4c8a2e);
    const cForestFloor = new THREE.Color(0x3f6e27);
    const cPeakSnow = new THREE.Color(0xd2cabd);
    const cWetSand = new THREE.Color(0x9a7744);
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
      const inPassX = Math.abs(wx) > VALLEY_HALF - 150;
      const inPassZ = Math.abs(wz - VALLEY_CENTER_Z) < 130;
      const organicNoise = fbm(wx * 0.0015, wz * 0.0015, 3);
      const streamFactor = getSouthStreamFactor(wx, wz);

      const forestEdgeWave = southEdgeZ - 760 + (organicNoise - 0.5) * 420;
      const inSouthForest = wz > forestEdgeWave && wz < southEdgeZ + 280 && Math.abs(wx) < VALLEY_HALF + 200;

      if (distRiver < rw + 6 || streamFactor > 0.4) {
        tmpCol.copy(cWetSand);
      } else if (distRiver < rw + 145 + (organicNoise - 0.5) * 110 && y < 120) {
        const greenReach = rw + 145 + (organicNoise - 0.5) * 110;
        const gBlend = smoothstep(greenReach, rw + 12, distRiver) * (0.55 + organicNoise * 0.55);
        tmpCol.copy(y > 18 ? cFoothill : cDesert).lerp(cLushRiverGreen, Math.min(0.92, gBlend));
      } else if (inSouthForest && y < 150) {
        const fBlend = smoothstep(forestEdgeWave, forestEdgeWave + 360, wz) * (0.65 + organicNoise * 0.45);
        tmpCol.copy(cDesert).lerp(cForestFloor, Math.min(0.88, fBlend));
      } else if (y > 420) {
        tmpCol.copy(cMountainRock).lerp(cPeakSnow, Math.min(1, (y - 420) / 560));
        if (y < 760 && organicNoise > 0.52) tmpCol.lerp(cMountainGreen, Math.min(0.6, (organicNoise - 0.52) * 2.4));
      } else if (y > 18) {
        const slopeT = Math.min(1, (y - 18) / 402);
        tmpCol.copy(cFoothill).lerp(cMountainRock, slopeT);
        if (organicNoise > 0.44) tmpCol.lerp(cMountainGreen, Math.min(0.76, (organicNoise - 0.44) * 2.5));
      } else if (inPassX && inPassZ) {
        tmpCol.copy(cPassDirt);
      } else {
        const n = fbm(wx * 0.0012, wz * 0.0012, 2);
        tmpCol.copy(cDesert).lerp(cDesertWarm, n * 0.65);
      }

      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }

    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    terrainMesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ vertexColors: true, map: mapTex, bumpMap: bumpTex, bumpScale: 1.8, roughness: 0.9, metalness: 0.03 })
    );
    terrainMesh.position.set(VALLEY_CENTER_X, 0, VALLEY_CENTER_Z);
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    const waterGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, 2, 260, 2);
    waterGeo.rotateX(-Math.PI * 0.5);
    const wPos = waterGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const wx = wPos.getX(i) + VALLEY_CENTER_X;
      const rw = riverHalfWidth(wx);
      const band = Math.sign(wPos.getZ(i));
      wPos.setZ(i, riverCenterZ(wx) + band * (rw + 14));
      wPos.setY(i, -3.5);
    }
    waterGeo.computeVertexNormals();
    waterMesh = new THREE.Mesh(
      waterGeo,
      new THREE.MeshStandardMaterial({ color: 0x2299ba, map: createWaterFlowTexture(THREE, maxAniso), roughness: 0.14, metalness: 0.22, transparent: true, opacity: 0.78 })
    );
    waterMesh.receiveShadow = true;
    scene.add(waterMesh);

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
        if (w.mesh.position.x > 7600) w.dir = -1;
        if (w.mesh.position.x < -7600) w.dir = 1;
        w.mesh.position.z = riverCenterZ(w.mesh.position.x) + Math.sin(nowSec * 1.6 + w.phase) * 14;
        w.mesh.rotation.y = w.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        if (w.tailPivot) w.tailPivot.rotation.y = Math.sin(nowSec * 12 + w.phase) * 0.45;
      } else {
        if (w.type === "valley_animal" && villageBuiltRadius > 0) {
          const distFromCenter = Math.hypot(w.homeX - VALLEY_CENTER_X, w.homeZ - VALLEY_CENTER_Z);
          if (distFromCenter < villageBuiltRadius + 400) {
            w.homeZ = -550 - Math.random() * 900;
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
            w.legs[l].pivot.rotation.x = Math.sin(nowSec * (w.speed * 0.45) + w.legs[l].phaseOffset) * 0.45;
          }
        }
      }
    }

    for (let i = 0; i < birdsList.length; i++) {
      const b = birdsList[i];
      b.angle += b.speed * dt;
      const nx = b.centerX + Math.cos(b.angle) * b.radius;
      const nz = b.centerZ + Math.sin(b.angle) * b.radius;
      const ny = b.alt + Math.sin(nowSec * 0.9 + b.phase) * 35;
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
        bf.homeX + Math.cos(bf.angle) * 45,
        bf.baseY + Math.sin(nowSec * 4 + bf.phase) * 6,
        bf.homeZ + Math.sin(bf.angle) * 45
      );
      const flap = Math.sin(nowSec * 16 + bf.phase) * 0.95;
      bf.lw.rotation.y = flap;
      bf.rw.rotation.y = -flap;
    }

    if (firefliesPoints) firefliesPoints.position.y = Math.sin(nowSec * 1.8) * 3.5;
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

    const zoomRatio = Math.min(1, Math.max(0, (camDist - 560) / 34000));
    const pitch = 0.62 + zoomRatio * 0.64;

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
      updateRiverAudio();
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
      initRiverAudio();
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
      initRiverAudio();
      const factor = e.deltaY > 0 ? 1.25 : 0.78;
      targetCamDist = Math.max(34, Math.min(MAX_CAM_DIST, targetCamDist * factor));
    }, { passive: false });

    canvas.addEventListener("touchstart", e => {
      initRiverAudio();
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
        targetCamDist = Math.max(34, Math.min(MAX_CAM_DIST, pinchStartCamDist * (pinchStartDist / Math.max(10, dist))));
      }
    }, { passive: true });

    canvas.addEventListener("touchend", () => { isDragging = false; pinchStartDist = 0; });

    document.getElementById("btn-village-zoom-in").addEventListener("click", () => {
      initRiverAudio();
      targetCamDist = Math.max(34, targetCamDist * 0.62);
      if (api && api.playChime) api.playChime(622, 0.08);
    });
    document.getElementById("btn-village-zoom-out").addEventListener("click", () => {
      initRiverAudio();
      targetCamDist = Math.min(MAX_CAM_DIST, targetCamDist * 1.6);
      if (api && api.playChime) api.playChime(440, 0.08);
    });
    document.getElementById("btn-village-center").addEventListener("click", () => {
      initRiverAudio();
      targetX = 0; targetZ = VALLEY_CENTER_Z; targetCamDist = 33000;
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
    if (riverGainNode && riverAudioCtx) {
      riverGainNode.gain.setTargetAtTime(0, riverAudioCtx.currentTime, 0.05);
    }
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
    openWithClouds(data, worldAbadisList, onSwitchScreen) {
      playerData = data || {};
      targetX = 0; targetZ = 220; currentLookY = 0; camDist = 560; targetCamDist = 560;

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
