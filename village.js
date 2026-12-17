/* =========================================================
   آبادینو | موتور اصلی صحنه سه‌بعدی و جانمایی (village.js)
   - [باگ ۱] از بین رفتن ساختمان موقع جابه‌جایی (حل شد)
   - [باگ ۲] کش کردن لیست ساختمان‌ها (حل شد)
   - [باگ ۳] افزودن/حذف تکی meshها به‌جای rebuild کل صحنه (حل شد)
   - [باگ ۴] null check دکمه‌های HUD (حل شد)
   - [باگ ۸] بازگرداندن صدای منو (حل شد)
   - [باگ ۱۵] محدود کردن دوربین در portrait (حل شد)
   - [باگ ۱۶] جلوگیری از ساخت WebGLRenderer جدید (حل شد)
   - [باگ ۱۸] کش کردن Raycaster و Plane (حل شد)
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
  const MAIN_ROAD_HALF_W = 108;
  const DAROL_FIXED_X = 0;
  const DAROL_FIXED_Z = -(MAIN_ROAD_HALF_W + 8 * GRID_SIZE);

  let habitableHalfSize = 4500;
  let villageBuiltRadius = 0;

  let unlockedMinX = -50000;
  let unlockedMaxX = 50000;
  const PAN_MIN_Z = -48000;
  const PAN_MAX_Z = 56000;

  let targetX = 0, targetZ = 0, desiredTargetX = 0, desiredTargetZ = 0;
  let panVelX = 0, panVelZ = 0;

  let currentLookY = 0, camDist = 180000, targetCamDist = 180000;
  const MIN_CAM_DIST = 26;
  let userPitchOffset = 0, targetPitchOffset = 0, lastCamNear = 3;

  let isDragging = false, isDraggingBuilding = false;
  let dragStartX = 0, dragStartY = 0, pointerDownX = 0, pointerDownY = 0;

  let twoFingerMode = null, pinchStartDist = 0, pinchStartCamDist = 180000;
  let twoFingerStartY0 = 0, twoFingerStartY1 = 0, twoFingerPrevCenterY = 0;

  let lastShadowCamX = 999999, lastShadowCamZ = 999999, lastShadowHalf = -1;

  let villageBuildings = [];
  let placedMeshes = [];
  let placedMeshById = new Map(); // ✅ [باگ ۳] دسترسی سریع به mesh هر ساختمون
  let animatedFlags = [];
  let activeWorkSites = [];
  let currentRainIntensity = 0;

  let placementState = null;
  let serviceRadiusMesh = null;
  const previewImageCache = {};

  let ambCtx = null, ambMasterGain = null, ambWindGain = null, ambWindFilter = null, riverSynthGain = null, ambRunning = false;
  let bgmWasPlaying = false, riverAudio = null, riverAudioUnlocked = false;

  let cloudCanvas = null, cloudCtx = null, cloudActive = false, cloudPhase = "in", cloudProgress = 0, cloudPuffs = [];
  let onCloudsCoveredCallback = null, onCloudsClearedCallback = null;

  let _cachedBuildings = null;

  // ✅ [باگ ۱۸] کش Raycaster و Plane
  let _raycaster = null, _groundPlane = null, _hitVec = null;

  function getRaycaster() {
    if (!_raycaster && THREE_LIB) _raycaster = new THREE_LIB.Raycaster();
    return _raycaster;
  }
  function getGroundPlane() {
    if (!_groundPlane && THREE_LIB) _groundPlane = new THREE_LIB.Plane(new THREE_LIB.Vector3(0, 1, 0), -currentLookY);
    return _groundPlane;
  }
  function getHitVec() {
    if (!_hitVec && THREE_LIB) _hitVec = new THREE_LIB.Vector3();
    return _hitVec;
  }

  function eng() { return window.ABADINO_VILLAGE_ENGINE || null; }
  function snapForTiles(v, t) { return eng() ? eng().snapForTiles(v, t) : Math.round(v / GRID_SIZE) * GRID_SIZE; }
  function isRoadType(type) { return eng() ? eng().isRoadType(type) : (type === "road_small" || type === "road_big"); }

  function getTerrain() { return window.ABADINO_TERRAIN || null; }
  function riverCenterZSafe(x) { const t = getTerrain(); return t ? t.riverCenterZ(x) : 50000; }
  function riverHalfWidthSafe(x) { const t = getTerrain(); return t && typeof t.riverHalfWidth === "function" ? t.riverHalfWidth(x) : 1100; }
  function squareDistSafe(x, z) { const t = getTerrain(); return t ? t.squareDistFromCenter(x, z) : Math.max(Math.abs(x), Math.abs(z)); }

  function getTerrainHeightSafe(x, z) {
    const t = getTerrain();
    if (!t) return 0;
    const rawH = t.getTerrainHeight(x, z, habitableHalfSize);
    const rz = riverCenterZSafe(x), rw = riverHalfWidthSafe(x);
    if (Math.abs(z - rz) < rw + 120) return rawH;
    if (rawH > -15 && rawH < 55) return 0;
    return rawH;
  }

  function isPointBuildableSafe(x, z, tilesW = 2, tilesD = 2, ignoreId = null) {
    const halfW = (tilesW * GRID_SIZE) * 0.5, halfD = (tilesD * GRID_SIZE) * 0.5;
    if (x < unlockedMinX + 400 || x > unlockedMaxX - 400 || z < PAN_MIN_Z + 400 || z > PAN_MAX_Z - 400) return false;
    const rz = riverCenterZSafe(x), rw = riverHalfWidthSafe(x);
    if (Math.abs(z - rz) < rw + halfD + 30) return false;
    if (getTerrainHeightSafe(x, z) > 230) return false;
    if (Math.abs(z) < MAIN_ROAD_HALF_W + halfD - 0.5) return false;

    const list = loadSavedPlacedBuildings();
    for (const b of list) {
      if (ignoreId && b.id === ignoreId) continue;
      const bw = ((b.tilesW || 2) * GRID_SIZE) * 0.5, bd = ((b.tilesD || 2) * GRID_SIZE) * 0.5;
      if (Math.abs(x - b.x) < (halfW + bw - 1.5) && Math.abs(z - b.z) < (halfD + bd - 1.5)) return false;
    }
    return true;
  }

  function isBuildingConnectedToRoad(buildingId) {
    return eng() ? eng().isConnectedToMainRoad(buildingId) : false;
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

  // ✅ [باگ ۱۵] جلوگیری از فاصله‌ی خیلی زیاد دوربین در حالت portrait
  function getDynamicMaxCamDist() {
    const halfSpan = Math.max(50000, (unlockedMaxX - unlockedMinX) * 0.5) + 8000;
    const aspect = camera ? camera.aspect : (window.innerWidth / Math.max(1, window.innerHeight));
    const tanHalfV = Math.tan((46 * Math.PI) / 360);
    const baseDist = Math.max(halfSpan / tanHalfV, halfSpan / Math.max(0.22, tanHalfV * aspect)) * 1.04;
    // ✅ در portrait خیلی بلند محدودیت اعمال کن
    const maxAllowed = aspect < 0.55 ? 220000 : 340000;
    return Math.min(maxAllowed, Math.max(155000, baseDist));
  }

  function showServiceRadiusOverlay(x, z, radiusCells) {
    hideServiceRadiusOverlay();
    if (!scene || !THREE_LIB || !radiusCells) return;
    const size = radiusCells * GRID_SIZE, grp = new THREE_LIB.Group();
    const fill = new THREE_LIB.Mesh(new THREE_LIB.PlaneGeometry(size, size), new THREE_LIB.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.14, side: THREE_LIB.DoubleSide, depthWrite: false }));
    fill.rotation.x = -Math.PI * 0.5;
    const border = new THREE_LIB.LineSegments(new THREE_LIB.EdgesGeometry(new THREE_LIB.PlaneGeometry(size, size)), new THREE_LIB.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 }));
    border.rotation.x = -Math.PI * 0.5;
    grp.add(fill, border); grp.position.set(x, getTerrainHeightSafe(x, z) + 1.2, z);
    scene.add(grp); serviceRadiusMesh = grp;
  }
  function hideServiceRadiusOverlay() { if (serviceRadiusMesh && scene) scene.remove(serviceRadiusMesh); serviceRadiusMesh = null; }

  function createMesh(type, level, isPreview, tilesW, tilesD, skipFlagAnim = false, posX = null, posZ = null) {
    return eng()?.createBuildingMeshByType?.(THREE_LIB, type, level, isPreview, tilesW, tilesD, skipFlagAnim, animatedFlags, posX, posZ) || null;
  }

  // ✅ [باگ ۱۶] به‌جای WebGLRenderer جدید، از renderer موجود یا یه بار ساخته استفاده کن
  function getBuildingPreviewImage(type = "darol_hokomeh", level = 1) {
    const key = `${type}_${level}`;
    if (previewImageCache[key]) return previewImageCache[key];
    if (!THREE_LIB || !eng()) return "";
    try {
      // ✅ به‌جای ساختن WebGLRenderer جدید، از renderer موجود استفاده کن
      if (!renderer) return "";
      const prevTarget = renderer.getRenderTarget();
      const prevSize = new THREE_LIB.Vector2();
      renderer.getSize(prevSize);
      const prevPR = renderer.getPixelRatio();
      const prevClear = renderer.getClearColor(new THREE_LIB.Color());
      const prevClearAlpha = renderer.getClearAlpha();
      const prevShadowAuto = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false;

      renderer.setSize(220, 160, false);
      renderer.setPixelRatio(1);
      const tempCanvas = document.createElement("canvas");
      tempCanvas.width = 220; tempCanvas.height = 160;

      // رندر روی صحنه‌ی موقت
      const offScene = new THREE_LIB.Scene();
      offScene.add(new THREE_LIB.HemisphereLight(0xfff8dc, 0xc4a45a, 0.9));
      const dLight = new THREE_LIB.DirectionalLight(0xfff5d6, 0.95); dLight.position.set(450, 750, 550); offScene.add(dLight);
      const mesh = createMesh(type, level, false, null, null, true, null, null);
      if (mesh) offScene.add(mesh);
      const offCam = new THREE_LIB.PerspectiveCamera(40, 220 / 160, 5, 5000);
      if (type === "darol_hokomeh") { offCam.position.set(500, 460, 580); offCam.lookAt(0, 48, 0); }
      else if (type === "noble_house") { offCam.position.set(135, 110, 150); offCam.lookAt(0, 18, 0); }
      else if (type === "road_big") { offCam.position.set(180, 190, 200); offCam.lookAt(0, 0, 0); }
      else if (type === "road_small") { offCam.position.set(42, 46, 48); offCam.lookAt(0, 0, 0); }
      else { offCam.position.set(82, 74, 96); offCam.lookAt(0, 14, 0); }

      const prevBackground = scene.background;
      const prevScene = renderer.getRenderTarget();
      renderer.setRenderTarget(null);
      renderer.render(offScene, offCam);

      // کپی از canvas به tempCanvas
      const glCanvas = renderer.domElement;
      const tctx = tempCanvas.getContext("2d");
      tctx.drawImage(glCanvas, 0, 0, 220, 160);
      const url = tempCanvas.toDataURL("image/png");

      // بازگردانی
      renderer.setSize(prevSize.x, prevSize.y, false);
      renderer.setPixelRatio(prevPR);
      renderer.setRenderTarget(prevTarget);
      renderer.setClearColor(prevClear, prevClearAlpha);
      renderer.shadowMap.autoUpdate = prevShadowAuto;
      scene.background = prevBackground;

      previewImageCache[key] = url;
      return url;
    } catch (e) { return ""; }
  }

  function loadSavedPlacedBuildings() {
    if (_cachedBuildings !== null) return _cachedBuildings;
    _cachedBuildings = eng() ? eng().getSavedBuildings() : [];
    return _cachedBuildings;
  }
  function savePlacedBuildingsList(list) {
    _cachedBuildings = list;
    if (eng() && eng().invalidateCache) eng().invalidateCache();
    try { localStorage.setItem("abadino_placed_buildings_v1", JSON.stringify(list)); } catch (e) {}
  }
  function clearAllPlacedMeshes() {
    if (scene) placedMeshes.forEach(m => scene.remove(m));
    placedMeshes = [];
    placedMeshById.clear();
    animatedFlags = [];
    activeWorkSites = [];
  }

  // ✅ [باگ ۳] فقط یه ساختمون رو به صحنه اضافه می‌کنه
  function addBuildingToScene(b) {
    if (!scene || !THREE_LIB || !b) return;
    if (placedMeshById.has(b.id)) return; // جلوگیری از اضافه‌ی تکراری

    const mesh = createMesh(b.type, b.level || 1, false, b.tilesW, b.tilesD, false, b.x, b.z);
    if (!mesh) return;
    mesh.position.set(b.x, getTerrainHeightSafe(b.x, b.z), b.z);
    const body = mesh.getObjectByName("buildingBody");
    if (body) body.rotation.y = b.rotY || 0;
    mesh.userData = { buildingId: b.id, buildingType: b.type };

    if (!isRoadType(b.type) && b.buildEndAt && b.buildEndAt > Date.now() && eng()?.createConstructionOverlay) {
      const site = eng().createConstructionOverlay(THREE_LIB, b, ((b.tilesW || 2) * GRID_SIZE) * 0.5);
      mesh.add(site.group);
      activeWorkSites.push({ buildingId: b.id, building: b, bodyMesh: body, workers: site.workers });
    }
    scene.add(mesh);
    placedMeshes.push(mesh);
    placedMeshById.set(b.id, mesh);
  }

  // ✅ [باگ ۳] فقط یه ساختمون رو از صحنه حذف می‌کنه
  function removeBuildingFromScene(id) {
    const mesh = placedMeshById.get(id);
    if (!mesh) return;
    if (scene) scene.remove(mesh);
    const idx = placedMeshes.indexOf(mesh);
    if (idx >= 0) placedMeshes.splice(idx, 1);
    placedMeshById.delete(id);
    // حذف از activeWorkSites اگه بود
    for (let i = activeWorkSites.length - 1; i >= 0; i--) {
      if (activeWorkSites[i].buildingId === id) activeWorkSites.splice(i, 1);
    }
  }

  // ✅ [باگ ۳] فقط یه ساختمون رو به‌روزرسانی می‌کنه
  function updateBuildingInScene(b) {
    if (!b) return;
    const existing = placedMeshById.get(b.id);
    if (!existing) { addBuildingToScene(b); return; }
    // اگه سطح یا وضعیت ساخت عوض شد، حذف و اضافه کن
    const existingData = villageBuildings.find(v => v.id === b.id);
    const needRebuild = !existingData || existingData.level !== b.level || 
      (Boolean(existingData.buildEndAt) !== Boolean(b.buildEndAt)) ||
      (existingData.workMode !== b.workMode);
    if (needRebuild) {
      removeBuildingFromScene(b.id);
      addBuildingToScene(b);
    } else {
      // فقط موقعیت رو به‌روزرسانی کن
      existing.position.set(b.x, getTerrainHeightSafe(b.x, b.z), b.z);
      const body = existing.getObjectByName("buildingBody");
      if (body) body.rotation.y = b.rotY || 0;
    }
  }

  // ✅ [باگ ۳] فقط برای بار اول یا reset
  function restorePlacedBuildings() {
    clearAllPlacedMeshes();
    const list = loadSavedPlacedBuildings();
    villageBuildings = list.slice();
    list.forEach(addBuildingToScene);
  }

  function startBuildingUpgrade(buildingId, targetLevel, durationSec) {
    const list = loadSavedPlacedBuildings().slice();
    const idx = list.findIndex(b => b.id === buildingId);
    if (idx < 0) return null;
    const now = Date.now();
    list[idx].workMode = "upgrade"; list[idx].targetLevel = targetLevel; list[idx].buildStartAt = now; list[idx].buildEndAt = now + durationSec * 1000;
    savePlacedBuildingsList(list);
    // ✅ [باگ ۳] فقط ساختمون‌های تغییریافته رو به‌روزرسانی کن
    const updated = list[idx];
    villageBuildings = list.slice();
    updateBuildingInScene(updated);
    return updated;
  }

  function finishBuildingWorkNow(buildingId) {
    const list = loadSavedPlacedBuildings().slice();
    const idx = list.findIndex(b => b.id === buildingId);
    if (idx < 0) return null;
    const b = list[idx]; if (!b.buildEndAt) return b;
    const maxL = b.type === "darol_hokomeh" ? 15 : 3;
    b.level = Math.max(1, Math.min(maxL, Number(b.targetLevel) || Number(b.level) || 1));
    delete b.workMode; delete b.targetLevel; delete b.buildStartAt; delete b.buildEndAt;
    savePlacedBuildingsList(list);
    villageBuildings = list.slice();
    // ✅ [باگ ۳] فقط این ساختمون رو به‌روزرسانی کن
    updateBuildingInScene(b);
    window.ABADINO_VILLAGE_HUD?.onBuildingWorkFinished?.(b);
    return b;
  }

  function removeBuildingById(buildingId) {
    const list = loadSavedPlacedBuildings().filter(b => b.id !== buildingId);
    savePlacedBuildingsList(list);
    villageBuildings = list.slice();
    // ✅ [باگ ۳] فقط این ساختمون رو حذف کن
    removeBuildingFromScene(buildingId);
    return true;
  }

  // ✅ [باگ ۱] دیگر حذف نمی‌کند؛ فقط originalId را ذخیره می‌کند
  function startMovingExistingBuilding(bld) {
    if (!bld || bld.type === "darol_hokomeh") return false;
    return startBuildingPlacement({
      type: bld.type, name: bld.name, tilesW: bld.tilesW || 2, tilesD: bld.tilesD || 2,
      level: bld.level || 1, rotY: bld.rotY || 0, isRelocating: true,
      originalId: bld.id, serviceRadius: bld.serviceRadius || 0
    });
  }

  function updatePlacementPreviewPos(rawX, rawZ) {
    if (!placementState || !placementState.mesh) return;
    const snappedX = placementState.isFixed ? DAROL_FIXED_X : snapForTiles(Math.max(unlockedMinX + 450, Math.min(unlockedMaxX - 450, rawX)), placementState.tilesW);
    const snappedZ = placementState.isFixed ? DAROL_FIXED_Z : snapForTiles(Math.max(PAN_MIN_Z + 450, Math.min(PAN_MAX_Z - 450, rawZ)), placementState.tilesD);
    const valid = placementState.isFixed ? true : isPointBuildableSafe(snappedX, snappedZ, placementState.tilesW, placementState.tilesD, placementState.def?.originalId || null);
    placementState.x = snappedX; placementState.z = snappedZ; placementState.valid = valid;
    placementState.mesh.position.set(snappedX, getTerrainHeightSafe(snappedX, snappedZ), snappedZ);
    if (placementState.def.serviceRadius) showServiceRadiusOverlay(snappedX, snappedZ, placementState.def.serviceRadius);
    const tintHex = valid ? 0x22c55e : 0xef4444;
    (placementState.mesh.userData.previewMats || []).forEach(m => { m.emissive.setHex(tintHex); m.emissiveIntensity = valid ? 0.35 : 0.72; m.opacity = 0.76; });
  }

  function nudgePlacement(dxCells, dzCells) {
    if (!placementState || placementState.isFixed) return;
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

  function setRoadStartPoint() { if (!placementState || !placementState.isRoad) return null; placementState.roadStart = { x: placementState.x, z: placementState.z }; return placementState.roadStart; }

  function confirmRoadLine() {
    if (!placementState || !placementState.isRoad || !placementState.roadStart) return { ok: false, reason: "ابتدا نقطه مبدا را ثبت کنید" };
    const { def, tilesW, tilesD, roadStart, x: endX, z: endZ } = placementState;
    const step = def.type === "road_big" ? GRID_SIZE * 6 : GRID_SIZE, list = loadSavedPlacedBuildings().slice();
    let placedCount = 0;
    const newOnes = [];
    const tryPlaceAt = (px, pz) => {
      const sx = snapForTiles(px, tilesW), sz = snapForTiles(pz, tilesD);
      if (!isPointBuildableSafe(sx, sz, tilesW, tilesD, null)) return;
      const nb = { id: "rd_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6), type: def.type, name: def.name, level: 1, tilesW, tilesD, rotY: 0, x: sx, z: sz };
      list.push(nb); newOnes.push(nb);
      placedCount++;
    };
    const dirX = endX >= roadStart.x ? 1 : -1;
    for (let cx = roadStart.x; dirX > 0 ? cx <= endX : cx >= endX; cx += dirX * step) tryPlaceAt(cx, roadStart.z);
    const dirZ = endZ >= roadStart.z ? 1 : -1;
    for (let cz = roadStart.z; dirZ > 0 ? cz <= endZ : cz >= endZ; cz += dirZ * step) tryPlaceAt(endX, cz);
    placementState.roadStart = null;
    if (placedCount > 0) {
      savePlacedBuildingsList(list);
      villageBuildings = list.slice();
      // ✅ [باگ ۳] فقط راه‌های جدید رو اضافه کن
      newOnes.forEach(addBuildingToScene);
      return { ok: true, count: placedCount };
    }
    return { ok: false, reason: "هیچ قطعه راه جدیدی در این مسیر قابل ساخت نبود" };
  }

  function startBuildingPlacement(buildingDef, onConfirm, onCancel) {
    if (!scene || !THREE_LIB) return false;
    cancelBuildingPlacement();
    const isDarol = buildingDef.type === "darol_hokomeh", isRoad = isRoadType(buildingDef.type);
    const tw = buildingDef.tilesW || (isDarol ? 16 : (buildingDef.type === "noble_house" ? 4 : (buildingDef.type === "road_big" ? 6 : (isRoad ? 1 : 2))));
    const td = buildingDef.tilesD || (isDarol ? 16 : (buildingDef.type === "road_big" ? 6 : (isRoad ? 1 : 2)));
    const isFixed = Boolean(buildingDef.fixedPosition || isDarol);
    const mesh = createMesh(buildingDef.type, buildingDef.level || 1, true, tw, td, false, null, null);
    if (!mesh) return false;
    scene.add(mesh);
    const startX = isFixed ? DAROL_FIXED_X : snapForTiles(Math.abs(targetX) < 4000 ? targetX : 360, tw);
    const startZ = isFixed ? DAROL_FIXED_Z : snapForTiles(-(MAIN_ROAD_HALF_W + td * GRID_SIZE * 0.5), td);
    desiredTargetX = startX; desiredTargetZ = startZ;
    targetCamDist = Math.min(targetCamDist, isFixed ? 1550 : (isRoad ? 760 : 680));
    placementState = { def: buildingDef, isFixed, isRoad, roadStart: null, tilesW: tw, tilesD: td, rotY: buildingDef.rotY || 0, mesh, x: startX, z: startZ, valid: true, onConfirm, onCancel };
    const body = mesh.getObjectByName("buildingBody"); if (body) body.rotation.y = placementState.rotY;
    updatePlacementPreviewPos(startX, startZ);
    return true;
  }

  function confirmBuildingPlacement(durationSec = 15) {
    if (!placementState) return { ok: false, reason: "حالت جانمایی فعال نیست" };
    if (!placementState.valid) return { ok: false, reason: "این نقطه قابل ساخت نیست؛ جای دیگری انتخاب کنید" };
    const { def, tilesW, tilesD, rotY, x, z, isRoad, onConfirm } = placementState;
    const now = Date.now(), isReloc = Boolean(def.isRelocating);
    const newBld = {
      id: isReloc && def.originalId ? def.originalId : ("bld_" + now + "_" + Math.random().toString(36).slice(2, 5)),
      type: def.type, name: def.name || "سازه", level: def.level || 1,
      tilesW, tilesD, rotY: rotY || 0, x, z, serviceRadius: def.serviceRadius || 0
    };
    if (!isReloc && !isRoad) { newBld.targetLevel = 1; newBld.workMode = "build"; newBld.buildStartAt = now; newBld.buildEndAt = now + durationSec * 1000; }
    let list = loadSavedPlacedBuildings().slice();
    if (isReloc && def.originalId) {
      list = list.filter(b => b.id !== def.originalId);
      // ✅ [باگ ۳] حذف mesh قدیمی
      removeBuildingFromScene(def.originalId);
    }
    list.push(newBld);
    savePlacedBuildingsList(list);
    villageBuildings = list.slice();
    // ✅ [باگ ۳] فقط ساختمون جدید رو اضافه کن (نه rebuild کل)
    addBuildingToScene(newBld);
    if (isRoad) { nudgePlacement(0, -(def.type === "road_big" ? 6 : 1)); return { ok: true, building: newBld, continuousRoad: true }; }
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

  // ✅ [باگ ۱۸] استفاده از raycaster و plane کش‌شده
  function raycastGroundPoint(clientX, clientY) {
    if (!camera || !THREE_LIB || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const raycaster = getRaycaster();
    raycaster.setFromCamera({ x: ((clientX - rect.left) / rect.width) * 2 - 1, y: -((clientY - rect.top) / rect.height) * 2 + 1 }, camera);
    const plane = getGroundPlane();
    plane.constant = -currentLookY; // ✅ هر بار به‌روزرسانی کن
    const hit = getHitVec();
    return raycaster.ray.intersectPlane(plane, hit) ? hit : null;
  }

  function pickPlacedBuildingAt(clientX, clientY) {
    if (!camera || !THREE_LIB || !canvas || !placedMeshes.length) return null;
    const rect = canvas.getBoundingClientRect();
    const raycaster = getRaycaster();
    raycaster.setFromCamera({ x: ((clientX - rect.left) / rect.width) * 2 - 1, y: -((clientY - rect.top) / rect.height) * 2 + 1 }, camera);
    const hits = raycaster.intersectObjects(placedMeshes, true); if (!hits.length) return null;
    let obj = hits[0].object; while (obj && (!obj.userData || !obj.userData.buildingId)) obj = obj.parent;
    return obj && obj.userData && obj.userData.buildingId ? (loadSavedPlacedBuildings().find(b => b.id === obj.userData.buildingId) || null) : null;
  }

  function isPointerOverPreviewBody(clientX, clientY) {
    if (!placementState || placementState.isFixed || !placementState.mesh || !camera || !THREE_LIB || !canvas) return false;
    const body = placementState.mesh.getObjectByName("buildingBody"); if (!body) return false;
    const rect = canvas.getBoundingClientRect();
    const raycaster = getRaycaster();
    raycaster.setFromCamera({ x: ((clientX - rect.left) / rect.width) * 2 - 1, y: -((clientY - rect.top) / rect.height) * 2 + 1 }, camera);
    return raycaster.intersectObject(body, true).length > 0;
  }

  function pauseMenuBgm() { const bgm = document.getElementById("bgm-audio"); if (bgm && !bgm.paused) { bgmWasPlaying = true; bgm.pause(); } }
  // ✅ [باگ ۸] همیشه سعی کن پخش کنی، حتی اگه bgmWasPlaying false باشه
  function resumeMenuBgm() {
    const bgm = document.getElementById("bgm-audio");
    if (bgm) {
      bgmWasPlaying = false;
      if (bgm.paused) bgm.play().catch(() => {});
    }
  }
  function getAmbientVolumeScale() { try { const s = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null"); if (s && s.muted) return 0; return Math.max(0, Math.min(1, ((s ? Number(s.masterVol) || 85 : 85) / 100) * ((s ? Number(s.sfxVol) || 80 : 80) / 100))); } catch (e) { return 0.75; } }
  function ensureRiverAudio() { if (!riverAudio) { riverAudio = new Audio("river.mp3"); riverAudio.loop = true; riverAudio.preload = "auto"; riverAudio.volume = 0; } if (!riverAudioUnlocked) riverAudio.play().then(() => { riverAudioUnlocked = true; }).catch(() => {}); }
  function stopRiverAudio() { if (riverAudio) { try { riverAudio.pause(); riverAudio.currentTime = 0; riverAudio.volume = 0; } catch (e) {} } riverAudioUnlocked = false; }

  function updateRiverAudio(dt) {
    const volScale = getAmbientVolumeScale(), distToWaterEdge = Math.max(0, Math.abs(targetZ - riverCenterZSafe(targetX)) - riverHalfWidthSafe(targetX));
    let targetVol = 0;
    if (distToWaterEdge < 4200 && camDist < 12000 && volScale > 0.001) targetVol = Math.max(0, Math.min(0.68, (1 - Math.min(1, distToWaterEdge / 4200)) * (1 - Math.min(1, Math.max(0, (camDist - 500) / 11500))) * volScale * 0.8));
    if (riverAudio) { if (targetVol > 0.005 && riverAudio.paused) riverAudio.play().catch(() => {}); riverAudio.volume = Math.max(0, Math.min(1, riverAudio.volume + (targetVol - riverAudio.volume) * Math.min(1, dt * 5.0))); if (riverAudio.volume < 0.002 && targetVol === 0 && !riverAudio.paused) riverAudio.pause(); }
    if (riverSynthGain && ambCtx) riverSynthGain.gain.value += (targetVol * 0.22 - riverSynthGain.gain.value) * Math.min(1, dt * 4.5);
  }

  function ensureAmbientAudio() {
    ensureRiverAudio(); if (ambRunning) return;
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
    const compassBtn = document.createElement("button"); compassBtn.id = "village-north-compass"; compassBtn.className = "map-ctrl-btn"; compassBtn.title = "شمال";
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
        sunLight.shadow.camera.updateProjectionMatrix(); sunLight.target.position.set(targetX, currentLookY, targetZ);
      }
    }
  }

  function buildScene(THREE) {
    if (isSceneBuilt) return;
    THREE_LIB = THREE; graphicsQuality = readSavedGraphicsQuality();
    const t = getTerrain(), centerX = t ? t.VALLEY_CENTER_X : 0, centerZ = t ? t.VALLEY_CENTER_Z : 0, half = t ? t.VALLEY_HALF : 50000;

    renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobileDevice, powerPreference: "high-performance" });
    renderer.shadowMap.enabled = graphicsQuality !== "low"; renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.NoToneMapping;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xcab98a);
    scene.fog = new THREE.FogExp2(0xcab98a, 0.0000012);
    camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 3, 950000);

    hemiLight = new THREE.HemisphereLight(0xfaf0d2, 0x8c7448, 0.58);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xffecc2, 0.68);
    sunLight.position.set(4200, 6500, centerZ + 3500); sunLight.target.position.set(centerX, 0, centerZ);
    scene.add(sunLight.target); sunLight.castShadow = graphicsQuality !== "low";
    const shadowRes = isMobileDevice ? 512 : 1024;
    sunLight.shadow.mapSize.width = shadowRes; sunLight.shadow.mapSize.height = shadowRes;
    sunLight.shadow.camera.near = 100; sunLight.shadow.camera.far = 65000; sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    lightningLight = new THREE.DirectionalLight(0xdbeafe, 0); lightningLight.position.set(centerX, 18000, centerZ); scene.add(lightningLight);

    applyGraphicsQuality(graphicsQuality);
    if (t) t.buildScene(THREE, scene, renderer, habitableHalfSize);
    eng()?.buildTiledMainRoad?.(THREE, scene, (rx, ry) => eng().getDirtRoadTexture(THREE, rx, ry));

    if (window.ABADINO_WILDLIFE) {
      try { window.ABADINO_WILDLIFE.buildAll(THREE, { scene, valleyCenterX: centerX, valleyCenterZ: centerZ, valleyHalf: half, habitableHalfSize, getTerrainHeight: getTerrainHeightSafe, riverCenterZ: riverCenterZSafe, riverHalfWidth: t ? t.riverHalfWidth : null, squareDistFromCenter: squareDistSafe }); } catch (e) {}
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
    document.body.appendChild(cloudCanvas); cloudCtx = cloudCanvas.getContext("2d");
  }

  function startCloudTransition(onCovered, onCleared) {
    ensureCloudLayer(); cloudCanvas.width = window.innerWidth; cloudCanvas.height = window.innerHeight;
    onCloudsCoveredCallback = onCovered; onCloudsClearedCallback = onCleared || null; cloudPuffs = [];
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
      if (cloudPhase === "in") { const ease = 1 - Math.pow(1 - cloudProgress, 3), off = (1 - ease) * diag * 0.65 * p.speed; cx += (cx < w * 0.5 ? -off : off); cy += (cy < h * 0.5 ? -off * 0.4 : off * 0.4); alpha = Math.min(0.99, ease * 1.2); }
      else { const ease = Math.pow(cloudProgress, 2.1), off = ease * diag * 0.88 * p.speed; cx += (cx < w * 0.5 ? -off : off); cy += (cy < h * 0.5 ? -off * 0.35 : off * 0.35); alpha = Math.max(0, 1 - ease * 1.05); }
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
      const friction = Math.exp(-7.5 * dt); panVelX *= friction; panVelZ *= friction;
    }
    const panSmooth = 1 - Math.exp(-15 * dt);
    targetX += (desiredTargetX - targetX) * panSmooth; targetZ += (desiredTargetZ - targetZ) * panSmooth;

    const smooth = 1 - Math.exp(-10.5 * dt), maxDist = getDynamicMaxCamDist();
    targetCamDist = Math.max(MIN_CAM_DIST, Math.min(maxDist, targetCamDist));
    camDist += (targetCamDist - camDist) * smooth;
    userPitchOffset += (targetPitchOffset - userPitchOffset) * smooth;

    const desiredNear = Math.max(4, Math.min(4000, camDist * 0.025));
    if (Math.abs(desiredNear - lastCamNear) > lastCamNear * 0.25) { lastCamNear = desiredNear; camera.near = desiredNear; camera.far = Math.max(380000, camDist * 6.0); camera.updateProjectionMatrix(); }

    const desiredGroundY = Math.max(0, getTerrainHeightSafe(targetX, targetZ));
    currentLookY += (desiredGroundY - currentLookY) * smooth;

    const zoomRatio = Math.min(1, Math.max(0, (camDist - 1200) / Math.max(10000, maxDist - 1200)));
    const basePitch = 0.60 + zoomRatio * 0.68, pitch = Math.max(0.14, Math.min(basePitch, basePitch + userPitchOffset));

    camera.position.set(targetX, currentLookY + Math.sin(pitch) * camDist, targetZ + Math.cos(pitch) * camDist);
    camera.lookAt(targetX, currentLookY, targetZ);
  }

  let lastTime = performance.now();
  function animate(now) {
    const dt = Math.min(0.04, Math.max(0.001, (now - lastTime) * 0.001));
    lastTime = now; const nowSec = now * 0.001, nowMs = Date.now();

    if (renderer && scene && camera) {
      updateCamera(dt); updateShadowFrustum(); updateAmbientAudio(dt);
      if (window.ABADINO_ECONOMY) window.ABADINO_ECONOMY.tick(dt);
      for (const f of animatedFlags) f.mesh.rotation.y = Math.sin(nowSec * 3.2 + f.phase) * 0.22;

      let completedIds = [];
      for (const site of activeWorkSites) {
        const b = site.building, total = Math.max(1000, (b.buildEndAt || 0) - (b.buildStartAt || 0));
        const pct = Math.min(1, Math.max(0, (nowMs - (b.buildStartAt || 0)) / total));
        if (b.workMode === "build" && site.bodyMesh) site.bodyMesh.scale.y = 0.22 + pct * 0.78;
        for (const w of site.workers) { const swing = Math.sin(nowSec * 8.5 + w.phase); w.armPivot.rotation.x = -0.6 + swing * 0.85; w.spark.visible = swing > 0.65; }
        if (nowMs >= b.buildEndAt) completedIds.push(site.buildingId);
      }
      if (completedIds.length) completedIds.forEach(id => finishBuildingWorkNow(id));

      const t = getTerrain();
      if (t) {
        t.update(dt, nowSec, { THREE: THREE_LIB, scene, camera, sunLight, hemiLight, lightningLight, targetX, targetZ, currentLookY, camDist, onLightning: () => { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.playThunder(); if (api && api.onLightningFlash) api.onLightningFlash(); }, onWeatherRainChange: r => { currentRainIntensity = r; } });
      }
      if (window.ABADINO_AUDIO) { window.ABADINO_AUDIO.updateScheduledEvents(new Date(), hasMosqueBuilt()); window.ABADINO_AUDIO.updateSpatial(dt, { targetX, targetZ, camDist, minCamDist: MIN_CAM_DIST, riverZAtX: 9999999, rainIntensity: currentRainIntensity, buildings: villageBuildings }); }
      if (window.ABADINO_WILDLIFE) { try { window.ABADINO_WILDLIFE.update(dt, nowSec, { camDist, targetX, targetZ, valleyCenterX: t ? t.VALLEY_CENTER_X : 0, valleyCenterZ: t ? t.VALLEY_CENTER_Z : 0, valleyHalf: t ? t.VALLEY_HALF : 50000, habitableHalfSize, villageBuiltRadius, getTerrainHeight: getTerrainHeightSafe, riverCenterZ: riverCenterZSafe, riverHalfWidth: t ? t.riverHalfWidth : null, squareDistFromCenter: squareDistSafe }); } catch (e) {} }
      if (window.ABADINO_CITIZENS) { try { window.ABADINO_CITIZENS.update(dt, nowSec, { camDist, targetX, targetZ }); } catch (e) {} }

      renderer.render(scene, camera);
    }
    renderClouds(dt);
    animId = requestAnimationFrame(animate);
  }

  function handleCanvasTap(clientX, clientY) {
    if (placementState) {
      if (placementState.isFixed) return;
      const hit = raycastGroundPoint(clientX, clientY); if (hit) updatePlacementPreviewPos(hit.x, hit.z);
      return;
    }
    hideServiceRadiusOverlay();
    const bld = pickPlacedBuildingAt(clientX, clientY);
    if (bld) { if (bld.serviceRadius) showServiceRadiusOverlay(bld.x, bld.z, bld.serviceRadius); if (window.ABADINO_VILLAGE_HUD?.showBuildingInspectCard) window.ABADINO_VILLAGE_HUD.showBuildingInspectCard(bld); }
  }

  // ✅ [باگ ۴] null check برای همه‌ی دکمه‌ها
  function bindControls() {
    window.addEventListener("resize", () => { if (renderer && camera) { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setPixelRatio(currentPixelRatio); renderer.setSize(window.innerWidth, window.innerHeight, false); } if (cloudCanvas) { cloudCanvas.width = window.innerWidth; cloudCanvas.height = window.innerHeight; } });
    if (!canvas) return;
    canvas.addEventListener("mousedown", e => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio();
      pointerDownX = dragStartX = e.clientX; pointerDownY = dragStartY = e.clientY; panVelX = 0; panVelZ = 0;
      if (placementState && !placementState.isFixed && isPointerOverPreviewBody(e.clientX, e.clientY)) { isDraggingBuilding = true; isDragging = false; return; }
      isDragging = true; isDraggingBuilding = false;
    });
    window.addEventListener("mousemove", e => {
      if (isDraggingBuilding && placementState && !placementState.isFixed) { const hit = raycastGroundPoint(e.clientX, e.clientY); if (hit) updatePlacementPreviewPos(hit.x, hit.z); return; }
      if (!isDragging) return;
      const panSpeed = camDist * 0.0016, dx = -(e.clientX - dragStartX) * panSpeed, dz = -(e.clientY - dragStartY) * panSpeed * 1.25;
      desiredTargetX = Math.max(unlockedMinX, Math.min(unlockedMaxX, desiredTargetX + dx)); desiredTargetZ = Math.max(PAN_MIN_Z, Math.min(PAN_MAX_Z, desiredTargetZ + dz));
      panVelX = dx * 18; panVelZ = dz * 18; dragStartX = e.clientX; dragStartY = e.clientY;
    });
    window.addEventListener("mouseup", e => { if (isDragging && Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY) < 10) handleCanvasTap(e.clientX, e.clientY); isDragging = false; isDraggingBuilding = false; });
    canvas.addEventListener("wheel", e => { e.preventDefault(); if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio(); targetCamDist = Math.max(MIN_CAM_DIST, Math.min(getDynamicMaxCamDist(), targetCamDist * (e.deltaY > 0 ? 1.24 : 0.78))); }, { passive: false });
    canvas.addEventListener("touchstart", e => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio();
      if (e.touches.length === 1) {
        twoFingerMode = null; panVelX = 0; panVelZ = 0; pointerDownX = dragStartX = e.touches[0].clientX; pointerDownY = dragStartY = e.touches[0].clientY;
        if (placementState && !placementState.isFixed && isPointerOverPreviewBody(dragStartX, dragStartY)) { isDraggingBuilding = true; isDragging = false; return; }
        isDragging = true; isDraggingBuilding = false;
      } else if (e.touches.length === 2) {
        isDragging = false; isDraggingBuilding = false; twoFingerMode = null; panVelX = 0; panVelZ = 0;
        pinchStartDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); pinchStartCamDist = targetCamDist;
        twoFingerStartY0 = e.touches[0].clientY; twoFingerStartY1 = e.touches[1].clientY; twoFingerPrevCenterY = (twoFingerStartY0 + twoFingerStartY1) * 0.5;
      }
    }, { passive: true });
    canvas.addEventListener("touchmove", e => {
      if (e.touches.length === 1 && isDraggingBuilding && placementState && !placementState.isFixed) { const hit = raycastGroundPoint(e.touches[0].clientX, e.touches[0].clientY); if (hit) updatePlacementPreviewPos(hit.x, hit.z); }
      else if (e.touches.length === 1 && isDragging) {
        const panSpeed = camDist * 0.00175, dx = -(e.touches[0].clientX - dragStartX) * panSpeed, dz = -(e.touches[0].clientY - dragStartY) * panSpeed * 1.25;
        desiredTargetX = Math.max(unlockedMinX, Math.min(unlockedMaxX, desiredTargetX + dx)); desiredTargetZ = Math.max(PAN_MIN_Z, Math.min(PAN_MAX_Z, desiredTargetZ + dz));
        panVelX = dx * 20; panVelZ = dz * 20; dragStartX = e.touches[0].clientX; dragStartY = e.touches[0].clientY;
      } else if (e.touches.length === 2 && pinchStartDist > 0) {
        const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        const y0 = e.touches[0].clientY, y1 = e.touches[1].clientY, centerY = (y0 + y1) * 0.5;
        if (!twoFingerMode) { const distDelta = Math.abs(dist - pinchStartDist), dy0 = y0 - twoFingerStartY0, dy1 = y1 - twoFingerStartY1, avgVert = Math.abs((dy0 + dy1) * 0.5); if ((dy0 * dy1 > 0) && Math.abs(dy0) > 10 && Math.abs(dy1) > 10 && avgVert > distDelta * 1.45 && avgVert > 16) { twoFingerMode = "tilt"; twoFingerPrevCenterY = centerY; } else if (distDelta > 12) twoFingerMode = "zoom"; }
        if (twoFingerMode === "zoom") targetCamDist = Math.max(MIN_CAM_DIST, Math.min(getDynamicMaxCamDist(), pinchStartCamDist * (pinchStartDist / Math.max(10, dist))));
        else if (twoFingerMode === "tilt") { targetPitchOffset = Math.max(-0.55, Math.min(0, targetPitchOffset + (centerY - twoFingerPrevCenterY) * 0.0024)); twoFingerPrevCenterY = centerY; }
      }
    }, { passive: true });
    canvas.addEventListener("touchend", e => { if (isDragging && e.changedTouches && e.changedTouches.length === 1) { const t = e.changedTouches[0]; if (Math.hypot(t.clientX - pointerDownX, t.clientY - pointerDownY) < 14) handleCanvasTap(t.clientX, t.clientY); } isDragging = false; isDraggingBuilding = false; pinchStartDist = 0; twoFingerMode = null; });

    // ✅ [باگ ۴] null check برای دکمه‌ها
    const zoomIn = document.getElementById("btn-village-zoom-in");
    if (zoomIn) zoomIn.addEventListener("click", () => { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio(); targetCamDist = Math.max(MIN_CAM_DIST, targetCamDist * 0.64); });
    const zoomOut = document.getElementById("btn-village-zoom-out");
    if (zoomOut) zoomOut.addEventListener("click", () => { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio(); targetCamDist = Math.min(getDynamicMaxCamDist(), targetCamDist * 1.55); });
    const centerBtn = document.getElementById("btn-village-center");
    if (centerBtn) centerBtn.addEventListener("click", () => { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init(); ensureAmbientAudio(); const t = getTerrain(); desiredTargetX = t ? t.VALLEY_CENTER_X : 0; desiredTargetZ = t ? t.VALLEY_CENTER_Z : 0; panVelX = 0; panVelZ = 0; targetCamDist = getDynamicMaxCamDist(); targetPitchOffset = 0; });
  }

  function close() {
    cancelBuildingPlacement(); if (animId) cancelAnimationFrame(animId); animId = null; cloudActive = false;
    stopAmbientAudio(); resumeMenuBgm();
    if (window.ABADINO_VILLAGE_HUD) window.ABADINO_VILLAGE_HUD.close();
    if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.stopAll();
    if (cloudCtx && cloudCanvas) cloudCtx.clearRect(0, 0, cloudCanvas.width, cloudCanvas.height);
    const stage = document.getElementById("stage-village"); if (stage) stage.classList.add("hidden");
  }

  return {
    init(callbacks) { api = callbacks; canvas = document.getElementById("village-canvas"); if (!canvas) return; setupVillageHUD(); bindControls(); },
    applyGraphicsQuality, startBuildingPlacement, confirmBuildingPlacement, cancelBuildingPlacement,
    nudgePlacement, rotatePlacement, startMovingExistingBuilding, setRoadStartPoint, confirmRoadLine, isBuildingConnectedToRoad,
    showServiceRadiusOverlay, hideServiceRadiusOverlay, startBuildingUpgrade, finishBuildingWorkNow, removeBuildingById, getBuildingPreviewImage,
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
      if (villageBuildings.length === 0) { savePlacedBuildingsList([]); clearAllPlacedMeshes(); }
    },
    playCaravanSound() { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.playCaravan(); },
    setLocation(lat, lon) { if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.setLocation(lat, lon); },
    openWithClouds(data, worldAbadisList, onSwitchScreen) {
      playerData = data || {}; pauseMenuBgm(); ensureAmbientAudio();
      _cachedBuildings = null;
      if (window.ABADINO_ECONOMY) window.ABADINO_ECONOMY.loadForPlayer(playerData);
      if (window.ABADINO_VILLAGE_HUD && window.ABADINO_VILLAGE_HUD.init) window.ABADINO_VILLAGE_HUD.init({ playerData, onBackToWorld: () => { if (api && api.onBackToWorld) api.onBackToWorld(); } });
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.resolvePlayerLocation(playerData);
      const t = getTerrain(); targetX = desiredTargetX = t ? t.VALLEY_CENTER_X : 0; targetZ = desiredTargetZ = t ? t.VALLEY_CENTER_Z : 0;
      panVelX = 0; panVelZ = 0; currentLookY = 0; const startMaxDist = getDynamicMaxCamDist();
      camDist = startMaxDist; targetCamDist = startMaxDist; userPitchOffset = 0; targetPitchOffset = 0;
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
