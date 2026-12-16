/* =========================================================
   آبادینو | موتور صحنه سه‌بعدی + دارالحکومه ثابت + ساخت‌وساز زمان‌دار با کارگران (village.js)
   - سردر قوسی/گنبدی‌شکل دروازه‌ها (بدون گنبد کروی) با عکس آقا مجتبی (بالا وسط)، امام خامنه‌ای (راست) و امام خمینی (چپ)
   - موقعیت ثابت دارالحکومه در مرکز دشت پشت جاده به سمت کوه‌ها (فقط تأیید ساخت)
   - سیستم ساخت و ارتقای زمان‌دار سبک کلش با داربست چوبی، کارگران کلنگ‌به‌دست و انیمیشن ساخت
   - قابلیت چرخش ۹۰ درجه‌ای برای سازه‌های قابل جابه‌جایی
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
  // مختصات ثابت دارالحکومه: دقیقاً مرکز دشت، پشت جاده مرکزی به سمت کوه‌های شمال
  const DAROL_FIXED_X = 0;
  const DAROL_FIXED_Z = -720;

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
  let activeWorkSites = []; // کارگران، داربست‌ها و انیمیشن‌های ساخت/ارتقا
  let currentRainIntensity = 0;

  let placementState = null;

  let cachedIranFlagTex = null;
  let cachedKhameneiTex = null;
  let cachedKhomeiniTex = null;
  let cachedMojtabaTex = null;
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

  function getIranFlagTexture(THREE) {
    if (cachedIranFlagTex) return cachedIranFlagTex;
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 84;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#239f40";
    ctx.fillRect(0, 0, 128, 28);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 28, 128, 28);
    ctx.fillStyle = "#da0000";
    ctx.fillRect(0, 56, 128, 28);
    ctx.fillStyle = "#da0000";
    ctx.beginPath();
    ctx.arc(64, 42, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(64, 41, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#da0000";
    ctx.fillRect(62.5, 33, 3, 18);

    cachedIranFlagTex = new THREE.CanvasTexture(c);
    cachedIranFlagTex.needsUpdate = true;
    return cachedIranFlagTex;
  }

  function getPortraitTexture(THREE, fileName) {
    if (fileName === "khamenei.jpg" && cachedKhameneiTex) return cachedKhameneiTex;
    if (fileName === "khomeini.jpg" && cachedKhomeiniTex) return cachedKhomeiniTex;
    if (fileName === "mojtaba.jpg" && cachedMojtabaTex) return cachedMojtabaTex;
    const loader = new THREE.TextureLoader();
    const tex = loader.load(fileName);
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
    if (graphicsQuality === "low") currentPixelRatio = Math.min(dpr, 0.9);
    else if (graphicsQuality === "high") currentPixelRatio = Math.min(dpr, isMobileDevice ? 1.5 : 2.0);
    else currentPixelRatio = Math.min(dpr, isMobileDevice ? 1.2 : 1.5);

    if (renderer) {
      renderer.setPixelRatio(currentPixelRatio);
      renderer.setSize(window.innerWidth, window.innerHeight, false);
      renderer.shadowMap.enabled = graphicsQuality !== "low";
    }
    if (sunLight) {
      sunLight.castShadow = graphicsQuality !== "low" && camDist < (graphicsQuality === "high" ? 15000 : 10000);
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
    const h = getTerrainHeightSafe(x, z);
    if (h > 260) return true;
    return false;
  }

  function isPointBuildableSafe(x, z, tilesW = 12, tilesD = 12) {
    const halfD = (tilesD * GRID_SIZE) * 0.5;
    const rz = riverCenterZSafe(x);
    const rw = riverHalfWidthSafe(x);
    if (Math.abs(z - rz) < rw + halfD + 120) return false;
    if (Math.abs(z) < halfD + 200) return false;
    if (getTerrainHeightSafe(x, z) > 220) return false;

    const t = getTerrain();
    if (t && typeof t.isPointBuildable === "function") {
      return t.isPointBuildable(x, z, habitableHalfSize);
    }
    return x >= unlockedMinX + 700 && x <= unlockedMaxX - 700 && z >= -42000 && z <= 46000;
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
    if (placementState || camDist > 4400) {
      if (gridLinesMesh) gridLinesMesh.visible = false;
      return;
    }

    const cx = snapToGrid(targetX);
    const cz = snapToGrid(targetZ);
    const opacityFactor = Math.max(0, Math.min(0.14, (1 - (camDist - 1000) / 3400) * 0.14));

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

    const radiusCells = 22;
    const positions = [];
    for (let ix = -radiusCells; ix <= radiusCells; ix++) {
      for (let iz = -radiusCells; iz <= radiusCells; iz++) {
        const x0 = cx + ix * GRID_SIZE;
        const z0 = cz + iz * GRID_SIZE;
        if (isCellInRiverOrMountain(x0, z0)) continue;
        const y0 = getTerrainHeightSafe(x0, z0) + 2.5;
        if (ix < radiusCells) {
          const x1 = x0 + GRID_SIZE;
          if (!isCellInRiverOrMountain(x1, z0)) {
            positions.push(x0, y0, z0, x1, getTerrainHeightSafe(x1, z0) + 2.5, z0);
          }
        }
        if (iz < radiusCells) {
          const z1 = z0 + GRID_SIZE;
          if (!isCellInRiverOrMountain(x0, z1)) {
            positions.push(x0, y0, z0, x0, getTerrainHeightSafe(x0, z1) + 2.5, z1);
          }
        }
      }
    }

    gridLinesMesh.geometry.dispose();
    const geo = new THREE_LIB.BufferGeometry();
    geo.setAttribute("position", new THREE_LIB.Float32BufferAttribute(positions, 3));
    gridLinesMesh.geometry = geo;
  }

  // پیکان سه‌بعدی مدرن، بزرگ و سبز نیمه‌شفاف (برای سازه‌های قابل جابه‌جایی)
  function createModern3DArrow(THREE, dx, dz) {
    const arrowGroup = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.65,
      roughness: 0.25, metalness: 0.15, transparent: true, opacity: 0.82
    });
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(36, 16, 66), mat);
    shaft.position.set(0, 0, -28);
    shaft.userData = { nudgeDir: { dx, dz } };
    const head = new THREE.Mesh(new THREE.ConeGeometry(46, 74, 4), mat);
    head.rotation.x = Math.PI * 0.5;
    head.rotation.y = Math.PI * 0.25;
    head.position.set(0, 0, 36);
    head.userData = { nudgeDir: { dx, dz } };
    arrowGroup.add(shaft, head);
    arrowGroup.userData = { nudgeDir: { dx, dz } };
    return arrowGroup;
  }

  // =========================================================
  // ساخت کارگاه ساخت‌وساز سه‌بعدی (داربست چوبی + کارگران کلنگ‌به‌دست + جرقه کار)
  // =========================================================
  function createConstructionOverlay(THREE, buildingObj, halfSpan) {
    const group = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4d25, roughness: 0.85 });
    const clothMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.8 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.7 });
    const hatMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.35 });
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.9 });

    // داربست چوبی دور بنا
    const s = halfSpan + 16;
    const poleH = 110;
    const corners = [[-s, -s], [s, -s], [-s, s], [s, s], [0, s], [0, -s], [s, 0], [-s, 0]];
    corners.forEach(([px, pz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 4, poleH, 6), woodMat);
      pole.position.set(px, poleH * 0.5, pz);
      group.add(pole);
    });
    // تیرک‌های افقی داربست
    [40, 82].forEach(h => {
      const barN = new THREE.Mesh(new THREE.BoxGeometry(s * 2, 4, 4), woodMat); barN.position.set(0, h, -s);
      const barS = new THREE.Mesh(new THREE.BoxGeometry(s * 2, 4, 4), woodMat); barS.position.set(0, h, s);
      const barE = new THREE.Mesh(new THREE.BoxGeometry(4, 4, s * 2), woodMat); barE.position.set(s, h, 0);
      const barW = new THREE.Mesh(new THREE.BoxGeometry(4, 4, s * 2), woodMat); barW.position.set(-s, h, 0);
      group.add(barN, barS, barE, barW);
    });

    // ۴ کارگر سه‌بعدی با کلنگ/چکش در اطراف بنا
    const workers = [];
    const workerSpots = [
      { x: -halfSpan * 0.45, z: halfSpan + 38, rotY: Math.PI },
      { x: halfSpan * 0.45,  z: halfSpan + 38, rotY: Math.PI },
      { x: halfSpan + 38,    z: 0,             rotY: -Math.PI * 0.5 },
      { x: -(halfSpan + 38), z: 0,             rotY: Math.PI * 0.5 }
    ];

    workerSpots.forEach((wp, idx) => {
      const wGrp = new THREE.Group();
      wGrp.position.set(wp.x, 0, wp.z);
      wGrp.rotation.y = wp.rotY;

      const torso = new THREE.Mesh(new THREE.CylinderGeometry(7, 9, 24, 8), clothMat);
      torso.position.y = 18;
      const head = new THREE.Mesh(new THREE.SphereGeometry(6.5, 8, 8), skinMat);
      head.position.y = 35;
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 7.5, 4, 8), hatMat);
      hat.position.y = 41;

      // دست و کلنگ متحرک
      const armPivot = new THREE.Group();
      armPivot.position.set(8, 28, 2);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(4, 14, 4), skinMat);
      arm.position.set(0, -6, 4);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 24, 6), woodMat);
      handle.rotation.x = Math.PI * 0.5;
      handle.position.set(0, -10, 12);
      const pickHead = new THREE.Mesh(new THREE.BoxGeometry(14, 3.5, 4), ironMat);
      pickHead.position.set(0, -10, 22);
      armPivot.add(arm, handle, pickHead);

      // جرقه ضربه کلنگ
      const spark = new THREE.Mesh(new THREE.OctahedronGeometry(5, 0), sparkMat);
      spark.position.set(6, 16, 26);

      wGrp.add(torso, head, hat, armPivot, spark);
      group.add(wGrp);
      workers.push({ group: wGrp, armPivot, spark, phase: idx * 1.55, baseX: wp.x, baseZ: wp.z });
    });

    return { group, workers, buildingObj };
  }

  // =========================================================
  // سازنده مدل سه‌بعدی «دارالحکومه» (سردر قوسی بدون گنبد کروی + ۳ تصویر + پرچم ایران)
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
        color, roughness: 0.82, metalness: 0.08, transparent, opacity
      }, opts));
      if (isPreview) previewMats.push(m);
      return m;
    };

    const stoneCol = lvl >= 15 ? 0xe5dfd3 : (lvl >= 10 ? 0xb9aa92 : 0x9b8b76);
    const paveCol = lvl >= 12 ? 0xf2e4ca : 0xe4cea8;
    const wallCol = lvl >= 13 ? 0xebd09e : (lvl >= 7 ? 0xdeb980 : 0xd3a96f);
    const brickCol = lvl >= 10 ? 0xc57d3e : 0xb37442;
    const domeCol = lvl >= 13 ? 0xf59e0b : 0x0ea5e9;

    const matStone = mkMat(stoneCol, { roughness: 0.86 });
    const matCourtyard = mkMat(paveCol, { roughness: 0.88 });
    const matPath = mkMat(lvl >= 15 ? 0xfaf2e1 : 0xc9b697, { roughness: 0.8 });
    const matMudBrick = mkMat(wallCol, { roughness: 0.82 });
    const matBrick = mkMat(brickCol, { roughness: 0.76 });
    const matDarkWood = mkMat(0x472a16, { roughness: 0.72 });
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.3, metalness: 0.25, emissive: 0x0369a1, emissiveIntensity: 0.25 });
    const matDome = mkMat(domeCol, { roughness: 0.25, metalness: lvl >= 13 ? 0.72 : 0.28, emissive: lvl >= 13 ? 0xb45309 : 0x0369a1, emissiveIntensity: 0.3 });
    const matGold = mkMat(0xfacc15, { roughness: 0.26, metalness: 0.74 });
    const matWindowGlow = mkMat(0xfde047, { emissive: 0xf59e0b, emissiveIntensity: 0.95, roughness: 0.26 });
    const matGarden = mkMat(0x3f7d32, { roughness: 0.9 });
    const matCypress = mkMat(0x1f5c2e, { roughness: 0.85 });
    const matFlame = mkMat(0xffa928, { emissive: 0xff6b00, emissiveIntensity: 1.5, roughness: 0.2 });

    const iranFlagMat = new THREE.MeshStandardMaterial({
      map: getIranFlagTexture(THREE), roughness: 0.55, side: THREE.DoubleSide, transparent, opacity
    });
    const khameneiMat = new THREE.MeshBasicMaterial({
      map: getPortraitTexture(THREE, "khamenei.jpg"), side: THREE.DoubleSide, transparent, opacity
    });
    const khomeiniMat = new THREE.MeshBasicMaterial({
      map: getPortraitTexture(THREE, "khomeini.jpg"), side: THREE.DoubleSide, transparent, opacity
    });
    const mojtabaMat = new THREE.MeshBasicMaterial({
      map: getPortraitTexture(THREE, "mojtaba.jpg"), side: THREE.DoubleSide, transparent, opacity
    });

    const addBox = (w, h, d, x, y, z, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      if (!isPreview) { m.castShadow = true; m.receiveShadow = true; }
      buildingGroup.add(m);
      return m;
    };

    const fullSize = tilesW * GRID_SIZE;
    addBox(fullSize, 24, fullSize, 0, 12, 0, matStone);
    addBox(fullSize - 44, 4, fullSize - 44, 0, 26, 0, matCourtyard);
    addBox(86, 2.5, fullSize - 60, 0, 28.5, 0, matPath);
    addBox(fullSize - 60, 2.5, 86, 0, 28.5, 0, matPath);

    const wallH = lvl >= 10 ? 68 : (lvl >= 6 ? 58 : 50);
    const wallY = 28 + wallH * 0.5;
    const wallT = 22;
    const segLen = 226;
    const halfW = 322;

    [-halfW, halfW].forEach(zPos => {
      addBox(segLen, wallH, wallT, -195, wallY, zPos, matMudBrick);
      addBox(segLen, wallH, wallT, 195, wallY, zPos, matMudBrick);
      [-268, -195, -122, 122, 195, 268].forEach(px => addBox(14, wallH + 3, wallT + 6, px, wallY, zPos, matBrick));
      if (lvl >= 3) {
        const capMat = lvl >= 14 ? matGold : matBrick;
        for (let cx = -286; cx <= -104; cx += 28) addBox(15, 13, wallT + 2, cx, wallY + wallH * 0.5 + 6, zPos, capMat);
        for (let cx = 104; cx <= 286; cx += 28) addBox(15, 13, wallT + 2, cx, wallY + wallH * 0.5 + 6, zPos, capMat);
      }
    });

    [-halfW, halfW].forEach(xPos => {
      addBox(wallT, wallH, segLen, xPos, wallY, -195, matMudBrick);
      addBox(wallT, wallH, segLen, xPos, wallY, 195, matMudBrick);
      [-268, -195, -122, 122, 195, 268].forEach(pz => addBox(wallT + 6, wallH + 3, 14, xPos, wallY, pz, matBrick));
      if (lvl >= 3) {
        const capMat = lvl >= 14 ? matGold : matBrick;
        for (let cz = -286; cz <= -104; cz += 28) addBox(wallT + 2, 13, 15, xPos, wallY + wallH * 0.5 + 6, cz, capMat);
        for (let cz = 104; cz <= 286; cz += 28) addBox(wallT + 2, 13, 15, xPos, wallY + wallH * 0.5 + 6, cz, capMat);
      }
    });

    const addIranFlag = (fx, fy, fz, scale = 1) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.8 * scale, 1.8 * scale, 48 * scale, 6), matGold);
      pole.position.set(fx, fy + 24 * scale, fz);
      buildingGroup.add(pole);
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(36 * scale, 22 * scale, 4, 1), iranFlagMat);
      cloth.position.set(fx + 18 * scale, fy + 36 * scale, fz);
      buildingGroup.add(cloth);
      if (!isPreview && !skipFlagAnim) animatedFlags.push({ mesh: cloth, phase: Math.random() * 6.28 });
    };

    const towerH = lvl >= 10 ? 152 : (lvl >= 7 ? 134 : 118);
    const towerCoords = [[-322, -322], [322, -322], [-322, 322], [322, 322]];
    towerCoords.forEach(([tx, tz]) => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(34, 37, 26, 12), matStone);
      base.position.set(tx, 30, tz);
      buildingGroup.add(base);

      const body = new THREE.Mesh(new THREE.CylinderGeometry(30, 35, towerH, 12), matMudBrick);
      body.position.set(tx, 36 + towerH * 0.5, tz);
      if (!isPreview) { body.castShadow = true; body.receiveShadow = true; }
      buildingGroup.add(body);

      const crown = new THREE.Mesh(new THREE.CylinderGeometry(36, 31, 22, 12), lvl >= 10 ? matGold : matBrick);
      crown.position.set(tx, 36 + towerH + 9, tz);
      if (!isPreview) crown.castShadow = true;
      buildingGroup.add(crown);

      addIranFlag(tx, 36 + towerH + 18, tz, 1.0);

      if (lvl >= 7) {
        const flame = new THREE.Mesh(new THREE.ConeGeometry(9, 22, 7), matFlame);
        flame.position.set(tx, 36 + towerH + 28, tz);
        buildingGroup.add(flame);
      }
    });

    // ۴. دروازه‌ها با دیوار بالای قوسی/نیم‌دایره‌ای (بدون گنبد کروی) + ۳ تصویر روی سردر اصلی و روبه‌رویی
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

      // دیوار قوسی (نیم‌دایره‌ای) بالای سردر دروازه
      const archShape = new THREE.Shape();
      const archR = gW * 0.42;
      archShape.moveTo(-archR, 0);
      archShape.lineTo(archR, 0);
      archShape.absarc(0, 0, archR, 0, Math.PI, false);
      const archGeo = new THREE.ExtrudeGeometry(archShape, { depth: 34, bevelEnabled: false });
      archGeo.translate(0, 0, -17);
      const archWall = new THREE.Mesh(archGeo, matBrick);
      archWall.position.set(0, gH + 2, 0);

      // حاشیه کاشی فیروزه‌ای/طلایی روی قوس سردر
      const trimShape = new THREE.Shape();
      trimShape.moveTo(-(archR + 3), 0);
      trimShape.absarc(0, 0, archR + 3, Math.PI, 0, true);
      trimShape.lineTo(archR - 5, 0);
      trimShape.absarc(0, 0, archR - 5, 0, Math.PI, false);
      const trimGeo = new THREE.ExtrudeGeometry(trimShape, { depth: 36, bevelEnabled: false });
      trimGeo.translate(0, 0, -18);
      const archTrim = new THREE.Mesh(trimGeo, lvl >= 12 ? matGold : matTurquoise);
      archTrim.position.set(0, gH + 2, 0);

      [leftPillar, rightPillar, topBar, doorWood, archWall, archTrim].forEach(mesh => {
        if (!isPreview) { mesh.castShadow = true; mesh.receiveShadow = true; }
        g.add(mesh);
      });

      if (hasPortraits) {
        const frameMat = lvl >= 10 ? matGold : matDarkWood;

        // سمت چپ: امام خمینی (ره)
        const frameL = new THREE.Mesh(new THREE.BoxGeometry(26, 38, 2), frameMat);
        frameL.position.set(-gW * 0.5 + 15, gH * 0.52, 18);
        const picL = new THREE.Mesh(new THREE.PlaneGeometry(22, 34), khomeiniMat);
        picL.position.set(-gW * 0.5 + 15, gH * 0.52, 19.4);

        // سمت راست: امام خامنه‌ای
        const frameR = new THREE.Mesh(new THREE.BoxGeometry(26, 38, 2), frameMat);
        frameR.position.set(gW * 0.5 - 15, gH * 0.52, 18);
        const picR = new THREE.Mesh(new THREE.PlaneGeometry(22, 34), khameneiMat);
        picR.position.set(gW * 0.5 - 15, gH * 0.52, 19.4);

        // بالا و وسط دیوار قوسی سردر: آقا مجتبی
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

    // ۵. عمارت مرکزی
    addBox(300, 18, 232, 0, 37, -44, matStone);
    addBox(146, 8, 24, 0, 32, 82, matStone);
    addBox(164, 6, 20, 0, 28, 98, matStone);

    addBox(236, 66, 154, 0, 79, -56, matMudBrick);
    addBox(64, 56, 124, -146, 74, -46, matBrick);
    addBox(64, 56, 124, 146, 74, -46, matBrick);

    if (lvl >= 9) {
      addBox(68, 7, 128, -146, 104, -46, lvl >= 14 ? matGold : matTurquoise);
      addBox(68, 7, 128, 146, 104, -46, lvl >= 14 ? matGold : matTurquoise);
    }

    addBox(206, 12, 56, 0, 108, 44, matBrick);
    [-82, -50, -18, 18, 50, 82].forEach(px => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 8, 60, 10), lvl >= 12 ? matGold : matDarkWood);
      col.position.set(px, 76, 60);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(17, 8, 17), lvl >= 12 ? matGold : matBrick);
      cap.position.set(px, 104, 60);
      if (!isPreview) col.castShadow = true;
      buildingGroup.add(col, cap);
    });

    [-64, -22, 22, 64].forEach(wx => addBox(22, 28, 5, wx, 76, 23, matWindowGlow));
    addBox(22, 24, 5, -146, 74, 18, matWindowGlow);
    addBox(22, 24, 5, 146, 74, 18, matWindowGlow);

    if (lvl >= 5) {
      addBox(166, 54, 114, 0, 139, -56, matMudBrick);
      addBox(176, 9, 124, 0, 168, -56, lvl >= 12 ? matGold : matTurquoise);
      [-52, 0, 52].forEach(wx => addBox(24, 28, 5, wx, 138, 3, matWindowGlow));
    }

    if (lvl >= 6) {
      addBox(34, 86, 28, 76, 154, -110, matBrick);
      addBox(42, 9, 34, 76, 200, -110, matMudBrick);
    }
    if (lvl >= 9) {
      addBox(34, 86, 28, -76, 154, -110, matBrick);
      addBox(42, 9, 34, -76, 200, -110, matMudBrick);
    }

    if (lvl >= 8) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(50, 52, 16, 16), matBrick);
      drum.position.set(0, 178, -56);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(50, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), matDome);
      dome.position.set(0, 184, -56);
      const finial = new THREE.Mesh(new THREE.ConeGeometry(6.5, 34, 8), matGold);
      finial.position.set(0, 246, -56);
      if (!isPreview) dome.castShadow = true;
      buildingGroup.add(drum, dome, finial);

      if (lvl >= 15) {
        const crownRing = new THREE.Mesh(new THREE.TorusGeometry(52, 4.5, 8, 28), matGold);
        crownRing.rotation.x = Math.PI * 0.5;
        crownRing.position.set(0, 186, -56);
        buildingGroup.add(crownRing);
      }
    }

    const flagY = lvl >= 5 ? 170 : 112;
    addIranFlag(-78, flagY, -2, 0.9);
    addIranFlag(78, flagY, -2, 0.9);

    // ۶. حوض و چهارباغ
    const poolRim = new THREE.Mesh(new THREE.CylinderGeometry(62, 66, 12, 8), matStone);
    poolRim.position.set(0, 32, 182);
    buildingGroup.add(poolRim);
    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(54, 54, 13, 8), matTurquoise);
    poolWater.position.set(0, 33, 182);
    buildingGroup.add(poolWater);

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
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(6, 8, 8), matWindowGlow);
        lamp.position.set(lx, 56, lz);
        buildingGroup.add(post, lamp);
      });
    }

    [[-184, 182], [184, 182], [-216, -206], [216, -206]].forEach(([bx, bz]) => {
      addBox(118, 6, 88, bx, 30, bz, matGarden);
      if (lvl >= 2) {
        const tree1 = new THREE.Mesh(new THREE.ConeGeometry(15, 56, 7), matCypress);
        tree1.position.set(bx - 28, 60, bz);
        const tree2 = new THREE.Mesh(new THREE.ConeGeometry(13, 46, 7), matCypress);
        tree2.position.set(bx + 28, 55, bz);
        if (!isPreview) { tree1.castShadow = true; tree2.castShadow = true; }
        buildingGroup.add(tree1, tree2);
      }
    });

    if (isPreview) {
      root.userData.previewMats = previewMats;
      // برای سازه‌های غیرثابت، ۴ پیکان سه‌بعدی سبز مدرن اضافه می‌شود (دارالحکومه ثابت است و پیکان ندارد)
      if (!isFixed) {
        const fw = tilesW * GRID_SIZE;
        const fd = tilesD * GRID_SIZE;
        const arrowsGroup = new THREE.Group();
        arrowsGroup.name = "placementArrows";
        const arrowConfigs = [
          { dx: 0, dz: -1, x: 0, z: -(fd * 0.5 + 88), rotY: Math.PI },
          { dx: 0, dz: 1,  x: 0, z: (fd * 0.5 + 88),  rotY: 0 },
          { dx: 1, dz: 0,  x: (fw * 0.5 + 88), z: 0,  rotY: Math.PI * 0.5 },
          { dx: -1, dz: 0, x: -(fw * 0.5 + 88), z: 0, rotY: -Math.PI * 0.5 }
        ];
        arrowConfigs.forEach(cfg => {
          const arr = createModern3DArrow(THREE, cfg.dx, cfg.dz);
          arr.position.set(cfg.x, 32, cfg.z);
          arr.rotation.y = cfg.rotY;
          arrowsGroup.add(arr);
        });
        root.add(arrowsGroup);
      }
    }

    return root;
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

      const mesh = createDarolHokomehMesh(THREE_LIB, level, false, 12, 12, true, true);
      offScene.add(mesh);

      const offCam = new THREE_LIB.PerspectiveCamera(40, 220 / 160, 10, 5000);
      offCam.position.set(620, 580, 720);
      offCam.lookAt(0, 60, 0);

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

  function savePlacedBuildingsList(list) {
    try { localStorage.setItem("abadino_placed_buildings_v1", JSON.stringify(list)); } catch (e) {}
  }

  function clearAllPlacedMeshes() {
    if (scene) placedMeshes.forEach(m => scene.remove(m));
    placedMeshes = [];
    animatedFlags = [];
    activeWorkSites = [];
  }

  function spawnBuildingInScene(b) {
    if (!scene || !THREE_LIB || !b) return;
    let mesh = null;
    if (b.type === "darol_hokomeh") {
      mesh = createDarolHokomehMesh(THREE_LIB, b.level || 1, false, b.tilesW || 12, b.tilesD || 12, false, true);
    }
    if (!mesh) return;
    const y = getTerrainHeightSafe(b.x, b.z);
    mesh.position.set(b.x, y, b.z);
    mesh.rotation.y = b.rotY || 0;
    mesh.userData = { buildingId: b.id, buildingType: b.type };

    // اگر در حال ساخت اولیه یا ارتقا است، داربست و کارگران را دورش قرار می‌دهیم (بنا محو نمی‌شود)
    const now = Date.now();
    if (b.buildEndAt && b.buildEndAt > now) {
      const halfSpan = ((b.tilesW || 12) * GRID_SIZE) * 0.5;
      const site = createConstructionOverlay(THREE_LIB, b, halfSpan);
      mesh.add(site.group);
      const body = mesh.getObjectByName("buildingBody");
      activeWorkSites.push({
        buildingId: b.id,
        building: b,
        bodyMesh: body,
        workers: site.workers
      });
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

  // شروع ارتقای زمان‌دار با کارگران (بنا سر جایش می‌ماند و کارگران دورش کار می‌کنند)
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

  // اتمام فوری ساخت یا ارتقا (برای تست کاربر یا هنگام پایان تایمر)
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

  function updatePlacementPreviewPos(rawX, rawZ) {
    if (!placementState || !placementState.mesh) return;
    const snappedX = placementState.isFixed ? DAROL_FIXED_X : snapToGrid(Math.max(unlockedMinX + 800, Math.min(unlockedMaxX - 800, rawX)));
    const snappedZ = placementState.isFixed ? DAROL_FIXED_Z : snapToGrid(Math.max(PAN_MIN_Z + 800, Math.min(PAN_MAX_Z - 800, rawZ)));
    const y = getTerrainHeightSafe(snappedX, snappedZ);
    const valid = placementState.isFixed ? true : isPointBuildableSafe(snappedX, snappedZ, placementState.tilesW || 12, placementState.tilesD || 12);

    placementState.x = snappedX;
    placementState.z = snappedZ;
    placementState.valid = valid;
    placementState.mesh.position.set(snappedX, y, snappedZ);

    const mats = placementState.mesh.userData.previewMats || [];
    const tintHex = valid ? 0x22c55e : 0xef4444;
    mats.forEach(m => {
      m.emissive.setHex(tintHex);
      m.emissiveIntensity = valid ? 0.45 : 0.72;
      m.opacity = 0.68;
    });
  }

  function nudgePlacement(dxCells, dzCells) {
    if (!placementState || placementState.isFixed) return;
    updatePlacementPreviewPos(
      placementState.x + dxCells * GRID_SIZE,
      placementState.z + dzCells * GRID_SIZE
    );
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

    const tw = buildingDef.tilesW || 12;
    const td = buildingDef.tilesD || 12;
    const isFixed = Boolean(buildingDef.fixedPosition || buildingDef.type === "darol_hokomeh");
    const mesh = createDarolHokomehMesh(THREE_LIB, 1, true, tw, td, false, isFixed);
    scene.add(mesh);

    const startX = isFixed ? DAROL_FIXED_X : snapToGrid(Math.abs(targetX) < 4000 ? targetX : 0);
    const startZ = isFixed ? DAROL_FIXED_Z : snapToGrid(Math.abs(targetZ) > 900 && Math.abs(targetZ) < 4000 ? targetZ : -900);
    desiredTargetX = startX;
    desiredTargetZ = startZ;
    targetCamDist = Math.min(targetCamDist, 2350);

    placementState = {
      def: buildingDef,
      isFixed,
      tilesW: tw,
      tilesD: td,
      rotY: 0,
      mesh,
      x: startX,
      z: startZ,
      valid: true,
      onConfirm,
      onCancel
    };
    updatePlacementPreviewPos(startX, startZ);
    return true;
  }

  // تأیید ساخت و شروع ساخت زمان‌دار با کارگران
  function confirmBuildingPlacement(durationSec = 15) {
    if (!placementState) return { ok: false, reason: "حالت جانمایی فعال نیست" };
    if (!placementState.valid) {
      return { ok: false, reason: "این نقطه روی جاده، رودخانه یا کوه است؛ جای دیگری از دشت را انتخاب کنید" };
    }

    const { def, tilesW, tilesD, rotY, x, z, onConfirm } = placementState;
    const now = Date.now();
    const newBld = {
      id: "bld_" + now,
      type: def.type || "darol_hokomeh",
      name: def.name || "دارالحکومه",
      level: 1,
      targetLevel: 1,
      workMode: "build",
      buildStartAt: now,
      buildEndAt: now + durationSec * 1000,
      tilesW,
      tilesD,
      rotY: rotY || 0,
      x: Math.round(x),
      z: Math.round(z)
    };

    scene.remove(placementState.mesh);
    placementState = null;

    const list = loadSavedPlacedBuildings();
    list.push(newBld);
    savePlacedBuildingsList(list);
    restorePlacedBuildings();

    if (typeof onConfirm === "function") onConfirm(newBld);
    return { ok: true, building: newBld };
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
    const list = loadSavedPlacedBuildings();
    return list.find(b => b.id === obj.userData.buildingId) || null;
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

  function pauseMenuBgm() {
    const bgm = document.getElementById("bgm-audio");
    if (bgm && !bgm.paused) { bgmWasPlaying = true; bgm.pause(); }
  }
  function resumeMenuBgm() {
    const bgm = document.getElementById("bgm-audio");
    if (bgm && bgmWasPlaying) { bgmWasPlaying = false; bgm.play().catch(() => {}); }
  }

  function getAmbientVolumeScale() {
    try {
      const s = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null");
      if (s && s.muted) return 0;
      const m = s ? (Number(s.masterVol) || 85) / 100 : 0.85;
      const sfx = s ? (Number(s.sfxVol) || 80) / 100 : 0.8;
      return Math.max(0, Math.min(1, m * sfx));
    } catch (e) { return 0.75; }
  }

  function ensureRiverAudio() {
    if (!riverAudio) {
      riverAudio = new Audio("river.mp3");
      riverAudio.loop = true;
      riverAudio.preload = "auto";
      riverAudio.volume = 0;
    }
    if (!riverAudioUnlocked) {
      riverAudio.play().then(() => { riverAudioUnlocked = true; }).catch(() => {});
    }
  }

  function stopRiverAudio() {
    if (riverAudio) {
      try { riverAudio.pause(); riverAudio.currentTime = 0; riverAudio.volume = 0; } catch (e) {}
    }
    riverAudioUnlocked = false;
  }

  function updateRiverAudio(dt) {
    const volScale = getAmbientVolumeScale();
    const rz = riverCenterZSafe(targetX);
    const rw = riverHalfWidthSafe(targetX);
    const distToWaterEdge = Math.max(0, Math.abs(targetZ - rz) - rw);

    let targetVol = 0;
    if (distToWaterEdge < 4200 && camDist < 12000 && volScale > 0.001) {
      const horizFactor = 1 - Math.min(1, distToWaterEdge / 4200);
      const zoomFactor = 1 - Math.min(1, Math.max(0, (camDist - 500) / 11500));
      targetVol = Math.max(0, Math.min(0.68, horizFactor * zoomFactor * volScale * 0.8));
    }

    if (riverAudio) {
      if (targetVol > 0.005 && riverAudio.paused) riverAudio.play().catch(() => {});
      const nextVol = riverAudio.volume + (targetVol - riverAudio.volume) * Math.min(1, dt * 5.0);
      riverAudio.volume = Math.max(0, Math.min(1, nextVol));
      if (riverAudio.volume < 0.002 && targetVol === 0 && !riverAudio.paused) riverAudio.pause();
    }

    if (riverSynthGain && ambCtx) {
      const synthTarget = targetVol * 0.22;
      riverSynthGain.gain.value += (synthTarget - riverSynthGain.gain.value) * Math.min(1, dt * 4.5);
    }
  }

  function ensureAmbientAudio() {
    ensureRiverAudio();
    if (ambRunning) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!ambCtx) ambCtx = new AudioCtx();
      if (ambCtx.state === "suspended") ambCtx.resume();

      ambMasterGain = ambCtx.createGain();
      ambMasterGain.gain.value = 0.0001;
      ambMasterGain.connect(ambCtx.destination);

      const bufferSize = ambCtx.sampleRate * 2;
      const noiseBuf = ambCtx.createBuffer(1, bufferSize, ambCtx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 2.5;
      }

      const noiseSrc = ambCtx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      ambWindFilter = ambCtx.createBiquadFilter();
      ambWindFilter.type = "lowpass";
      ambWindFilter.frequency.value = 340;

      ambWindGain = ambCtx.createGain();
      ambWindGain.gain.value = 0.06;

      noiseSrc.connect(ambWindFilter);
      ambWindFilter.connect(ambWindGain);
      ambWindGain.connect(ambMasterGain);

      const riverSrc = ambCtx.createBufferSource();
      riverSrc.buffer = noiseBuf;
      riverSrc.loop = true;
      const riverFilter = ambCtx.createBiquadFilter();
      riverFilter.type = "bandpass";
      riverFilter.frequency.value = 620;
      riverFilter.Q.value = 0.65;
      riverSynthGain = ambCtx.createGain();
      riverSynthGain.gain.value = 0.0001;
      riverSrc.connect(riverFilter);
      riverFilter.connect(riverSynthGain);
      riverSynthGain.connect(ambCtx.destination);

      noiseSrc.start();
      riverSrc.start();
      ambRunning = true;
    } catch (e) {}
  }

  function stopAmbientAudio() {
    ambRunning = false;
    stopRiverAudio();
    if (ambCtx) {
      try { ambCtx.close(); } catch (e) {}
      ambCtx = null; ambMasterGain = null; ambWindGain = null; ambWindFilter = null; riverSynthGain = null;
    }
  }

  function updateAmbientAudio(dt) {
    updateRiverAudio(dt);
    if (!ambRunning || !ambCtx || !ambMasterGain) return;
    const vol = getAmbientVolumeScale();
    ambMasterGain.gain.value += (vol * 0.65 - ambMasterGain.gain.value) * Math.min(1, dt * 2.5);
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
    compassBtn.innerHTML =
      '<svg width="10" height="10" viewBox="0 0 24 24"><polygon points="12,2 20,20 12,15 4,20" fill="#f5b942"/></svg>' +
      '<span style="font-family:Vazirmatn,sans-serif;font-size:9px;font-weight:800;color:#fff6c4;">شمال</span>';
    zoomInBtn.parentElement.insertBefore(compassBtn, zoomInBtn);
  }

  function updateShadowFrustum() {
    if (!sunLight) return;
    if (graphicsQuality === "low") {
      if (sunLight.castShadow) sunLight.castShadow = false;
      return;
    }
    const shadowThreshold = graphicsQuality === "high" ? 15000 : 10000;
    const shouldCastShadow = camDist < shadowThreshold;
    if (sunLight.castShadow !== shouldCastShadow) sunLight.castShadow = shouldCastShadow;
    if (shouldCastShadow) {
      const shadowHalf = Math.min(4400, Math.max(280, Math.round((camDist * 1.15) / 100) * 100));
      const movedEnough = Math.abs(targetX - lastShadowCamX) > shadowHalf * 0.22 ||
                          Math.abs(targetZ - lastShadowCamZ) > shadowHalf * 0.22 ||
                          Math.abs(shadowHalf - lastShadowHalf) > 300;
      if (movedEnough) {
        lastShadowCamX = targetX; lastShadowCamZ = targetZ; lastShadowHalf = shadowHalf;
        sunLight.shadow.camera.left = -shadowHalf;
        sunLight.shadow.camera.right = shadowHalf;
        sunLight.shadow.camera.top = shadowHalf;
        sunLight.shadow.camera.bottom = -shadowHalf;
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

    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !isMobileDevice,
      powerPreference: "high-performance",
      preserveDrawingBuffer: true
    });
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
    const shadowRes = isMobileDevice ? 768 : 1024;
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
    cloudCanvas.width = window.innerWidth;
    cloudCanvas.height = window.innerHeight;
    onCloudsCoveredCallback = onCovered;
    onCloudsClearedCallback = onCleared || null;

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
    cloudActive = true; cloudPhase = "in"; cloudProgress = 0;
  }

  function renderClouds(dt) {
    if (!cloudActive || !cloudCtx) return;
    const w = cloudCanvas.width, h = cloudCanvas.height, diag = Math.hypot(w, h);
    cloudCtx.clearRect(0, 0, w, h);

    if (cloudPhase === "in") {
      cloudProgress = Math.min(1, cloudProgress + dt * 1.65);
      if (cloudProgress >= 1) {
        if (onCloudsCoveredCallback) { const cb = onCloudsCoveredCallback; onCloudsCoveredCallback = null; cb(); }
        cloudPhase = "out"; cloudProgress = 0;
      }
    } else {
      cloudProgress = Math.min(1, cloudProgress + dt * 1.15);
      if (cloudProgress >= 1) {
        cloudActive = false; cloudCtx.clearRect(0, 0, w, h);
        if (onCloudsClearedCallback) { const cb = onCloudsClearedCallback; onCloudsClearedCallback = null; cb(); }
        return;
      }
    }

    for (const p of cloudPuffs) {
      let cx = p.nx * w, cy = p.ny * h, alpha = 0.98;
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
      cloudCtx.beginPath(); cloudCtx.arc(cx, cy, r, 0, Math.PI * 2); cloudCtx.fill();
    }
  }

  function updateCamera(dt) {
    if (!camera) return;

    if (!isDragging && !isDraggingBuilding && (Math.abs(panVelX) > 0.5 || Math.abs(panVelZ) > 0.5)) {
      desiredTargetX = Math.max(unlockedMinX, Math.min(unlockedMaxX, desiredTargetX + panVelX * dt));
      desiredTargetZ = Math.max(PAN_MIN_Z, Math.min(PAN_MAX_Z, desiredTargetZ + panVelZ * dt));
      const friction = Math.exp(-7.5 * dt);
      panVelX *= friction;
      panVelZ *= friction;
    }

    const panSmooth = 1 - Math.exp(-15 * dt);
    targetX += (desiredTargetX - targetX) * panSmooth;
    targetZ += (desiredTargetZ - targetZ) * panSmooth;

    const smooth = 1 - Math.exp(-10.5 * dt);
    const maxDist = getDynamicMaxCamDist();
    targetCamDist = Math.max(MIN_CAM_DIST, Math.min(maxDist, targetCamDist));
    camDist += (targetCamDist - camDist) * smooth;
    userPitchOffset += (targetPitchOffset - userPitchOffset) * smooth;

    const desiredNear = Math.max(3, Math.min(4000, camDist * 0.025));
    if (Math.abs(desiredNear - lastCamNear) > lastCamNear * 0.22) {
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
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
    lastTime = now;
    const nowSec = now * 0.001;
    const nowMs = Date.now();

    if (renderer && scene && camera) {
      updateCamera(dt);
      updateGroundGrid();
      updateShadowFrustum();
      updateAmbientAudio(dt);
      if (window.ABADINO_ECONOMY) window.ABADINO_ECONOMY.tick(dt);

      for (const f of animatedFlags) {
        f.mesh.rotation.y = Math.sin(nowSec * 3.2 + f.phase) * 0.22;
      }

      // انیمیشن کارگران و پیشرفت تدریجی ساخت/ارتقا
      let completedIds = [];
      for (const site of activeWorkSites) {
        const b = site.building;
        const total = Math.max(1000, (b.buildEndAt || 0) - (b.buildStartAt || 0));
        const pct = Math.min(1, Math.max(0, (nowMs - (b.buildStartAt || 0)) / total));

        // در ساخت اولیه، بنا به‌تدریج از زمین قد می‌کشد؛ در ارتقا، بنا ثابت می‌ماند
        if (b.workMode === "build" && site.bodyMesh) {
          site.bodyMesh.scale.y = 0.22 + pct * 0.78;
        }

        for (const w of site.workers) {
          const swing = Math.sin(nowSec * 8.5 + w.phase);
          w.armPivot.rotation.x = -0.6 + swing * 0.85;
          w.group.position.y = Math.abs(Math.sin(nowSec * 4.2 + w.phase)) * 3;
          w.spark.visible = swing > 0.65;
          w.spark.scale.setScalar(0.6 + Math.random() * 0.8);
        }

        if (nowMs >= b.buildEndAt) {
          completedIds.push(site.buildingId);
        }
      }
      if (completedIds.length) {
        completedIds.forEach(id => finishBuildingWorkNow(id));
      }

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
        window.ABADINO_AUDIO.updateSpatial(dt, {
          targetX, targetZ, camDist, minCamDist: MIN_CAM_DIST,
          riverZAtX: 9999999, rainIntensity: currentRainIntensity, buildings: villageBuildings
        });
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
      isDragging = true;
      isDraggingBuilding = false;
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
      panVelX = dx * 18;
      panVelZ = dz * 18;
      dragStartX = e.clientX; dragStartY = e.clientY;
    });

    window.addEventListener("mouseup", e => {
      if (isDragging && Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY) < 10) {
        handleCanvasTap(e.clientX, e.clientY);
      }
      isDragging = false;
      isDraggingBuilding = false;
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
        twoFingerMode = null;
        panVelX = 0; panVelZ = 0;
        pointerDownX = dragStartX = e.touches[0].clientX;
        pointerDownY = dragStartY = e.touches[0].clientY;

        if (placementState && !placementState.isFixed) {
          const arrowDir = pickPlacementArrowAt(dragStartX, dragStartY);
          if (arrowDir) { nudgePlacement(arrowDir.dx, arrowDir.dz); isDragging = false; isDraggingBuilding = false; return; }
          if (isPointerOverPreviewBody(dragStartX, dragStartY)) { isDraggingBuilding = true; isDragging = false; return; }
        }
        isDragging = true;
        isDraggingBuilding = false;
      } else if (e.touches.length === 2) {
        isDragging = false; isDraggingBuilding = false; twoFingerMode = null;
        panVelX = 0; panVelZ = 0;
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
        panVelX = dx * 20;
        panVelZ = dz * 20;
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
        if (twoFingerMode === "zoom") {
          targetCamDist = Math.max(MIN_CAM_DIST, Math.min(getDynamicMaxCamDist(), pinchStartCamDist * (pinchStartDist / Math.max(10, dist))));
        } else if (twoFingerMode === "tilt") {
          targetPitchOffset = Math.max(-0.55, Math.min(0, targetPitchOffset + (centerY - twoFingerPrevCenterY) * 0.0024));
          twoFingerPrevCenterY = centerY;
        }
      }
    }, { passive: true });

    canvas.addEventListener("touchend", e => {
      if (isDragging && e.changedTouches && e.changedTouches.length === 1) {
        const t = e.changedTouches[0];
        if (Math.hypot(t.clientX - pointerDownX, t.clientY - pointerDownY) < 14) {
          handleCanvasTap(t.clientX, t.clientY);
        }
      }
      isDragging = false; isDraggingBuilding = false; pinchStartDist = 0; twoFingerMode = null;
    });

    document.getElementById("btn-village-zoom-in").addEventListener("click", () => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      ensureAmbientAudio();
      targetCamDist = Math.max(MIN_CAM_DIST, targetCamDist * 0.64);
      if (api && api.playChime) api.playChime(622, 0.08);
    });
    document.getElementById("btn-village-zoom-out").addEventListener("click", () => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      ensureAmbientAudio();
      targetCamDist = Math.min(getDynamicMaxCamDist(), targetCamDist * 1.55);
      if (api && api.playChime) api.playChime(440, 0.08);
    });
    document.getElementById("btn-village-center").addEventListener("click", () => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      ensureAmbientAudio();
      const t = getTerrain();
      desiredTargetX = t ? t.VALLEY_CENTER_X : 0;
      desiredTargetZ = t ? t.VALLEY_CENTER_Z : 0;
      panVelX = 0; panVelZ = 0;
      targetCamDist = getDynamicMaxCamDist();
      targetPitchOffset = 0;
      if (api && api.playChime) api.playChime(523.25, 0.1);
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
    init(callbacks) {
      api = callbacks;
      canvas = document.getElementById("village-canvas");
      if (!canvas) return;
      setupVillageHUD();
      bindControls();
    },
    applyGraphicsQuality,
    startBuildingPlacement,
    confirmBuildingPlacement,
    cancelBuildingPlacement,
    nudgePlacement,
    rotatePlacement,
    startBuildingUpgrade,
    finishBuildingWorkNow,
    removeBuildingById,
    getBuildingPreviewImage,
    setVillageBuiltRadius(r) { villageBuiltRadius = Math.max(0, Number(r) || 0); },
    getHabitableHalfSize() { return habitableHalfSize; },
    setHabitableHalfSize(r) { habitableHalfSize = Math.max(2000, Math.min(47000, Number(r) || 4500)); },
    getHabitableRadius() { return habitableHalfSize; },
    setHabitableRadius(r) { this.setHabitableHalfSize(r); },
    expandTerritory(side, amount = 25000) {
      if (side === "left") unlockedMinX = Math.max(-90000, unlockedMinX - amount);
      else if (side === "right") unlockedMaxX = Math.min(90000, unlockedMaxX + amount);
    },
    isPointBuildable: isPointBuildableSafe,
    registerBuilding(id, type, x, z) {
      const idx = villageBuildings.findIndex(b => b.id === id);
      const item = { id, type, x, z };
      if (idx >= 0) villageBuildings[idx] = item; else villageBuildings.push(item);
    },
    setBuildings(list) {
      villageBuildings = Array.isArray(list) ? list.slice() : [];
      if (villageBuildings.length === 0) {
        savePlacedBuildingsList([]);
        clearAllPlacedMeshes();
      }
    },
    playCaravanSound() { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.playCaravan(); },
    setLocation(lat, lon) { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.setLocation(lat, lon); },
    openWithClouds(data, worldAbadisList, onSwitchScreen) {
      playerData = data || {};
      pauseMenuBgm();
      ensureAmbientAudio();

      if (window.ABADINO_ECONOMY) window.ABADINO_ECONOMY.loadForPlayer(playerData);
      if (window.ABADINO_VILLAGE_HUD && window.ABADINO_VILLAGE_HUD.init) {
        window.ABADINO_VILLAGE_HUD.init({ playerData, onBackToWorld: () => { if (api && api.onBackToWorld) api.onBackToWorld(); } });
      }
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.resolvePlayerLocation(playerData);

      const t = getTerrain();
      targetX = desiredTargetX = t ? t.VALLEY_CENTER_X : 0;
      targetZ = desiredTargetZ = t ? t.VALLEY_CENTER_Z : 0;
      panVelX = 0; panVelZ = 0;
      currentLookY = 2;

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
