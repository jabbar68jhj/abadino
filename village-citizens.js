/* =========================================================
   آبادینو | کاروان‌ها، اسب‌ها، شترها و اهالی با InstancedMesh انیمیشن‌دار (village-citizens.js)
   - کاهش Draw Call از ۱۲۰۰+ به حدود ۱۲ عدد ثابت (با حفظ کامل انیمیشن پا، دست، چرخ و رنگ لباس‌ها)
   - حفظ کامل کاروان‌ها، ارابه‌ها، اسب‌سوارها، عابران جاده اصلی و رفت‌وآمد هوشمند اهالی در کوچه‌ها
   - پشتیبانی کامل از getCaravanPositions()، refreshNetwork() و دور زدن میدان مرکزی
   ========================================================= */

window.ABADINO_CITIZENS = (() => {
  const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
  const MAX_RESIDENTS = isMobileDevice ? 160 : 240;
  const MAX_HUMANS = isMobileDevice ? 280 : 380;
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

  // Exact constant-speed arc-length transform along main road + central plaza ring (zero sliding, zero off-road cutting)
  function getSmartRoadTransform(s, baseZ, dir) {
    const baseYaw = dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    if (!cachedHasPlaza) return { x: s, z: baseZ, yaw: baseYaw };
    const sideSign = baseZ < 0 ? -1 : 1;
    const laneOffset = Math.max(-32, Math.min(32, (Math.abs(baseZ) - 54) * 0.6));
    const R = PLAZA_MID_R + laneOffset;
    const absZ = Math.min(R - 4, Math.abs(baseZ));
    const x0 = Math.sqrt(Math.max(1, R * R - absZ * absZ));
    const alpha0 = Math.asin(absZ / R);
    const arcAngle = Math.PI - 2 * alpha0;
    const halfArcLen = 0.5 * R * arcAngle;

    if (s <= -halfArcLen) {
      return { x: -x0 + (s + halfArcLen), z: baseZ, yaw: baseYaw };
    }
    if (s >= halfArcLen) {
      return { x: x0 + (s - halfArcLen), z: baseZ, yaw: baseYaw };
    }
    // On the circular plaza ring road at constant linear speed
    const u = (s + halfArcLen) / (2 * halfArcLen); // 0 at west (-x0), 1 at east (+x0)
    const theta = (Math.PI - alpha0) - u * arcAngle;
    const px = R * Math.cos(theta);
    const pz = sideSign * R * Math.sin(theta);
    // Tangent along increasing s (west -> east): dx/du > 0, dz/du = -sideSign * cos(theta)
    const dxd = Math.sin(theta) * dir;
    const dzd = -sideSign * Math.cos(theta) * dir;
    return { x: px, z: pz, yaw: Math.atan2(dxd, dzd) };
  }

  function getCaravanPositions() {
    const out = [];
    for (let i = 0; i < caravans.length; i++) {
      const cv = caravans[i];
      if (!cv) continue;
      const tr = getSmartRoadTransform(cv.x, cv.laneZ, cv.dir);
      out.push({ x: tr.x, z: tr.z, dir: cv.dir });
    }
    return out;
  }

  // 13 InstancedMeshes total: real articulated legs, arms & rotating wheels (vertexColors baked -> 100% visible, 0 setColorAt bugs)
  let imHumanBody = null, imHumanHead = null, imHumanLegL = null, imHumanLegR = null, imHumanArmL = null, imHumanArmR = null, imWoman = null;
  let imHorseBody = null, imHorseLegA = null, imHorseLegB = null;
  let imCamelBody = null, imCamelLegA = null, imCamelLegB = null;
  let imCartBody = null, imCartWheels = null;
  let _tmpObj = null, _tmpLoc = null, _mParent = null, _mFinal = null, _tmpColor = null;
  let _sharedVcMat = null, _sharedHumanGeo = null, _sharedHorseGeo = null, _sharedCamelGeo = null, _sharedCartGeo = null;

  function mergeColoredGeos(THREE, list) {
    let total = 0;
    const prepped = [];
    for (let i = 0; i < list.length; i++) {
      const { geo, mat4, color } = list[i];
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      if (mat4) g.applyMatrix4(mat4);
      if (!g.attributes.normal) g.computeVertexNormals();
      prepped.push({ g, c: color !== null && color !== undefined ? new THREE.Color(color) : null });
      total += g.attributes.position.count;
    }
    const pos = new Float32Array(total * 3);
    const norm = new Float32Array(total * 3);
    const col = new Float32Array(total * 3);
    let off = 0;
    for (let i = 0; i < prepped.length; i++) {
      const { g, c } = prepped[i];
      const cnt = g.attributes.position.count;
      pos.set(g.attributes.position.array, off * 3);
      norm.set(g.attributes.normal.array, off * 3);
      const srcCol = (!c && g.attributes.color) ? g.attributes.color.array : null;
      if (srcCol) {
        col.set(srcCol, off * 3);
      } else {
        const cr = c ? c.r : 1, cg = c ? c.g : 1, cb = c ? c.b : 1;
        for (let k = 0; k < cnt; k++) {
          const idx = (off + k) * 3;
          col[idx] = cr; col[idx + 1] = cg; col[idx + 2] = cb;
        }
      }
      off += cnt;
      g.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    out.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
    out.setAttribute("color", new THREE.BufferAttribute(col, 3));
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

  function buildInstancedPools(THREE) {
    _tmpObj = new THREE.Object3D();
    _tmpLoc = new THREE.Object3D();
    _mParent = new THREE.Matrix4();
    _mFinal = new THREE.Matrix4();

    const sph = new THREE.SphereGeometry(1, 7, 5);
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 6);
    const box = new THREE.BoxGeometry(1, 1, 1);

    _tmpColor = new THREE.Color();
    // 1. Human Articulated Parts (6 DC total: Tunic [colored per person], Head+Turban, LegL, LegR, ArmL, ArmR)
    const HS = 3.2;
    const hBodyGeo = mergeColoredGeos(THREE, [
      { geo: new THREE.CylinderGeometry(0.42, 0.56, 1.65, 7), mat4: mkM4(THREE, 0, 2.15 * HS, 0, HS, HS, 0.80 * HS), color: 0xffffff },
      { geo: box, mat4: mkM4(THREE, 0, 1.62 * HS, 0, 0.96 * HS, 0.22 * HS, 0.78 * HS), color: 0xb8b0a4 }
    ]);
    const hHeadGeo = mergeColoredGeos(THREE, [
      { geo: sph, mat4: mkM4(THREE, 0, 3.42 * HS, 0, 0.40 * HS, 0.46 * HS, 0.38 * HS), color: 0xd99b73 },
      { geo: sph, mat4: mkM4(THREE, 0, 3.86 * HS, 0, 0.48 * HS, 0.26 * HS, 0.44 * HS), color: 0xefe5ce }
    ]);
    // Leg pivot at hip (y=0), extends downward to -1.35*HS
    const hLegGeo = mergeColoredGeos(THREE, [
      { geo: cyl, mat4: mkM4(THREE, 0, -0.62 * HS, 0, 0.17 * HS, 1.24 * HS, 0.17 * HS), color: 0x6b4e37 },
      { geo: sph, mat4: mkM4(THREE, 0, -1.28 * HS, 0.14 * HS, 0.18 * HS, 0.12 * HS, 0.30 * HS), color: 0x452d1d }
    ]);
    // Arm pivot at shoulder (y=0), extends downward
    const hArmGeo = mergeColoredGeos(THREE, [
      { geo: cyl, mat4: mkM4(THREE, 0, -0.42 * HS, 0, 0.14 * HS, 0.84 * HS, 0.14 * HS), color: 0x2f636b },
      { geo: cyl, mat4: mkM4(THREE, 0, -0.96 * HS, 0.05 * HS, 0.11 * HS, 0.36 * HS, 0.11 * HS, 0.2), color: 0xd99b73 }
    ]);

    // 2. Horse Articulated Parts (3 DC total: Body, LegPairA, LegPairB)
    const S_H = 7.4;
    const horseBodyGeo = mergeColoredGeos(THREE, [
      { geo: box, mat4: mkM4(THREE, 0, 1.34 * S_H, 0, 0.52 * S_H, 0.58 * S_H, 1.48 * S_H), color: 0x6b3d22 },
      { geo: box, mat4: mkM4(THREE, 0, 1.84 * S_H, 0.62 * S_H, 0.28 * S_H, 0.74 * S_H, 0.36 * S_H, 0.32), color: 0x5c331c },
      { geo: box, mat4: mkM4(THREE, 0, 1.92 * S_H, 0.46 * S_H, 0.12 * S_H, 0.70 * S_H, 0.14 * S_H, 0.32), color: 0x1f140d },
      { geo: box, mat4: mkM4(THREE, 0, 2.24 * S_H, 0.90 * S_H, 0.24 * S_H, 0.26 * S_H, 0.54 * S_H, 0.25), color: 0x4f2b17 },
      { geo: box, mat4: mkM4(THREE, 0, 1.66 * S_H, -0.02 * S_H, 0.58 * S_H, 0.12 * S_H, 0.66 * S_H), color: 0xa82525 },
      { geo: cyl, mat4: mkM4(THREE, 0, 1.12 * S_H, -0.82 * S_H, 0.08 * S_H, 0.85 * S_H, 0.08 * S_H, 0.28), color: 0x1f140d }
    ]);
    const horseLegAGeo = mergeColoredGeos(THREE, [
      { geo: cyl, mat4: mkM4(THREE,  0.17 * S_H, -0.56 * S_H,  0.48 * S_H, 0.085 * S_H, 1.12 * S_H, 0.085 * S_H), color: 0x4b2814 },
      { geo: cyl, mat4: mkM4(THREE, -0.17 * S_H, -0.56 * S_H, -0.50 * S_H, 0.085 * S_H, 1.12 * S_H, 0.085 * S_H), color: 0x4b2814 }
    ]);
    const horseLegBGeo = mergeColoredGeos(THREE, [
      { geo: cyl, mat4: mkM4(THREE, -0.17 * S_H, -0.56 * S_H,  0.48 * S_H, 0.085 * S_H, 1.12 * S_H, 0.085 * S_H), color: 0x4b2814 },
      { geo: cyl, mat4: mkM4(THREE,  0.17 * S_H, -0.56 * S_H, -0.50 * S_H, 0.085 * S_H, 1.12 * S_H, 0.085 * S_H), color: 0x4b2814 }
    ]);

    // 3. Camel Articulated Parts (3 DC total: Body, LegPairA, LegPairB)
    const S_C = 7.8;
    const camelBodyGeo = mergeColoredGeos(THREE, [
      { geo: box, mat4: mkM4(THREE, 0, 1.48 * S_C, 0, 0.56 * S_C, 0.62 * S_C, 1.54 * S_C), color: 0xcf944d },
      { geo: sph, mat4: mkM4(THREE, 0, 2.02 * S_C, -0.08 * S_C, 0.34 * S_C, 0.42 * S_C, 0.46 * S_C), color: 0xb67a36 },
      { geo: box, mat4: mkM4(THREE, 0, 1.88 * S_C, 0.76 * S_C, 0.24 * S_C, 0.92 * S_C, 0.28 * S_C, 0.22), color: 0xd8a05c },
      { geo: box, mat4: mkM4(THREE, 0, 2.38 * S_C, 1.04 * S_C, 0.24 * S_C, 0.24 * S_C, 0.52 * S_C, 0.05), color: 0xc48a42 },
      { geo: box, mat4: mkM4(THREE, -0.46 * S_C, 1.72 * S_C, -0.06 * S_C, 0.32 * S_C, 0.46 * S_C, 0.68 * S_C), color: 0xd4bc8e },
      { geo: box, mat4: mkM4(THREE,  0.46 * S_C, 1.72 * S_C, -0.06 * S_C, 0.32 * S_C, 0.46 * S_C, 0.68 * S_C), color: 0xd4bc8e },
      { geo: box, mat4: mkM4(THREE, 0, 1.86 * S_C, -0.06 * S_C, 0.62 * S_C, 0.14 * S_C, 0.78 * S_C), color: 0x1f676e }
    ]);
    const camelLegAGeo = mergeColoredGeos(THREE, [
      { geo: cyl, mat4: mkM4(THREE,  0.19 * S_C, -0.63 * S_C,  0.48 * S_C, 0.085 * S_C, 1.26 * S_C, 0.085 * S_C), color: 0xb67a36 },
      { geo: cyl, mat4: mkM4(THREE, -0.19 * S_C, -0.63 * S_C, -0.50 * S_C, 0.085 * S_C, 1.26 * S_C, 0.085 * S_C), color: 0xb67a36 }
    ]);
    const camelLegBGeo = mergeColoredGeos(THREE, [
      { geo: cyl, mat4: mkM4(THREE, -0.19 * S_C, -0.63 * S_C,  0.48 * S_C, 0.085 * S_C, 1.26 * S_C, 0.085 * S_C), color: 0xb67a36 },
      { geo: cyl, mat4: mkM4(THREE,  0.19 * S_C, -0.63 * S_C, -0.50 * S_C, 0.085 * S_C, 1.26 * S_C, 0.085 * S_C), color: 0xb67a36 }
    ]);

    // 4. Cart Articulated Parts (2 DC total: Body, Rotating Wheels)
    const S_CT = 1.12;
    const wRim = new THREE.TorusGeometry(3.1 * S_CT, 0.36 * S_CT, 5, 10);
    const wSpk = new THREE.BoxGeometry(0.26 * S_CT, 6.0 * S_CT, 0.26 * S_CT);
    const cartBodyGeo = mergeColoredGeos(THREE, [
      { geo: box, mat4: mkM4(THREE, 0, 3.85 * S_CT, 0, 8.8 * S_CT, 0.65 * S_CT, 14.2 * S_CT), color: 0x784e2a },
      { geo: box, mat4: mkM4(THREE, -4.3 * S_CT, 5.2 * S_CT, 0, 0.42 * S_CT, 2.2 * S_CT, 14.2 * S_CT), color: 0x5c3a1d },
      { geo: box, mat4: mkM4(THREE,  4.3 * S_CT, 5.2 * S_CT, 0, 0.42 * S_CT, 2.2 * S_CT, 14.2 * S_CT), color: 0x5c3a1d },
      { geo: box, mat4: mkM4(THREE, 0, 5.2 * S_CT, -7.0 * S_CT, 8.8 * S_CT, 2.2 * S_CT, 0.42 * S_CT), color: 0x5c3a1d },
      { geo: box, mat4: mkM4(THREE, 0, 5.2 * S_CT,  7.0 * S_CT, 8.8 * S_CT, 2.2 * S_CT, 0.42 * S_CT), color: 0x5c3a1d },
      { geo: cyl, mat4: mkM4(THREE, -2.1 * S_CT, 5.3 * S_CT, 9.6 * S_CT, 0.28 * S_CT, 8.8 * S_CT, 0.28 * S_CT, Math.PI * 0.5), color: 0x4f3219 },
      { geo: cyl, mat4: mkM4(THREE,  2.1 * S_CT, 5.3 * S_CT, 9.6 * S_CT, 0.28 * S_CT, 8.8 * S_CT, 0.28 * S_CT, Math.PI * 0.5), color: 0x4f3219 },
      { geo: box, mat4: mkM4(THREE, -2.1 * S_CT, 5.35 * S_CT, -4.2 * S_CT, 2.6 * S_CT, 2.3 * S_CT, 2.6 * S_CT), color: 0x9c6e3b },
      { geo: box, mat4: mkM4(THREE,  2.0 * S_CT, 5.35 * S_CT, -4.0 * S_CT, 2.6 * S_CT, 2.3 * S_CT, 2.6 * S_CT), color: 0xb8844c }
    ]);
    const cartWheelsGeo = mergeColoredGeos(THREE, [
      { geo: wRim, mat4: mkM4(THREE, -4.9 * S_CT, 0, 0, 1, 1, 1, 0, Math.PI * 0.5), color: 0x3b2412 },
      { geo: wRim, mat4: mkM4(THREE,  4.9 * S_CT, 0, 0, 1, 1, 1, 0, Math.PI * 0.5), color: 0x3b2412 },
      { geo: wSpk, mat4: mkM4(THREE, -4.9 * S_CT, 0, 0), color: 0x694220 },
      { geo: wSpk, mat4: mkM4(THREE, -4.9 * S_CT, 0, 0, 1, 1, 1, Math.PI * 0.5), color: 0x694220 },
      { geo: wSpk, mat4: mkM4(THREE,  4.9 * S_CT, 0, 0), color: 0x694220 },
      { geo: wSpk, mat4: mkM4(THREE,  4.9 * S_CT, 0, 0, 1, 1, 1, Math.PI * 0.5), color: 0x694220 }
    ]);

    // 5. Persian Woman in Chador (1 DC total, smaller stature 0.82x, warm natural look)
    const WS = HS * 0.82;
    const womanGeo = mergeColoredGeos(THREE, [
      // Flowing chador cloak (soft dark indigo-slate, natural in sunlight)
      { geo: new THREE.CylinderGeometry(0.36, 0.66, 2.75, 8), mat4: mkM4(THREE, 0, 1.44 * WS, 0, WS, WS, 0.86 * WS), color: 0x2c3345 },
      // Soft patterned inner shawl / collar trim
      { geo: new THREE.CylinderGeometry(0.26, 0.38, 0.55, 7), mat4: mkM4(THREE, 0, 2.76 * WS, 0.12 * WS, WS, WS, 0.72 * WS), color: 0x6b7b96 },
      // Shoulders drape
      { geo: sph, mat4: mkM4(THREE, 0, 2.78 * WS, -0.02 * WS, 0.52 * WS, 0.32 * WS, 0.46 * WS), color: 0x252b3b },
      // Head scarf / chador hood
      { geo: sph, mat4: mkM4(THREE, 0, 3.36 * WS, -0.05 * WS, 0.40 * WS, 0.42 * WS, 0.40 * WS), color: 0x2c3345 },
      // Warm face
      { geo: sph, mat4: mkM4(THREE, 0, 3.32 * WS, 0.14 * WS, 0.26 * WS, 0.29 * WS, 0.24 * WS), color: 0xe0a680 },
      // Shoes
      { geo: sph, mat4: mkM4(THREE, -0.16 * WS, 0.12 * WS, 0.10 * WS, 0.13 * WS, 0.09 * WS, 0.22 * WS), color: 0x4a3324 },
      { geo: sph, mat4: mkM4(THREE,  0.16 * WS, 0.12 * WS, 0.10 * WS, 0.13 * WS, 0.09 * WS, 0.22 * WS), color: 0x4a3324 }
    ]);

    _sharedVcMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05, flatShading: true });
    _sharedVcMat.userData = { isShared: true };
    // Dedicated material for imHumanBody ONLY so instanceColor never affects other InstancedMeshes in Three.js r128
    const _humanBodyColorMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.05, flatShading: true });

    imHumanBody  = new THREE.InstancedMesh(hBodyGeo,      _humanBodyColorMat, MAX_HUMANS);
    imHumanHead  = new THREE.InstancedMesh(hHeadGeo,      _sharedVcMat, MAX_HUMANS);
    imWoman      = new THREE.InstancedMesh(womanGeo,      _sharedVcMat, MAX_RESIDENTS);
    imHumanLegL  = new THREE.InstancedMesh(hLegGeo,       _sharedVcMat, MAX_HUMANS);
    imHumanLegR  = new THREE.InstancedMesh(hLegGeo,       _sharedVcMat, MAX_HUMANS);
    imHumanArmL  = new THREE.InstancedMesh(hArmGeo,       _sharedVcMat, MAX_HUMANS);
    imHumanArmR  = new THREE.InstancedMesh(hArmGeo,       _sharedVcMat, MAX_HUMANS);
    imHorseBody  = new THREE.InstancedMesh(horseBodyGeo,  _sharedVcMat, MAX_HORSES);
    imHorseLegA  = new THREE.InstancedMesh(horseLegAGeo,  _sharedVcMat, MAX_HORSES);
    imHorseLegB  = new THREE.InstancedMesh(horseLegBGeo,  _sharedVcMat, MAX_HORSES);
    imCamelBody  = new THREE.InstancedMesh(camelBodyGeo,  _sharedVcMat, MAX_CAMELS);
    imCamelLegA  = new THREE.InstancedMesh(camelLegAGeo,  _sharedVcMat, MAX_CAMELS);
    imCamelLegB  = new THREE.InstancedMesh(camelLegBGeo,  _sharedVcMat, MAX_CAMELS);
    imCartBody   = new THREE.InstancedMesh(cartBodyGeo,   _sharedVcMat, MAX_CARTS);
    imCartWheels = new THREE.InstancedMesh(cartWheelsGeo, _sharedVcMat, MAX_CARTS);

    const _zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
    const _initCol = new THREE.Color(0xd8c39c);
    for (let i = 0; i < MAX_HUMANS; i++) imHumanBody.setColorAt(i, _initCol);
    if (imHumanBody.instanceColor) imHumanBody.instanceColor.needsUpdate = true;
    [
      imHumanBody, imHumanHead, imHumanLegL, imHumanLegR, imHumanArmL, imHumanArmR, imWoman,
      imHorseBody, imHorseLegA, imHorseLegB,
      imCamelBody, imCamelLegA, imCamelLegB,
      imCartBody, imCartWheels
    ].forEach(im => {
      im.frustumCulled = false;
      if (im.instanceMatrix && im.instanceMatrix.setUsage) im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < im.count; i++) im.setMatrixAt(i, _zeroM);
      im.instanceMatrix.needsUpdate = true;
      rootGroup.add(im);
    });

    // Save merged geometries for building builders (chapar, caravanserai, livestock, etc.)
    _sharedHumanGeo = mergeColoredGeos(THREE, [
      { geo: hBodyGeo, mat4: null, color: 0x2f636b },
      { geo: hHeadGeo, mat4: null, color: null },
      { geo: hLegGeo, mat4: mkM4(THREE, -0.26 * HS, 1.38 * HS, 0), color: null },
      { geo: hLegGeo, mat4: mkM4(THREE,  0.26 * HS, 1.38 * HS, 0), color: null },
      { geo: hArmGeo, mat4: mkM4(THREE, -0.54 * HS, 2.72 * HS, 0), color: null },
      { geo: hArmGeo, mat4: mkM4(THREE,  0.54 * HS, 2.72 * HS, 0), color: null }
    ]);
    _sharedHorseGeo = horseBodyGeo;
    _sharedCamelGeo = camelBodyGeo;
    _sharedCartGeo  = cartBodyGeo;

    sph.dispose(); cyl.dispose(); box.dispose(); wRim.dispose(); wSpk.dispose();
  }

  // Lightweight builders for chapar, caravanserai, livestock_pen, etc. (noMerge=true keeps vertexColors bright & never black!)
  function ensureBuilderAssets(THREE) {
    if (!imHorseBody) {
      const prevRoot = rootGroup;
      if (!rootGroup) rootGroup = new THREE.Group();
      buildInstancedPools(THREE);
      if (!prevRoot) rootGroup = null;
    }
  }

  function mkSafeMesh(THREE, geo, mat) {
    const m = new THREE.Mesh(geo, mat);
    m.userData = { noMerge: true };
    return m;
  }

  function createDetailedHuman(THREE, role = "merchant") {
    ensureBuilderAssets(THREE);
    const root = new THREE.Group();
    const m = mkSafeMesh(THREE, _sharedHumanGeo, _sharedVcMat);
    root.add(m);
    const dummyPivot = new THREE.Group();
    return { mesh: root, bodyPivot: root, baseTorsoY: 0, head: dummyPivot, leftLeg: dummyPivot, rightLeg: dummyPivot, leftArm: dummyPivot, rightArm: dummyPivot, isWalking: false, role };
  }

  function createDetailedHorseWithRider(THREE, hasRider = true, isGuardRider = false) {
    ensureBuilderAssets(THREE);
    const root = new THREE.Group();
    const S_H = 7.4;
    const bodyM = mkSafeMesh(THREE, imHorseBody.geometry, _sharedVcMat);
    const legA = mkSafeMesh(THREE, imHorseLegA.geometry, _sharedVcMat); legA.position.y = 1.14 * S_H;
    const legB = mkSafeMesh(THREE, imHorseLegB.geometry, _sharedVcMat); legB.position.y = 1.14 * S_H;
    root.add(bodyM, legA, legB);
    if (hasRider) {
      const r = createDetailedHuman(THREE, isGuardRider ? "guard" : "rider");
      r.mesh.position.set(0, 8.2, 0);
      root.add(r.mesh);
    }
    return { mesh: root, bodyPivot: root, baseY: 0, neck: null, head: null, tail: null, tailTip: null, legs: [], type: "horse" };
  }

  function createDetailedCamel(THREE, hasRider = true, hasCargo = true) {
    ensureBuilderAssets(THREE);
    const root = new THREE.Group();
    const S_C = 7.8;
    const bodyM = mkSafeMesh(THREE, imCamelBody.geometry, _sharedVcMat);
    const legA = mkSafeMesh(THREE, imCamelLegA.geometry, _sharedVcMat); legA.position.y = 1.26 * S_C;
    const legB = mkSafeMesh(THREE, imCamelLegB.geometry, _sharedVcMat); legB.position.y = 1.26 * S_C;
    root.add(bodyM, legA, legB);
    if (hasRider) {
      const r = createDetailedHuman(THREE, "rider");
      r.mesh.position.set(0, 11.8, 0);
      root.add(r.mesh);
    }
    return { mesh: root, bodyPivot: root, baseY: 0, neck: null, head: null, tail: null, tailTip: null, legs: [], type: "camel" };
  }

  function createWorkerWithCart(THREE) {
    ensureBuilderAssets(THREE);
    const root = new THREE.Group();
    const bM = mkSafeMesh(THREE, imCartBody.geometry, _sharedVcMat);
    const wM = mkSafeMesh(THREE, imCartWheels.geometry, _sharedVcMat); wM.position.set(0, 3.5 * 1.12, -0.4 * 1.12);
    root.add(bM, wM);
    const worker = createDetailedHuman(THREE, "worker");
    worker.mesh.position.set(0, 0, 13.2);
    root.add(worker.mesh);
    return { mesh: root, worker, wheels: [], type: "cart" };
  }

  let hIdx = 0, wIdx = 0, hoIdx = 0, caIdx = 0, ctIdx = 0;

  function pushWomanInstance(x, y, z, yaw, walkSwing = 0, bobY = 0) {
    if (wIdx >= MAX_RESIDENTS || !imWoman) return;
    _tmpObj.position.set(x, y + bobY, z);
    _tmpObj.rotation.set(0, yaw, walkSwing * 0.06, "YXZ");
    _tmpObj.scale.set(1, 1, 1);
    _tmpObj.updateMatrix();
    imWoman.setMatrixAt(wIdx++, _tmpObj.matrix);
  }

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
    _tmpColor.setHex(bodyHex || 0x2f636b);
    imHumanBody.setColorAt(i, _tmpColor);

    const legX = isRider ? -0.95 : legSwing;
    const legZR = isRider ? 0.38 : 0;
    const legZL = isRider ? -0.38 : 0;

    _tmpLoc.position.set(-0.26 * HS, 1.38 * HS, 0);
    _tmpLoc.rotation.set(legX, 0, legZL);
    _tmpLoc.scale.set(1, 1, 1);
    _tmpLoc.updateMatrix();
    _mFinal.multiplyMatrices(_mParent, _tmpLoc.matrix);
    imHumanLegL.setMatrixAt(i, _mFinal);

    _tmpLoc.position.set(0.26 * HS, 1.38 * HS, 0);
    _tmpLoc.rotation.set(isRider ? -0.95 : -legSwing, 0, legZR);
    _tmpLoc.updateMatrix();
    _mFinal.multiplyMatrices(_mParent, _tmpLoc.matrix);
    imHumanLegR.setMatrixAt(i, _mFinal);

    _tmpLoc.position.set(-0.54 * HS, 2.72 * HS, 0);
    _tmpLoc.rotation.set(isRider ? -0.65 : armLRotX, 0, 0.08);
    _tmpLoc.updateMatrix();
    _mFinal.multiplyMatrices(_mParent, _tmpLoc.matrix);
    imHumanArmL.setMatrixAt(i, _mFinal);

    _tmpLoc.position.set(0.54 * HS, 2.72 * HS, 0);
    _tmpLoc.rotation.set(isRider ? -0.65 : armRRotX, 0, -0.08);
    _tmpLoc.updateMatrix();
    _mFinal.multiplyMatrices(_mParent, _tmpLoc.matrix);
    imHumanArmR.setMatrixAt(i, _mFinal);
  }

  function pushHorseInstance(x, y, z, yaw, coatHex, t, hasRider, riderBodyHex, riderHeadHex) {
    if (hoIdx >= MAX_HORSES) return;
    const i = hoIdx++;
    const S_H = 7.4;
    const bob = Math.abs(Math.sin(t)) * 1.1;
    const swing = Math.sin(t) * 0.36;

    _tmpObj.position.set(x, y + bob, z);
    _tmpObj.rotation.set(0, yaw, 0);
    _tmpObj.scale.set(1, 1, 1);
    _tmpObj.updateMatrix();
    _mParent.copy(_tmpObj.matrix);
    imHorseBody.setMatrixAt(i, _mParent);

    _tmpLoc.position.set(0, 1.14 * S_H, 0);
    _tmpLoc.rotation.set(swing, 0, 0);
    _tmpLoc.scale.set(1, 1, 1);
    _tmpLoc.updateMatrix();
    _mFinal.multiplyMatrices(_mParent, _tmpLoc.matrix);
    imHorseLegA.setMatrixAt(i, _mFinal);

    _tmpLoc.rotation.set(-swing, 0, 0);
    _tmpLoc.updateMatrix();
    _mFinal.multiplyMatrices(_mParent, _tmpLoc.matrix);
    imHorseLegB.setMatrixAt(i, _mFinal);

    if (hasRider) pushHumanInstance(x, y + bob + 8.4, z, yaw, riderBodyHex, riderHeadHex, 0, -0.65, -0.65, 0, true);
  }

  function pushCamelInstance(x, y, z, yaw, coatHex, t, hasRider, riderBodyHex, riderHeadHex) {
    if (caIdx >= MAX_CAMELS) return;
    const i = caIdx++;
    const S_C = 7.8;
    const bob = Math.abs(Math.sin(t)) * 1.0;
    const swing = Math.sin(t) * 0.32;

    _tmpObj.position.set(x, y + bob, z);
    _tmpObj.rotation.set(0, yaw, 0);
    _tmpObj.scale.set(1, 1, 1);
    _tmpObj.updateMatrix();
    _mParent.copy(_tmpObj.matrix);
    imCamelBody.setMatrixAt(i, _mParent);

    _tmpLoc.position.set(0, 1.26 * S_C, 0);
    _tmpLoc.rotation.set(swing, 0, 0);
    _tmpLoc.scale.set(1, 1, 1);
    _tmpLoc.updateMatrix();
    _mFinal.multiplyMatrices(_mParent, _tmpLoc.matrix);
    imCamelLegA.setMatrixAt(i, _mFinal);

    _tmpLoc.rotation.set(-swing, 0, 0);
    _tmpLoc.updateMatrix();
    _mFinal.multiplyMatrices(_mParent, _tmpLoc.matrix);
    imCamelLegB.setMatrixAt(i, _mFinal);

    if (hasRider) pushHumanInstance(x, y + bob + 12.0, z, yaw, riderBodyHex, riderHeadHex, 0, -0.65, -0.65, 0, true);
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

    const wx = x + Math.sin(yaw) * (11.8 * S_CT);
    const wz = z + Math.cos(yaw) * (11.8 * S_CT);
    const s = Math.sin(t * 1.15);
    pushHumanInstance(wx, y, wz, yaw, workerBodyHex, workerHeadHex, s * 0.48, 0.55, 0.55, Math.abs(Math.sin(t * 2.3)) * 0.35, false);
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
    caravans.push({ units, x: startX, laneZ, dir, speed: size === "large" ? 26 : 32 });
  }

  function spawnRoadWalkers(initialX = null) {
    const dir = Math.random() > 0.5 ? 1 : -1;
    const isMounted = Math.random() < 0.28;
    const count = isMounted ? 1 : (Math.random() > 0.45 ? 2 : 1);
    const baseSpeed = isMounted ? (20 + Math.random() * 6) : (12 + Math.random() * 4);
    const startX = initialX !== null ? initialX : (dir > 0 ? -11000 : 11000);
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

    poiBuckets.builtRoads = [];
    for (const b of readyList) {
      if (b.x < minBuiltX) minBuiltX = b.x;
      if (b.x > maxBuiltX) maxBuiltX = b.x;
      if (!roadTypes.has(b.type)) continue;
      const tw = Math.max(1, Number(b.tilesW) || 1);
      const td = Math.max(1, Number(b.tilesD) || 1);
      const kindStr = b.type === "farm_road" ? "farm_road" : "road";
      // Subdivide merged/long roads into waypoints every 4 tiles so residents walk all along them and connect at both ends!
      const stepTiles = 2;
      const nx = Math.max(1, Math.ceil(tw / stepTiles));
      const nz = Math.max(1, Math.ceil(td / stepTiles));
      const subW = (tw * GRID_SIZE) / nx;
      const subD = (td * GRID_SIZE) / nz;
      const startX = b.x - (tw * GRID_SIZE) * 0.5 + subW * 0.5;
      const startZ = b.z - (td * GRID_SIZE) * 0.5 + subD * 0.5;
      const gridIds = [];
      for (let ix = 0; ix < nx; ix++) {
        gridIds[ix] = [];
        for (let iz = 0; iz < nz; iz++) {
          const px = startX + ix * subW;
          const pz = startZ + iz * subD;
          const idx = addNode(px, pz, subW * 0.5, subD * 0.5, kindStr);
          gridIds[ix][iz] = idx;
          roadNodes.push(idx);
          if (b.type !== "qanat_channel") {
            poiBuckets.alley.push(idx);
            poiBuckets.builtRoads.push(idx);
          }
          if (ix > 0) connectNodes(gridIds[ix - 1][iz], idx);
          if (iz > 0) connectNodes(gridIds[ix][iz - 1], idx);
        }
      }
    }

    const spanMin = Math.max(-42000, Math.floor((minBuiltX - 650) / 216) * 216);
    const spanMax = Math.min(42000, Math.ceil((maxBuiltX + 650) / 216) * 216);
    const mainWest = [], mainEast = [];
    for (let mx = spanMin; mx <= spanMax; mx += 108) {
      if (hasPlaza && Math.abs(mx) < PLAZA_OUTER_R - 40) continue;
      const idx = addNode(mx, 0, 54, MAIN_ROAD_HALF_W, "main_road");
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
            if (nB.id > nA.id && boxesTouchCoords(nA.x, nA.z, nA.hw, nA.hd, nB.x, nB.z, nB.hw, nB.hd, 6)) {
              const dxAB = Math.abs(nA.x - nB.x), dzAB = Math.abs(nA.z - nB.z);
              const overlapX = dxAB < (nA.hw + nB.hw - 4);
              const overlapZ = dzAB < (nA.hd + nB.hd - 4);
              if (overlapX || overlapZ) connectNodes(nA.id, nB.id);
            }
          }
        }
      }
      if (Math.abs(nA.z) - nA.hd <= MAIN_ROAD_HALF_W + 24) {
        let bestMain = -1, bestDx = nA.hw + 80;
        for (const mIdx of mainWest.concat(mainEast)) {
          const dx = Math.abs(nA.x - navNodes[mIdx].x);
          if (dx < bestDx) { bestDx = dx; bestMain = mIdx; }
        }
        if (bestMain >= 0) connectNodes(nA.id, bestMain);
      }
      if (hasPlaza && ringNodes.length && Math.hypot(nA.x, nA.z) - Math.max(nA.hw, nA.hd) <= PLAZA_OUTER_R + 36) {
        let bestRing = -1, bestD = Math.max(nA.hw, nA.hd) + 145;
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
      else if (b.type === "mosque" || b.type === "small_mosque" || b.type === "hosseiniyeh") poiBuckets.mosque.push(bestNode);
      else if (b.type === "small_plaza" || b.type === "persian_garden" || b.type === "pleasure_garden") poiBuckets.plaza.push(bestNode);
      else if (b.type === "bakery" || b.type === "bazaar" || b.type === "dokan" || b.type === "kababi" || b.type === "timcheh" || b.type === "chaykhaneh" || b.type === "bathhouse" || b.type === "warehouse" || b.type === "ab_anbar" || b.type === "water_well" || b.type === "saqakhaneh" || b.type === "caravanserai" || b.type === "chapar") poiBuckets.market.push(bestNode);
      else if (b.type === "darol_hokomeh" || b.type === "darugheh" || b.type === "fortress" || b.type === "divan_house" || b.type === "court_house" || b.type === "tax_office" || b.type === "post_office" || b.type === "maktab" || b.type === "library" || b.type === "darolshafa" || b.type === "pharmacy") poiBuckets.civic.push(bestNode);
      else poiBuckets.work.push(bestNode);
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
    // Purposeful commuting ONLY between real buildings (no wandering on empty roads!)
    let order = [];
    if (phase === "night") {
      order = ["home", "mosque", "plaza", "market", "civic", "work", "farm"];
    } else if (phase === "morning") {
      order = cit.role === "worker"
        ? (r < 0.55 ? ["work", "farm", "market", "home", "plaza", "civic", "mosque"] : ["farm", "work", "market", "civic", "home", "plaza", "mosque"])
        : (r < 0.55 ? ["market", "civic", "mosque", "work", "plaza", "home", "farm"] : ["work", "market", "plaza", "home", "civic", "mosque", "farm"]);
    } else if (phase === "midday") {
      order = r < 0.45 ? ["market", "plaza", "mosque", "civic", "work", "farm", "home"] : ["mosque", "market", "civic", "work", "plaza", "home", "farm"];
    } else {
      order = r < 0.50 ? ["home", "market", "mosque", "plaza", "civic", "work", "farm"] : ["plaza", "mosque", "home", "market", "civic", "work", "farm"];
    }
    for (let i = 0; i < order.length; i++) {
      const k = order[i];
      if (poiBuckets[k] && poiBuckets[k].length) {
        return { nodeIdx: pickRandomFrom(poiBuckets[k]), intent: k };
      }
    }
    return { nodeIdx: -1, intent: "idle" };
  }

  function calculateDesiredResidentCount() {
    const ecoPop = Number(window.ABADINO_ECONOMY?.getState?.()?.population || 0);
    const hired = window.ABADINO_WORKFORCE?.getAllHired ? window.ABADINO_WORKFORCE.getAllHired().length : 0;
    if (ecoPop <= 0 && hired <= 0) return 0;
    // Rule: ~1 person out walking per 6 residents (1 per house of 6) + hired workers
    const fromPop = ecoPop > 0 ? Math.max(1, Math.ceil(ecoPop / 6)) : 0;
    return Math.min(MAX_RESIDENTS, fromPop + hired);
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

      const isWoman = (idx % 10 === 2);
      residents.push({
        id: idx, role, isWoman,
        bodyHex: role === "guard" ? GUARD_HEX : TUNIC_HEX[idx % TUNIC_HEX.length],
        headHex: role === "guard" ? 0xd0d5dd : HEAD_HEX[idx % HEAD_HEX.length],
        x: startNode.x + (Math.random() - 0.5) * 16,
        z: startNode.z + (Math.random() - 0.5) * 16,
        rotY: Math.random() * Math.PI * 2,
        currentNodeIdx: startNodeIdx,
        path: [], pathStep: 0, intent: "alley", state: "idle",
        stateTimer: 0.6 + Math.random() * 2.5,
        speed: 14 + Math.random() * 7,
        laneOffset: (Math.random() - 0.5) * 5,
        walkPhase: Math.random() * Math.PI * 2,
        companionIdx: -1,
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
      if (!navNodes.length) { c.currentNodeIdx = -1; c.path = []; c.state = "idle"; continue; }
      let bestIdx = 0, bestD = Infinity;
      for (let i = 0; i < navNodes.length; i++) {
        const d = Math.hypot(c.x - navNodes[i].x, c.z - navNodes[i].z);
        if (d < bestD) { bestD = d; bestIdx = i; }
      }
      c.currentNodeIdx = bestIdx;
      if (bestD > 120) {
        c.x = navNodes[bestIdx].x;
        c.z = navNodes[bestIdx].z;
      }
      c.path = []; c.pathStep = 0; c.state = "idle"; c.stateTimer = 0.4 + Math.random() * 1.0;
    }
  }

  function refreshNetwork() { _navGraphDirty = true; }

  function updateVillageResidents(dt, nowSec, camDist) {
    if (camDist > 14000) return;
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
            if (c.isWoman) pushWomanInstance(c.x, terrainHeightFn(c.x, c.z) + ROAD_SURFACE_Y, c.z, c.rotY, legSwing, bob);
            else pushHumanInstance(c.x, terrainHeightFn(c.x, c.z) + ROAD_SURFACE_Y, c.z, c.rotY, c.bodyHex, c.headHex, legSwing, armL, armR, bob, false);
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

        if (dist <= 3.5) {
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
      if (c.isWoman) pushWomanInstance(c.x, terrainHeightFn(c.x, c.z) + ROAD_SURFACE_Y, c.z, c.rotY, legSwing, bob);
            else pushHumanInstance(c.x, terrainHeightFn(c.x, c.z) + ROAD_SURFACE_Y, c.z, c.rotY, c.bodyHex, c.headHex, legSwing, armL, armR, bob, false);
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

    spawnCaravan(-900, 1, "large");
    spawnCaravan(1100, -1, "large");
    spawnCaravan(-3600, 1, "small");
    spawnCaravan(4200, -1, "small");
    spawnCaravan(-7800, 1, "large");
    spawnCaravan(8400, -1, "small");
    spawnTimer = 14;

    for (let k = 0; k < 36; k++) spawnRoadWalkers((Math.random() - 0.5) * 18000);
    walkerSpawnTimer = 1.5;

    refreshNetwork();
    try { update(0.016, 0, { camDist: 2000 }); } catch (e) {}
  }

  function update(dt, nowSec, opts = {}) {
    if (!rootGroup || !threeRef || !imHumanBody) return;
    const { camDist = 5000 } = opts;
    const showRoadEntities = camDist < (isMobileDevice ? 18000 : 28000);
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
      spawnCaravan(dir > 0 ? -13000 : 13000, dir, Math.random() > 0.45 ? "large" : "small");
      spawnTimer = 24 + Math.random() * 16;
    }

    walkerSpawnTimer -= dt;
    if (walkerSpawnTimer <= 0 && roadWalkers.length < 44) {
      spawnRoadWalkers(null);
      walkerSpawnTimer = 1.6 + Math.random() * 1.8;
    }

    hIdx = 0; wIdx = 0; hoIdx = 0; caIdx = 0; ctIdx = 0;

    for (let i = caravans.length - 1; i >= 0; i--) {
      const cv = caravans[i];
      cv.x += cv.dir * cv.speed * dt;
      if (Math.abs(cv.x) > 15000) { cv.x = cv.dir > 0 ? -14000 : 14000; }
      const stepFreq = cv.speed * 0.36;
      for (let u = 0; u < cv.units.length; u++) {
        const item = cv.units[u];
        const t = nowSec * stepFreq + item.phase;
        const unitS = cv.x + cv.dir * item.offsetAlongPath;
        const tr = getSmartRoadTransform(unitS, cv.laneZ + item.sideOffset, cv.dir);
        const y = terrainHeightFn(tr.x, tr.z) + ROAD_SURFACE_Y;
        if (item.kind === "horse") {
          pushHorseInstance(tr.x, y, tr.z, tr.yaw, item.coatHex, t, item.hasRider, item.bodyHex, item.headHex);
        } else if (item.kind === "camel") {
          pushCamelInstance(tr.x, y, tr.z, tr.yaw, item.coatHex, t, item.hasRider, item.bodyHex, item.headHex);
        } else if (item.kind === "cart") {
          item.wheelAngle += (cv.speed * dt) / 3.2;
          pushCartInstance(tr.x, y, tr.z, tr.yaw, item.wheelAngle, t, item.bodyHex, item.headHex);
        } else {
          const s = Math.sin(t * 1.15);
          pushHumanInstance(tr.x, y, tr.z, tr.yaw, item.bodyHex, item.headHex, s * 0.48, -s * 0.28, s * 0.28, Math.abs(Math.sin(t * 2.3)) * 0.12, false);
        }
      }
    }

    for (let w = roadWalkers.length - 1; w >= 0; w--) {
      const rw = roadWalkers[w];
      rw.x += rw.dir * rw.speed * dt;
      if (Math.abs(rw.x) > 14000) { rw.x = rw.dir > 0 ? -13000 : 13000; }
      const tr = getSmartRoadTransform(rw.x, rw.baseZ, rw.dir);
      const y = terrainHeightFn(tr.x, tr.z) + ROAD_SURFACE_Y;
      if (rw.kind === "horse") {
        pushHorseInstance(tr.x, y, tr.z, tr.yaw, rw.coatHex, nowSec * (rw.speed * 0.34) + rw.phase, true, rw.bodyHex, rw.headHex);
      } else if (rw.kind === "camel") {
        pushCamelInstance(tr.x, y, tr.z, tr.yaw, rw.coatHex, nowSec * (rw.speed * 0.34) + rw.phase, true, rw.bodyHex, rw.headHex);
      } else {
        const wt = nowSec * (rw.speed * 0.48) + rw.phase;
        const s = Math.sin(wt);
        pushHumanInstance(tr.x, y, tr.z, tr.yaw, rw.bodyHex, rw.headHex, s * 0.48, -s * 0.28, s * 0.28, Math.abs(Math.sin(wt * 2)) * 0.12, false);
      }
    }

    try { updateVillageResidents(dt, nowSec, camDist); } catch (e) {}

    _tmpObj.position.set(0, -9999, 0);
    _tmpObj.rotation.set(0, 0, 0);
    _tmpObj.scale.set(0, 0, 0);
    _tmpObj.updateMatrix();
    const _zm = _tmpObj.matrix;
    for (let i = hIdx; i < MAX_HUMANS; i++) {
      imHumanBody.setMatrixAt(i, _zm);
      imHumanHead.setMatrixAt(i, _zm);
      imHumanLegL.setMatrixAt(i, _zm);
      imHumanLegR.setMatrixAt(i, _zm);
      imHumanArmL.setMatrixAt(i, _zm);
      imHumanArmR.setMatrixAt(i, _zm);
    }
    for (let i = hoIdx; i < MAX_HORSES; i++) {
      imHorseBody.setMatrixAt(i, _zm);
      imHorseLegA.setMatrixAt(i, _zm);
      imHorseLegB.setMatrixAt(i, _zm);
    }
    for (let i = caIdx; i < MAX_CAMELS; i++) {
      imCamelBody.setMatrixAt(i, _zm);
      imCamelLegA.setMatrixAt(i, _zm);
      imCamelLegB.setMatrixAt(i, _zm);
    }
    for (let i = ctIdx; i < MAX_CARTS; i++) {
      imCartBody.setMatrixAt(i, _zm);
      imCartWheels.setMatrixAt(i, _zm);
    }
    imHumanBody.instanceMatrix.needsUpdate = true;
    if (imHumanBody.instanceColor) imHumanBody.instanceColor.needsUpdate = true;
    imHumanHead.instanceMatrix.needsUpdate = true;
    imHumanLegL.instanceMatrix.needsUpdate = true;
    imHumanLegR.instanceMatrix.needsUpdate = true;
    imHumanArmL.instanceMatrix.needsUpdate = true;
    imHumanArmR.instanceMatrix.needsUpdate = true;
    for (let i = wIdx; i < MAX_RESIDENTS; i++) imWoman.setMatrixAt(i, _zm);
    imWoman.instanceMatrix.needsUpdate = true;
    imHorseBody.instanceMatrix.needsUpdate = true;
    imHorseLegA.instanceMatrix.needsUpdate = true;
    imHorseLegB.instanceMatrix.needsUpdate = true;
    imCamelBody.instanceMatrix.needsUpdate = true;
    imCamelLegA.instanceMatrix.needsUpdate = true;
    imCamelLegB.instanceMatrix.needsUpdate = true;
    imCartBody.instanceMatrix.needsUpdate = true;
    imCartWheels.instanceMatrix.needsUpdate = true;
  }

  return {
    buildAll,
    update,
    refreshNetwork,
    getCaravanPositions,
    builders: { createDetailedHuman, createDetailedHorseWithRider, createDetailedCamel, createWorkerWithCart }
  };
})();
