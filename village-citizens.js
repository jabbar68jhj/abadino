/* =========================================================
   آبادینو | کاروان‌ها، اسب‌ها، شترها + رفت‌وآمد هوشمند و زندگی روزمره مردم در کوچه‌ها (village-citizens.js)
   - حفظ کامل کاروان‌ها، ارابه‌ها، اسب‌سوارها و عابران جاده اصلی با دور زدن میدان مرکزی
   - افزودن getCaravanPositions() برای پخش صوت فضایی هنگام نزدیک شدن دوربین به کاروان‌های در حال حرکت
   - افزودن سیستم هوشمند تردد اهالی داخل کوچه‌ها، میدان مرکزی، مزارع و سازه‌ها (بدون عبور از ساختمان‌ها)
   - تنوع رفتار (قدم زدن، کار در مزرعه، گفت‌وگو در میدان، حرکت دونفره) + زمان‌بندی شبانه‌روز
   ========================================================= */

window.ABADINO_CITIZENS = (() => {
  const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
  const MAX_RESIDENTS = isMobileDevice ? 22 : 40;
  const GRID_SIZE = 36;
  const MAIN_ROAD_HALF_W = 108;
  const ROAD_SURFACE_Y = 2.65;
  const PLAZA_INNER_R = 16 * 36; // 576
  const PLAZA_OUTER_R = 19 * 36; // 684
  const PLAZA_MID_R = (PLAZA_INNER_R + PLAZA_OUTER_R) * 0.5; // 630
  const DETOUR_START_X = PLAZA_OUTER_R + 110; // 794

  let rootGroup = null;
  let residentsGroup = null;
  let caravans = [];
  let roadWalkers = [];
  let residents = [];
  let activeResidentsCount = 0;
  let spawnTimer = 20;
  let walkerSpawnTimer = 1.8;
  let threeRef = null;
  let terrainHeightFn = () => 0;
  let shared = null;
  let cachedHasPlaza = false;
  let plazaCheckTimer = 0;

  let navNodes = [];
  let navAdjacency = [];
  let poiBuckets = { home: [], farm: [], work: [], plaza: [], market: [], mosque: [], civic: [], alley: [] };
  let lastBuildingsSig = "";
  let lastGraphCheckMs = 0;
  let simDayHour = 8.5;
  let cachedRealDayNight = false;
  let lastSettingsCheckMs = 0;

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

  function lpMat(THREE, colorHex, opts = {}) {
    return new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: opts.roughness !== undefined ? opts.roughness : 0.85,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.05,
      flatShading: true,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide
    });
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

  function initSharedAssets(THREE) {
    if (shared) return shared;
    const tunicMats = ["#d8c39c", "#2a5c63", "#94362e", "#c48f35", "#384b73", "#456944", "#784434"].map(c => lpMat(THREE, c, { roughness: 0.88 }));
    const turbanMats = ["#e7dcc5", "#f2ead7", "#d9c298", "#1f5c63", "#9e3428"].map(c => lpMat(THREE, c, { roughness: 0.88 }));
    const skinPairs = [
      { main: lpMat(THREE, "#bd805e", { roughness: 0.82 }), light: lpMat(THREE, "#d99b73", { roughness: 0.82 }) },
      { main: lpMat(THREE, "#c98d69", { roughness: 0.82 }), light: lpMat(THREE, "#e2a782", { roughness: 0.82 }) },
      { main: lpMat(THREE, "#a96e4d", { roughness: 0.82 }), light: lpMat(THREE, "#c48764", { roughness: 0.82 }) }
    ];
    const vestMat = lpMat(THREE, "#765039", { roughness: 0.88 });
    const guardVestMat = lpMat(THREE, "#374151", { roughness: 0.55, metalness: 0.5 });
    const trimMat = lpMat(THREE, "#b58a54", { roughness: 0.85 });
    const trousersMat = lpMat(THREE, "#806044", { roughness: 0.9 });
    const sashMat = lpMat(THREE, "#873f35", { roughness: 0.86 });
    const hairMat = lpMat(THREE, "#34251f", { roughness: 0.94 });
    const bootMat = lpMat(THREE, "#493326", { roughness: 0.86 });
    const metalMat = lpMat(THREE, "#77766f", { roughness: 0.48, metalness: 0.55 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x211b18 });
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf4eadb });
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x30251d, transparent: true, opacity: 0.18, depthWrite: false });
    const leatherMat = lpMat(THREE, 0x5c371c, { roughness: 0.85 });
    const woodMat = lpMat(THREE, 0x784e2a, { roughness: 0.92 });
    const darkWoodMat = lpMat(THREE, 0x4f3219, { roughness: 0.94 });
    const crateMat = lpMat(THREE, 0x9c6e3b, { roughness: 0.92 });
    const crateTrimMat = lpMat(THREE, 0x694520, { roughness: 0.94 });
    const ironMat = lpMat(THREE, 0x333840, { roughness: 0.5, metalness: 0.72 });
    const steelMat = lpMat(THREE, 0xe2e8f0, { roughness: 0.28, metalness: 0.8 });
    const goldTrimMat = lpMat(THREE, 0xeab308, { roughness: 0.35, metalness: 0.7 });
    const guardArmorMat = lpMat(THREE, 0x525c69, { roughness: 0.45, metalness: 0.6 });
    const guardCapeMat = lpMat(THREE, 0x991b1b, { roughness: 0.9, doubleSide: true });
    const sackMat = lpMat(THREE, 0xd4bc8e, { roughness: 0.95 });
    const clayMat = lpMat(THREE, 0xbd683e, { roughness: 0.8 });
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd26a });
    const carpetMats = [0xa82525, 0x1f676e, 0xc48627, 0x752646].map(c => lpMat(THREE, c));

    const horsePalettes = [
      { main: lpMat(THREE, 0x3b3836, { roughness: 0.72 }), mid: lpMat(THREE, 0x2f2d2b, { roughness: 0.75 }), dark: lpMat(THREE, 0x22201e, { roughness: 0.78 }), mane: lpMat(THREE, 0x171615, { roughness: 0.82 }), sock: lpMat(THREE, 0xe2dfd9, { roughness: 0.76 }), hoof: lpMat(THREE, 0x9e9a93, { roughness: 0.68 }) },
      { main: lpMat(THREE, 0xebe8e1, { roughness: 0.72 }), mid: lpMat(THREE, 0xdcd7ce, { roughness: 0.75 }), dark: lpMat(THREE, 0xc7c1b6, { roughness: 0.78 }), mane: lpMat(THREE, 0xd9d4ca, { roughness: 0.82 }), sock: lpMat(THREE, 0xffffff, { roughness: 0.76 }), hoof: lpMat(THREE, 0x4a453f, { roughness: 0.68 }) },
      { main: lpMat(THREE, 0x7a4426, { roughness: 0.72 }), mid: lpMat(THREE, 0x63361d, { roughness: 0.75 }), dark: lpMat(THREE, 0x4b2814, { roughness: 0.78 }), mane: lpMat(THREE, 0x26140b, { roughness: 0.82 }), sock: lpMat(THREE, 0xebe4d8, { roughness: 0.76 }), hoof: lpMat(THREE, 0x36241a, { roughness: 0.68 }) }
    ];
    const camelPalette = { main: lpMat(THREE, 0xcf944d, { roughness: 0.82 }), mid: lpMat(THREE, 0xb67a36, { roughness: 0.84 }), dark: lpMat(THREE, 0x8a5620, { roughness: 0.86 }), light: lpMat(THREE, 0xe2b06f, { roughness: 0.80 }), hoof: lpMat(THREE, 0x3d2412, { roughness: 0.78 }) };

    const horseRumpGeo = buildFacetedProfileGeo(THREE, [[-0.80, 0.16], [-0.52, 0.40], [-0.14, 0.34], [-0.18, -0.22], [-0.56, -0.22], [-0.78, -0.06]], 0.28, 0.08, 0.10);
    const horseMidBackGeo = buildFacetedProfileGeo(THREE, [[-0.18, 0.34], [0.22, 0.31], [0.26, -0.24], [-0.20, -0.23]], 0.30, 0.085, 0.105);
    const horseChestGeo = buildFacetedProfileGeo(THREE, [[0.20, 0.32], [0.56, 0.44], [0.76, 0.12], [0.64, -0.24], [0.22, -0.25]], 0.27, 0.08, 0.10);
    const horseNeckLowerGeo = buildFacetedProfileGeo(THREE, [[-0.16, 0.0], [0.24, -0.10], [0.34, 0.42], [-0.06, 0.42]], 0.15, 0.05, 0.07);
    const horseNeckUpperGeo = buildFacetedProfileGeo(THREE, [[-0.08, 0.38], [0.32, 0.38], [0.46, 0.74], [0.24, 0.90], [0.02, 0.78]], 0.13, 0.045, 0.065);
    const horseManeUpperGeo = buildFacetedProfileGeo(THREE, [[-0.06, 0.42], [0.06, 0.78], [0.28, 0.94], [0.36, 0.88], [0.14, 0.74]], 0.055, 0.022, 0.03);
    const horseManeLowerGeo = buildFacetedProfileGeo(THREE, [[-0.18, 0.20], [-0.08, 0.45], [0.02, 0.45], [-0.08, 0.24]], 0.055, 0.022, 0.03);
    const horseSkullGeo = buildFacetedProfileGeo(THREE, [[-0.10, 0.20], [0.12, 0.24], [0.22, 0.02], [0.14, -0.18], [-0.08, -0.12]], 0.12, 0.04, 0.055);
    const horseMuzzleGeo = buildFacetedProfileGeo(THREE, [[0.18, 0.06], [0.44, -0.16], [0.36, -0.34], [0.12, -0.16]], 0.095, 0.035, 0.045);
    const horseTailTopGeo = buildFacetedProfileGeo(THREE, [[0.0, 0.04], [-0.15, -0.08], [-0.24, -0.44], [-0.12, -0.48], [-0.04, -0.14]], 0.06, 0.025, 0.035);
    const horseTailTipGeo = buildFacetedProfileGeo(THREE, [[-0.23, -0.42], [-0.13, -0.46], [-0.02, -0.94], [-0.19, -0.86]], 0.055, 0.022, 0.032);

    const camelRumpGeo = buildFacetedProfileGeo(THREE, [[-0.84, 0.10], [-0.50, 0.42], [-0.16, 0.46], [-0.20, -0.26], [-0.62, -0.22], [-0.82, -0.08]], 0.30, 0.085, 0.105);
    const camelMidGeo = buildFacetedProfileGeo(THREE, [[-0.22, 0.46], [0.24, 0.34], [0.28, -0.28], [-0.22, -0.26]], 0.32, 0.09, 0.11);
    const camelChestGeo = buildFacetedProfileGeo(THREE, [[0.20, 0.36], [0.58, 0.34], [0.76, 0.02], [0.60, -0.28], [0.22, -0.28]], 0.28, 0.08, 0.10);
    const camelHumpGeo = buildFacetedProfileGeo(THREE, [[-0.46, 0.34], [-0.16, 0.94], [0.06, 0.92], [0.28, 0.32]], 0.22, 0.07, 0.09);
    const camelNeckLowerGeo = buildFacetedProfileGeo(THREE, [[-0.12, -0.08], [0.24, -0.18], [0.48, 0.28], [0.16, 0.40]], 0.16, 0.05, 0.07);
    const camelNeckUpperGeo = buildFacetedProfileGeo(THREE, [[0.14, 0.34], [0.46, 0.24], [0.58, 0.88], [0.36, 0.96], [0.24, 0.72]], 0.13, 0.045, 0.065);
    const camelSkullGeo = buildFacetedProfileGeo(THREE, [[-0.10, 0.18], [0.12, 0.22], [0.22, 0.02], [0.14, -0.14], [-0.08, -0.10]], 0.13, 0.04, 0.055);
    const camelMuzzleGeo = buildFacetedProfileGeo(THREE, [[0.16, 0.08], [0.46, -0.04], [0.42, -0.20], [0.12, -0.14]], 0.105, 0.035, 0.045);
    const camelTailTopGeo = buildFacetedProfileGeo(THREE, [[0.0, 0.02], [-0.10, -0.08], [-0.16, -0.36], [-0.06, -0.38]], 0.045, 0.018, 0.025);
    const camelTailTipGeo = buildFacetedProfileGeo(THREE, [[-0.16, -0.34], [-0.06, -0.36], [-0.02, -0.68], [-0.14, -0.62]], 0.042, 0.016, 0.022);

    shared = {
      sphereGeo: new THREE.SphereGeometry(1, 8, 6),
      sphereHeadGeo: new THREE.SphereGeometry(1, 10, 8),
      mats: {
        tunicMats, turbanMats, skinPairs, vestMat, guardVestMat, trimMat, trousersMat, sashMat, hairMat, bootMat, metalMat,
        eyeMat, eyeWhiteMat, shadowMat, leatherMat, woodMat, darkWoodMat, crateMat, crateTrimMat, ironMat, steelMat,
        goldTrimMat, guardArmorMat, guardCapeMat, sackMat, clayMat, lanternGlowMat, carpetMats, horsePalettes, camelPalette
      },
      geos: {
        shadowCircle: new THREE.CircleGeometry(0.72, 12),
        trouserLeg: new THREE.CylinderGeometry(0.205, 0.155, 1.12, 7),
        ankleWrap: new THREE.CylinderGeometry(0.16, 0.15, 0.18, 7),
        bootSole: new THREE.BoxGeometry(0.35, 0.045, 0.48),
        tunic: new THREE.CylinderGeometry(0.43, 0.59, 1.65, 9, 1, false),
        collar: new THREE.TorusGeometry(0.205, 0.045, 5, 10),
        vestPanel: new THREE.BoxGeometry(0.30, 1.20, 0.105),
        waistBelt: new THREE.TorusGeometry(0.47, 0.075, 5, 12),
        sashTail: new THREE.BoxGeometry(0.20, 0.63, 0.075),
        sleeve: new THREE.CylinderGeometry(0.19, 0.145, 0.66, 7),
        forearm: new THREE.CylinderGeometry(0.12, 0.105, 0.36, 6),
        neck: new THREE.CylinderGeometry(0.17, 0.19, 0.30, 7),
        turbanBand: new THREE.TorusGeometry(0.405, 0.052, 5, 12),
        helmetSpike: new THREE.ConeGeometry(0.08, 0.38, 6),
        cape: new THREE.PlaneGeometry(1.15, 2.2),
        swordBlade: new THREE.BoxGeometry(0.06, 1.75, 0.16),
        swordGuard: new THREE.BoxGeometry(0.10, 0.10, 0.50),
        shield: new THREE.CylinderGeometry(0.68, 0.68, 0.10, 8),
        staff: new THREE.CylinderGeometry(0.05, 0.06, 3.8, 5),
        horseRumpGeo, horseMidBackGeo, horseChestGeo, horseNeckLowerGeo, horseNeckUpperGeo,
        horseManeUpperGeo, horseManeLowerGeo, horseSkullGeo, horseMuzzleGeo, horseTailTopGeo, horseTailTipGeo,
        horseThigh: new THREE.CylinderGeometry(0.13, 0.072, 0.34, 5),
        horseGaskin: new THREE.CylinderGeometry(0.082, 0.056, 0.28, 5),
        horseCannon: new THREE.CylinderGeometry(0.056, 0.044, 0.28, 5),
        horseSock: new THREE.CylinderGeometry(0.052, 0.068, 0.15, 5),
        horseHoof: new THREE.CylinderGeometry(0.066, 0.088, 0.10, 5),
        horseEar: new THREE.ConeGeometry(0.045, 0.22, 4),
        camelRumpGeo, camelMidGeo, camelChestGeo, camelHumpGeo, camelNeckLowerGeo, camelNeckUpperGeo,
        camelSkullGeo, camelMuzzleGeo, camelTailTopGeo, camelTailTipGeo,
        camelThigh: new THREE.CylinderGeometry(0.125, 0.075, 0.42, 5),
        camelGaskin: new THREE.CylinderGeometry(0.078, 0.052, 0.38, 5),
        camelCannon: new THREE.CylinderGeometry(0.052, 0.044, 0.36, 5),
        camelHoof: new THREE.CylinderGeometry(0.075, 0.125, 0.10, 5),
        camelEar: new THREE.ConeGeometry(0.04, 0.16, 4),
        cartBed: new THREE.BoxGeometry(8.8, 0.65, 14.2),
        cartSideRail: new THREE.BoxGeometry(0.42, 2.2, 14.2),
        cartFrontRail: new THREE.BoxGeometry(8.8, 2.2, 0.42),
        cartHandle: new THREE.CylinderGeometry(0.26, 0.3, 8.8, 5),
        wheelRim: new THREE.TorusGeometry(3.1, 0.34, 6, 12),
        wheelIron: new THREE.TorusGeometry(3.38, 0.12, 5, 12),
        wheelHub: new THREE.CylinderGeometry(0.68, 0.68, 0.92, 6),
        wheelSpoke: new THREE.CylinderGeometry(0.13, 0.13, 6.0, 4),
        crate: new THREE.BoxGeometry(2.6, 2.3, 2.6),
        crateSmall: new THREE.BoxGeometry(1.9, 1.7, 2.2),
        carpetRoll: new THREE.CylinderGeometry(0.76, 0.76, 5.8, 7),
        saddle: new THREE.BoxGeometry(3.3, 0.85, 3.7),
        cargoPack: new THREE.BoxGeometry(2.2, 3.1, 4.5),
        lantern: new THREE.CylinderGeometry(0.42, 0.36, 1.05, 5)
      }
    };
    return shared;
  }

  function addEllipsoid(THREE, parent, x, y, z, sx, sy, sz, material, useHeadGeo = false, rz = 0) {
    const s = initSharedAssets(THREE);
    const mesh = new THREE.Mesh(useHeadGeo ? s.sphereHeadGeo : s.sphereGeo, material);
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
    if (rz) mesh.rotation.z = rz;
    mesh.castShadow = true; parent.add(mesh); return mesh;
  }

  function addShared(geometry, material, parent, x, y, z, rx = 0, ry = 0, rz = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true; parent.add(mesh); return mesh;
  }

  function createDetailedHuman(THREE, role = "merchant") {
    const { mats, geos } = initSharedAssets(THREE);
    const skinPair = mats.skinPairs[Math.floor(Math.random() * mats.skinPairs.length)];
    const skin = skinPair.main, skinLight = skinPair.light;
    const tunicMat = role === "guard" ? mats.guardArmorMat : mats.tunicMats[Math.floor(Math.random() * mats.tunicMats.length)];
    const vestMat = role === "guard" ? mats.guardVestMat : mats.vestMat;
    const trimMat = role === "guard" ? mats.goldTrimMat : mats.trimMat;
    const turbanMat = mats.turbanMats[Math.floor(Math.random() * mats.turbanMats.length)];

    const root = new THREE.Group(); root.scale.setScalar(3.2);
    const shadow = new THREE.Mesh(geos.shadowCircle, mats.shadowMat);
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.025; shadow.scale.set(1, 0.56, 1); root.add(shadow);

    const bodyGroup = new THREE.Group(); bodyGroup.position.y = -1.14; root.add(bodyGroup);
    const hips = new THREE.Group(); hips.position.set(0, 2.55, 0); bodyGroup.add(hips);
    const legPivots = [];
    [-1, 1].forEach(side => {
      const pivot = new THREE.Group(); pivot.position.set(side * 0.27, 0, 0); hips.add(pivot); legPivots.push(pivot);
      addShared(geos.trouserLeg, mats.trousersMat, pivot, 0, -0.56, 0);
      addShared(geos.ankleWrap, trimMat, pivot, 0, -1.11, 0);
      const foot = new THREE.Group(); foot.position.set(0, -1.22, 0.12); pivot.add(foot);
      addEllipsoid(THREE, foot, 0, -0.06, 0.12, 0.19, 0.14, 0.34, mats.bootMat);
      addShared(geos.bootSole, trimMat, foot, 0, -0.17, 0.17);
    });

    const torso = new THREE.Group(); torso.position.y = 3.25; bodyGroup.add(torso);
    const tunic = addShared(geos.tunic, tunicMat, torso, 0, 0.05, 0); tunic.scale.z = 0.78;
    addEllipsoid(THREE, torso, 0, 0.77, 0, 0.55, 0.32, 0.43, tunicMat);
    addShared(geos.collar, trimMat, torso, 0, 0.91, 0, Math.PI / 2, 0, 0);
    addShared(geos.vestPanel, vestMat, torso, -0.235, 0.22, 0.405, 0, 0, -0.035);
    addShared(geos.vestPanel, vestMat, torso, 0.235, 0.22, 0.405, 0, 0, 0.035);
    const belt = addShared(geos.waistBelt, mats.sashMat, torso, 0, -0.46, 0, Math.PI / 2, 0, 0); belt.scale.set(1, 0.78, 1);
    addShared(geos.sashTail, mats.sashMat, torso, 0.31, -0.83, 0.48, 0, 0, -0.17);
    if (role === "guard") addShared(geos.cape, mats.guardCapeMat, torso, 0, -0.15, -0.48, 0.14, 0, 0);

    const armPivots = [];
    [-1, 1].forEach(side => {
      const shoulder = new THREE.Group(); shoulder.position.set(side * 0.52, 0.70, 0); torso.add(shoulder); armPivots.push(shoulder);
      addEllipsoid(THREE, shoulder, 0, 0, 0, 0.22, 0.25, 0.22, vestMat);
      addShared(geos.sleeve, tunicMat, shoulder, side * 0.04, -0.40, 0.008, 0, 0, side * 0.12);
      addShared(geos.forearm, skin, shoulder, side * 0.09, -0.93, 0.058, 0.24, 0, 0);
      addEllipsoid(THREE, shoulder, side * 0.10, -1.16, 0.12, 0.115, 0.14, 0.105, skinLight);
    });

    addShared(geos.neck, skin, bodyGroup, 0, 4.25, 0);
    const headPivot = new THREE.Group(); headPivot.position.set(0, 4.86, 0.015); bodyGroup.add(headPivot);
    addEllipsoid(THREE, headPivot, 0, 0, 0, 0.43, 0.53, 0.39, skinLight, true);
    if (!isMobileDevice) {
      [-1, 1].forEach(side => {
        addEllipsoid(THREE, headPivot, side * 0.17, 0.085, 0.333, 0.095, 0.078, 0.035, mats.eyeWhiteMat);
        addEllipsoid(THREE, headPivot, side * 0.17, 0.083, 0.365, 0.040, 0.052, 0.022, mats.eyeMat);
      });
    }
    addEllipsoid(THREE, headPivot, 0, -0.39, 0.20, 0.30, 0.26, 0.25, mats.hairMat);

    if (!isMobileDevice) {
      if (role === "guard") {
        addEllipsoid(THREE, headPivot, 0, 0.32, 0, 0.48, 0.36, 0.44, mats.steelMat, true);
        addShared(geos.helmetSpike, mats.goldTrimMat, headPivot, 0, 0.80, 0);
      } else {
        addEllipsoid(THREE, headPivot, 0, 0.48, -0.015, 0.49, 0.25, 0.43, turbanMat, true);
        addShared(geos.turbanBand, trimMat, headPivot, 0, 0.49, 0, Math.PI / 2, 0, 0);
      }
    } else {
      addEllipsoid(THREE, headPivot, 0, 0.46, -0.015, 0.47, 0.24, 0.42, role === "guard" ? mats.steelMat : turbanMat, true);
    }

    const [leftArm, rightArm] = armPivots, [leftLeg, rightLeg] = legPivots;
    if (role === "guard") {
      const swordGroup = new THREE.Group(); swordGroup.position.set(0.10, -1.16, 0.18); swordGroup.rotation.x = 0.92;
      addShared(geos.swordBlade, mats.steelMat, swordGroup, 0, 0.85, 0);
      addShared(geos.swordGuard, mats.goldTrimMat, swordGroup, 0, 0, 0);
      rightArm.add(swordGroup);
      addShared(geos.shield, mats.guardArmorMat, leftArm, -0.24, -0.95, 0.18, 0, 0, Math.PI * 0.5);
    } else if (role === "merchant") {
      addShared(geos.staff, mats.woodMat, rightArm, 0.10, -0.65, 0.22, 0.12, 0, 0);
    } else if (role === "worker") {
      leftArm.rotation.x = 0.55; rightArm.rotation.x = 0.55;
    } else if (role === "rider") {
      leftLeg.rotation.x = -0.95; leftLeg.rotation.z = -0.42;
      rightLeg.rotation.x = -0.95; rightLeg.rotation.z = 0.42;
      leftArm.rotation.x = -0.75; rightArm.rotation.x = -0.75;
      shadow.visible = false;
    }
    return { mesh: root, bodyPivot: torso, baseTorsoY: 3.25, head: headPivot, leftLeg, rightLeg, leftArm, rightArm, isWalking: true, role };
  }

  function createDetailedHorseWithRider(THREE, hasRider = true, isGuardRider = false) {
    const { mats, geos } = initSharedAssets(THREE);
    const pal = mats.horsePalettes[Math.floor(Math.random() * mats.horsePalettes.length)];
    const root = new THREE.Group(), horse = new THREE.Group(), S = 7.4;
    horse.scale.setScalar(S); horse.position.y = 0.04 * S; root.add(horse);

    addShared(geos.horseRumpGeo, pal.main, horse, 0, 1.32, 0);
    addShared(geos.horseMidBackGeo, pal.mid, horse, 0, 1.32, 0);
    addShared(geos.horseChestGeo, pal.main, horse, 0, 1.32, 0);

    const neck = new THREE.Group(); neck.position.set(0, 1.48, 0.46); horse.add(neck);
    addShared(geos.horseNeckLowerGeo, pal.main, neck, 0, 0, 0);
    addShared(geos.horseNeckUpperGeo, pal.mid, neck, 0, 0, 0);
    addShared(geos.horseManeLowerGeo, pal.mane, neck, 0, 0, 0);
    addShared(geos.horseManeUpperGeo, pal.mane, neck, 0, 0, 0);

    const head = new THREE.Group(); head.position.set(0, 0.78, 0.34); neck.add(head);
    addShared(geos.horseSkullGeo, pal.mid, head, 0, 0, 0);
    addShared(geos.horseMuzzleGeo, pal.dark, head, 0, 0, 0);
    addShared(geos.horseEar, pal.dark, head, 0.075, 0.28, -0.02, -0.18, 0, -0.14);
    addShared(geos.horseEar, pal.dark, head, -0.075, 0.28, -0.02, -0.18, 0, 0.14);

    const blanket = new THREE.Mesh(geos.saddle, mats.carpetMats[Math.floor(Math.random() * mats.carpetMats.length)]);
    blanket.scale.set(0.18, 0.08, 0.24); blanket.position.set(0, 1.66, -0.02);
    const saddle = new THREE.Mesh(geos.saddle, mats.leatherMat);
    saddle.scale.set(0.16, 0.10, 0.19); saddle.position.set(0, 1.72, -0.02);
    horse.add(blanket, saddle);

    const legs = [];
    [[0.16, 1.14, 0.48], [-0.16, 1.14, 0.48], [0.16, 1.14, -0.52], [-0.16, 1.14, -0.52]].forEach((p, i) => {
      const hipPivot = new THREE.Group(); hipPivot.position.set(p[0], p[1], p[2]); horse.add(hipPivot);
      addShared(geos.horseThigh, i < 2 ? pal.main : pal.mid, hipPivot, 0, -0.17, 0);
      const kneePivot = new THREE.Group(); kneePivot.position.set(0, -0.34, 0); hipPivot.add(kneePivot);
      addShared(geos.horseGaskin, pal.mid, kneePivot, 0, -0.14, 0);
      const anklePivot = new THREE.Group(); anklePivot.position.set(0, -0.28, 0); kneePivot.add(anklePivot);
      addShared(geos.horseCannon, pal.dark, anklePivot, 0, -0.14, 0);
      addShared(geos.horseSock, pal.sock, anklePivot, 0, -0.32, 0);
      addShared(geos.horseHoof, pal.hoof, anklePivot, 0, -0.43, 0.015);
      legs.push({ hipPivot, kneePivot, anklePivot, phase: (i === 0 || i === 3) ? 0 : Math.PI });
    });

    const tail = new THREE.Group(); tail.position.set(0, 1.56, -0.78); horse.add(tail);
    addShared(geos.horseTailTopGeo, pal.mane, tail, 0, 0, 0);
    const tailTip = new THREE.Group(); tailTip.position.set(0, -0.44, -0.18); tail.add(tailTip);
    addShared(geos.horseTailTipGeo, pal.mane, tailTip, 0, 0.44, 0.18);

    if (hasRider) {
      const rider = createDetailedHuman(THREE, isGuardRider ? "guard" : "rider");
      rider.mesh.position.set(0, 7.8, -0.1);
      root.add(rider.mesh);
    }
    return { mesh: root, bodyPivot: horse, baseY: 0.04 * S, neck, head, tail, tailTip, legs, type: "horse" };
  }

  function createDetailedCamel(THREE, hasRider = true, hasCargo = true) {
    const { mats, geos } = initSharedAssets(THREE);
    const pal = mats.camelPalette;
    const root = new THREE.Group(), camel = new THREE.Group(), S = 7.8;
    camel.scale.setScalar(S); camel.position.y = 0.06 * S; root.add(camel);

    addShared(geos.camelRumpGeo, pal.main, camel, 0, 1.48, 0);
    addShared(geos.camelMidGeo, pal.mid, camel, 0, 1.48, 0);
    addShared(geos.camelChestGeo, pal.light, camel, 0, 1.48, 0);
    addShared(geos.camelHumpGeo, pal.dark, camel, 0, 1.48, 0);

    const neck = new THREE.Group(); neck.position.set(0, 1.50, 0.56); camel.add(neck);
    addShared(geos.camelNeckLowerGeo, pal.main, neck, 0, 0, 0);
    addShared(geos.camelNeckUpperGeo, pal.light, neck, 0, 0, 0);

    const head = new THREE.Group(); head.position.set(0, 0.88, 0.44); neck.add(head);
    addShared(geos.camelSkullGeo, pal.mid, head, 0, 0, 0);
    addShared(geos.camelMuzzleGeo, pal.light, head, 0, 0, 0);
    addShared(geos.camelEar, pal.dark, head, 0.08, 0.24, -0.02, -0.12, 0, -0.20);
    addShared(geos.camelEar, pal.dark, head, -0.08, 0.24, -0.02, -0.12, 0, 0.20);

    const carpet = new THREE.Mesh(geos.saddle, mats.carpetMats[Math.floor(Math.random() * mats.carpetMats.length)]);
    carpet.scale.set(0.24, 0.10, 0.30); carpet.position.set(0, 2.02, -0.06); camel.add(carpet);

    if (hasCargo) {
      [-0.44, 0.44].forEach(sideX => {
        const pack = new THREE.Mesh(geos.cargoPack, mats.sackMat); pack.scale.set(0.15, 0.15, 0.15); pack.position.set(sideX, 1.78, -0.08); camel.add(pack);
        const roll = new THREE.Mesh(geos.carpetRoll, mats.carpetMats[Math.floor(Math.random() * mats.carpetMats.length)]); roll.rotation.x = Math.PI * 0.5; roll.scale.set(0.14, 0.13, 0.14); roll.position.set(sideX * 0.9, 2.06, -0.08); camel.add(roll);
      });
      const lantern = new THREE.Mesh(geos.lantern, mats.lanternGlowMat); lantern.scale.setScalar(0.15); lantern.position.set(0, 1.38, 0.86); camel.add(lantern);
    }

    const legs = [];
    [[0.20, 1.24, 0.48], [-0.20, 1.24, 0.48], [0.20, 1.24, -0.52], [-0.20, 1.24, -0.52]].forEach((p, i) => {
      const hipPivot = new THREE.Group(); hipPivot.position.set(p[0], p[1], p[2]); camel.add(hipPivot);
      addShared(geos.camelThigh, i < 2 ? pal.main : pal.mid, hipPivot, 0, -0.21, 0);
      const kneePivot = new THREE.Group(); kneePivot.position.set(0, -0.42, 0); hipPivot.add(kneePivot);
      addShared(geos.camelGaskin, pal.light, kneePivot, 0, -0.19, 0);
      const anklePivot = new THREE.Group(); anklePivot.position.set(0, -0.38, 0); kneePivot.add(anklePivot);
      addShared(geos.camelCannon, pal.mid, anklePivot, 0, -0.18, 0);
      addShared(geos.camelHoof, pal.hoof, anklePivot, 0, -0.39, 0.02);
      legs.push({ hipPivot, kneePivot, anklePivot, phase: (i === 0 || i === 3) ? 0 : Math.PI });
    });

    const tail = new THREE.Group(); tail.position.set(0, 1.56, -0.82); camel.add(tail);
    addShared(geos.camelTailTopGeo, pal.dark, tail, 0, 0, 0);
    const tailTip = new THREE.Group(); tailTip.position.set(0, -0.36, -0.14); tail.add(tailTip);
    addShared(geos.camelTailTipGeo, pal.hoof, tailTip, 0, 0.36, 0.14);

    if (hasRider) {
      const rider = createDetailedHuman(THREE, "rider");
      rider.mesh.position.set(0, 11.4, -0.06);
      root.add(rider.mesh);
    }
    return { mesh: root, bodyPivot: camel, baseY: 0.06 * S, neck, head, tail, tailTip, legs, type: "camel" };
  }

  function createWorkerWithCart(THREE) {
    const { mats, geos } = initSharedAssets(THREE);
    const group = new THREE.Group();
    const worker = createDetailedHuman(THREE, "worker"); worker.mesh.position.set(0, 0, 11.8); group.add(worker.mesh);

    const cart = new THREE.Group(); cart.position.set(0, 3.85, 0);
    const bed = new THREE.Mesh(geos.cartBed, mats.woodMat); bed.castShadow = true; cart.add(bed);
    [-4.3, 4.3].forEach(sx => { const rail = new THREE.Mesh(geos.cartSideRail, mats.darkWoodMat); rail.position.set(sx, 1.35, 0); cart.add(rail); });
    [-7.0, 7.0].forEach(sz => { const rail = new THREE.Mesh(geos.cartFrontRail, mats.darkWoodMat); rail.position.set(0, 1.35, sz); cart.add(rail); });
    [-2.1, 2.1].forEach(hx => { const handle = new THREE.Mesh(geos.cartHandle, mats.darkWoodMat); handle.rotation.x = Math.PI * 0.5; handle.position.set(hx, 1.45, 9.6); cart.add(handle); });

    const crate1 = new THREE.Mesh(geos.crate, mats.crateMat); crate1.position.set(-2.1, 1.5, -4.2); crate1.castShadow = true;
    const crate2 = new THREE.Mesh(geos.crateSmall, mats.crateTrimMat); crate2.position.set(-1.9, 3.4, -4.1); crate2.rotation.y = 0.25; crate2.castShadow = true;
    const crate3 = new THREE.Mesh(geos.crate, mats.crateMat); crate3.position.set(2.0, 1.5, -4.0); crate3.castShadow = true;
    cart.add(crate1, crate2, crate3);

    const wheels = [];
    [-4.9, 4.9].forEach(wx => {
      const wGroup = new THREE.Group(); wGroup.position.set(wx, -0.35, -0.4);
      const rim = new THREE.Mesh(geos.wheelRim, mats.darkWoodMat); rim.rotation.y = Math.PI * 0.5;
      const iron = new THREE.Mesh(geos.wheelIron, mats.ironMat); iron.rotation.y = Math.PI * 0.5;
      const hub = new THREE.Mesh(geos.wheelHub, mats.steelMat); hub.rotation.z = Math.PI * 0.5;
      wGroup.add(rim, iron, hub);
      for (let sp = 0; sp < 4; sp++) { const spoke = new THREE.Mesh(geos.wheelSpoke, mats.woodMat); spoke.rotation.x = (sp / 4) * Math.PI; wGroup.add(spoke); }
      cart.add(wGroup); wheels.push(wGroup);
    });

    group.add(cart); group.scale.setScalar(1.12);
    return { mesh: group, worker, wheels, type: "cart" };
  }

  function animateJointedAnimal(obj, t) {
    if (obj.bodyPivot) obj.bodyPivot.position.y = (obj.baseY || 0) + Math.abs(Math.sin(t)) * 0.22;
    if (obj.legs) {
      for (let l = 0; l < obj.legs.length; l++) {
        const item = obj.legs[l];
        item.hipPivot.rotation.x = Math.sin(t + item.phase) * 0.34;
        item.kneePivot.rotation.x = Math.max(0, Math.sin(t + item.phase)) * 0.42;
        if (item.anklePivot) item.anklePivot.rotation.x = -Math.max(0, Math.sin(t + item.phase + 0.5)) * 0.22;
      }
    }
    if (obj.tail) obj.tail.rotation.z = Math.sin(t * 0.7) * 0.16;
    if (obj.tailTip) obj.tailTip.rotation.x = Math.sin(t * 1.1) * 0.14;
    if (obj.neck) obj.neck.rotation.x = Math.sin(t) * 0.05;
  }

  function animateHumanWalk(h, t) {
    if (!h.isWalking) return;
    const s = Math.sin(t);
    h.leftLeg.rotation.x = s * 0.48; h.rightLeg.rotation.x = -s * 0.48;
    h.leftArm.rotation.x = -s * 0.28; h.rightArm.rotation.x = s * 0.28;
    h.bodyPivot.position.y = (h.baseTorsoY || 3.25) + Math.abs(Math.sin(t * 2)) * 0.035;
    h.bodyPivot.rotation.z = Math.sin(t * 0.5) * 0.018;
    if (h.head) h.head.rotation.z = Math.sin(t * 0.5) * 0.018;
  }

  function spawnCaravan(THREE, startX, dir = 1, size = "large") {
    const laneZ = dir < 0 ? -52 : 52;
    const units = [];
    let offsetAlongPath = 0;
    const addUnit = (unitObj, sideOffset = 0, gap = 30) => {
      rootGroup.add(unitObj.mesh);
      units.push({ obj: unitObj, sideOffset, offsetAlongPath, phase: Math.random() * 10 });
      offsetAlongPath -= gap;
    };
    addUnit(createDetailedHorseWithRider(THREE, true, true), 0, 30);
    const camelCount = size === "large" ? 4 : 2;
    for (let i = 0; i < camelCount; i++) addUnit(createDetailedCamel(THREE, i % 2 === 0, true), i % 2 === 0 ? -8 : 8, 34);
    const cartCount = size === "large" ? 3 : 2;
    for (let c = 0; c < cartCount; c++) addUnit(createWorkerWithCart(THREE), c % 2 === 0 ? -10 : 10, 36);
    addUnit(createDetailedHuman(THREE, "merchant"), 12, 20);
    addUnit(createDetailedHuman(THREE, "guard"), -12, 22);
    if (size === "large") addUnit(createDetailedHorseWithRider(THREE, true, false), 10, 30);
    caravans.push({ units, x: startX, laneZ, dir, speed: size === "large" ? 16 : 20 });
  }

  function spawnRoadWalkers(THREE, initialX = null) {
    const dir = Math.random() > 0.5 ? 1 : -1;
    const isMounted = Math.random() < 0.28;
    const count = isMounted ? 1 : (Math.random() > 0.45 ? 2 : 1);
    const baseSpeed = isMounted ? (20 + Math.random() * 6) : (12 + Math.random() * 4);
    const startX = initialX !== null ? initialX : (dir > 0 ? -46000 : 46000);
    const baseZ = (dir < 0 ? -84 : 84) + (Math.random() - 0.5) * 12;
    for (let i = 0; i < count; i++) {
      let entity, kind = "human";
      if (isMounted) {
        if (Math.random() < 0.72) { entity = createDetailedHorseWithRider(THREE, true, Math.random() < 0.35); kind = "horse"; }
        else { entity = createDetailedCamel(THREE, true, false); kind = "camel"; }
      } else {
        const role = Math.random() > 0.72 ? "guard" : (Math.random() > 0.45 ? "merchant" : "worker");
        entity = createDetailedHuman(THREE, role);
      }
      const wx = startX - dir * i * 11 + (Math.random() - 0.5) * 3;
      const wz = Math.max(-95, Math.min(95, baseZ + (Math.random() - 0.5) * 6));
      rootGroup.add(entity.mesh);
      roadWalkers.push({ entity, kind, x: wx, baseZ: wz, dir, speed: baseSpeed * (0.95 + Math.random() * 0.1), phase: Math.random() * Math.PI * 2 });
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

      // مردم عادی فقط از مسیر حلقوی دور میدان مرکزی تردد می‌کنند و از وسط میدان رد نمی‌شوند
      for (let i = 0; i < RING_COUNT; i += 2) {
        poiBuckets.plaza.push(ringNodes[i]);
      }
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
        if (n.kind === "plaza_inner" || n.kind === "plaza_hub") continue;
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
    if (!threeRef || !residentsGroup) return;
    if (!navNodes.length) {
      for (const c of residents) c.entity.mesh.visible = false;
      activeResidentsCount = 0;
      return;
    }
    const totalTarget = calculateDesiredResidentCount();
    const desiredVisible = phase === "night" ? Math.max(2, Math.round(totalTarget * 0.28)) : totalTarget;

    while (residents.length < totalTarget) {
      const idx = residents.length;
      const role = idx % 3 === 0 ? "worker" : (idx % 5 === 0 ? "guard" : "merchant");
      const entity = createDetailedHuman(threeRef, role);
      residentsGroup.add(entity.mesh);

      const hPick = pickRandomFrom(poiBuckets.home);
      const pPick = pickRandomFrom(poiBuckets.plaza);
      const startNodeIdx = hPick >= 0 ? hPick : (pPick >= 0 ? pPick : (idx % navNodes.length));
      const startNode = navNodes[startNodeIdx] || { x: 0, z: 0 };

      const cit = {
        id: idx, role, entity,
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
      };
      entity.mesh.position.set(cit.x, terrainHeightFn(cit.x, cit.z) + ROAD_SURFACE_Y, cit.z);
      residents.push(cit);
    }

    activeResidentsCount = desiredVisible;
    for (let i = 0; i < residents.length; i++) {
      const c = residents[i];
      if (i >= activeResidentsCount) {
        c.entity.mesh.visible = false;
        c.state = "inside_home";
      } else if (c.state === "inside_home") {
        c.state = "idle";
        c.stateTimer = 0.5 + Math.random() * 1.5;
        c.entity.mesh.visible = true;
      }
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

  let _navGraphDirty = true;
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

  function refreshNetwork() {
    _navGraphDirty = true;
  }

  function updateVillageResidents(dt, nowSec, camDist) {
    if (!residentsGroup || !threeRef) return;
    if (camDist > 3500) {
      if (residentsGroup.visible) residentsGroup.visible = false;
      return;
    }
    if (!residentsGroup.visible) residentsGroup.visible = true;

    checkAndRefreshGraphIfNeeded();
    const phase = getDayPhase(getCurrentHour(dt));
    syncResidentPool(phase);
    if (!navNodes.length || activeResidentsCount <= 0) return;

    for (let i = 0; i < activeResidentsCount; i++) {
      const c = residents[i];
      if (!c) continue;
      c.entity.mesh.visible = true;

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
            animateHumanWalk(c.entity, c.walkPhase);
            if (cachedHasPlaza) {
        const distP = Math.hypot(c.x, c.z);
        if (distP < PLAZA_INNER_R + 18) {
          const angP = distP > 1 ? Math.atan2(c.z, c.x) : (c.id * 0.7);
          c.x = Math.cos(angP) * PLAZA_MID_R;
          c.z = Math.sin(angP) * PLAZA_MID_R;
        }
      }
      c.entity.mesh.position.set(c.x, terrainHeightFn(c.x, c.z) + ROAD_SURFACE_Y, c.z);
            c.entity.mesh.rotation.y = c.rotY;
            c.currentNodeIdx = leader.currentNodeIdx;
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
            c.entity.leftLeg.rotation.x = 0; c.entity.rightLeg.rotation.x = 0;
            c.entity.leftArm.rotation.x = 0; c.entity.rightArm.rotation.x = 0;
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
          animateHumanWalk(c.entity, c.walkPhase);
        }
      } else if (c.state === "chatting") {
        c.stateTimer -= dt;
        const partner = c.chatPartnerIdx >= 0 ? residents[c.chatPartnerIdx] : null;
        if (partner) c.rotY = Math.atan2(partner.x - c.x, partner.z - c.z);
        c.entity.rightArm.rotation.x = -0.3 + Math.sin(nowSec * 4.2 + c.id) * 0.25;
        if (c.stateTimer <= 0) assignNewResidentTask(c, phase);
      } else if (c.state === "working") {
        c.stateTimer -= dt;
        c.entity.rightArm.rotation.x = -0.45 + Math.sin(nowSec * 5.5 + c.id) * 0.45;
        c.entity.leftArm.rotation.x = -0.45 - Math.sin(nowSec * 5.5 + c.id) * 0.35;
        if (c.stateTimer <= 0) assignNewResidentTask(c, phase);
      } else {
        c.stateTimer -= dt;
        if (c.stateTimer <= 0) assignNewResidentTask(c, phase);
      }

      c.entity.mesh.position.set(c.x, terrainHeightFn(c.x, c.z) + ROAD_SURFACE_Y, c.z);
      c.entity.mesh.rotation.y = c.rotY;
    }
  }

  function buildAll(THREE, opts = {}) {
    threeRef = THREE;
    const { scene, getTerrainHeight } = opts;
    if (typeof getTerrainHeight === "function") terrainHeightFn = getTerrainHeight;
    cachedHasPlaza = checkHasCentralPlaza();

    if (rootGroup && scene) scene.remove(rootGroup);
    if (residentsGroup && scene) scene.remove(residentsGroup);
    rootGroup = new THREE.Group();
    residentsGroup = new THREE.Group();
    scene.add(rootGroup, residentsGroup);
    caravans = [];
    roadWalkers = [];
    residents = [];
    activeResidentsCount = 0;

    spawnCaravan(THREE, -2400, 1, "large");
    spawnCaravan(THREE, 2400, -1, "large");
    spawnCaravan(THREE, -9500, 1, "small");
    spawnCaravan(THREE, 9500, -1, "small");
    spawnTimer = 20;

    for (let k = 0; k < 24; k++) spawnRoadWalkers(THREE, (Math.random() - 0.5) * 76000);
    walkerSpawnTimer = 1.8;

    refreshNetwork();
  }

  function update(dt, nowSec, opts = {}) {
    if (!rootGroup || !threeRef) return;
    const { camDist = 5000 } = opts;
    rootGroup.visible = camDist < (isMobileDevice ? 7500 : 14000);
    if (rootGroup.visible) {
      plazaCheckTimer -= dt;
      if (plazaCheckTimer <= 0) {
        cachedHasPlaza = checkHasCentralPlaza();
        plazaCheckTimer = 1.5;
      }

      spawnTimer -= dt;
      if (spawnTimer <= 0 && caravans.length < 6) {
        const dir = Math.random() > 0.5 ? 1 : -1;
        spawnCaravan(threeRef, dir > 0 ? -48000 : 48000, dir, Math.random() > 0.45 ? "large" : "small");
        spawnTimer = 24 + Math.random() * 16;
      }

      walkerSpawnTimer -= dt;
      if (walkerSpawnTimer <= 0 && roadWalkers.length < 44) {
        spawnRoadWalkers(threeRef, null);
        walkerSpawnTimer = 1.6 + Math.random() * 1.8;
      }

      for (let i = caravans.length - 1; i >= 0; i--) {
        const cv = caravans[i];
        cv.x += cv.dir * cv.speed * dt;
        if (Math.abs(cv.x) > 52000) {
          cv.units.forEach(u => rootGroup.remove(u.obj.mesh));
          caravans.splice(i, 1);
          continue;
        }
        const stepFreq = cv.speed * 0.36;
        for (let u = 0; u < cv.units.length; u++) {
          const item = cv.units[u], obj = item.obj;
          const t = nowSec * stepFreq + item.phase;
          const unitX = cv.x + cv.dir * item.offsetAlongPath;
          const tr = getSmartRoadTransform(unitX, cv.laneZ + item.sideOffset, cv.dir);
          obj.mesh.position.set(unitX, terrainHeightFn(unitX, tr.z) + ROAD_SURFACE_Y, tr.z);
          obj.mesh.rotation.y = tr.yaw;
          if (obj.type === "horse" || obj.type === "camel") animateJointedAnimal(obj, t);
          else if (obj.type === "cart") {
            if (obj.wheels) for (let w = 0; w < obj.wheels.length; w++) obj.wheels[w].rotation.x += (cv.speed * dt) / 3.2;
            if (obj.worker) animateHumanWalk(obj.worker, t * 1.15);
          } else if (obj.leftLeg && obj.rightLeg) {
            animateHumanWalk(obj, t * 1.15);
          }
        }
      }

      for (let w = roadWalkers.length - 1; w >= 0; w--) {
        const rw = roadWalkers[w];
        rw.x += rw.dir * rw.speed * dt;
        const tr = getSmartRoadTransform(rw.x, rw.baseZ, rw.dir);
        rw.entity.mesh.position.set(rw.x, terrainHeightFn(rw.x, tr.z) + ROAD_SURFACE_Y, tr.z);
        rw.entity.mesh.rotation.y = tr.yaw;
        if (rw.kind === "horse" || rw.kind === "camel") animateJointedAnimal(rw.entity, nowSec * (rw.speed * 0.34) + rw.phase);
        else animateHumanWalk(rw.entity, nowSec * (rw.speed * 0.48) + rw.phase);
        if (Math.abs(rw.x) > 51500) {
          rootGroup.remove(rw.entity.mesh);
          roadWalkers.splice(w, 1);
        }
      }
    }

    try { updateVillageResidents(dt, nowSec, camDist); } catch (e) {}
  }

  return {
    buildAll,
    update,
    refreshNetwork,
    getCaravanPositions,
    builders: { createDetailedHuman, createDetailedHorseWithRider, createDetailedCamel, createWorkerWithCart }
  };
})();
