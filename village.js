/* =========================================================
   آبادینو | موتور صحنه سه‌بعدی + زمین صاف + راه هم‌سطح + سیستم سنگ‌ها (village.js)
   - تخت کردن کامل دشت آبادی (حذف قوس وسط) و هم‌سطح کردن راه تکی با راه اصلی
   - سیستم سنگ‌های روی زمین: مانع ساخت سازه و راه، قابل انتخاب و پاکسازی سریع توسط کارگر با جایزه سکه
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
  let currentPixelRatio = 1.1;

  const GRID_SIZE = 36;
  const MAIN_ROAD_TILES = 6;
  const MAIN_ROAD_HALF_W = (MAIN_ROAD_TILES * GRID_SIZE) * 0.5; // 108

  const DAROL_FIXED_X = 0;
  const DAROL_FIXED_Z = -(MAIN_ROAD_HALF_W + 8 * GRID_SIZE); // -396

  let gridLinesMesh = null;
  let lastGridCenterX = 999999;
  let lastGridCenterZ = 999999;
  let lastGridUpdateMs = 0;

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
  let rockMeshes = [];
  let activeRockWorks = [];
  let animatedFlags = [];
  let activeWorkSites = [];
  let currentRainIntensity = 0;

  let placementState = null;
  let serviceRadiusMesh = null;

  let cachedIranFlagTex = null;
  let cachedKhameneiTex = null;
  let cachedKhomeiniTex = null;
  let cachedMojtabaTex = null;
  let cachedMudBrickTex = null;
  let cachedFiredBrickTex = null;
  let cachedWoodDoorTex = null;
  let cachedWindowTex = null;
  let cachedDirtRoadTex = null;
  let cachedMainRoadTex = null;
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

  function snapForTiles(val, tiles) {
    if (tiles % 2 === 1) {
      return Math.floor(val / GRID_SIZE) * GRID_SIZE + GRID_SIZE * 0.5;
    }
    return Math.round(val / GRID_SIZE) * GRID_SIZE;
  }

  function getTerrain() { return window.ABADINO_TERRAIN || null; }
  function riverCenterZSafe(x) { const t = getTerrain(); return t ? t.riverCenterZ(x) : 50000; }
  function riverHalfWidthSafe(x) { const t = getTerrain(); return t && typeof t.riverHalfWidth === "function" ? t.riverHalfWidth(x) : 1100; }
  function squareDistSafe(x, z) { const t = getTerrain(); return t ? t.squareDistFromCenter(x, z) : Math.max(Math.abs(x), Math.abs(z)); }

  // صاف کردن کامل ارتفاع دشت آبادی (حذف قوس وسط)
  function getTerrainHeightSafe(x, z) {
    const t = getTerrain();
    if (!t) return 0;
    const rawH = t.getTerrainHeight(x, z, habitableHalfSize);
    const rz = riverCenterZSafe(x), rw = riverHalfWidthSafe(x);
    if (Math.abs(z - rz) < rw + 120) return rawH;
    // در محدوده دشت قابل ساخت (جایی که کوه نیست)، زمین کاملاً صاف و هم‌سطح است
    if (rawH > -15 && rawH < 55) return 0;
    return rawH;
  }

  // تخت کردن مش زمین در صحنه برای همخوانی ۱۰۰٪ با سطح صاف y = 0
  function flattenTerrainMeshes() {
    if (!scene) return;
    scene.traverse(obj => {
      if (!obj.isMesh || !obj.geometry || !obj.geometry.attributes || !obj.geometry.attributes.position) return;
      if (obj.name === "abadinoMainTiledRoad") return;
      const pos = obj.geometry.attributes.position;
      if (pos.count < 200) return;
      let changed = false;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        if (y > -6 && y < 48) {
          const x = pos.getX(i), z = pos.getZ(i);
          const rz = riverCenterZSafe(x), rw = riverHalfWidthSafe(x);
          if (Math.abs(z - rz) > rw + 140) {
            pos.setY(i, 0);
            changed = true;
          }
        }
      }
      if (changed) {
        pos.needsUpdate = true;
        obj.geometry.computeVertexNormals();
      }
    });
  }

  function createRoadTileCanvas() {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#8a6b31";
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * 128, y = Math.random() * 128, r = 1 + Math.random() * 2;
      ctx.fillStyle = Math.random() > 0.5 ? "rgba(96, 72, 28, 0.3)" : "rgba(166, 132, 68, 0.22)";
      ctx.fillRect(x, y, r, r);
    }
    ctx.strokeStyle = "rgba(84, 63, 24, 0.32)";
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, 125, 125);
    return c;
  }

  function getDirtRoadTexture(THREE, repeatX = 1, repeatY = 1) {
    if (repeatX === 1 && repeatY === 1 && cachedDirtRoadTex) return cachedDirtRoadTex;
    const tex = new THREE.CanvasTexture(createRoadTileCanvas());
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    if (repeatX === 1 && repeatY === 1) cachedDirtRoadTex = tex;
    return tex;
  }

  function buildTiledMainRoad(THREE) {
    if (!scene) return;
    const roadLen = 100000;
    const roadW = MAIN_ROAD_TILES * GRID_SIZE; // 216
    const tilesAlongX = Math.round(roadLen / GRID_SIZE);
    if (!cachedMainRoadTex) cachedMainRoadTex = getDirtRoadTexture(THREE, tilesAlongX, MAIN_ROAD_TILES);

    const mat = new THREE.MeshStandardMaterial({
      map: cachedMainRoadTex, roughness: 0.94, metalness: 0.02,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });

    const geo = new THREE.PlaneGeometry(roadLen, roadW, 120, 1);
    geo.rotateX(-Math.PI * 0.5);
    const roadMesh = new THREE.Mesh(geo, mat);
    roadMesh.position.set(0, 0.45, 0);
    roadMesh.receiveShadow = true;
    roadMesh.renderOrder = 1;
    roadMesh.name = "abadinoMainTiledRoad";
    scene.add(roadMesh);
  }

  // =========================================================
  // سیستم سنگ‌های روی زمین (مانع ساخت‌وساز و قابل پاکسازی توسط کارگر)
  // =========================================================
  function generateInitialRocks() {
    const rocks = [];
    const presets = [
      [414, -198, 1, 35], [-414, -234, 1, 35], [522, -450, 2, 65], [-522, -486, 2, 65],
      [234, 234, 1, 35], [-270, 270, 1, 35], [630, 198, 2, 65], [-630, 306, 2, 65],
      [810, -306, 1, 35], [-810, -342, 1, 35], [990, 414, 2, 65], [-990, -522, 2, 65],
      [342, -702, 1, 35], [-342, -738, 1, 35], [162, 450, 1, 35], [-162, 486, 1, 35],
      [1170, -198, 2, 65], [-1170, 234, 2, 65], [702, -666, 1, 35], [-702, 558, 1, 35]
    ];
    presets.forEach(([rx, rz, size, reward], idx) => {
      const sx = snapForTiles(rx, size);
      const sz = snapForTiles(rz, size);
      rocks.push({
        id: "rock_" + (idx + 1),
        name: size === 2 ? "تخته‌سنگ بزرگ" : "سنگ خاکی",
        tilesW: size,
        tilesD: size,
        x: sx,
        z: sz,
        rewardCoins: reward
      });
    });
    return rocks;
  }

  function loadSavedRocks() {
    try {
      const raw = localStorage.getItem("abadino_rocks_v1");
      if (raw === null) {
        const init = generateInitialRocks();
        saveRocksList(init);
        return init;
      }
      const list = JSON.parse(raw);
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }

  function saveRocksList(list) {
    try { localStorage.setItem("abadino_rocks_v1", JSON.stringify(list)); } catch (e) {}
  }

  function createRockMesh(THREE, rock) {
    const grp = new THREE.Group();
    const isBig = (rock.tilesW || 1) >= 2;
    const mat1 = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.92, flatShading: true });
    const mat2 = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.94, flatShading: true });

    const r1 = new THREE.Mesh(new THREE.DodecahedronGeometry(isBig ? 22 : 12, 0), mat1);
    r1.scale.set(1.1, 0.72, 1.0);
    r1.position.set(0, isBig ? 10 : 6, 0);
    r1.castShadow = true; r1.receiveShadow = true;
    grp.add(r1);

    const r2 = new THREE.Mesh(new THREE.DodecahedronGeometry(isBig ? 14 : 7, 0), mat2);
    r2.scale.set(1.0, 0.68, 1.1);
    r2.position.set(isBig ? 14 : 7, isBig ? 6 : 3.5, isBig ? 8 : 4);
    grp.add(r2);

    if (isBig) {
      const r3 = new THREE.Mesh(new THREE.DodecahedronGeometry(11, 0), mat2);
      r3.position.set(-13, 5, -7);
      grp.add(r3);
    }

    grp.position.set(rock.x, getTerrainHeightSafe(rock.x, rock.z), rock.z);
    grp.userData = { rockId: rock.id };
    return grp;
  }

  function restoreRocksInScene() {
    if (scene) rockMeshes.forEach(m => scene.remove(m));
    rockMeshes = [];
    activeRockWorks = [];
    if (!scene || !THREE_LIB) return;

    const list = loadSavedRocks();
    const now = Date.now();
    list.forEach(r => {
      const mesh = createRockMesh(THREE_LIB, r);
      if (r.clearEndAt && r.clearEndAt > now) {
        const w = createSingleWorker(THREE_LIB);
        w.group.position.set(0, 0, (r.tilesD || 1) * GRID_SIZE * 0.5 + 10);
        w.group.rotation.y = Math.PI;
        mesh.add(w.group);
        activeRockWorks.push({ rockId: r.id, rock: r, worker: w });
      }
      scene.add(mesh);
      rockMeshes.push(mesh);
    });
  }

  function createSingleWorker(THREE) {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4d25, roughness: 0.85 });
    const tunicMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.8 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.75 });
    const hatMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.8 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.6, roughness: 0.35 });
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

    const wGrp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4, 12, 6), tunicMat); body.position.y = 8;
    const head = new THREE.Mesh(new THREE.SphereGeometry(2.6, 6, 6), skinMat); head.position.y = 16.5;
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 2, 6), hatMat); hat.position.y = 19.2;
    const armPivot = new THREE.Group(); armPivot.position.set(4, 13, 1);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 14, 5), woodMat); handle.rotation.x = Math.PI * 0.5; handle.position.set(0, -4, 7);
    const pick = new THREE.Mesh(new THREE.BoxGeometry(9, 1.8, 2), ironMat); pick.position.set(0, -4, 13.5);
    armPivot.add(handle, pick);
    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0), sparkMat); spark.position.set(3.5, 9, 15);
    wGrp.add(body, head, hat, armPivot, spark);
    return { group: wGrp, armPivot, spark, phase: Math.random() * 5 };
  }

  function startClearingRock(rockId, durationSec = 3) {
    const list = loadSavedRocks();
    const idx = list.findIndex(r => r.id === rockId);
    if (idx < 0) return false;
    const now = Date.now();
    list[idx].clearStartAt = now;
    list[idx].clearEndAt = now + durationSec * 1000;
    saveRocksList(list);
    restoreRocksInScene();
    return true;
  }

  function finishClearingRock(rockId) {
    const list = loadSavedRocks();
    const target = list.find(r => r.id === rockId);
    if (!target) return;
    const remaining = list.filter(r => r.id !== rockId);
    saveRocksList(remaining);
    restoreRocksInScene();
    window.ABADINO_VILLAGE_HUD?.onRockCleared?.(target);
  }

  function pickRockAt(clientX, clientY) {
    if (!camera || !THREE_LIB || !canvas || !rockMeshes.length) return null;
    const rect = canvas.getBoundingClientRect();
    const raycaster = new THREE_LIB.Raycaster();
    raycaster.setFromCamera({ x: ((clientX - rect.left) / rect.width) * 2 - 1, y: -((clientY - rect.top) / rect.height) * 2 + 1 }, camera);
    const hits = raycaster.intersectObjects(rockMeshes, true);
    if (!hits.length) return null;
    let obj = hits[0].object;
    while (obj && (!obj.userData || !obj.userData.rockId)) obj = obj.parent;
    return obj && obj.userData && obj.userData.rockId ? (loadSavedRocks().find(r => r.id === obj.userData.rockId) || null) : null;
  }

  function getMudBrickTexture(THREE) {
    if (cachedMudBrickTex) return cachedMudBrickTex;
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#cfa76e"; ctx.fillRect(0, 0, 256, 256);
    const rowH = 32, colW = 64;
    for (let r = 0; r < 8; r++) {
      const y = r * rowH, offset = (r % 2) * 32;
      for (let col = -1; col < 5; col++) {
        const shade = (Math.random() - 0.5) * 18;
        ctx.fillStyle = `rgb(${208 + shade}, ${167 + shade}, ${112 + shade})`;
        ctx.fillRect(col * colW + offset + 2, y + 2, colW - 4, rowH - 4);
      }
      ctx.fillStyle = "rgba(92, 66, 36, 0.52)"; ctx.fillRect(0, y, 256, 2.5);
    }
    ctx.fillStyle = "rgba(92, 66, 36, 0.45)";
    for (let r = 0; r < 8; r++) { const y = r * rowH, offset = (r % 2) * 32; for (let col = 0; col < 5; col++) ctx.fillRect(col * colW + offset, y, 2.2, rowH); }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2);
    cachedMudBrickTex = tex; return tex;
  }

  function getFiredBrickTexture(THREE) {
    if (cachedFiredBrickTex) return cachedFiredBrickTex;
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#a66939"; ctx.fillRect(0, 0, 256, 256);
    const rowH = 24, colW = 48;
    for (let r = 0; r < 11; r++) {
      const y = r * rowH, offset = (r % 2) * 24;
      for (let col = -1; col < 7; col++) {
        const shade = (Math.random() - 0.5) * 20;
        ctx.fillStyle = `rgb(${176 + shade}, ${112 + shade}, ${64 + shade})`;
        ctx.fillRect(col * colW + offset + 1.5, y + 1.5, colW - 3, rowH - 3);
      }
      ctx.fillStyle = "rgba(68, 42, 20, 0.58)"; ctx.fillRect(0, y, 256, 2);
    }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2);
    cachedFiredBrickTex = tex; return tex;
  }

  function getWoodDoorTexture(THREE) {
    if (cachedWoodDoorTex) return cachedWoodDoorTex;
    const c = document.createElement("canvas");
    c.width = 128; c.height = 192;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#4b2c16"; ctx.fillRect(0, 0, 128, 192);
    for (let x = 0; x < 128; x += 21) { ctx.fillStyle = x % 42 === 0 ? "#56341c" : "#442712"; ctx.fillRect(x + 1, 0, 19, 192); }
    ctx.fillStyle = "#221106"; ctx.fillRect(62, 0, 4, 192);
    [34, 96, 158].forEach(y => {
      ctx.fillStyle = "#2f1b0d"; ctx.fillRect(4, y, 120, 12);
      ctx.fillStyle = "#cbd5e1";
      for (let x = 14; x < 120; x += 24) { ctx.beginPath(); ctx.arc(x, y + 6, 3, 0, Math.PI * 2); ctx.fill(); }
    });
    cachedWoodDoorTex = new THREE.CanvasTexture(c); return cachedWoodDoorTex;
  }

  function getLatticeWindowTexture(THREE) {
    if (cachedWindowTex) return cachedWindowTex;
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#f59e0b"; ctx.fillRect(0, 0, 128, 128);
    const colors = ["#fde047", "#38bdf8", "#fb923c", "#4ade80"];
    for (let r = 0; r < 4; r++) for (let col = 0; col < 4; col++) { ctx.fillStyle = colors[(r + col) % colors.length]; ctx.fillRect(col * 32 + 4, r * 32 + 4, 24, 24); }
    ctx.strokeStyle = "#451a03"; ctx.lineWidth = 6; ctx.strokeRect(3, 3, 122, 122);
    cachedWindowTex = new THREE.CanvasTexture(c); return cachedWindowTex;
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
    cachedIranFlagTex = new THREE.CanvasTexture(c); return cachedIranFlagTex;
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
    try { const s = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null"); if (s && (s.graphicsQuality === "low" || s.graphicsQuality === "balanced" || s.graphicsQuality === "high")) return s.graphicsQuality; } catch (e) {}
    return "balanced";
  }

  function applyGraphicsQuality(quality) {
    graphicsQuality = quality === "low" || quality === "high" ? quality : "balanced";
    const dpr = window.devicePixelRatio || 1;
    currentPixelRatio = graphicsQuality === "low" ? Math.min(dpr, 0.8) : (graphicsQuality === "high" ? Math.min(dpr, isMobileDevice ? 1.3 : 1.75) : Math.min(dpr, isMobileDevice ? 1.05 : 1.35));
    if (renderer) { renderer.setPixelRatio(currentPixelRatio); renderer.setSize(window.innerWidth, window.innerHeight, false); renderer.shadowMap.enabled = graphicsQuality !== "low"; }
    if (sunLight) sunLight.castShadow = graphicsQuality !== "low" && camDist < (graphicsQuality === "high" ? 10000 : 7000);
  }

  function isCellInRiverOrMountain(x, z) {
    const rz = riverCenterZSafe(x), rw = riverHalfWidthSafe(x);
    if (Math.abs(z - rz) < rw + 40) return true;
    return getTerrainHeightSafe(x, z) > 250;
  }

  function isRoadType(type) { return type === "road_small" || type === "road_big"; }

  // بررسی مجاز بودن ساخت: روی کوه، رودخانه، راه اصلی، سازه‌های دیگر و «سنگ‌ها» غیرمجاز است
  function isPointBuildableSafe(x, z, tilesW = 2, tilesD = 2, ignoreId = null) {
    const halfW = (tilesW * GRID_SIZE) * 0.5;
    const halfD = (tilesD * GRID_SIZE) * 0.5;

    if (x < unlockedMinX + 400 || x > unlockedMaxX - 400 || z < PAN_MIN_Z + 400 || z > PAN_MAX_Z - 400) return false;
    const rz = riverCenterZSafe(x), rw = riverHalfWidthSafe(x);
    if (Math.abs(z - rz) < rw + halfD + 30) return false;
    if (getTerrainHeightSafe(x, z) > 230) return false;
    if (Math.abs(z) < MAIN_ROAD_HALF_W + halfD - 0.5) return false;

    // بررسی برخورد با سنگ‌های روی زمین (تا وقتی سنگ هست نه سازه می‌شود ساخت نه راه)
    const rocks = loadSavedRocks();
    for (const r of rocks) {
      const rw2 = ((r.tilesW || 1) * GRID_SIZE) * 0.5;
      const rd2 = ((r.tilesD || 1) * GRID_SIZE) * 0.5;
      if (Math.abs(x - r.x) < (halfW + rw2 - 1.5) && Math.abs(z - r.z) < (halfD + rd2 - 1.5)) return false;
    }

    const list = loadSavedPlacedBuildings();
    for (const b of list) {
      if (ignoreId && b.id === ignoreId) continue;
      const bw = ((b.tilesW || 2) * GRID_SIZE) * 0.5;
      const bd = ((b.tilesD || 2) * GRID_SIZE) * 0.5;
      if (Math.abs(x - b.x) < (halfW + bw - 1.5) && Math.abs(z - b.z) < (halfD + bd - 1.5)) return false;
    }
    return true;
  }

  function isBuildingConnectedToRoad(buildingId) {
    const list = loadSavedPlacedBuildings();
    const target = list.find(b => b.id === buildingId);
    if (!target) return false;
    const targetHalfD = ((target.tilesD || 1) * GRID_SIZE) * 0.5;
    if (Math.abs(target.z) - targetHalfD <= MAIN_ROAD_HALF_W + 6) return true;

    const roads = list.filter(b => isRoadType(b.type));
    const connectedSet = new Set(), queue = [];
    roads.forEach(r => { if (Math.abs(r.z) - ((r.tilesD || 1) * GRID_SIZE) * 0.5 <= MAIN_ROAD_HALF_W + 8) { connectedSet.add(r.id); queue.push(r); } });

    const boxesTouch = (a, b, tol = 10) => Math.abs(a.x - b.x) <= (((a.tilesW || 1) + (b.tilesW || 1)) * GRID_SIZE * 0.5 + tol) && Math.abs(a.z - b.z) <= (((a.tilesD || 1) + (b.tilesD || 1)) * GRID_SIZE * 0.5 + tol);
    while (queue.length > 0) {
      const cur = queue.shift();
      for (const other of roads) if (!connectedSet.has(other.id) && boxesTouch(cur, other, 8)) { connectedSet.add(other.id); queue.push(other); }
    }
    if (isRoadType(target.type)) return connectedSet.has(target.id);
    return roads.some(r => connectedSet.has(r.id) && boxesTouch(target, r, 10));
  }

  function getDynamicMaxCamDist() {
    const halfSpan = Math.max(50000, (unlockedMaxX - unlockedMinX) * 0.5) + 8000;
    const aspect = camera ? camera.aspect : (window.innerWidth / Math.max(1, window.innerHeight));
    const tanHalfV = Math.tan((46 * Math.PI) / 360);
    return Math.min(340000, Math.max(155000, Math.max(halfSpan / tanHalfV, halfSpan / Math.max(0.22, tanHalfV * aspect)) * 1.04));
  }

  function updateGroundGrid(nowMs) {
    if (!scene || !THREE_LIB) return;
    const isPlacingRoad = Boolean(placementState && placementState.isRoad);
    const isPlacingOther = Boolean(placementState && !placementState.isRoad);

    if (isPlacingOther || (!isPlacingRoad && camDist > 2600)) { if (gridLinesMesh) gridLinesMesh.visible = false; return; }

    const opacityFactor = isPlacingRoad ? 0.28 : Math.max(0, Math.min(0.13, (1 - (camDist - 600) / 2000) * 0.13));
    if (!gridLinesMesh) {
      const mat = new THREE_LIB.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: opacityFactor, depthWrite: false });
      gridLinesMesh = new THREE_LIB.LineSegments(new THREE_LIB.BufferGeometry(), mat);
      gridLinesMesh.renderOrder = 3;
      scene.add(gridLinesMesh);
    }
    gridLinesMesh.visible = opacityFactor > 0.015;
    gridLinesMesh.material.opacity = opacityFactor;

    if (isDragging && !isPlacingRoad) return;
    if (!isPlacingRoad && nowMs - lastGridUpdateMs < 180) return;

    const focusX = isPlacingRoad ? placementState.x : targetX;
    const focusZ = isPlacingRoad ? placementState.z : targetZ;
    const cx = snapToGrid(focusX), cz = snapToGrid(focusZ);
    if (Math.abs(cx - lastGridCenterX) < GRID_SIZE * 2 && Math.abs(cz - lastGridCenterZ) < GRID_SIZE * 2) return;
    lastGridCenterX = cx; lastGridCenterZ = cz; lastGridUpdateMs = nowMs;

    const radiusCells = 12, positions = [];
    for (let ix = -radiusCells; ix <= radiusCells; ix++) {
      for (let iz = -radiusCells; iz <= radiusCells; iz++) {
        const x0 = cx + ix * GRID_SIZE, z0 = cz + iz * GRID_SIZE;
        if (isCellInRiverOrMountain(x0, z0)) continue;
        const y0 = getTerrainHeightSafe(x0, z0) + 0.8;
        if (ix < radiusCells) { const x1 = x0 + GRID_SIZE; if (!isCellInRiverOrMountain(x1, z0)) positions.push(x0, y0, z0, x1, getTerrainHeightSafe(x1, z0) + 0.8, z0); }
        if (iz < radiusCells) { const z1 = z0 + GRID_SIZE; if (!isCellInRiverOrMountain(x0, z1)) positions.push(x0, y0, z0, x0, getTerrainHeightSafe(x0, z1) + 0.8, z1); }
      }
    }
    gridLinesMesh.geometry.dispose();
    const geo = new THREE_LIB.BufferGeometry();
    geo.setAttribute("position", new THREE_LIB.Float32BufferAttribute(positions, 3));
    gridLinesMesh.geometry = geo;
  }

  function showServiceRadiusOverlay(x, z, radiusCells) {
    hideServiceRadiusOverlay();
    if (!scene || !THREE_LIB || !radiusCells) return;
    const size = radiusCells * GRID_SIZE;
    const grp = new THREE_LIB.Group();
    const fill = new THREE_LIB.Mesh(new THREE_LIB.PlaneGeometry(size, size), new THREE_LIB.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.14, side: THREE_LIB.DoubleSide, depthWrite: false }));
    fill.rotation.x = -Math.PI * 0.5;
    const border = new THREE_LIB.LineSegments(new THREE_LIB.EdgesGeometry(new THREE_LIB.PlaneGeometry(size, size)), new THREE_LIB.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }));
    border.rotation.x = -Math.PI * 0.5;
    grp.add(fill, border);
    grp.position.set(x, getTerrainHeightSafe(x, z) + 1.2, z);
    scene.add(grp);
    serviceRadiusMesh = grp;
  }
  function hideServiceRadiusOverlay() { if (serviceRadiusMesh && scene) scene.remove(serviceRadiusMesh); serviceRadiusMesh = null; }

  function createModern3DArrow(THREE, dx, dz) {
    const arrowGroup = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.65, roughness: 0.25, metalness: 0.15, transparent: true, opacity: 0.85 });
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(14, 7, 26), mat); shaft.position.set(0, 0, -10); shaft.userData = { nudgeDir: { dx, dz } };
    const head = new THREE.Mesh(new THREE.ConeGeometry(20, 30, 4), mat); head.rotation.x = Math.PI * 0.5; head.rotation.y = Math.PI * 0.25; head.position.set(0, 0, 14); head.userData = { nudgeDir: { dx, dz } };
    arrowGroup.add(shaft, head); arrowGroup.userData = { nudgeDir: { dx, dz } };
    return arrowGroup;
  }

  function attachPlacementArrows(THREE, root, tilesW, tilesD) {
    const fw = tilesW * GRID_SIZE, fd = tilesD * GRID_SIZE;
    const arrowsGroup = new THREE.Group(); arrowsGroup.name = "placementArrows";
    [
      { dx: 0, dz: -1, x: 0, z: -(fd * 0.5 + 28), rotY: Math.PI },
      { dx: 0, dz: 1,  x: 0, z: (fd * 0.5 + 28),  rotY: 0 },
      { dx: 1, dz: 0,  x: (fw * 0.5 + 28), z: 0,  rotY: Math.PI * 0.5 },
      { dx: -1, dz: 0, x: -(fw * 0.5 + 28), z: 0, rotY: -Math.PI * 0.5 }
    ].forEach(cfg => {
      const arr = createModern3DArrow(THREE, cfg.dx, cfg.dz);
      arr.position.set(cfg.x, 12, cfg.z); arr.rotation.y = cfg.rotY; arrowsGroup.add(arr);
    });
    root.add(arrowsGroup);
  }

  // راه خاکی کاملاً هم‌سطح با راه اصلی (PlaneGeometry روی y = 0.48 بدون هیچ برجستگی)
  function createRoadMesh(THREE, type, isPreview = false, tilesW = 1, tilesD = 1) {
    const root = new THREE.Group();
    const buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody";
    root.add(buildingGroup);

    const w = tilesW * GRID_SIZE, d = tilesD * GRID_SIZE;
    const mat = new THREE.MeshStandardMaterial({
      map: getDirtRoadTexture(THREE, tilesW, tilesD),
      roughness: 0.94, metalness: 0.02,
      transparent: isPreview, opacity: isPreview ? 0.78 : 1.0,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });

    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    plane.rotation.x = -Math.PI * 0.5;
    plane.position.set(0, 0.48, 0);
    plane.receiveShadow = !isPreview;
    buildingGroup.add(plane);

    if (isPreview) { root.userData.previewMats = [mat]; attachPlacementArrows(THREE, root, tilesW, tilesD); }
    return root;
  }

  function createStaticGateGuard(THREE) {
    const g = new THREE.Group();
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x29180c, roughness: 0.85 });
    const robeMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.72 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6, roughness: 0.35 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.72 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.8 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.75, roughness: 0.28 });

    const legs = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 7, 6), bootMat); legs.position.y = 3.5;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 9, 7), robeMat); torso.position.y = 11;
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.9, 1.4, 7), goldMat); belt.position.y = 8;
    const head = new THREE.Mesh(new THREE.SphereGeometry(2.5, 7, 7), skinMat); head.position.y = 17.5;
    const helmet = new THREE.Mesh(new THREE.ConeGeometry(2.8, 4.2, 7), goldMat); helmet.position.y = 20.5;
    const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 28, 5), woodMat); spear.position.set(4.2, 14, 1);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(1.3, 4.5, 5), steelMat); tip.position.set(4.2, 29.5, 1);
    g.add(legs, torso, belt, head, helmet, spear, tip);
    return g;
  }

  function createConstructionOverlay(THREE, buildingObj, halfSpan) {
    const group = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4d25, roughness: 0.85 });
    const s = halfSpan + 8, poleH = Math.min(72, Math.max(32, halfSpan * 0.32));
    [[-s, -s], [s, -s], [-s, s], [s, s]].forEach(([px, pz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2, poleH, 5), woodMat); pole.position.set(px, poleH * 0.5, pz); group.add(pole);
    });
    const bN = new THREE.Mesh(new THREE.BoxGeometry(s * 2, 2, 2), woodMat); bN.position.set(0, poleH * 0.7, -s);
    const bS = new THREE.Mesh(new THREE.BoxGeometry(s * 2, 2, 2), woodMat); bS.position.set(0, poleH * 0.7, s);
    group.add(bN, bS);

    const workers = [], distOut = halfSpan + 16;
    [{ x: -halfSpan * 0.35, z: distOut, rotY: Math.PI }, { x: halfSpan * 0.35, z: distOut, rotY: Math.PI }].forEach(wp => {
      const w = createSingleWorker(THREE);
      w.group.position.set(wp.x, 0, wp.z); w.group.rotation.y = wp.rotY;
      group.add(w.group);
      workers.push(w);
    });
    return { group, workers, buildingObj };
  }

  function createDarolHokomehMesh(THREE, level = 1, isPreview = false, tilesW = 16, tilesD = 16, skipFlagAnim = false) {
    const lvl = Math.max(1, Math.min(15, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);

    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.84, metalness: 0.06, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };

    const mudTex = getMudBrickTexture(THREE), brickTex = getFiredBrickTexture(THREE), doorTex = getWoodDoorTexture(THREE), winTex = getLatticeWindowTexture(THREE);
    const matStone = mkMat(lvl >= 15 ? 0xe5dfd3 : (lvl >= 10 ? 0xb9aa92 : 0x9b8b76), { roughness: 0.88 });
    const matCourtyard = mkMat(lvl >= 12 ? 0xf2e4ca : 0xe4cea8, { roughness: 0.88 });
    const matPath = mkMat(lvl >= 15 ? 0xfaf2e1 : 0xc9b697, { roughness: 0.82 });
    const matMudBrick = mkMat(lvl >= 13 ? 0xf5e2bc : (lvl >= 7 ? 0xebd1a4 : 0xe0c08c), { map: mudTex, roughness: 0.86 });
    const matBrick = mkMat(lvl >= 10 ? 0xd99252 : 0xc98850, { map: brickTex, roughness: 0.8 });
    const matDarkWood = mkMat(0xffffff, { map: doorTex, roughness: 0.72 });
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.3, metalness: 0.25, emissive: 0x0369a1, emissiveIntensity: 0.25 });
    const matDome = mkMat(lvl >= 13 ? 0xf59e0b : 0x0ea5e9, { roughness: 0.25, metalness: lvl >= 13 ? 0.72 : 0.28, emissive: lvl >= 13 ? 0xb45309 : 0x0369a1, emissiveIntensity: 0.3 });
    const matGold = mkMat(0xfacc15, { roughness: 0.26, metalness: 0.74 });
    const matWindowGlow = mkMat(0xffffff, { map: winTex, emissive: 0xf59e0b, emissiveIntensity: 0.55, roughness: 0.3 });
    const matGarden = mkMat(0x3f7d32, { roughness: 0.9 });
    const matCypress = mkMat(0x1f5c2e, { roughness: 0.85 });
    const matFlame = mkMat(0xffa928, { emissive: 0xff6b00, emissiveIntensity: 1.5, roughness: 0.2 });

    const iranFlagMat = new THREE.MeshStandardMaterial({ map: getIranFlagTexture(THREE), roughness: 0.55, side: THREE.DoubleSide, transparent, opacity });
    const khameneiMat = new THREE.MeshBasicMaterial({ map: getPortraitTexture(THREE, "khamenei.jpg"), side: THREE.DoubleSide, transparent, opacity });
    const khomeiniMat = new THREE.MeshBasicMaterial({ map: getPortraitTexture(THREE, "khomeini.jpg"), side: THREE.DoubleSide, transparent, opacity });
    const mojtabaMat = new THREE.MeshBasicMaterial({ map: getPortraitTexture(THREE, "mojtaba.jpg"), side: THREE.DoubleSide, transparent, opacity });

    const addBox = (w, h, d, x, y, z, mat, cast = false) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z);
      if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; } else if (!isPreview) m.receiveShadow = true;
      buildingGroup.add(m); return m;
    };

    const fullSize = tilesW * GRID_SIZE;
    addBox(fullSize, 16, fullSize, 0, 8, 0, matStone, false);
    addBox(fullSize - 32, 3, fullSize - 32, 0, 17.5, 0, matCourtyard, false);
    addBox(64, 2, fullSize - 44, 0, 19.5, 0, matPath, false);
    addBox(fullSize - 44, 2, 64, 0, 19.5, 0, matPath, false);

    const wallH = lvl >= 10 ? 52 : (lvl >= 6 ? 44 : 38), wallY = 19 + wallH * 0.5, wallT = 16, segLen = 186, halfW = 258;
    [-halfW, halfW].forEach(zPos => {
      addBox(segLen, wallH, wallT, -156, wallY, zPos, matMudBrick, true); addBox(segLen, wallH, wallT, 156, wallY, zPos, matMudBrick, true);
      if (lvl >= 3) { const capMat = lvl >= 14 ? matGold : matBrick; for (let cx = -230; cx <= -85; cx += 28) addBox(12, 9, wallT + 2, cx, wallY + wallH * 0.5 + 4, zPos, capMat, false); for (let cx = 85; cx <= 230; cx += 28) addBox(12, 9, wallT + 2, cx, wallY + wallH * 0.5 + 4, zPos, capMat, false); }
    });
    [-halfW, halfW].forEach(xPos => {
      addBox(wallT, wallH, segLen, xPos, wallY, -156, matMudBrick, true); addBox(wallT, wallH, segLen, xPos, wallY, 156, matMudBrick, true);
      if (lvl >= 3) { const capMat = lvl >= 14 ? matGold : matBrick; for (let cz = -230; cz <= -85; cz += 28) addBox(wallT + 2, 9, 12, xPos, wallY + wallH * 0.5 + 4, cz, capMat, false); for (let cz = 85; cz <= 230; cz += 28) addBox(wallT + 2, 9, 12, xPos, wallY + wallH * 0.5 + 4, cz, capMat, false); }
    });

    const addIranFlag = (fx, fy, fz, scale = 1) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.3 * scale, 1.3 * scale, 36 * scale, 6), matGold); pole.position.set(fx, fy + 18 * scale, fz);
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(28 * scale, 17 * scale, 2, 1), iranFlagMat); cloth.position.set(fx + 14 * scale, fy + 27 * scale, fz);
      buildingGroup.add(pole, cloth);
      if (!isPreview && !skipFlagAnim) animatedFlags.push({ mesh: cloth, phase: Math.random() * 6.28 });
    };

    const towerH = lvl >= 10 ? 116 : (lvl >= 7 ? 102 : 90);
    [[-258, -258], [258, -258], [-258, 258], [258, 258]].forEach(([tx, tz]) => {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(23, 28, towerH, 10), matMudBrick); body.position.set(tx, 24 + towerH * 0.5, tz);
      if (!isPreview) { body.castShadow = true; body.receiveShadow = true; }
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(28, 24, 16, 10), lvl >= 10 ? matGold : matBrick); crown.position.set(tx, 24 + towerH + 7, tz);
      buildingGroup.add(body, crown);
      addIranFlag(tx, 24 + towerH + 14, tz, 0.95);
      if (lvl >= 7) { const flame = new THREE.Mesh(new THREE.ConeGeometry(7, 17, 6), matFlame); flame.position.set(tx, 24 + towerH + 22, tz); buildingGroup.add(flame); }
    });

    const buildGate = (gx, gz, rotY, hasPortraits) => {
      const g = new THREE.Group(); g.position.set(gx, 19, gz); g.rotation.y = rotY;
      const gH = hasPortraits ? (lvl >= 8 ? 86 : 74) : 64, gW = hasPortraits ? 114 : 86;
      const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(24, gH, 26), matBrick); leftPillar.position.set(-gW * 0.5 + 12, gH * 0.5, 0);
      const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(24, gH, 26), matBrick); rightPillar.position.set(gW * 0.5 - 12, gH * 0.5, 0);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(gW + 4, 18, 26), matBrick); topBar.position.set(0, gH - 6, 0);
      const doorWood = new THREE.Mesh(new THREE.BoxGeometry(gW - 48, gH * 0.58, 6), matDarkWood); doorWood.position.set(0, gH * 0.29, 0);

      const archShape = new THREE.Shape(), archR = gW * 0.42;
      archShape.moveTo(-archR, 0); archShape.lineTo(archR, 0); archShape.absarc(0, 0, archR, 0, Math.PI, false);
      const archGeo = new THREE.ExtrudeGeometry(archShape, { depth: 26, bevelEnabled: false }); archGeo.translate(0, 0, -13);
      const archWall = new THREE.Mesh(archGeo, matBrick); archWall.position.set(0, gH + 1, 0);

      const trimShape = new THREE.Shape();
      trimShape.moveTo(-(archR + 2.5), 0); trimShape.absarc(0, 0, archR + 2.5, Math.PI, 0, true);
      trimShape.lineTo(archR - 4, 0); trimShape.absarc(0, 0, archR - 4, 0, Math.PI, false);
      const trimGeo = new THREE.ExtrudeGeometry(trimShape, { depth: 28, bevelEnabled: false }); trimGeo.translate(0, 0, -14);
      const archTrim = new THREE.Mesh(trimGeo, lvl >= 12 ? matGold : matTurquoise); archTrim.position.set(0, gH + 1, 0);
      g.add(leftPillar, rightPillar, topBar, doorWood, archWall, archTrim);

      if (!isPreview) {
        const guardL = createStaticGateGuard(THREE); guardL.position.set(-gW * 0.5 - 11, 0, 18);
        const guardR = createStaticGateGuard(THREE); guardR.position.set(gW * 0.5 + 11, 0, 18);
        g.add(guardL, guardR);
      }

      if (hasPortraits) {
        const frameMat = lvl >= 10 ? matGold : matDarkWood;
        const frameL = new THREE.Mesh(new THREE.BoxGeometry(20, 30, 1.8), frameMat); frameL.position.set(-gW * 0.5 + 12, gH * 0.52, 14);
        const picL = new THREE.Mesh(new THREE.PlaneGeometry(17, 27), khomeiniMat); picL.position.set(-gW * 0.5 + 12, gH * 0.52, 15.2);
        const frameR = new THREE.Mesh(new THREE.BoxGeometry(20, 30, 1.8), frameMat); frameR.position.set(gW * 0.5 - 12, gH * 0.52, 14);
        const picR = new THREE.Mesh(new THREE.PlaneGeometry(17, 27), khameneiMat); picR.position.set(gW * 0.5 - 12, gH * 0.52, 15.2);
        const frameC = new THREE.Mesh(new THREE.BoxGeometry(24, 32, 2), matGold); frameC.position.set(0, gH + 20, 14.2);
        const picC = new THREE.Mesh(new THREE.PlaneGeometry(21, 29), mojtabaMat); picC.position.set(0, gH + 20, 15.5);
        g.add(frameL, picL, frameR, picR, frameC, picC);
      }
      buildingGroup.add(g);
    };

    buildGate(0, halfW, 0, true); buildGate(0, -halfW, Math.PI, true);
    buildGate(halfW, 0, Math.PI * 0.5, false); buildGate(-halfW, 0, -Math.PI * 0.5, false);

    addBox(248, 14, 192, 0, 26, -34, matStone, false);
    addBox(118, 6, 18, 0, 22, 68, matStone, false);
    addBox(194, 48, 126, 0, 57, -44, matMudBrick, true);
    addBox(52, 42, 102, -120, 54, -36, matBrick, true);
    addBox(52, 42, 102, 120, 54, -36, matBrick, true);
    addBox(170, 9, 44, 0, 80, 36, matBrick, false);
    [-68, -40, -14, 14, 40, 68].forEach(px => { const col = new THREE.Mesh(new THREE.CylinderGeometry(5, 6, 46, 8), lvl >= 12 ? matGold : matBrick); col.position.set(px, 55, 48); buildingGroup.add(col); });
    [-52, -18, 18, 52].forEach(wx => addBox(18, 22, 4, wx, 55, 20, matWindowGlow, false));

    if (lvl >= 4) { addBox(154, 44, 102, 0, 103, -44, matMudBrick, true); addBox(162, 7, 110, 0, 127, -44, lvl >= 12 ? matGold : matTurquoise, false); [-46, 0, 46].forEach(wx => addBox(18, 22, 4, wx, 102, 8, matWindowGlow, false)); }
    if (lvl >= 9) { addBox(110, 38, 76, 0, 148, -44, matMudBrick, true); addBox(118, 7, 84, 0, 169, -44, lvl >= 14 ? matGold : matTurquoise, false); [-30, 0, 30].forEach(wx => addBox(16, 20, 4, wx, 148, -5, matWindowGlow, false)); }
    if (lvl >= 6) { addBox(26, 68, 22, 64, 128, -90, matBrick, false); addBox(32, 7, 26, 64, 164, -90, matMudBrick, false); }
    if (lvl >= 9) { addBox(26, 68, 22, -64, 128, -90, matBrick, false); addBox(32, 7, 26, -64, 164, -90, matMudBrick, false); }
    if (lvl >= 8) {
      const domeBaseY = lvl >= 9 ? 174 : 132;
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(38, 40, 12, 14), matBrick); drum.position.set(0, domeBaseY, -44);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(38, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), matDome); dome.position.set(0, domeBaseY + 5, -44);
      const finial = new THREE.Mesh(new THREE.ConeGeometry(5, 26, 6), matGold); finial.position.set(0, domeBaseY + 52, -44);
      buildingGroup.add(drum, dome, finial);
      if (lvl >= 15) { const crownRing = new THREE.Mesh(new THREE.TorusGeometry(40, 3.8, 6, 24), matGold); crownRing.rotation.x = Math.PI * 0.5; crownRing.position.set(0, domeBaseY + 7, -44); buildingGroup.add(crownRing); }
    }

    const flagY = lvl >= 9 ? 172 : (lvl >= 4 ? 130 : 84);
    addIranFlag(-60, flagY, -4, 0.85); addIranFlag(60, flagY, -4, 0.85);

    const poolRim = new THREE.Mesh(new THREE.CylinderGeometry(48, 52, 9, 8), matStone); poolRim.position.set(0, 23, 148);
    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(42, 42, 10, 8), matTurquoise); poolWater.position.set(0, 24, 148);
    buildingGroup.add(poolRim, poolWater);

    [[-148, 148], [148, 148], [-176, -166], [176, -166]].forEach(([bx, bz]) => {
      addBox(94, 5, 70, bx, 21, bz, matGarden, false);
      if (lvl >= 2) {
        const tree1 = new THREE.Mesh(new THREE.ConeGeometry(12, 44, 6), matCypress); tree1.position.set(bx - 22, 44, bz);
        const tree2 = new THREE.Mesh(new THREE.ConeGeometry(10, 36, 6), matCypress); tree2.position.set(bx + 22, 40, bz);
        buildingGroup.add(tree1, tree2);
      }
    });

    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  function createMudHouseMesh(THREE, level = 1, isPreview = false, tilesW = 2, tilesD = 2) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);

    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.88, metalness: 0.04, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };

    const matBase = mkMat(0x9b8971);
    const matMud = mkMat(lvl === 3 ? 0xe5c896 : (lvl === 2 ? 0xdcb87e : 0xd0a76d), { map: getMudBrickTexture(THREE) });
    const matBrick = mkMat(0xb87642, { map: getFiredBrickTexture(THREE) });
    const matDoor = mkMat(0xffffff, { map: getWoodDoorTexture(THREE) });
    const matWin = mkMat(0xffffff, { map: getLatticeWindowTexture(THREE), emissive: 0xf59e0b, emissiveIntensity: 0.5 });
    const matWood = mkMat(0x5c381c);
    const matWater = mkMat(0x0ea5e9, { roughness: 0.3 });
    const matGarden = mkMat(0x4b7f36);

    const addBox = (w, h, d, x, y, z, mat, cast = false) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z);
      if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; } else if (!isPreview) m.receiveShadow = true;
      buildingGroup.add(m); return m;
    };

    const fullSize = tilesW * GRID_SIZE;
    addBox(fullSize, 4, fullSize, 0, 2, 0, matBase, false);
    addBox(68, 11, 3.5, 0, 9.5, -33, matMud, false);
    addBox(3.5, 11, 66, -33, 9.5, 0, matMud, false);
    addBox(3.5, 11, 66, 33, 9.5, 0, matMud, false);
    addBox(22, 12, 3.5, -22, 10, 33, matMud, false);
    addBox(22, 12, 3.5, 22, 10, 33, matMud, false);
    addBox(22, 4, 4, 0, 17, 33, matBrick, false);
    addBox(16, 14, 2.5, 0, 11, 33, matDoor, false);

    addBox(58, 22, 34, 0, 15, -13, matMud, true);
    addBox(61, 3, 37, 0, 27, -13, matBrick, false);
    addBox(11, 16, 2, 0, 12, 4.5, matDoor, false);
    addBox(9, 9, 2, -17, 16, 4.5, matWin, false);
    addBox(9, 9, 2, 17, 16, 4.5, matWin, false);

    const mudDome = new THREE.Mesh(new THREE.SphereGeometry(12, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), matMud);
    mudDome.position.set(0, 28, -13); buildingGroup.add(mudDome);

    if (lvl >= 2) {
      addBox(38, 2.5, 11, 0, 23, 9, matWood, false);
      [-16, 16].forEach(px => { const p = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 19, 5), matWood); p.position.set(px, 13.5, 13); buildingGroup.add(p); });
      const pool = new THREE.Mesh(new THREE.CylinderGeometry(8, 9, 2.5, 8), matWater); pool.position.set(0, 5.2, 20); buildingGroup.add(pool);
      addBox(14, 2, 11, -21, 5, 20, matGarden, false); addBox(14, 2, 11, 21, 5, 20, matGarden, false);
    }
    if (lvl >= 3) {
      addBox(32, 15, 22, -9, 36, -15, matMud, true); addBox(35, 2.5, 24, -9, 44.5, -15, matBrick, false);
      addBox(8, 8, 2, -9, 36, -3.5, matWin, false);
      addBox(9, 18, 8, 18, 37, -18, matBrick, false); addBox(11, 2.5, 9, 18, 47, -18, matMud, false);
    }

    if (isPreview) { root.userData.previewMats = previewMats; attachPlacementArrows(THREE, root, tilesW, tilesD); }
    return root;
  }

  function createNobleHouseMesh(THREE, level = 1, isPreview = false, tilesW = 4, tilesD = 2) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);

    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.84, metalness: 0.08, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };

    const matStone = mkMat(0xb5a68e);
    const matMud = mkMat(lvl === 3 ? 0xf0d6a4 : 0xe3c28a, { map: getMudBrickTexture(THREE) });
    const matBrick = mkMat(0xc47d44, { map: getFiredBrickTexture(THREE) });
    const matDoor = mkMat(0xffffff, { map: getWoodDoorTexture(THREE) });
    const matWin = mkMat(0xffffff, { map: getLatticeWindowTexture(THREE), emissive: 0xf59e0b, emissiveIntensity: 0.6 });
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.3, emissive: 0x0369a1, emissiveIntensity: 0.25 });
    const matGold = mkMat(0xfacc15, { metalness: 0.65, roughness: 0.3 });
    const matGarden = mkMat(0x3f7d32);
    const matCypress = mkMat(0x1f5c2e);

    const addBox = (w, h, d, x, y, z, mat, cast = false) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z);
      if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; } else if (!isPreview) m.receiveShadow = true;
      buildingGroup.add(m); return m;
    };

    const fw = tilesW * GRID_SIZE, fd = tilesD * GRID_SIZE;
    addBox(fw, 5, fd, 0, 2.5, 0, matStone, false);
    addBox(fw - 6, 13, 4, 0, 11, -33, matBrick, false);
    addBox(4, 13, fd - 6, -69, 11, 0, matBrick, false);
    addBox(4, 13, fd - 6, 69, 11, 0, matBrick, false);
    addBox(54, 14, 4, -43, 12, 33, matBrick, false);
    addBox(54, 14, 4, 43, 12, 33, matBrick, false);
    addBox(34, 6, 5, 0, 22, 33, lvl >= 2 ? matTurquoise : matBrick, false);
    addBox(24, 17, 3, 0, 13, 33, matDoor, false);

    addBox(126, 26, 34, 0, 18, -13, matMud, true);
    addBox(130, 3.5, 38, 0, 32, -13, matBrick, false);
    addBox(52, 4, 14, 0, 30, 10, matBrick, false);
    [-20, -7, 7, 20].forEach(px => { const c = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 25, 6), lvl >= 3 ? matGold : matBrick); c.position.set(px, 17, 15); buildingGroup.add(c); });
    [-44, -22, 0, 22, 44].forEach(wx => addBox(10, 11, 2, wx, 19, 4.5, matWin, false));

    addBox(36, 3, 14, 0, 6.5, 20, matTurquoise, false);
    addBox(34, 2.5, 14, -44, 6, 20, matGarden, false);
    addBox(34, 2.5, 14, 44, 6, 20, matGarden, false);

    if (lvl >= 2) {
      [-44, 44].forEach(tx => { const t = new THREE.Mesh(new THREE.ConeGeometry(4.5, 18, 6), matCypress); t.position.set(tx, 16, 20); buildingGroup.add(t); });
      addBox(14, 24, 12, 46, 44, -18, matBrick, false); addBox(17, 3, 15, 46, 57, -18, matMud, false);
    }
    if (lvl >= 3) {
      addBox(68, 18, 26, -8, 42, -14, matMud, true); addBox(72, 3.5, 30, -8, 52, -14, matTurquoise, false);
      [-22, -8, 6].forEach(wx => addBox(9, 9, 2, wx, 42, -0.5, matWin, false));
      const dome = new THREE.Mesh(new THREE.SphereGeometry(13, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), matTurquoise);
      dome.position.set(-8, 53, -14); buildingGroup.add(dome);
    }

    if (isPreview) { root.userData.previewMats = previewMats; attachPlacementArrows(THREE, root, tilesW, tilesD); }
    return root;
  }

  function createBuildingMeshByType(THREE, type, level, isPreview, tilesW, tilesD, skipFlagAnim = false) {
    if (type === "darol_hokomeh") return createDarolHokomehMesh(THREE, level, isPreview, tilesW || 16, tilesD || 16, skipFlagAnim);
    if (type === "house") return createMudHouseMesh(THREE, level, isPreview, tilesW || 2, tilesD || 2);
    if (type === "noble_house") return createNobleHouseMesh(THREE, level, isPreview, tilesW || 4, tilesD || 2);
    if (type === "road_small") return createRoadMesh(THREE, "road_small", isPreview, 1, 1);
    if (type === "road_big") return createRoadMesh(THREE, "road_big", isPreview, 6, 6);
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

      const mesh = createBuildingMeshByType(THREE_LIB, type, level, false, null, null, true);
      if (mesh) offScene.add(mesh);

      const offCam = new THREE_LIB.PerspectiveCamera(40, 220 / 160, 5, 5000);
      if (type === "darol_hokomeh") { offCam.position.set(500, 460, 580); offCam.lookAt(0, 48, 0); }
      else if (type === "noble_house") { offCam.position.set(135, 110, 150); offCam.lookAt(0, 18, 0); }
      else if (type === "road_big") { offCam.position.set(180, 190, 200); offCam.lookAt(0, 0, 0); }
      else if (type === "road_small") { offCam.position.set(42, 46, 48); offCam.lookAt(0, 0, 0); }
      else { offCam.position.set(82, 74, 96); offCam.lookAt(0, 14, 0); }

      offRenderer.render(offScene, offCam);
      const url = offRenderer.domElement.toDataURL("image/png");
      offRenderer.dispose();
      previewImageCache[key] = url;
      return url;
    } catch (e) { return ""; }
  }

  function loadSavedPlacedBuildings() { try { const l = JSON.parse(localStorage.getItem("abadino_placed_buildings_v1") || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function savePlacedBuildingsList(list) { try { localStorage.setItem("abadino_placed_buildings_v1", JSON.stringify(list)); } catch (e) {} }

  function clearAllPlacedMeshes() {
    if (scene) placedMeshes.forEach(m => scene.remove(m));
    placedMeshes = []; animatedFlags = []; activeWorkSites = [];
  }

  function spawnBuildingInScene(b) {
    if (!scene || !THREE_LIB || !b) return;
    const mesh = createBuildingMeshByType(THREE_LIB, b.type, b.level || 1, false, b.tilesW, b.tilesD, false);
    if (!mesh) return;
    mesh.position.set(b.x, getTerrainHeightSafe(b.x, b.z), b.z);
    const body = mesh.getObjectByName("buildingBody");
    if (body) body.rotation.y = b.rotY || 0;
    mesh.userData = { buildingId: b.id, buildingType: b.type };

    if (!isRoadType(b.type) && b.buildEndAt && b.buildEndAt > Date.now()) {
      const halfSpan = ((b.tilesW || 2) * GRID_SIZE) * 0.5;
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
    list[idx].workMode = "upgrade"; list[idx].targetLevel = targetLevel;
    list[idx].buildStartAt = now; list[idx].buildEndAt = now + durationSec * 1000;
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
    delete b.workMode; delete b.targetLevel; delete b.buildStartAt; delete b.buildEndAt;
    savePlacedBuildingsList(list);
    restorePlacedBuildings();
    window.ABADINO_VILLAGE_HUD?.onBuildingWorkFinished?.(b);
    return b;
  }

  function removeBuildingById(buildingId) {
    savePlacedBuildingsList(loadSavedPlacedBuildings().filter(b => b.id !== buildingId));
    restorePlacedBuildings();
    return true;
  }

  function startMovingExistingBuilding(bld) {
    if (!bld || bld.type === "darol_hokomeh") return false;
    removeBuildingById(bld.id);
    return startBuildingPlacement({
      type: bld.type, name: bld.name, tilesW: bld.tilesW || 2, tilesD: bld.tilesD || 2,
      level: bld.level || 1, rotY: bld.rotY || 0, isRelocating: true, originalId: bld.id,
      serviceRadius: bld.serviceRadius || 0
    });
  }

  function updatePlacementPreviewPos(rawX, rawZ) {
    if (!placementState || !placementState.mesh) return;
    const snappedX = placementState.isFixed ? DAROL_FIXED_X : snapForTiles(Math.max(unlockedMinX + 450, Math.min(unlockedMaxX - 450, rawX)), placementState.tilesW);
    const snappedZ = placementState.isFixed ? DAROL_FIXED_Z : snapForTiles(Math.max(PAN_MIN_Z + 450, Math.min(PAN_MAX_Z - 450, rawZ)), placementState.tilesD);
    const valid = placementState.isFixed ? true : isPointBuildableSafe(snappedX, snappedZ, placementState.tilesW, placementState.tilesD, null);

    placementState.x = snappedX; placementState.z = snappedZ; placementState.valid = valid;
    placementState.mesh.position.set(snappedX, getTerrainHeightSafe(snappedX, snappedZ), snappedZ);

    if (placementState.def.serviceRadius) showServiceRadiusOverlay(snappedX, snappedZ, placementState.def.serviceRadius);

    const tintHex = valid ? 0x22c55e : 0xef4444;
    (placementState.mesh.userData.previewMats || []).forEach(m => {
      m.emissive.setHex(tintHex); m.emissiveIntensity = valid ? 0.35 : 0.72; m.opacity = 0.76;
    });
  }

  function nudgePlacement(dxCells, dzCells) {
    if (!placementState || placementState.isFixed) return;
    const step = placementState.def.type === "road_big" ? 6 : 1;
    updatePlacementPreviewPos(placementState.x + dxCells * GRID_SIZE * step, placementState.z + dzCells * GRID_SIZE * step);
    desiredTargetX = placementState.x; desiredTargetZ = placementState.z;
  }

  function rotatePlacement() {
    if (!placementState || placementState.isFixed || !placementState.mesh) return;
    placementState.rotY = ((placementState.rotY || 0) + Math.PI * 0.5) % (Math.PI * 2);
    const body = placementState.mesh.getObjectByName("buildingBody");
    if (body) body.rotation.y = placementState.rotY;
    const tmp = placementState.tilesW; placementState.tilesW = placementState.tilesD; placementState.tilesD = tmp;
    updatePlacementPreviewPos(placementState.x, placementState.z);
  }

  function setRoadStartPoint() {
    if (!placementState || !placementState.isRoad) return null;
    placementState.roadStart = { x: placementState.x, z: placementState.z };
    return placementState.roadStart;
  }

  function confirmRoadLine() {
    if (!placementState || !placementState.isRoad || !placementState.roadStart) return { ok: false, reason: "ابتدا نقطه مبدا را ثبت کنید" };
    const { def, tilesW, tilesD, roadStart, x: endX, z: endZ } = placementState;
    const step = def.type === "road_big" ? GRID_SIZE * 6 : GRID_SIZE;
    const list = loadSavedPlacedBuildings();
    let placedCount = 0;

    const tryPlaceAt = (px, pz) => {
      const sx = snapForTiles(px, tilesW), sz = snapForTiles(pz, tilesD);
      if (!isPointBuildableSafe(sx, sz, tilesW, tilesD, null)) return;
      list.push({ id: "rd_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6), type: def.type, name: def.name, level: 1, tilesW, tilesD, rotY: 0, x: sx, z: sz });
      placedCount++;
    };

    const dirX = endX >= roadStart.x ? 1 : -1;
    for (let cx = roadStart.x; dirX > 0 ? cx <= endX : cx >= endX; cx += dirX * step) tryPlaceAt(cx, roadStart.z);
    const dirZ = endZ >= roadStart.z ? 1 : -1;
    for (let cz = roadStart.z; dirZ > 0 ? cz <= endZ : cz >= endZ; cz += dirZ * step) tryPlaceAt(endX, cz);

    placementState.roadStart = null;
    if (placedCount > 0) { savePlacedBuildingsList(list); restorePlacedBuildings(); return { ok: true, count: placedCount }; }
    return { ok: false, reason: "هیچ قطعه راه جدیدی در این مسیر قابل ساخت نبود (یا سنگی سر راه بود)" };
  }

  function startBuildingPlacement(buildingDef, onConfirm, onCancel) {
    if (!scene || !THREE_LIB) return false;
    cancelBuildingPlacement();
    const isDarol = buildingDef.type === "darol_hokomeh";
    const isRoad = isRoadType(buildingDef.type);
    const tw = buildingDef.tilesW || (isDarol ? 16 : (buildingDef.type === "noble_house" ? 4 : (buildingDef.type === "road_big" ? 6 : (isRoad ? 1 : 2))));
    const td = buildingDef.tilesD || (isDarol ? 16 : (buildingDef.type === "road_big" ? 6 : (isRoad ? 1 : 2)));
    const isFixed = Boolean(buildingDef.fixedPosition || isDarol);
    const mesh = createBuildingMeshByType(THREE_LIB, buildingDef.type, buildingDef.level || 1, true, tw, td, false);
    if (!mesh) return false;
    scene.add(mesh);

    const startX = isFixed ? DAROL_FIXED_X : snapForTiles(Math.abs(targetX) < 4000 ? targetX : 360, tw);
    const startZ = isFixed ? DAROL_FIXED_Z : snapForTiles(-(MAIN_ROAD_HALF_W + td * GRID_SIZE * 0.5), td);
    desiredTargetX = startX; desiredTargetZ = startZ;
    targetCamDist = Math.min(targetCamDist, isFixed ? 1550 : (isRoad ? 760 : 680));

    placementState = { def: buildingDef, isFixed, isRoad, roadStart: null, tilesW: tw, tilesD: td, rotY: buildingDef.rotY || 0, mesh, x: startX, z: startZ, valid: true, onConfirm, onCancel };
    const body = mesh.getObjectByName("buildingBody");
    if (body) body.rotation.y = placementState.rotY;
    updatePlacementPreviewPos(startX, startZ);
    return true;
  }

  function confirmBuildingPlacement(durationSec = 15) {
    if (!placementState) return { ok: false, reason: "حالت جانمایی فعال نیست" };
    if (!placementState.valid) return { ok: false, reason: "این نقطه قابل ساخت نیست (روی سنگ، رودخانه یا سازه دیگری است)" };

    const { def, tilesW, tilesD, rotY, x, z, isRoad, onConfirm } = placementState;
    const now = Date.now(), isReloc = Boolean(def.isRelocating);
    const newBld = {
      id: isReloc && def.originalId ? def.originalId : ("bld_" + now + "_" + Math.random().toString(36).slice(2, 5)),
      type: def.type, name: def.name || "سازه",
      level: def.level || 1, tilesW, tilesD, rotY: rotY || 0, x, z, serviceRadius: def.serviceRadius || 0
    };
    if (!isReloc && !isRoad) { newBld.targetLevel = 1; newBld.workMode = "build"; newBld.buildStartAt = now; newBld.buildEndAt = now + durationSec * 1000; }

    const list = loadSavedPlacedBuildings(); list.push(newBld); savePlacedBuildingsList(list);
    restorePlacedBuildings();

    if (isRoad) {
      const step = def.type === "road_big" ? 6 : 1;
      nudgePlacement(0, -step);
      return { ok: true, building: newBld, continuousRoad: true };
    }

    hideServiceRadiusOverlay();
    scene.remove(placementState.mesh);
    placementState = null;
    if (typeof onConfirm === "function") onConfirm(newBld);
    return { ok: true, building: newBld, isRelocating: isReloc };
  }

  function cancelBuildingPlacement() {
    hideServiceRadiusOverlay();
    if (!placementState) return;
    if (scene && placementState.mesh) scene.remove(placementState.mesh);
    const cb = placementState.onCancel; placementState = null;
    if (typeof cb === "function") cb();
  }

  function raycastGroundPoint(clientX, clientY) {
    if (!camera || !THREE_LIB || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const raycaster = new THREE_LIB.Raycaster();
    raycaster.setFromCamera({ x: ((clientX - rect.left) / rect.width) * 2 - 1, y: -((clientY - rect.top) / rect.height) * 2 + 1 }, camera);
    const hit = new THREE_LIB.Vector3();
    return raycaster.ray.intersectPlane(new THREE_LIB.Plane(new THREE_LIB.Vector3(0, 1, 0), -currentLookY), hit) ? hit : null;
  }

  function pickPlacementArrowAt(clientX, clientY) {
    if (!placementState || placementState.isFixed || !placementState.mesh || !camera || !THREE_LIB || !canvas) return null;
    const arrowsGroup = placementState.mesh.getObjectByName("placementArrows");
    if (!arrowsGroup) return null;
    const rect = canvas.getBoundingClientRect();
    const raycaster = new THREE_LIB.Raycaster();
    raycaster.setFromCamera({ x: ((clientX - rect.left) / rect.width) * 2 - 1, y: -((clientY - rect.top) / rect.height) * 2 + 1 }, camera);
    const hits = raycaster.intersectObject(arrowsGroup, true);
    if (!hits.length) return null;
    let obj = hits[0].object;
    while (obj && (!obj.userData || !obj.userData.nudgeDir)) obj = obj.parent;
    return obj && obj.userData ? obj.userData.nudgeDir : null;
  }

  function pickPlacedBuildingAt(clientX, clientY) {
    if (!camera || !THREE_LIB || !canvas || !placedMeshes.length) return null;
    const rect = canvas.getBoundingClientRect();
    const raycaster = new THREE_LIB.Raycaster();
    raycaster.setFromCamera({ x: ((clientX - rect.left) / rect.width) * 2 - 1, y: -((clientY - rect.top) / rect.height) * 2 + 1 }, camera);
    const hits = raycaster.intersectObjects(placedMeshes, true);
    if (!hits.length) return null;
    let obj = hits[0].object;
    while (obj && (!obj.userData || !obj.userData.buildingId)) obj = obj.parent;
    return obj && obj.userData && obj.userData.buildingId ? (loadSavedPlacedBuildings().find(b => b.id === obj.userData.buildingId) || null) : null;
  }

  function isPointerOverPreviewBody(clientX, clientY) {
    if (!placementState || placementState.isFixed || !placementState.mesh || !camera || !THREE_LIB || !canvas) return false;
    const body = placementState.mesh.getObjectByName("buildingBody");
    if (!body) return false;
    const rect = canvas.getBoundingClientRect();
    const raycaster = new THREE_LIB.Raycaster();
    raycaster.setFromCamera({ x: ((clientX - rect.left) / rect.width) * 2 - 1, y: -((clientY - rect.top) / rect.height) * 2 + 1 }, camera);
    return raycaster.intersectObject(body, true).length > 0;
  }

  function pauseMenuBgm() { const bgm = document.getElementById("bgm-audio"); if (bgm && !bgm.paused) { bgmWasPlaying = true; bgm.pause(); } }
  function resumeMenuBgm() { const bgm = document.getElementById("bgm-audio"); if (bgm && bgmWasPlaying) { bgmWasPlaying = false; bgm.play().catch(() => {}); } }
  function getAmbientVolumeScale() { try { const s = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null"); if (s && s.muted) return 0; return Math.max(0, Math.min(1, ((s ? Number(s.masterVol) || 85 : 85) / 100) * ((s ? Number(s.sfxVol) || 80 : 80) / 100))); } catch (e) { return 0.75; } }
  function ensureRiverAudio() { if (!riverAudio) { riverAudio = new Audio("river.mp3"); riverAudio.loop = true; riverAudio.preload = "auto"; riverAudio.volume = 0; } if (!riverAudioUnlocked) riverAudio.play().then(() => { riverAudioUnlocked = true; }).catch(() => {}); }
  function stopRiverAudio() { if (riverAudio) { try { riverAudio.pause(); riverAudio.currentTime = 0; riverAudio.volume = 0; } catch (e) {} } riverAudioUnlocked = false; }

  function updateRiverAudio(dt) {
    const volScale = getAmbientVolumeScale();
    const distToWaterEdge = Math.max(0, Math.abs(targetZ - riverCenterZSafe(targetX)) - riverHalfWidthSafe(targetX));
    let targetVol = 0;
    if (distToWaterEdge < 4200 && camDist < 12000 && volScale > 0.001) targetVol = Math.max(0, Math.min(0.68, (1 - Math.min(1, distToWaterEdge / 4200)) * (1 - Math.min(1, Math.max(0, (camDist - 500) / 11500))) * volScale * 0.8));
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
      const bufferSize = ambCtx.sampleRate * 2, noiseBuf = ambCtx.createBuffer(1, bufferSize, ambCtx.sampleRate), data = noiseBuf.getChannelData(0);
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

  function stopAmbientAudio() { ambRunning = false; stopRiverAudio(); if (ambCtx) { try { ambCtx.close(); } catch (e) {} ambCtx = null; ambMasterGain = null; ambWindGain = null; ambWindFilter = null; riverSynthGain = null; } }
  function updateAmbientAudio(dt) { updateRiverAudio(dt); if (ambRunning && ambCtx && ambMasterGain) ambMasterGain.gain.value += (getAmbientVolumeScale() * 0.65 - ambMasterGain.gain.value) * Math.min(1, dt * 2.5); }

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
    compassBtn.id = "village-north-compass"; compassBtn.className = "map-ctrl-btn"; compassBtn.title = "شمال";
    compassBtn.style.cssText = "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:3px 0;line-height:1;";
    compassBtn.innerHTML = '<svg width="10" height="10" viewBox="0 0 24 24"><polygon points="12,2 20,20 12,15 4,20" fill="#f5b942"/></svg><span style="font-family:Vazirmatn,sans-serif;font-size:9px;font-weight:800;color:#fff6c4;">شمال</span>';
    zoomInBtn.parentElement.insertBefore(compassBtn, zoomInBtn);
  }

  function updateShadowFrustum() {
    if (!sunLight || isDragging) return;
    if (graphicsQuality === "low") { if (sunLight.castShadow) sunLight.castShadow = false; return; }
    const shouldCastShadow = camDist < (graphicsQuality === "high" ? 10000 : 7000);
    if (sunLight.castShadow !== shouldCastShadow) sunLight.castShadow = shouldCastShadow;
    if (shouldCastShadow) {
      const shadowHalf = Math.min(3200, Math.max(300, Math.round((camDist * 1.1) / 150) * 150));
      if (Math.abs(targetX - lastShadowCamX) > shadowHalf * 0.35 || Math.abs(targetZ - lastShadowCamZ) > shadowHalf * 0.35 || Math.abs(shadowHalf - lastShadowHalf) > 400) {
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
    const centerX = t ? t.VALLEY_CENTER_X : 0, centerZ = t ? t.VALLEY_CENTER_Z : 0, half = t ? t.VALLEY_HALF : 50000;

    renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobileDevice, powerPreference: "high-performance" });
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
    sunLight.shadow.mapSize.width = shadowRes; sunLight.shadow.mapSize.height = shadowRes;
    sunLight.shadow.camera.near = 100; sunLight.shadow.camera.far = 65000; sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    lightningLight = new THREE.DirectionalLight(0xdbeafe, 0);
    lightningLight.position.set(centerX, 18000, centerZ);
    scene.add(lightningLight);

    applyGraphicsQuality(graphicsQuality);
    if (t) t.buildScene(THREE, scene, renderer, habitableHalfSize);

    // تخت کردن کامل زمین دشت + ساخت راه اصلی ۶ کاشی هم‌سطح
    flattenTerrainMeshes();
    buildTiledMainRoad(THREE);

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

    restoreRocksInScene();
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
    for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) cloudPuffs.push({ nx: (c + 0.5) / 7 + (Math.random() - 0.5) * 0.08, ny: (r + 0.5) / 5 + (Math.random() - 0.5) * 0.08, rad: 185 + Math.random() * 95, speed: 0.82 + Math.random() * 0.4, bright: Math.random() > 0.45 });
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
        const ease = 1 - Math.pow(1 - cloudProgress, 3), off = (1 - ease) * diag * 0.65 * p.speed;
        cx += (cx < w * 0.5 ? -off : off); cy += (cy < h * 0.5 ? -off * 0.4 : off * 0.4); alpha = Math.min(0.99, ease * 1.2);
      } else {
        const ease = Math.pow(cloudProgress, 2.1), off = ease * diag * 0.88 * p.speed;
        cx += (cx < w * 0.5 ? -off : off); cy += (cy < h * 0.5 ? -off * 0.35 : off * 0.35); alpha = Math.max(0, 1 - ease * 1.05);
      }
      const r = p.rad * Math.max(w, h) / 560, grad = cloudCtx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
      grad.addColorStop(0, p.bright ? `rgba(255,252,245,${alpha})` : `rgba(240,234,222,${alpha})`);
      grad.addColorStop(0.6, `rgba(218,209,194,${alpha * 0.82})`); grad.addColorStop(1, "rgba(180,168,150,0)");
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

    const panSmooth = 1 - Math.exp(-15 * dt);
    targetX += (desiredTargetX - targetX) * panSmooth;
    targetZ += (desiredTargetZ - targetZ) * panSmooth;

    const smooth = 1 - Math.exp(-10.5 * dt);
    const maxDist = getDynamicMaxCamDist();
    targetCamDist = Math.max(MIN_CAM_DIST, Math.min(maxDist, targetCamDist));
    camDist += (targetCamDist - camDist) * smooth;
    userPitchOffset += (targetPitchOffset - userPitchOffset) * smooth;

    const desiredNear = Math.max(4, Math.min(4000, camDist * 0.025));
    if (Math.abs(desiredNear - lastCamNear) > lastCamNear * 0.25) {
      lastCamNear = desiredNear; camera.near = desiredNear; camera.far = Math.max(380000, camDist * 6.0); camera.updateProjectionMatrix();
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
    const nowSec = now * 0.001, nowMs = Date.now();

    if (renderer && scene && camera) {
      updateCamera(dt);
      updateGroundGrid(nowMs);
      updateShadowFrustum();
      updateAmbientAudio(dt);
      if (window.ABADINO_ECONOMY) window.ABADINO_ECONOMY.tick(dt);

      for (const f of animatedFlags) f.mesh.rotation.y = Math.sin(nowSec * 3.2 + f.phase) * 0.22;

      // انیمیشن کارگران ساخت‌وساز سازه‌ها
      let completedIds = [];
      for (const site of activeWorkSites) {
        const b = site.building;
        const total = Math.max(1000, (b.buildEndAt || 0) - (b.buildStartAt || 0));
        const pct = Math.min(1, Math.max(0, (nowMs - (b.buildStartAt || 0)) / total));
        if (b.workMode === "build" && site.bodyMesh) site.bodyMesh.scale.y = 0.22 + pct * 0.78;
        for (const w of site.workers) {
          const swing = Math.sin(nowSec * 8.5 + w.phase);
          w.armPivot.rotation.x = -0.6 + swing * 0.85;
          w.spark.visible = swing > 0.65;
        }
        if (nowMs >= b.buildEndAt) completedIds.push(site.buildingId);
      }
      if (completedIds.length) completedIds.forEach(id => finishBuildingWorkNow(id));

      // انیمیشن کارگران پاکسازی سنگ‌ها
      let clearedRockIds = [];
      for (const rw of activeRockWorks) {
        const swing = Math.sin(nowSec * 10 + rw.worker.phase);
        rw.worker.armPivot.rotation.x = -0.6 + swing * 0.9;
        rw.worker.spark.visible = swing > 0.6;
        if (nowMs >= rw.rock.clearEndAt) clearedRockIds.push(rw.rockId);
      }
      if (clearedRockIds.length) clearedRockIds.forEach(id => finishClearingRock(id));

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
    hideServiceRadiusOverlay();

    // اول بررسی لمس روی سنگ‌ها
    const rock = pickRockAt(clientX, clientY);
    if (rock && window.ABADINO_VILLAGE_HUD?.showRockClearCard) {
      window.ABADINO_VILLAGE_HUD.showRockClearCard(rock);
      return;
    }

    const bld = pickPlacedBuildingAt(clientX, clientY);
    if (bld) {
      if (bld.serviceRadius) showServiceRadiusOverlay(bld.x, bld.z, bld.serviceRadius);
      if (window.ABADINO_VILLAGE_HUD?.showBuildingInspectCard) window.ABADINO_VILLAGE_HUD.showBuildingInspectCard(bld);
    }
  }

  function bindControls() {
    window.addEventListener("resize", () => {
      if (renderer && camera) { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setPixelRatio(currentPixelRatio); renderer.setSize(window.innerWidth, window.innerHeight, false); }
      if (cloudCanvas) { cloudCanvas.width = window.innerWidth; cloudCanvas.height = window.innerHeight; }
    });

    canvas.addEventListener("mousedown", e => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio();
      pointerDownX = dragStartX = e.clientX; pointerDownY = dragStartY = e.clientY; panVelX = 0; panVelZ = 0;
      if (placementState && !placementState.isFixed) {
        const arrowDir = pickPlacementArrowAt(e.clientX, e.clientY);
        if (arrowDir) { nudgePlacement(arrowDir.dx, arrowDir.dz); isDragging = false; isDraggingBuilding = false; return; }
        if (isPointerOverPreviewBody(e.clientX, e.clientY)) { isDraggingBuilding = true; isDragging = false; return; }
      }
      isDragging = true; isDraggingBuilding = false;
    });

    window.addEventListener("mousemove", e => {
      if (isDraggingBuilding && placementState && !placementState.isFixed) { const hit = raycastGroundPoint(e.clientX, e.clientY); if (hit) updatePlacementPreviewPos(hit.x, hit.z); return; }
      if (!isDragging) return;
      const panSpeed = camDist * 0.0016;
      const dx = -(e.clientX - dragStartX) * panSpeed, dz = -(e.clientY - dragStartY) * panSpeed * 1.25;
      desiredTargetX = Math.max(unlockedMinX, Math.min(unlockedMaxX, desiredTargetX + dx));
      desiredTargetZ = Math.max(PAN_MIN_Z, Math.min(PAN_MAX_Z, desiredTargetZ + dz));
      panVelX = dx * 18; panVelZ = dz * 18; dragStartX = e.clientX; dragStartY = e.clientY;
    });

    window.addEventListener("mouseup", e => {
      if (isDragging && Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY) < 10) handleCanvasTap(e.clientX, e.clientY);
      isDragging = false; isDraggingBuilding = false;
    });

    canvas.addEventListener("wheel", e => {
      e.preventDefault(); if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio();
      targetCamDist = Math.max(MIN_CAM_DIST, Math.min(getDynamicMaxCamDist(), targetCamDist * (e.deltaY > 0 ? 1.24 : 0.78)));
    }, { passive: false });

    canvas.addEventListener("touchstart", e => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio();
      if (e.touches.length === 1) {
        twoFingerMode = null; panVelX = 0; panVelZ = 0;
        pointerDownX = dragStartX = e.touches[0].clientX; pointerDownY = dragStartY = e.touches[0].clientY;
        if (placementState && !placementState.isFixed) {
          const arrowDir = pickPlacementArrowAt(dragStartX, dragStartY);
          if (arrowDir) { nudgePlacement(arrowDir.dx, arrowDir.dz); isDragging = false; isDraggingBuilding = false; return; }
          if (isPointerOverPreviewBody(dragStartX, dragStartY)) { isDraggingBuilding = true; isDragging = false; return; }
        }
        isDragging = true; isDraggingBuilding = false;
      } else if (e.touches.length === 2) {
        isDragging = false; isDraggingBuilding = false; twoFingerMode = null; panVelX = 0; panVelZ = 0;
        pinchStartDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        pinchStartCamDist = targetCamDist; twoFingerStartY0 = e.touches[0].clientY; twoFingerStartY1 = e.touches[1].clientY;
        twoFingerPrevCenterY = (twoFingerStartY0 + twoFingerStartY1) * 0.5;
      }
    }, { passive: true });

    canvas.addEventListener("touchmove", e => {
      if (e.touches.length === 1 && isDraggingBuilding && placementState && !placementState.isFixed) { const hit = raycastGroundPoint(e.touches[0].clientX, e.touches[0].clientY); if (hit) updatePlacementPreviewPos(hit.x, hit.z); }
      else if (e.touches.length === 1 && isDragging) {
        const panSpeed = camDist * 0.00175;
        const dx = -(e.touches[0].clientX - dragStartX) * panSpeed, dz = -(e.touches[0].clientY - dragStartY) * panSpeed * 1.25;
        desiredTargetX = Math.max(unlockedMinX, Math.min(unlockedMaxX, desiredTargetX + dx));
        desiredTargetZ = Math.max(PAN_MIN_Z, Math.min(PAN_MAX_Z, desiredTargetZ + dz));
        panVelX = dx * 20; panVelZ = dz * 20; dragStartX = e.touches[0].clientX; dragStartY = e.touches[0].clientY;
      } else if (e.touches.length === 2 && pinchStartDist > 0) {
        const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        const y0 = e.touches[0].clientY, y1 = e.touches[1].clientY, centerY = (y0 + y1) * 0.5;
        if (!twoFingerMode) {
          const distDelta = Math.abs(dist - pinchStartDist), dy0 = y0 - twoFingerStartY0, dy1 = y1 - twoFingerStartY1, avgVert = Math.abs((dy0 + dy1) * 0.5);
          if ((dy0 * dy1 > 0) && Math.abs(dy0) > 10 && Math.abs(dy1) > 10 && avgVert > distDelta * 1.45 && avgVert > 16) { twoFingerMode = "tilt"; twoFingerPrevCenterY = centerY; }
          else if (distDelta > 12) twoFingerMode = "zoom";
        }
        if (twoFingerMode === "zoom") targetCamDist = Math.max(MIN_CAM_DIST, Math.min(getDynamicMaxCamDist(), pinchStartCamDist * (pinchStartDist / Math.max(10, dist))));
        else if (twoFingerMode === "tilt") { targetPitchOffset = Math.max(-0.55, Math.min(0, targetPitchOffset + (centerY - twoFingerPrevCenterY) * 0.0024)); twoFingerPrevCenterY = centerY; }
      }
    }, { passive: true });

    canvas.addEventListener("touchend", e => {
      if (isDragging && e.changedTouches && e.changedTouches.length === 1) { const t = e.changedTouches[0]; if (Math.hypot(t.clientX - pointerDownX, t.clientY - pointerDownY) < 14) handleCanvasTap(t.clientX, t.clientY); }
      isDragging = false; isDraggingBuilding = false; pinchStartDist = 0; twoFingerMode = null;
    });

    document.getElementById("btn-village-zoom-in").addEventListener("click", () => { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio(); targetCamDist = Math.max(MIN_CAM_DIST, targetCamDist * 0.64); });
    document.getElementById("btn-village-zoom-out").addEventListener("click", () => { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio(); targetCamDist = Math.min(getDynamicMaxCamDist(), targetCamDist * 1.55); });
    document.getElementById("btn-village-center").addEventListener("click", () => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio();
      const t = getTerrain(); desiredTargetX = t ? t.VALLEY_CENTER_X : 0; desiredTargetZ = t ? t.VALLEY_CENTER_Z : 0;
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
    startBuildingPlacement, confirmBuildingPlacement, cancelBuildingPlacement,
    nudgePlacement, rotatePlacement, startMovingExistingBuilding,
    setRoadStartPoint, confirmRoadLine, isBuildingConnectedToRoad,
    startClearingRock,
    showServiceRadiusOverlay, hideServiceRadiusOverlay,
    startBuildingUpgrade, finishBuildingWorkNow, removeBuildingById, getBuildingPreviewImage,
    setVillageBuiltRadius(r) { villageBuiltRadius = Math.max(0, Number(r) || 0); },
    getHabitableHalfSize() { return habitableHalfSize; },
    setHabitableHalfSize(r) { habitableHalfSize = Math.max(2000, Math.min(47000, Number(r) || 4500)); },
    getHabitableRadius() { return habitableHalfSize; },
    setHabitableRadius(r) { this.setHabitableHalfSize(r); },
    expandTerritory(side, amount = 25000) { if (side === "left") unlockedMinX = Math.max(-90000, unlockedMinX - amount); else if (side === "right") unlockedMaxX = Math.min(90000, unlockedMaxX + amount); },
    isPointBuildable: isPointBuildableSafe,
    registerBuilding(id, type, x, z) { const idx = villageBuildings.findIndex(b => b.id === id); const item = { id, type, x, z }; if (idx >= 0) villageBuildings[idx] = item; else villageBuildings.push(item); },
    setBuildings(list) {
      villageBuildings = Array.isArray(list) ? list.slice() : [];
      if (villageBuildings.length === 0) {
        savePlacedBuildingsList([]);
        clearAllPlacedMeshes();
        try { localStorage.removeItem("abadino_rocks_v1"); } catch (e) {}
        restoreRocksInScene();
      }
    },
    playCaravanSound() { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.playCaravan(); },
    setLocation(lat, lon) { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.setLocation(lat, lon); },
    openWithClouds(data, worldAbadisList, onSwitchScreen) {
      playerData = data || {};
      pauseMenuBgm(); ensureAmbientAudio();
      if (window.ABADINO_ECONOMY) window.ABADINO_ECONOMY.loadForPlayer(playerData);
      if (window.ABADINO_VILLAGE_HUD && window.ABADINO_VILLAGE_HUD.init) window.ABADINO_VILLAGE_HUD.init({ playerData, onBackToWorld: () => { if (api && api.onBackToWorld) api.onBackToWorld(); } });
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.resolvePlayerLocation(playerData);

      const t = getTerrain();
      targetX = desiredTargetX = t ? t.VALLEY_CENTER_X : 0; targetZ = desiredTargetZ = t ? t.VALLEY_CENTER_Z : 0;
      panVelX = 0; panVelZ = 0; currentLookY = 0;
      const startMaxDist = getDynamicMaxCamDist();
      camDist = startMaxDist; targetCamDist = startMaxDist; userPitchOffset = 0; targetPitchOffset = 0;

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
              camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
              applyGraphicsQuality(readSavedGraphicsQuality());
              const fittedMaxDist = getDynamicMaxCamDist(); camDist = fittedMaxDist; targetCamDist = fittedMaxDist;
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
