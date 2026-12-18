/* =========================================================
   آبادینو | موتور اصلی صحنه سه‌بعدی، دوربین ۳۶۰ درجه، قنات و خشکسالی (village.js)
   - رفع قطعی باگ سیاه شدن صفحه (حذف تداخل WebGL Context دوم)
   - قوانین کوهپایه‌ای مادرچاه، رشته قنات و مظهر قنات
   - سیستم مبدا و مقصد برای راه، جوی آب و رشته قنات
   - دارالحکومه نیازمند آب + مقیاس هوشمند آیکون‌های هشدار + شعاع پوشش آب‌انبار
   ========================================================= */

window.ABADINO_VILLAGE = (() => {
  let api = null, playerData = null, canvas = null, animId = null;
  let THREE_LIB = null, renderer = null, scene = null, camera = null, sunLight = null, hemiLight = null, lightningLight = null, isSceneBuilt = false;

  const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
  let graphicsQuality = "balanced", currentPixelRatio = 1.1;

  const GRID_SIZE = 36, MAIN_ROAD_HALF_W = 108;
  const PLAZA_RADIUS = 16 * GRID_SIZE; // 576
  const PLAZA_RING_OUTER_R = PLAZA_RADIUS + 3 * GRID_SIZE; // 684
  const PLAZA_FIXED_X = 0, PLAZA_FIXED_Z = 0;
  const DAROL_FIXED_X = 0, DAROL_FIXED_Z = -(PLAZA_RING_OUTER_R + 10 * GRID_SIZE); // -1044
  const MOSQUE_FIXED_X = 0, MOSQUE_FIXED_Z = +(PLAZA_RING_OUTER_R + 10 * GRID_SIZE); // +1044

  let habitableHalfSize = 4500, villageBuiltRadius = 0;
  let unlockedMinX = -50000, unlockedMaxX = 50000;
  const PAN_MIN_Z = -48000, PAN_MAX_Z = 56000;

  let targetX = 0, targetZ = 0, desiredTargetX = 0, desiredTargetZ = 0, panVelX = 0, panVelZ = 0;
  let currentLookY = 0, camDist = 180000, targetCamDist = 180000;
  const MIN_CAM_DIST = 26;
  let userPitchOffset = 0, targetPitchOffset = 0, lastCamNear = 3;
  let camYaw = 0, targetCamYaw = 0;

  let isDragging = false, isRightRotating = false, isDraggingBuilding = false;
  let dragStartX = 0, dragStartY = 0, pointerDownX = 0, pointerDownY = 0;
  let twoFingerMode = null, pinchStartDist = 0, pinchStartCamDist = 180000;
  let twoFingerStartY0 = 0, twoFingerStartY1 = 0, twoFingerPrevCenterY = 0;
  let twoFingerStartAngle = 0, twoFingerStartYaw = 0;
  let lastShadowCamX = 999999, lastShadowCamZ = 999999, lastShadowHalf = -1;

  let villageBuildings = [], placedMeshes = [], animatedFlags = [], activeWorkSites = [], currentRainIntensity = 0;
  let placementState = null, serviceRadiusMesh = null;
  let lastRoadPos = null, lastRoadDirX = 0, lastRoadDirZ = -1;

  let ambCtx = null, ambMasterGain = null, ambWindGain = null, ambWindFilter = null, riverSynthGain = null, ambRunning = false;
  let riverAudio = null, riverAudioUnlocked = false;
  let isPageHidden = false, bgmPausedByHide = false;
  let cloudCanvas = null, cloudCtx = null, cloudActive = false, cloudPhase = "in", cloudProgress = 0, cloudPuffs = [];
  let onCloudsCoveredCallback = null, onCloudsClearedCallback = null;
  let _cachedBuildings = null;

  function eng() { return window.ABADINO_VILLAGE_ENGINE || null; }
  function snapForTiles(v, t) { return eng() ? eng().snapForTiles(v, t) : Math.round(v / GRID_SIZE) * GRID_SIZE; }
  function isRoadType(type) { return eng() ? eng().isRoadType(type) : (type === "road_small" || type === "road_big"); }
  function isLinearToolType(type) { return isRoadType(type) || type === "water_channel" || type === "qanat_channel"; }
  function getTerrain() { return window.ABADINO_TERRAIN || null; }
  function riverCenterZSafe(x) { const t = getTerrain(); return t ? t.riverCenterZ(x) : 50000; }
  function riverHalfWidthSafe(x) { const t = getTerrain(); return t && typeof t.riverHalfWidth === "function" ? t.riverHalfWidth(x) : 1100; }
  function squareDistSafe(x, z) { const t = getTerrain(); return t ? t.squareDistFromCenter(x, z) : Math.max(Math.abs(x), Math.abs(z)); }

  function getTerrainHeightSafe(x, z) {
    const t = getTerrain(); if (!t) return 0;
    const rawH = t.getTerrainHeight(x, z, habitableHalfSize), rz = riverCenterZSafe(x), rw = riverHalfWidthSafe(x);
    if (Math.abs(z - rz) < rw + 120) return rawH;
    return (rawH > -15 && rawH < 55) ? 0 : rawH;
  }

  function isFoothillZone(x, z) {
    return z <= -33200 && z >= -46200 && x >= unlockedMinX + 500 && x <= unlockedMaxX - 500 && getTerrainHeightSafe(x, z) <= 850;
  }

  function boxesTouchCoords(ax, az, awTiles, adTiles, bx, bz, bwTiles, bdTiles, tol = 10) {
    const aw = (awTiles * GRID_SIZE) * 0.5, ad = (adTiles * GRID_SIZE) * 0.5;
    const bw = (bwTiles * GRID_SIZE) * 0.5, bd = (bdTiles * GRID_SIZE) * 0.5;
    return Math.abs(ax - bx) <= (aw + bw + tol) && Math.abs(az - bz) <= (ad + bd + tol);
  }

  function findRoadAt(x, z) {
    const list = loadSavedPlacedBuildings();
    return list.find(b => {
      if (!isRoadType(b.type)) return false;
      const bw = ((b.tilesW || 1) * GRID_SIZE) * 0.5, bd = ((b.tilesD || 1) * GRID_SIZE) * 0.5;
      return Math.abs(x - b.x) <= bw + 2 && Math.abs(z - b.z) <= bd + 2;
    }) || null;
  }

  function findPlazaRingSegmentAt(x, z) {
    const list = loadSavedPlacedBuildings();
    if (!list.some(b => b.type === "central_plaza")) return -1;
    const dist = Math.hypot(x, z);
    if (dist < PLAZA_RADIUS - 14 || dist > PLAZA_RING_OUTER_R + 14) return -1;
    const segCount = eng()?.PLAZA_RING_SEGMENTS || 24;
    let ang = Math.atan2(z, x);
    if (ang < 0) ang += Math.PI * 2;
    return Math.floor((ang / (Math.PI * 2)) * segCount) % segCount;
  }

  function isPointBuildableSafe(x, z, tilesW = 2, tilesD = 2, ignoreId = null, forType = null) {
    const list = loadSavedPlacedBuildings();

    if (forType === "water_channel") {
      return Boolean(findRoadAt(x, z)) || findPlazaRingSegmentAt(x, z) >= 0;
    }

    if (forType === "qanat_mother_well") {
      if (!isFoothillZone(x, z)) return false;
      const hw = (tilesW * GRID_SIZE) * 0.5, hd = (tilesD * GRID_SIZE) * 0.5;
      for (const b of list) {
        if (ignoreId && b.id === ignoreId) continue;
        const bw = ((b.tilesW || 2) * GRID_SIZE) * 0.5, bd = ((b.tilesD || 2) * GRID_SIZE) * 0.5;
        if (Math.abs(x - b.x) < (hw + bw - 1.5) && Math.abs(z - b.z) < (hd + bd - 1.5)) return false;
      }
      return true;
    }

    if (forType === "qanat_channel") {
      if (z > -32000 || z < -46200 || x < unlockedMinX + 400 || x > unlockedMaxX - 400) return false;
      const hw = (tilesW * GRID_SIZE) * 0.5, hd = (tilesD * GRID_SIZE) * 0.5;
      let touchesQanat = false;
      for (const b of list) {
        if (ignoreId && b.id === ignoreId) continue;
        const bw = ((b.tilesW || 1) * GRID_SIZE) * 0.5, bd = ((b.tilesD || 1) * GRID_SIZE) * 0.5;
        if (Math.abs(x - b.x) < (hw + bw - 1.5) && Math.abs(z - b.z) < (hd + bd - 1.5)) return false;
        if ((b.type === "qanat_mother_well" || b.type === "qanat_channel") && boxesTouchCoords(x, z, tilesW, tilesD, b.x, b.z, b.tilesW || 1, b.tilesD || 1, 10)) {
          touchesQanat = true;
        }
      }
      return touchesQanat;
    }

    if (forType === "qanat_outlet") {
      const hw = (tilesW * GRID_SIZE) * 0.5, hd = (tilesD * GRID_SIZE) * 0.5;
      let touchesChannel = false;
      for (const b of list) {
        if (ignoreId && b.id === ignoreId) continue;
        const bw = ((b.tilesW || 1) * GRID_SIZE) * 0.5, bd = ((b.tilesD || 1) * GRID_SIZE) * 0.5;
        if (Math.abs(x - b.x) < (hw + bw - 1.5) && Math.abs(z - b.z) < (hd + bd - 1.5)) return false;
        if (b.type === "qanat_channel" && boxesTouchCoords(x, z, tilesW, tilesD, b.x, b.z, b.tilesW || 1, b.tilesD || 1, 12)) {
          touchesChannel = true;
        }
      }
      return touchesChannel;
    }

    const isRoad = isRoadType(forType);
    const halfW = (tilesW * GRID_SIZE) * 0.5, halfD = (tilesD * GRID_SIZE) * 0.5;
    if (x < unlockedMinX + 400 || x > unlockedMaxX - 400 || z < PAN_MIN_Z + 400 || z > PAN_MAX_Z - 400) return false;
    const rz = riverCenterZSafe(x), rw = riverHalfWidthSafe(x);
    if (Math.abs(z - rz) < rw + halfD + 30) return false;
    if (getTerrainHeightSafe(x, z) > 230) return false;
    if (Math.abs(z) < MAIN_ROAD_HALF_W + halfD - 0.5) return false;

    const hasPlaza = list.some(b => b.type === "central_plaza" && (!ignoreId || b.id !== ignoreId));
    if (hasPlaza) {
      const minR = isRoad ? (PLAZA_RING_OUTER_R - 14) : (PLAZA_RING_OUTER_R + Math.max(halfW, halfD) - 1.5);
      if (Math.hypot(x, z) < minR) return false;
    }

    for (const b of list) {
      if (ignoreId && b.id === ignoreId) continue;
      if (b.type === "central_plaza") continue;
      const bw = ((b.tilesW || 2) * GRID_SIZE) * 0.5, bd = ((b.tilesD || 2) * GRID_SIZE) * 0.5;
      if (Math.abs(x - b.x) < (halfW + bw - 1.5) && Math.abs(z - b.z) < (halfD + bd - 1.5)) return false;
    }
    return true;
  }

  function isBuildingConnectedToRoad(buildingId) { return eng() ? eng().isConnectedToMainRoad(buildingId) : false; }
  function hasBuildingWaterAccess(buildingId) { return eng() ? eng().hasWaterAccess(buildingId) : false; }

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
    const freeRatio = Math.min(1, Math.pow(1 - outRatio, 0.55) * 1.15);
    desiredTargetX = Math.max(cx - Math.max(0, (cx - unlockedMinX) * 0.96 * freeRatio), Math.min(cx + Math.max(0, (unlockedMaxX - cx) * 0.96 * freeRatio), desiredTargetX));
    desiredTargetZ = Math.max(cz - Math.max(0, (cz - PAN_MIN_Z) * 0.97 * freeRatio), Math.min(cz + Math.max(0, (PAN_MAX_Z - cz) * 0.97 * freeRatio), desiredTargetZ));
  }

  function showServiceRadiusOverlay(x, z, radiusCells) {
    hideServiceRadiusOverlay();
    if (!scene || !THREE_LIB || !radiusCells || radiusCells <= 0) return;
    const radius = radiusCells * GRID_SIZE;
    const grp = new THREE_LIB.Group();
    const fill = new THREE_LIB.Mesh(new THREE_LIB.CircleGeometry(radius, 48), new THREE_LIB.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.14, side: THREE_LIB.DoubleSide, depthWrite: false }));
    fill.rotation.x = -Math.PI * 0.5;
    const ring = new THREE_LIB.Mesh(new THREE_LIB.RingGeometry(Math.max(2, radius - 4.5), radius, 48), new THREE_LIB.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85, side: THREE_LIB.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI * 0.5;
    grp.add(fill, ring); grp.position.set(x, getTerrainHeightSafe(x, z) + 3.2, z);
    scene.add(grp); serviceRadiusMesh = grp;
  }
  function hideServiceRadiusOverlay() { if (serviceRadiusMesh && scene) scene.remove(serviceRadiusMesh); serviceRadiusMesh = null; }

  function createMesh(type, level, isPreview, tilesW, tilesD, skipFlagAnim = false, posX = null, posZ = null, hasChannel = false) {
    return eng()?.createBuildingMeshByType?.(THREE_LIB, type, level, isPreview, tilesW, tilesD, skipFlagAnim, animatedFlags, posX, posZ, hasChannel) || null;
  }

  // حذف کامل کانتکست WebGL دوم جهت جلوگیری از سیاه شدن صفحه و بافت‌ها در موبایل
  function getBuildingPreviewImage() { return ""; }

  function loadSavedPlacedBuildings() { if (_cachedBuildings !== null) return _cachedBuildings; _cachedBuildings = eng() ? eng().getSavedBuildings() : []; return _cachedBuildings; }
  function savePlacedBuildingsList(list) { _cachedBuildings = list; try { localStorage.setItem("abadino_placed_buildings_v1", JSON.stringify(list)); } catch (e) {} }
  function clearAllPlacedMeshes() { if (scene) placedMeshes.forEach(m => scene.remove(m)); placedMeshes = []; animatedFlags = []; activeWorkSites = []; }

  function rebuildMainRoad() {
    if (!scene || !THREE_LIB || !eng()) return;
    const hasPlaza = loadSavedPlacedBuildings().some(b => b.type === "central_plaza");
    eng().buildTiledMainRoad(THREE_LIB, scene, (rx, ry) => eng().getDirtRoadTexture(THREE_LIB, rx, ry), hasPlaza);
  }

  function spawnBuildingInScene(b) {
    if (!scene || !THREE_LIB || !b) return;
    const mesh = createMesh(b.type, b.level || 1, false, b.tilesW, b.tilesD, false, b.x, b.z, Boolean(b.hasChannel));
    if (!mesh) return;
    mesh.position.set(b.x, getTerrainHeightSafe(b.x, b.z), b.z);
    const body = mesh.getObjectByName("buildingBody"); if (body) body.rotation.y = b.rotY || 0;
    mesh.userData = { buildingId: b.id, buildingType: b.type };

    const isWorking = !isRoadType(b.type) && b.type !== "qanat_channel" && b.buildEndAt && b.buildEndAt > Date.now();
    if (isWorking && eng()?.createConstructionOverlay) {
      const site = eng().createConstructionOverlay(THREE_LIB, b, ((b.tilesW || 2) * GRID_SIZE) * 0.5);
      mesh.add(site.group); activeWorkSites.push({ buildingId: b.id, building: b, bodyMesh: body, workers: site.workers });
    } else if (!isRoadType(b.type) && !["central_plaza", "small_plaza", "water_well", "ab_anbar", "warehouse", "qanat_mother_well", "qanat_channel", "qanat_outlet"].includes(b.type) && eng()?.createWarningSprites) {
      const needsRoad = !isBuildingConnectedToRoad(b.id);
      const needsWater = (b.type === "house" || b.type === "noble_house" || b.type === "mosque" || b.type === "darol_hokomeh") && !hasBuildingWaterAccess(b.id);
      if (needsRoad || needsWater) {
        const isLarge = b.type === "darol_hokomeh" || b.type === "mosque";
        const badgeY = isLarge ? 215 : 82;
        const badgeScale = isLarge ? 68 : 30;
        mesh.add(eng().createWarningSprites(THREE_LIB, needsRoad, needsWater, badgeY, badgeScale));
      }
    }
    scene.add(mesh); placedMeshes.push(mesh);
  }

  function restorePlacedBuildings() { clearAllPlacedMeshes(); const list = loadSavedPlacedBuildings(); villageBuildings = list.slice(); list.forEach(spawnBuildingInScene); rebuildMainRoad(); }

  function startBuildingUpgrade(buildingId, targetLevel, durationSec) {
    const list = loadSavedPlacedBuildings().slice(), idx = list.findIndex(b => b.id === buildingId);
    if (idx < 0) return null;
    const now = Date.now(); list[idx].workMode = "upgrade"; list[idx].targetLevel = targetLevel; list[idx].buildStartAt = now; list[idx].buildEndAt = now + durationSec * 1000;
    savePlacedBuildingsList(list); restorePlacedBuildings(); return list[idx];
  }

  function finishBuildingWorkNow(buildingId) {
    const list = loadSavedPlacedBuildings().slice(), idx = list.findIndex(b => b.id === buildingId);
    if (idx < 0) return null;
    const b = list[idx]; if (!b.buildEndAt) return b;
    b.level = Math.max(1, Math.min(b.type === "darol_hokomeh" ? 15 : 3, Number(b.targetLevel) || Number(b.level) || 1));
    if (b.type === "water_well" && eng()?.getWellRadiusCells) b.serviceRadius = eng().getWellRadiusCells(b.level);
    if (b.type === "ab_anbar" && eng()?.getAbAnbarRadiusCells) b.serviceRadius = eng().getAbAnbarRadiusCells(b.level);
    delete b.workMode; delete b.targetLevel; delete b.buildStartAt; delete b.buildEndAt;
    savePlacedBuildingsList(list); restorePlacedBuildings();
    window.ABADINO_VILLAGE_HUD?.onBuildingWorkFinished?.(b); return b;
  }

  function removeBuildingById(buildingId) {
    hideServiceRadiusOverlay();
    savePlacedBuildingsList(loadSavedPlacedBuildings().filter(b => b.id !== buildingId));
    restorePlacedBuildings(); return true;
  }

  function startMovingExistingBuilding(bld) {
    if (!bld || bld.type === "darol_hokomeh" || bld.type === "central_plaza" || bld.type === "mosque") return false;
    return startBuildingPlacement({ type: bld.type, name: bld.name, tilesW: bld.tilesW || 2, tilesD: bld.tilesD || 2, level: bld.level || 1, rotY: bld.rotY || 0, isRelocating: true, originalId: bld.id, serviceRadius: bld.serviceRadius || 0 });
  }

  function getRadiusForBuilding(type, level = 1, fallback = 0) {
    if (type === "water_well") return eng()?.getWellRadiusCells?.(level) || 3.6;
    if (type === "ab_anbar") return eng()?.getAbAnbarRadiusCells?.(level) || 8.0;
    return fallback || 0;
  }

  function updatePlacementPreviewPos(rawX, rawZ) {
    if (!placementState || !placementState.mesh) return;
    const type = placementState.def.type;
    const snappedX = placementState.isFixed ? (type === "central_plaza" ? PLAZA_FIXED_X : (type === "mosque" ? MOSQUE_FIXED_X : DAROL_FIXED_X)) : snapForTiles(Math.max(unlockedMinX + 450, Math.min(unlockedMaxX - 450, rawX)), placementState.tilesW);
    const snappedZ = placementState.isFixed ? (type === "central_plaza" ? PLAZA_FIXED_Z : (type === "mosque" ? MOSQUE_FIXED_Z : DAROL_FIXED_Z)) : snapForTiles(Math.max(PAN_MIN_Z + 450, Math.min(PAN_MAX_Z - 450, rawZ)), placementState.tilesD);
    const valid = placementState.isFixed ? true : isPointBuildableSafe(snappedX, snappedZ, placementState.tilesW, placementState.tilesD, placementState.def?.originalId || null, type);
    placementState.x = snappedX; placementState.z = snappedZ; placementState.valid = valid;
    placementState.mesh.position.set(snappedX, getTerrainHeightSafe(snappedX, snappedZ), snappedZ);
    const rad = getRadiusForBuilding(type, placementState.def.level || 1, placementState.def.serviceRadius || 0);
    if (rad) showServiceRadiusOverlay(snappedX, snappedZ, rad);
    const tintHex = valid ? 0x22c55e : 0xef4444;
    (placementState.mesh.userData.previewMats || []).forEach(m => { m.emissive.setHex(tintHex); m.emissiveIntensity = valid ? 0.35 : 0.72; m.opacity = 0.76; });
  }

  function nudgePlacement(dxCells, dzCells) {
    if (!placementState || placementState.isFixed) return;
    if (placementState.isLinear && (dxCells !== 0 || dzCells !== 0)) { lastRoadDirX = Math.sign(dxCells); lastRoadDirZ = Math.sign(dzCells); }
    updatePlacementPreviewPos(placementState.x + dxCells * GRID_SIZE, placementState.z + dzCells * GRID_SIZE);
    desiredTargetX = placementState.x; desiredTargetZ = placementState.z;
  }

  function rotatePlacement() {
    if (!placementState || placementState.isFixed || !placementState.mesh) return;
    placementState.rotY = ((placementState.rotY || 0) + Math.PI * 0.5) % (Math.PI * 2);
    const body = placementState.mesh.getObjectByName("buildingBody"); if (body) body.rotation.y = placementState.rotY;
    const tmp = placementState.tilesW; placementState.tilesW = placementState.tilesD; placementState.tilesD = tmp;
    updatePlacementPreviewPos(placementState.x, placementState.z);
  }

  function setRoadStartPoint() { if (!placementState || !placementState.isLinear) return null; placementState.roadStart = { x: placementState.x, z: placementState.z }; return placementState.roadStart; }

  // پشتیبانی مبدا و مقصد برای راه، جوی آب جاری و رشته قنات
  function confirmRoadLine() {
    if (!placementState || !placementState.isLinear || !placementState.roadStart) return { ok: false, reason: "ابتدا نقطه مبدا را ثبت کنید" };
    const { def, tilesW, tilesD, roadStart, x: endX, z: endZ } = placementState;
    const step = def.type === "road_big" ? GRID_SIZE * 6 : GRID_SIZE;
    const list = loadSavedPlacedBuildings().slice();
    const ringCh = eng()?.getPlazaRingChannels ? eng().getPlazaRingChannels().slice() : [];
    let placedCount = 0;

    const applyAt = (px, pz) => {
      const sx = snapForTiles(px, tilesW), sz = snapForTiles(pz, tilesD);
      if (def.type === "water_channel") {
        const seg = findPlazaRingSegmentAt(sx, sz);
        if (seg >= 0 && !ringCh.includes(seg)) { ringCh.push(seg); placedCount++; return; }
        const rd = list.find(b => isRoadType(b.type) && Math.abs(sx - b.x) <= ((b.tilesW || 1) * GRID_SIZE) * 0.5 + 2 && Math.abs(sz - b.z) <= ((b.tilesD || 1) * GRID_SIZE) * 0.5 + 2);
        if (rd && !rd.hasChannel) { rd.hasChannel = true; placedCount++; }
        return;
      }
      if (!isPointBuildableSafe(sx, sz, tilesW, tilesD, null, def.type)) return;
      list.push({ id: "ln_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6), type: def.type, name: def.name, level: 1, tilesW, tilesD, rotY: 0, x: sx, z: sz });
      savePlacedBuildingsList(list); // ذخیره لحظه‌ای برای اتصال زنجیره‌ای رشته قنات
      placedCount++;
    };

    const dirX = endX >= roadStart.x ? 1 : -1;
    for (let cx = roadStart.x; dirX > 0 ? cx <= endX : cx >= endX; cx += dirX * step) applyAt(cx, roadStart.z);
    const dirZ = endZ >= roadStart.z ? 1 : -1;
    for (let cz = roadStart.z; dirZ > 0 ? cz <= endZ : cz >= endZ; cz += dirZ * step) applyAt(endX, cz);

    placementState.roadStart = null;
    if (placedCount > 0) {
      if (def.type === "water_channel" && eng()?.savePlazaRingChannels) eng().savePlazaRingChannels(ringCh);
      savePlacedBuildingsList(list);
      restorePlacedBuildings();
      return { ok: true, count: placedCount };
    }
    return { ok: false, reason: "هیچ قطعه جدیدی در این مسیر قابل ساخت نبود" };
  }

  function startBuildingPlacement(buildingDef, onConfirm, onCancel) {
    if (!scene || !THREE_LIB) return false;
    cancelBuildingPlacement();
    const type = buildingDef.type;
    const isFixed = Boolean(buildingDef.fixedPosition || type === "central_plaza" || type === "darol_hokomeh" || type === "mosque");
    const isLinear = isLinearToolType(type);
    const tw = buildingDef.tilesW || (type === "central_plaza" ? 32 : (type === "small_plaza" ? 8 : ((type === "darol_hokomeh" || type === "mosque") ? 20 : (type === "noble_house" ? 5 : ((type === "house" || type === "ab_anbar" || type === "warehouse") ? 3 : ((type === "qanat_mother_well" || type === "qanat_outlet") ? 2 : (type === "road_big" ? 6 : 1)))))));
    const td = buildingDef.tilesD || (type === "central_plaza" ? 32 : (type === "small_plaza" ? 8 : ((type === "darol_hokomeh" || type === "mosque") ? 20 : ((type === "noble_house" || type === "house" || type === "ab_anbar" || type === "warehouse") ? 3 : ((type === "qanat_mother_well" || type === "qanat_outlet") ? 2 : (type === "road_big" ? 6 : 1))))));
    const mesh = createMesh(type, buildingDef.level || 1, true, tw, td, false, null, null, type === "water_channel");
    if (!mesh) return false;
    scene.add(mesh);

    lastRoadPos = null;
    let startX = isFixed ? (type === "central_plaza" ? PLAZA_FIXED_X : (type === "mosque" ? MOSQUE_FIXED_X : DAROL_FIXED_X)) : snapForTiles(Math.abs(targetX) < 4000 ? targetX : 820, tw);
    let startZ = isFixed ? (type === "central_plaza" ? PLAZA_FIXED_Z : (type === "mosque" ? MOSQUE_FIXED_Z : DAROL_FIXED_Z)) : snapForTiles(-(MAIN_ROAD_HALF_W + td * GRID_SIZE * 0.5), td);

    // هدایت خودکار دوربین به کوهپایه برای ساخت مادرچاه و قنات
    if (type === "qanat_mother_well") { startX = snapForTiles(targetX, tw); startZ = snapForTiles(-35500, td); }
    else if (type === "qanat_channel" || type === "qanat_outlet") {
      const refQ = loadSavedPlacedBuildings().find(b => b.type === "qanat_channel" || b.type === "qanat_mother_well");
      if (refQ) { startX = snapForTiles(refQ.x, tw); startZ = snapForTiles(refQ.z + GRID_SIZE * 2, td); }
      else { startX = snapForTiles(targetX, tw); startZ = snapForTiles(-35000, td); }
    }

    desiredTargetX = startX; desiredTargetZ = startZ;
    targetCamDist = Math.min(targetCamDist, type === "central_plaza" ? 2400 : ((type === "darol_hokomeh" || type === "mosque") ? 1850 : 900));
    placementState = { def: buildingDef, isFixed, isRoad: isRoadType(type), isLinear, roadStart: null, tilesW: tw, tilesD: td, rotY: buildingDef.rotY || 0, mesh, x: startX, z: startZ, valid: true, onConfirm, onCancel };
    const body = mesh.getObjectByName("buildingBody"); if (body) body.rotation.y = placementState.rotY;
    updatePlacementPreviewPos(startX, startZ);
    return true;
  }

  function confirmBuildingPlacement(durationSec = 15) {
    if (!placementState) return { ok: false, reason: "حالت جانمایی فعال نیست" };
    if (!placementState.valid) {
      const t = placementState.def.type;
      const msg = t === "water_channel" ? "جوی آب را فقط می‌توان روی قطعات راه ساخت"
        : (t === "qanat_mother_well" ? "مادرچاه را فقط می‌توان در محدوده کوهپایه ساخت"
        : (t === "qanat_channel" ? "رشته قنات باید در کوهپایه و متصل به مادرچاه یا ادامه قنات باشد"
        : (t === "qanat_outlet" ? "مظهر قنات باید حتماً متصل به رشته قنات باشد"
        : "این نقطه قابل ساخت نیست؛ جای دیگری انتخاب کنید")));
      return { ok: false, reason: msg };
    }

    const { def, tilesW, tilesD, rotY, x, z, isLinear, onConfirm } = placementState;
    if (def.type === "water_channel") {
      const ringSeg = findPlazaRingSegmentAt(x, z);
      if (ringSeg >= 0 && eng()?.getPlazaRingChannels) {
        const ch = eng().getPlazaRingChannels();
        if (!ch.includes(ringSeg)) { ch.push(ringSeg); eng().savePlazaRingChannels(ch); }
        restorePlacedBuildings();
        return { ok: true, continuousRoad: true };
      }
      const list = loadSavedPlacedBuildings().slice();
      const targetRoad = list.find(b => isRoadType(b.type) && Math.abs(x - b.x) <= ((b.tilesW || 1) * GRID_SIZE) * 0.5 + 2 && Math.abs(z - b.z) <= ((b.tilesD || 1) * GRID_SIZE) * 0.5 + 2);
      if (!targetRoad) return { ok: false, reason: "روی یک قطعه راه بزنید" };
      targetRoad.hasChannel = true;
      savePlacedBuildingsList(list); restorePlacedBuildings();
      return { ok: true, building: targetRoad, continuousRoad: true };
    }

    const now = Date.now(), isReloc = Boolean(def.isRelocating);
    const serviceRad = getRadiusForBuilding(def.type, def.level || 1, def.serviceRadius || 0);
    const newBld = { id: isReloc && def.originalId ? def.originalId : ("bld_" + now + "_" + Math.random().toString(36).slice(2, 5)), type: def.type, name: def.name || "سازه", level: def.level || 1, tilesW, tilesD, rotY: rotY || 0, x, z, serviceRadius: serviceRad };
    if (!isReloc && !isLinear) { newBld.targetLevel = 1; newBld.workMode = "build"; newBld.buildStartAt = now; newBld.buildEndAt = now + durationSec * 1000; }
    let list = loadSavedPlacedBuildings().slice();
    if (isReloc && def.originalId) list = list.filter(b => b.id !== def.originalId);
    list.push(newBld);
    savePlacedBuildingsList(list); restorePlacedBuildings();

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

    hideServiceRadiusOverlay(); scene.remove(placementState.mesh); placementState = null;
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
    const rect = canvas.getBoundingClientRect(), raycaster = new THREE_LIB.Raycaster();
    raycaster.setFromCamera({ x: ((clientX - rect.left) / rect.width) * 2 - 1, y: -((clientY - rect.top) / rect.height) * 2 + 1 }, camera);
    const hit = new THREE_LIB.Vector3();
    return raycaster.ray.intersectPlane(new THREE_LIB.Plane(new THREE_LIB.Vector3(0, 1, 0), -currentLookY), hit) ? hit : null;
  }

  function pickPlacedBuildingAt(clientX, clientY) {
    if (!camera || !THREE_LIB || !canvas) return null;
    const list = loadSavedPlacedBuildings();
    if (!list.length) return null;

    if (placedMeshes.length) {
      const rect = canvas.getBoundingClientRect(), raycaster = new THREE_LIB.Raycaster();
      raycaster.setFromCamera({ x: ((clientX - rect.left) / rect.width) * 2 - 1, y: -((clientY - rect.top) / rect.height) * 2 + 1 }, camera);
      const hits = raycaster.intersectObjects(placedMeshes, true);
      if (hits.length) {
        let obj = hits[0].object;
        while (obj && (!obj.userData || !obj.userData.buildingId)) obj = obj.parent;
        if (obj && obj.userData && obj.userData.buildingId) { const found = list.find(b => b.id === obj.userData.buildingId); if (found) return found; }
      }
    }

    const pt = raycastGroundPoint(clientX, clientY);
    if (!pt) return null;
    const extraTol = Math.min(90, Math.max(12, camDist * 0.008));
    let best = null, bestDist = Infinity;
    for (const b of list) {
      const hw = ((b.tilesW || 2) * GRID_SIZE) * 0.5 + extraTol, hd = ((b.tilesD || 2) * GRID_SIZE) * 0.5 + extraTol;
      if (Math.abs(pt.x - b.x) <= hw && Math.abs(pt.z - b.z) <= hd) { const d = Math.hypot(pt.x - b.x, pt.z - b.z); if (d < bestDist) { bestDist = d; best = b; } }
    }
    return best;
  }

  function isPointerOverPreviewBody(clientX, clientY) {
    if (!placementState || placementState.isFixed || !placementState.mesh || !camera || !THREE_LIB || !canvas) return false;
    const body = placementState.mesh.getObjectByName("buildingBody"); if (!body) return false;
    const rect = canvas.getBoundingClientRect(), raycaster = new THREE_LIB.Raycaster();
    raycaster.setFromCamera({ x: ((clientX - rect.left) / rect.width) * 2 - 1, y: -((clientY - rect.top) / rect.height) * 2 + 1 }, camera);
    return raycaster.intersectObject(body, true).length > 0;
  }

  function ensureBgmPlaying() { if (isPageHidden) return; try { const s = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null"); if (s && s.muted) return; const bgm = document.getElementById("bgm-audio"); if (bgm && bgm.paused) bgm.play().catch(() => {}); } catch (e) {} }

  function handleVisibilityChange() {
    const hidden = document.hidden; isPageHidden = hidden;
    const bgm = document.getElementById("bgm-audio");
    if (hidden) {
      if (bgm && !bgm.paused) { bgmPausedByHide = true; bgm.pause(); }
      if (riverAudio && !riverAudio.paused) riverAudio.pause();
      if (ambCtx && ambCtx.state === "running") ambCtx.suspend().catch(() => {});
      window.ABADINO_AUDIO?.stopAll?.();
    } else {
      const stage = document.getElementById("stage-village");
      if (stage && !stage.classList.contains("hidden")) {
        if (bgmPausedByHide) { bgmPausedByHide = false; ensureBgmPlaying(); }
        if (ambCtx && ambCtx.state === "suspended") ambCtx.resume().catch(() => {});
      }
    }
  }

  function getAmbientVolumeScale() { if (isPageHidden) return 0; try { const s = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null"); if (s && s.muted) return 0; return Math.max(0, Math.min(1, ((s ? Number(s.masterVol) || 85 : 85) / 100) * ((s ? Number(s.sfxVol) || 80 : 80) / 100))); } catch (e) { return 0.75; } }
  function ensureRiverAudio() { if (isPageHidden) return; if (!riverAudio) { riverAudio = new Audio("river.mp3"); riverAudio.loop = true; riverAudio.preload = "auto"; riverAudio.volume = 0; } if (!riverAudioUnlocked) riverAudio.play().then(() => { riverAudioUnlocked = true; }).catch(() => {}); }
  function stopRiverAudio() { if (riverAudio) { try { riverAudio.pause(); riverAudio.currentTime = 0; riverAudio.volume = 0; } catch (e) {} } riverAudioUnlocked = false; }

  function updateRiverAudio(dt) {
    const volScale = getAmbientVolumeScale(), distToWaterEdge = Math.max(0, Math.abs(targetZ - riverCenterZSafe(targetX)) - riverHalfWidthSafe(targetX));
    const isDry = Boolean(getTerrain()?.isDroughtActive?.());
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
      const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
      s.onload = () => resolve(window.THREE); s.onerror = () => reject(new Error("Three.js load failed")); document.head.appendChild(s);
    });
  }

  function hasMosqueBuilt() { return villageBuildings.some(b => b.type === "mosque"); }

  function setupVillageHUD() {
    const backBtn = document.getElementById("btn-village-back"); if (backBtn && backBtn.parentElement) backBtn.parentElement.style.display = "none";
    const oldCompass = document.getElementById("village-north-compass"); if (oldCompass) oldCompass.remove();
    const zoomInBtn = document.getElementById("btn-village-zoom-in"); if (!zoomInBtn || !zoomInBtn.parentElement) return;
    const compassBtn = document.createElement("button"); compassBtn.id = "village-north-compass"; compassBtn.className = "map-ctrl-btn"; compassBtn.title = "بازگشت به شمال";
    compassBtn.style.cssText = "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:3px 0;line-height:1;";
    compassBtn.innerHTML = '<svg id="village-compass-arrow" width="10" height="10" viewBox="0 0 24 24"><polygon points="12,2 20,20 12,15 4,20" fill="#f5b942"/></svg><span style="font-family:Vazirmatn,sans-serif;font-size:9px;font-weight:800;color:#fff6c4;">شمال</span>';
    compassBtn.addEventListener("click", () => { targetCamYaw = 0; });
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
        sunLight.shadow.camera.left = -shadowHalf; sunLight.shadow.camera.right = shadowHalf; sunLight.shadow.camera.top = shadowHalf; sunLight.shadow.camera.bottom = -shadowHalf;
        sunLight.shadow.camera.updateProjectionMatrix(); sunLight.target.position.set(targetX, currentLookY, targetZ);
      }
    }
  }

  function buildScene(THREE) {
    if (isSceneBuilt) return;
    THREE_LIB = THREE; graphicsQuality = readSavedGraphicsQuality();
    const t = getTerrain(), centerX = t ? t.VALLEY_CENTER_X : 0, centerZ = t ? t.VALLEY_CENTER_Z : 0, half = t ? t.VALLEY_HALF : 50000;

    renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobileDevice, powerPreference: "high-performance" });
    renderer.shadowMap.enabled = graphicsQuality !== "low"; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping;

    scene = new THREE.Scene(); scene.background = new THREE.Color(0xc8a96e); scene.fog = new THREE.FogExp2(0xc8a96e, 0.0000012);
    camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 3, 950000);

    hemiLight = new THREE.HemisphereLight(0xf3ddb0, 0x87683a, 0.56); scene.add(hemiLight);
    sunLight = new THREE.DirectionalLight(0xf7d794, 0.70);
    sunLight.position.set(4200, 6500, centerZ + 3500); sunLight.target.position.set(centerX, 0, centerZ);
    scene.add(sunLight.target); sunLight.castShadow = graphicsQuality !== "low";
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

  function updateCamera(dt) {
    if (!camera) return;
    if (!isDragging && !isDraggingBuilding && (Math.abs(panVelX) > 0.5 || Math.abs(panVelZ) > 0.5)) { desiredTargetX += panVelX * dt; desiredTargetZ += panVelZ * dt; const friction = Math.exp(-7.5 * dt); panVelX *= friction; panVelZ *= friction; }
    const smooth = 1 - Math.exp(-10.5 * dt), maxDist = getDynamicMaxCamDist();
    targetCamDist = Math.max(MIN_CAM_DIST, Math.min(maxDist, targetCamDist));
    camDist += (targetCamDist - camDist) * smooth;
    userPitchOffset += (targetPitchOffset - userPitchOffset) * smooth;
    camYaw += (targetCamYaw - camYaw) * smooth;

    const arrow = document.getElementById("village-compass-arrow");
    if (arrow) arrow.style.transform = `rotate(${(camYaw * 180 / Math.PI).toFixed(1)}deg)`;

    clampTargetToZoomBounds();
    const panSmooth = 1 - Math.exp(-15 * dt); targetX += (desiredTargetX - targetX) * panSmooth; targetZ += (desiredTargetZ - targetZ) * panSmooth;
    const desiredNear = Math.max(4, Math.min(4000, camDist * 0.025));
    if (Math.abs(desiredNear - lastCamNear) > lastCamNear * 0.25) { lastCamNear = desiredNear; camera.near = desiredNear; camera.far = Math.max(380000, camDist * 6.0); camera.updateProjectionMatrix(); }
    currentLookY += (Math.max(0, getTerrainHeightSafe(targetX, targetZ)) - currentLookY) * smooth;
    const zoomRatio = Math.min(1, Math.max(0, (camDist - 1200) / Math.max(10000, maxDist - 1200)));
    const basePitch = 0.60 + zoomRatio * 0.68, pitch = Math.max(0.14, Math.min(basePitch, basePitch + userPitchOffset));

    const horizDist = Math.cos(pitch) * camDist;
    camera.position.set(targetX + Math.sin(camYaw) * horizDist, currentLookY + Math.sin(pitch) * camDist, targetZ + Math.cos(camYaw) * horizDist);
    camera.lookAt(targetX, currentLookY, targetZ);
  }

  let lastTime = performance.now();
  function animate(now) {
    const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) * 0.001));
    lastTime = now; const nowSec = now * 0.001, nowMs = Date.now();
    if (renderer && scene && camera) {
      updateCamera(dt); updateShadowFrustum(); updateAmbientAudio(dt);
      eng()?.updateWaterChannels?.(dt, nowSec);

      let isNight = false;
      try { const s = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null"); const hr = new Date().getHours(); isNight = Boolean(s && s.realDayNight && (hr < 6 || hr >= 19)); } catch (e) {}
      eng()?.setNightLighting?.(isNight);

      if (window.ABADINO_ECONOMY) window.ABADINO_ECONOMY.tick(dt);
      for (const f of animatedFlags) f.mesh.rotation.y = Math.sin(nowSec * 3.2 + f.phase) * 0.22;
      let completedIds = [];
      for (const site of activeWorkSites) {
        const b = site.building, total = Math.max(1000, (b.buildEndAt || 0) - (b.buildStartAt || 0)), pct = Math.min(1, Math.max(0, (nowMs - (b.buildStartAt || 0)) / total));
        if (b.workMode === "build" && site.bodyMesh) site.bodyMesh.scale.y = 0.22 + pct * 0.78;
        for (const w of site.workers) { const swing = Math.sin(nowSec * 8.5 + w.phase); w.armPivot.rotation.x = -0.6 + swing * 0.85; w.spark.visible = swing > 0.65; }
        if (nowMs >= b.buildEndAt) completedIds.push(site.buildingId);
      }
      if (completedIds.length) completedIds.forEach(id => finishBuildingWorkNow(id));
      const t = getTerrain();
      if (t) t.update(dt, nowSec, {
        THREE: THREE_LIB, scene, camera, sunLight, hemiLight, lightningLight, targetX, targetZ, currentLookY, camDist,
        onLightning: () => { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.playThunder(); if (api && api.onLightningFlash) api.onLightningFlash(); },
        onWeatherRainChange: r => { currentRainIntensity = r; },
        onDroughtChange: active => { restorePlacedBuildings(); window.ABADINO_VILLAGE_HUD?.onDroughtChange?.(active); }
      });
      if (window.ABADINO_AUDIO) { window.ABADINO_AUDIO.updateScheduledEvents(new Date(), hasMosqueBuilt()); window.ABADINO_AUDIO.updateSpatial(dt, { targetX, targetZ, camDist, minCamDist: MIN_CAM_DIST, riverZAtX: 9999999, rainIntensity: currentRainIntensity, buildings: villageBuildings }); }
      if (window.ABADINO_WILDLIFE) { try { window.ABADINO_WILDLIFE.update(dt, nowSec, { camDist, targetX, targetZ, valleyCenterX: t ? t.VALLEY_CENTER_X : 0, valleyCenterZ: t ? t.VALLEY_CENTER_Z : 0, valleyHalf: t ? t.VALLEY_HALF : 50000, habitableHalfSize, villageBuiltRadius, getTerrainHeight: getTerrainHeightSafe, riverCenterZ: riverCenterZSafe, riverHalfWidth: t ? t.riverHalfWidth : null, squareDistFromCenter: squareDistSafe }); } catch (e) {} }
      if (window.ABADINO_CITIZENS) { try { window.ABADINO_CITIZENS.update(dt, nowSec, { camDist, targetX, targetZ }); } catch (e) {} }
      renderer.render(scene, camera);
    }
    renderClouds(dt);
    animId = requestAnimationFrame(animate);
  }

  function handleCanvasTap(clientX, clientY) {
    if (placementState) { if (placementState.isFixed) return; const hit = raycastGroundPoint(clientX, clientY); if (hit) updatePlacementPreviewPos(hit.x, hit.z); return; }
    hideServiceRadiusOverlay();
    const bld = pickPlacedBuildingAt(clientX, clientY);
    if (bld) {
      const rad = getRadiusForBuilding(bld.type, bld.level || 1, bld.serviceRadius || 0);
      if (rad) showServiceRadiusOverlay(bld.x, bld.z, rad);
      if (window.ABADINO_VILLAGE_HUD?.showBuildingActionBar) window.ABADINO_VILLAGE_HUD.showBuildingActionBar(bld);
      else if (window.ABADINO_VILLAGE_HUD?.showBuildingInspectCard) window.ABADINO_VILLAGE_HUD.showBuildingInspectCard(bld);
    } else {
      window.ABADINO_VILLAGE_HUD?.hideBuildingActionBar?.();
    }
  }

  function applyRotatedPan(screenDx, screenDy, panSpeed) {
    const cosY = Math.cos(camYaw), sinY = Math.sin(camYaw);
    const localX = -screenDx * panSpeed, localZ = -screenDy * panSpeed * 1.25;
    const worldDx = localX * cosY + localZ * sinY, worldDz = -localX * sinY + localZ * cosY;
    desiredTargetX += worldDx; desiredTargetZ += worldDz; clampTargetToZoomBounds();
    panVelX = worldDx * 18; panVelZ = worldDz * 18;
  }

  function bindControls() {
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handleVisibilityChange);
    window.addEventListener("resize", () => { if (renderer && camera) { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setPixelRatio(currentPixelRatio); renderer.setSize(window.innerWidth, window.innerHeight, false); } if (cloudCanvas) { cloudCanvas.width = window.innerWidth; cloudCanvas.height = window.innerHeight; } });

    canvas.addEventListener("contextmenu", e => e.preventDefault());
    canvas.addEventListener("mousedown", e => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio();
      pointerDownX = dragStartX = e.clientX; pointerDownY = dragStartY = e.clientY; panVelX = 0; panVelZ = 0;
      if (e.button === 2) { isRightRotating = true; return; }
      if (placementState && !placementState.isFixed && isPointerOverPreviewBody(e.clientX, e.clientY)) { isDraggingBuilding = true; isDragging = false; return; }
      isDragging = true; isDraggingBuilding = false;
    });
    window.addEventListener("mousemove", e => {
      if (isRightRotating) { targetCamYaw -= (e.clientX - dragStartX) * 0.006; dragStartX = e.clientX; dragStartY = e.clientY; return; }
      if (isDraggingBuilding && placementState && !placementState.isFixed) { const hit = raycastGroundPoint(e.clientX, e.clientY); if (hit) updatePlacementPreviewPos(hit.x, hit.z); return; }
      if (!isDragging || camDist >= getDynamicMaxCamDist() * 0.96) return;
      applyRotatedPan(e.clientX - dragStartX, e.clientY - dragStartY, camDist * 0.0016);
      dragStartX = e.clientX; dragStartY = e.clientY;
    });
    window.addEventListener("mouseup", e => { if (isDragging && Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY) < 10) handleCanvasTap(e.clientX, e.clientY); isDragging = false; isRightRotating = false; isDraggingBuilding = false; });
    canvas.addEventListener("wheel", e => { e.preventDefault(); if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio(); targetCamDist = Math.max(MIN_CAM_DIST, Math.min(getDynamicMaxCamDist(), targetCamDist * (e.deltaY > 0 ? 1.24 : 0.78))); }, { passive: false });

    canvas.addEventListener("touchstart", e => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio();
      if (e.touches.length === 1) {
        twoFingerMode = null; panVelX = 0; panVelZ = 0; pointerDownX = dragStartX = e.touches[0].clientX; pointerDownY = dragStartY = e.touches[0].clientY;
        if (placementState && !placementState.isFixed && isPointerOverPreviewBody(dragStartX, dragStartY)) { isDraggingBuilding = true; isDragging = false; return; }
        isDragging = true; isDraggingBuilding = false;
      } else if (e.touches.length === 2) {
        isDragging = false; isDraggingBuilding = false; twoFingerMode = null; panVelX = 0; panVelZ = 0;
        const dx = e.touches[1].clientX - e.touches[0].clientX, dy = e.touches[1].clientY - e.touches[0].clientY;
        pinchStartDist = Math.hypot(dx, dy); pinchStartCamDist = targetCamDist;
        twoFingerStartAngle = Math.atan2(dy, dx); twoFingerStartYaw = targetCamYaw;
        twoFingerStartY0 = e.touches[0].clientY; twoFingerStartY1 = e.touches[1].clientY; twoFingerPrevCenterY = (twoFingerStartY0 + twoFingerStartY1) * 0.5;
      }
    }, { passive: true });

    canvas.addEventListener("touchmove", e => {
      if (e.touches.length === 1 && isDraggingBuilding && placementState && !placementState.isFixed) { const hit = raycastGroundPoint(e.touches[0].clientX, e.touches[0].clientY); if (hit) updatePlacementPreviewPos(hit.x, hit.z); }
      else if (e.touches.length === 1 && isDragging) { if (camDist >= getDynamicMaxCamDist() * 0.96) return; applyRotatedPan(e.touches[0].clientX - dragStartX, e.touches[0].clientY - dragStartY, camDist * 0.00175); dragStartX = e.touches[0].clientX; dragStartY = e.touches[0].clientY; }
      else if (e.touches.length === 2 && pinchStartDist > 0) {
        const dx = e.touches[1].clientX - e.touches[0].clientX, dy = e.touches[1].clientY - e.touches[0].clientY;
        const dist = Math.hypot(dx, dy), ang = Math.atan2(dy, dx), y0 = e.touches[0].clientY, y1 = e.touches[1].clientY, centerY = (y0 + y1) * 0.5;
        let angDelta = ang - twoFingerStartAngle; while (angDelta > Math.PI) angDelta -= Math.PI * 2; while (angDelta < -Math.PI) angDelta += Math.PI * 2;
        if (!twoFingerMode) {
          const distDelta = Math.abs(dist - pinchStartDist), dy0 = y0 - twoFingerStartY0, dy1 = y1 - twoFingerStartY1, avgVert = Math.abs((dy0 + dy1) * 0.5);
          if (Math.abs(angDelta) > 0.14 && distDelta < 28) twoFingerMode = "rotate";
          else if ((dy0 * dy1 > 0) && Math.abs(dy0) > 10 && Math.abs(dy1) > 10 && avgVert > distDelta * 1.45 && avgVert > 16) { twoFingerMode = "tilt"; twoFingerPrevCenterY = centerY; }
          else if (distDelta > 12) twoFingerMode = "zoom";
        }
        if (twoFingerMode === "rotate") targetCamYaw = twoFingerStartYaw - angDelta;
        else if (twoFingerMode === "zoom") targetCamDist = Math.max(MIN_CAM_DIST, Math.min(getDynamicMaxCamDist(), pinchStartCamDist * (pinchStartDist / Math.max(10, dist))));
        else if (twoFingerMode === "tilt") { targetPitchOffset = Math.max(-0.55, Math.min(0, targetPitchOffset + (centerY - twoFingerPrevCenterY) * 0.0024)); twoFingerPrevCenterY = centerY; }
      }
    }, { passive: true });

    canvas.addEventListener("touchend", e => { if (isDragging && e.changedTouches && e.changedTouches.length === 1) { const t = e.changedTouches[0]; if (Math.hypot(t.clientX - pointerDownX, t.clientY - pointerDownY) < 14) handleCanvasTap(t.clientX, t.clientY); } isDragging = false; isDraggingBuilding = false; pinchStartDist = 0; twoFingerMode = null; });
    document.getElementById("btn-village-zoom-in").addEventListener("click", () => { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio(); targetCamDist = Math.max(MIN_CAM_DIST, targetCamDist * 0.64); });
    document.getElementById("btn-village-zoom-out").addEventListener("click", () => { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio(); targetCamDist = Math.min(getDynamicMaxCamDist(), targetCamDist * 1.55); });
    document.getElementById("btn-village-center").addEventListener("click", () => { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio(); const t = getTerrain(); desiredTargetX = t ? t.VALLEY_CENTER_X : 0; desiredTargetZ = t ? t.VALLEY_CENTER_Z : 0; panVelX = 0; panVelZ = 0; targetCamDist = getDynamicMaxCamDist(); targetPitchOffset = 0; targetCamYaw = 0; });
  }

  function close() {
    cancelBuildingPlacement(); if (animId) cancelAnimationFrame(animId); animId = null; cloudActive = false; stopAmbientAudio();
    if (window.ABADINO_VILLAGE_HUD) window.ABADINO_VILLAGE_HUD.close();
    if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.stopAll();
    if (cloudCtx && cloudCanvas) cloudCtx.clearRect(0, 0, cloudCanvas.width, cloudCanvas.height);
    const stage = document.getElementById("stage-village"); if (stage) stage.classList.add("hidden");
  }

  return {
    init(callbacks) { api = callbacks; canvas = document.getElementById("village-canvas"); if (!canvas) return; setupVillageHUD(); bindControls(); },
    applyGraphicsQuality, startBuildingPlacement, confirmBuildingPlacement, cancelBuildingPlacement,
    nudgePlacement, rotatePlacement, startMovingExistingBuilding, setRoadStartPoint, confirmRoadLine,
    isBuildingConnectedToRoad, hasBuildingWaterAccess,
    showServiceRadiusOverlay, hideServiceRadiusOverlay, startBuildingUpgrade, finishBuildingWorkNow, removeBuildingById, getBuildingPreviewImage,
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
      playerData = data || {}; ensureBgmPlaying(); ensureAmbientAudio(); _cachedBuildings = null;
      if (window.ABADINO_ECONOMY) window.ABADINO_ECONOMY.loadForPlayer(playerData);
      if (window.ABADINO_VILLAGE_HUD && window.ABADINO_VILLAGE_HUD.init) window.ABADINO_VILLAGE_HUD.init({ playerData, onBackToWorld: () => { if (api && api.onBackToWorld) api.onBackToWorld(); } });
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.resolvePlayerLocation(playerData);
      const t = getTerrain(); targetX = desiredTargetX = t ? t.VALLEY_CENTER_X : 0; targetZ = desiredTargetZ = t ? t.VALLEY_CENTER_Z : 0;
      panVelX = 0; panVelZ = 0; currentLookY = 0; const startMaxDist = getDynamicMaxCamDist();
      camDist = startMaxDist; targetCamDist = startMaxDist; userPitchOffset = 0; targetPitchOffset = 0; camYaw = 0; targetCamYaw = 0;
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
