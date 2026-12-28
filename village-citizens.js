/* =========================================================
   آبادینو | کاروان‌ها، اسب‌ها، شترها و اهالی با InstancedMesh انیمیشن‌دار (village-citizens.js)
   - کاهش Draw Call از ۱۲۰۰+ به حدود ۱۲ عدد ثابت (با حفظ کامل انیمیشن پا، دست، چرخ و رنگ لباس‌ها)
   - حفظ کامل کاروان‌ها، ارابه‌ها، اسب‌سوارها، عابران جاده اصلی و رفت‌وآمد هوشمند اهالی در کوچه‌ها
   - پشتیبانی کامل از getCaravanPositions()، refreshNetwork() و دور زدن میدان مرکزی
   ========================================================= */

window.ABADINO_CITIZENS = (() => {
  const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
  const MAX_RESIDENTS = isMobileDevice ? 26 : 48;
  const MAX_HUMANS = 200;
  const MAX_HORSES = 48;
  const MAX_CAMELS = 48;
  const MAX_CARTS = 28;

  const GRID_SIZE = 36;
  const MAIN_ROAD_HALF_W = 108;
  const ROAD_SURFACE_Y = 2.65;
  const PLAZA_INNER_R = 16 * 36;
  const PLAZA_OUTER_R = 19 * 36;
  const PLAZA_MID_R = (PLAZA_INNER_R + PLAZA_OUTER_R) * 0.5;
  const DETOUR_START_X = PLAZA_OUTER_R + 110;

  let rootGroup = null;
  let caravans = [];
  let roadWalkers = [];
  let residents = [];
  let activeResidentsCount = 0;
  let spawnTimer = 20;
  let walkerSpawnTimer = 1.8;
  let threeRef = null;
  let terrainHeightFn = () => 0;
  let cachedHasPlaza = false;
  let plazaCheckTimer = 0;

  let navNodes = [];
  let navAdjacency = [];
  let poiBuckets = { home: [], farm: [], work: [], plaza: [], market: [], mosque: [], civic: [], alley: [] };
  let lastGraphCheckMs = 0;
  let _navGraphDirty = true;
  let simDayHour = 8.5;
  let cachedRealDayNight = false;
  let lastSettingsCheckMs = 0;

  // InstancedMesh pools (~12 DC total for ALL humans, horses, camels & carts)
  let imHumanBody = null, imHumanHead = null, imHumanLegL = null, imHumanLegR = null, imHumanArmL = null, imHumanArmR = null;
  let imHorseBody = null, imHorseLegA = null, imHorseLegB = null;
  let imCamelBody = null, imCamelLegA = null, imCamelLegB = null;
  let imCartBody = null, imCartWheels = null;

  let _mParent = null, _mLocal = null, _mFinal = null;
  let _tmpObj = null, _tmpLoc = null, _tmpColor = null;

  const TUNIC_HEX = [0xd8c39c, 0x2a5c63, 0x94362e, 0xc48f35, 0x384b73, 0x456944, 0x784434];
  const GUARD_HEX = 0x525c69;
  const HORSE_HEX = [0x3b3836, 0xebe8e1, 0x7a4426];
  const CAMEL_HEX = [0xcf944d, 0xc48a42, 0xd8a05c];
  const HEAD_HEX  = [0xe7dcc5, 0xf2ead7, 0xd9c298, 0x1f5c63, 0x9e3428];

  function getSavedBuildingsSafe() {
    if (window.ABADINO_VILLAGE_ENGINE?.getSavedBuildings) return window.ABADINO_VILLAGE_ENGINE.getSavedBuildings();
    try {
      const list = JSON.parse(localStorage.getItem("abadino_placed_buildings_v1") || "[]");
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }

  function checkHasCentralPlaza() {
    return getSavedBuildingsSafe().some(b => b.type === "central_plaza");
  }

  function isRealDayNightOn() {
    const now = performance.now();
    if (now - lastSettingsCheckMs < 2500) return cachedRealDayNight;
    lastSettingsCheckMs = now;
    try {
      const s = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null");
      cachedRealDayNight = Boolean(s && s.realDayNight);
    } catch (e) { cachedRealDayNight = false; }
    return cachedRealDayNight;
  }

  function getCurrentHour(dt) {
    if (isRealDayNightOn()) {
      const d = new Date();
      return d.getHours() + d.getMinutes() / 60;
    }
    simDayHour = (simDayHour + dt / 24) % 24;
    return simDayHour;
  }

  function getDayPhase(hour) {
    if (hour >= 6 && hour < 11) return "morning";
    if (hour >= 11 && hour < 17) return "midday";
    if (hour >= 17 && hour < 21) return "evening";
    return "night";
  }

  function getSmartRoadTransform(x, baseZ, dir) {
    const baseYaw = dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    if (!cachedHasPlaza || Math.abs(x) >= DETOUR_START_X) return { z: baseZ, yaw: baseYaw };
    const sideSign = baseZ < 0 ? -1 : 1;
    const laneOffset = Math.max(-34, Math.min(34, (Math.abs(baseZ) - 54) * 0.65));
    const targetR = PLAZA_MID_R + laneOffset;
    const getZAt = (px) => {
      const ax = Math.abs(px);
      if (ax >= DETOUR_START_X) return baseZ;
      if (ax <= targetR * 0.98) return sideSign * Math.sqrt(Math.max(1, targetR * targetR - ax * ax));
      const t = (DETOUR_START_X - ax) / Math.max(1, DETOUR_START_X - targetR * 0.98);
      const smooth = t * t * (3 - 2 * t);
      const arcEdgeZ = sideSign * Math.sqrt(Math.max(1, targetR * targetR - (targetR * 0.98) * (targetR * 0.98)));
      return baseZ + (arcEdgeZ - baseZ) * smooth;
    };
    const zNow = getZAt(x), zNext = getZAt(x + dir * 10);
    return { z: zNow, yaw: Math.atan2(dir * 10, zNext - zNow) };
  }

  function getCaravanPositions() {
    const out = [];
    for (let i = 0; i < caravans.length; i++) {
      const cv = caravans[i];
      if (!cv) continue;
      const tr = getSmartRoadTransform(cv.x, cv.laneZ, cv.dir);
      out.push({ x: cv.x, z: tr.z, dir: cv.dir });
    }
    return out;
  }

  function mergeGeos(THREE, list) {
    let total = 0;
    const prepped = [];
    for (let i = 0; i < list.length; i++) {
      const { geo, mat4 } = list[i];
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      if (mat4) g.applyMatrix4(mat4);
      if (!g.attributes.normal) g.computeVertexNormals();
      prepped.push(g);
      total += g.attributes.position.count;
    }
    const pos = new Float32Array(total * 3);
    const norm = new Float32Array(total * 3);
    let off = 0;
    for (let i = 0; i < prepped.length; i++) {
      const g = prepped[i];
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array, off * 3);
      norm.set(g.attributes.normal.array, off * 3);
      off += c;
      g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    out.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
    out.computeBoundingSphere();
    return out;
  }

  function mkM4(THREE, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    o.rotation.set(rx, ry, rz);
    o.updateMatrix();
    return o.matrix.clone();
  }

  function buildFacetedProfileGeo(THREE, pts, depth, bevelSize, bevelThick) {
    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevelThick, bevelSize, bevelSegments: 1 });
    geo.translate(0, 0, -depth * 0.5);
    geo.rotateY(-Math.PI * 0.5);
    geo.computeVertexNormals();
    return geo;
  }

  function buildInstancedPools(THREE) {
    _mParent = new THREE.Matrix4();
    _mLocal = new THREE.Matrix4();
    _mFinal = new THREE.Matrix4();
    _tmpObj = new THREE.Object3D();
    _tmpLoc = new THREE.Object3D();
    _tmpColor = new THREE.Color();

    const sph = new THREE.SphereGeometry(1, 8, 6);
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 7);
    const box = new THREE.BoxGeometry(1, 1, 1);

    // 1. Human Instanced Parts (scale 3.2 baked into geometry!)
    const HS = 3.2;
    const hBodyGeo = mergeGeos(THREE, [
      { geo: new THREE.CylinderGeometry(0.43, 0.59, 1.65, 8), mat4: mkM4(THREE, 0, 2.16 * HS, 0, HS, HS, 0.78 * HS) },
      { geo: sph, mat4: mkM4(THREE, 0, 2.88 * HS, 0, 0.55 * HS, 0.32 * HS, 0.43 * HS) },
      { geo: new THREE.TorusGeometry(0.47, 0.075, 5, 10), mat4: mkM4(THREE, 0, 1.65 * HS, 0, HS, 0.78 * HS, HS, Math.PI * 0.5) }
    ]);
    const hHeadGeo = mergeGeos(THREE, [
      { geo: sph, mat4: mkM4(THREE, 0, 3.72 * HS, 0.015 * HS, 0.43 * HS, 0.53 * HS, 0.39 * HS) },
      { geo: sph, mat4: mkM4(THREE, 0, 4.18 * HS, 0, 0.49 * HS, 0.25 * HS, 0.43 * HS) }
    ]);
    const hLegGeo = mergeGeos(THREE, [
      { geo: new THREE.CylinderGeometry(0.205, 0.155, 1.12, 6), mat4: mkM4(THREE, 0, -0.56 * HS, 0, HS, HS, HS) },
      { geo: sph, mat4: mkM4(THREE, 0, -1.25 * HS, 0.20 * HS, 0.19 * HS, 0.14 * HS, 0.34 * HS) }
    ]);
    const hArmGeo = mergeGeos(THREE, [
      { geo: new THREE.CylinderGeometry(0.18, 0.13, 0.72, 6), mat4: mkM4(THREE, 0, -0.36 * HS, 0, HS, HS, HS) },
      { geo: new THREE.CylinderGeometry(0.11, 0.095, 0.42, 5), mat4: mkM4(THREE, 0, -0.92 * HS, 0.06 * HS, HS, HS, HS, 0.22) }
    ]);

    const matHumanBody = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, metalness: 0.08, flatShading: true });
    const matHumanHead = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, metalness: 0.05, flatShading: true });
    const matHumanLeg  = new THREE.MeshStandardMaterial({ color: 0x70543c, roughness: 0.90, metalness: 0.04, flatShading: true });
    const matHumanArm  = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0.06, flatShading: true });

    imHumanBody = new THREE.InstancedMesh(hBodyGeo, matHumanBody, MAX_HUMANS);
    imHumanHead = new THREE.InstancedMesh(hHeadGeo, matHumanHead, MAX_HUMANS);
    imHumanLegL = new THREE.InstancedMesh(hLegGeo, matHumanLeg, MAX_HUMANS);
    imHumanLegR = new THREE.InstancedMesh(hLegGeo, matHumanLeg, MAX_HUMANS);
    imHumanArmL = new THREE.InstancedMesh(hArmGeo, matHumanArm, MAX_HUMANS);
    imHumanArmR = new THREE.InstancedMesh(hArmGeo, matHumanArm, MAX_HUMANS);

    // 2. Horse Instanced Parts (scale 7.4 baked in)
    const S_H = 7.4;
    const hRump = buildFacetedProfileGeo(THREE, [[-0.80, 0.16], [-0.52, 0.40], [-0.14, 0.34], [-0.18, -0.22], [-0.56, -0.22], [-0.78, -0.06]], 0.28, 0.08, 0.10);
    const hMid  = buildFacetedProfileGeo(THREE, [[-0.18, 0.34], [0.22, 0.31], [0.26, -0.24], [-0.20, -0.23]], 0.30, 0.085, 0.105);
    const hChst = buildFacetedProfileGeo(THREE, [[0.20, 0.32], [0.56, 0.44], [0.76, 0.12], [0.64, -0.24], [0.22, -0.25]], 0.27, 0.08, 0.10);
    const hNckL = buildFacetedProfileGeo(THREE, [[-0.16, 0.0], [0.24, -0.10], [0.34, 0.42], [-0.06, 0.42]], 0.15, 0.05, 0.07);
    const hNckU = buildFacetedProfileGeo(THREE, [[-0.08, 0.38], [0.32, 0.38], [0.46, 0.74], [0.24, 0.90], [0.02, 0.78]], 0.13, 0.045, 0.065);
    const hSkul = buildFacetedProfileGeo(THREE, [[-0.10, 0.20], [0.12, 0.24], [0.22, 0.02], [0.14, -0.18], [-0.08, -0.12]], 0.12, 0.04, 0.055);
    const hMuzz = buildFacetedProfileGeo(THREE, [[0.18, 0.06], [0.44, -0.16], [0.36, -0.34], [0.12, -0.16]], 0.095, 0.035, 0.045);
    const hTail = buildFacetedProfileGeo(THREE, [[0.0, 0.04], [-0.15, -0.08], [-0.24, -0.58], [-0.10, -0.62], [-0.04, -0.14]], 0.06, 0.025, 0.035);

    const horseBodyGeo = mergeGeos(THREE, [
      { geo: hRump, mat4: mkM4(THREE, 0, 1.36 * S_H, 0, S_H, S_H, S_H) },
      { geo: hMid,  mat4: mkM4(THREE, 0, 1.36 * S_H, 0, S_H, S_H, S_H) },
      { geo: hChst, mat4: mkM4(THREE, 0, 1.36 * S_H, 0, S_H, S_H, S_H) },
      { geo: hNckL, mat4: mkM4(THREE, 0, 1.52 * S_H, 0.46 * S_H, S_H, S_H, S_H) },
      { geo: hNckU, mat4: mkM4(THREE, 0, 1.52 * S_H, 0.46 * S_H, S_H, S_H, S_H) },
      { geo: hSkul, mat4: mkM4(THREE, 0, 2.30 * S_H, 0.80 * S_H, S_H, S_H, S_H) },
      { geo: hMuzz, mat4: mkM4(THREE, 0, 2.30 * S_H, 0.80 * S_H, S_H, S_H, S_H) },
      { geo: hTail, mat4: mkM4(THREE, 0, 1.60 * S_H, -0.78 * S_H, S_H, S_H, S_H) },
      { geo: box,   mat4: mkM4(THREE, 0, 1.72 * S_H, -0.02 * S_H, 0.56 * S_H, 0.14 * S_H, 0.72 * S_H) }
    ]);
    const hSingleLeg = new THREE.CylinderGeometry(0.11 * S_H, 0.065 * S_H, 1.05 * S_H, 5);
    const horseLegAGeo = mergeGeos(THREE, [
      { geo: hSingleLeg, mat4: mkM4(THREE,  0.16 * S_H, -0.52 * S_H,  0.48 * S_H) },
      { geo: hSingleLeg, mat4: mkM4(THREE, -0.16 * S_H, -0.52 * S_H, -0.52 * S_H) }
    ]);
    const horseLegBGeo = mergeGeos(THREE, [
      { geo: hSingleLeg, mat4: mkM4(THREE, -0.16 * S_H, -0.52 * S_H,  0.48 * S_H) },
      { geo: hSingleLeg, mat4: mkM4(THREE,  0.16 * S_H, -0.52 * S_H, -0.52 * S_H) }
    ]);
    const matHorse = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, metalness: 0.05, flatShading: true });
    imHorseBody = new THREE.InstancedMesh(horseBodyGeo, matHorse, MAX_HORSES);
    imHorseLegA = new THREE.InstancedMesh(horseLegAGeo, matHorse, MAX_HORSES);
    imHorseLegB = new THREE.InstancedMesh(horseLegBGeo, matHorse, MAX_HORSES);

    // 3. Camel Instanced Parts (scale 7.8 baked in)
    const S_C = 7.8;
    const cRump = buildFacetedProfileGeo(THREE, [[-0.84, 0.10], [-0.50, 0.42], [-0.16, 0.46], [-0.20, -0.26], [-0.62, -0.22], [-0.82, -0.08]], 0.30, 0.085, 0.105);
    const cMid  = buildFacetedProfileGeo(THREE, [[-0.22, 0.46], [0.24, 0.34], [0.28, -0.28], [-0.22, -0.26]], 0.32, 0.09, 0.11);
    const cChst = buildFacetedProfileGeo(THREE, [[0.20, 0.36], [0.58, 0.34], [0.76, 0.02], [0.60, -0.28], [0.22, -0.28]], 0.28, 0.08, 0.10);
    const cHump = buildFacetedProfileGeo(THREE, [[-0.46, 0.34], [-0.16, 0.94], [0.06, 0.92], [0.28, 0.32]], 0.22, 0.07, 0.09);
    const cNckL = buildFacetedProfileGeo(THREE, [[-0.12, -0.08], [0.24, -0.18], [0.48, 0.28], [0.16, 0.40]], 0.16, 0.05, 0.07);
    const cNckU = buildFacetedProfileGeo(THREE, [[0.14, 0.34], [0.46, 0.24], [0.58, 0.88], [0.36, 0.96], [0.24, 0.72]], 0.13, 0.045, 0.065);
    const cSkul = buildFacetedProfileGeo(THREE, [[-0.10, 0.18], [0.12, 0.22], [0.22, 0.02], [0.14, -0.14], [-0.08, -0.10]], 0.13, 0.04, 0.055);
    const cMuzz = buildFacetedProfileGeo(THREE, [[0.16, 0.08], [0.46, -0.04], [0.42, -0.20], [0.12, -0.14]], 0.105, 0.035, 0.045);

    const camelBodyGeo = mergeGeos(THREE, [
      { geo: cRump, mat4: mkM4(THREE, 0, 1.54 * S_C, 0, S_C, S_C, S_C) },
      { geo: cMid,  mat4: mkM4(THREE, 0, 1.54 * S_C, 0, S_C, S_C, S_C) },
      { geo: cChst, mat4: mkM4(THREE, 0, 1.54 * S_C, 0, S_C, S_C, S_C) },
      { geo: cHump, mat4: mkM4(THREE, 0, 1.54 * S_C, 0, S_C, S_C, S_C) },
      { geo: cNckL, mat4: mkM4(THREE, 0, 1.56 * S_C, 0.56 * S_C, S_C, S_C, S_C) },
      { geo: cNckU, mat4: mkM4(THREE, 0, 1.56 * S_C, 0.56 * S_C, S_C, S_C, S_C) },
      { geo: cSkul, mat4: mkM4(THREE, 0, 2.44 * S_C, 1.00 * S_C, S_C, S_C, S_C) },
      { geo: cMuzz, mat4: mkM4(THREE, 0, 2.44 * S_C, 1.00 * S_C, S_C, S_C, S_C) },
      { geo: box,   mat4: mkM4(THREE, -0.44 * S_C, 1.84 * S_C, -0.08 * S_C, 0.34 * S_C, 0.46 * S_C, 0.68 * S_C) },
      { geo: box,   mat4: mkM4(THREE,  0.44 * S_C, 1.84 * S_C, -0.08 * S_C, 0.34 * S_C, 0.46 * S_C, 0.68 * S_C) }
    ]);
    const cSingleLeg = new THREE.CylinderGeometry(0.11 * S_C, 0.065 * S_C, 1.24 * S_C, 5);
    const camelLegAGeo = mergeGeos(THREE, [
      { geo: cSingleLeg, mat4: mkM4(THREE,  0.20 * S_C, -0.62 * S_C,  0.48 * S_C) },
      { geo: cSingleLeg, mat4: mkM4(THREE, -0.20 * S_C, -0.62 * S_C, -0.52 * S_C) }
    ]);
    const camelLegBGeo = mergeGeos(THREE, [
      { geo: cSingleLeg, mat4: mkM4(THREE, -0.20 * S_C, -0.62 * S_C,  0.48 * S_C) },
      { geo: cSingleLeg, mat4: mkM4(THREE,  0.20 * S_C, -0.62 * S_C, -0.52 * S_C) }
    ]);
    const matCamel = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, metalness: 0.04, flatShading: true });
    imCamelBody = new THREE.InstancedMesh(camelBodyGeo, matCamel, MAX_CAMELS);
    imCamelLegA = new THREE.InstancedMesh(camelLegAGeo, matCamel, MAX_CAMELS);
    imCamelLegB = new THREE.InstancedMesh(camelLegBGeo, matCamel, MAX_CAMELS);

    // 4. Cart Instanced Parts (scale 1.12 baked in)
    const S_CT = 1.12;
    const cartBodyGeo = mergeGeos(THREE, [
      { geo: box, mat4: mkM4(THREE, 0, 3.85 * S_CT, 0, 8.8 * S_CT, 0.65 * S_CT, 14.2 * S_CT) },
      { geo: box, mat4: mkM4(THREE, -4.3 * S_CT, 5.2 * S_CT, 0, 0.42 * S_CT, 2.2 * S_CT, 14.2 * S_CT) },
      { geo: box, mat4: mkM4(THREE,  4.3 * S_CT, 5.2 * S_CT, 0, 0.42 * S_CT, 2.2 * S_CT, 14.2 * S_CT) },
      { geo: box, mat4: mkM4(THREE, 0, 5.2 * S_CT, -7.0 * S_CT, 8.8 * S_CT, 2.2 * S_CT, 0.42 * S_CT) },
      { geo: box, mat4: mkM4(THREE, 0, 5.2 * S_CT,  7.0 * S_CT, 8.8 * S_CT, 2.2 * S_CT, 0.42 * S_CT) },
      { geo: cyl, mat4: mkM4(THREE, -2.1 * S_CT, 5.3 * S_CT, 9.6 * S_CT, 0.28 * S_CT, 8.8 * S_CT, 0.28 * S_CT, Math.PI * 0.5) },
      { geo: cyl, mat4: mkM4(THREE,  2.1 * S_CT, 5.3 * S_CT, 9.6 * S_CT, 0.28 * S_CT, 8.8 * S_CT, 0.28 * S_CT, Math.PI * 0.5) },
      { geo: box, mat4: mkM4(THREE, -2.1 * S_CT, 5.35 * S_CT, -4.2 * S_CT, 2.6 * S_CT, 2.3 * S_CT, 2.6 * S_CT) },
      { geo: box, mat4: mkM4(THREE,  2.0 * S_CT, 5.35 * S_CT, -4.0 * S_CT, 2.6 * S_CT, 2.3 * S_CT, 2.6 * S_CT) }
    ]);
    const wRim = new THREE.TorusGeometry(3.1 * S_CT, 0.34 * S_CT, 5, 10);
    const wSpk = new THREE.BoxGeometry(0.24 * S_CT, 6.0 * S_CT, 0.24 * S_CT);
    const cartWheelsGeo = mergeGeos(THREE, [
      { geo: wRim, mat4: mkM4(THREE, -4.9 * S_CT, 0, 0, 1, 1, 1, 0, Math.PI * 0.5) },
      { geo: wRim, mat4: mkM4(THREE,  4.9 * S_CT, 0, 0, 1, 1, 1, 0, Math.PI * 0.5) },
      { geo: wSpk, mat4: mkM4(THREE, -4.9 * S_CT, 0, 0) },
      { geo: wSpk, mat4: mkM4(THREE, -4.9 * S_CT, 0, 0, 1, 1, 1, Math.PI * 0.5) },
      { geo: wSpk, mat4: mkM4(THREE,  4.9 * S_CT, 0, 0) },
      { geo: wSpk, mat4: mkM4(THREE,  4.9 * S_CT, 0, 0, 1, 1, 1, Math.PI * 0.5) }
    ]);
    const matCartWood = new THREE.MeshStandardMaterial({ color: 0x7c502a, roughness: 0.92, metalness: 0.05, flatShading: true });
    const matCartWheel = new THREE.MeshStandardMaterial({ color: 0x4a2f18, roughness: 0.90, metalness: 0.12, flatShading: true });
    imCartBody = new THREE.InstancedMesh(cartBodyGeo, matCartWood, MAX_CARTS);
    imCartWheels = new THREE.InstancedMesh(cartWheelsGeo, matCartWheel, MAX_CARTS);

    const allIMs = [
      imHumanBody, imHumanHead, imHumanLegL, imHumanLegR, imHumanArmL, imHumanArmR,
      imHorseBody, imHorseLegA, imHorseLegB,
      imCamelBody, imCamelLegA, imCamelLegB,
      imCartBody, imCartWheels
    ];
    allIMs.forEach(im => {
      im.count = 0;
      im.frustumCulled = false;
      rootGroup.add(im);
    });

    // Dispose temp geometries
    [sph, cyl, box, hRump, hMid, hChst, hNckL, hNckU, hSkul, hMuzz, hTail, hSingleLeg,
     cRump, cMid, cChst, cHump, cNckL, cNckU, cSkul, cMuzz, cSingleLeg, wRim, wSpk].forEach(g => g.dispose());
  }

  let hIdx = 0, hoIdx = 0, caIdx = 0, ctIdx = 0;

  function pushHumanInstance(x, y, z, yaw, bodyHex, headHex, legSwing, armLRotX, armRRotX, bobY = 0, isRider = false) {
    if (hIdx >= MAX_HUMANS) return;
    const i = hIdx++;
    const HS = 3.2;

    _tmpObj.position.set(x, y + bobY, z);
    _tmpObj.rotation.set(0, yaw, 0);
    _tmpObj.scale.set(1, 1, 1);
    _tmpObj.updateMatrix();
    _mParent.copy(_tmpObj.matrix);

    imHumanBody.setMatrixAt(i, _mParent);
    imHumanHead.setMatrixAt(i, _mParent);

    _tmpColor.setHex(bodyHex);
    imHumanBody.setColorAt(i, _tmpColor);
    imHumanArmL.setColorAt(i, _tmpColor);
    imHumanArmR.setColorAt(i, _tmpColor);
    _tmpColor.setHex(headHex);
    imHumanHead.setColorAt(i, _tmpColor);

    const legX = isRider ? -0.95 : legSwing;
    const legZR = isRider ? 0.42 : 0;
    const legZL = isRider ? -0.42 : 0;

    _tmpLoc.position.set(-0.27 * HS, 1.41 * HS, 0);
    _tmpLoc.rotation.set(legX, 0, legZL);
    _tmpLoc.scale.set(1, 1, 1);
    _tmpLoc.updateMatrix();
    _mFinal.multiplyMatrices(_mParent, _tmpLoc.matrix);
    imHumanLegL.setMatrixAt(i, _mFinal);

    _tmpLoc.position.set(0.27 * HS, 1.41 * HS, 0);
    _tmpLoc.rotation.set(isRider ? -0.95 : -legSwing, 0, legZR);
    _tmpLoc.updateMatrix();
    _mFinal.multiplyMatrices(_mParent, _tmpLoc.matrix);
    imHumanLegR.setMatrixAt(i, _mFinal);

    _tmpLoc.position.set(-0.52 * HS, 2.81 * HS, 0);
    _tmpLoc.rotation.set(armLRotX, 0, 0);
    _tmpLoc.updateMatrix();
    _mFinal.multiplyMatrices(_mParent, _tmpLoc.matrix);
    imHumanArmL.setMatrixAt(i, _mFinal);

    _tmpLoc.position.set(0.52 * HS, 2.81 * HS, 0);
    _tmpLoc.rotation.set(armRRotX, 0, 0);
    _tmpLoc.updateMatrix();
    _mFinal.multiplyMatrices(_mParent, _tmpLoc.matrix);
    imHumanArmR.setMatrixAt(i, _mFinal);
  }

  function pushHorseInstance(x, y, z, yaw, coatHex, t, hasRider, riderBodyHex, riderHeadHex) {
    if (hoIdx >= MAX_HORSES) return;
    const i = hoIdx++;
    const S_H = 7.4;
    const bob = Math.abs(Math.sin(t)) * 0.22 * S_H;
    const swing = Math.sin(t) * 0.34;

    _tmpObj.position.set(x, y + bob, z);
    _tmpObj.rotation.set(0, yaw, 0);
    _tmpObj.scale.set(1, 1, 1);
    _tmpObj.updateMatrix();
    _mParent.copy(_tmpObj.matrix);

    imHorseBody.setMatrixAt(i, _mParent);
    _tmpColor.setHex(coatHex);
    imHorseBody.setColorAt(i, _tmpColor);
    imHorseLegA.setColorAt(i, _tmpColor);
    imHorseLegB.setColorAt(i, _tmpColor);

    _tmpLoc.position.set(0, 1.18 * S_H, 0);
    _tmpLoc.rotation.set(swing, 0, 0);
    _tmpLoc.scale.set(1, 1, 1);
    _tmpLoc.updateMatrix();
    _mFinal.multiplyMatrices(_mParent, _tmpLoc.matrix);
    imHorseLegA.setMatrixAt(i, _mFinal);

    _tmpLoc.rotation.set(-swing, 0, 0);
    _tmpLoc.updateMatrix();
    _mFinal.multiplyMatrices(_mParent, _tmpLoc.matrix);
    imHorseLegB.setMatrixAt(i, _mFinal);

    if (hasRider) {
      pushHumanInstance(x, y + bob + 7.8, z, yaw, riderBodyHex, riderHeadHex, 0, -0.75, -0.75, 0, true);
    }
  }

  function pushCamelInstance(x, y, z, yaw, coatHex, t, hasRider, riderBodyHex, riderHeadHex) {
    if (caIdx >= MAX_CAMELS) return;
    const i = caIdx++;
    const S_C = 7.8;
    const bob = Math.abs(Math.sin(t)) * 0.20 * S_C;
    const swing = Math.sin(t) * 0.30;

    _tmpObj.position.set(x, y + bob, z);
    _tmpObj.rotation.set(0, yaw, 0);
    _tmpObj.scale.set(1, 1, 1);
    _tmpObj.updateMatrix();
    _mParent.copy(_tmpObj.matrix);

    imCamelBody.setMatrixAt(i, _mParent);
    _tmpColor.setHex(coatHex);
    imCamelBody.setColorAt(i, _tmpColor);
    imCamelLegA.setColorAt(i, _tmpColor);
    imCamelLegB.setColorAt(i, _tmpColor);

    _tmpLoc.position.set(0, 1.30 * S_C, 0);
    _tmpLoc.rotation.set(swing, 0, 0);
    _tmpLoc.scale.set(1, 1, 1);
    _tmpLoc.updateMatrix();
    _mFinal.multiplyMatrices(_mParent, _tmpLoc.matrix);
    imCamelLegA.setMatrixAt(i, _mFinal);

    _tmpLoc.rotation.set(-swing, 0, 0);
    _tmpLoc.updateMatrix();
    _mFinal.multiplyMatrices(_mParent, _tmpLoc.matrix);
    imCamelLegB.setMatrixAt(i, _mFinal);

    if (hasRider) {
      pushHumanInstance(x, y + bob + 11.4, z, yaw, riderBodyHex, riderHeadHex, 0, -0.75, -0.75, 0, true);
    }
  }

  function pushCartInstance(x, y, z, yaw, wheelAngle, t, workerBodyHex, workerHeadHex) {
    if (ctIdx >= MAX_CARTS) return;
    const i = ctIdx++;
    const S_CT = 1.12;

    _tmpObj.position.set(x, y, z);
    _tmpObj.rotation.set(0, yaw, 0);
    _tmpObj.scale.set(1, 1, 1);
    _tmpObj.updateMatrix();
    _mParent.copy(_tmpObj.matrix);
    imCartBody.setMatrixAt(i, _mParent);

    _tmpLoc.position.set(0, 3.5 * S_CT, -0.4 * S_CT);
    _tmpLoc.rotation.set(wheelAngle, 0, 0);
    _tmpLoc.scale.set(1, 1, 1);
    _tmpLoc.updateMatrix();
    _mFinal.multiplyMatrices(_mParent, _tmpLoc.matrix);
    imCartWheels.setMatrixAt(i, _mFinal);

    // Worker pulling cart in front
    const wx = x + Math.sin(yaw) * (11.8 * S_CT);
    const wz = z + Math.cos(yaw) * (11.8 * S_CT);
    const s = Math.sin(t * 1.15);
    pushHumanInstance(wx, y, wz, yaw, workerBodyHex, workerHeadHex, s * 0.48, 0.55, 0.55, Math.abs(Math.sin(t * 2.3)) * 0.12, false);
  }

  function spawnCaravan(startX, dir = 1, size = "large") {
    const laneZ = dir < 0 ? -52 : 52;
    const units = [];
    let offsetAlongPath = 0;
    const pickCol = (isGuard) => isGuard ? GUARD_HEX : TUNIC_HEX[Math.floor(Math.random() * TUNIC_HEX.length)];
    const pickHead = () => HEAD_HEX[Math.floor(Math.random() * HEAD_HEX.length)];
    const addUnit = (u, sideOffset = 0, gap = 30) => {
      units.push(Object.assign({ sideOffset, offsetAlongPath, phase: Math.random() * 10, wheelAngle: 0 }, u));
      offsetAlongPath -= gap;
    };
    addUnit({ kind: "horse", hasRider: true, coatHex: HORSE_HEX[0], bodyHex: GUARD_HEX, headHex: 0xd0d5dd }, 0, 30);
    const camelCount = size === "large" ? 4 : 2;
    for (let i = 0; i < camelCount; i++) {
      addUnit({ kind: "camel", hasRider: i % 2 === 0, coatHex: CAMEL_HEX[i % CAMEL_HEX.length], bodyHex: pickCol(false), headHex: pickHead() }, i % 2 === 0 ? -8 : 8, 34);
    }
    const cartCount = size === "large" ? 3 : 2;
    for (let c = 0; c < cartCount; c++) {
      addUnit({ kind: "cart", bodyHex: pickCol(false), headHex: pickHead() }, c % 2 === 0 ? -10 : 10, 36);
    }
    addUnit({ kind: "human", bodyHex: pickCol(false), headHex: pickHead() }, 12, 20);
    addUnit({ kind: "human", bodyHex: GUARD_HEX, headHex: 0xd0d5dd }, -12, 22);
    if (size === "large") {
      addUnit({ kind: "horse", hasRider: true, coatHex: HORSE_HEX[2], bodyHex: pickCol(false), headHex: pickHead() }, 10, 30);
    }
    caravans.push({ units, x: startX, laneZ, dir, speed: size === "large" ? 16 : 20 });
  }

  function spawnRoadWalkers(initialX = null) {
    const dir = Math.random() > 0.5 ? 1 : -1;
    const isMounted = Math.random() < 0.28;
    const count = isMounted ? 1 : (Math.random() > 0.45 ? 2 : 1);
    const baseSpeed = isMounted ? (20 + Math.random() * 6) : (12 + Math.random() * 4);
    const startX = initialX !== null ? initialX : (dir > 0 ? -46000 : 46000);
    const baseZ = (dir < 0 ? -84 : 84) + (Math.random() - 0.5) * 12;
    for (let i = 0; i < count; i++) {
      const kind = isMounted ? (Math.random() < 0.72 ? "horse" : "camel") : "human";
      const isGuard = Math.random() > 0.72;
      const wx = startX - dir * i * 11 + (Math.random() - 0.5) * 3;
      const wz = Math.max(-95, Math.min(95, baseZ + (Math.random() - 0.5) * 6));
      roadWalkers.push({
        kind,
        x: wx,
        baseZ: wz,
        dir,
        speed: baseSpeed * (0.95 + Math.random() * 0.1),
        phase: Math.random() * Math.PI * 2,
        coatHex: kind === "horse" ? HORSE_HEX[Math.floor(Math.random() * HORSE_HEX.length)] : CAMEL_HEX[0],
        bodyHex: isGuard ? GUARD_HEX : TUNIC_HEX[Math.floor(Math.random() * TUNIC_HEX.length)],
        headHex: isGuard ? 0xd0d5dd : HEAD_HEX[Math.floor(Math.random() * HEAD_HEX.length)]
      });
    }
  }

  function boxesTouchCoords(ax, az, ahw, ahd, bx, bz, bhw, bhd, tol = 16) {
    return Math.abs(ax - bx) <= (ahw + bhw + tol) && Math.abs(az - bz) <= (ahd + bhd + tol);
  }

  function rebuildNavGraph() {
    const list = getSavedBuildingsSafe();
    const now = Date.now();
    const readyList = list.filter(b => !(b.workMode === "build" && b.buildEndAt && b.buildEndAt > now));

    navNodes = [];
    navAdjacency = [];
    poiBuckets = { home: [], farm: [], work: [], plaza: [], market: [], mosque: [], civic: [], alley: [] };
    if (!readyList.length) return;

    const addNode = (x, z, hw, hd, kind = "road") => {
      const idx = navNodes.length;
      navNodes.push({ id: idx, x, z, hw, hd, kind });
      navAdjacency.push([]);
      return idx;
    };
    const connectNodes = (a, b) => {
      if (a === b || a < 0 || b < 0) return;
      if (!navAdjacency[a].includes(b)) navAdjacency[a].push(b);
      if (!navAdjacency[b].includes(a)) navAdjacency[b].push(a);
    };

    const hasPlaza = readyList.some(b => b.type === "central_plaza");
    const roadTypes = new Set(["road_small", "road_big", "farm_road", "qanat_outlet", "qanat_channel"]);
    const roadNodes = [];
    let minBuiltX = -900, maxBuiltX = 900;

    for (const b of readyList) {
      if (b.x < minBuiltX) minBuiltX = b.x;
      if (b.x > maxBuiltX) maxBuiltX = b.x;
      if (!roadTypes.has(b.type)) continue;
      const hw = ((b.tilesW || 1) * GRID_SIZE) * 0.5;
      const hd = ((b.tilesD || 1) * GRID_SIZE) * 0.5;
      const idx = addNode(b.x, b.z, hw, hd, b.type === "farm_road" ? "farm_road" : "road");
      roadNodes.push(idx);
      if (b.type !== "qanat_channel") poiBuckets.alley.push(idx);
    }

    const spanMin = Math.max(-42000, Math.floor((minBuiltX - 650) / 216) * 216);
    const spanMax = Math.min(42000, Math.ceil((maxBuiltX + 650) / 216) * 216);
    const mainWest = [], mainEast = [];
    for (let mx = spanMin; mx <= spanMax; mx += 216) {
      if (hasPlaza && Math.abs(mx) < PLAZA_OUTER_R - 40) continue;
      const idx = addNode(mx, 0, 108, MAIN_ROAD_HALF_W, "main_road");
      if (mx < 0) mainWest.push(idx); else mainEast.push(idx);
      poiBuckets.alley.push(idx);
    }
    for (let i = 1; i < mainWest.length; i++) connectNodes(mainWest[i - 1], mainWest[i]);
    for (let i = 1; i < mainEast.length; i++) connectNodes(mainEast[i - 1], mainEast[i]);
    if (!hasPlaza && mainWest.length && mainEast.length) connectNodes(mainWest[mainWest.length - 1], mainEast[0]);

    const ringNodes = [];
    if (hasPlaza) {
      const RING_COUNT = 16;
      for (let i = 0; i < RING_COUNT; i++) {
        const ang = (i / RING_COUNT) * Math.PI * 2;
        ringNodes.push(addNode(Math.cos(ang) * PLAZA_MID_R, Math.sin(ang) * PLAZA_MID_R, 82, 82, "plaza_ring"));
      }
      for (let i = 0; i < RING_COUNT; i++) connectNodes(ringNodes[i], ringNodes[(i + 1) % RING_COUNT]);
      if (mainEast.length) connectNodes(mainEast[0], ringNodes[0]);
      if (mainWest.length) connectNodes(mainWest[mainWest.length - 1], ringNodes[RING_COUNT / 2]);
      for (let i = 0; i < RING_COUNT; i += 2) poiBuckets.plaza.push(ringNodes[i]);
    }

    const NAV_CELL = 216;
    const roadGrid = new Map();
    for (let i = 0; i < roadNodes.length; i++) {
      const n = navNodes[roadNodes[i]];
      const cx = Math.floor(n.x / NAV_CELL), cz = Math.floor(n.z / NAV_CELL);
      const k = cx + "_" + cz;
      let bkt = roadGrid.get(k);
      if (!bkt) { bkt = []; roadGrid.set(k, bkt); }
      bkt.push(n);
    }
    for (let i = 0; i < roadNodes.length; i++) {
      const nA = navNodes[roadNodes[i]];
      const cx = Math.floor(nA.x / NAV_CELL), cz = Math.floor(nA.z / NAV_CELL);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const bkt = roadGrid.get((cx + dx) + "_" + (cz + dz));
          if (!bkt) continue;
          for (let j = 0; j < bkt.length; j++) {
            const nB = bkt[j];
            if (nB.id > nA.id && boxesTouchCoords(nA.x, nA.z, nA.hw, nA.hd, nB.x, nB.z, nB.hw, nB.hd, 14)) {
              connectNodes(nA.id, nB.id);
            }
          }
        }
      }
      if (Math.abs(nA.z) - nA.hd <= MAIN_ROAD_HALF_W + 24) {
        let bestMain = -1, bestD = 280;
        for (const mIdx of mainWest.concat(mainEast)) {
          const d = Math.hypot(nA.x - navNodes[mIdx].x, nA.z - navNodes[mIdx].z);
          if (d < bestD) { bestD = d; bestMain = mIdx; }
        }
        if (bestMain >= 0) connectNodes(nA.id, bestMain);
      }
      if (hasPlaza && ringNodes.length && Math.hypot(nA.x, nA.z) - Math.max(nA.hw, nA.hd) <= PLAZA_OUTER_R + 36) {
        let bestRing = -1, bestD = 260;
        for (const rIdx of ringNodes) {
          const d = Math.hypot(nA.x - navNodes[rIdx].x, nA.z - navNodes[rIdx].z);
          if (d < bestD) { bestD = d; bestRing = rIdx; }
        }
        if (bestRing >= 0) connectNodes(nA.id, bestRing);
      }
    }

    const findNearestNavNode = (px, pz, maxDist = 360) => {
      let best = -1, bestD = maxDist;
      for (let i = 0; i < navNodes.length; i++) {
        const n = navNodes[i];
        const d = Math.hypot(px - n.x, pz - n.z) - Math.max(n.hw, n.hd) * 0.55;
        if (d < bestD) { bestD = d; best = i; }
      }
      return best;
    };

    for (const b of readyList) {
      if (roadTypes.has(b.type) || b.type === "central_plaza") continue;
      const hw = ((b.tilesW || 2) * GRID_SIZE) * 0.5, hd = ((b.tilesD || 2) * GRID_SIZE) * 0.5;
      const probes = [[b.x, b.z + hd + 18], [b.x, b.z - hd - 18], [b.x + hw + 18, b.z], [b.x - hw - 18, b.z]];
      let bestNode = -1, bestDist = 140;
      for (const [px, pz] of probes) {
        const cand = findNearestNavNode(px, pz, bestDist);
        if (cand >= 0) {
          const d = Math.hypot(px - navNodes[cand].x, pz - navNodes[cand].z);
          if (d < bestDist) { bestDist = d; bestNode = cand; }
        }
      }
      if (bestNode < 0 && b.type === "farm") bestNode = findNearestNavNode(b.x, b.z, Math.max(hw, hd) + 220);
      if (bestNode < 0) continue;

      if (b.type === "house" || b.type === "noble_house") poiBuckets.home.push(bestNode);
      else if (b.type === "farm") poiBuckets.farm.push(bestNode);
      else if (b.type === "threshing_floor" || b.type === "qanat_mother_well" || b.type === "builders_hall") poiBuckets.work.push(bestNode);
      else if (b.type === "warehouse" || b.type === "ab_anbar" || b.type === "water_well" || b.type === "windcatcher" || b.type === "caravanserai" || b.type === "chapar") poiBuckets.market.push(bestNode);
      else if (b.type === "small_plaza") poiBuckets.plaza.push(bestNode);
      else if (b.type === "mosque") poiBuckets.mosque.push(bestNode);
      else if (b.type === "darol_hokomeh" || b.type === "darugheh" || b.type === "fortress") poiBuckets.civic.push(bestNode);
    }
  }

  function findGraphPath(startIdx, endIdx) {
    if (startIdx < 0 || endIdx < 0 || startIdx >= navNodes.length || endIdx >= navNodes.length) return null;
    if (startIdx === endIdx) return [startIdx];
    const visited = new Uint8Array(navNodes.length);
    const parent = new Int32Array(navNodes.length).fill(-1);
    const queue = [startIdx];
    visited[startIdx] = 1;
    let head = 0;
    while (head < queue.length) {
      const cur = queue[head++];
      const neighbors = navAdjacency[cur];
      for (let i = 0; i < neighbors.length; i++) {
        const nxt = neighbors[i];
        if (visited[nxt]) continue;
        visited[nxt] = 1;
        parent[nxt] = cur;
        if (nxt === endIdx) {
          const path = [];
          let p = endIdx;
          while (p !== -1) { path.push(p); p = parent[p]; }
          path.reverse();
          return path;
        }
        queue.push(nxt);
      }
    }
    return null;
  }

  function pickRandomFrom(arr) {
    return (arr && arr.length) ? arr[Math.floor(Math.random() * arr.length)] : -1;
  }

  function chooseDestinationForResident(cit, phase) {
    const r = Math.random();
    let bucketKey = "alley";
    if (phase === "night") {
      if (poiBuckets.home.length && r < 0.72) bucketKey = "home";
      else if (poiBuckets.plaza.length && r < 0.88) bucketKey = "plaza";
    } else if (phase === "morning") {
      if (cit.role === "worker" && poiBuckets.farm.length && r < 0.62) bucketKey = "farm";
      else if (poiBuckets.work.length && r < 0.34) bucketKey = "work";
      else if (poiBuckets.farm.length && r < 0.56) bucketKey = "farm";
      else if (poiBuckets.market.length && r < 0.76) bucketKey = "market";
      else if (poiBuckets.plaza.length && r < 0.90) bucketKey = "plaza";
    } else if (phase === "midday") {
      if (poiBuckets.plaza.length && r < 0.38) bucketKey = "plaza";
      else if (poiBuckets.market.length && r < 0.60) bucketKey = "market";
      else if (poiBuckets.civic.length && r < 0.72) bucketKey = "civic";
      else if (poiBuckets.mosque.length && r < 0.82) bucketKey = "mosque";
      else if (poiBuckets.farm.length && r < 0.92) bucketKey = "farm";
    } else {
      if (poiBuckets.plaza.length && r < 0.36) bucketKey = "plaza";
      else if (poiBuckets.mosque.length && r < 0.54) bucketKey = "mosque";
      else if (poiBuckets.home.length && r < 0.84) bucketKey = "home";
    }
    let targetIdx = pickRandomFrom(poiBuckets[bucketKey]);
    if (targetIdx < 0) targetIdx = pickRandomFrom(poiBuckets.plaza);
    if (targetIdx < 0) targetIdx = pickRandomFrom(poiBuckets.alley);
    if (targetIdx < 0 && navNodes.length) targetIdx = Math.floor(Math.random() * navNodes.length);
    return { nodeIdx: targetIdx, intent: bucketKey };
  }

  function calculateDesiredResidentCount() {
    const list = getSavedBuildingsSafe();
    if (!list.length) return 0;
    let housesPop = 0, hubs = 0, farms = 0;
    const now = Date.now();
    for (const b of list) {
      if (b.workMode === "build" && b.buildEndAt && b.buildEndAt > now) continue;
      if (b.type === "house") housesPop += 3 + (b.level || 1);
      else if (b.type === "noble_house") housesPop += 5 + (b.level || 1) * 2;
      else if (b.type === "central_plaza" || b.type === "darol_hokomeh" || b.type === "mosque") hubs += 2;
      else if (b.type === "farm" || b.type === "threshing_floor") farms += 2;
    }
    const hired = window.ABADINO_WORKFORCE?.getAllHired ? window.ABADINO_WORKFORCE.getAllHired().length : 0;
    return Math.min(MAX_RESIDENTS, Math.max(hubs > 0 ? 3 : 0, Math.round(housesPop * 0.4 + hubs + farms * 0.5 + hired * 0.7)));
  }

  function syncResidentPool(phase) {
    if (!navNodes.length) { activeResidentsCount = 0; return; }
    const totalTarget = calculateDesiredResidentCount();
    const desiredVisible = phase === "night" ? Math.max(2, Math.round(totalTarget * 0.28)) : totalTarget;

    while (residents.length < totalTarget) {
      const idx = residents.length;
      const role = idx % 3 === 0 ? "worker" : (idx % 5 === 0 ? "guard" : "merchant");
      const hPick = pickRandomFrom(poiBuckets.home);
      const pPick = pickRandomFrom(poiBuckets.plaza);
      const startNodeIdx = hPick >= 0 ? hPick : (pPick >= 0 ? pPick : (idx % navNodes.length));
      const startNode = navNodes[startNodeIdx] || { x: 0, z: 0 };

      residents.push({
        id: idx, role,
        bodyHex: role === "guard" ? GUARD_HEX : TUNIC_HEX[idx % TUNIC_HEX.length],
        headHex: role === "guard" ? 0xd0d5dd : HEAD_HEX[idx % HEAD_HEX.length],
        x: startNode.x + (Math.random() - 0.5) * 16,
        z: startNode.z + (Math.random() - 0.5) * 16,
        rotY: Math.random() * Math.PI * 2,
        currentNodeIdx: startNodeIdx,
        path: [], pathStep: 0, intent: "alley", state: "idle",
        stateTimer: 0.6 + Math.random() * 2.5,
        speed: 14 + Math.random() * 7,
        laneOffset: (Math.random() - 0.5) * 18,
        walkPhase: Math.random() * Math.PI * 2,
        companionIdx: (idx > 0 && idx % 5 === 0) ? (idx - 1) : -1,
        chatPartnerIdx: -1
      });
    }

    activeResidentsCount = desiredVisible;
    for (let i = 0; i < residents.length; i++) {
      const c = residents[i];
      if (i >= activeResidentsCount) c.state = "inside_home";
      else if (c.state === "inside_home") { c.state = "idle"; c.stateTimer = 0.5 + Math.random() * 1.5; }
    }
  }

  function assignNewResidentTask(cit, phase) {
    if (!navNodes.length) return;
    if (cit.currentNodeIdx < 0 || cit.currentNodeIdx >= navNodes.length) {
      cit.currentNodeIdx = Math.floor(Math.random() * navNodes.length);
      cit.x = navNodes[cit.currentNodeIdx].x;
      cit.z = navNodes[cit.currentNodeIdx].z;
    }
    for (let attempt = 0; attempt < 4; attempt++) {
      const pick = chooseDestinationForResident(cit, phase);
      if (pick.nodeIdx < 0 || pick.nodeIdx === cit.currentNodeIdx) continue;
      const path = findGraphPath(cit.currentNodeIdx, pick.nodeIdx);
      if (path && path.length >= 2) {
        cit.path = path; cit.pathStep = 1; cit.intent = pick.intent; cit.state = "walking"; cit.chatPartnerIdx = -1;
        return;
      }
    }
    const neighbors = navAdjacency[cit.currentNodeIdx];
    if (neighbors && neighbors.length) {
      cit.path = [cit.currentNodeIdx, neighbors[Math.floor(Math.random() * neighbors.length)]];
      cit.pathStep = 1; cit.intent = "alley"; cit.state = "walking";
      return;
    }
    cit.state = "idle"; cit.stateTimer = 2.5 + Math.random() * 3.0;
  }

  function checkAndRefreshGraphIfNeeded() {
    if (!_navGraphDirty) return;
    const now = performance.now();
    if (now - lastGraphCheckMs < 600) return;
    lastGraphCheckMs = now;
    _navGraphDirty = false;
    try { rebuildNavGraph(); } catch (e) {}
    for (const c of residents) {
      if (c.currentNodeIdx >= navNodes.length) {
        c.currentNodeIdx = navNodes.length ? (c.id % navNodes.length) : -1;
        c.path = []; c.state = "idle"; c.stateTimer = 0.5;
      }
    }
  }

  function refreshNetwork() { _navGraphDirty = true; }

  function updateVillageResidents(dt, nowSec, camDist) {
    if (camDist > 4200) return;
    checkAndRefreshGraphIfNeeded();
    const phase = getDayPhase(getCurrentHour(dt));
    syncResidentPool(phase);
    if (!navNodes.length || activeResidentsCount <= 0) return;

    for (let i = 0; i < activeResidentsCount; i++) {
      const c = residents[i];
      if (!c) continue;
      let legSwing = 0, armL = 0, armR = 0, bob = 0;

      if (c.companionIdx >= 0 && c.companionIdx < activeResidentsCount) {
        const leader = residents[c.companionIdx];
        if (leader && leader.state === "walking" && Math.hypot(leader.x - c.x, leader.z - c.z) < 200) {
          const sideAng = leader.rotY + Math.PI * 0.5;
          const tx = leader.x + Math.cos(sideAng) * 11 - Math.sin(leader.rotY) * 6;
          const tz = leader.z + Math.sin(sideAng) * 11 - Math.cos(leader.rotY) * 6;
          const dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
          if (d > 4) {
            const step = Math.min(d, (leader.speed * 1.08) * dt);
            c.x += (dx / d) * step; c.z += (dz / d) * step;
            c.rotY = Math.atan2(dx, dz);
            c.walkPhase += dt * 7.5;
            const s = Math.sin(c.walkPhase);
            legSwing = s * 0.48; armL = -s * 0.28; armR = s * 0.28; bob = Math.abs(Math.sin(c.walkPhase * 2)) * 0.12;
            c.currentNodeIdx = leader.currentNodeIdx;
            pushHumanInstance(c.x, terrainHeightFn(c.x, c.z) + ROAD_SURFACE_Y, c.z, c.rotY, c.bodyHex, c.headHex, legSwing, armL, armR, bob, false);
            continue;
          }
        }
      }

      if (c.state === "walking") {
        const targetNodeIdx = c.path[c.pathStep];
        const targetNode = navNodes[targetNodeIdx];
        if (!targetNode) { c.state = "idle"; c.stateTimer = 1.0; continue; }
        const prevNode = navNodes[c.path[c.pathStep - 1]] || targetNode;
        const dirX = targetNode.x - prevNode.x, dirZ = targetNode.z - prevNode.z;
        const dirLen = Math.hypot(dirX, dirZ) || 1;
        const effOffset = (targetNode.kind === "road" || targetNode.kind === "farm_road") ? c.laneOffset * 0.45 : c.laneOffset;
        const destX = targetNode.x + (-dirZ / dirLen) * effOffset;
        const destZ = targetNode.z + (dirX / dirLen) * effOffset;
        const dx = destX - c.x, dz = destZ - c.z, dist = Math.hypot(dx, dz);

        if (dist <= 6.5) {
          c.currentNodeIdx = targetNodeIdx;
          c.pathStep++;
          if (c.pathStep >= c.path.length) {
            c.path = [];
            if (c.intent === "plaza") {
              let partner = -1;
              for (let j = 0; j < activeResidentsCount; j++) {
                if (j === i) continue;
                const other = residents[j];
                if (other && (other.state === "idle" || other.state === "chatting") && Math.hypot(other.x - c.x, other.z - c.z) < 42) { partner = j; break; }
              }
              c.state = partner >= 0 ? "chatting" : "idle";
              c.chatPartnerIdx = partner;
              c.stateTimer = 3.5 + Math.random() * 4.5;
            } else if (c.intent === "farm" || c.intent === "work") {
              c.state = "working"; c.stateTimer = 4.5 + Math.random() * 5.0;
            } else {
              c.state = "idle"; c.stateTimer = 1.8 + Math.random() * 3.5;
            }
          }
        } else {
          const step = Math.min(dist, c.speed * dt);
          c.x += (dx / dist) * step; c.z += (dz / dist) * step;
          const desiredYaw = Math.atan2(dx, dz);
          let diff = desiredYaw - c.rotY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          c.rotY += diff * Math.min(1, dt * 10);
          c.walkPhase += dt * (c.speed * 0.48);
          const s = Math.sin(c.walkPhase);
          legSwing = s * 0.48; armL = -s * 0.28; armR = s * 0.28; bob = Math.abs(Math.sin(c.walkPhase * 2)) * 0.12;
        }
      } else if (c.state === "chatting") {
        c.stateTimer -= dt;
        const partner = c.chatPartnerIdx >= 0 ? residents[c.chatPartnerIdx] : null;
        if (partner) c.rotY = Math.atan2(partner.x - c.x, partner.z - c.z);
        armR = -0.3 + Math.sin(nowSec * 4.2 + c.id) * 0.25;
        if (c.stateTimer <= 0) assignNewResidentTask(c, phase);
      } else if (c.state === "working") {
        c.stateTimer -= dt;
        armR = -0.45 + Math.sin(nowSec * 5.5 + c.id) * 0.45;
        armL = -0.45 - Math.sin(nowSec * 5.5 + c.id) * 0.35;
        if (c.stateTimer <= 0) assignNewResidentTask(c, phase);
      } else {
        c.stateTimer -= dt;
        if (c.stateTimer <= 0) assignNewResidentTask(c, phase);
      }

      if (cachedHasPlaza) {
        const distP = Math.hypot(c.x, c.z);
        if (distP < PLAZA_INNER_R + 18) {
          const angP = distP > 1 ? Math.atan2(c.z, c.x) : (c.id * 0.7);
          c.x = Math.cos(angP) * PLAZA_MID_R;
          c.z = Math.sin(angP) * PLAZA_MID_R;
        }
      }
      pushHumanInstance(c.x, terrainHeightFn(c.x, c.z) + ROAD_SURFACE_Y, c.z, c.rotY, c.bodyHex, c.headHex, legSwing, armL, armR, bob, false);
    }
  }

  function buildAll(THREE, opts = {}) {
    threeRef = THREE;
    const { scene, getTerrainHeight } = opts;
    if (typeof getTerrainHeight === "function") terrainHeightFn = getTerrainHeight;
    cachedHasPlaza = checkHasCentralPlaza();

    if (rootGroup && scene) {
      scene.remove(rootGroup);
      rootGroup.traverse(ch => {
        if (ch.isInstancedMesh) {
          ch.geometry?.dispose?.();
          ch.material?.dispose?.();
          ch.dispose?.();
        }
      });
    }
    rootGroup = new THREE.Group();
    scene.add(rootGroup);
    buildInstancedPools(THREE);

    caravans = [];
    roadWalkers = [];
    residents = [];
    activeResidentsCount = 0;

    spawnCaravan(-2400, 1, "large");
    spawnCaravan(2400, -1, "large");
    spawnCaravan(-9500, 1, "small");
    spawnCaravan(9500, -1, "small");
    spawnTimer = 20;

    for (let k = 0; k < 24; k++) spawnRoadWalkers((Math.random() - 0.5) * 76000);
    walkerSpawnTimer = 1.8;

    refreshNetwork();
  }

  function update(dt, nowSec, opts = {}) {
    if (!rootGroup || !threeRef || !imHumanBody) return;
    const { camDist = 5000 } = opts;
    const showRoadEntities = camDist < (isMobileDevice ? 7500 : 14000);
    rootGroup.visible = showRoadEntities;
    if (!showRoadEntities) return;

    plazaCheckTimer -= dt;
    if (plazaCheckTimer <= 0) {
      cachedHasPlaza = checkHasCentralPlaza();
      plazaCheckTimer = 1.5;
    }

    spawnTimer -= dt;
    if (spawnTimer <= 0 && caravans.length < 6) {
      const dir = Math.random() > 0.5 ? 1 : -1;
      spawnCaravan(dir > 0 ? -48000 : 48000, dir, Math.random() > 0.45 ? "large" : "small");
      spawnTimer = 24 + Math.random() * 16;
    }

    walkerSpawnTimer -= dt;
    if (walkerSpawnTimer <= 0 && roadWalkers.length < 44) {
      spawnRoadWalkers(null);
      walkerSpawnTimer = 1.6 + Math.random() * 1.8;
    }

    hIdx = 0; hoIdx = 0; caIdx = 0; ctIdx = 0;

    for (let i = caravans.length - 1; i >= 0; i--) {
      const cv = caravans[i];
      cv.x += cv.dir * cv.speed * dt;
      if (Math.abs(cv.x) > 52000) { caravans.splice(i, 1); continue; }
      const stepFreq = cv.speed * 0.36;
      for (let u = 0; u < cv.units.length; u++) {
        const item = cv.units[u];
        const t = nowSec * stepFreq + item.phase;
        const unitX = cv.x + cv.dir * item.offsetAlongPath;
        const tr = getSmartRoadTransform(unitX, cv.laneZ + item.sideOffset, cv.dir);
        const y = terrainHeightFn(unitX, tr.z) + ROAD_SURFACE_Y;
        if (item.kind === "horse") {
          pushHorseInstance(unitX, y, tr.z, tr.yaw, item.coatHex, t, item.hasRider, item.bodyHex, item.headHex);
        } else if (item.kind === "camel") {
          pushCamelInstance(unitX, y, tr.z, tr.yaw, item.coatHex, t, item.hasRider, item.bodyHex, item.headHex);
        } else if (item.kind === "cart") {
          item.wheelAngle += (cv.speed * dt) / 3.2;
          pushCartInstance(unitX, y, tr.z, tr.yaw, item.wheelAngle, t, item.bodyHex, item.headHex);
        } else {
          const s = Math.sin(t * 1.15);
          pushHumanInstance(unitX, y, tr.z, tr.yaw, item.bodyHex, item.headHex, s * 0.48, -s * 0.28, s * 0.28, Math.abs(Math.sin(t * 2.3)) * 0.12, false);
        }
      }
    }

    for (let w = roadWalkers.length - 1; w >= 0; w--) {
      const rw = roadWalkers[w];
      rw.x += rw.dir * rw.speed * dt;
      if (Math.abs(rw.x) > 51500) { roadWalkers.splice(w, 1); continue; }
      const tr = getSmartRoadTransform(rw.x, rw.baseZ, rw.dir);
      const y = terrainHeightFn(rw.x, tr.z) + ROAD_SURFACE_Y;
      if (rw.kind === "horse") {
        pushHorseInstance(rw.x, y, tr.z, tr.yaw, rw.coatHex, nowSec * (rw.speed * 0.34) + rw.phase, true, rw.bodyHex, rw.headHex);
      } else if (rw.kind === "camel") {
        pushCamelInstance(rw.x, y, tr.z, tr.yaw, rw.coatHex, nowSec * (rw.speed * 0.34) + rw.phase, true, rw.bodyHex, rw.headHex);
      } else {
        const wt = nowSec * (rw.speed * 0.48) + rw.phase;
        const s = Math.sin(wt);
        pushHumanInstance(rw.x, y, tr.z, tr.yaw, rw.bodyHex, rw.headHex, s * 0.48, -s * 0.28, s * 0.28, Math.abs(Math.sin(wt * 2)) * 0.12, false);
      }
    }

    try { updateVillageResidents(dt, nowSec, camDist); } catch (e) {}

    // Commit counts & dirty flags
    imHumanBody.count = imHumanHead.count = imHumanLegL.count = imHumanLegR.count = imHumanArmL.count = imHumanArmR.count = hIdx;
    imHorseBody.count = imHorseLegA.count = imHorseLegB.count = hoIdx;
    imCamelBody.count = imCamelLegA.count = imCamelLegB.count = caIdx;
    imCartBody.count = imCartWheels.count = ctIdx;

    if (hIdx > 0) {
      imHumanBody.instanceMatrix.needsUpdate = imHumanHead.instanceMatrix.needsUpdate = true;
      imHumanLegL.instanceMatrix.needsUpdate = imHumanLegR.instanceMatrix.needsUpdate = true;
      imHumanArmL.instanceMatrix.needsUpdate = imHumanArmR.instanceMatrix.needsUpdate = true;
      if (imHumanBody.instanceColor) imHumanBody.instanceColor.needsUpdate = true;
      if (imHumanHead.instanceColor) imHumanHead.instanceColor.needsUpdate = true;
      if (imHumanArmL.instanceColor) imHumanArmL.instanceColor.needsUpdate = true;
      if (imHumanArmR.instanceColor) imHumanArmR.instanceColor.needsUpdate = true;
    }
    if (hoIdx > 0) {
      imHorseBody.instanceMatrix.needsUpdate = imHorseLegA.instanceMatrix.needsUpdate = imHorseLegB.instanceMatrix.needsUpdate = true;
      if (imHorseBody.instanceColor) imHorseBody.instanceColor.needsUpdate = true;
      if (imHorseLegA.instanceColor) imHorseLegA.instanceColor.needsUpdate = true;
      if (imHorseLegB.instanceColor) imHorseLegB.instanceColor.needsUpdate = true;
    }
    if (caIdx > 0) {
      imCamelBody.instanceMatrix.needsUpdate = imCamelLegA.instanceMatrix.needsUpdate = imCamelLegB.instanceMatrix.needsUpdate = true;
      if (imCamelBody.instanceColor) imCamelBody.instanceColor.needsUpdate = true;
      if (imCamelLegA.instanceColor) imCamelLegA.instanceColor.needsUpdate = true;
      if (imCamelLegB.instanceColor) imCamelLegB.instanceColor.needsUpdate = true;
    }
    if (ctIdx > 0) {
      imCartBody.instanceMatrix.needsUpdate = imCartWheels.instanceMatrix.needsUpdate = true;
    }
  }

  return {
    buildAll,
    update,
    refreshNetwork,
    getCaravanPositions
  };
})();
