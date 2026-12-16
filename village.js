/* =========================================================
   آبادینو | موتور صحنه سه‌بعدی بهینه‌شده + دارالحکومه + خانه خشتی (village.js)
   - بافت‌های واقعی کاه‌گل، خط خشت‌ها، درِ چوبی گل‌میخ‌دار و پنجره ارسی
   - کارگران کلنگ‌به‌دست پرجزئیات + ۲ نگهبان در دو طرف دروازه‌های دارالحکومه
   - بهینه‌سازی کامل سایه‌ها برای حذف لگ و تیک هنگام زوم نزدیک
   - سازه جدید «خانه خشتی» (۴×۴، ۳ سطح، قابل چرخش، جابه‌جایی و برداشتن)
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
  let sunLight = null;
  let hemiLight = null;
  let lightningLight = null;
  let isSceneBuilt = false;

  const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
  let graphicsQuality = "balanced";
  let currentPixelRatio = 1.2;

  const GRID_SIZE = 60;
  // چسبیده به حریم جاده اصلی به سمت کوه‌های شمال (بدون همپوشانی با جاده)
  const DAROL_FIXED_X = 0;
  const DAROL_FIXED_Z = -540;

  let gridLinesMesh = null;
  let lastGridCenterX = 999999;
  let lastGridCenterZ = 999999;

  let habitableHalfSize = 4500;
  let villageBuiltRadius = 0;

  let unlockedMinX = -50000;
  let unlockedMaxX = 50000;
  const PAN_MIN_Z = -48000;
  const PAN_MAX_Z = 56000;

  let targetX = 0;
  let targetZ = 0;
  let desiredTargetX = 0;
  let desiredTargetZ = 0;
  let panVelX = 0;
  let panVelZ = 0;

  let currentLookY = 0;
  let camDist = 180000;
  let targetCamDist = 180000;
  const MIN_CAM_DIST = 26;

  let userPitchOffset = 0;
  let targetPitchOffset = 0;
  let lastCamNear = 3;

  let isDragging = false;
  let isDraggingBuilding = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let pointerDownX = 0;
  let pointerDownY = 0;

  let twoFingerMode = null;
  let pinchStartDist = 0;
  let pinchStartCamDist = 180000;
  let twoFingerStartY0 = 0;
  let twoFingerStartY1 = 0;
  let twoFingerPrevCenterY = 0;

  let lastShadowCamX = 999999;
  let lastShadowCamZ = 999999;
  let lastShadowHalf = -1;

  let villageBuildings = [];
  let placedMeshes = [];
  let animatedFlags = [];
  let activeWorkSites = [];
  let currentRainIntensity = 0;

  let placementState = null;

  // کش بافت‌های رویه‌ای و تصاویر
  let cachedIranFlagTex = null;
  let cachedKhameneiTex = null;
  let cachedKhomeiniTex = null;
  let cachedMojtabaTex = null;
  let cachedMudBrickTex = null;
  let cachedFiredBrickTex = null;
  let cachedWoodDoorTex = null;
  let cachedWindowTex = null;
  const previewImageCache = {};

  let ambCtx = null;
  let ambMasterGain = null;
  let ambWindGain = null;
  let ambWindFilter = null;
  let riverSynthGain = null;
  let ambRunning = false;
  let bgmWasPlaying = false;
  let riverAudio = null;
  let riverAudioUnlocked = false;

  let cloudCanvas = null;
  let cloudCtx = null;
  let cloudActive = false;
  let cloudPhase = "in";
  let cloudProgress = 0;
  let cloudPuffs = [];
  let onCloudsCoveredCallback = null;
  let onCloudsClearedCallback = null;

  function snapToGrid(val) {
    return Math.round(val / GRID_SIZE) * GRID_SIZE;
  }

  // =========================================================
  // بافت‌های واقعی کاه‌گل و خشت، آجر، در چوبی و پنجره ارسی
  // =========================================================
  function getMudBrickTexture(THREE) {
    if (cachedMudBrickTex) return cachedMudBrickTex;
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const ctx = c.getContext("2d");

    // زمینه کاه‌گل
    ctx.fillStyle = "#cfa76e";
    ctx.fillRect(0, 0, 256, 256);

    // خطوط بین خشت‌ها
    const rowH = 32;
    const colW = 64;
    for (let r = 0; r < 8; r++) {
      const y = r * rowH;
      const offset = (r % 2) * (colW * 0.5);
      for (let col = -1; col < 5; col++) {
        const x = col * colW + offset;
        const shade = (Math.random() - 0.5) * 18;
        ctx.fillStyle = `rgb(${208 + shade}, ${167 + shade}, ${112 + shade})`;
        ctx.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      }
      // خط ملات افقی
      ctx.fillStyle = "rgba(92, 66, 36, 0.52)";
      ctx.fillRect(0, y, 256, 2.5);
    }
    // خطوط ملات عمودی
    ctx.fillStyle = "rgba(92, 66, 36, 0.45)";
    for (let r = 0; r < 8; r++) {
      const y = r * rowH;
      const offset = (r % 2) * (colW * 0.5);
      for (let col = 0; col < 5; col++) {
        ctx.fillRect(col * colW + offset, y, 2.2, rowH);
      }
    }
    // ذرات کاه داخل کاه‌گل
    ctx.strokeStyle = "rgba(245, 222, 165, 0.48)";
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 160; i++) {
      const sx = Math.random() * 256;
      const sy = Math.random() * 256;
      const ang = Math.random() * Math.PI;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + Math.cos(ang) * 7, sy + Math.sin(ang) * 7);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    cachedMudBrickTex = tex;
    return tex;
  }

  function getFiredBrickTexture(THREE) {
    if (cachedFiredBrickTex) return cachedFiredBrickTex;
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#a66939";
    ctx.fillRect(0, 0, 256, 256);

    const rowH = 24;
    const colW = 48;
    for (let r = 0; r < 11; r++) {
      const y = r * rowH;
      const offset = (r % 2) * (colW * 0.5);
      for (let col = -1; col < 7; col++) {
        const x = col * colW + offset;
        const shade = (Math.random() - 0.5) * 20;
        ctx.fillStyle = `rgb(${176 + shade}, ${112 + shade}, ${64 + shade})`;
        ctx.fillRect(x + 1.5, y + 1.5, colW - 3, rowH - 3);
      }
      ctx.fillStyle = "rgba(68, 42, 20, 0.58)";
      ctx.fillRect(0, y, 256, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    cachedFiredBrickTex = tex;
    return tex;
  }

  function getWoodDoorTexture(THREE) {
    if (cachedWoodDoorTex) return cachedWoodDoorTex;
    const c = document.createElement("canvas");
    c.width = 128; c.height = 192;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#4b2c16";
    ctx.fillRect(0, 0, 128, 192);
    // تخته‌های عمودی در
    for (let x = 0; x < 128; x += 21) {
      ctx.fillStyle = x % 42 === 0 ? "#56341c" : "#442712";
      ctx.fillRect(x + 1, 0, 19, 192);
    }
    // خط وسط دو لنگه در
    ctx.fillStyle = "#221106";
    ctx.fillRect(62, 0, 4, 192);
    // تسمه‌های افقی و گل‌میخ‌های آهنی
    [34, 96, 158].forEach(y => {
      ctx.fillStyle = "#2f1b0d";
      ctx.fillRect(4, y, 120, 12);
      ctx.fillStyle = "#cbd5e1";
      for (let x = 14; x < 120; x += 24) {
        ctx.beginPath(); ctx.arc(x, y + 6, 3, 0, Math.PI * 2); ctx.fill();
      }
    });
    // کوبه‌های در
    ctx.strokeStyle = "#facc15"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(48, 102, 8, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(80, 102, 8, 0, Math.PI * 2); ctx.stroke();

    cachedWoodDoorTex = new THREE.CanvasTexture(c);
    return cachedWoodDoorTex;
  }

  function getLatticeWindowTexture(THREE) {
    if (cachedWindowTex) return cachedWindowTex;
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(0, 0, 128, 128);
    // شیشه‌های رنگی ارسی
    const colors = ["#fde047", "#38bdf8", "#fb923c", "#4ade80"];
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 4; col++) {
        ctx.fillStyle = colors[(r + col) % colors.length];
        ctx.fillRect(col * 32 + 4, r * 32 + 4, 24, 24);
      }
    }
    // قاب چوبی مشبک
    ctx.strokeStyle = "#451a03";
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, 122, 122);
    ctx.lineWidth = 3.5;
    for (let i = 32; i < 128; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 128); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i); ctx.stroke();
    }
    cachedWindowTex = new THREE.CanvasTexture(c);
    return cachedWindowTex;
  }

  function getIranFlagTexture(THREE) {
    if (cachedIranFlagTex) return cachedIranFlagTex;
    const c = document.createElement("canvas");
    c.width = 128; c.height = 84;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#239f40"; ctx.fillRect(0, 0, 128, 28);
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 28, 128, 28);
    ctx.fillStyle = "#da0000"; ctx.fillRect(0, 56, 128, 28);
    ctx.fillStyle = "#da0000"; ctx.beginPath(); ctx.arc(64, 42, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(64, 41, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#da0000"; ctx.fillRect(62.5, 33, 3, 18);
    cachedIranFlagTex = new THREE.CanvasTexture(c);
    return cachedIranFlagTex;
  }

  function getPortraitTexture(THREE, fileName) {
    if (fileName === "khamenei.jpg" && cachedKhameneiTex) return cachedKhameneiTex;
    if (fileName === "khomeini.jpg" && cachedKhomeiniTex) return cachedKhomeiniTex;
    if (fileName === "mojtaba.jpg" && cachedMojtabaTex) return cachedMojtabaTex;
    const tex = new THREE.TextureLoader().load(fileName);
    if (fileName === "khamenei.jpg") cachedKhameneiTex = tex;
    else if (fileName === "khomeini.jpg") cachedKhomeiniTex = tex;
    else if (fileName === "mojtaba.jpg") cachedMojtabaTex = tex;
    return tex;
  }

  function readSavedGraphicsQuality() {
    try {
      const s = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null");
      if (s && (s.graphicsQuality === "low" || s.graphicsQuality === "balanced" || s.graphicsQuality === "high")) {
        return s.graphicsQuality;
      }
    } catch (e) {}
    return "balanced";
  }

  function applyGraphicsQuality(quality) {
    graphicsQuality = quality === "low" || quality === "high" ? quality : "balanced";
    const dpr = window.devicePixelRatio || 1;
    if (graphicsQuality === "low") currentPixelRatio = Math.min(dpr, 0.85);
    else if (graphicsQuality === "high") currentPixelRatio = Math.min(dpr, isMobileDevice ? 1.35 : 1.8);
    else currentPixelRatio = Math.min(dpr, isMobileDevice ? 1.1 : 1.4);

    if (renderer) {
      renderer.setPixelRatio(currentPixelRatio);
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      renderer.shadowMap.enabled = graphicsQuality !== "low";
    }
    if (sunLight) {
      sunLight.castShadow = graphicsQuality !== "low" && camDist < (graphicsQuality === "high" ? 12000 : 8500);
    }
  }

  function getTerrain() { return window.ABADINO_TERRAIN || null; }
  function getTerrainHeightSafe(x, z) { const t = getTerrain(); return t ? t.getTerrainHeight(x, z, habitableHalfSize) : 0; }
  function riverCenterZSafe(x) { const t = getTerrain(); return t ? t.riverCenterZ(x) : 50000; }
  function riverHalfWidthSafe(x) { const t = getTerrain(); return t && typeof t.riverHalfWidth === "function" ? t.riverHalfWidth(x) : 1100; }
  function squareDistSafe(x, z) { const t = getTerrain(); return t ? t.squareDistFromCenter(x, z) : Math.max(Math.abs(x), Math.abs(z)); }

  function isCellInRiverOrMountain(x, z) {
    const rz = riverCenterZSafe(x);
    const rw = riverHalfWidthSafe(x);
    if (Math.abs(z - rz) < rw + 60) return true;
    return getTerrainHeightSafe(x, z) > 260;
  }

  function isPointBuildableSafe(x, z, tilesW = 4, tilesD = 4, ignoreId = null) {
    const halfW = (tilesW * GRID_SIZE) * 0.5;
    const halfD = (tilesD * GRID_SIZE) * 0.5;
    const rz = riverCenterZSafe(x);
    const rw = riverHalfWidthSafe(x);
    if (Math.abs(z - rz) < rw + halfD + 100) return false;
    if (Math.abs(z) < halfD + 170) return false; // حریم جاده مرکزی
    if (getTerrainHeightSafe(x, z) > 220) return false;

    // جلوگیری از همپوشانی با سازه‌های دیگر
    const list = loadSavedPlacedBuildings();
    for (const b of list) {
      if (ignoreId && b.id === ignoreId) continue;
      const bw = ((b.tilesW || 4) * GRID_SIZE) * 0.5;
      const bd = ((b.tilesD || 4) * GRID_SIZE) * 0.5;
      if (Math.abs(x - b.x) < (halfW + bw - 5) && Math.abs(z - b.z) < (halfD + bd - 5)) {
        return false;
      }
    }

    const t = getTerrain();
    if (t && typeof t.isPointBuildable === "function") {
      return t.isPointBuildable(x, z, habitableHalfSize);
    }
    return x >= unlockedMinX + 500 && x <= unlockedMaxX - 500 && z >= -42000 && z <= 46000;
  }

  function getDynamicMaxCamDist() {
    const halfSpan = Math.max(50000, (unlockedMaxX - unlockedMinX) * 0.5) + 8000;
    const aspect = camera ? camera.aspect : (window.innerWidth / Math.max(1, window.innerHeight));
    const vFovRad = (46 * Math.PI) / 180;
    const tanHalfV = Math.tan(vFovRad * 0.5);
    const distV = halfSpan / tanHalfV;
    const distH = halfSpan / Math.max(0.22, tanHalfV * aspect);
    return Math.min(340000, Math.max(155000, Math.max(distV, distH) * 1.04));
  }

  function updateGroundGrid() {
    if (!scene || !THREE_LIB) return;
    if (placementState || camDist > 3800) {
      if (gridLinesMesh) gridLinesMesh.visible = false;
      return;
    }

    const cx = snapToGrid(targetX);
    const cz = snapToGrid(targetZ);
    const opacityFactor = Math.max(0, Math.min(0.13, (1 - (camDist - 900) / 2900) * 0.13));

    if (!gridLinesMesh) {
      const mat = new THREE_LIB.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: opacityFactor, depthWrite: false });
      gridLinesMesh = new THREE_LIB.LineSegments(new THREE_LIB.BufferGeometry(), mat);
      gridLinesMesh.renderOrder = 2;
      scene.add(gridLinesMesh);
    }

    gridLinesMesh.visible = opacityFactor > 0.015;
    gridLinesMesh.material.opacity = opacityFactor;

    if (cx === lastGridCenterX && cz === lastGridCenterZ) return;
    lastGridCenterX = cx;
    lastGridCenterZ = cz;

    const radiusCells = 16;
    const positions = [];
    for (let ix = -radiusCells; ix <= radiusCells; ix++) {
      for (let iz = -radiusCells; iz <= radiusCells; iz++) {
        const x0 = cx + ix * GRID_SIZE;
        const z0 = cz + iz * GRID_SIZE;
        if (isCellInRiverOrMountain(x0, z0)) continue;
        const y0 = getTerrainHeightSafe(x0, z0) + 2.5;
        if (ix < radiusCells) {
          const x1 = x0 + GRID_SIZE;
          if (!isCellInRiverOrMountain(x1, z0)) positions.push(x0, y0, z0, x1, getTerrainHeightSafe(x1, z0) + 2.5, z0);
        }
        if (iz < radiusCells) {
          const z1 = z0 + GRID_SIZE;
          if (!isCellInRiverOrMountain(x0, z1)) positions.push(x0, y0, z0, x0, getTerrainHeightSafe(x0, z1) + 2.5, z1);
        }
      }
    }

    gridLinesMesh.geometry.dispose();
    const geo = new THREE_LIB.BufferGeometry();
    geo.setAttribute("position", new THREE_LIB.Float32BufferAttribute(positions, 3));
    gridLinesMesh.geometry = geo;
  }

  // پیکان سه‌بعدی مدرن، بزرگ و سبز نیمه‌شفاف
  function createModern3DArrow(THREE, dx, dz) {
    const arrowGroup = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.65,
      roughness: 0.25, metalness: 0.15, transparent: true, opacity: 0.82
    });
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(28, 14, 52), mat);
    shaft.position.set(0, 0, -22);
    shaft.userData = { nudgeDir: { dx, dz } };
    const head = new THREE.Mesh(new THREE.ConeGeometry(36, 58, 4), mat);
    head.rotation.x = Math.PI * 0.5;
    head.rotation.y = Math.PI * 0.25;
    head.position.set(0, 0, 28);
    head.userData = { nudgeDir: { dx, dz } };
    arrowGroup.add(shaft, head);
    arrowGroup.userData = { nudgeDir: { dx, dz } };
    return arrowGroup;
  }

  // =========================================================
  // نگهبان سنتی نیزه‌به‌دست برای دو طرف دروازه‌های دارالحکومه
  // =========================================================
  function createGateGuard(THREE) {
    const g = new THREE.Group();
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x29180c, roughness: 0.8 });
    const armorMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.65 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.3 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.7 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.25 });

    // پاها و چکمه‌ها
    [-3.5, 3.5].forEach(lx => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, 13, 6), bootMat);
      leg.position.set(lx, 6.5, 0);
      g.add(leg);
    });
    // زره و کمربند طلایی
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 7.5, 17, 8), armorMat);
    torso.position.y = 20;
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(7.6, 7.6, 3, 8), goldMat);
    belt.position.y = 14;
    // سر و کلاه‌خود سنتی
    const head = new THREE.Mesh(new THREE.SphereGeometry(5, 8, 8), skinMat);
    head.position.y = 33;
    const helmet = new THREE.Mesh(new THREE.ConeGeometry(5.8, 9, 8), goldMat);
    helmet.position.y = 39;
    // سپر گرد در دست چپ
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 2, 10), goldMat);
    shield.rotation.x = Math.PI * 0.5;
    shield.position.set(-8, 20, 4);
    // نیزه بلند در دست راست
    const spearShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 56, 6), woodMat);
    spearShaft.position.set(8.5, 28, 2);
    const spearTip = new THREE.Mesh(new THREE.ConeGeometry(2.6, 10, 6), steelMat);
    spearTip.position.set(8.5, 60, 2);

    g.add(torso, belt, head, helmet, shield, spearShaft, spearTip);
    return g;
  }

  // =========================================================
  // کارگران کلنگ‌به‌دست پرجزئیات + داربست چوبی
  // =========================================================
  function createConstructionOverlay(THREE, buildingObj, halfSpan) {
    const group = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4d25, roughness: 0.85 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.85 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 });
    const tunicMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.78 });
    const vestMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.82 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.7 });
    const hatMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 });
    const beardMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7, roughness: 0.3 });
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.95 });

    // داربست چوبی دور بنا
    const s = halfSpan + 14;
    const poleH = Math.min(105, Math.max(58, halfSpan * 0.35));
    const corners = [[-s, -s], [s, -s], [-s, s], [s, s]];
    corners.forEach(([px, pz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.5, poleH, 6), woodMat);
      pole.position.set(px, poleH * 0.5, pz);
      group.add(pole);
    });
    [poleH * 0.4, poleH * 0.82].forEach(h => {
      const bN = new THREE.Mesh(new THREE.BoxGeometry(s * 2, 3.5, 3.5), woodMat); bN.position.set(0, h, -s);
      const bS = new THREE.Mesh(new THREE.BoxGeometry(s * 2, 3.5, 3.5), woodMat); bS.position.set(0, h, s);
      const bE = new THREE.Mesh(new THREE.BoxGeometry(3.5, 3.5, s * 2), woodMat); bE.position.set(s, h, 0);
      const bW = new THREE.Mesh(new THREE.BoxGeometry(3.5, 3.5, s * 2), woodMat); bW.position.set(-s, h, 0);
      group.add(bN, bS, bE, bW);
    });

    // ۴ کارگر پرجزئیات با کلنگ
    const workers = [];
    const distOut = halfSpan + 34;
    const workerSpots = [
      { x: -halfSpan * 0.4, z: distOut, rotY: Math.PI },
      { x: halfSpan * 0.4,  z: distOut, rotY: Math.PI },
      { x: distOut,         z: 0,       rotY: -Math.PI * 0.5 },
      { x: -distOut,        z: 0,       rotY: Math.PI * 0.5 }
    ];

    workerSpots.forEach((wp, idx) => {
      const wGrp = new THREE.Group();
      wGrp.position.set(wp.x, 0, wp.z);
      wGrp.rotation.y = wp.rotY;

      // چکمه و شلوار
      [-3.5, 3.5].forEach(lx => {
        const boot = new THREE.Mesh(new THREE.BoxGeometry(4.2, 5, 6), bootMat);
        boot.position.set(lx, 2.5, 1);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 10, 6), pantsMat);
        leg.position.set(lx, 9.5, 0);
        wGrp.add(boot, leg);
      });

      // تنه، جلیقه و کمربند
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 7.5, 16, 8), tunicMat);
      torso.position.y = 21;
      const vest = new THREE.Mesh(new THREE.CylinderGeometry(7, 7.8, 12, 8), vestMat);
      vest.position.y = 22;
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(7.9, 7.9, 2.6, 8), bootMat);
      belt.position.y = 15;

      // سر، ریش و کلاه/عمامه سنتی
      const head = new THREE.Mesh(new THREE.SphereGeometry(5.8, 8, 8), skinMat);
      head.position.y = 34;
      const beard = new THREE.Mesh(new THREE.BoxGeometry(5.5, 4, 3), beardMat);
      beard.position.set(0, 31, 4.5);
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 6.2, 5.5, 8), hatMat);
      hat.position.y = 39.5;

      // دست چپ
      const leftArm = new THREE.Mesh(new THREE.BoxGeometry(3.6, 13, 3.6), tunicMat);
      leftArm.position.set(-8.5, 22, 2);
      leftArm.rotation.x = -0.4;

      // دست راست + کلنگ دوطرفه آهنی
      const armPivot = new THREE.Group();
      armPivot.position.set(8.5, 27, 2);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(3.8, 13, 3.8), tunicMat);
      arm.position.set(0, -5.5, 3);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(2.4, 6, 6), skinMat);
      hand.position.set(0, -11, 6);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 26, 6), woodMat);
      handle.rotation.x = Math.PI * 0.5;
      handle.position.set(0, -11, 14);
      const pickHead = new THREE.Mesh(new THREE.BoxGeometry(18, 3.2, 4), ironMat);
      pickHead.position.set(0, -11, 25);
      armPivot.add(arm, hand, handle, pickHead);

      const spark = new THREE.Mesh(new THREE.OctahedronGeometry(5.5, 0), sparkMat);
      spark.position.set(7, 16, 28);

      wGrp.add(torso, vest, belt, head, beard, hat, leftArm, armPivot, spark);
      group.add(wGrp);
      workers.push({ group: wGrp, armPivot, spark, phase: idx * 1.55 });
    });

    return { group, workers, buildingObj };
  }

  // =========================================================
  // سازنده مدل سه‌بعدی «دارالحکومه» (بهینه‌شده بدون لگ + بافت خشت + ۲ نگهبان هر دروازه)
  // =========================================================
  function createDarolHokomehMesh(THREE, level = 1, isPreview = false, tilesW = 12, tilesD = 12, skipFlagAnim = false, isFixed = true) {
    const lvl = Math.max(1, Math.min(15, Number(level) || 1));
    const root = new THREE.Group();
    const buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody";
    root.add(buildingGroup);

    const opacity = isPreview ? 0.68 : 1.0;
    const transparent = isPreview;
    const previewMats = [];

    const mkMat = (color, opts = {}) => {
      const m = new THREE.MeshStandardMaterial(Object.assign({
        color, roughness: 0.84, metalness: 0.06, transparent, opacity
      }, opts));
      if (isPreview) previewMats.push(m);
      return m;
    };

    const mudTex = getMudBrickTexture(THREE);
    const brickTex = getFiredBrickTexture(THREE);
    const doorTex = getWoodDoorTexture(THREE);
    const winTex = getLatticeWindowTexture(THREE);

    const stoneCol = lvl >= 15 ? 0xe5dfd3 : (lvl >= 10 ? 0xb9aa92 : 0x9b8b76);
    const paveCol = lvl >= 12 ? 0xf2e4ca : 0xe4cea8;
    const wallCol = lvl >= 13 ? 0xf5e2bc : (lvl >= 7 ? 0xebd1a4 : 0xe0c08c);
    const brickCol = lvl >= 10 ? 0xd99252 : 0xc98850;
    const domeCol = lvl >= 13 ? 0xf59e0b : 0x0ea5e9;

    const matStone = mkMat(stoneCol, { roughness: 0.88 });
    const matCourtyard = mkMat(paveCol, { roughness: 0.88 });
    const matPath = mkMat(lvl >= 15 ? 0xfaf2e1 : 0xc9b697, { roughness: 0.82 });
    const matMudBrick = mkMat(wallCol, { map: mudTex, roughness: 0.86 });
    const matBrick = mkMat(brickCol, { map: brickTex, roughness: 0.8 });
    const matDarkWood = mkMat(0xffffff, { map: doorTex, roughness: 0.72 });
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.3, metalness: 0.25, emissive: 0x0369a1, emissiveIntensity: 0.25 });
    const matDome = mkMat(domeCol, { roughness: 0.25, metalness: lvl >= 13 ? 0.72 : 0.28, emissive: lvl >= 13 ? 0xb45309 : 0x0369a1, emissiveIntensity: 0.3 });
    const matGold = mkMat(0xfacc15, { roughness: 0.26, metalness: 0.74 });
    const matWindowGlow = mkMat(0xffffff, { map: winTex, emissive: 0xf59e0b, emissiveIntensity: 0.55, roughness: 0.3 });
    const matGarden = mkMat(0x3f7d32, { roughness: 0.9 });
    const matCypress = mkMat(0x1f5c2e, { roughness: 0.85 });
    const matFlame = mkMat(0xffa928, { emissive: 0xff6b00, emissiveIntensity: 1.5, roughness: 0.2 });

    const iranFlagMat = new THREE.MeshStandardMaterial({ map: getIranFlagTexture(THREE), roughness: 0.55, side: THREE.DoubleSide, transparent, opacity });
    const khameneiMat = new THREE.MeshBasicMaterial({ map: getPortraitTexture(THREE, "khamenei.jpg"), side: THREE.DoubleSide, transparent, opacity });
    const khomeiniMat = new THREE.MeshBasicMaterial({ map: getPortraitTexture(THREE, "khomeini.jpg"), side: THREE.DoubleSide, transparent, opacity });
    const mojtabaMat = new THREE.MeshBasicMaterial({ map: getPortraitTexture(THREE, "mojtaba.jpg"), side: THREE.DoubleSide, transparent, opacity });

    // فقط سازه‌های اصلی castShadow دارند تا هنگام زوم نزدیک هیچ لگی نباشد
    const addBox = (w, h, d, x, y, z, mat, cast = false) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; }
      else if (!isPreview) { m.receiveShadow = true; }
      buildingGroup.add(m);
      return m;
    };

    const fullSize = tilesW * GRID_SIZE;
    addBox(fullSize, 24, fullSize, 0, 12, 0, matStone, false);
    addBox(fullSize - 44, 4, fullSize - 44, 0, 26, 0, matCourtyard, false);
    addBox(86, 2.5, fullSize - 60, 0, 28.5, 0, matPath, false);
    addBox(fullSize - 60, 2.5, 86, 0, 28.5, 0, matPath, false);

    const wallH = lvl >= 10 ? 68 : (lvl >= 6 ? 58 : 50);
    const wallY = 28 + wallH * 0.5;
    const wallT = 22;
    const segLen = 226;
    const halfW = 322;

    [-halfW, halfW].forEach(zPos => {
      addBox(segLen, wallH, wallT, -195, wallY, zPos, matMudBrick, true);
      addBox(segLen, wallH, wallT, 195, wallY, zPos, matMudBrick, true);
      if (lvl >= 3) {
        const capMat = lvl >= 14 ? matGold : matBrick;
        for (let cx = -280; cx <= -110; cx += 34) addBox(16, 12, wallT + 2, cx, wallY + wallH * 0.5 + 5, zPos, capMat, false);
        for (let cx = 110; cx <= 280; cx += 34) addBox(16, 12, wallT + 2, cx, wallY + wallH * 0.5 + 5, zPos, capMat, false);
      }
    });

    [-halfW, halfW].forEach(xPos => {
      addBox(wallT, wallH, segLen, xPos, wallY, -195, matMudBrick, true);
      addBox(wallT, wallH, segLen, xPos, wallY, 195, matMudBrick, true);
      if (lvl >= 3) {
        const capMat = lvl >= 14 ? matGold : matBrick;
        for (let cz = -280; cz <= -110; cz += 34) addBox(wallT + 2, 12, 16, xPos, wallY + wallH * 0.5 + 5, cz, capMat, false);
        for (let cz = 110; cz <= 280; cz += 34) addBox(wallT + 2, 12, 16, xPos, wallY + wallH * 0.5 + 5, cz, capMat, false);
      }
    });

    const addIranFlag = (fx, fy, fz, scale = 1) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.8 * scale, 1.8 * scale, 48 * scale, 6), matGold);
      pole.position.set(fx, fy + 24 * scale, fz);
      buildingGroup.add(pole);
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(36 * scale, 22 * scale, 2, 1), iranFlagMat);
      cloth.position.set(fx + 18 * scale, fy + 36 * scale, fz);
      buildingGroup.add(cloth);
      if (!isPreview && !skipFlagAnim) animatedFlags.push({ mesh: cloth, phase: Math.random() * 6.28 });
    };

    const towerH = lvl >= 10 ? 152 : (lvl >= 7 ? 134 : 118);
    const towerCoords = [[-322, -322], [322, -322], [-322, 322], [322, 322]];
    towerCoords.forEach(([tx, tz]) => {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(30, 36, towerH, 10), matMudBrick);
      body.position.set(tx, 34 + towerH * 0.5, tz);
      if (!isPreview) { body.castShadow = true; body.receiveShadow = true; }
      buildingGroup.add(body);

      const crown = new THREE.Mesh(new THREE.CylinderGeometry(36, 31, 22, 10), lvl >= 10 ? matGold : matBrick);
      crown.position.set(tx, 34 + towerH + 9, tz);
      buildingGroup.add(crown);

      addIranFlag(tx, 34 + towerH + 18, tz, 1.0);
      if (lvl >= 7) {
        const flame = new THREE.Mesh(new THREE.ConeGeometry(9, 22, 6), matFlame);
        flame.position.set(tx, 34 + towerH + 28, tz);
        buildingGroup.add(flame);
      }
    });

    // ۴ دروازه با سردر قوسی + ۲ نگهبان در دو طرف هر دروازه
    const buildGate = (gx, gz, rotY, hasPortraits) => {
      const g = new THREE.Group();
      g.position.set(gx, 26, gz);
      g.rotation.y = rotY;
      const gH = hasPortraits ? (lvl >= 8 ? 112 : 96) : 82;
      const gW = hasPortraits ? 142 : 108;

      const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(30, gH, 34), matBrick);
      leftPillar.position.set(-gW * 0.5 + 15, gH * 0.5, 0);
      const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(30, gH, 34), matBrick);
      rightPillar.position.set(gW * 0.5 - 15, gH * 0.5, 0);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(gW + 6, 22, 34), matBrick);
      topBar.position.set(0, gH - 8, 0);
      const doorWood = new THREE.Mesh(new THREE.BoxGeometry(gW - 60, gH * 0.58, 8), matDarkWood);
      doorWood.position.set(0, gH * 0.29, 0);

      const archShape = new THREE.Shape();
      const archR = gW * 0.42;
      archShape.moveTo(-archR, 0);
      archShape.lineTo(archR, 0);
      archShape.absarc(0, 0, archR, 0, Math.PI, false);
      const archGeo = new THREE.ExtrudeGeometry(archShape, { depth: 34, bevelEnabled: false });
      archGeo.translate(0, 0, -17);
      const archWall = new THREE.Mesh(archGeo, matBrick);
      archWall.position.set(0, gH + 2, 0);

      const trimShape = new THREE.Shape();
      trimShape.moveTo(-(archR + 3), 0);
      trimShape.absarc(0, 0, archR + 3, Math.PI, 0, true);
      trimShape.lineTo(archR - 5, 0);
      trimShape.absarc(0, 0, archR - 5, 0, Math.PI, false);
      const trimGeo = new THREE.ExtrudeGeometry(trimShape, { depth: 36, bevelEnabled: false });
      trimGeo.translate(0, 0, -18);
      const archTrim = new THREE.Mesh(trimGeo, lvl >= 12 ? matGold : matTurquoise);
      archTrim.position.set(0, gH + 2, 0);

      g.add(leftPillar, rightPillar, topBar, doorWood, archWall, archTrim);

      // ۲ نگهبان در دو طرف دروازه (چپ و راست)
      if (!isPreview) {
        const guardL = createGateGuard(THREE);
        guardL.position.set(-gW * 0.5 - 16, 0, 26);
        const guardR = createGateGuard(THREE);
        guardR.position.set(gW * 0.5 + 16, 0, 26);
        g.add(guardL, guardR);
      }

      if (hasPortraits) {
        const frameMat = lvl >= 10 ? matGold : matDarkWood;
        const frameL = new THREE.Mesh(new THREE.BoxGeometry(26, 38, 2), frameMat);
        frameL.position.set(-gW * 0.5 + 15, gH * 0.52, 18);
        const picL = new THREE.Mesh(new THREE.PlaneGeometry(22, 34), khomeiniMat);
        picL.position.set(-gW * 0.5 + 15, gH * 0.52, 19.4);

        const frameR = new THREE.Mesh(new THREE.BoxGeometry(26, 38, 2), frameMat);
        frameR.position.set(gW * 0.5 - 15, gH * 0.52, 18);
        const picR = new THREE.Mesh(new THREE.PlaneGeometry(22, 34), khameneiMat);
        picR.position.set(gW * 0.5 - 15, gH * 0.52, 19.4);

        const frameC = new THREE.Mesh(new THREE.BoxGeometry(30, 40, 2.2), matGold);
        frameC.position.set(0, gH + 26, 18.2);
        const picC = new THREE.Mesh(new THREE.PlaneGeometry(26, 36), mojtabaMat);
        picC.position.set(0, gH + 26, 19.6);

        g.add(frameL, picL, frameR, picR, frameC, picC);
      }

      buildingGroup.add(g);
    };

    buildGate(0, halfW, 0, true);
    buildGate(0, -halfW, Math.PI, true);
    buildGate(halfW, 0, Math.PI * 0.5, false);
    buildGate(-halfW, 0, -Math.PI * 0.5, false);

    // عمارت مرکزی
    addBox(300, 18, 232, 0, 37, -44, matStone, false);
    addBox(146, 8, 24, 0, 32, 82, matStone, false);
    addBox(164, 6, 20, 0, 28, 98, matStone, false);

    addBox(236, 66, 154, 0, 79, -56, matMudBrick, true);
    addBox(64, 56, 124, -146, 74, -46, matBrick, true);
    addBox(64, 56, 124, 146, 74, -46, matBrick, true);

    if (lvl >= 9) {
      addBox(68, 7, 128, -146, 104, -46, lvl >= 14 ? matGold : matTurquoise, false);
      addBox(68, 7, 128, 146, 104, -46, lvl >= 14 ? matGold : matTurquoise, false);
    }

    addBox(206, 12, 56, 0, 108, 44, matBrick, false);
    [-82, -50, -18, 18, 50, 82].forEach(px => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 8, 60, 8), lvl >= 12 ? matGold : matBrick);
      col.position.set(px, 76, 60);
      buildingGroup.add(col);
    });

    [-64, -22, 22, 64].forEach(wx => addBox(22, 28, 5, wx, 76, 23, matWindowGlow, false));
    addBox(22, 24, 5, -146, 74, 18, matWindowGlow, false);
    addBox(22, 24, 5, 146, 74, 18, matWindowGlow, false);

    if (lvl >= 5) {
      addBox(166, 54, 114, 0, 139, -56, matMudBrick, true);
      addBox(176, 9, 124, 0, 168, -56, lvl >= 12 ? matGold : matTurquoise, false);
      [-52, 0, 52].forEach(wx => addBox(24, 28, 5, wx, 138, 3, matWindowGlow, false));
    }

    if (lvl >= 6) {
      addBox(34, 86, 28, 76, 154, -110, matBrick, false);
      addBox(42, 9, 34, 76, 200, -110, matMudBrick, false);
    }
    if (lvl >= 9) {
      addBox(34, 86, 28, -76, 154, -110, matBrick, false);
      addBox(42, 9, 34, -76, 200, -110, matMudBrick, false);
    }

    if (lvl >= 8) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(50, 52, 16, 14), matBrick);
      drum.position.set(0, 178, -56);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), matDome);
      dome.position.set(0, 184, -56);
      const finial = new THREE.Mesh(new THREE.ConeGeometry(6.5, 34, 6), matGold);
      finial.position.set(0, 246, -56);
      buildingGroup.add(drum, dome, finial);

      if (lvl >= 15) {
        const crownRing = new THREE.Mesh(new THREE.TorusGeometry(52, 4.5, 6, 24), matGold);
        crownRing.rotation.x = Math.PI * 0.5;
        crownRing.position.set(0, 186, -56);
        buildingGroup.add(crownRing);
      }
    }

    const flagY = lvl >= 5 ? 170 : 112;
    addIranFlag(-78, flagY, -2, 0.9);
    addIranFlag(78, flagY, -2, 0.9);

    const poolRim = new THREE.Mesh(new THREE.CylinderGeometry(62, 66, 12, 8), matStone);
    poolRim.position.set(0, 32, 182);
    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(54, 54, 13, 8), matTurquoise);
    poolWater.position.set(0, 33, 182);
    buildingGroup.add(poolRim, poolWater);

    if (lvl >= 11) {
      const fBase = new THREE.Mesh(new THREE.CylinderGeometry(12, 16, 16, 8), matStone);
      fBase.position.set(0, 40, 182);
      const jet = new THREE.Mesh(new THREE.CylinderGeometry(4, 8, 30, 8), matTurquoise);
      jet.position.set(0, 56, 182);
      buildingGroup.add(fBase, jet);
    }
    if (lvl >= 13) {
      [[-74, 182], [74, 182], [0, 110], [0, 254]].forEach(([lx, lz]) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.5, 28, 6), matGold);
        post.position.set(lx, 40, lz);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(6, 6, 6), matWindowGlow);
        lamp.position.set(lx, 56, lz);
        buildingGroup.add(post, lamp);
      });
    }

    [[-184, 182], [184, 182], [-216, -206], [216, -206]].forEach(([bx, bz]) => {
      addBox(118, 6, 88, bx, 30, bz, matGarden, false);
      if (lvl >= 2) {
        const tree1 = new THREE.Mesh(new THREE.ConeGeometry(15, 56, 6), matCypress);
        tree1.position.set(bx - 28, 60, bz);
        const tree2 = new THREE.Mesh(new THREE.ConeGeometry(13, 46, 6), matCypress);
        tree2.position.set(bx + 28, 55, bz);
        buildingGroup.add(tree1, tree2);
      }
    });

    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  // =========================================================
  // سازنده مدل سه‌بعدی «خانه خشتی» (۴×۴ مربع = ۲۴۰×۲۴۰، ۳ سطح قدیمی و متمایز)
  // =========================================================
  function createMudHouseMesh(THREE, level = 1, isPreview = false, tilesW = 4, tilesD = 4) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group();
    const buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody";
    root.add(buildingGroup);

    const opacity = isPreview ? 0.68 : 1.0;
    const transparent = isPreview;
    const previewMats = [];

    const mkMat = (color, opts = {}) => {
      const m = new THREE.MeshStandardMaterial(Object.assign({
        color, roughness: 0.88, metalness: 0.04, transparent, opacity
      }, opts));
      if (isPreview) previewMats.push(m);
      return m;
    };

    const mudTex = getMudBrickTexture(THREE);
    const brickTex = getFiredBrickTexture(THREE);
    const doorTex = getWoodDoorTexture(THREE);
    const winTex = getLatticeWindowTexture(THREE);

    const matBase = mkMat(0x9b8971);
    const matMud = mkMat(lvl === 3 ? 0xe5c896 : (lvl === 2 ? 0xdcb87e : 0xd0a76d), { map: mudTex });
    const matBrick = mkMat(0xb87642, { map: brickTex });
    const matDoor = mkMat(0xffffff, { map: doorTex });
    const matWin = mkMat(0xffffff, { map: winTex, emissive: 0xf59e0b, emissiveIntensity: 0.5 });
    const matWood = mkMat(0x5c381c);
    const matWater = mkMat(0x0ea5e9, { roughness: 0.3 });
    const matGarden = mkMat(0x4b7f36);

    const addBox = (w, h, d, x, y, z, mat, cast = false) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; }
      else if (!isPreview) { m.receiveShadow = true; }
      buildingGroup.add(m);
      return m;
    };

    // سکوی دقیقاً ۴×۴ مربع (۲۴۰×۲۴۰)
    const fullSize = tilesW * GRID_SIZE; // 240
    addBox(fullSize, 10, fullSize, 0, 5, 0, matBase, false);

    // دیوار حیاط خشتی کوتاه دور خانه
    addBox(224, 24, 10, 0, 22, -108, matMud, false);
    addBox(10, 24, 216, -108, 22, 0, matMud, false);
    addBox(10, 24, 216, 108, 22, 0, matMud, false);
    // دیوار جلویی با در چوبی کوچه
    addBox(76, 26, 10, -70, 23, 108, matMud, false);
    addBox(76, 26, 10, 70, 23, 108, matMud, false);
    addBox(72, 12, 12, 0, 40, 108, matBrick, false);
    addBox(56, 32, 6, 0, 24, 108, matDoor, false);

    // بدنه اصلی خانه خشتی در نیمه پشتی حیاط
    addBox(186, 52, 104, 0, 36, -42, matMud, true);
    // لبه کاه‌گلی پشت‌بام و تیرک‌های چوبی بیرون‌زده (ناودان/تیرچوبی قدیمی)
    addBox(194, 7, 112, 0, 64, -42, matBrick, false);
    [-64, -32, 0, 32, 64].forEach(bx => {
      addBox(6, 5, 16, bx, 60, 16, matWood, false);
    });

    // در و پنجره‌های ارسی خانه
    addBox(30, 38, 5, 0, 29, 12, matDoor, false);
    addBox(24, 22, 5, -52, 38, 12, matWin, false);
    addBox(24, 22, 5, 52, 38, 12, matWin, false);

    // سطح ۱: گنبد گلی کوچک سنتی روی بام
    const mudDome = new THREE.Mesh(new THREE.SphereGeometry(32, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), matMud);
    mudDome.position.set(0, 66, -42);
    buildingGroup.add(mudDome);

    // سطح ۲: حوضچه آبی کوچک در حیاط + باغچه + ایوان چوبی جلو
    if (lvl >= 2) {
      addBox(120, 6, 32, 0, 56, 26, matWood, false);
      [-52, 52].forEach(px => {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 4, 46, 6), matWood);
        p.position.set(px, 33, 38);
        buildingGroup.add(p);
      });
      const pool = new THREE.Mesh(new THREE.CylinderGeometry(24, 26, 6, 8), matWater);
      pool.position.set(0, 13, 66);
      buildingGroup.add(pool);
      addBox(46, 4, 34, -68, 12, 66, matGarden, false);
      addBox(46, 4, 34, 68, 12, 66, matGarden, false);
    }

    // سطح ۳: بالاخانه/اتاقک دوم + بادگیر سنتی کوچک روی بام
    if (lvl >= 3) {
      addBox(98, 34, 64, -30, 84, -46, matMud, true);
      addBox(104, 6, 70, -30, 103, -46, matBrick, false);
      addBox(20, 18, 4, -30, 84, -12, matWin, false);
      // بادگیر کوچک خشتی
      addBox(24, 44, 20, 56, 88, -56, matBrick, false);
      addBox(28, 6, 24, 56, 112, -56, matMud, false);
    }

    // ۴ پیکان سه‌بعدی سبز مدرن هنگام جانمایی
    if (isPreview) {
      root.userData.previewMats = previewMats;
      const fw = tilesW * GRID_SIZE;
      const fd = tilesD * GRID_SIZE;
      const arrowsGroup = new THREE.Group();
      arrowsGroup.name = "placementArrows";
      const arrowConfigs = [
        { dx: 0, dz: -1, x: 0, z: -(fd * 0.5 + 68), rotY: Math.PI },
        { dx: 0, dz: 1,  x: 0, z: (fd * 0.5 + 68),  rotY: 0 },
        { dx: 1, dz: 0,  x: (fw * 0.5 + 68), z: 0,  rotY: Math.PI * 0.5 },
        { dx: -1, dz: 0, x: -(fw * 0.5 + 68), z: 0, rotY: -Math.PI * 0.5 }
      ];
      arrowConfigs.forEach(cfg => {
        const arr = createModern3DArrow(THREE, cfg.dx, cfg.dz);
        arr.position.set(cfg.x, 26, cfg.z);
        arr.rotation.y = cfg.rotY;
        arrowsGroup.add(arr);
      });
      root.add(arrowsGroup);
    }

    return root;
  }

  function createBuildingMeshByType(THREE, type, level, isPreview, tilesW, tilesD, skipFlagAnim = false, isFixed = false) {
    if (type === "darol_hokomeh") return createDarolHokomehMesh(THREE, level, isPreview, tilesW || 12, tilesD || 12, skipFlagAnim, true);
    if (type === "house") return createMudHouseMesh(THREE, level, isPreview, tilesW || 4, tilesD || 4);
    return null;
  }

  function getBuildingPreviewImage(type = "darol_hokomeh", level = 1) {
    const key = `${type}_${level}`;
    if (previewImageCache[key]) return previewImageCache[key];
    if (!THREE_LIB) return "";

    try {
      const offRenderer = new THREE_LIB.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      offRenderer.setSize(220, 160);
      const offScene = new THREE_LIB.Scene();
      offScene.add(new THREE_LIB.HemisphereLight(0xfff8e6, 0x8f6f42, 1.0));
      const dLight = new THREE_LIB.DirectionalLight(0xfff3d4, 1.3);
      dLight.position.set(450, 750, 550);
      offScene.add(dLight);

      const isDarol = type === "darol_hokomeh";
      const mesh = createBuildingMeshByType(THREE_LIB, type, level, false, isDarol ? 12 : 4, isDarol ? 12 : 4, true, isDarol);
      if (mesh) offScene.add(mesh);

      const offCam = new THREE_LIB.PerspectiveCamera(40, 220 / 160, 10, 5000);
      if (isDarol) {
        offCam.position.set(620, 580, 720);
        offCam.lookAt(0, 60, 0);
      } else {
        offCam.position.set(250, 230, 290);
        offCam.lookAt(0, 35, 0);
      }

      offRenderer.render(offScene, offCam);
      const url = offRenderer.domElement.toDataURL("image/png");
      offRenderer.dispose();
      previewImageCache[key] = url;
      return url;
    } catch (e) {
      return "";
    }
  }

  function loadSavedPlacedBuildings() {
    try {
      const list = JSON.parse(localStorage.getItem("abadino_placed_buildings_v1") || "[]");
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function savePlacedBuildingsList(list) { try { localStorage.setItem("abadino_placed_buildings_v1", JSON.stringify(list)); } catch (e) {} }

  function clearAllPlacedMeshes() {
    if (scene) placedMeshes.forEach(m => scene.remove(m));
    placedMeshes = [];
    animatedFlags = [];
    activeWorkSites = [];
  }

  function spawnBuildingInScene(b) {
    if (!scene || !THREE_LIB || !b) return;
    const mesh = createBuildingMeshByType(THREE_LIB, b.type, b.level || 1, false, b.tilesW, b.tilesD, false, b.type === "darol_hokomeh");
    if (!mesh) return;
    const y = getTerrainHeightSafe(b.x, b.z);
    mesh.position.set(b.x, y, b.z);
    const body = mesh.getObjectByName("buildingBody");
    if (body) body.rotation.y = b.rotY || 0;
    mesh.userData = { buildingId: b.id, buildingType: b.type };

    const now = Date.now();
    if (b.buildEndAt && b.buildEndAt > now) {
      const halfSpan = ((b.tilesW || 4) * GRID_SIZE) * 0.5;
      const site = createConstructionOverlay(THREE_LIB, b, halfSpan);
      mesh.add(site.group);
      activeWorkSites.push({ buildingId: b.id, building: b, bodyMesh: body, workers: site.workers });
    }

    scene.add(mesh);
    placedMeshes.push(mesh);
  }

  function restorePlacedBuildings() {
    clearAllPlacedMeshes();
    const list = loadSavedPlacedBuildings();
    villageBuildings = list.slice();
    list.forEach(spawnBuildingInScene);
  }

  function startBuildingUpgrade(buildingId, targetLevel, durationSec) {
    const list = loadSavedPlacedBuildings();
    const idx = list.findIndex(b => b.id === buildingId);
    if (idx < 0) return null;
    const now = Date.now();
    list[idx].workMode = "upgrade";
    list[idx].targetLevel = targetLevel;
    list[idx].buildStartAt = now;
    list[idx].buildEndAt = now + durationSec * 1000;
    savePlacedBuildingsList(list);
    restorePlacedBuildings();
    return list[idx];
  }

  function finishBuildingWorkNow(buildingId) {
    const list = loadSavedPlacedBuildings();
    const idx = list.findIndex(b => b.id === buildingId);
    if (idx < 0) return null;
    const b = list[idx];
    if (!b.buildEndAt) return b;

    const maxL = b.type === "darol_hokomeh" ? 15 : 3;
    b.level = Math.max(1, Math.min(maxL, Number(b.targetLevel) || Number(b.level) || 1));
    delete b.workMode;
    delete b.targetLevel;
    delete b.buildStartAt;
    delete b.buildEndAt;

    savePlacedBuildingsList(list);
    restorePlacedBuildings();

    if (window.ABADINO_VILLAGE_HUD && typeof window.ABADINO_VILLAGE_HUD.onBuildingWorkFinished === "function") {
      window.ABADINO_VILLAGE_HUD.onBuildingWorkFinished(b);
    }
    return b;
  }

  function removeBuildingById(buildingId) {
    const list = loadSavedPlacedBuildings().filter(b => b.id !== buildingId);
    savePlacedBuildingsList(list);
    restorePlacedBuildings();
    return true;
  }

  // جابه‌جایی سازه موجود (غیر از دارالحکومه)
  function startMovingExistingBuilding(bld) {
    if (!bld || bld.type === "darol_hokomeh") return false;
    removeBuildingById(bld.id);
    return startBuildingPlacement({
      type: bld.type,
      name: bld.name,
      tilesW: bld.tilesW || 4,
      tilesD: bld.tilesD || 4,
      level: bld.level || 1,
      rotY: bld.rotY || 0,
      isRelocating: true,
      originalId: bld.id
    });
  }

  function updatePlacementPreviewPos(rawX, rawZ) {
    if (!placementState || !placementState.mesh) return;
    const snappedX = placementState.isFixed ? DAROL_FIXED_X : snapToGrid(Math.max(unlockedMinX + 600, Math.min(unlockedMaxX - 600, rawX)));
    const snappedZ = placementState.isFixed ? DAROL_FIXED_Z : snapToGrid(Math.max(PAN_MIN_Z + 600, Math.min(PAN_MAX_Z - 600, rawZ)));
    const y = getTerrainHeightSafe(snappedX, snappedZ);
    const valid = placementState.isFixed ? true : isPointBuildableSafe(snappedX, snappedZ, placementState.tilesW || 4, placementState.tilesD || 4);

    placementState.x = snappedX;
    placementState.z = snappedZ;
    placementState.valid = valid;
    placementState.mesh.position.set(snappedX, y, snappedZ);

    const mats = placementState.mesh.userData.previewMats || [];
    const tintHex = valid ? 0x22c55e : 0xef4444;
    mats.forEach(m => {
      m.emissive.setHex(tintHex);
      m.emissiveIntensity = valid ? 0.42 : 0.72;
      m.opacity = 0.68;
    });
  }

  function nudgePlacement(dxCells, dzCells) {
    if (!placementState || placementState.isFixed) return;
    updatePlacementPreviewPos(placementState.x + dxCells * GRID_SIZE, placementState.z + dzCells * GRID_SIZE);
    desiredTargetX = placementState.x;
    desiredTargetZ = placementState.z;
  }

  function rotatePlacement() {
    if (!placementState || placementState.isFixed || !placementState.mesh) return;
    placementState.rotY = ((placementState.rotY || 0) + Math.PI * 0.5) % (Math.PI * 2);
    const body = placementState.mesh.getObjectByName("buildingBody");
    if (body) body.rotation.y = placementState.rotY;
  }

  function startBuildingPlacement(buildingDef, onConfirm, onCancel) {
    if (!scene || !THREE_LIB) return false;
    cancelBuildingPlacement();

    const tw = buildingDef.tilesW || (buildingDef.type === "darol_hokomeh" ? 12 : 4);
    const td = buildingDef.tilesD || (buildingDef.type === "darol_hokomeh" ? 12 : 4);
    const isFixed = Boolean(buildingDef.fixedPosition || buildingDef.type === "darol_hokomeh");
    const mesh = createBuildingMeshByType(THREE_LIB, buildingDef.type, buildingDef.level || 1, true, tw, td, false, isFixed);
    if (!mesh) return false;
    scene.add(mesh);

    const startX = isFixed ? DAROL_FIXED_X : snapToGrid(Math.abs(targetX) < 4000 ? targetX : 480);
    const startZ = isFixed ? DAROL_FIXED_Z : snapToGrid(Math.abs(targetZ) > 500 && Math.abs(targetZ) < 4000 ? targetZ : -480);
    desiredTargetX = startX;
    desiredTargetZ = startZ;
    targetCamDist = Math.min(targetCamDist, isFixed ? 2250 : 1450);

    placementState = {
      def: buildingDef, isFixed, tilesW: tw, tilesD: td,
      rotY: buildingDef.rotY || 0, mesh, x: startX, z: startZ, valid: true, onConfirm, onCancel
    };
    const body = mesh.getObjectByName("buildingBody");
    if (body) body.rotation.y = placementState.rotY;
    updatePlacementPreviewPos(startX, startZ);
    return true;
  }

  function confirmBuildingPlacement(durationSec = 15) {
    if (!placementState) return { ok: false, reason: "حالت جانمایی فعال نیست" };
    if (!placementState.valid) {
      return { ok: false, reason: "این نقطه روی جاده، رودخانه یا سازه دیگری است؛ جای دیگری انتخاب کنید" };
    }

    const { def, tilesW, tilesD, rotY, x, z, onConfirm } = placementState;
    const now = Date.now();
    const isReloc = Boolean(def.isRelocating);
    const newBld = {
      id: isReloc && def.originalId ? def.originalId : ("bld_" + now),
      type: def.type || "darol_hokomeh",
      name: def.name || "سازه",
      level: def.level || 1,
      tilesW, tilesD, rotY: rotY || 0,
      x: Math.round(x), z: Math.round(z)
    };
    if (!isReloc) {
      newBld.targetLevel = 1;
      newBld.workMode = "build";
      newBld.buildStartAt = now;
      newBld.buildEndAt = now + durationSec * 1000;
    }

    scene.remove(placementState.mesh);
    placementState = null;

    const list = loadSavedPlacedBuildings();
    list.push(newBld);
    savePlacedBuildingsList(list);
    restorePlacedBuildings();

    if (typeof onConfirm === "function") onConfirm(newBld);
    return { ok: true, building: newBld, isRelocating: isReloc };
  }

  function cancelBuildingPlacement() {
    if (!placementState) return;
    if (scene && placementState.mesh) scene.remove(placementState.mesh);
    const cb = placementState.onCancel;
    placementState = null;
    if (typeof cb === "function") cb();
  }

  function raycastGroundPoint(clientX, clientY) {
    if (!camera || !THREE_LIB || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    const raycaster = new THREE_LIB.Raycaster();
    raycaster.setFromCamera({ x: ndcX, y: ndcY }, camera);
    const plane = new THREE_LIB.Plane(new THREE_LIB.Vector3(0, 1, 0), -currentLookY);
    const hit = new THREE_LIB.Vector3();
    return raycaster.ray.intersectPlane(plane, hit) ? hit : null;
  }

  function pickPlacementArrowAt(clientX, clientY) {
    if (!placementState || placementState.isFixed || !placementState.mesh || !camera || !THREE_LIB || !canvas) return null;
    const arrowsGroup = placementState.mesh.getObjectByName("placementArrows");
    if (!arrowsGroup) return null;
    const rect = canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    const raycaster = new THREE_LIB.Raycaster();
    raycaster.setFromCamera({ x: ndcX, y: ndcY }, camera);
    const hits = raycaster.intersectObject(arrowsGroup, true);
    if (!hits.length) return null;
    let obj = hits[0].object;
    while (obj && (!obj.userData || !obj.userData.nudgeDir)) obj = obj.parent;
    return obj && obj.userData ? obj.userData.nudgeDir : null;
  }

  function pickPlacedBuildingAt(clientX, clientY) {
    if (!camera || !THREE_LIB || !canvas || !placedMeshes.length) return null;
    const rect = canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    const raycaster = new THREE_LIB.Raycaster();
    raycaster.setFromCamera({ x: ndcX, y: ndcY }, camera);
    const hits = raycaster.intersectObjects(placedMeshes, true);
    if (!hits.length) return null;
    let obj = hits[0].object;
    while (obj && (!obj.userData || !obj.userData.buildingId)) obj = obj.parent;
    if (!obj || !obj.userData || !obj.userData.buildingId) return null;
    return loadSavedPlacedBuildings().find(b => b.id === obj.userData.buildingId) || null;
  }

  function isPointerOverPreviewBody(clientX, clientY) {
    if (!placementState || placementState.isFixed || !placementState.mesh || !camera || !THREE_LIB || !canvas) return false;
    const body = placementState.mesh.getObjectByName("buildingBody");
    if (!body) return false;
    const rect = canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    const raycaster = new THREE_LIB.Raycaster();
    raycaster.setFromCamera({ x: ndcX, y: ndcY }, camera);
    return raycaster.intersectObject(body, true).length > 0;
  }

  function pauseMenuBgm() { const bgm = document.getElementById("bgm-audio"); if (bgm && !bgm.paused) { bgmWasPlaying = true; bgm.pause(); } }
  function resumeMenuBgm() { const bgm = document.getElementById("bgm-audio"); if (bgm && bgmWasPlaying) { bgmWasPlaying = false; bgm.play().catch(() => {}); } }

  function getAmbientVolumeScale() {
    try {
      const s = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null");
      if (s && s.muted) return 0;
      return Math.max(0, Math.min(1, ((s ? Number(s.masterVol) || 85 : 85) / 100) * ((s ? Number(s.sfxVol) || 80 : 80) / 100)));
    } catch (e) { return 0.75; }
  }

  function ensureRiverAudio() {
    if (!riverAudio) { riverAudio = new Audio("river.mp3"); riverAudio.loop = true; riverAudio.preload = "auto"; riverAudio.volume = 0; }
    if (!riverAudioUnlocked) riverAudio.play().then(() => { riverAudioUnlocked = true; }).catch(() => {});
  }
  function stopRiverAudio() {
    if (riverAudio) { try { riverAudio.pause(); riverAudio.currentTime = 0; riverAudio.volume = 0; } catch (e) {} }
    riverAudioUnlocked = false;
  }

  function updateRiverAudio(dt) {
    const volScale = getAmbientVolumeScale();
    const distToWaterEdge = Math.max(0, Math.abs(targetZ - riverCenterZSafe(targetX)) - riverHalfWidthSafe(targetX));
    let targetVol = 0;
    if (distToWaterEdge < 4200 && camDist < 12000 && volScale > 0.001) {
      targetVol = Math.max(0, Math.min(0.68, (1 - Math.min(1, distToWaterEdge / 4200)) * (1 - Math.min(1, Math.max(0, (camDist - 500) / 11500))) * volScale * 0.8));
    }
    if (riverAudio) {
      if (targetVol > 0.005 && riverAudio.paused) riverAudio.play().catch(() => {});
      riverAudio.volume = Math.max(0, Math.min(1, riverAudio.volume + (targetVol - riverAudio.volume) * Math.min(1, dt * 5.0)));
      if (riverAudio.volume < 0.002 && targetVol === 0 && !riverAudio.paused) riverAudio.pause();
    }
    if (riverSynthGain && ambCtx) riverSynthGain.gain.value += (targetVol * 0.22 - riverSynthGain.gain.value) * Math.min(1, dt * 4.5);
  }

  function ensureAmbientAudio() {
    ensureRiverAudio();
    if (ambRunning) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!ambCtx) ambCtx = new AudioCtx();
      if (ambCtx.state === "suspended") ambCtx.resume();
      ambMasterGain = ambCtx.createGain(); ambMasterGain.gain.value = 0.0001; ambMasterGain.connect(ambCtx.destination);
      const bufferSize = ambCtx.sampleRate * 2;
      const noiseBuf = ambCtx.createBuffer(1, bufferSize, ambCtx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) { data[i] = ((lastOut + 0.02 * (Math.random() * 2 - 1)) / 1.02) * 2.5; lastOut = data[i] / 2.5; }
      const noiseSrc = ambCtx.createBufferSource(); noiseSrc.buffer = noiseBuf; noiseSrc.loop = true;
      ambWindFilter = ambCtx.createBiquadFilter(); ambWindFilter.type = "lowpass"; ambWindFilter.frequency.value = 340;
      ambWindGain = ambCtx.createGain(); ambWindGain.gain.value = 0.06;
      noiseSrc.connect(ambWindFilter); ambWindFilter.connect(ambWindGain); ambWindGain.connect(ambMasterGain);
      const riverSrc = ambCtx.createBufferSource(); riverSrc.buffer = noiseBuf; riverSrc.loop = true;
      const riverFilter = ambCtx.createBiquadFilter(); riverFilter.type = "bandpass"; riverFilter.frequency.value = 620; riverFilter.Q.value = 0.65;
      riverSynthGain = ambCtx.createGain(); riverSynthGain.gain.value = 0.0001;
      riverSrc.connect(riverFilter); riverFilter.connect(riverSynthGain); riverSynthGain.connect(ambCtx.destination);
      noiseSrc.start(); riverSrc.start(); ambRunning = true;
    } catch (e) {}
  }

  function stopAmbientAudio() {
    ambRunning = false; stopRiverAudio();
    if (ambCtx) { try { ambCtx.close(); } catch (e) {} ambCtx = null; ambMasterGain = null; ambWindGain = null; ambWindFilter = null; riverSynthGain = null; }
  }
  function updateAmbientAudio(dt) {
    updateRiverAudio(dt);
    if (!ambRunning || !ambCtx || !ambMasterGain) return;
    ambMasterGain.gain.value += (getAmbientVolumeScale() * 0.65 - ambMasterGain.gain.value) * Math.min(1, dt * 2.5);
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

  function hasMosqueBuilt() { return villageBuildings.some(b => b.type === "mosque"); }

  function setupVillageHUD() {
    const backBtn = document.getElementById("btn-village-back");
    if (backBtn && backBtn.parentElement) backBtn.parentElement.style.display = "none";
    const oldCompass = document.getElementById("village-north-compass");
    if (oldCompass) oldCompass.remove();
    const zoomInBtn = document.getElementById("btn-village-zoom-in");
    if (!zoomInBtn || !zoomInBtn.parentElement) return;
    const compassBtn = document.createElement("button");
    compassBtn.id = "village-north-compass";
    compassBtn.className = "map-ctrl-btn";
    compassBtn.title = "شمال";
    compassBtn.style.cssText = "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:3px 0;line-height:1;";
    compassBtn.innerHTML = '<svg width="10" height="10" viewBox="0 0 24 24"><polygon points="12,2 20,20 12,15 4,20" fill="#f5b942"/></svg><span style="font-family:Vazirmatn,sans-serif;font-size:9px;font-weight:800;color:#fff6c4;">شمال</span>';
    zoomInBtn.parentElement.insertBefore(compassBtn, zoomInBtn);
  }

  function updateShadowFrustum() {
    if (!sunLight) return;
    if (graphicsQuality === "low") { if (sunLight.castShadow) sunLight.castShadow = false; return; }
    const shouldCastShadow = camDist < (graphicsQuality === "high" ? 12000 : 8500);
    if (sunLight.castShadow !== shouldCastShadow) sunLight.castShadow = shouldCastShadow;
    if (shouldCastShadow) {
      const shadowHalf = Math.min(3600, Math.max(350, Math.round((camDist * 1.1) / 150) * 150));
      if (Math.abs(targetX - lastShadowCamX) > shadowHalf * 0.3 || Math.abs(targetZ - lastShadowCamZ) > shadowHalf * 0.3 || Math.abs(shadowHalf - lastShadowHalf) > 400) {
        lastShadowCamX = targetX; lastShadowCamZ = targetZ; lastShadowHalf = shadowHalf;
        sunLight.shadow.camera.left = -shadowHalf; sunLight.shadow.camera.right = shadowHalf;
        sunLight.shadow.camera.top = shadowHalf; sunLight.shadow.camera.bottom = -shadowHalf;
        sunLight.shadow.camera.updateProjectionMatrix();
        sunLight.target.position.set(targetX, currentLookY, targetZ);
      }
    }
  }

  function buildScene(THREE) {
    if (isSceneBuilt) return;
    THREE_LIB = THREE;
    graphicsQuality = readSavedGraphicsQuality();

    const t = getTerrain();
    const centerX = t ? t.VALLEY_CENTER_X : 0;
    const centerZ = t ? t.VALLEY_CENTER_Z : 0;
    const half = t ? t.VALLEY_HALF : 50000;

    renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobileDevice, powerPreference: "high-performance", preserveDrawingBuffer: true });
    renderer.shadowMap.enabled = graphicsQuality !== "low";
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd4b06c);
    scene.fog = new THREE.FogExp2(0xd4b06c, 0.0000022);
    camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 3, 950000);

    hemiLight = new THREE.HemisphereLight(0xfff8e6, 0x8f6f42, 0.84);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfff3d4, 1.5);
    sunLight.position.set(4200, 6500, centerZ + 3500);
    sunLight.target.position.set(centerX, 0, centerZ);
    scene.add(sunLight.target);
    sunLight.castShadow = graphicsQuality !== "low";
    const shadowRes = isMobileDevice ? 512 : 1024;
    sunLight.shadow.mapSize.width = shadowRes;
    sunLight.shadow.mapSize.height = shadowRes;
    sunLight.shadow.camera.near = 100;
    sunLight.shadow.camera.far = 65000;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    lightningLight = new THREE.DirectionalLight(0xdbeafe, 0);
    lightningLight.position.set(centerX, 18000, centerZ);
    scene.add(lightningLight);

    applyGraphicsQuality(graphicsQuality);
    if (t) t.buildScene(THREE, scene, renderer, habitableHalfSize);

    if (window.ABADINO_WILDLIFE) {
      try {
        window.ABADINO_WILDLIFE.buildAll(THREE, {
          scene, valleyCenterX: centerX, valleyCenterZ: centerZ, valleyHalf: half, habitableHalfSize,
          getTerrainHeight: getTerrainHeightSafe, riverCenterZ: riverCenterZSafe,
          riverHalfWidth: t ? t.riverHalfWidth : null, squareDistFromCenter: squareDistSafe
        });
      } catch (e) {}
    }
    if (window.ABADINO_CITIZENS) {
      try { window.ABADINO_CITIZENS.buildAll(THREE, { scene, getTerrainHeight: getTerrainHeightSafe }); } catch (e) {}
    }

    restorePlacedBuildings();
    isSceneBuilt = true;
  }

  function ensureCloudLayer() {
    if (cloudCanvas) return;
    cloudCanvas = document.createElement("canvas");
    cloudCanvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:9999;pointer-events:none;";
    document.body.appendChild(cloudCanvas);
    cloudCtx = cloudCanvas.getContext("2d");
  }

  function startCloudTransition(onCovered, onCleared) {
    ensureCloudLayer();
    cloudCanvas.width = window.innerWidth; cloudCanvas.height = window.innerHeight;
    onCloudsCoveredCallback = onCovered; onCloudsClearedCallback = onCleared || null;
    cloudPuffs = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 7; c++) {
        cloudPuffs.push({ nx: (c + 0.5) / 7 + (Math.random() - 0.5) * 0.08, ny: (r + 0.5) / 5 + (Math.random() - 0.5) * 0.08, rad: 185 + Math.random() * 95, speed: 0.82 + Math.random() * 0.4, bright: Math.random() > 0.45 });
      }
    }
    cloudActive = true; cloudPhase = "in"; cloudProgress = 0;
  }

  function renderClouds(dt) {
    if (!cloudActive || !cloudCtx) return;
    const w = cloudCanvas.width, h = cloudCanvas.height, diag = Math.hypot(w, h);
    cloudCtx.clearRect(0, 0, w, h);
    if (cloudPhase === "in") {
      cloudProgress = Math.min(1, cloudProgress + dt * 1.65);
      if (cloudProgress >= 1) { if (onCloudsCoveredCallback) { const cb = onCloudsCoveredCallback; onCloudsCoveredCallback = null; cb(); } cloudPhase = "out"; cloudProgress = 0; }
    } else {
      cloudProgress = Math.min(1, cloudProgress + dt * 1.15);
      if (cloudProgress >= 1) { cloudActive = false; cloudCtx.clearRect(0, 0, w, h); if (onCloudsClearedCallback) { const cb = onCloudsClearedCallback; onCloudsClearedCallback = null; cb(); } return; }
    }
    for (const p of cloudPuffs) {
      let cx = p.nx * w, cy = p.ny * h, alpha = 0.98;
      if (cloudPhase === "in") {
        const ease = 1 - Math.pow(1 - cloudProgress, 3);
        const off = (1 - ease) * diag * 0.65 * p.speed;
        cx += (cx < w * 0.5 ? -off : off); cy += (cy < h * 0.5 ? -off * 0.4 : off * 0.4); alpha = Math.min(0.99, ease * 1.2);
      } else {
        const ease = Math.pow(cloudProgress, 2.1);
        const off = ease * diag * 0.88 * p.speed;
        cx += (cx < w * 0.5 ? -off : off); cy += (cy < h * 0.5 ? -off * 0.35 : off * 0.35); alpha = Math.max(0, 1 - ease * 1.05);
      }
      const r = p.rad * Math.max(w, h) / 560;
      const grad = cloudCtx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
      grad.addColorStop(0, p.bright ? `rgba(255,252,245,${alpha})` : `rgba(240,234,222,${alpha})`);
      grad.addColorStop(0.6, `rgba(218,209,194,${alpha * 0.82})`);
      grad.addColorStop(1, "rgba(180,168,150,0)");
      cloudCtx.fillStyle = grad; cloudCtx.beginPath(); cloudCtx.arc(cx, cy, r, 0, Math.PI * 2); cloudCtx.fill();
    }
  }

  function updateCamera(dt) {
    if (!camera) return;
    if (!isDragging && !isDraggingBuilding && (Math.abs(panVelX) > 0.5 || Math.abs(panVelZ) > 0.5)) {
      desiredTargetX = Math.max(unlockedMinX, Math.min(unlockedMaxX, desiredTargetX + panVelX * dt));
      desiredTargetZ = Math.max(PAN_MIN_Z, Math.min(PAN_MAX_Z, desiredTargetZ + panVelZ * dt));
      const friction = Math.exp(-7.5 * dt);
      panVelX *= friction; panVelZ *= friction;
    }

    const panSmooth = 1 - Math.exp(-14 * dt);
    targetX += (desiredTargetX - targetX) * panSmooth;
    targetZ += (desiredTargetZ - targetZ) * panSmooth;

    const smooth = 1 - Math.exp(-10.5 * dt);
    const maxDist = getDynamicMaxCamDist();
    targetCamDist = Math.max(MIN_CAM_DIST, Math.min(maxDist, targetCamDist));
    camDist += (targetCamDist - camDist) * smooth;
    userPitchOffset += (targetPitchOffset - userPitchOffset) * smooth;

    const desiredNear = Math.max(4, Math.min(4000, camDist * 0.025));
    if (Math.abs(desiredNear - lastCamNear) > lastCamNear * 0.25) {
      lastCamNear = desiredNear;
      camera.near = desiredNear;
      camera.far = Math.max(380000, camDist * 6.0);
      camera.updateProjectionMatrix();
    }

    const desiredGroundY = Math.max(0, getTerrainHeightSafe(targetX, targetZ));
    currentLookY += (desiredGroundY - currentLookY) * smooth;

    const zoomRatio = Math.min(1, Math.max(0, (camDist - 1200) / Math.max(10000, maxDist - 1200)));
    const basePitch = 0.60 + zoomRatio * 0.68;
    const pitch = Math.max(0.14, Math.min(basePitch, basePitch + userPitchOffset));

    camera.position.set(targetX, currentLookY + Math.sin(pitch) * camDist, targetZ + Math.cos(pitch) * camDist);
    camera.lookAt(targetX, currentLookY, targetZ);
  }

  let lastTime = performance.now();
  function animate(now) {
    const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) * 0.001));
    lastTime = now;
    const nowSec = now * 0.001;
    const nowMs = Date.now();

    if (renderer && scene && camera) {
      updateCamera(dt);
      updateGroundGrid();
      updateShadowFrustum();
      updateAmbientAudio(dt);
      if (window.ABADINO_ECONOMY) window.ABADINO_ECONOMY.tick(dt);

      for (const f of animatedFlags) f.mesh.rotation.y = Math.sin(nowSec * 3.2 + f.phase) * 0.22;

      let completedIds = [];
      for (const site of activeWorkSites) {
        const b = site.building;
        const total = Math.max(1000, (b.buildEndAt || 0) - (b.buildStartAt || 0));
        const pct = Math.min(1, Math.max(0, (nowMs - (b.buildStartAt || 0)) / total));
        if (b.workMode === "build" && site.bodyMesh) site.bodyMesh.scale.y = 0.22 + pct * 0.78;
        for (const w of site.workers) {
          const swing = Math.sin(nowSec * 8.5 + w.phase);
          w.armPivot.rotation.x = -0.6 + swing * 0.85;
          w.group.position.y = Math.abs(Math.sin(nowSec * 4.2 + w.phase)) * 2.5;
          w.spark.visible = swing > 0.65;
        }
        if (nowMs >= b.buildEndAt) completedIds.push(site.buildingId);
      }
      if (completedIds.length) completedIds.forEach(id => finishBuildingWorkNow(id));

      const t = getTerrain();
      if (t) {
        t.update(dt, nowSec, {
          THREE: THREE_LIB, scene, camera, sunLight, hemiLight, lightningLight,
          targetX, targetZ, currentLookY, camDist,
          onLightning: () => { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.playThunder(); if (api && api.onLightningFlash) api.onLightningFlash(); },
          onWeatherRainChange: r => { currentRainIntensity = r; }
        });
      }

      if (window.ABADINO_AUDIO) {
        window.ABADINO_AUDIO.updateScheduledEvents(new Date(), hasMosqueBuilt());
        window.ABADINO_AUDIO.updateSpatial(dt, { targetX, targetZ, camDist, minCamDist: MIN_CAM_DIST, riverZAtX: 9999999, rainIntensity: currentRainIntensity, buildings: villageBuildings });
      }

      if (window.ABADINO_WILDLIFE) {
        try {
          window.ABADINO_WILDLIFE.update(dt, nowSec, {
            camDist, targetX, targetZ,
            valleyCenterX: t ? t.VALLEY_CENTER_X : 0, valleyCenterZ: t ? t.VALLEY_CENTER_Z : 0,
            valleyHalf: t ? t.VALLEY_HALF : 50000, habitableHalfSize, villageBuiltRadius,
            getTerrainHeight: getTerrainHeightSafe, riverCenterZ: riverCenterZSafe,
            riverHalfWidth: t ? t.riverHalfWidth : null, squareDistFromCenter: squareDistSafe
          });
        } catch (e) {}
      }

      if (window.ABADINO_CITIZENS) {
        try { window.ABADINO_CITIZENS.update(dt, nowSec, { camDist, targetX, targetZ }); } catch (e) {}
      }

      renderer.render(scene, camera);
    }
    renderClouds(dt);
    animId = requestAnimationFrame(animate);
  }

  function handleCanvasTap(clientX, clientY) {
    if (placementState) {
      if (placementState.isFixed) return;
      const arrowDir = pickPlacementArrowAt(clientX, clientY);
      if (arrowDir) { nudgePlacement(arrowDir.dx, arrowDir.dz); return; }
      const hit = raycastGroundPoint(clientX, clientY);
      if (hit) updatePlacementPreviewPos(hit.x, hit.z);
      return;
    }
    const bld = pickPlacedBuildingAt(clientX, clientY);
    if (bld && window.ABADINO_VILLAGE_HUD && typeof window.ABADINO_VILLAGE_HUD.showBuildingInspectCard === "function") {
      window.ABADINO_VILLAGE_HUD.showBuildingInspectCard(bld);
    }
  }

  function bindControls() {
    window.addEventListener("resize", () => {
      if (renderer && camera) {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setPixelRatio(currentPixelRatio);
        renderer.setSize(window.innerWidth, window.innerHeight, false);
      }
      if (cloudCanvas) { cloudCanvas.width = window.innerWidth; cloudCanvas.height = window.innerHeight; }
    });

    canvas.addEventListener("mousedown", e => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      ensureAmbientAudio();
      pointerDownX = dragStartX = e.clientX;
      pointerDownY = dragStartY = e.clientY;
      panVelX = 0; panVelZ = 0;

      if (placementState && !placementState.isFixed) {
        const arrowDir = pickPlacementArrowAt(e.clientX, e.clientY);
        if (arrowDir) { nudgePlacement(arrowDir.dx, arrowDir.dz); isDragging = false; isDraggingBuilding = false; return; }
        if (isPointerOverPreviewBody(e.clientX, e.clientY)) { isDraggingBuilding = true; isDragging = false; return; }
      }
      isDragging = true; isDraggingBuilding = false;
    });

    window.addEventListener("mousemove", e => {
      if (isDraggingBuilding && placementState && !placementState.isFixed) {
        const hit = raycastGroundPoint(e.clientX, e.clientY);
        if (hit) updatePlacementPreviewPos(hit.x, hit.z);
        return;
      }
      if (!isDragging) return;
      const panSpeed = camDist * 0.0016;
      const dx = -(e.clientX - dragStartX) * panSpeed;
      const dz = -(e.clientY - dragStartY) * panSpeed * 1.25;
      desiredTargetX = Math.max(unlockedMinX, Math.min(unlockedMaxX, desiredTargetX + dx));
      desiredTargetZ = Math.max(PAN_MIN_Z, Math.min(PAN_MAX_Z, desiredTargetZ + dz));
      panVelX = dx * 18; panVelZ = dz * 18;
      dragStartX = e.clientX; dragStartY = e.clientY;
    });

    window.addEventListener("mouseup", e => {
      if (isDragging && Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY) < 10) handleCanvasTap(e.clientX, e.clientY);
      isDragging = false; isDraggingBuilding = false;
    });

    canvas.addEventListener("wheel", e => {
      e.preventDefault();
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      ensureAmbientAudio();
      targetCamDist = Math.max(MIN_CAM_DIST, Math.min(getDynamicMaxCamDist(), targetCamDist * (e.deltaY > 0 ? 1.24 : 0.78)));
    }, { passive: false });

    canvas.addEventListener("touchstart", e => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      ensureAmbientAudio();
      if (e.touches.length === 1) {
        twoFingerMode = null; panVelX = 0; panVelZ = 0;
        pointerDownX = dragStartX = e.touches[0].clientX;
        pointerDownY = dragStartY = e.touches[0].clientY;
        if (placementState && !placementState.isFixed) {
          const arrowDir = pickPlacementArrowAt(dragStartX, dragStartY);
          if (arrowDir) { nudgePlacement(arrowDir.dx, arrowDir.dz); isDragging = false; isDraggingBuilding = false; return; }
          if (isPointerOverPreviewBody(dragStartX, dragStartY)) { isDraggingBuilding = true; isDragging = false; return; }
        }
        isDragging = true; isDraggingBuilding = false;
      } else if (e.touches.length === 2) {
        isDragging = false; isDraggingBuilding = false; twoFingerMode = null; panVelX = 0; panVelZ = 0;
        pinchStartDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        pinchStartCamDist = targetCamDist;
        twoFingerStartY0 = e.touches[0].clientY; twoFingerStartY1 = e.touches[1].clientY;
        twoFingerPrevCenterY = (twoFingerStartY0 + twoFingerStartY1) * 0.5;
      }
    }, { passive: true });

    canvas.addEventListener("touchmove", e => {
      if (e.touches.length === 1 && isDraggingBuilding && placementState && !placementState.isFixed) {
        const hit = raycastGroundPoint(e.touches[0].clientX, e.touches[0].clientY);
        if (hit) updatePlacementPreviewPos(hit.x, hit.z);
      } else if (e.touches.length === 1 && isDragging) {
        const panSpeed = camDist * 0.00175;
        const dx = -(e.touches[0].clientX - dragStartX) * panSpeed;
        const dz = -(e.touches[0].clientY - dragStartY) * panSpeed * 1.25;
        desiredTargetX = Math.max(unlockedMinX, Math.min(unlockedMaxX, desiredTargetX + dx));
        desiredTargetZ = Math.max(PAN_MIN_Z, Math.min(PAN_MAX_Z, desiredTargetZ + dz));
        panVelX = dx * 20; panVelZ = dz * 20;
        dragStartX = e.touches[0].clientX; dragStartY = e.touches[0].clientY;
      } else if (e.touches.length === 2 && pinchStartDist > 0) {
        const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        const y0 = e.touches[0].clientY, y1 = e.touches[1].clientY, centerY = (y0 + y1) * 0.5;
        if (!twoFingerMode) {
          const distDelta = Math.abs(dist - pinchStartDist);
          const dy0 = y0 - twoFingerStartY0, dy1 = y1 - twoFingerStartY1;
          const avgVert = Math.abs((dy0 + dy1) * 0.5);
          if ((dy0 * dy1 > 0) && Math.abs(dy0) > 10 && Math.abs(dy1) > 10 && avgVert > distDelta * 1.45 && avgVert > 16) {
            twoFingerMode = "tilt"; twoFingerPrevCenterY = centerY;
          } else if (distDelta > 12) twoFingerMode = "zoom";
        }
        if (twoFingerMode === "zoom") targetCamDist = Math.max(MIN_CAM_DIST, Math.min(getDynamicMaxCamDist(), pinchStartCamDist * (pinchStartDist / Math.max(10, dist))));
        else if (twoFingerMode === "tilt") { targetPitchOffset = Math.max(-0.55, Math.min(0, targetPitchOffset + (centerY - twoFingerPrevCenterY) * 0.0024)); twoFingerPrevCenterY = centerY; }
      }
    }, { passive: true });

    canvas.addEventListener("touchend", e => {
      if (isDragging && e.changedTouches && e.changedTouches.length === 1) {
        const t = e.changedTouches[0];
        if (Math.hypot(t.clientX - pointerDownX, t.clientY - pointerDownY) < 14) handleCanvasTap(t.clientX, t.clientY);
      }
      isDragging = false; isDraggingBuilding = false; pinchStartDist = 0; twoFingerMode = null;
    });

    document.getElementById("btn-village-zoom-in").addEventListener("click", () => { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio(); targetCamDist = Math.max(MIN_CAM_DIST, targetCamDist * 0.64); });
    document.getElementById("btn-village-zoom-out").addEventListener("click", () => { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio(); targetCamDist = Math.min(getDynamicMaxCamDist(), targetCamDist * 1.55); });
    document.getElementById("btn-village-center").addEventListener("click", () => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio();
      const t = getTerrain();
      desiredTargetX = t ? t.VALLEY_CENTER_X : 0; desiredTargetZ = t ? t.VALLEY_CENTER_Z : 0;
      panVelX = 0; panVelZ = 0; targetCamDist = getDynamicMaxCamDist(); targetPitchOffset = 0;
    });
  }

  function close() {
    cancelBuildingPlacement();
    if (animId) cancelAnimationFrame(animId);
    animId = null; cloudActive = false;
    stopAmbientAudio(); resumeMenuBgm();
    if (window.ABADINO_VILLAGE_HUD) window.ABADINO_VILLAGE_HUD.close();
    if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.stopAll();
    if (cloudCtx && cloudCanvas) cloudCtx.clearRect(0, 0, cloudCanvas.width, cloudCanvas.height);
    const stage = document.getElementById("stage-village");
    if (stage) stage.classList.add("hidden");
  }

  return {
    init(callbacks) { api = callbacks; canvas = document.getElementById("village-canvas"); if (!canvas) return; setupVillageHUD(); bindControls(); },
    applyGraphicsQuality,
    startBuildingPlacement,
    confirmBuildingPlacement,
    cancelBuildingPlacement,
    nudgePlacement,
    rotatePlacement,
    startMovingExistingBuilding,
    startBuildingUpgrade,
    finishBuildingWorkNow,
    removeBuildingById,
    getBuildingPreviewImage,
    setVillageBuiltRadius(r) { villageBuiltRadius = Math.max(0, Number(r) || 0); },
    getHabitableHalfSize() { return habitableHalfSize; },
    setHabitableHalfSize(r) { habitableHalfSize = Math.max(2000, Math.min(47000, Number(r) || 4500)); },
    getHabitableRadius() { return habitableHalfSize; },
    setHabitableRadius(r) { this.setHabitableHalfSize(r); },
    expandTerritory(side, amount = 25000) { if (side === "left") unlockedMinX = Math.max(-90000, unlockedMinX - amount); else if (side === "right") unlockedMaxX = Math.min(90000, unlockedMaxX + amount); },
    isPointBuildable: isPointBuildableSafe,
    registerBuilding(id, type, x, z) { const idx = villageBuildings.findIndex(b => b.id === id); const item = { id, type, x, z }; if (idx >= 0) villageBuildings[idx] = item; else villageBuildings.push(item); },
    setBuildings(list) { villageBuildings = Array.isArray(list) ? list.slice() : []; if (villageBuildings.length === 0) { savePlacedBuildingsList([]); clearAllPlacedMeshes(); } },
    playCaravanSound() { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.playCaravan(); },
    setLocation(lat, lon) { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.setLocation(lat, lon); },
    openWithClouds(data, worldAbadisList, onSwitchScreen) {
      playerData = data || {};
      pauseMenuBgm(); ensureAmbientAudio();
      if (window.ABADINO_ECONOMY) window.ABADINO_ECONOMY.loadForPlayer(playerData);
      if (window.ABADINO_VILLAGE_HUD && window.ABADINO_VILLAGE_HUD.init) window.ABADINO_VILLAGE_HUD.init({ playerData, onBackToWorld: () => { if (api && api.onBackToWorld) api.onBackToWorld(); } });
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.resolvePlayerLocation(playerData);

      const t = getTerrain();
      targetX = desiredTargetX = t ? t.VALLEY_CENTER_X : 0;
      targetZ = desiredTargetZ = t ? t.VALLEY_CENTER_Z : 0;
      panVelX = 0; panVelZ = 0; currentLookY = 2;
      const startMaxDist = getDynamicMaxCamDist();
      camDist = startMaxDist; targetCamDist = startMaxDist;
      userPitchOffset = 0; targetPitchOffset = 0;

      const threePromise = loadThreeJS();
      startCloudTransition(
        async () => {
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
              applyGraphicsQuality(readSavedGraphicsQuality());
              const fittedMaxDist = getDynamicMaxCamDist();
              camDist = fittedMaxDist; targetCamDist = fittedMaxDist;
            }
          } catch (e) {}
        },
        () => { if (window.ABADINO_VILLAGE_HUD) window.ABADINO_VILLAGE_HUD.showFirstTimeWelcome(playerData); }
      );
      lastTime = performance.now();
      if (animId) cancelAnimationFrame(animId);
      animId = requestAnimationFrame(animate);
    },
    close
  };
})();
