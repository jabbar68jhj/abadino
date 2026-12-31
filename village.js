/* =========================================================
   آبادینو | موتور اصلی صحنه سه‌بعدی، دوربین ۳۶۰ درجه، مزرعه دلخواه، خرمنگاه و بهینه‌سازی موبایل (village.js)
   - ساخت مزرعه با ابعاد دلخواه (مربع/مستطیل) با پیش‌نمایش زنده چهارضلع سبز/قرمز
   - چرخه زنده کشاورزی (۷ مرحله رشد، درو، بافه و خرمن‌کوبی در خرمنگاه) + خودکارسازی با نیروهای استخدام‌شده
   - پشتیبانی کامل از ۵ سازه جدید (سرای بناها، داروغه‌خانه، قلعه آبادی، کاروانسرا و چاپارخانه) + صوت کاروان‌ها
   - حفظ مکان دوربین هنگام انتخاب سازه (عدم پرش دوربین به نقطه دیگر) + رفع باگ اتصال آب و راه مزرعه
   - فعال‌سازی جوی آبیاری دور مزرعه با یک کلیک + قفل چرخش ۳۶۰ درجه دوربین در دورترین زوم
   ========================================================= */

window.ABADINO_VILLAGE = (() => {
  let api = null, playerData = null, canvas = null, animId = null;
  let THREE_LIB = null, renderer = null, scene = null, camera = null, sunLight = null, hemiLight = null, lightningLight = null, isSceneBuilt = false;

  const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
  let graphicsQuality = "balanced", currentPixelRatio = isMobileDevice ? 1.0 : 1.5;

  const SESSION_STORAGE_KEY = "abadino_village_active_session_v1";

  const GRID_SIZE = 36, MAIN_ROAD_HALF_W = 108;
  const PLAZA_RADIUS = 16 * GRID_SIZE; // 576
  const PLAZA_RING_OUTER_R = PLAZA_RADIUS + 3 * GRID_SIZE; // 684
  const PLAZA_FIXED_X = 0, PLAZA_FIXED_Z = 0;
  const DAROL_FIXED_X = 0, DAROL_FIXED_Z = -(PLAZA_RING_OUTER_R + 10 * GRID_SIZE); // -1044
  const MOSQUE_FIXED_X = 0, MOSQUE_FIXED_Z = +(PLAZA_RING_OUTER_R + 10 * GRID_SIZE); // +1044

  const DEFAULT_TILE_SIZES = {
    central_plaza: [32, 32],
    small_plaza: [8, 8],
    darol_hokomeh: [20, 20],
    mosque: [20, 20],
    noble_house: [4, 4],
    house: [3, 3],
    ab_anbar: [3, 3],
    warehouse: [3, 3],
    qanat_mother_well: [3, 3],
    qanat_outlet: [1, 1],
    qanat_channel: [1, 1],
    windcatcher: [1, 1],
    threshing_floor: [2, 2],
    farm: [2, 2],
    farm_road: [1, 1],
    farm_irrigation: [1, 1],
    road_big: [6, 6],
    road_small: [1, 1],
    water_channel: [1, 1],
    road_delete: [1, 1],
    builders_hall: [3, 3],
    darugheh: [6, 6],
    fortress: [8, 8],
    caravanserai: [8, 8],
    chapar: [5, 5],
    bathhouse: [4, 4],
    windmill: [3, 3],
    watermill: [3, 3],
    pigeon_tower: [2, 2],
    livestock_pen: [4, 4],
    stable: [4, 3],
    hay_barn: [3, 3],
    granary: [3, 3],
    bazaar: [6, 3],
    blacksmith: [3, 3],
    bakery: [3, 3],
    zurkhaneh: [4, 4],
    maktab: [3, 3],
    chaykhaneh: [3, 3],
    hosseiniyeh: [5, 5],
    saqakhaneh: [1, 1],
    coop: [2, 3],
    woodcutter: [3, 3],
    fishery: [3, 3],
    brickworks: [3, 3],
    stone_quarry: [4, 4],
    tileworks: [3, 3],
    weaving_workshop: [3, 3],
    silk_farm: [3, 3],
    silk_reeling: [3, 3],
    dyehouse: [3, 3],
    rosewater_workshop: [3, 3],
    carpet_workshop: [4, 3],
    handicrafts_workshop: [3, 3],
    souvenir_workshop: [3, 3],
    coppersmith: [3, 3],
    pottery: [3, 3],
    stone_paving: [1, 1],
    city_wall: [2, 2],
    city_gate: [14, 2],
    watchtower: [2, 2],
    decor_tree: [1, 1],
    decor_flowerbed: [1, 1],
    decor_bench: [1, 1],
    decor_fountain: [1, 1],
    decor_lamp: [1, 1],
    kababi: [3, 3],
    yakhchal: [5, 5],
    small_mosque: [5, 5],
    darolshafa: [5, 5],
    pharmacy: [4, 3],
    library: [5, 3],
    observatory: [4, 4],
    dokan: [2, 2],
    timcheh: [5, 5],
    mint: [6, 5],
    treasury_house: [4, 4],
    divan_house: [4, 4],
    court_house: [4, 4],
    tax_office: [3, 3],
    post_office: [3, 3],
    gov_guesthouse: [5, 4],
    cemetery: [14, 14],
    ghassalkhaneh: [3, 3],
    felt_workshop: [3, 3],
    woodturning: [3, 3],
    saddlery: [3, 3],
    basketry: [3, 3],
    tannery: [3, 3],
    soap_workshop: [3, 3],
    candle_workshop: [3, 3],
    lime_kiln: [3, 3],
    harness_workshop: [3, 3],
    royal_menagerie: [6, 6],
    persian_garden: [6, 6],
    pleasure_garden: [5, 5],
    wrestling_arena: [5, 5],
    horse_racing: [10, 6],
    naqqalkhaneh: [4, 4]
  };

  function getDefaultTiles(type) { return DEFAULT_TILE_SIZES[type] || [1, 1]; }

  let habitableHalfSize = 4500, villageBuiltRadius = 0;
  let unlockedMinX = -50000, unlockedMaxX = 50000;
  const PAN_MIN_Z = -48000, PAN_MAX_Z = 56000;

  let targetX = 0, targetZ = 0, desiredTargetX = 0, desiredTargetZ = 0, panVelX = 0, panVelZ = 0;
  let currentLookY = 0, camDist = 180000, targetCamDist = 180000;
  const MIN_CAM_DIST = 95;
  let userPitchOffset = 0, targetPitchOffset = 0, lastCamNear = 3;
  let camYaw = 0, targetCamYaw = 0;
  let cinematicState = null;

  let isDragging = false, isRightRotating = false, isDraggingBuilding = false;
  let dragStartX = 0, dragStartY = 0, pointerDownX = 0, pointerDownY = 0;
  let lastPanMoveTime = 0, smoothVelX = 0, smoothVelZ = 0;
  let twoFingerMode = null, pinchStartDist = 0, pinchStartCamDist = 180000;
  let twoFingerStartY0 = 0, twoFingerStartY1 = 0, twoFingerPrevCenterY = 0;
  let twoFingerStartAngle = 0, twoFingerStartYaw = 0;
  let lastShadowCamX = 999999, lastShadowCamZ = 999999, lastShadowHalf = -1;

  let villageBuildings = [], placedMeshes = [], nonRoadMeshes = [], animatedFlags = [], activeWorkSites = [], currentRainIntensity = 0;
  const placedMeshMap = new Map();
  let _roadsInstancedDirty = false, _instancedBuildingsDirty = false;
  let placementState = null, serviceRadiusMesh = null, coverageOverlayGroup = null, linePreviewGroup = null;
  let globalCoverageMode = { active: false, filter: "all" };
  let lastRoadPos = null, lastRoadDirX = 0, lastRoadDirZ = -1;

  let ambCtx = null, ambMasterGain = null, ambWindGain = null, ambWindFilter = null, riverSynthGain = null, ambRunning = false;
  let riverAudio = null, riverAudioUnlocked = false;
  let isPageHidden = false, bgmPausedByHide = false, isVillageOpen = false, isModalPaused = false;
  let cloudCanvas = null, cloudCtx = null, cloudActive = false, cloudPhase = "in", cloudProgress = 0, cloudPuffs = [];
  let onCloudsCoveredCallback = null, onCloudsClearedCallback = null;
  let _cachedBuildings = null;

  let cachedSettingsObj = null, lastSettingsReadMs = 0;
  let cachedCompassArrowEl = null;
  let lastSessionSaveMs = 0, lastSavedCamSig = "";
  let frameCounter = 0;
  let farmTickAccum = 0, ecoTickAccum = 0;
  let _fpsFrames = 0, _fpsLastMs = 0, _fpsLowStreak = 0, _fpsHighStreak = 0, _autoLowQuality = false;
  let _basePixelRatio = currentPixelRatio, _dynScaleIdx = 0;
  const _DYN_SCALES = [1.0, 0.85, 0.72];
  let _perfHudVisible = false, _perfTapCount = 0, _perfTapResetMs = 0;
  let _perfHudEl = null, _perfHudExpanded = true, _perfHudFrames = 0, _perfHudLastMs = 0;
  let _lastSpikeText = "", _lastSpikeMs = 0;
  let sharedRaycaster = null, sharedNdcVec = null, sharedGroundPlane = null, sharedHitVec = null;
  let sharedFoothillSkirtMat = null, sharedStoneSkirtMat = null;
  let sharedUnitBoxGeo = null, sharedGhostGreenMat = null, sharedGhostRedMat = null, sharedGhostGrayMat = null;
  let sharedBlobShadowGeo = null, sharedBlobShadowMat = null;

  const previewImageCache = new Map();
  const previewPendingQueue = [];
  let previewWorkerScheduled = false;
  let sharedPreviewRT = null, sharedPreviewCanvas = null, sharedPreviewCtx = null;

  function eng() { return window.ABADINO_VILLAGE_ENGINE || null; }
  function ext() { return window.ABADINO_STRUCTURES_EXT || null; }
  function ext2() { return window.ABADINO_STRUCTURES_EXT2 || null; }
  function ext3() { return window.ABADINO_STRUCTURES_EXT3 || null; }
  function farmMod() { return window.ABADINO_FARMING || null; }
  function wfMod() { return window.ABADINO_WORKFORCE || null; }
  function snapForTiles(v, t) { return eng() ? eng().snapForTiles(v, t) : Math.round(v / GRID_SIZE) * GRID_SIZE; }
  function isRoadType(type) { return eng() ? eng().isRoadType(type) : (type === "road_small" || type === "road_big"); }
  function isDeletableRoadType(type) { return isRoadType(type) || type === "farm_road" || type === "qanat_channel"; }
  function isLinearToolType(type) { return isRoadType(type) || type === "farm_road" || type === "water_channel" || type === "stone_paving" || type === "city_wall" || type === "qanat_channel" || type === "road_delete"; }
  function isAreaToolType(type) { return type === "farm"; }
  function getTerrain() { return window.ABADINO_TERRAIN || null; }
  function riverCenterZSafe(x) { const t = getTerrain(); return t ? t.riverCenterZ(x) : 50000; }
  function riverHalfWidthSafe(x) { const t = getTerrain(); return t && typeof t.riverHalfWidth === "function" ? t.riverHalfWidth(x) : 1100; }
  function squareDistSafe(x, z) { const t = getTerrain(); return t ? t.squareDistFromCenter(x, z) : Math.max(Math.abs(x), Math.abs(z)); }

  function isRotationLockedByZoom() {
    return camDist >= getDynamicMaxCamDist() * 0.88;
  }

  function getRiverBanksSafe(x) {
    const t = getTerrain();
    if (t && typeof t.getRiverNorthBankZ === "function" && typeof t.getRiverSouthBankZ === "function") {
      return { northZ: t.getRiverNorthBankZ(x), southZ: t.getRiverSouthBankZ(x) };
    }
    const rz = riverCenterZSafe(x), rw = riverHalfWidthSafe(x);
    return { northZ: rz - (rw * 1.6 + 60), southZ: rz + (rw + 60) };
  }

  function isRoadOverRiver(x, z, tilesD = 1) {
    const banks = getRiverBanksSafe(x);
    const hd = ((tilesD || 1) * GRID_SIZE) * 0.5;
    return (z + hd) > (banks.northZ + 8) && (z - hd) < (banks.southZ - 8);
  }

  function getCachedSettings() {
    const now = performance.now();
    if (cachedSettingsObj !== null && (now - lastSettingsReadMs) < 1200) return cachedSettingsObj;
    lastSettingsReadMs = now;
    try { cachedSettingsObj = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null") || {}; } catch (e) { cachedSettingsObj = {}; }
    return cachedSettingsObj;
  }

  function getTerrainHeightSafe(x, z) {
    const t = getTerrain();
    if (!t) return 0;
    const rawH = typeof t.getRenderedTerrainHeight === "function" ? t.getRenderedTerrainHeight(x, z) : t.getTerrainHeight(x, z, habitableHalfSize);
    const rz = riverCenterZSafe(x), rw = riverHalfWidthSafe(x);
    if (Math.abs(z - rz) < rw + 120) return rawH;
    const foothillStart = t.FOOTHILL_START_Z || -34000;
    if (!Number.isFinite(rawH)) return 0;
    if (z > foothillStart + 200 && Math.abs(rawH) < 1.5) return 0;
    return rawH;
  }

  function getPlacementTerrainInfo(x, z, tilesW = 1, tilesD = 1) {
    const t = getTerrain();
    const hw = ((tilesW || 1) * GRID_SIZE) * 0.5, hd = ((tilesD || 1) * GRID_SIZE) * 0.5;
    if (t && typeof t.getTerrainPlacementData === "function") return t.getTerrainPlacementData(x, z, hw, hd);
    const y = getTerrainHeightSafe(x, z);
    return { centerY: y, minY: y, maxY: y, avgY: y, slopeX: 0, slopeZ: 0, drop: 0, skirtHeight: 0 };
  }

  function applyTerrainElevationAndSkirt(mesh, x, z, tilesW, tilesD, isPreview = false) {
    if (!mesh || !THREE_LIB) return;
    const oldSkirt = mesh.getObjectByName("slopeFoundationSkirt");
    if (oldSkirt) { mesh.remove(oldSkirt); eng()?.disposeObject3D?.(oldSkirt); }
    if (mesh.userData && mesh.userData.isWaterBridge) {
      mesh.position.set(x, 0.15, z);
      return;
    }
    const info = getPlacementTerrainInfo(x, z, tilesW, tilesD);
    const foothillStart = getTerrain()?.FOOTHILL_START_Z || -34000;
    const isOnSlope = info.drop > 0.45 || z <= foothillStart + 250;
    mesh.position.set(x, isOnSlope ? (info.maxY + 0.55) : info.centerY, z);

    if (isOnSlope && info.skirtHeight > 0.6) {
      const w = (tilesW || 1) * GRID_SIZE + 2, d = (tilesD || 1) * GRID_SIZE + 2, h = info.skirtHeight + 1.5;
      let mat;
      if (isPreview) mat = new THREE_LIB.MeshStandardMaterial({ color: 0x7c5332, roughness: 0.94, transparent: true, opacity: 0.45 });
      else if (z <= foothillStart + 100) {
        if (!sharedFoothillSkirtMat) { sharedFoothillSkirtMat = new THREE_LIB.MeshStandardMaterial({ color: 0x754e2e, roughness: 0.95, metalness: 0.0 }); sharedFoothillSkirtMat.userData = { isShared: true }; }
        mat = sharedFoothillSkirtMat;
      } else {
        if (!sharedStoneSkirtMat) { sharedStoneSkirtMat = new THREE_LIB.MeshStandardMaterial({ color: 0x8e7c64, roughness: 0.92, metalness: 0.02 }); sharedStoneSkirtMat.userData = { isShared: true }; }
        mat = sharedStoneSkirtMat;
      }
      const skirt = new THREE_LIB.Mesh(new THREE_LIB.BoxGeometry(w, h, d), mat);
      skirt.name = "slopeFoundationSkirt";
      skirt.position.set(0, -h * 0.5 + 0.35, 0);
      if (!isPreview) skirt.receiveShadow = true;
      mesh.add(skirt);
    }
  }

  function isMotherWellZone(x, z) {
    const t = getTerrain();
    if (t && typeof t.isMotherWellZone === "function") return t.isMotherWellZone(x, z);
    return z <= -35200 && z >= -39600 && x >= unlockedMinX + 500 && x <= unlockedMaxX - 500;
  }

  function boxesTouchCoords(ax, az, awTiles, adTiles, bx, bz, bwTiles, bdTiles, tol = 10) {
    const aw = (awTiles * GRID_SIZE) * 0.5, ad = (adTiles * GRID_SIZE) * 0.5;
    const bw = (bwTiles * GRID_SIZE) * 0.5, bd = (bdTiles * GRID_SIZE) * 0.5;
    return Math.abs(ax - bx) <= (aw + bw + tol) && Math.abs(az - bz) <= (ad + bd + tol);
  }

  function findDeletableRoadAt(x, z, listInput = null) {
    const list = listInput || loadSavedPlacedBuildings();
    return list.find(b => {
      if (!isDeletableRoadType(b.type)) return false;
      const bw = ((b.tilesW || 1) * GRID_SIZE) * 0.5, bd = ((b.tilesD || 1) * GRID_SIZE) * 0.5;
      return Math.abs(x - b.x) <= bw + 2 && Math.abs(z - b.z) <= bd + 2;
    }) || null;
  }

  function findFarmAt(x, z, listInput = null) {
    const list = listInput || loadSavedPlacedBuildings();
    return list.find(b => {
      if (b.type !== "farm") return false;
      const bw = ((b.tilesW || 2) * GRID_SIZE) * 0.5, bd = ((b.tilesD || 2) * GRID_SIZE) * 0.5;
      return Math.abs(x - b.x) <= bw + 4 && Math.abs(z - b.z) <= bd + 4;
    }) || null;
  }

  function isOnMainRoadAt(x, z) {
    if (x < unlockedMinX + 200 || x > unlockedMaxX - 200 || Math.abs(z) > MAIN_ROAD_HALF_W + 8) return false;
    const list = loadSavedPlacedBuildings();
    if (list.some(b => b.type === "central_plaza") && Math.hypot(x, z) <= PLAZA_RING_OUTER_R - 6) return false;
    return true;
  }

  function findPlazaRingSegmentAt(x, z) {
    const list = loadSavedPlacedBuildings();
    if (!list.some(b => b.type === "central_plaza")) return -1;
    const dist = Math.hypot(x, z);
    if (dist < PLAZA_RADIUS - 16 || dist > PLAZA_RING_OUTER_R + 16) return -1;
    const segCount = eng()?.PLAZA_RING_SEGMENTS || 24;
    let ang = Math.atan2(-z, x);
    if (ang < 0) ang += Math.PI * 2;
    return Math.floor((ang / (Math.PI * 2)) * segCount) % segCount;
  }

  function saveSessionState(force = false) {
    if (!isVillageOpen) return;
    const now = performance.now();
    if (!force && (now - lastSessionSaveMs) < 4500) return;
    const camSig = `${Math.round(targetX)}_${Math.round(targetZ)}_${Math.round(camDist)}_${Math.round(camYaw * 100)}`;
    if (!force && camSig === lastSavedCamSig) return;
    lastSessionSaveMs = now;
    lastSavedCamSig = camSig;
    try {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({
        active: true, villageName: playerData?.villageName || "", playerData: playerData || null,
        targetX, targetZ, camDist, camYaw, userPitchOffset, savedAt: Date.now()
      }));
    } catch (e) {}
  }

  function getSavedSessionState() {
    try { localStorage.removeItem(SESSION_STORAGE_KEY); } catch (e) {}
    try {
      const raw = JSON.parse(sessionStorage.getItem(SESSION_STORAGE_KEY) || "null");
      if (raw && raw.active) return raw;
    } catch (e) {}
    return null;
  }

  function clearSessionState() {
    try { sessionStorage.removeItem(SESSION_STORAGE_KEY); } catch (e) {}
    try { localStorage.removeItem(SESSION_STORAGE_KEY); } catch (e) {}
  }

  function isPointBuildableSafe(x, z, tilesW = 2, tilesD = 2, ignoreId = null, forType = null) {
    const list = loadSavedPlacedBuildings();
    const foothillStart = getTerrain()?.FOOTHILL_START_Z || -34000;
    const foothillMaxZ = getTerrain()?.FOOTHILL_MAX_BUILD_Z || -41500;

    if (forType === "road_delete") {
      if (findDeletableRoadAt(x, z, list)) return true;
      if (findPlazaRingSegmentAt(x, z) >= 0 && (eng()?.getPlazaRingChannels?.().length || 0) > 0) return true;
      if (isOnMainRoadAt(x, z) && eng()?.getMainRoadBlockIndex && eng()?.getMainRoadChannels) {
        return eng().getMainRoadChannels().includes(eng().getMainRoadBlockIndex(x));
      }
      return false;
    }

    if (forType === "farm_irrigation") {
      const f = findFarmAt(x, z, list);
      if (!f || f.hasIrrigation) return false;
      return Boolean(ext()?.canIrrigateFarm?.(f, list)?.ok);
    }

    if (forType === "water_channel") {
      return eng()?.canPlaceWaterChannelAt ? eng().canPlaceWaterChannelAt(x, z, [], list).ok : false;
    }

    if (forType === "stone_paving") {
      return Boolean(list.find(b => isRoadType(b.type) && Math.abs(x - b.x) <= ((b.tilesW || 1) * GRID_SIZE) * 0.5 + 2 && Math.abs(z - b.z) <= ((b.tilesD || 1) * GRID_SIZE) * 0.5 + 2));
    }

    if (forType === "qanat_mother_well") {
      if (!isMotherWellZone(x, z)) return false;
      const hw = (tilesW * GRID_SIZE) * 0.5, hd = (tilesD * GRID_SIZE) * 0.5;
      for (const b of list) {
        if (ignoreId && b.id === ignoreId) continue;
        const bw = ((b.tilesW || 2) * GRID_SIZE) * 0.5, bd = ((b.tilesD || 2) * GRID_SIZE) * 0.5;
        if (Math.abs(x - b.x) < (hw + bw - 1.5) && Math.abs(z - b.z) < (hd + bd - 1.5)) return false;
      }
      return true;
    }

    if (forType === "qanat_channel") {
      if (z > foothillStart || z < foothillMaxZ || x < unlockedMinX + 400 || x > unlockedMaxX - 400) return false;
      const hw = (tilesW * GRID_SIZE) * 0.5, hd = (tilesD * GRID_SIZE) * 0.5;
      let touchesQanat = false;
      for (const b of list) {
        if (ignoreId && b.id === ignoreId) continue;
        const bw = ((b.tilesW || 1) * GRID_SIZE) * 0.5, bd = ((b.tilesD || 1) * GRID_SIZE) * 0.5;
        if (Math.abs(x - b.x) < (hw + bw - 1.5) && Math.abs(z - b.z) < (hd + bd - 1.5)) return false;
        if ((b.type === "qanat_mother_well" || b.type === "qanat_channel") && boxesTouchCoords(x, z, tilesW, tilesD, b.x, b.z, b.tilesW || 1, b.tilesD || 1, 12)) touchesQanat = true;
      }
      return touchesQanat;
    }

    if (forType === "qanat_outlet") {
      const hw = (tilesW * GRID_SIZE) * 0.5, hd = (tilesD * GRID_SIZE) * 0.5;
      if (z < foothillMaxZ || z > PAN_MAX_Z - 400 || x < unlockedMinX + 400 || x > unlockedMaxX - 400) return false;
      if (Math.abs(z) < MAIN_ROAD_HALF_W + hd - 0.5) return false;
      const banks = getRiverBanksSafe(x);
      if ((z + hd) > (banks.northZ + 18) && (z - hd) < (banks.southZ - 18)) return false;
      let touchesChannel = false;
      for (const b of list) {
        if (ignoreId && b.id === ignoreId) continue;
        const bw = ((b.tilesW || 1) * GRID_SIZE) * 0.5, bd = ((b.tilesD || 1) * GRID_SIZE) * 0.5;
        if (Math.abs(x - b.x) < (hw + bw - 1.5) && Math.abs(z - b.z) < (hd + bd - 1.5)) return false;
        if (b.type === "qanat_channel" && boxesTouchCoords(x, z, tilesW, tilesD, b.x, b.z, b.tilesW || 1, b.tilesD || 1, 16)) touchesChannel = true;
      }
      return touchesChannel;
    }

    if (forType === "stone_quarry") {
      // معدن سنگ فقط در اولین ردیف چسبیده به کوه (یک ردیف به عمق خود سازه بعد از مرز کوه)
      const hw = (tilesW * GRID_SIZE) * 0.5, hd = (tilesD * GRID_SIZE) * 0.5;
      if (x < unlockedMinX + 500 || x > unlockedMaxX - 500) return false;
      const rowTop = foothillMaxZ;
      const rowBottom = foothillMaxZ + (tilesD * GRID_SIZE) + 24;
      if ((z - hd) < rowTop - 28 || (z + hd) > rowBottom + 28) return false;
      for (const b of list) {
        if (ignoreId && b.id === ignoreId) continue;
        const bw = ((b.tilesW || 2) * GRID_SIZE) * 0.5, bd = ((b.tilesD || 2) * GRID_SIZE) * 0.5;
        if (Math.abs(x - b.x) < (hw + bw - 1.5) && Math.abs(z - b.z) < (hd + bd - 1.5)) return false;
      }
      return true;
    }

    if (forType === "watermill") {
      const banksWm = getRiverBanksSafe(x);
      const nearRiver = Math.abs(z - banksWm.northZ) < 260 || Math.abs(z - banksWm.southZ) < 260;
      const nearMainCh = Math.abs(z) <= MAIN_ROAD_HALF_W + ((tilesD * GRID_SIZE) * 0.5) + 48 &&
        Boolean(eng()?.getMainRoadBlockIndex && eng()?.getMainRoadChannels?.().includes(eng().getMainRoadBlockIndex(x)));
      const nearWaterStruct = list.some(b => {
        if (b.type === "qanat_outlet") return boxesTouchCoords(x, z, tilesW, tilesD, b.x, b.z, b.tilesW || 1, b.tilesD || 1, 72);
        if ((b.type === "road_small" || b.type === "road_big") && b.hasChannel) return boxesTouchCoords(x, z, tilesW, tilesD, b.x, b.z, b.tilesW || 1, b.tilesD || 1, 84);
        return false;
      });
      if (!nearRiver && !nearWaterStruct && !nearMainCh) return false;
    }

    if (forType === "farm_road") {
      if (!ext()?.isFarmRoadPositionValid?.(x, z, list)) return false;
    }

    const isRoad = isRoadType(forType) || forType === "farm_road";
    const halfW = (tilesW * GRID_SIZE) * 0.5, halfD = (tilesD * GRID_SIZE) * 0.5;
    const edgePadX = (forType === "city_gate" || forType === "city_wall") ? 120 : 400;
    if (x < unlockedMinX + edgePadX || x > unlockedMaxX - edgePadX || z < foothillMaxZ || z > PAN_MAX_Z - 400) return false;

    const banks = getRiverBanksSafe(x);

    if (forType === "woodcutter") {
      // هیزم‌شکن فقط در جنگل (سمت جنوب رودخانه)
      if ((z - halfD) < (banks.southZ + 36)) return false;
    } else if (forType === "fishery") {
      // کلبه صیادی فقط روی خشکی ساحل چسبیده به رودخانه (نه داخل آب)
      const inWater = (z + halfD) > (banks.northZ + 14) && (z - halfD) < (banks.southZ - 14);
      if (inWater) return false;
      const nearNorthBank = Math.abs((z + halfD) - banks.northZ) <= 150;
      const nearSouthBank = Math.abs((z - halfD) - banks.southZ) <= 150;
      if (!nearNorthBank && !nearSouthBank) return false;
    } else if (isRoadType(forType)) {
      // راه‌ها روی آب رودخانه هم مجازند و به‌صورت خودکار به پل چوبی مسطح تبدیل می‌شوند
    } else if (forType === "farm" || forType === "farm_road") {
      if ((z + halfD) > (banks.northZ + 22) && (z - halfD) < (banks.southZ - 22)) return false;
    } else {
      if ((z + halfD) > (banks.northZ - 30) && (z - halfD) < (banks.southZ + 30)) return false;
    }

    if (forType === "road_small") {
      if (getTerrainHeightSafe(x, z) > 760) return false;
    } else if (forType === "road_big") {
      if (z - halfD < foothillStart - 160 || getTerrainHeightSafe(x, z) > 160) return false;
    } else {
      if (z - halfD <= foothillStart + 40 || getTerrainHeightSafe(x, z) > 120) return false;
    }

    if (forType !== "city_gate" && Math.abs(z) < MAIN_ROAD_HALF_W + halfD - 0.5) return false;

    const hasPlaza = list.some(b => b.type === "central_plaza" && (!ignoreId || b.id !== ignoreId));
    if (hasPlaza) {
      const minR = isRoad ? (PLAZA_RING_OUTER_R - 14) : (PLAZA_RING_OUTER_R + Math.max(halfW, halfD) - 1.5);
      if (Math.hypot(x, z) < minR) return false;
    }

    const sGrid = getBuildSpatialGrid(list);
    const minCx = Math.floor((x - halfW) / _BUILD_GRID_CELL), maxCx = Math.floor((x + halfW) / _BUILD_GRID_CELL);
    const minCz = Math.floor((z - halfD) / _BUILD_GRID_CELL), maxCz = Math.floor((z + halfD) / _BUILD_GRID_CELL);
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const bkt = sGrid.get(cx + "_" + cz);
        if (!bkt) continue;
        for (let i = 0; i < bkt.length; i++) {
          const b = bkt[i];
          if (ignoreId && b.id === ignoreId) continue;
          if (forType === "small_plaza" && isRoadType(b.type)) continue;
          const bw = ((b.tilesW || 2) * GRID_SIZE) * 0.5, bd = ((b.tilesD || 2) * GRID_SIZE) * 0.5;
          if (Math.abs(x - b.x) < (halfW + bw - 1.5) && Math.abs(z - b.z) < (halfD + bd - 1.5)) return false;
        }
      }
    }
    return true;
  }

  function isBuildingConnectedToRoad(buildingId) {
    if (ext()?.isFarmConnectedToRoad) {
      const b = loadSavedPlacedBuildings().find(x => x.id === buildingId);
      if (b && b.type === "farm") return ext().isFarmConnectedToRoad(buildingId);
    }
    return eng() ? eng().isConnectedToMainRoad(buildingId) : false;
  }
  function hasBuildingWaterAccess(buildingId) {
    if (ext()?.canIrrigateFarm) {
      const b = loadSavedPlacedBuildings().find(x => x.id === buildingId);
      if (b && b.type === "farm") return Boolean(b.hasIrrigation && ext().canIrrigateFarm(b)?.ok);
    }
    return eng() ? eng().hasWaterAccess(buildingId) : false;
  }

  function readSavedGraphicsQuality() {
    try { const s = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null"); if (s && (s.graphicsQuality === "low" || s.graphicsQuality === "balanced" || s.graphicsQuality === "high")) return s.graphicsQuality; } catch (e) {}
    return "balanced";
  }

  function applyDynamicPixelRatio() {
    const minPR = isMobileDevice ? 0.65 : 0.75;
    currentPixelRatio = Math.max(minPR, Number((_basePixelRatio * _DYN_SCALES[_dynScaleIdx]).toFixed(2)));
    if (renderer) { renderer.setPixelRatio(currentPixelRatio); renderer.setSize(window.innerWidth, window.innerHeight, false); }
  }

  function applyGraphicsQuality(quality) {
    graphicsQuality = quality === "low" || quality === "high" ? quality : "balanced";
    const dpr = window.devicePixelRatio || 1;
    _basePixelRatio = graphicsQuality === "low" ? Math.min(dpr, isMobileDevice ? 0.75 : 1.0) : (graphicsQuality === "high" ? Math.min(dpr, isMobileDevice ? 1.0 : 1.5) : Math.min(dpr, isMobileDevice ? 0.9 : 1.3));
    _dynScaleIdx = 0;
    _fpsLowStreak = 0;
    _fpsHighStreak = 0;
    _autoLowQuality = false;
    applyDynamicPixelRatio();
    if (renderer) { renderer.shadowMap.enabled = !isMobileDevice && graphicsQuality !== "low"; }
    if (sunLight) sunLight.castShadow = !isMobileDevice && graphicsQuality !== "low" && camDist < (graphicsQuality === "high" ? 9000 : 6200);
  }

  function getDynamicMaxCamDist() {
    const halfSpan = Math.max(50000, (unlockedMaxX - unlockedMinX) * 0.5) + 8000;
    const aspect = camera ? camera.aspect : (window.innerWidth / Math.max(1, window.innerHeight));
    const tanHalfV = Math.tan((46 * Math.PI) / 360);
    return Math.min(340000, Math.max(155000, Math.max(halfSpan / tanHalfV, halfSpan / Math.max(0.22, tanHalfV * aspect)) * 1.04));
  }

  function clampTargetToZoomBounds() {
    const t = getTerrain(), cx = t ? t.VALLEY_CENTER_X : 0, cz = t ? t.VALLEY_CENTER_Z : 0, maxDist = getDynamicMaxCamDist();
    const outRatio = Math.min(1, Math.max(0, (camDist - 1200) / Math.max(1, maxDist - 1200)));
    if (outRatio >= 0.96) { desiredTargetX = cx; desiredTargetZ = cz; panVelX = 0; panVelZ = 0; return; }
    const freeRatioX = outRatio < 0.72 ? 1.0 : Math.min(1, Math.pow(1 - outRatio, 0.45) * 1.35);
    const freeRatio = Math.min(1, Math.pow(1 - outRatio, 0.55) * 1.15);
    desiredTargetX = Math.max(cx - Math.max(0, (cx - unlockedMinX) * 0.998 * freeRatioX), Math.min(cx + Math.max(0, (unlockedMaxX - cx) * 0.998 * freeRatioX), desiredTargetX));
    desiredTargetZ = Math.max(cz - Math.max(0, (cz - PAN_MIN_Z) * 0.97 * freeRatio), Math.min(cz + Math.max(0, (PAN_MAX_Z - cz) * 0.97 * freeRatio), desiredTargetZ));
  }

  function addRadiusCircleToGroup(parentGrp, x, z, radiusCells, colorHex = 0x38bdf8, yOffset = 3.2) {
    if (!parentGrp || !THREE_LIB || !radiusCells || radiusCells <= 0) return;
    const radius = radiusCells * GRID_SIZE;
    const grp = new THREE_LIB.Group();
    const fill = new THREE_LIB.Mesh(
      new THREE_LIB.CircleGeometry(radius, 44),
      new THREE_LIB.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.20, side: THREE_LIB.DoubleSide, depthWrite: false })
    );
    fill.rotation.x = -Math.PI * 0.5;
    const ring = new THREE_LIB.Mesh(
      new THREE_LIB.RingGeometry(Math.max(2, radius - 5), radius, 44),
      new THREE_LIB.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.80, side: THREE_LIB.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI * 0.5;
    grp.add(fill, ring);
    grp.position.set(x, getTerrainHeightSafe(x, z) + yOffset, z);
    parentGrp.add(grp);
  }

  function addFootprintHighlightToGroup(parentGrp, bld, colorHex = 0x22c55e, fillOpacity = 0.36) {
    if (!parentGrp || !THREE_LIB || !bld) return;
    const w = ((Number(bld.tilesW) || 2) * GRID_SIZE) + 12;
    const d = ((Number(bld.tilesD) || 2) * GRID_SIZE) + 12;
    const pad = new THREE_LIB.Mesh(
      new THREE_LIB.PlaneGeometry(w, d),
      new THREE_LIB.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: fillOpacity, side: THREE_LIB.DoubleSide, depthWrite: false })
    );
    pad.rotation.x = -Math.PI * 0.5;
    const borderThick = 6;
    const borderGrp = new THREE_LIB.Group();
    const bMat = new THREE_LIB.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.88, side: THREE_LIB.DoubleSide, depthWrite: false });
    const topB = new THREE_LIB.Mesh(new THREE_LIB.PlaneGeometry(w, borderThick), bMat);
    topB.rotation.x = -Math.PI * 0.5; topB.position.set(0, 0.2, -d * 0.5);
    const botB = new THREE_LIB.Mesh(new THREE_LIB.PlaneGeometry(w, borderThick), bMat);
    botB.rotation.x = -Math.PI * 0.5; botB.position.set(0, 0.2, d * 0.5);
    const lftB = new THREE_LIB.Mesh(new THREE_LIB.PlaneGeometry(borderThick, d), bMat);
    lftB.rotation.x = -Math.PI * 0.5; lftB.position.set(-w * 0.5, 0.2, 0);
    const rgtB = new THREE_LIB.Mesh(new THREE_LIB.PlaneGeometry(borderThick, d), bMat);
    rgtB.rotation.x = -Math.PI * 0.5; rgtB.position.set(w * 0.5, 0.2, 0);
    borderGrp.add(pad, topB, botB, lftB, rgtB);
    borderGrp.position.set(Number(bld.x) || 0, getTerrainHeightSafe(Number(bld.x) || 0, Number(bld.z) || 0) + 4.4, Number(bld.z) || 0);
    parentGrp.add(borderGrp);
  }

  function getServiceColorHexForType(type) {
    const eco = window.ABADINO_ECONOMY;
    const pDef = eco?.SERVICE_PROVIDERS?.[type];
    if (pDef && pDef.provides && pDef.provides.length) {
      const m = eco.NEED_META?.[pDef.provides[0]];
      if (m && typeof m.colorHex === "number") return m.colorHex;
    }
    return 0x38bdf8;
  }

  function showServiceRadiusOverlay(x, z, radiusCells, colorHex = 0x38bdf8) {
    hideServiceRadiusOverlay();
    if (!scene || !THREE_LIB || !radiusCells || radiusCells <= 0) return;
    const grp = new THREE_LIB.Group();
    addRadiusCircleToGroup(grp, x, z, radiusCells, colorHex, 3.2);
    scene.add(grp);
    serviceRadiusMesh = grp;
  }

  function hideServiceRadiusOverlay() {
    if (serviceRadiusMesh && scene) { scene.remove(serviceRadiusMesh); eng()?.disposeObject3D?.(serviceRadiusMesh); }
    serviceRadiusMesh = null;
  }

  function hideCoverageOverlay(clearGlobal = true) {
    hideServiceRadiusOverlay();
    if (coverageOverlayGroup && scene) { scene.remove(coverageOverlayGroup); eng()?.disposeObject3D?.(coverageOverlayGroup); }
    coverageOverlayGroup = null;
    if (clearGlobal) globalCoverageMode = { active: false, filter: "all" };
  }

  // ۱۵.۹ (حالت ۱) — کلیک روی سازه‌ی نیازمند: دایره‌های تأمین‌کننده‌های نزدیک + هایلایت سبز/قرمز
  function showNeedsCoverageForBuilding(buildingId) {
    hideCoverageOverlay(true);
    if (!scene || !THREE_LIB) return false;
    const list = loadSavedPlacedBuildings();
    const bld = list.find(x => x.id === buildingId);
    const eco = window.ABADINO_ECONOMY;
    if (!bld || !eco?.getRelevantProvidersForBuilding) return false;

    const grp = new THREE_LIB.Group();
    const rels = eco.getRelevantProvidersForBuilding(bld, list);
    const ev = eco.evaluateBuildingNeeds?.(bld, list);
    let yIdx = 0;

    for (const r of rels) {
      const p = r.provider;
      const [tw, td] = getDefaultTiles(p.type);
      const visRad = r.radiusTiles > 0 ? (r.radiusTiles + Math.max(tw, td) * 0.5) : 0;
      if (visRad > 0) addRadiusCircleToGroup(grp, p.x, p.z, visRad, r.colorHex, 3.0 + (yIdx++) * 0.08);
      addFootprintHighlightToGroup(grp, p, r.covers ? 0x22c55e : 0xef4444, 0.36);
    }

    const selfCol = !ev ? 0x38bdf8 : (ev.pct === 100 ? 0x22c55e : (ev.pct >= 60 ? 0xfacc15 : 0xef4444));
    addFootprintHighlightToGroup(grp, bld, selfCol, 0.44);

    scene.add(grp);
    coverageOverlayGroup = grp;
    return true;
  }

  // ۱۵.۹ (حالت ۲) — کلیک روی تأمین‌کننده: دایره‌ی خود تأمین‌کننده + سازه‌های داخل (سبز) و خارج (خاکستری)
  function showProviderCoverageForBuilding(buildingId) {
    hideCoverageOverlay(true);
    if (!scene || !THREE_LIB) return false;
    const list = loadSavedPlacedBuildings();
    const bld = list.find(x => x.id === buildingId);
    const eco = window.ABADINO_ECONOMY;
    if (!bld || !eco?.evaluateProviderCoverage) return false;

    const cov = eco.evaluateProviderCoverage(bld, bld.level || 1, list);
    if (!cov) return false;

    const grp = new THREE_LIB.Group();
    const [tw, td] = getDefaultTiles(bld.type);
    const visRad = cov.radiusTiles > 0 ? (cov.radiusTiles + Math.max(tw, td) * 0.5) : 0;
    if (visRad > 0) addRadiusCircleToGroup(grp, bld.x, bld.z, visRad, cov.primaryColorHex, 3.2);

    const byId = new Map(list.map(x => [x.id, x]));
    cov.coveredIds.forEach(id => {
      const target = byId.get(id);
      if (target) addFootprintHighlightToGroup(grp, target, 0x22c55e, 0.40);
    });
    cov.uncoveredIds.forEach(id => {
      const target = byId.get(id);
      if (target) addFootprintHighlightToGroup(grp, target, 0x94a3b8, 0.34);
    });

    scene.add(grp);
    coverageOverlayGroup = grp;
    return true;
  }

  // ۱۵.۹ (حالت ۳) — دکمه «نمایش پوشش کلی» در HUD (با فیلتر بر اساس نوع خدمت)
  function showGlobalServiceCoverage(filterNeed = "all") {
    hideCoverageOverlay(false);
    if (!scene || !THREE_LIB) return false;
    const eco = window.ABADINO_ECONOMY;
    if (!eco?.SERVICE_PROVIDERS) return false;

    globalCoverageMode = { active: true, filter: filterNeed || "all" };
    const list = loadSavedPlacedBuildings();
    const now = Date.now();
    const grp = new THREE_LIB.Group();
    let yIdx = 0;

    for (const p of list) {
      if (p.workMode === "build" && p.buildEndAt && p.buildEndAt > now) continue;
      const pDef = eco.SERVICE_PROVIDERS[p.type];
      if (!pDef) continue;
      if (filterNeed !== "all" && !pDef.provides.includes(filterNeed)) continue;

      const cov = eco.evaluateProviderCoverage?.(p, p.level || 1, list);
      if (!cov || cov.radiusTiles <= 0) continue;
      const [tw, td] = getDefaultTiles(p.type);
      const visRad = cov.radiusTiles + Math.max(tw, td) * 0.5;
      const colorNeed = filterNeed !== "all" ? filterNeed : pDef.provides[0];
      const colorHex = eco.NEED_META?.[colorNeed]?.colorHex ?? 0x38bdf8;
      addRadiusCircleToGroup(grp, p.x, p.z, visRad, colorHex, 3.0 + (yIdx++) * 0.08);
    }

    // هایلایت سازه‌های نیازمند (سبز = تأمین‌شده، قرمز = خارج از پوشش)
    for (const b of list) {
      if (b.workMode === "build" && b.buildEndAt && b.buildEndAt > now) continue;
      const needs = eco.BUILDING_NEEDS?.[b.type];
      if (!needs || !needs.length) continue;
      if (filterNeed !== "all" && !needs.includes(filterNeed)) continue;
      const ev = eco.evaluateBuildingNeeds?.(b, list);
      if (!ev) continue;
      let isOk = false;
      if (filterNeed === "all") isOk = ev.pct >= 80;
      else {
        const d = ev.details.find(x => x.need === filterNeed);
        isOk = Boolean(d && d.met);
      }
      addFootprintHighlightToGroup(grp, b, isOk ? 0x22c55e : 0xef4444, 0.34);
    }

    scene.add(grp);
    coverageOverlayGroup = grp;
    return true;
  }

  function getGlobalCoverageState() {
    return { active: globalCoverageMode.active, filter: globalCoverageMode.filter };
  }

  // ۱۵.۱۲ — بررسی اتصال احتمالی یک پیش‌نمایش سازه به شبکه راه متصل به جاده اصلی
  function isPointNearConnectedRoad(x, z, tilesW = 2, tilesD = 2) {
    const hw = ((Number(tilesW) || 2) * GRID_SIZE) * 0.5;
    const hd = ((Number(tilesD) || 2) * GRID_SIZE) * 0.5;
    if (Math.abs(z) <= MAIN_ROAD_HALF_W + hd + 24) return true;
    const list = loadSavedPlacedBuildings();
    if (list.some(b => b.type === "central_plaza")) {
      const dist = Math.hypot(x, z);
      if (dist <= PLAZA_RING_OUTER_R + Math.max(hw, hd) + 28) return true;
    }
    for (const b of list) {
      if (!isRoadType(b.type) && b.type !== "farm_road") continue;
      if (boxesTouchCoords(x, z, tilesW, tilesD, b.x, b.z, b.tilesW || 1, b.tilesD || 1, 20)) {
        if (isBuildingConnectedToRoad(b.id)) return true;
      }
    }
    return false;
  }

  function isPointNearWaterSource(x, z, tilesW = 2, tilesD = 2) {
    if (window.ABADINO_ECONOMY?.isDroughtNow?.()) return false;
    const banks = getRiverBanksSafe(x);
    const hd = ((Number(tilesD) || 2) * GRID_SIZE) * 0.5;
    if (Math.abs((z + hd) - banks.northZ) <= 180 || Math.abs((z - hd) - banks.southZ) <= 180) return true;
    const list = loadSavedPlacedBuildings();
    for (const b of list) {
      if ((isRoadType(b.type) && b.hasChannel) || b.type === "qanat_outlet") {
        if (boxesTouchCoords(x, z, tilesW, tilesD, b.x, b.z, b.tilesW || 1, b.tilesD || 1, 72)) return true;
      }
    }
    return false;
  }

  function getActivePlacementPreview() {
    if (!placementState) return null;
    return {
      type: placementState.def?.type || "",
      name: placementState.def?.name || "",
      level: placementState.def?.level || 1,
      x: placementState.x,
      z: placementState.z,
      tilesW: placementState.tilesW,
      tilesD: placementState.tilesD,
      valid: placementState.valid,
      isFixed: placementState.isFixed,
      isLinear: placementState.isLinear,
      isArea: placementState.isArea
    };
  }

  function createCursorBoxMesh(colorHex = 0xef4444, yPos = 2.6) {
    const root = new THREE_LIB.Group(), body = new THREE_LIB.Group();
    body.name = "buildingBody";
    const mat = new THREE_LIB.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.65, transparent: true, opacity: 0.82, roughness: 0.35, depthTest: yPos <= 3 });
    const box = new THREE_LIB.Mesh(new THREE_LIB.BoxGeometry(GRID_SIZE - 2, 4.5, GRID_SIZE - 2), mat);
    box.position.y = yPos;
    box.renderOrder = yPos > 3 ? 25 : 5;
    body.add(box); root.add(body);
    root.userData.previewMats = [mat];
    return root;
  }

  function createMesh(type, level, isPreview, tilesW, tilesD, skipFlagAnim = false, posX = null, posZ = null, hasChannel = false, buildingData = null) {
    if (type === "road_delete") return createCursorBoxMesh(0xef4444, 3.0);
    if ((type === "farm_irrigation" || type === "water_channel") && isPreview) return createCursorBoxMesh(0x38bdf8, 9.5);
    if (type === "farm" && isPreview && tilesW === 1 && tilesD === 1) return createCursorBoxMesh(0x22c55e, 4.5);
    if (isRoadType(type) && typeof posX === "number" && typeof posZ === "number" && isRoadOverRiver(posX, posZ, tilesD)) {
      const br = ext2()?.createWoodenBridgeSegmentMesh?.(THREE_LIB, tilesW || 1, tilesD || 1, isPreview);
      if (br) return br;
    }
    if (["builders_hall", "darugheh", "fortress", "caravanserai", "chapar", "noble_house"].includes(type)) {
      const m = ext()?.createBuildingMesh?.(THREE_LIB, type, level, isPreview, tilesW, tilesD, buildingData);
      if (m) return m;
    }
    if (ext2()?.hasType?.(type)) {
      const m2 = ext2().createBuildingMesh(THREE_LIB, type, level, isPreview, tilesW, tilesD, buildingData);
      if (m2) return m2;
    }
    if (ext3()?.hasType?.(type)) {
      const m3 = ext3().createBuildingMesh(THREE_LIB, type, level, isPreview, tilesW, tilesD, buildingData);
      if (m3) return m3;
    }
    return eng()?.createBuildingMeshByType?.(THREE_LIB, type, level, isPreview, tilesW, tilesD, skipFlagAnim, animatedFlags, posX, posZ, hasChannel, buildingData) || null;
  }

  function renderSinglePreviewNow(type, level = 1) {
    if (!renderer || !THREE_LIB || !eng()) return "";
    const cacheKey = `${type}_${level}`;
    if (previewImageCache.has(cacheKey)) return previewImageCache.get(cacheKey);
    const size = isMobileDevice ? 112 : 144;
    let mesh = null;
    const prevTarget = renderer.getRenderTarget(), prevShadow = renderer.shadowMap.enabled, prevTone = renderer.toneMapping;
    const prevClearCol = new THREE_LIB.Color(); renderer.getClearColor(prevClearCol);
    const prevClearAlpha = renderer.getClearAlpha();
    try {
      const [tw, td] = getDefaultTiles(type);
      mesh = createMesh(type, level, false, tw, td, true, null, null, type === "water_channel", type === "farm" ? { cropType: "wheat", cropProgress: 1, hasIrrigation: false } : null);
      if (!mesh) return "";
      if (!sharedPreviewRT) sharedPreviewRT = new THREE_LIB.WebGLRenderTarget(size, size, { minFilter: THREE_LIB.LinearFilter, magFilter: THREE_LIB.LinearFilter, format: THREE_LIB.RGBAFormat });
      const pScene = new THREE_LIB.Scene();
      pScene.add(new THREE_LIB.HemisphereLight(0xfff6dc, 0x8b6a3e, 0.95));
      const pSun = new THREE_LIB.DirectionalLight(0xfff1c9, 1.05); pSun.position.set(220, 380, 260); pScene.add(pSun, mesh);
      const box = new THREE_LIB.Box3().setFromObject(mesh), center = new THREE_LIB.Vector3(), bSize = new THREE_LIB.Vector3();
      box.getCenter(center); box.getSize(bSize);
      const maxDim = Math.max(bSize.x, bSize.y, bSize.z, 20);
      const pCam = new THREE_LIB.PerspectiveCamera(36, 1, Math.max(0.5, maxDim * 0.02), maxDim * 20);
      const dist = maxDim * 1.62;
      pCam.position.set(center.x + dist * 0.72, center.y + dist * 0.68, center.z + dist * 0.76); pCam.lookAt(center);
      renderer.shadowMap.enabled = false; renderer.toneMapping = THREE_LIB.NoToneMapping;
      renderer.setRenderTarget(sharedPreviewRT); renderer.setClearColor(0x000000, 0); renderer.clear(true, true, true); renderer.render(pScene, pCam);
      const pixels = new Uint8Array(size * size * 4); renderer.readRenderTargetPixels(sharedPreviewRT, 0, 0, size, size, pixels);
      if (!sharedPreviewCanvas) { sharedPreviewCanvas = document.createElement("canvas"); sharedPreviewCanvas.width = size; sharedPreviewCanvas.height = size; sharedPreviewCtx = sharedPreviewCanvas.getContext("2d"); }
      const imgData = sharedPreviewCtx.createImageData(size, size), rowBytes = size * 4;
      for (let y = 0; y < size; y++) imgData.data.set(pixels.subarray((size - 1 - y) * rowBytes, (size - y) * rowBytes), y * rowBytes);
      sharedPreviewCtx.putImageData(imgData, 0, 0);
      const dataUrl = sharedPreviewCanvas.toDataURL("image/png");
      previewImageCache.set(cacheKey, dataUrl);
      return dataUrl;
    } catch (e) { return ""; } finally {
      renderer.setRenderTarget(prevTarget); renderer.setClearColor(prevClearCol, prevClearAlpha);
      renderer.shadowMap.enabled = prevShadow; renderer.toneMapping = prevTone;
      if (mesh) eng()?.disposeObject3D?.(mesh);
    }
  }

  function processPreviewQueueStep() {
    previewWorkerScheduled = false;
    if (!previewPendingQueue.length) return;
    const item = previewPendingQueue.shift();
    if (item) {
      const url = renderSinglePreviewNow(item.type, item.level);
      if (url && typeof item.onReady === "function") { try { item.onReady(url); } catch (e) {} }
    }
    if (previewPendingQueue.length) { previewWorkerScheduled = true; setTimeout(processPreviewQueueStep, 18); }
  }

  function getBuildingPreviewImage(type, level = 1) { return previewImageCache.get(`${type}_${level}`) || ""; }
  function requestBuildingPreviewImage(type, level = 1, onReady = null) {
    const cacheKey = `${type}_${level}`;
    if (previewImageCache.has(cacheKey)) { if (typeof onReady === "function") onReady(previewImageCache.get(cacheKey)); return; }
    previewPendingQueue.push({ type, level, onReady });
    if (!previewWorkerScheduled) { previewWorkerScheduled = true; setTimeout(processPreviewQueueStep, 16); }
  }

  let _buildSpatialGrid = null;
  const _BUILD_GRID_CELL = 720;
  function getBuildSpatialGrid(list) {
    if (_buildSpatialGrid !== null) return _buildSpatialGrid;
    const grid = new Map();
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (!b || b.type === "central_plaza") continue;
      const bw = ((b.tilesW || 2) * GRID_SIZE) * 0.5, bd = ((b.tilesD || 2) * GRID_SIZE) * 0.5;
      const minX = Math.floor((b.x - bw) / _BUILD_GRID_CELL), maxX = Math.floor((b.x + bw) / _BUILD_GRID_CELL);
      const minZ = Math.floor((b.z - bd) / _BUILD_GRID_CELL), maxZ = Math.floor((b.z + bd) / _BUILD_GRID_CELL);
      for (let cx = minX; cx <= maxX; cx++) {
        for (let cz = minZ; cz <= maxZ; cz++) {
          const k = cx + "_" + cz;
          let bkt = grid.get(k);
          if (!bkt) { bkt = []; grid.set(k, bkt); }
          bkt.push(b);
        }
      }
    }
    _buildSpatialGrid = grid;
    return grid;
  }
  const _MERGEABLE_TYPES = new Set(["road_small", "road_big", "farm_road", "qanat_channel", "city_wall", "farm"]);
  function mergeConnectedStructures(rawList) {
    if (!Array.isArray(rawList) || rawList.length < 2) return rawList;
    const foothillStart = getTerrain()?.FOOTHILL_START_Z || -34000;
    const now = Date.now();
    const keep = [];
    const groups = new Map();

    for (let i = 0; i < rawList.length; i++) {
      const b = rawList[i];
      if (!b || !_MERGEABLE_TYPES.has(b.type)) { keep.push(b); continue; }
      if (b.buildEndAt && b.buildEndAt > now) { keep.push(b); continue; }
      if (b.type === "farm" && b.cropType) { keep.push(b); continue; }
      if (b.z <= foothillStart + 250 || isRoadOverRiver(b.x, b.z, b.tilesD || 1)) { keep.push(b); continue; }
      const gKey = `${b.type}|${b.level || 1}|${b.hasChannel ? 1 : 0}|${b.hasPaving ? 1 : 0}|${b.hasIrrigation ? 1 : 0}|${Math.round((b.rotY || 0) * 100)}`;
      let arr = groups.get(gKey);
      if (!arr) { arr = []; groups.set(gKey, arr); }
      arr.push(Object.assign({}, b, {
        tilesW: Math.max(1, Number(b.tilesW) || 1),
        tilesD: Math.max(1, Number(b.tilesD) || 1)
      }));
    }

    groups.forEach(arr => {
      if (arr.length < 2) { keep.push(arr[0]); return; }
      let changed = true, passes = 0;
      while (changed && passes < 6) {
        changed = false; passes++;
        // Horizontal merge (same Z & tilesD, adjacent X)
        arr.sort((a, b) => (a.z - b.z) || (a.x - b.x));
        const hOut = [];
        for (let i = 0; i < arr.length; i++) {
          const cur = arr[i];
          const prev = hOut.length ? hOut[hOut.length - 1] : null;
          if (prev && prev.tilesD === cur.tilesD && Math.abs(prev.z - cur.z) < 1.5) {
            const expectedDx = (prev.tilesW + cur.tilesW) * GRID_SIZE * 0.5;
            if (Math.abs((cur.x - prev.x) - expectedDx) < 2.0) {
              const newW = prev.tilesW + cur.tilesW;
              prev.x = (prev.x * prev.tilesW + cur.x * cur.tilesW) / newW;
              prev.tilesW = newW;
              changed = true;
              continue;
            }
          }
          hOut.push(cur);
        }
        // Vertical merge (same X & tilesW, adjacent Z)
        hOut.sort((a, b) => (a.x - b.x) || (a.z - b.z));
        const vOut = [];
        for (let i = 0; i < hOut.length; i++) {
          const cur = hOut[i];
          const prev = vOut.length ? vOut[vOut.length - 1] : null;
          if (prev && prev.tilesW === cur.tilesW && Math.abs(prev.x - cur.x) < 1.5) {
            const expectedDz = (prev.tilesD + cur.tilesD) * GRID_SIZE * 0.5;
            if (Math.abs((cur.z - prev.z) - expectedDz) < 2.0) {
              const newD = prev.tilesD + cur.tilesD;
              prev.z = (prev.z * prev.tilesD + cur.z * cur.tilesD) / newD;
              prev.tilesD = newD;
              changed = true;
              continue;
            }
          }
          vOut.push(cur);
        }
        arr = vOut;
      }
      for (let i = 0; i < arr.length; i++) keep.push(arr[i]);
    });
    return keep;
  }

  function loadSavedPlacedBuildings() { if (_cachedBuildings !== null) return _cachedBuildings; _cachedBuildings = eng() ? eng().getSavedBuildings() : []; _buildSpatialGrid = null; return _cachedBuildings; }
  function savePlacedBuildingsList(list) { const merged = mergeConnectedStructures(list); _cachedBuildings = merged; _buildSpatialGrid = null; try { localStorage.setItem("abadino_placed_buildings_v1", JSON.stringify(merged)); } catch (e) {} eng()?.invalidateCache?.(); window.ABADINO_ECONOMY?.invalidateServiceCache?.(); }

  const NO_WARN_BUILDING_TYPES = new Set([
    "farm_road", "central_plaza", "small_plaza", "water_well", "ab_anbar",
    "qanat_mother_well", "qanat_channel", "qanat_outlet", "city_wall",
    "city_gate", "watchtower", "decor_tree", "decor_flowerbed",
    "decor_bench", "decor_fountain", "decor_lamp"
  ]);

  function isInstancedRoadCandidate(b) {
    if (!b) return false;
    return isRoadType(b.type) || b.type === "farm_road" || b.type === "qanat_channel" || b.type === "city_wall";
  }

  function flushInstancedRoads(listInput = null, force = false) {
    if (!force && !_roadsInstancedDirty) return;
    _roadsInstancedDirty = false;
    if (!scene || !THREE_LIB || !eng()?.buildInstancedRoads) return;
    const list = listInput || loadSavedPlacedBuildings();
    const foothillStart = getTerrain()?.FOOTHILL_START_Z || -34000;
    eng().buildInstancedRoads(THREE_LIB, scene, list, {
      isRoadOverRiver,
      getPlacementTerrainInfo,
      foothillStart
    });
  }

  function flushInstancedBuildings(listInput = null, force = false) {
    if (!force && !_instancedBuildingsDirty) return;
    _instancedBuildingsDirty = false;
    if (!scene || !THREE_LIB || !eng()?.buildInstancedBuildings) return;
    const list = listInput || loadSavedPlacedBuildings();
    const foothillStart = getTerrain()?.FOOTHILL_START_Z || -34000;
    eng().buildInstancedBuildings(THREE_LIB, scene, list, {
      createMesh,
      foothillStart,
      getTerrainHeight: getTerrainHeightSafe
    });
  }

  function clearAllPlacedMeshes() {
    if (scene) placedMeshes.forEach(m => { scene.remove(m); eng()?.disposeObject3D?.(m); });
    placedMeshes = []; nonRoadMeshes = []; animatedFlags = []; activeWorkSites = [];
    placedMeshMap.clear();
    _roadsInstancedDirty = false; _instancedBuildingsDirty = false;
    if (scene && THREE_LIB && eng()?.buildInstancedRoads) eng().buildInstancedRoads(THREE_LIB, scene, [], {});
    if (scene && THREE_LIB && eng()?.buildInstancedBuildings) eng().buildInstancedBuildings(THREE_LIB, scene, [], {});
  }

  function rebuildMainRoad() {
    if (!scene || !THREE_LIB || !eng()) return;
    const hasPlaza = loadSavedPlacedBuildings().some(b => b.type === "central_plaza");
    eng().buildTiledMainRoad(THREE_LIB, scene, (rx, ry) => eng().getDirtRoadTexture(THREE_LIB, rx, ry), hasPlaza);
  }

  function removeBuildingMesh(id) {
    if (!id) return;
    const mesh = placedMeshMap.get(id);
    if (mesh) {
      if (scene) scene.remove(mesh);
      eng()?.disposeObject3D?.(mesh);
      placedMeshMap.delete(id);
      const pIdx = placedMeshes.indexOf(mesh);
      if (pIdx >= 0) placedMeshes.splice(pIdx, 1);
      const nrIdx = nonRoadMeshes.indexOf(mesh);
      if (nrIdx >= 0) nonRoadMeshes.splice(nrIdx, 1);
    } else {
      _roadsInstancedDirty = true;
      _instancedBuildingsDirty = true;
      for (let i = placedMeshes.length - 1; i >= 0; i--) {
        if (placedMeshes[i]?.userData?.buildingId === id) {
          if (scene) scene.remove(placedMeshes[i]);
          eng()?.disposeObject3D?.(placedMeshes[i]);
          placedMeshes.splice(i, 1);
        }
      }
      for (let i = nonRoadMeshes.length - 1; i >= 0; i--) {
        if (nonRoadMeshes[i]?.userData?.buildingId === id) nonRoadMeshes.splice(i, 1);
      }
    }
    for (let i = activeWorkSites.length - 1; i >= 0; i--) {
      if (activeWorkSites[i].buildingId === id) activeWorkSites.splice(i, 1);
    }
    for (let i = animatedFlags.length - 1; i >= 0; i--) {
      if (animatedFlags[i].buildingId === id) animatedFlags.splice(i, 1);
    }
  }

  function spawnBuildingInScene(b) {
    if (!scene || !THREE_LIB || !b) return;
    if (isInstancedRoadCandidate(b)) {
      if (placedMeshMap.has(b.id)) removeBuildingMesh(b.id);
      _roadsInstancedDirty = true;
      return;
    }
    const _fStart = getTerrain()?.FOOTHILL_START_Z || -34000;
    if (eng()?.isInstancedBuildingCandidate?.(b, _fStart, Date.now())) {
      if (placedMeshMap.has(b.id)) removeBuildingMesh(b.id);
      _instancedBuildingsDirty = true;
      return;
    }
    if (placedMeshMap.has(b.id)) removeBuildingMesh(b.id);
    const flagStart = animatedFlags.length;
    const mesh = createMesh(b.type, b.level || 1, false, b.tilesW, b.tilesD, false, b.x, b.z, Boolean(b.hasChannel), b);
    if (!mesh) return;
    try { eng()?.mergeStaticBuildingMeshes?.(THREE_LIB, mesh, animatedFlags); } catch (e) {}
    applyTerrainElevationAndSkirt(mesh, b.x, b.z, b.tilesW || 1, b.tilesD || 1, false);
    const body = mesh.getObjectByName("buildingBody"); if (body) body.rotation.y = b.rotY || 0;
    mesh.userData.buildingId = b.id; mesh.userData.buildingType = b.type;

    const isWorking = !isRoadType(b.type) && b.type !== "farm_road" && b.type !== "qanat_channel" && b.type !== "qanat_outlet" && b.buildEndAt && b.buildEndAt > Date.now();
    if (isWorking && eng()?.createConstructionOverlay) {
      const site = eng().createConstructionOverlay(THREE_LIB, b, ((b.tilesW || 2) * GRID_SIZE) * 0.5);
      mesh.add(site.group); activeWorkSites.push({ buildingId: b.id, building: b, bodyMesh: body, workers: site.workers });
      mesh.userData.warnSig = "working";
    } else if (!isRoadType(b.type) && !NO_WARN_BUILDING_TYPES.has(b.type) && eng()?.createWarningSprites) {
      const needsRoad = !isBuildingConnectedToRoad(b.id);
      const needsWater = !hasBuildingWaterAccess(b.id);
      mesh.userData.warnSig = `${needsRoad ? 1 : 0}_${needsWater ? 1 : 0}`;
      if (needsRoad || needsWater) {
        const isLarge = b.type === "darol_hokomeh" || b.type === "mosque";
        const ws = eng().createWarningSprites(THREE_LIB, needsRoad, needsWater, isLarge ? 215 : (b.type === "farm" ? 48 : 82), isLarge ? 68 : 30);
        if (ws) { ws.name = "abWarningSprites"; mesh.add(ws); }
      }
    }
    if (isMobileDevice && !isRoadType(b.type) && !["farm", "farm_road", "qanat_channel", "qanat_outlet", "cemetery", "persian_garden", "pleasure_garden", "horse_racing", "stone_paving"].includes(b.type)) {
      if (!sharedBlobShadowGeo) { sharedBlobShadowGeo = new THREE_LIB.CircleGeometry(1, 14); sharedBlobShadowGeo.userData = { isShared: true }; }
      if (!sharedBlobShadowMat) {
        sharedBlobShadowMat = new THREE_LIB.MeshBasicMaterial({
          color: 0x000000, transparent: true, opacity: 0.30,
          depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
        });
        sharedBlobShadowMat.userData = { isShared: true };
      }
      const blob = new THREE_LIB.Mesh(sharedBlobShadowGeo, sharedBlobShadowMat);
      blob.rotation.x = -Math.PI * 0.5;
      blob.position.y = 0.55;
      blob.scale.set(((b.tilesW || 2) * GRID_SIZE) * 0.54, ((b.tilesD || 2) * GRID_SIZE) * 0.54, 1);
      mesh.add(blob);
    }
    mesh.userData.lodDetail = mesh.getObjectByName?.("lodDetail") || null;
    scene.add(mesh); placedMeshes.push(mesh); placedMeshMap.set(b.id, mesh);
    if (!isRoadType(b.type) && b.type !== "farm_road" && b.type !== "qanat_channel") nonRoadMeshes.push(mesh);
    for (let i = flagStart; i < animatedFlags.length; i++) animatedFlags[i].buildingId = b.id;
  }

  function addBuildingMesh(b) {
    if (!b) return;
    try { spawnBuildingInScene(b); } catch (e) {}
  }

  function updateBuildingMesh(b) {
    if (!b) return;
    removeBuildingMesh(b.id);
    addBuildingMesh(b);
  }

  // فقط آیکون‌های ⚠️ راه و آب را روی سازه‌های موجود آپدیت می‌کند (بدون بازسازی کل شهر)
  function refreshWarningSpritesOnly(listInput = null) {
    if (!scene || !THREE_LIB || !eng()?.createWarningSprites) return;
    const list = listInput || loadSavedPlacedBuildings();
    const now = Date.now();
    for (const b of list) {
      if (isRoadType(b.type) || NO_WARN_BUILDING_TYPES.has(b.type)) continue;
      if (b.buildEndAt && b.buildEndAt > now) continue;
      const mesh = placedMeshMap.get(b.id);
      if (!mesh) continue;
      const needsRoad = !isBuildingConnectedToRoad(b.id);
      const needsWater = !hasBuildingWaterAccess(b.id);
      const sig = `${needsRoad ? 1 : 0}_${needsWater ? 1 : 0}`;
      if (mesh.userData.warnSig === sig) continue;
      const oldWarn = mesh.getObjectByName("abWarningSprites");
      if (oldWarn) { mesh.remove(oldWarn); eng()?.disposeObject3D?.(oldWarn); }
      if (needsRoad || needsWater) {
        const isLarge = b.type === "darol_hokomeh" || b.type === "mosque";
        const ws = eng().createWarningSprites(THREE_LIB, needsRoad, needsWater, isLarge ? 215 : (b.type === "farm" ? 48 : 82), isLarge ? 68 : 30);
        if (ws) { ws.name = "abWarningSprites"; mesh.add(ws); }
      }
      mesh.userData.warnSig = sig;
    }
  }

  // فقط قطعات راه مجاور نقاط تغییرکرده را برای اتصال دقیق لبه‌ها و جوی‌ها آپدیت می‌کند
  function updateAdjacentRoadMeshes(points, listInput = null, skipIds = null) {
    if (!points || !points.length) return;
    const list = listInput || loadSavedPlacedBuildings();
    const updated = new Set(skipIds || []);
    for (const r of list) {
      if (updated.has(r.id)) continue;
      if (!isRoadType(r.type) && r.type !== "farm_road") continue;
      if (isInstancedRoadCandidate(r)) { _roadsInstancedDirty = true; continue; }
      for (const pt of points) {
        if (boxesTouchCoords(r.x, r.z, r.tilesW || 1, r.tilesD || 1, pt.x, pt.z, pt.tilesW || 1, pt.tilesD || 1, 18)) {
          updated.add(r.id);
          updateBuildingMesh(r);
          break;
        }
      }
    }
  }

  function updateWaterSensitiveMeshes(listInput = null) {
    const list = listInput || loadSavedPlacedBuildings();
    for (const b of list) {
      if (b.hasChannel || b.type === "central_plaza" || b.type === "farm" || b.type === "water_well" || b.type === "ab_anbar" || b.type === "qanat_outlet") {
        updateBuildingMesh(b);
      }
    }
    try { rebuildMainRoad(); } catch (e) {}
    refreshWarningSpritesOnly(list);
  }

  let _citizensRefreshTimer = null;
  function scheduleCitizensRefresh() {
    if (_citizensRefreshTimer) clearTimeout(_citizensRefreshTimer);
    _citizensRefreshTimer = setTimeout(() => {
      _citizensRefreshTimer = null;
      try { window.ABADINO_CITIZENS?.refreshNetwork?.(); } catch (e) {}
    }, 180);
  }

  function replaceSingleBuildingMesh(buildingId, updatedObj = null) {
    if (!scene) return;
    removeBuildingMesh(buildingId);
    villageBuildings = loadSavedPlacedBuildings().slice();
    if (updatedObj) addBuildingMesh(updatedObj);
    scheduleCitizensRefresh();
  }

  function restorePlacedBuildings() {
    clearAllPlacedMeshes();
    const list = loadSavedPlacedBuildings();
    villageBuildings = list.slice();
    for (const b of list) addBuildingMesh(b);
    flushInstancedRoads(list, true);
    flushInstancedBuildings(list, true);
    try { rebuildMainRoad(); } catch (e) {}
    scheduleCitizensRefresh();
  }

  function plantCropOnFarm(farmId, cropId) {
    const fm = farmMod();
    if (!fm || !fm.CROPS[cropId]) return { ok: false, reason: "محصول نامعتبر است" };
    const list = loadSavedPlacedBuildings().slice(), f = list.find(b => b.id === farmId && b.type === "farm");
    if (!f) return { ok: false, reason: "مزرعه پیدا نشد" };
    f.cropType = cropId; f.cropProgress = 0.08; f.farmState = "growing"; f.visualStage = fm.getFarmVisualStageIndex(f);
    delete f.harvestEndAt; delete f.sheafAmount;
    savePlacedBuildingsList(list);
    villageBuildings = list.slice();
    updateBuildingMesh(f);
    window.ABADINO_VILLAGE_HUD?.performFullSave?.();
    return { ok: true, farm: f };
  }

  function harvestFarmNow(farmId) {
    const fm = farmMod(), list = loadSavedPlacedBuildings().slice(), f = list.find(b => b.id === farmId && b.type === "farm");
    if (!f || !f.cropType || !fm) return { ok: false, reason: "محصولی برای برداشت نیست" };
    if (f.farmState === "harvesting") return { ok: false, reason: "در حال درو کردن است" };
    if ((Number(f.cropProgress) || 0) < 1) return { ok: false, reason: "محصول هنوز نرسیده است" };
    const spd = wfMod()?.getBuildingSpeedMultiplier ? wfMod().getBuildingSpeedMultiplier(f.id) : 1.0;
    f.farmState = "harvesting"; f.harvestEndAt = Date.now() + Math.max(2200, Math.round(5200 / spd)); f.visualStage = 5;
    savePlacedBuildingsList(list);
    villageBuildings = list.slice();
    updateBuildingMesh(f);
    return { ok: true, farm: f };
  }

  function transferSheavesToThreshing(farmId) {
    const fm = farmMod(), list = loadSavedPlacedBuildings().slice(), f = list.find(b => b.id === farmId && b.type === "farm");
    if (!f || f.farmState !== "sheaves" || !f.cropType) return { ok: false, reason: "بافه‌ای برای انتقال وجود ندارد" };
    const now = Date.now();
    const freeThresh = list.find(b => b.type === "threshing_floor" && !(b.buildEndAt && b.buildEndAt > now) && !(b.threshingEndAt && b.threshingEndAt > now));
    if (!freeThresh) return { ok: false, reason: "خرمنگاه خالی در آبادی نیست! ابتدا یک خرمنگاه بسازید یا صبر کنید." };
    const cropDef = fm?.CROPS?.[f.cropType];
    const lvl = Math.max(1, Math.min(3, Number(freeThresh.level) || 1));
    const workerSpeed = wfMod()?.getBuildingSpeedMultiplier ? wfMod().getBuildingSpeedMultiplier(freeThresh.id) : 1.0;
    const threshSec = Math.max(4, Math.round(14 / ((lvl === 3 ? 1.8 : (lvl === 2 ? 1.35 : 1.0)) * workerSpeed)));
    freeThresh.threshingCropId = f.cropType;
    freeThresh.threshingAmount = Number(f.sheafAmount) || fm.calculateFarmYield(f, playerData?.province);
    freeThresh.threshingEndAt = now + threshSec * 1000;
    f.farmState = "growing"; f.cropProgress = 0.08; f.visualStage = 1; delete f.sheafAmount;
    savePlacedBuildingsList(list);
    villageBuildings = list.slice();
    updateBuildingMesh(f);
    updateBuildingMesh(freeThresh);
    window.ABADINO_VILLAGE_HUD?.performFullSave?.();
    return { ok: true, threshingFloor: freeThresh, cropName: cropDef?.name || "محصول", durationSec: threshSec };
  }

  function activateFarmIrrigation(farmId) {
    const list = loadSavedPlacedBuildings().slice(), f = list.find(b => b.id === farmId && b.type === "farm");
    if (!f) return { ok: false, reason: "مزرعه پیدا نشد" };
    if (f.hasIrrigation) return { ok: false, reason: "جوی آبیاری این مزرعه از قبل فعال است" };
    const chk = ext()?.canIrrigateFarm ? ext().canIrrigateFarm(f, list) : { ok: false, reason: "خطای بررسی آبیاری" };
    if (!chk.ok) return chk;
    f.hasIrrigation = true;
    savePlacedBuildingsList(list);
    villageBuildings = list.slice();
    updateBuildingMesh(f);
    window.ABADINO_VILLAGE_HUD?.performFullSave?.();
    return { ok: true, farm: f };
  }

  let _farmStorageSaveAccum = 0;
  function updateFarmingAndThreshing(dt) {
    farmTickAccum += dt;
    _farmStorageSaveAccum += dt;
    if (farmTickAccum < 1.0) return;
    const stepSec = farmTickAccum; farmTickAccum = 0;
    const fm = farmMod(); if (!fm) return;
    const list = eng()?.getNonRoadBuildings ? eng().getNonRoadBuildings() : loadSavedPlacedBuildings(); if (!list.length) return;
    const now = Date.now(), prov = playerData?.province || "";
    const dirtyVisualBuildings = [];
    let needsSave = false;

    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (b.type !== "farm" && b.type !== "threshing_floor") continue;
      if (b.buildEndAt && b.buildEndAt > now) continue;
      if (b.type === "farm" && b.cropType) {
        const crop = fm.CROPS[b.cropType]; if (!crop) continue;
        if (b.farmState === "harvesting") {
          if (b.harvestEndAt && now >= b.harvestEndAt) {
            delete b.harvestEndAt;
            const amount = fm.calculateFarmYield(b, prov);
            if (crop.needsThreshing) { b.farmState = "sheaves"; b.sheafAmount = amount; b.visualStage = 6; }
            else {
              fm.addCropToInventory(crop.id, amount);
              b.farmState = "growing"; b.cropProgress = 0.08; b.visualStage = 1;
              window.ABADINO_VILLAGE_HUD?.toast?.(`🌾 ${amount} واحد ${crop.name} برداشت و به انبار منتقل شد!`);
            }
            dirtyVisualBuildings.push(b); needsSave = true;
          }
          continue;
        }
        if (b.farmState === "sheaves") {
          const autoThresh = list.find(t => t.type === "threshing_floor" && !(t.buildEndAt && t.buildEndAt > now) && !(t.threshingEndAt && t.threshingEndAt > now) && (wfMod()?.getHiredForBuilding?.(t.id)?.length || 0) > 0);
          if (autoThresh) { transferSheavesToThreshing(b.id); return; }
          continue;
        }
        const curProg = Number(b.cropProgress) || 0;
        if (curProg < 1) {
          const needEval = window.ABADINO_ECONOMY?.evaluateBuildingNeeds?.(b);
          const needEff = needEval ? needEval.efficiency : (hasBuildingWaterAccess(b.id) ? 1.0 : 0.22);
          if (needEff <= 0) continue;
          const suit = fm.getCropSuitability(crop.id, prov);
          const lvl = Math.max(1, Math.min(3, Number(b.level) || 1));
          const workerSpeed = wfMod()?.getBuildingSpeedMultiplier ? wfMod().getBuildingSpeedMultiplier(b.id) : 1.0;
          const seasonBonus = window.ABADINO_ECONOMY?.getCurrentSeason?.()?.farmBonus ?? 1.0;
          b.cropProgress = Math.min(1, curProg + (stepSec / Math.max(10, crop.growSec)) * needEff * suit.speedMult * (lvl === 3 ? 1.35 : (lvl === 2 ? 1.15 : 1.0)) * workerSpeed * seasonBonus);
          needsSave = true;
          const liveMesh = placedMeshMap.get(b.id);
          if (liveMesh && liveMesh.userData.cropGrowGroup) {
            liveMesh.userData.targetGrowScale = 0.16 + Math.min(1, b.cropProgress) * 0.84;
          }
          const nextStage = fm.getFarmVisualStageIndex(b);
          if (nextStage !== b.visualStage) { b.visualStage = nextStage; dirtyVisualBuildings.push(b); }
        } else if (curProg >= 1 && b.farmState !== "harvesting" && b.farmState !== "sheaves") {
          if ((wfMod()?.getHiredForBuilding?.(b.id)?.length || 0) > 0) { harvestFarmNow(b.id); return; }
        }
      } else if (b.type === "threshing_floor" && b.threshingEndAt && now >= b.threshingEndAt) {
        const cid = b.threshingCropId, amt = Number(b.threshingAmount) || 10, crop = fm.CROPS[cid];
        if (cid && amt > 0) {
          fm.addCropToInventory(cid, amt);
          window.ABADINO_VILLAGE_HUD?.toast?.(`⚙️ خرمن‌کوبی تمام شد! ${amt} واحد ${crop?.name || "محصول"} به انبار افزوده شد.`);
        }
        delete b.threshingEndAt; delete b.threshingCropId; delete b.threshingAmount;
        dirtyVisualBuildings.push(b); needsSave = true;
      }
    }
    // ذخیره پیشرفت مزارع بدون باطل کردن کش راه‌ها و فقط هر ۲۰ ثانیه (یا هنگام تغییر مرحله)
    if (needsSave && (dirtyVisualBuildings.length > 0 || _farmStorageSaveAccum >= 20)) {
      _farmStorageSaveAccum = 0;
      try { localStorage.setItem("abadino_placed_buildings_v1", JSON.stringify(loadSavedPlacedBuildings())); } catch (e) {}
    }
    if (dirtyVisualBuildings.length) {
      for (const db of dirtyVisualBuildings) updateBuildingMesh(db);
    }
  }

  function startBuildingUpgrade(buildingId, targetLevel, durationSec) {
    const list = loadSavedPlacedBuildings().slice(), idx = list.findIndex(b => b.id === buildingId);
    if (idx < 0) return null;
    const now = Date.now(); list[idx].workMode = "upgrade"; list[idx].targetLevel = targetLevel; list[idx].buildStartAt = now; list[idx].buildEndAt = now + durationSec * 1000;
    savePlacedBuildingsList(list); replaceSingleBuildingMesh(buildingId, list[idx]); return list[idx];
  }

  function finishBuildingWorkNow(buildingId) {
    const list = loadSavedPlacedBuildings().slice(), idx = list.findIndex(b => b.id === buildingId);
    if (idx < 0) return null;
    const b = list[idx]; if (!b.buildEndAt) return b;
    b.level = Math.max(1, Math.min(b.type === "darol_hokomeh" ? 15 : 3, Number(b.targetLevel) || Number(b.level) || 1));
    const newRad = getRadiusForBuilding(b.type, b.level, 0);
    if (newRad > 0) b.serviceRadius = newRad;
    delete b.workMode; delete b.targetLevel; delete b.buildStartAt; delete b.buildEndAt;
    savePlacedBuildingsList(list);
    replaceSingleBuildingMesh(buildingId, b);
    if (b.type === "water_well" || b.type === "ab_anbar" || b.type === "qanat_outlet" || b.type === "central_plaza") {
      refreshWarningSpritesOnly(list);
    }
    window.ABADINO_VILLAGE_HUD?.onBuildingWorkFinished?.(b); return b;
  }

  function removeBuildingById(buildingId) {
    hideServiceRadiusOverlay();
    const curList = loadSavedPlacedBuildings();
    const removedObj = curList.find(b => b.id === buildingId);
    const nextList = curList.filter(b => b.id !== buildingId);
    savePlacedBuildingsList(nextList);
    removeBuildingMesh(buildingId);
    villageBuildings = nextList.slice();
    if (removedObj) {
      if (removedObj.type === "central_plaza") {
        try { rebuildMainRoad(); } catch (e) {}
      }
      if (isRoadType(removedObj.type) || removedObj.type === "farm_road") {
        updateAdjacentRoadMeshes([removedObj], nextList);
      }
      if (removedObj.hasChannel || removedObj.type === "qanat_outlet" || removedObj.type === "water_well" || removedObj.type === "ab_anbar") {
        nextList.forEach(r => { if (r.hasChannel) updateBuildingMesh(r); });
      }
      if (isRoadType(removedObj.type) || removedObj.type === "farm_road" || removedObj.type === "central_plaza" || removedObj.type === "water_well" || removedObj.type === "ab_anbar" || removedObj.type === "qanat_outlet") {
        refreshWarningSpritesOnly(nextList);
      }
    }
    scheduleCitizensRefresh();
    return true;
  }

  function startMovingExistingBuilding(bld) {
    if (!bld || bld.type === "darol_hokomeh" || bld.type === "central_plaza" || bld.type === "mosque" || bld.type === "farm") return false;
    return startBuildingPlacement({ type: bld.type, name: bld.name, tilesW: bld.tilesW || 2, tilesD: bld.tilesD || 2, level: bld.level || 1, rotY: bld.rotY || 0, isRelocating: true, originalId: bld.id, serviceRadius: bld.serviceRadius || 0 });
  }

  function getRadiusForBuilding(type, level = 1, fallback = 0) {
    const lvl = Math.max(1, Number(level) || 1);
    const sec15Radius = window.ABADINO_ECONOMY?.getProviderRadiusTiles?.(type, lvl);
    if (sec15Radius && sec15Radius > 0) {
      const [tw, td] = getDefaultTiles(type);
      return sec15Radius + Math.max(tw, td) * 0.5;
    }
    if (type === "windcatcher") return eng()?.getWindcatcherRadiusCells?.(Math.min(3, lvl)) || 5.5;
    return fallback || 0;
  }

  function computeLinearPathPoints(startX, startZ, endX, endZ, tilesW, tilesD, step) {
    const pts = [], seen = new Set(), MAX_TILES = 1200;
    const pushPt = (px, pz) => {
      if (pts.length >= MAX_TILES) return;
      const sx = snapForTiles(px, tilesW), sz = snapForTiles(pz, tilesD), k = `${sx}_${sz}`;
      if (seen.has(k)) return;
      seen.add(k); pts.push({ x: sx, z: sz });
    };
    const dirX = endX >= startX ? 1 : -1;
    for (let cx = startX; dirX > 0 ? cx <= endX + 0.5 : cx >= endX - 0.5; cx += dirX * step) { pushPt(cx, startZ); if (pts.length >= MAX_TILES) break; }
    const dirZ = endZ >= startZ ? 1 : -1;
    for (let cz = startZ; dirZ > 0 ? cz <= endZ + 0.5 : cz >= endZ - 0.5; cz += dirZ * step) { pushPt(endX, cz); if (pts.length >= MAX_TILES) break; }
    return pts;
  }

  function computeFarmAreaRect(startX, startZ, endX, endZ) {
    const dirX = endX >= startX ? 1 : -1;
    const dirZ = endZ >= startZ ? 1 : -1;
    const tilesW = Math.max(1, Math.min(24, Math.round(Math.abs(endX - startX) / GRID_SIZE) + 1));
    const tilesD = Math.max(1, Math.min(24, Math.round(Math.abs(endZ - startZ) / GRID_SIZE) + 1));
    // قفل قطعی گوشه اول (startX, startZ) بدون جابه‌جایی
    const centerX = startX + dirX * ((tilesW - 1) * GRID_SIZE * 0.5);
    const centerZ = startZ + dirZ * ((tilesD - 1) * GRID_SIZE * 0.5);
    return { centerX, centerZ, tilesW, tilesD, valid: tilesW >= 2 && tilesD >= 2 && isPointBuildableSafe(centerX, centerZ, tilesW, tilesD, null, "farm") };
  }

  function evaluateLinearPath(type, pts, tilesW, tilesD) {
    const list = loadSavedPlacedBuildings();
    const foothillStart = getTerrain()?.FOOTHILL_START_Z || -34000, foothillMaxZ = getTerrain()?.FOOTHILL_MAX_BUILD_Z || -41500;
    if (type === "road_delete") {
      const mainCh = eng()?.getMainRoadChannels ? eng().getMainRoadChannels() : [], ringCh = eng()?.getPlazaRingChannels ? eng().getPlazaRingChannels() : [];
      return pts.map(p => {
        const ok = Boolean(findDeletableRoadAt(p.x, p.z, list) || (findPlazaRingSegmentAt(p.x, p.z) >= 0 && ringCh.length > 0) || (isOnMainRoadAt(p.x, p.z) && eng()?.getMainRoadBlockIndex && mainCh.includes(eng().getMainRoadBlockIndex(p.x))));
        return { x: p.x, z: p.z, valid: ok, isDeleteTarget: ok };
      });
    }
    if (type === "water_channel") {
      const cands = pts.map(p => ({ p, cand: eng()?.resolveWaterChannelCandidateAt?.(p.x, p.z, list) || null }));
      const net = eng()?.computeWateredChannelNetwork ? eng().computeWateredChannelNetwork(list, null, null, cands.filter(c => c.cand?.node).map(c => c.cand.node)) : { wateredKeys: new Set() };
      return cands.map(({ p, cand }) => ({ x: p.x, z: p.z, cand, valid: Boolean(cand?.node && net.wateredKeys.has(cand.node.key)) }));
    }
    if (type === "farm_road") {
      const simList = list.slice();
      return pts.map(p => {
        const ok = isPointBuildableSafe(p.x, p.z, 1, 1, null, "farm_road") || (ext()?.isFarmRoadPositionValid?.(p.x, p.z, simList) && isPointBuildableSafe(p.x, p.z, 1, 1, null, "road_small"));
        if (ok) simList.push({ id: "sim_" + p.x + "_" + p.z, type: "farm_road", x: p.x, z: p.z, tilesW: 1, tilesD: 1 });
        return { x: p.x, z: p.z, valid: ok };
      });
    }
    if (type === "qanat_channel") {
      const hw = (tilesW * GRID_SIZE) * 0.5, hd = (tilesD * GRID_SIZE) * 0.5;
      const baseValidFlags = pts.map(p => {
        if (p.z > foothillStart || p.z < foothillMaxZ || p.x < unlockedMinX + 400 || p.x > unlockedMaxX - 400) return false;
        for (const b of list) {
          const bw = ((b.tilesW || 1) * GRID_SIZE) * 0.5, bd = ((b.tilesD || 1) * GRID_SIZE) * 0.5;
          if (Math.abs(p.x - b.x) < (hw + bw - 1.5) && Math.abs(p.z - b.z) < (hd + bd - 1.5)) return false;
        }
        return true;
      });
      const connected = new Array(pts.length).fill(false), queue = [], existingQanats = list.filter(b => b.type === "qanat_mother_well" || b.type === "qanat_channel");
      for (let i = 0; i < pts.length; i++) if (baseValidFlags[i] && existingQanats.some(q => boxesTouchCoords(pts[i].x, pts[i].z, tilesW, tilesD, q.x, q.z, q.tilesW || 1, q.tilesD || 1, 12))) { connected[i] = true; queue.push(i); }
      while (queue.length > 0) {
        const cur = queue.shift();
        for (let j = 0; j < pts.length; j++) if (!connected[j] && baseValidFlags[j] && boxesTouchCoords(pts[cur].x, pts[cur].z, tilesW, tilesD, pts[j].x, pts[j].z, tilesW, tilesD, 12)) { connected[j] = true; queue.push(j); }
      }
      return pts.map((p, idx) => ({ x: p.x, z: p.z, valid: connected[idx] }));
    }
    return pts.map(p => ({ x: p.x, z: p.z, valid: isPointBuildableSafe(p.x, p.z, tilesW, tilesD, null, type) }));
  }

  function clearLinePreview() { if (linePreviewGroup && scene) { scene.remove(linePreviewGroup); linePreviewGroup.clear(); } linePreviewGroup = null; }
  function ensureGhostLineAssets() {
    if (!THREE_LIB) return false;
    if (!sharedUnitBoxGeo) { sharedUnitBoxGeo = new THREE_LIB.BoxGeometry(1, 1, 1); sharedUnitBoxGeo.userData = { isShared: true }; }
    if (!sharedGhostGreenMat) { sharedGhostGreenMat = new THREE_LIB.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.56, depthWrite: false }); sharedGhostGreenMat.userData = { isShared: true }; }
    if (!sharedGhostRedMat) { sharedGhostRedMat = new THREE_LIB.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.62, depthWrite: false }); sharedGhostRedMat.userData = { isShared: true }; }
    if (!sharedGhostGrayMat) { sharedGhostGrayMat = new THREE_LIB.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.34, depthWrite: false }); sharedGhostGrayMat.userData = { isShared: true }; }
    return true;
  }

  function updateLinePreview() {
    clearLinePreview();
    if (!placementState || !placementState.roadStart || !scene || !ensureGhostLineAssets()) return;
    const { def, tilesW, tilesD, roadStart, x: endX, z: endZ, isArea } = placementState;
    linePreviewGroup = new THREE_LIB.Group(); linePreviewGroup.name = "abadinoLineGhostPreview";

    if (isArea) {
      const rect = computeFarmAreaRect(roadStart.x, roadStart.z, endX, endZ);
      placementState.areaRect = rect;
      const m = new THREE_LIB.Mesh(sharedUnitBoxGeo, rect.valid ? sharedGhostGreenMat : sharedGhostRedMat);
      m.position.set(rect.centerX, getTerrainHeightSafe(rect.centerX, rect.centerZ) + 4.8, rect.centerZ);
      m.scale.set(rect.tilesW * GRID_SIZE - 2, 2.4, rect.tilesD * GRID_SIZE - 2);
      m.renderOrder = 20; linePreviewGroup.add(m); scene.add(linePreviewGroup);
      window.ABADINO_VILLAGE_HUD?.updateAreaPreviewLabel?.(rect.tilesW, rect.tilesD, rect.valid);
      return;
    }

    if (!placementState.isLinear) return;
    const step = def.type === "road_big" ? GRID_SIZE * 6 : def.type === "city_wall" ? GRID_SIZE * 2 : (def.type === "water_channel" && isOnMainRoadAt(roadStart.x, roadStart.z) && isOnMainRoadAt(endX, endZ) ? GRID_SIZE * 6 : GRID_SIZE);
    const evaluated = evaluateLinearPath(def.type, computeLinearPathPoints(roadStart.x, roadStart.z, endX, endZ, tilesW, tilesD, step), tilesW, tilesD);
    const w = tilesW * GRID_SIZE - 2, d = tilesD * GRID_SIZE - 2;
    for (const item of evaluated) {
      let mat = item.valid ? sharedGhostGreenMat : sharedGhostRedMat;
      if (def.type === "road_delete") mat = item.isDeleteTarget ? sharedGhostRedMat : sharedGhostGrayMat;
      const m = new THREE_LIB.Mesh(sharedUnitBoxGeo, mat);
      m.position.set(item.x, getTerrainHeightSafe(item.x, item.z) + 4.8, item.z);
      m.scale.set(w, 2.2, d); m.renderOrder = 20; linePreviewGroup.add(m);
    }
    scene.add(linePreviewGroup);
  }

  function updatePlacementPreviewPos(rawX, rawZ) {
    if (!placementState || !placementState.mesh) return;
    const type = placementState.def.type;
    const snappedX = placementState.isFixed ? (type === "central_plaza" ? PLAZA_FIXED_X : (type === "mosque" ? MOSQUE_FIXED_X : DAROL_FIXED_X)) : snapForTiles(Math.max(unlockedMinX + 450, Math.min(unlockedMaxX - 450, rawX)), placementState.tilesW);
    const snappedZ = placementState.isFixed ? (type === "central_plaza" ? PLAZA_FIXED_Z : (type === "mosque" ? MOSQUE_FIXED_Z : DAROL_FIXED_Z)) : snapForTiles(Math.max(PAN_MIN_Z + 450, Math.min(PAN_MAX_Z - 450, rawZ)), placementState.tilesD);
    if (isRoadType(type) && scene) {
      const wantBridge = isRoadOverRiver(snappedX, snappedZ, placementState.tilesD);
      const isCurBridge = Boolean(placementState.mesh.userData && placementState.mesh.userData.isWaterBridge);
      if (wantBridge !== isCurBridge) {
        scene.remove(placementState.mesh);
        eng()?.disposeObject3D?.(placementState.mesh);
        const swapped = createMesh(type, 1, true, placementState.tilesW, placementState.tilesD, false, snappedX, snappedZ, false);
        if (swapped) { placementState.mesh = swapped; scene.add(swapped); }
      }
    }
    const valid = placementState.isFixed ? true : isPointBuildableSafe(snappedX, snappedZ, placementState.tilesW, placementState.tilesD, placementState.def?.originalId || null, type);
    placementState.x = snappedX; placementState.z = snappedZ; placementState.valid = valid;
    applyTerrainElevationAndSkirt(placementState.mesh, snappedX, snappedZ, placementState.tilesW, placementState.tilesD, true);
    const rad = getRadiusForBuilding(type, placementState.def.level || 1, placementState.def.serviceRadius || 0);
    if (rad) {
      const colHex = getServiceColorHexForType(type);
      showServiceRadiusOverlay(snappedX, snappedZ, rad, colHex);
      if (window.ABADINO_ECONOMY?.SERVICE_PROVIDERS?.[type] && serviceRadiusMesh) {
        const pCov = window.ABADINO_ECONOMY.evaluateProviderCoverage?.({ id: "__preview__", type, x: snappedX, z: snappedZ, tilesW: placementState.tilesW, tilesD: placementState.tilesD, level: placementState.def.level || 1 });
        if (pCov) {
          const allB = loadSavedPlacedBuildings();
          const byId = new Map(allB.map(x => [x.id, x]));
          pCov.coveredIds.forEach(id => { const t = byId.get(id); if (t) addFootprintHighlightToGroup(serviceRadiusMesh, t, 0x22c55e, 0.36); });
        }
      }
    } else {
      hideServiceRadiusOverlay();
    }
    try { window.ABADINO_VILLAGE_HUD?.updatePlacementCoverageInfo?.(getActivePlacementPreview()); } catch (e) {}
    const tintHex = type === "road_delete" ? (valid ? 0xef4444 : 0x94a3b8) : (valid ? 0x22c55e : 0xef4444);
    (placementState.mesh.userData.previewMats || []).forEach(m => { m.emissive.setHex(tintHex); m.emissiveIntensity = valid ? (type === "road_delete" ? 0.72 : 0.35) : (type === "road_delete" ? 0.25 : 0.72); m.opacity = type === "road_delete" && !valid ? 0.45 : 0.76; });
    if ((placementState.isLinear || placementState.isArea) && placementState.roadStart) updateLinePreview();
  }

  function nudgePlacement(dxCells, dzCells) {
    if (!placementState || placementState.isFixed) return;
    // هماهنگی کامل جهت فلش‌های جابه‌جایی با زاویه فعلی دوربین (شمال، جنوب، شرق، غرب)
    const snapYaw = Math.round(camYaw / (Math.PI * 0.5)) * (Math.PI * 0.5);
    const cosY = Math.round(Math.cos(snapYaw)), sinY = Math.round(Math.sin(snapYaw));
    const worldDx = dxCells * cosY + dzCells * sinY;
    const worldDz = -dxCells * sinY + dzCells * cosY;
    if (placementState.isLinear && (worldDx !== 0 || worldDz !== 0)) { lastRoadDirX = Math.sign(worldDx); lastRoadDirZ = Math.sign(worldDz); }
    updatePlacementPreviewPos(placementState.x + worldDx * GRID_SIZE, placementState.z + worldDz * GRID_SIZE);
    desiredTargetX = placementState.x; desiredTargetZ = placementState.z;
  }

  function rotatePlacement() {
    if (!placementState || placementState.isFixed || !placementState.mesh) return;
    placementState.rotY = ((placementState.rotY || 0) + Math.PI * 0.5) % (Math.PI * 2);
    const body = placementState.mesh.getObjectByName("buildingBody"); if (body) body.rotation.y = placementState.rotY;
    const tmp = placementState.tilesW; placementState.tilesW = placementState.tilesD; placementState.tilesD = tmp;
    updatePlacementPreviewPos(placementState.x, placementState.z);
  }

  function setRoadStartPoint() { if (!placementState || (!placementState.isLinear && !placementState.isArea)) return null; placementState.roadStart = { x: placementState.x, z: placementState.z }; updateLinePreview(); return placementState.roadStart; }
  function clearRoadStartPoint() { if (placementState) { placementState.roadStart = null; placementState.areaRect = null; } clearLinePreview(); }

  function activateChannelsAroundSmallPlazaIfTouching(list, targetRoad, touchedOut = null) {
    let activatedExtra = 0;
    for (const sp of list.filter(b => b.type === "small_plaza")) {
      if (boxesTouchCoords(targetRoad.x, targetRoad.z, targetRoad.tilesW || 1, targetRoad.tilesD || 1, sp.x, sp.z, sp.tilesW || 8, sp.tilesD || 8, 18)) {
        list.forEach(r => {
          if (isRoadType(r.type) && !r.hasChannel && boxesTouchCoords(r.x, r.z, r.tilesW || 1, r.tilesD || 1, sp.x, sp.z, sp.tilesW || 8, sp.tilesD || 8, 18)) {
            r.hasChannel = true;
            activatedExtra++;
            if (touchedOut) touchedOut.push(r);
          }
        });
      }
    }
    return activatedExtra;
  }

  function confirmRoadLine() {
    if (!placementState || (!placementState.isLinear && !placementState.isArea) || !placementState.roadStart) return { ok: false, reason: "ابتدا نقطه اول را ثبت کنید" };

    if (placementState.isArea) {
      const rect = computeFarmAreaRect(placementState.roadStart.x, placementState.roadStart.z, placementState.x, placementState.z);
      if (rect.tilesW < 2 || rect.tilesD < 2) return { ok: false, reason: "مزرعه باید حداقل ۲ خانه عرض و ۲ خانه طول داشته باشد" };
      if (!rect.valid) return { ok: false, reason: "در محدوده انتخابی مانع وجود دارد؛ محدوده سبز انتخاب کنید" };
      const newFarm = { id: "farm_" + Date.now() + "_" + Math.random().toString(36).slice(2, 5), type: "farm", name: "مزرعه", level: 1, tilesW: rect.tilesW, tilesD: rect.tilesD, rotY: 0, x: rect.centerX, z: rect.centerZ, cropType: null, cropProgress: 0, farmState: "empty", visualStage: 0, hasIrrigation: false };
      const list = loadSavedPlacedBuildings().slice(); list.push(newFarm);
      savePlacedBuildingsList(list);
      villageBuildings = loadSavedPlacedBuildings().slice();
      addBuildingMesh(newFarm);
      scheduleCitizensRefresh();
      cancelBuildingPlacement();
      return { ok: true, isFarmArea: true, building: newFarm };
    }

    const { def, tilesW, tilesD, roadStart, x: endX, z: endZ } = placementState;
    const step = def.type === "road_big" ? GRID_SIZE * 6 : def.type === "city_wall" ? GRID_SIZE * 2 : (def.type === "water_channel" && isOnMainRoadAt(roadStart.x, roadStart.z) && isOnMainRoadAt(endX, endZ) ? GRID_SIZE * 6 : GRID_SIZE);
    const evaluated = evaluateLinearPath(def.type, computeLinearPathPoints(roadStart.x, roadStart.z, endX, endZ, tilesW, tilesD, step), tilesW, tilesD);

    if (def.type === "road_delete") {
      let list = loadSavedPlacedBuildings().slice(), idsToDelete = new Set(), deletedObjs = [], mainBlocks = eng()?.getMainRoadChannels ? eng().getMainRoadChannels().slice() : [], mainBlocksChanged = false, clearPlazaRing = false, removedCount = 0;
      for (const item of evaluated) {
        if (!item.isDeleteTarget) continue;
        const hitRoad = findDeletableRoadAt(item.x, item.z, list);
        if (hitRoad && !idsToDelete.has(hitRoad.id)) { idsToDelete.add(hitRoad.id); deletedObjs.push(hitRoad); removedCount++; }
        if (findPlazaRingSegmentAt(item.x, item.z) >= 0 && (eng()?.getPlazaRingChannels?.().length || 0) > 0) clearPlazaRing = true;
        if (isOnMainRoadAt(item.x, item.z) && eng()?.getMainRoadBlockIndex) {
          const pos = mainBlocks.indexOf(eng().getMainRoadBlockIndex(item.x));
          if (pos >= 0) { mainBlocks.splice(pos, 1); mainBlocksChanged = true; removedCount++; }
        }
      }
      clearRoadStartPoint();
      if (idsToDelete.size > 0 || mainBlocksChanged || clearPlazaRing) {
        if (idsToDelete.size > 0) { list = list.filter(b => !idsToDelete.has(b.id)); savePlacedBuildingsList(list); }
        if (mainBlocksChanged && eng()?.saveMainRoadChannels) eng().saveMainRoadChannels(mainBlocks);
        if (clearPlazaRing && eng()?.savePlazaRingChannels) { eng().savePlazaRingChannels([]); removedCount++; }
        idsToDelete.forEach(id => removeBuildingMesh(id));
        villageBuildings = list.slice();
        if (clearPlazaRing) { const plaza = list.find(b => b.type === "central_plaza"); if (plaza) updateBuildingMesh(plaza); }
        if (mainBlocksChanged || clearPlazaRing) { try { rebuildMainRoad(); } catch (e) {} }
        if (deletedObjs.length) updateAdjacentRoadMeshes(deletedObjs, list);
        if (mainBlocksChanged || clearPlazaRing || deletedObjs.some(d => d.hasChannel)) {
          list.forEach(r => { if (r.hasChannel) updateBuildingMesh(r); });
        }
        refreshWarningSpritesOnly(list);
        scheduleCitizensRefresh();
        return { ok: true, count: removedCount, isDelete: true };
      }
      return { ok: false, reason: "در این مسیر هیچ راه یا جوی قابل حذفی پیدا نشد" };
    }

    if (def.type === "stone_paving") {
      const list = loadSavedPlacedBuildings().slice(); let placedCount = 0; const changedRoads = [];
      for (const item of evaluated) {
        if (!item.valid) continue;
        const rd = list.find(b => isRoadType(b.type) && Math.abs(item.x - b.x) <= ((b.tilesW || 1) * GRID_SIZE) * 0.5 + 2 && Math.abs(item.z - b.z) <= ((b.tilesD || 1) * GRID_SIZE) * 0.5 + 2);
        if (rd && !rd.hasPaving) { rd.hasPaving = true; placedCount++; changedRoads.push(rd); }
      }
      clearRoadStartPoint();
      if (placedCount > 0) {
        savePlacedBuildingsList(list);
        villageBuildings = loadSavedPlacedBuildings().slice();
        for (const rd of changedRoads) updateBuildingMesh(rd);
        return { ok: true, count: placedCount };
      }
      return { ok: false, reason: "روی راه‌های ساخته‌شده بکشید تا سنگ‌فرش شوند" };
    }

    if (def.type === "water_channel") {
      const list = loadSavedPlacedBuildings().slice(); let placedCount = 0;
      const changedRoads = new Map();
      let plazaRingChanged = false, mainRoadChanged = false;
      for (const item of evaluated) {
        if (!item.valid || !item.cand) continue;
        if (item.cand.kind === "plaza_ring" && eng()?.activateFullPlazaRingChannels) { eng().activateFullPlazaRingChannels(); plazaRingChanged = true; placedCount++; }
        else if (item.cand.kind === "main_block" && eng()?.addMainRoadChannelBlock) { if (eng().addMainRoadChannelBlock(item.x).added) { mainRoadChanged = true; placedCount++; } }
        else if (item.cand.kind === "road" && item.cand.road) {
          const rd = list.find(b => b.id === item.cand.road.id);
          if (rd) {
            if (!rd.hasChannel) { rd.hasChannel = true; placedCount++; changedRoads.set(rd.id, rd); }
            const extraTouched = [];
            placedCount += activateChannelsAroundSmallPlazaIfTouching(list, rd, extraTouched);
            extraTouched.forEach(er => changedRoads.set(er.id, er));
          }
        }
      }
      clearRoadStartPoint();
      if (placedCount > 0) {
        savePlacedBuildingsList(list);
        villageBuildings = loadSavedPlacedBuildings().slice();
        const changedArr = Array.from(changedRoads.values());
        for (const rd of changedArr) updateBuildingMesh(rd);
        if (changedArr.length) updateAdjacentRoadMeshes(changedArr, list, changedRoads.keys());
        if (plazaRingChanged) { const plaza = list.find(b => b.type === "central_plaza"); if (plaza) updateBuildingMesh(plaza); }
        if (plazaRingChanged || mainRoadChanged) { try { rebuildMainRoad(); } catch (e) {} }
        refreshWarningSpritesOnly(list);
        return { ok: true, count: placedCount };
      }
      return { ok: false, reason: "آب جوی تأمین نشده! مسیر باید به رودخانه، مظهر قنات فعال یا جوی آب‌دار وصل باشد" };
    }

    if (isRoadType(def.type)) {
      const hasWaterTile = evaluated.some(it => isRoadOverRiver(it.x, it.z, tilesD));
      if (hasWaterTile && evaluated.length > 0) {
        const firstPt = evaluated[0], lastPt = evaluated[evaluated.length - 1];
        const firstInWater = isRoadOverRiver(firstPt.x, firstPt.z, tilesD);
        const lastInWater = isRoadOverRiver(lastPt.x, lastPt.z, tilesD);
        if (firstInWater || lastInWater) {
          return { ok: false, reason: "پل روی رودخانه باید حتماً از یک ساحل خشک تا ساحل مقابل کشیده شود!" };
        }
      }
    }

    const list = loadSavedPlacedBuildings().slice(); let placedCount = 0; const now = Date.now(); const addedItems = [];
    for (const item of evaluated) {
      if (!item.valid) continue;
      const nb = { id: "ln_" + now + "_" + placedCount + "_" + Math.random().toString(36).slice(2, 5), type: def.type, name: def.name, level: 1, tilesW, tilesD, rotY: 0, x: item.x, z: item.z };
      list.push(nb);
      addedItems.push(nb);
      placedCount++;
    }
    clearRoadStartPoint();
    if (placedCount > 0) {
      savePlacedBuildingsList(list);
      villageBuildings = loadSavedPlacedBuildings().slice();
      const addedIds = [];
      for (const nb of addedItems) { addBuildingMesh(nb); addedIds.push(nb.id); }
      if (isRoadType(def.type) || def.type === "farm_road") {
        updateAdjacentRoadMeshes(addedItems, list, addedIds);
        refreshWarningSpritesOnly(list);
      }
      scheduleCitizensRefresh();
      return { ok: true, count: placedCount };
    }
    return { ok: false, reason: "هیچ قطعه جدیدی در این مسیر قابل ساخت نبود" };
  }

  function startBuildingPlacement(buildingDef, onConfirm, onCancel) {
    if (!scene || !THREE_LIB) return false;
    cancelBuildingPlacement();
    const type = buildingDef.type, isFixed = Boolean(buildingDef.fixedPosition || type === "central_plaza" || type === "darol_hokomeh" || type === "mosque");
    const isLinear = isLinearToolType(type), isArea = isAreaToolType(type);
    const [defTw, defTd] = getDefaultTiles(type);
    const tw = isArea ? 1 : (buildingDef.tilesW || defTw), td = isArea ? 1 : (buildingDef.tilesD || defTd);
    const mesh = createMesh(type, buildingDef.level || 1, true, tw, td, false, null, null, type === "water_channel");
    if (!mesh) return false;
    scene.add(mesh);

    lastRoadPos = null;
    let startX = isFixed ? (type === "central_plaza" ? PLAZA_FIXED_X : (type === "mosque" ? MOSQUE_FIXED_X : DAROL_FIXED_X)) : snapForTiles(targetX, tw);
    let startZ = isFixed ? (type === "central_plaza" ? PLAZA_FIXED_Z : (type === "mosque" ? MOSQUE_FIXED_Z : DAROL_FIXED_Z)) : snapForTiles(targetZ, td);

    let autoJumpCam = isFixed;
    if (typeof buildingDef.startX === "number" && typeof buildingDef.startZ === "number") { startX = snapForTiles(buildingDef.startX, tw); startZ = snapForTiles(buildingDef.startZ, td); }
    else if (type === "qanat_mother_well") { startX = snapForTiles(targetX, tw); startZ = snapForTiles(-36500, td); autoJumpCam = true; }
    else if (type === "stone_quarry") {
      const fMaxZ = getTerrain()?.FOOTHILL_MAX_BUILD_Z || -41500;
      startX = snapForTiles(targetX, tw); startZ = snapForTiles(fMaxZ + (td * GRID_SIZE) * 0.5 + 8, td);
      autoJumpCam = true;
    } else if (type === "woodcutter") {
      const bks = getRiverBanksSafe(targetX);
      startX = snapForTiles(targetX, tw); startZ = snapForTiles(bks.southZ + 220, td);
      autoJumpCam = true;
    } else if (type === "fishery") {
      const bks = getRiverBanksSafe(targetX);
      startX = snapForTiles(targetX, tw); startZ = snapForTiles(bks.northZ - (td * GRID_SIZE) * 0.5 - 24, td);
      autoJumpCam = true;
    } else if (type === "qanat_channel") {
      const refQ = loadSavedPlacedBuildings().filter(b => b.type === "qanat_channel" || b.type === "qanat_mother_well").sort((a, b) => b.z - a.z)[0];
      startX = refQ ? snapForTiles(refQ.x, tw) : snapForTiles(targetX, tw);
      startZ = refQ ? snapForTiles(refQ.z + (((refQ.tilesD || 1) + td) * GRID_SIZE * 0.5), td) : snapForTiles(-36200, td);
    } else if (type === "qanat_outlet") {
      const refQ = loadSavedPlacedBuildings().filter(b => b.type === "qanat_channel").sort((a, b) => b.z - a.z)[0];
      startX = refQ ? snapForTiles(refQ.x, tw) : snapForTiles(targetX, tw);
      startZ = refQ ? snapForTiles(refQ.z + (((refQ.tilesD || 1) + td) * GRID_SIZE * 0.5), td) : snapForTiles(-34200, td);
    }

    if (autoJumpCam) {
      desiredTargetX = startX; desiredTargetZ = startZ;
      targetCamDist = Math.min(targetCamDist, type === "central_plaza" ? 2400 : (isFixed ? 1850 : 1200));
    }
    placementState = { def: buildingDef, isFixed, isRoad: isRoadType(type) || type === "farm_road", isDelete: type === "road_delete", isLinear, isArea, roadStart: null, areaRect: null, tilesW: tw, tilesD: td, rotY: buildingDef.rotY || 0, mesh, x: startX, z: startZ, valid: true, onConfirm, onCancel };
    const body = mesh.getObjectByName("buildingBody"); if (body) body.rotation.y = placementState.rotY;
    updatePlacementPreviewPos(startX, startZ);
    return true;
  }

  function confirmBuildingPlacement(durationSec = 15) {
    if (!placementState) return { ok: false, reason: "حالت جانمایی فعال نیست" };
    const { def, tilesW, tilesD, rotY, x, z, isLinear, isArea, onConfirm } = placementState;
    if (isArea) return confirmRoadLine();

    if (def.type === "farm_irrigation") {
      const f = findFarmAt(x, z);
      if (!f) return { ok: false, reason: "نشانگر را روی یکی از مزارع قرار دهید" };
      const res = activateFarmIrrigation(f.id);
      return res.ok ? { ok: true, continuousRoad: true, building: res.farm } : res;
    }

    if (def.type === "road_delete") {
      if (!placementState.valid) return { ok: false, reason: "روی یک قطعه راه، رشته قنات یا جوی بزنید" };
      const list = loadSavedPlacedBuildings().slice(), targetRoad = findDeletableRoadAt(x, z, list);
      if (targetRoad) {
        const nextList = list.filter(b => b.id !== targetRoad.id);
        savePlacedBuildingsList(nextList);
        removeBuildingMesh(targetRoad.id);
        villageBuildings = nextList.slice();
        updateAdjacentRoadMeshes([targetRoad], nextList);
        if (targetRoad.hasChannel) nextList.forEach(r => { if (r.hasChannel) updateBuildingMesh(r); });
        refreshWarningSpritesOnly(nextList);
        scheduleCitizensRefresh();
        return { ok: true, continuousRoad: true, isDelete: true };
      }
      if (findPlazaRingSegmentAt(x, z) >= 0 && eng()?.savePlazaRingChannels) {
        eng().savePlazaRingChannels([]);
        const plaza = list.find(b => b.type === "central_plaza");
        if (plaza) updateBuildingMesh(plaza);
        try { rebuildMainRoad(); } catch (e) {}
        list.forEach(r => { if (r.hasChannel) updateBuildingMesh(r); });
        refreshWarningSpritesOnly(list);
        return { ok: true, continuousRoad: true, isDelete: true };
      }
      if (isOnMainRoadAt(x, z) && eng()?.getMainRoadBlockIndex && eng()?.getMainRoadChannels && eng()?.saveMainRoadChannels) {
        eng().saveMainRoadChannels(eng().getMainRoadChannels().filter(idx => idx !== eng().getMainRoadBlockIndex(x)));
        try { rebuildMainRoad(); } catch (e) {}
        list.forEach(r => { if (r.hasChannel) updateBuildingMesh(r); });
        refreshWarningSpritesOnly(list);
        return { ok: true, continuousRoad: true, isDelete: true };
      }
      return { ok: false, reason: "قطعه‌ای برای حذف پیدا نشد" };
    }

    if (isRoadType(def.type) && isRoadOverRiver(x, z, tilesD)) {
      return { ok: false, reason: "برای ساخت پل روی رودخانه، از «ثبت مبدا» در یک ساحل تا «مقصد» در ساحل مقابل بکشید!" };
    }

    if (!placementState.valid) {
      const t = def.type;
      if (t === "water_channel" && eng()?.canPlaceWaterChannelAt) return { ok: false, reason: eng().canPlaceWaterChannelAt(x, z).reason };
      const msg = t === "woodcutter" ? "کلبه هیزم‌شکن فقط در جنگل (سمت جنوب رودخانه) قابل ساخت است"
        : (t === "fishery" ? "کلبه صیادی فقط روی خشکی ساحل چسبیده به رودخانه قابل ساخت است"
        : (t === "stone_quarry" ? "معدن سنگ فقط در اولین ردیف چسبیده به کوه (بالای کوهپایه) قابل ساخت است"
        : (t === "watermill" ? "آسیاب آبی فقط کنار رودخانه، مظهر قنات یا جوی آب قابل ساخت است"
        : (t === "farm_road" ? "راه مزرعه فقط در کنار مزارع، خرمنگاه یا ادامه راه مزرعه قابل ساخت است"
        : (t === "qanat_mother_well" ? "مادرچاه را فقط می‌توان در کوهپایه قهوه‌ای (دقیقاً بعد از مرز زمین) ساخت"
        : (t === "qanat_channel" ? "رشته قنات فقط داخل کوهپایه قهوه‌ای و متصل به مادرچاه یا ادامه قنات ساخته می‌شود"
        : (t === "qanat_outlet" ? "مظهر قنات باید حتماً متصل به رشته قنات باشد" : "این نقطه قابل ساخت نیست؛ جای دیگری انتخاب کنید")))))));
      return { ok: false, reason: msg };
    }

    if (def.type === "stone_paving") {
      const list = loadSavedPlacedBuildings().slice();
      const rd = list.find(b => isRoadType(b.type) && Math.abs(x - b.x) <= ((b.tilesW || 1) * GRID_SIZE) * 0.5 + 2 && Math.abs(z - b.z) <= ((b.tilesD || 1) * GRID_SIZE) * 0.5 + 2);
      if (!rd) return { ok: false, reason: "سنگ‌فرش فقط روی راه‌های ساخته‌شده قرار می‌گیرد" };
      rd.hasPaving = true; savePlacedBuildingsList(list);
      villageBuildings = loadSavedPlacedBuildings().slice();
      updateBuildingMesh(rd);
      return { ok: true, building: rd, continuousRoad: true };
    }

    if (def.type === "water_channel") {
      const chk = eng()?.canPlaceWaterChannelAt?.(x, z);
      if (!chk || !chk.ok || !chk.candidate) return { ok: false, reason: chk?.reason || "آب جوی تأمین نشده است" };
      if (chk.candidate.kind === "plaza_ring" && eng()?.activateFullPlazaRingChannels) {
        eng().activateFullPlazaRingChannels();
        const curL = loadSavedPlacedBuildings();
        const plaza = curL.find(b => b.type === "central_plaza");
        if (plaza) updateBuildingMesh(plaza);
        try { rebuildMainRoad(); } catch (e) {}
        refreshWarningSpritesOnly(curL);
        return { ok: true, continuousRoad: true };
      }
      if (chk.candidate.kind === "main_block" && eng()?.addMainRoadChannelBlock) {
        eng().addMainRoadChannelBlock(x);
        try { rebuildMainRoad(); } catch (e) {}
        refreshWarningSpritesOnly();
        nudgePlacement((lastRoadDirX || 1) * (eng().MAIN_ROAD_CHANNEL_BLOCK_TILES || 6), 0);
        return { ok: true, continuousRoad: true };
      }
      const list = loadSavedPlacedBuildings().slice(), targetRoad = list.find(b => b.id === chk.candidate.road?.id);
      if (!targetRoad) return { ok: false, reason: "روی یک قطعه راه، راه اصلی یا دور میدان بزنید" };
      targetRoad.hasChannel = true;
      const touchedRoads = [targetRoad];
      activateChannelsAroundSmallPlazaIfTouching(list, targetRoad, touchedRoads);
      savePlacedBuildingsList(list);
      villageBuildings = loadSavedPlacedBuildings().slice();
      const skipSet = new Set();
      for (const r of touchedRoads) { updateBuildingMesh(r); skipSet.add(r.id); }
      updateAdjacentRoadMeshes(touchedRoads, list, skipSet);
      refreshWarningSpritesOnly(list);
      return { ok: true, building: targetRoad, continuousRoad: true };
    }

    const now = Date.now(), isReloc = Boolean(def.isRelocating);
    const newBld = { id: isReloc && def.originalId ? def.originalId : ("bld_" + now + "_" + Math.random().toString(36).slice(2, 5)), type: def.type, name: def.name || "سازه", level: def.level || 1, tilesW, tilesD, rotY: rotY || 0, x, z, serviceRadius: getRadiusForBuilding(def.type, def.level || 1, def.serviceRadius || 0) };
    if (def.type === "ab_anbar" && !isReloc) newBld.waterStored = 0;
    if (!isReloc && !isLinear && def.type !== "qanat_outlet") { newBld.targetLevel = 1; newBld.workMode = "build"; newBld.buildStartAt = now; newBld.buildEndAt = now + durationSec * 1000; }
    let list = loadSavedPlacedBuildings().slice();
    if (isReloc && def.originalId) list = list.filter(b => b.id !== def.originalId);
    if (def.type === "small_plaza") {
      // حذف راه‌های زیر میدان کوچک و ایجاد خودکار ۱ مربع راه دور تا دور آن
      const hwP = (tilesW * GRID_SIZE) * 0.5, hdP = (tilesD * GRID_SIZE) * 0.5;
      const removedUnder = [];
      list = list.filter(b => {
        const hit = isRoadType(b.type) && Math.abs(b.x - x) < hwP + ((b.tilesW || 1) * GRID_SIZE) * 0.5 - 1 && Math.abs(b.z - z) < hdP + ((b.tilesD || 1) * GRID_SIZE) * 0.5 - 1;
        if (hit) removedUnder.push(b);
        return !hit;
      });
      list.push(newBld);
      const addedRingRoads = [];
      const minX = x - hwP - GRID_SIZE * 0.5, maxX = x + hwP + GRID_SIZE * 0.5;
      const minZ = z - hdP - GRID_SIZE * 0.5, maxZ = z + hdP + GRID_SIZE * 0.5;
      const ringPts = [];
      for (let rx = minX; rx <= maxX + 1; rx += GRID_SIZE) { ringPts.push([rx, minZ], [rx, maxZ]); }
      for (let rz = minZ + GRID_SIZE; rz <= maxZ - GRID_SIZE + 1; rz += GRID_SIZE) { ringPts.push([minX, rz], [maxX, rz]); }
      ringPts.forEach(([rx, rz], ri) => {
        const sx = snapForTiles(rx, 1), sz = snapForTiles(rz, 1);
        const blocked = list.some(b => {
          const bw = ((b.tilesW || 1) * GRID_SIZE) * 0.5, bd = ((b.tilesD || 1) * GRID_SIZE) * 0.5;
          return Math.abs(sx - b.x) < (GRID_SIZE * 0.5 + bw - 2) && Math.abs(sz - b.z) < (GRID_SIZE * 0.5 + bd - 2);
        });
        if (!blocked && Math.abs(sz) >= MAIN_ROAD_HALF_W + GRID_SIZE * 0.5) {
          const rObj = { id: "sprd_" + now + "_" + ri, type: "road_small", name: "راه خاکی کوچه", level: 1, tilesW: 1, tilesD: 1, rotY: 0, x: sx, z: sz };
          list.push(rObj);
          addedRingRoads.push(rObj);
        }
      });
      savePlacedBuildingsList(list);
      villageBuildings = loadSavedPlacedBuildings().slice();
      removedUnder.forEach(r => removeBuildingMesh(r.id));
      addBuildingMesh(newBld);
      const ringSkip = [];
      addedRingRoads.forEach(r => { addBuildingMesh(r); ringSkip.push(r.id); });
      updateAdjacentRoadMeshes(addedRingRoads.concat(removedUnder), list, ringSkip);
      refreshWarningSpritesOnly(list);
      scheduleCitizensRefresh();
    } else {
      list.push(newBld); savePlacedBuildingsList(list);
      villageBuildings = loadSavedPlacedBuildings().slice();
      if (isReloc) {
        updateBuildingMesh(newBld);
        if (newBld.type === "water_well" || newBld.type === "ab_anbar" || newBld.type === "qanat_outlet") refreshWarningSpritesOnly(list);
        scheduleCitizensRefresh();
      } else if (def.type === "central_plaza") {
        addBuildingMesh(newBld);
        try { rebuildMainRoad(); } catch (e) {}
        refreshWarningSpritesOnly(list);
        scheduleCitizensRefresh();
      } else {
        addBuildingMesh(newBld);
        if (isRoadType(def.type) || def.type === "farm_road") {
          updateAdjacentRoadMeshes([newBld], list, [newBld.id]);
          refreshWarningSpritesOnly(list);
        } else if (def.type === "water_well" || def.type === "ab_anbar" || def.type === "qanat_outlet") {
          refreshWarningSpritesOnly(list);
        }
        scheduleCitizensRefresh();
      }
    }

    if (isLinear) {
      if (lastRoadPos) {
        const dx = x - lastRoadPos.x, dz = z - lastRoadPos.z;
        if (Math.abs(dx) > Math.abs(dz) && Math.abs(dx) >= GRID_SIZE * 0.5) { lastRoadDirX = Math.sign(dx); lastRoadDirZ = 0; }
        else if (Math.abs(dz) >= GRID_SIZE * 0.5) { lastRoadDirX = 0; lastRoadDirZ = Math.sign(dz); }
      }
      lastRoadPos = { x, z };
      const stepCells = def.type === "road_big" ? 6 : 1;
      nudgePlacement((lastRoadDirX || 0) * stepCells, (lastRoadDirZ || (lastRoadDirX ? 0 : 1)) * stepCells);
      return { ok: true, building: newBld, continuousRoad: true };
    }

    hideCoverageOverlay(true); clearLinePreview();
    if (scene && placementState.mesh) { scene.remove(placementState.mesh); eng()?.disposeObject3D?.(placementState.mesh); }
    placementState = null;
    if (typeof onConfirm === "function") onConfirm(newBld);
    return { ok: true, building: newBld, isRelocating: isReloc };
  }

  function cancelBuildingPlacement() {
    hideCoverageOverlay(true); clearLinePreview();
    if (!placementState) return;
    if (scene && placementState.mesh) { scene.remove(placementState.mesh); eng()?.disposeObject3D?.(placementState.mesh); }
    const cb = placementState.onCancel; placementState = null;
    if (typeof cb === "function") cb();
  }

  function ensureRayHelpers() {
    if (!THREE_LIB) return false;
    if (!sharedRaycaster) { sharedRaycaster = new THREE_LIB.Raycaster(); sharedNdcVec = new THREE_LIB.Vector2(); sharedGroundPlane = new THREE_LIB.Plane(new THREE_LIB.Vector3(0, 1, 0), 0); sharedHitVec = new THREE_LIB.Vector3(); }
    return true;
  }

  function raycastGroundPoint(clientX, clientY) {
    if (!camera || !canvas || !ensureRayHelpers()) return null;
    const rect = canvas.getBoundingClientRect();
    sharedNdcVec.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    sharedRaycaster.setFromCamera(sharedNdcVec, camera); sharedGroundPlane.constant = -currentLookY;
    return sharedRaycaster.ray.intersectPlane(sharedGroundPlane, sharedHitVec) ? sharedHitVec.clone() : null;
  }

  function pickPlacedBuildingAt(clientX, clientY) {
    if (!camera || !canvas || !ensureRayHelpers()) return null;
    const list = loadSavedPlacedBuildings(); if (!list.length) return null;
    const pt = raycastGroundPoint(clientX, clientY);
    if (pt) {
      const extraTol = Math.min(72, Math.max(10, camDist * 0.007));
      let best = null, bestDist = Infinity;
      for (const b of list) {
        const hw = ((b.tilesW || 2) * GRID_SIZE) * 0.5 + extraTol, hd = ((b.tilesD || 2) * GRID_SIZE) * 0.5 + extraTol;
        if (Math.abs(pt.x - b.x) <= hw && Math.abs(pt.z - b.z) <= hd) {
          const d = Math.hypot(pt.x - b.x, pt.z - b.z);
          if (d < bestDist) { bestDist = d; best = b; }
        }
      }
      if (best) return best;
    }
    if (nonRoadMeshes.length) {
      const rect = canvas.getBoundingClientRect();
      sharedNdcVec.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      sharedRaycaster.setFromCamera(sharedNdcVec, camera);
      const hits = sharedRaycaster.intersectObjects(nonRoadMeshes, true);
      if (hits.length) {
        let obj = hits[0].object;
        while (obj && (!obj.userData || !obj.userData.buildingId)) obj = obj.parent;
        if (obj?.userData?.buildingId) return list.find(b => b.id === obj.userData.buildingId) || null;
      }
    }
    return null;
  }

  function isPointerOverPreviewBody(clientX, clientY) {
    if (!placementState || placementState.isFixed || !placementState.mesh || !camera || !canvas || !ensureRayHelpers()) return false;
    const pt = raycastGroundPoint(clientX, clientY);
    return Boolean(pt && Math.abs(pt.x - placementState.x) <= Math.max(10, (placementState.tilesW * GRID_SIZE) * 0.5 - 4) && Math.abs(pt.z - placementState.z) <= Math.max(10, (placementState.tilesD * GRID_SIZE) * 0.5 - 4));
  }

  function ensureBgmPlaying() {
    if (isPageHidden) return;
    try {
      const s = getCachedSettings();
      if (s && s.muted) return;
      const bgm = document.getElementById("bgm-audio");
      if (bgm) {
        const m = (s && s.masterVol != null ? Number(s.masterVol) : 85) / 100;
        const mu = (s && s.musicVol != null ? Number(s.musicVol) : 70) / 100;
        bgm.volume = Math.max(0, Math.min(1, m * mu * 0.5));
        if (bgm.paused) bgm.play().catch(() => {});
      }
    } catch (e) {}
  }

  function handleVisibilityChange() {
    const hidden = document.hidden; isPageHidden = hidden;
    const bgm = document.getElementById("bgm-audio");
    if (hidden) {
      saveSessionState(true);
      if (bgm && !bgm.paused) { bgmPausedByHide = true; bgm.pause(); }
      if (riverAudio && !riverAudio.paused) riverAudio.pause();
      if (ambCtx && ambCtx.state === "running") ambCtx.suspend().catch(() => {});
      window.ABADINO_AUDIO?.stopAll?.();
    } else {
      lastTime = performance.now();
      _perfHudFrames = 0; _perfHudLastMs = 0;
      const stage = document.getElementById("stage-village");
      if (isVillageOpen && stage && !stage.classList.contains("hidden")) {
        if (bgmPausedByHide) { bgmPausedByHide = false; ensureBgmPlaying(); }
        if (ambCtx && ambCtx.state === "suspended") ambCtx.resume().catch(() => {});
        if (!animId && !isModalPaused) animId = requestAnimationFrame(animate);
      }
    }
  }

  function setModalPaused(paused) {
    isModalPaused = Boolean(paused);
    if (!isModalPaused) {
      _perfHudFrames = 0; _perfHudLastMs = 0;
      if (isVillageOpen && !isPageHidden && !animId) { lastTime = performance.now(); animId = requestAnimationFrame(animate); }
    }
  }

  function getAmbientVolumeScale() {
    if (isPageHidden) return 0;
    const s = getCachedSettings();
    if (s && s.muted) return 0;
    return Math.max(0, Math.min(1, ((s && s.masterVol != null ? Number(s.masterVol) : 85) / 100) * ((s && s.sfxVol != null ? Number(s.sfxVol) : 80) / 100)));
  }

  function ensureRiverAudio() { if (isPageHidden) return; if (!riverAudio) { riverAudio = new Audio("river.mp3"); riverAudio.loop = true; riverAudio.preload = "auto"; riverAudio.volume = 0; } if (!riverAudioUnlocked) riverAudio.play().then(() => { riverAudioUnlocked = true; }).catch(() => {}); }
  function stopRiverAudio() { if (riverAudio) { try { riverAudio.pause(); riverAudio.currentTime = 0; riverAudio.volume = 0; } catch (e) {} } riverAudioUnlocked = false; }

  function updateRiverAudio(dt) {
    const volScale = getAmbientVolumeScale(), distToWaterEdge = Math.max(0, Math.abs(targetZ - riverCenterZSafe(targetX)) - riverHalfWidthSafe(targetX));
    const isDry = Boolean(window.ABADINO_ECONOMY?.isDroughtNow?.() || getTerrain()?.isDroughtActive?.());
    let targetVol = 0;
    if (!isPageHidden && !isDry && distToWaterEdge < 4200 && camDist < 12000 && volScale > 0.001) targetVol = Math.max(0, Math.min(0.68, (1 - Math.min(1, distToWaterEdge / 4200)) * (1 - Math.min(1, Math.max(0, (camDist - 500) / 11500))) * volScale * 0.8));
    if (riverAudio) { if (targetVol > 0.005 && riverAudio.paused) riverAudio.play().catch(() => {}); riverAudio.volume = Math.max(0, Math.min(1, riverAudio.volume + (targetVol - riverAudio.volume) * Math.min(1, dt * 5.0))); if (riverAudio.volume < 0.002 && targetVol === 0 && !riverAudio.paused) riverAudio.pause(); }
    if (riverSynthGain && ambCtx) riverSynthGain.gain.value += (targetVol * 0.22 - riverSynthGain.gain.value) * Math.min(1, dt * 4.5);
  }

  function ensureAmbientAudio() {
    ensureBgmPlaying(); ensureRiverAudio(); if (ambRunning || isPageHidden) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext; if (!AudioCtx) return;
      if (!ambCtx) ambCtx = new AudioCtx(); if (ambCtx.state === "suspended") ambCtx.resume();
      ambMasterGain = ambCtx.createGain(); ambMasterGain.gain.value = 0.0001; ambMasterGain.connect(ambCtx.destination);
      const bufferSize = ambCtx.sampleRate * 2, noiseBuf = ambCtx.createBuffer(1, bufferSize, ambCtx.sampleRate), data = noiseBuf.getChannelData(0);
      let lastOut = 0; for (let i = 0; i < bufferSize; i++) { data[i] = ((lastOut + 0.02 * (Math.random() * 2 - 1)) / 1.02) * 2.5; lastOut = data[i] / 2.5; }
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
      const loadCdn = () => {
        const s2 = document.createElement("script"); s2.src = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
        s2.onload = () => resolve(window.THREE); s2.onerror = () => reject(new Error("Three.js load failed")); document.head.appendChild(s2);
      };
      const s = document.createElement("script"); s.src = "vendor/three.min.js";
      s.onload = () => resolve(window.THREE); s.onerror = loadCdn; document.head.appendChild(s);
    });
  }

  function hasMosqueBuilt() { const nr = eng()?.getNonRoadBuildings ? eng().getNonRoadBuildings() : villageBuildings; for (let i = 0; i < nr.length; i++) if (nr[i].type === "mosque") return true; return false; }

  function getMovingCaravanPositions() {
    const out = [];
    try {
      const wList = window.ABADINO_WILDLIFE?.getCaravanPositions?.() || window.ABADINO_WILDLIFE?.getActiveCaravans?.();
      if (Array.isArray(wList)) wList.forEach(c => { if (c && typeof c.x === "number" && typeof c.z === "number") out.push(c); });
      const cList = window.ABADINO_CITIZENS?.getCaravanPositions?.() || window.ABADINO_CITIZENS?.getActiveCaravans?.();
      if (Array.isArray(cList)) cList.forEach(c => { if (c && typeof c.x === "number" && typeof c.z === "number") out.push(c); });
    } catch (e) {}
    return out;
  }

  function setupVillageHUD() {
    const backBtn = document.getElementById("btn-village-back"); if (backBtn && backBtn.parentElement) backBtn.parentElement.style.display = "none";
    const oldCompass = document.getElementById("village-north-compass"); if (oldCompass) oldCompass.remove();
    const zoomInBtn = document.getElementById("btn-village-zoom-in"); if (!zoomInBtn || !zoomInBtn.parentElement) return;
    const compassBtn = document.createElement("button"); compassBtn.id = "village-north-compass"; compassBtn.className = "map-ctrl-btn"; compassBtn.title = "بازگشت به شمال";
    compassBtn.style.cssText = "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:3px 0;line-height:1;";
    compassBtn.innerHTML = '<svg id="village-compass-arrow" width="14" height="14" viewBox="0 0 24 24" style="filter:drop-shadow(0 1px 2px #000)"><polygon points="12,1 19,12 12,9 5,12" fill="#ef4444"/><polygon points="12,23 19,12 12,15 5,12" fill="#e2e8f0"/><circle cx="12" cy="12" r="2.2" fill="#facc15"/></svg><span style="font-family:Vazirmatn,sans-serif;font-size:8.5px;font-weight:900;color:#fef08a;text-shadow:0 1px 2px #000;">شمال</span>';
    compassBtn.addEventListener("click", () => {
      targetCamYaw = 0;
      const now = performance.now();
      if (now - _perfTapResetMs > 1800) _perfTapCount = 0;
      _perfTapResetMs = now;
      _perfTapCount++;
      if (_perfTapCount >= 5) {
        _perfTapCount = 0;
        _perfHudVisible = !_perfHudVisible;
        if (_perfHudVisible) {
          ensurePerfHud();
        } else if (_perfHudEl && _perfHudEl.parentNode) {
          _perfHudEl.parentNode.removeChild(_perfHudEl);
          _perfHudEl = null;
        }
      }
    });
    zoomInBtn.parentElement.insertBefore(compassBtn, zoomInBtn);
    cachedCompassArrowEl = document.getElementById("village-compass-arrow");
  }

  function updateShadowFrustum() {
    if (!sunLight || isDragging) return;
    if (isMobileDevice || graphicsQuality === "low") { if (sunLight.castShadow) sunLight.castShadow = false; return; }
    const shouldCastShadow = camDist < (graphicsQuality === "high" ? 9000 : 6200);
    if (sunLight.castShadow !== shouldCastShadow) sunLight.castShadow = shouldCastShadow;
    if (shouldCastShadow) {
      const shadowHalf = Math.min(2800, Math.max(300, Math.round((camDist * 1.05) / 150) * 150));
      if (Math.abs(targetX - lastShadowCamX) > shadowHalf * 0.35 || Math.abs(targetZ - lastShadowCamZ) > shadowHalf * 0.35 || Math.abs(shadowHalf - lastShadowHalf) > 400) {
        lastShadowCamX = targetX; lastShadowCamZ = targetZ; lastShadowHalf = shadowHalf;
        sunLight.shadow.camera.left = -shadowHalf; sunLight.shadow.camera.right = shadowHalf; sunLight.shadow.camera.top = shadowHalf; sunLight.shadow.camera.bottom = -shadowHalf;
        sunLight.shadow.camera.updateProjectionMatrix(); sunLight.target.position.set(targetX, currentLookY, targetZ);
      }
    }
  }

  function buildScene(THREE) {
    if (isSceneBuilt) return;
    THREE_LIB = THREE; graphicsQuality = readSavedGraphicsQuality();
    const t = getTerrain(), centerX = t ? t.VALLEY_CENTER_X : 0, centerZ = t ? t.VALLEY_CENTER_Z : 0, half = t ? t.VALLEY_HALF : 50000;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobileDevice, powerPreference: "high-performance", alpha: false, logarithmicDepthBuffer: false });
    renderer.shadowMap.enabled = !isMobileDevice && graphicsQuality !== "low";
    renderer.shadowMap.type = isMobileDevice ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    renderer.toneMapping = isMobileDevice ? THREE.LinearToneMapping : THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = isMobileDevice ? 1.0 : 1.1;

    scene = new THREE.Scene(); scene.background = new THREE.Color(0xc8a96e); scene.fog = new THREE.Fog(0xc8a96e, 18000, 65000);
    camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 3, 950000);
    hemiLight = new THREE.HemisphereLight(0xf6e3bc, 0x8a6a3d, 0.58); scene.add(hemiLight);
    sunLight = new THREE.DirectionalLight(0xf9dda0, 0.76);
    sunLight.position.set(4200, 6500, centerZ + 3500); sunLight.target.position.set(centerX, 0, centerZ);
    scene.add(sunLight.target); sunLight.castShadow = !isMobileDevice && graphicsQuality !== "low";
    const shadowRes = isMobileDevice ? 512 : 1024;
    sunLight.shadow.mapSize.width = shadowRes; sunLight.shadow.mapSize.height = shadowRes; sunLight.shadow.camera.near = 100; sunLight.shadow.camera.far = 65000; sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);
    lightningLight = new THREE.DirectionalLight(0xdbeafe, 0); lightningLight.position.set(centerX, 18000, centerZ); scene.add(lightningLight);
    applyGraphicsQuality(graphicsQuality);
    if (t) t.buildScene(THREE, scene, renderer, habitableHalfSize);
    if (window.ABADINO_WILDLIFE) { try { window.ABADINO_WILDLIFE.buildAll(THREE, { scene, valleyCenterX: centerX, valleyCenterZ: centerZ, valleyHalf: half, habitableHalfSize, getTerrainHeight: getTerrainHeightSafe, riverCenterZ: riverCenterZSafe, riverHalfWidth: t ? t.riverHalfWidth : null, squareDistFromCenter: squareDistSafe }); } catch (e) {} }
    if (window.ABADINO_CITIZENS) { try { window.ABADINO_CITIZENS.buildAll(THREE, { scene, getTerrainHeight: getTerrainHeightSafe }); } catch (e) {} }
    restorePlacedBuildings();
    isSceneBuilt = true;
  }

  function ensureCloudLayer() { if (cloudCanvas) return; cloudCanvas = document.createElement("canvas"); cloudCanvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:9999;pointer-events:none;"; document.body.appendChild(cloudCanvas); cloudCtx = cloudCanvas.getContext("2d"); }
  function startCloudTransition(onCovered, onCleared) {
    ensureCloudLayer(); cloudCanvas.width = window.innerWidth; cloudCanvas.height = window.innerHeight;
    onCloudsCoveredCallback = onCovered; onCloudsClearedCallback = onCleared || null; cloudPuffs = [];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) cloudPuffs.push({ nx: (c + 0.5) / 7 + (Math.random() - 0.5) * 0.08, ny: (r + 0.5) / 5 + (Math.random() - 0.5) * 0.08, rad: 185 + Math.random() * 95, speed: 0.82 + Math.random() * 0.4, bright: Math.random() > 0.45 });
    cloudActive = true; cloudPhase = "in"; cloudProgress = 0;
  }

  function renderClouds(dt) {
    if (!cloudActive || !cloudCtx) return;
    const w = cloudCanvas.width, h = cloudCanvas.height, diag = Math.hypot(w, h); cloudCtx.clearRect(0, 0, w, h);
    if (cloudPhase === "in") { cloudProgress = Math.min(1, cloudProgress + dt * 1.65); if (cloudProgress >= 1) { if (onCloudsCoveredCallback) { const cb = onCloudsCoveredCallback; onCloudsCoveredCallback = null; cb(); } cloudPhase = "out"; cloudProgress = 0; } }
    else { cloudProgress = Math.min(1, cloudProgress + dt * 1.15); if (cloudProgress >= 1) { cloudActive = false; cloudCtx.clearRect(0, 0, w, h); if (onCloudsClearedCallback) { const cb = onCloudsClearedCallback; onCloudsClearedCallback = null; cb(); } return; } }
    for (const p of cloudPuffs) {
      let cx = p.nx * w, cy = p.ny * h, alpha = 0.98;
      if (cloudPhase === "in") { const ease = 1 - Math.pow(1 - cloudProgress, 3), off = (1 - ease) * diag * 0.65 * p.speed; cx += (cx < w * 0.5 ? -off : off); cy += (cy < h * 0.5 ? -off * 0.4 : off * 0.4); alpha = Math.min(0.99, ease * 1.2); }
      else { const ease = Math.pow(cloudProgress, 2.1), off = ease * diag * 0.88 * p.speed; cx += (cx < w * 0.5 ? -off : off); cy += (cy < h * 0.5 ? -off * 0.35 : off * 0.35); alpha = Math.max(0, 1 - ease * 1.05); }
      const r = p.rad * Math.max(w, h) / 560, grad = cloudCtx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
      grad.addColorStop(0, p.bright ? `rgba(255,252,245,${alpha})` : `rgba(240,234,222,${alpha})`); grad.addColorStop(0.6, `rgba(218,209,194,${alpha * 0.82})`); grad.addColorStop(1, "rgba(180,168,150,0)");
      cloudCtx.fillStyle = grad; cloudCtx.beginPath(); cloudCtx.arc(cx, cy, r, 0, Math.PI * 2); cloudCtx.fill();
    }
  }

  function playCinematicShot(opts = {}) {
    const durationMs = Math.max(1200, Number(opts.durationMs) || 4000);
    cinematicState = {
      startMs: performance.now(),
      durationMs,
      orbitSpeed: Number(opts.orbitSpeed) || 0,
      onDone: typeof opts.onDone === "function" ? opts.onDone : null
    };
    isDragging = false;
    isRightRotating = false;
    isDraggingBuilding = false;
    panVelX = 0;
    panVelZ = 0;
    if (typeof opts.x === "number") desiredTargetX = opts.x;
    if (typeof opts.z === "number") desiredTargetZ = opts.z;
    if (typeof opts.dist === "number") targetCamDist = Math.max(MIN_CAM_DIST, Math.min(getDynamicMaxCamDist(), opts.dist));
    if (typeof opts.yaw === "number") targetCamYaw = opts.yaw;
    if (typeof opts.pitchOffset === "number") targetPitchOffset = opts.pitchOffset;
  }

  function stopCinematicShot(invokeDone = false) {
    if (!cinematicState) return;
    const cb = cinematicState.onDone;
    cinematicState = null;
    if (invokeDone && typeof cb === "function") {
      try { cb(); } catch (e) {}
    }
  }

  function updateCamera(dt) {
    if (cinematicState) {
      const elapsed = performance.now() - cinematicState.startMs;
      if (cinematicState.orbitSpeed) targetCamYaw += cinematicState.orbitSpeed * dt;
      if (elapsed >= cinematicState.durationMs) {
        stopCinematicShot(true);
      }
    }
    if (!camera) return;
    if (!Number.isFinite(desiredTargetX)) desiredTargetX = 0;
    if (!Number.isFinite(desiredTargetZ)) desiredTargetZ = 0;
    if (!Number.isFinite(targetX)) targetX = desiredTargetX;
    if (!Number.isFinite(targetZ)) targetZ = desiredTargetZ;
    if (!Number.isFinite(panVelX)) panVelX = 0;
    if (!Number.isFinite(panVelZ)) panVelZ = 0;
    if (!Number.isFinite(targetCamDist)) targetCamDist = 3000;
    if (!Number.isFinite(camDist)) camDist = targetCamDist;
    if (!Number.isFinite(targetCamYaw)) targetCamYaw = 0;
    if (!Number.isFinite(camYaw)) camYaw = targetCamYaw;
    if (!Number.isFinite(targetPitchOffset)) targetPitchOffset = 0;
    if (!Number.isFinite(userPitchOffset)) userPitchOffset = 0;
    if (!Number.isFinite(currentLookY)) currentLookY = 0;
    if (!isDragging && !isDraggingBuilding && (Math.abs(panVelX) > 0.35 || Math.abs(panVelZ) > 0.35)) {
      desiredTargetX += panVelX * dt; desiredTargetZ += panVelZ * dt;
      const friction = Math.exp(-5.4 * dt); panVelX *= friction; panVelZ *= friction;
      if (Math.abs(panVelX) <= 0.35) panVelX = 0; if (Math.abs(panVelZ) <= 0.35) panVelZ = 0;
    }
    const zoomSmooth = 1 - Math.exp(-12.5 * dt), maxDist = getDynamicMaxCamDist();
    targetCamDist = Math.max(MIN_CAM_DIST, Math.min(maxDist, targetCamDist));
    camDist += (targetCamDist - camDist) * zoomSmooth;
    userPitchOffset += (targetPitchOffset - userPitchOffset) * zoomSmooth;
    if (isRotationLockedByZoom()) targetCamYaw = 0;
    camYaw += (targetCamYaw - camYaw) * zoomSmooth;
    if (cachedCompassArrowEl) cachedCompassArrowEl.style.transform = `rotate(${(camYaw * 180 / Math.PI).toFixed(1)}deg)`;
    clampTargetToZoomBounds();
    const panSmooth = 1 - Math.exp(-(isDragging ? 24 : 13.5) * dt);
    targetX += (desiredTargetX - targetX) * panSmooth; targetZ += (desiredTargetZ - targetZ) * panSmooth;
    const desiredNear = Math.max(4, Math.min(4000, camDist * 0.025));
    if (Math.abs(desiredNear - lastCamNear) > lastCamNear * 0.25) { lastCamNear = desiredNear; camera.near = desiredNear; camera.far = Math.max(12000, Math.min(950000, camDist * 2.8)); camera.updateProjectionMatrix(); }
    if (scene && scene.fog && scene.fog.isFog) { scene.fog.near = camDist * 1.15; scene.fog.far = Math.max(16000, camDist * 3.2); }
    currentLookY += (Math.max(0, getTerrainHeightSafe(targetX, targetZ)) - currentLookY) * zoomSmooth;
    const zoomRatio = Math.min(1, Math.max(0, (camDist - 1200) / Math.max(10000, maxDist - 1200)));
    const basePitch = 0.60 + zoomRatio * 0.68, pitch = Math.max(0.14, Math.min(basePitch, basePitch + userPitchOffset));
    const horizDist = Math.cos(pitch) * camDist;
    camera.position.set(targetX + Math.sin(camYaw) * horizDist, currentLookY + Math.sin(pitch) * camDist, targetZ + Math.cos(camYaw) * horizDist);
    camera.lookAt(targetX, currentLookY, targetZ);
  }

  function ensurePerfHud() {
    if (!_perfHudVisible) return null;
    if (_perfHudEl) return _perfHudEl;
    const el = document.createElement("div");
    el.id = "abadino-perf-debug-bar";
    el.dir = "ltr";
    el.title = "برای تغییر حالت نمایش کلیک کنید";
    el.style.cssText = "position:fixed;top:64px;left:8px;z-index:9500;background:rgba(10,14,22,0.82);color:#e2e8f0;font-family:monospace;font-size:11px;line-height:1.45;padding:5px 8px;border-radius:8px;border:1px solid rgba(148,163,184,0.35);backdrop-filter:blur(4px);user-select:none;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,0.35);";
    el.textContent = "FPS: -- | DC: --";
    el.addEventListener("click", (e) => {
      e.stopPropagation();
      _perfHudExpanded = !_perfHudExpanded;
    });
    document.body.appendChild(el);
    _perfHudEl = el;
    return el;
  }

  function removePerfHud() {
    if (_perfHudEl && _perfHudEl.parentNode) _perfHudEl.parentNode.removeChild(_perfHudEl);
    _perfHudEl = null;
    _perfHudFrames = 0;
    _perfHudLastMs = 0;
    _fpsFrames = 0;
    _fpsLastMs = 0;
  }

  function updateDynamicResolution(now) {
    if (!isVillageOpen || !renderer || isPageHidden || isModalPaused) return;
    _fpsFrames++;
    if (!_fpsLastMs) { _fpsLastMs = now; return; }
    const elapsed = now - _fpsLastMs;
    if (elapsed < 1000) return;
    const fps = (_fpsFrames * 1000) / Math.max(1, elapsed);
    _fpsFrames = 0;
    _fpsLastMs = now;

    if (fps < 26) {
      _fpsLowStreak++;
      _fpsHighStreak = 0;
      if (_fpsLowStreak >= 5) {
        _fpsLowStreak = 0;
        if (_dynScaleIdx < _DYN_SCALES.length - 1) {
          _dynScaleIdx++;
          applyDynamicPixelRatio();
        }
        if (_dynScaleIdx === _DYN_SCALES.length - 1) _autoLowQuality = true;
      }
    } else if (fps >= 52) {
      _fpsHighStreak++;
      _fpsLowStreak = 0;
      if (_fpsHighStreak >= 8 && _dynScaleIdx > 0) {
        _fpsHighStreak = 0;
        _dynScaleIdx--;
        if (_dynScaleIdx === 0) _autoLowQuality = false;
        applyDynamicPixelRatio();
      }
    } else {
      _fpsLowStreak = Math.max(0, _fpsLowStreak - 1);
      _fpsHighStreak = 0;
    }
  }

  function updatePerfHud(now) {
    if (!isVillageOpen || !renderer) return;
    updateDynamicResolution(now);
    if (!_perfHudVisible) return;
    _perfHudFrames++;
    if (!_perfHudLastMs) { _perfHudLastMs = now; return; }
    const elapsed = now - _perfHudLastMs;
    if (elapsed < 500) return;
    const fps = Math.round((_perfHudFrames * 1000) / Math.max(1, elapsed));
    _perfHudFrames = 0;
    _perfHudLastMs = now;

    const el = ensurePerfHud();
    if (!el) return;
    const info = renderer.info || {};
    const calls = info.render?.calls ?? 0;
    const tris = info.render?.triangles ?? 0;
    const geos = info.memory?.geometries ?? 0;

    const fpsColor = fps >= 45 ? "#4ade80" : (fps >= 25 ? "#facc15" : "#f87171");
    const dcColor = calls <= 300 ? "#4ade80" : (calls <= 700 ? "#facc15" : "#f87171");

    if (_perfHudExpanded) {
      el.innerHTML =
        `<span style="color:${fpsColor};font-weight:700">FPS: ${fps}</span> | ` +
        `<span style="color:${dcColor};font-weight:700">DC: ${calls}</span> | ` +
        `Tri: ${(tris / 1000).toFixed(1)}K<br>` +
        `Mesh: ${placedMeshes.length} (All:${villageBuildings.length}) | Geo: ${geos} | PR: ${currentPixelRatio}` +
        (_lastSpikeText && (now - _lastSpikeMs) < 12000 ? `<br><span style="color:#fb923c;font-weight:700">Spike: ${_lastSpikeText}</span>` : "");
    } else {
      el.innerHTML =
        `<span style="color:${fpsColor};font-weight:700">FPS:${fps}</span> | ` +
        `<span style="color:${dcColor};font-weight:700">DC:${calls}</span>`;
    }
  }

  let lastTime = performance.now();
  function animate(now) {
    if (isPageHidden || (isModalPaused && !cloudActive)) { animId = null; return; }
    // Mobile thermal & battery cap: max 60 FPS (prevents 120Hz GPU overheating & thermal throttling)
    if (isMobileDevice && (now - lastTime) < 16.0) {
      animId = requestAnimationFrame(animate);
      return;
    }
    animId = requestAnimationFrame(animate);
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
    lastTime = now; const nowSec = now * 0.001, nowMs = Date.now(); frameCounter++;
    if (renderer && scene && camera) {
      updateCamera(dt); updateShadowFrustum(); updateAmbientAudio(dt);
      try { eng()?.updateWaterChannels?.(dt, nowSec); } catch (e) {}
      const activeCvs = (frameCounter % 10 === 0) ? getMovingCaravanPositions() : null;
      const hasCaravanInVillage = activeCvs ? activeCvs.some(c => Math.abs(c.x) < 12000) : undefined;
      const shouldAnimateStructures = camDist < (isMobileDevice ? 5000 : 8500);
      if (shouldAnimateStructures && (!isMobileDevice || frameCounter % 2 === 0)) {
        const effDt = isMobileDevice ? dt * 2 : dt;
        try { ext()?.updateAnimations?.(effDt, nowSec, placedMeshes, hasCaravanInVillage); } catch (e) {}
        try { ext2()?.updateAnimations?.(effDt, nowSec, placedMeshes); } catch (e) {}
        try { ext3()?.updateAnimations?.(effDt, nowSec, placedMeshes, hasCaravanInVillage); } catch (e) {}
      }
      const _t0 = performance.now();
      try { updateFarmingAndThreshing(dt); } catch (e) {}
      const _tFarm = performance.now() - _t0;
      // Factor 4 & 5: LOD بر اساس فاصله + Dynamic Culling متناسب با زوم + سایه فقط برای سازه‌های نزدیک (دسکتاپ)
      if (frameCounter % 15 === 0) {
        try { eng()?.updateInstancedRoadsLOD?.(camDist); } catch (e) {}
        const lodMaxSq = _autoLowQuality ? 0 : (3500 * 3500);
        const allowLodByZoom = !_autoLowQuality && camDist < 6500;
        const useFarProxy = (nonRoadMeshes.length + (eng()?.getNonRoadBuildings?.().length || 0)) > 60 && camDist > 26000;
        try { eng()?.updateInstancedBuildingsVisibility?.(!useFarProxy); } catch (e) {}
        const cullDist = nonRoadMeshes.length <= 60 ? Math.max(28000, camDist * 2.4) : Math.min(28000, Math.max(9500, camDist * 1.9));
        const cullDistSq = cullDist * cullDist;
        const shadowActive = !isMobileDevice && Boolean(sunLight && sunLight.castShadow);
        const shadowDistSq = 3200 * 3200;

        for (let i = 0; i < nonRoadMeshes.length; i++) {
          const m = nonRoadMeshes[i];
          if (!m) continue;
          const dx = m.position.x - targetX;
          const dz = m.position.z - targetZ;
          const dSq = dx * dx + dz * dz;

          const vis = !useFarProxy && (dSq <= cullDistSq);
          if (m.visible !== vis) m.visible = vis;
          if (!vis) continue;

          const dGrp = m.userData.lodDetail;
          if (dGrp) dGrp.visible = allowLodByZoom && dSq <= lodMaxSq;

          if (shadowActive) {
            const wantShadow = dSq <= shadowDistSq;
            if (m.userData._castShadowState !== wantShadow) {
              m.userData._castShadowState = wantShadow;
              m.traverse(ch => { if (ch.isMesh && ch.castShadow !== wantShadow) ch.castShadow = wantShadow; });
            }
          }
        }
      }

      // چرخه ۴مرحله‌ای شب و روز (صبح، ظهر، غروب، شب) فقط با تغییر رنگ نور و مه (بدون نور پویا و بدون افت FPS)
      if (frameCounter % 30 === 0) {
        const s = getCachedSettings();
        const useRealDN = Boolean(s && s.realDayNight);
        const hr = useRealDN ? new Date().getHours() : 12;
        const isNight = useRealDN && (hr < 6 || hr >= 20);
        eng()?.setNightLighting?.(isNight);
        if (scene && sunLight && hemiLight) {
          let bgHex = 0xc8a96e, sunHex = 0xf9dda0, sunInt = 0.76, hemiSky = 0xf6e3bc, hemiGnd = 0x8a6a3d, hemiInt = 0.58;
          if (useRealDN) {
            if (hr >= 6 && hr < 10) {
              // صبح: نور گرم و ملایم طلایی
              bgHex = 0xd9b68c; sunHex = 0xffd29d; sunInt = 0.70; hemiSky = 0xffe4c4; hemiGnd = 0x7c5f3b; hemiInt = 0.56;
            } else if (hr >= 10 && hr < 17) {
              // ظهر: نور روشن‌تر
              bgHex = 0xc8a96e; sunHex = 0xfff1c4; sunInt = 0.82; hemiSky = 0xf8e9c8; hemiGnd = 0x8f7044; hemiInt = 0.62;
            } else if (hr >= 17 && hr < 20) {
              // غروب: نور نارنجی و گرم
              bgHex = 0xb56b45; sunHex = 0xff8c42; sunInt = 0.64; hemiSky = 0xf5a97f; hemiGnd = 0x5c3c2e; hemiInt = 0.48;
            } else {
              // شب: آسمان سرمه‌ای تیره و مهتاب آرام
              bgHex = 0x162033; sunHex = 0x8ab4f8; sunInt = 0.28; hemiSky = 0x334155; hemiGnd = 0x0f172a; hemiInt = 0.34;
            }
          }
          if (scene.background && scene.background.isColor) scene.background.setHex(bgHex);
          if (scene.fog && scene.fog.color) scene.fog.color.setHex(bgHex);
          sunLight.color.setHex(sunHex); sunLight.intensity = sunInt;
          hemiLight.color.setHex(hemiSky); hemiLight.groundColor.setHex(hemiGnd); hemiLight.intensity = hemiInt;
        }
      }
      const _tEco0 = performance.now();
      ecoTickAccum += dt;
      if (window.ABADINO_ECONOMY && ecoTickAccum >= 0.5) {
        const ecoStep = ecoTickAccum;
        ecoTickAccum = 0;
        try { window.ABADINO_ECONOMY.tick(ecoStep); } catch (e) { _lastSpikeText = 'EcoErr: ' + (e?.message || e); _lastSpikeMs = now; }
      }
      const _tEco = performance.now() - _tEco0;
      if (shouldAnimateStructures) { for (const f of animatedFlags) { if (f && f.mesh) f.mesh.rotation.y = Math.sin(nowSec * 3.2 + f.phase) * 0.22; } }
      let completedIds = [];
      for (const site of activeWorkSites) {
        const b = site.building, total = Math.max(1000, (b.buildEndAt || 0) - (b.buildStartAt || 0)), pct = Math.min(1, Math.max(0, (nowMs - (b.buildStartAt || 0)) / total));
        if (b.workMode === "build" && site.bodyMesh) site.bodyMesh.scale.y = 0.22 + pct * 0.78;
        for (const w of site.workers) { const swing = Math.sin(nowSec * 8.5 + w.phase); w.armPivot.rotation.x = -0.6 + swing * 0.85; w.spark.visible = swing > 0.65; }
        if (nowMs >= b.buildEndAt) completedIds.push(site.buildingId);
      }
      if (completedIds.length) completedIds.forEach(id => finishBuildingWorkNow(id));
      const t = getTerrain();
      const _tTer0 = performance.now();
      if (t) { try { t.update(dt, nowSec, {
        THREE: THREE_LIB, scene, camera, sunLight, hemiLight, lightningLight, targetX, targetZ, currentLookY, camDist,
        onLightning: () => { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.playThunder(); if (api && api.onLightningFlash) api.onLightningFlash(); },
        onWeatherRainChange: r => { currentRainIntensity = r; },
        onDroughtChange: active => { window.ABADINO_ECONOMY?.setExternalDrought?.(active); updateWaterSensitiveMeshes(); window.ABADINO_VILLAGE_HUD?.onDroughtChange?.(active); }
      }); } catch (e) { _lastSpikeText = 'TerErr: ' + (e?.message || e); _lastSpikeMs = now; } }
      const _tTer = performance.now() - _tTer0;
      if (window.ABADINO_AUDIO && (!isMobileDevice || frameCounter % 3 === 0)) {
        try {
          window.ABADINO_AUDIO.updateScheduledEvents(new Date(), hasMosqueBuilt());
          window.ABADINO_AUDIO.updateSpatial(dt * (isMobileDevice ? 3 : 1), { targetX, targetZ, camDist, minCamDist: MIN_CAM_DIST, riverZAtX: 9999999, rainIntensity: currentRainIntensity, buildings: (eng()?.getNonRoadBuildings ? eng().getNonRoadBuildings() : villageBuildings), caravans: getMovingCaravanPositions() });
        } catch (e) { _lastSpikeText = 'AudErr: ' + (e?.message || e); _lastSpikeMs = now; }
      }
      const _tWild0 = performance.now();
      if (window.ABADINO_WILDLIFE) {
        try { window.ABADINO_WILDLIFE.update(dt, nowSec, { camDist, targetX, targetZ, valleyCenterX: t ? t.VALLEY_CENTER_X : 0, valleyCenterZ: t ? t.VALLEY_CENTER_Z : 0, valleyHalf: t ? t.VALLEY_HALF : 50000, habitableHalfSize, villageBuiltRadius, getTerrainHeight: getTerrainHeightSafe, riverCenterZ: riverCenterZSafe, riverHalfWidth: t ? t.riverHalfWidth : null, squareDistFromCenter: squareDistSafe }); } catch (e) {}
      }
      const _tWild = performance.now() - _tWild0;
      const _tCit0 = performance.now();
      if (window.ABADINO_CITIZENS) {
        try { window.ABADINO_CITIZENS.update(dt, nowSec, { camDist, targetX, targetZ }); } catch (e) {}
      }
      const _tCit = performance.now() - _tCit0;
      if (_roadsInstancedDirty) flushInstancedRoads();
      if (_instancedBuildingsDirty) flushInstancedBuildings();
      const _tRen0 = performance.now();
      renderer.render(scene, camera);
      const _tRen = performance.now() - _tRen0;
      const _tTot = performance.now() - _t0;
      if (_tTot > 28) {
        const parts = [["Eco", _tEco], ["Farm", _tFarm], ["Ter", _tTer], ["Wild", _tWild], ["Cit", _tCit], ["Ren", _tRen]];
        parts.sort((a, b) => b[1] - a[1]);
        _lastSpikeText = `${parts[0][0]} ${Math.round(parts[0][1])}ms / Tot ${Math.round(_tTot)}ms`;
        _lastSpikeMs = now;
      }
      updatePerfHud(now);
      saveSessionState(false);
    }
    try { renderClouds(dt); } catch (e) {}
  }

  function handleCanvasTap(clientX, clientY) {
    if (cinematicState) return;
    if (placementState) { if (placementState.isFixed) return; const hit = raycastGroundPoint(clientX, clientY); if (hit) updatePlacementPreviewPos(hit.x, hit.z); return; }
    if (!globalCoverageMode.active) hideCoverageOverlay(false);
    const bld = pickPlacedBuildingAt(clientX, clientY);
    if (bld) {
      if (!globalCoverageMode.active) {
        const eco = window.ABADINO_ECONOMY;
        if (eco?.SERVICE_PROVIDERS?.[bld.type]) {
          showProviderCoverageForBuilding(bld.id);
        } else if (eco?.BUILDING_NEEDS?.[bld.type]) {
          showNeedsCoverageForBuilding(bld.id);
        } else {
          const rad = getRadiusForBuilding(bld.type, bld.level || 1, bld.serviceRadius || 0);
          if (rad) showServiceRadiusOverlay(bld.x, bld.z, rad, getServiceColorHexForType(bld.type));
        }
      }
      if (window.ABADINO_VILLAGE_HUD?.showBuildingActionBar) window.ABADINO_VILLAGE_HUD.showBuildingActionBar(bld);
      else if (window.ABADINO_VILLAGE_HUD?.showBuildingInspectCard) window.ABADINO_VILLAGE_HUD.showBuildingInspectCard(bld);
    } else window.ABADINO_VILLAGE_HUD?.hideBuildingActionBar?.();
  }

  function applyRotatedPan(screenDx, screenDy, panSpeed) {
    const now = performance.now(), dtMove = Math.max(0.006, Math.min(0.08, (now - lastPanMoveTime) * 0.001));
    lastPanMoveTime = now;
    const cosY = Math.cos(camYaw), sinY = Math.sin(camYaw);
    const localX = -screenDx * panSpeed, localZ = -screenDy * panSpeed * 1.25;
    const worldDx = localX * cosY + localZ * sinY, worldDz = -localX * sinY + localZ * cosY;
    desiredTargetX += worldDx; desiredTargetZ += worldDz; clampTargetToZoomBounds();
    smoothVelX = smoothVelX * 0.58 + (worldDx / dtMove) * 0.42;
    smoothVelZ = smoothVelZ * 0.58 + (worldDz / dtMove) * 0.42;
  }

  function bindCapacitorLifecycle() {
    try {
      const CapApp = window.Capacitor?.Plugins?.App;
      if (CapApp && typeof CapApp.addListener === "function") {
        CapApp.addListener("appStateChange", ({ isActive }) => {
          if (!isActive) { saveSessionState(true); handleVisibilityChange(); }
          else {
            isPageHidden = false; lastTime = performance.now();
            _perfHudFrames = 0; _perfHudLastMs = 0;
            const stage = document.getElementById("stage-village");
            if (isVillageOpen && stage && !stage.classList.contains("hidden")) {
              if (bgmPausedByHide) { bgmPausedByHide = false; ensureBgmPlaying(); }
              if (ambCtx && ambCtx.state === "suspended") ambCtx.resume().catch(() => {});
              if (!animId && !isModalPaused) animId = requestAnimationFrame(animate);
            }
          }
        });
      }
    } catch (e) {}
  }

  function bindControls() {
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", () => { saveSessionState(true); handleVisibilityChange(); });
    window.addEventListener("blur", () => { saveSessionState(true); });
    bindCapacitorLifecycle();
    canvas.style.touchAction = "none";
    window.addEventListener("resize", () => { if (renderer && camera) { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setPixelRatio(currentPixelRatio); renderer.setSize(window.innerWidth, window.innerHeight, false); } if (cloudCanvas) { cloudCanvas.width = window.innerWidth; cloudCanvas.height = window.innerHeight; } });

    canvas.addEventListener("contextmenu", e => e.preventDefault());
    canvas.addEventListener("mousedown", e => {
      if (cinematicState) return;
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio();
      pointerDownX = dragStartX = e.clientX; pointerDownY = dragStartY = e.clientY;
      panVelX = 0; panVelZ = 0; smoothVelX = 0; smoothVelZ = 0; lastPanMoveTime = performance.now();
      if (e.button === 2) { if (!isRotationLockedByZoom()) isRightRotating = true; return; }
      if (placementState && !placementState.isFixed && isPointerOverPreviewBody(e.clientX, e.clientY)) { isDraggingBuilding = true; isDragging = false; return; }
      isDragging = true; isDraggingBuilding = false;
    });
    window.addEventListener("mousemove", e => {
      if (isRightRotating) { if (!isRotationLockedByZoom()) targetCamYaw -= (e.clientX - dragStartX) * 0.006; dragStartX = e.clientX; dragStartY = e.clientY; return; }
      if (isDraggingBuilding && placementState && !placementState.isFixed) { const _n = performance.now(); if (_n - (placementState._lastDragMs || 0) >= 45) { placementState._lastDragMs = _n; const hit = raycastGroundPoint(e.clientX, e.clientY); if (hit) updatePlacementPreviewPos(hit.x, hit.z); } return; }
      if (!isDragging || camDist >= getDynamicMaxCamDist() * 0.96) return;
      applyRotatedPan(e.clientX - dragStartX, e.clientY - dragStartY, camDist * 0.0016);
      dragStartX = e.clientX; dragStartY = e.clientY;
    });
    window.addEventListener("mouseup", e => {
      if (isDragging) {
        if (Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY) < 10) handleCanvasTap(e.clientX, e.clientY);
        else if ((performance.now() - lastPanMoveTime) < 90) { panVelX = smoothVelX * 0.72; panVelZ = smoothVelZ * 0.72; }
      }
      isDragging = false; isRightRotating = false; isDraggingBuilding = false;
    });
    canvas.addEventListener("wheel", e => { e.preventDefault(); if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio(); targetCamDist = Math.max(MIN_CAM_DIST, Math.min(getDynamicMaxCamDist(), targetCamDist * (e.deltaY > 0 ? 1.24 : 0.78))); }, { passive: false });

    canvas.addEventListener("touchstart", e => {
      if (cinematicState) return;
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio();
      if (e.touches.length === 1) {
        twoFingerMode = null; panVelX = 0; panVelZ = 0; smoothVelX = 0; smoothVelZ = 0; lastPanMoveTime = performance.now();
        pointerDownX = dragStartX = e.touches[0].clientX; pointerDownY = dragStartY = e.touches[0].clientY;
        if (placementState && !placementState.isFixed && isPointerOverPreviewBody(dragStartX, dragStartY)) { isDraggingBuilding = true; isDragging = false; return; }
        isDragging = true; isDraggingBuilding = false;
      } else if (e.touches.length === 2) {
        isDragging = false; isDraggingBuilding = false; twoFingerMode = null; panVelX = 0; panVelZ = 0; smoothVelX = 0; smoothVelZ = 0;
        const dx = e.touches[1].clientX - e.touches[0].clientX, dy = e.touches[1].clientY - e.touches[0].clientY;
        pinchStartDist = Math.hypot(dx, dy); pinchStartCamDist = targetCamDist;
        twoFingerStartAngle = Math.atan2(dy, dx); twoFingerStartYaw = targetCamYaw;
        twoFingerStartY0 = e.touches[0].clientY; twoFingerStartY1 = e.touches[1].clientY; twoFingerPrevCenterY = (twoFingerStartY0 + twoFingerStartY1) * 0.5;
      }
    }, { passive: true });

    canvas.addEventListener("touchmove", e => {
      if (e.cancelable) e.preventDefault();
      if (e.touches.length === 1 && isDraggingBuilding && placementState && !placementState.isFixed) { const _n = performance.now(); if (_n - (placementState._lastDragMs || 0) >= 45) { placementState._lastDragMs = _n; const hit = raycastGroundPoint(e.touches[0].clientX, e.touches[0].clientY); if (hit) updatePlacementPreviewPos(hit.x, hit.z); } }
      else if (e.touches.length === 1 && isDragging) { if (camDist >= getDynamicMaxCamDist() * 0.96) return; applyRotatedPan(e.touches[0].clientX - dragStartX, e.touches[0].clientY - dragStartY, camDist * 0.00175); dragStartX = e.touches[0].clientX; dragStartY = e.touches[0].clientY; }
      else if (e.touches.length === 2 && pinchStartDist > 0) {
        const dx = e.touches[1].clientX - e.touches[0].clientX, dy = e.touches[1].clientY - e.touches[0].clientY;
        const dist = Math.hypot(dx, dy), ang = Math.atan2(dy, dx), y0 = e.touches[0].clientY, y1 = e.touches[1].clientY, centerY = (y0 + y1) * 0.5;
        let angDelta = ang - twoFingerStartAngle; while (angDelta > Math.PI) angDelta -= Math.PI * 2; while (angDelta < -Math.PI) angDelta += Math.PI * 2;
        if (!twoFingerMode) {
          const distDelta = Math.abs(dist - pinchStartDist), dy0 = y0 - twoFingerStartY0, dy1 = y1 - twoFingerStartY1, avgVert = Math.abs((dy0 + dy1) * 0.5);
          if (!isRotationLockedByZoom() && Math.abs(angDelta) > 0.14 && distDelta < 28) twoFingerMode = "rotate";
          else if ((dy0 * dy1 > 0) && Math.abs(dy0) > 10 && Math.abs(dy1) > 10 && avgVert > distDelta * 1.45 && avgVert > 16) { twoFingerMode = "tilt"; twoFingerPrevCenterY = centerY; }
          else if (distDelta > 12) twoFingerMode = "zoom";
        }
        if (twoFingerMode === "rotate" && !isRotationLockedByZoom()) targetCamYaw = twoFingerStartYaw - angDelta;
        else if (twoFingerMode === "zoom") targetCamDist = Math.max(MIN_CAM_DIST, Math.min(getDynamicMaxCamDist(), pinchStartCamDist * (pinchStartDist / Math.max(10, dist))));
        else if (twoFingerMode === "tilt") { targetPitchOffset = Math.max(-0.55, Math.min(0, targetPitchOffset + (centerY - twoFingerPrevCenterY) * 0.0024)); twoFingerPrevCenterY = centerY; }
      }
    }, { passive: false });

    canvas.addEventListener("touchend", e => {
      if (isDragging && e.changedTouches && e.changedTouches.length === 1) {
        const t = e.changedTouches[0];
        if (Math.hypot(t.clientX - pointerDownX, t.clientY - pointerDownY) < 14) handleCanvasTap(t.clientX, t.clientY);
        else if ((performance.now() - lastPanMoveTime) < 110) { panVelX = smoothVelX * 0.78; panVelZ = smoothVelZ * 0.78; }
      }
      isDragging = false; isDraggingBuilding = false; pinchStartDist = 0; twoFingerMode = null;
    });
    document.getElementById("btn-village-zoom-in").addEventListener("click", () => { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio(); targetCamDist = Math.max(MIN_CAM_DIST, targetCamDist * 0.64); });
    document.getElementById("btn-village-zoom-out").addEventListener("click", () => { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio(); targetCamDist = Math.min(getDynamicMaxCamDist(), targetCamDist * 1.55); });
    document.getElementById("btn-village-center").addEventListener("click", () => { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio(); const t = getTerrain(); desiredTargetX = t ? t.VALLEY_CENTER_X : 0; desiredTargetZ = t ? t.VALLEY_CENTER_Z : 0; panVelX = 0; panVelZ = 0; targetCamDist = getDynamicMaxCamDist(); targetPitchOffset = 0; targetCamYaw = 0; });
  }

  function close() {
    isVillageOpen = false; isModalPaused = false; removePerfHud(); clearSessionState(); hideCoverageOverlay(true); cancelBuildingPlacement();
    if (animId) cancelAnimationFrame(animId); animId = null; cloudActive = false; stopAmbientAudio();
    if (window.ABADINO_VILLAGE_HUD) window.ABADINO_VILLAGE_HUD.close();
    if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.stopAll();
    if (cloudCtx && cloudCanvas) cloudCtx.clearRect(0, 0, cloudCanvas.width, cloudCanvas.height);
    const stage = document.getElementById("stage-village"); if (stage) stage.classList.add("hidden");
  }

  async function restoreWithoutClouds(data, worldAbadisList, onSwitchScreen, savedState = null) {
    playerData = data || savedState?.playerData || {}; isVillageOpen = true; isModalPaused = false;
    ensureBgmPlaying(); ensureAmbientAudio(); _cachedBuildings = null;
    if (window.ABADINO_ECONOMY) window.ABADINO_ECONOMY.loadForPlayer(playerData);
    if (window.ABADINO_VILLAGE_HUD?.init) window.ABADINO_VILLAGE_HUD.init({ playerData, onBackToWorld: () => { if (api && api.onBackToWorld) api.onBackToWorld(); } });
    if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.resolvePlayerLocation(playerData);
    const t = getTerrain(), startMaxDist = getDynamicMaxCamDist();
    targetX = desiredTargetX = (savedState && Number.isFinite(savedState.targetX)) ? savedState.targetX : (t ? t.VALLEY_CENTER_X : 0);
    targetZ = desiredTargetZ = (savedState && Number.isFinite(savedState.targetZ)) ? savedState.targetZ : (t ? t.VALLEY_CENTER_Z : 0);
    panVelX = 0; panVelZ = 0;
    camDist = targetCamDist = (savedState && Number.isFinite(savedState.camDist)) ? savedState.camDist : startMaxDist;
    camYaw = targetCamYaw = (savedState && Number.isFinite(savedState.camYaw)) ? savedState.camYaw : 0;
    userPitchOffset = targetPitchOffset = (savedState && Number.isFinite(savedState.userPitchOffset)) ? savedState.userPitchOffset : 0;
    currentLookY = Math.max(0, getTerrainHeightSafe(targetX, targetZ));
    if (onSwitchScreen) onSwitchScreen();
    setupVillageHUD();
    const stage = document.getElementById("stage-village"); if (stage) stage.classList.remove("hidden");
    try {
      const THREE = await loadThreeJS(); buildScene(THREE);
      if (renderer && camera) { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); applyGraphicsQuality(readSavedGraphicsQuality()); }
    } catch (e) {}
    saveSessionState(true); lastTime = performance.now();
    if (animId) cancelAnimationFrame(animId); animId = requestAnimationFrame(animate);
  }

  return {
    init(callbacks) { api = callbacks; canvas = document.getElementById("village-canvas"); if (!canvas) return; setupVillageHUD(); bindControls(); },
    applyGraphicsQuality, setModalPaused, playCinematicShot, stopCinematicShot, startBuildingPlacement, getActivePlacementType: () => placementState?.def?.type || null, confirmBuildingPlacement, cancelBuildingPlacement,
    nudgePlacement, rotatePlacement, startMovingExistingBuilding, setRoadStartPoint, clearRoadStartPoint, confirmRoadLine,
    plantCropOnFarm, harvestFarmNow, transferSheavesToThreshing, activateFarmIrrigation,
    isBuildingConnectedToRoad, hasBuildingWaterAccess,
    showServiceRadiusOverlay, hideServiceRadiusOverlay,
    showNeedsCoverageForBuilding, showProviderCoverageForBuilding, showGlobalServiceCoverage, hideCoverageOverlay, getGlobalCoverageState,
    isPointNearConnectedRoad, isPointNearWaterSource, getActivePlacementPreview,
    startBuildingUpgrade, finishBuildingWorkNow, removeBuildingById,
    getBuildingPreviewImage, requestBuildingPreviewImage,
    syncBuildingsFromStorage() { _cachedBuildings = null; restorePlacedBuildings(); },
    patchBuildingFieldsInCache(patchMap) {
      if (!patchMap || !_cachedBuildings) return;
      for (const b of _cachedBuildings) {
        if (Object.prototype.hasOwnProperty.call(patchMap, b.id)) Object.assign(b, patchMap[b.id]);
      }
    },
    saveSessionState, getSavedSessionState, clearSessionState, restoreWithoutClouds,
    setVillageBuiltRadius(r) { villageBuiltRadius = Math.max(0, Number(r) || 0); },
    getHabitableHalfSize() { return habitableHalfSize; },
    setHabitableHalfSize(r) { habitableHalfSize = Math.max(2000, Math.min(47000, Number(r) || 4500)); },
    getHabitableRadius() { return habitableHalfSize; },
    setHabitableRadius(r) { this.setHabitableHalfSize(r); },
    expandTerritory(side, amount = 25000) { if (side === "left") unlockedMinX = Math.max(-90000, unlockedMinX - amount); else if (side === "right") unlockedMaxX = Math.min(90000, unlockedMaxX + amount); },
    isPointBuildable: isPointBuildableSafe,
    registerBuilding(id, type, x, z) { const idx = villageBuildings.findIndex(b => b.id === id); const item = { id, type, x, z }; if (idx >= 0) villageBuildings[idx] = item; else villageBuildings.push(item); },
    setBuildings(list) { villageBuildings = Array.isArray(list) ? list.slice() : []; if (villageBuildings.length === 0) { savePlacedBuildingsList([]); clearAllPlacedMeshes(); rebuildMainRoad(); } },
    playCaravanSound() { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.playCaravan(); },
    setLocation(lat, lon) { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.setLocation(lat, lon); },
    openWithClouds(data, worldAbadisList, onSwitchScreen) {
      playerData = data || {}; isVillageOpen = true; isModalPaused = false; ensureBgmPlaying(); ensureAmbientAudio(); _cachedBuildings = null;
      if (window.ABADINO_ECONOMY) window.ABADINO_ECONOMY.loadForPlayer(playerData);
      if (window.ABADINO_VILLAGE_HUD?.init) window.ABADINO_VILLAGE_HUD.init({ playerData, onBackToWorld: () => { if (api && api.onBackToWorld) api.onBackToWorld(); } });
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.resolvePlayerLocation(playerData);
      const t = getTerrain(); targetX = desiredTargetX = t ? t.VALLEY_CENTER_X : 0; targetZ = desiredTargetZ = t ? t.VALLEY_CENTER_Z : 0;
      panVelX = 0; panVelZ = 0; currentLookY = 0; const startMaxDist = getDynamicMaxCamDist();
      camDist = startMaxDist; targetCamDist = startMaxDist; userPitchOffset = 0; targetPitchOffset = 0; camYaw = 0; targetCamYaw = 0;
      saveSessionState(true);
      const threePromise = loadThreeJS();
      startCloudTransition(async () => {
        if (onSwitchScreen) onSwitchScreen(); setupVillageHUD();
        const stage = document.getElementById("stage-village"); if (stage) stage.classList.remove("hidden");
        try {
          const THREE = await threePromise; buildScene(THREE);
          if (renderer && camera) { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); applyGraphicsQuality(readSavedGraphicsQuality()); const fittedMaxDist = getDynamicMaxCamDist(); camDist = fittedMaxDist; targetCamDist = fittedMaxDist; }
        } catch (e) {}
      }, () => { if (window.ABADINO_VILLAGE_HUD) window.ABADINO_VILLAGE_HUD.showFirstTimeWelcome(playerData); });
      lastTime = performance.now(); if (animId) cancelAnimationFrame(animId); animId = requestAnimationFrame(animate);
    },
    close
  };
})();
