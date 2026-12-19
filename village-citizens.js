/* =========================================================
   آبادینو | سیستم هوشمند رفت‌وآمد و زندگی روزمره مردم آبادی (village-citizens.js)
   - مسیریابی واقعی روی تمام کوچه‌ها، جاده اصلی، میدان مرکزی و راه‌های مزرعه (بدون عبور از ساختمان‌ها)
   - رفتارهای متنوع: قدم زدن، رفتن به مزرعه و محل کار، گفت‌وگو در میدان مرکزی و حرکت دونفره
   - زمان‌بندی شبانه‌روز: پویایی مزارع در صبح، شلوغی میدان در روز و خلوتی شب
   - بهینه‌سازی کامل برای موبایل با اشتراک‌گذاری هندسه‌ها و متریال‌ها + حذف رندر در زوم دور
   ========================================================= */

window.ABADINO_CITIZENS = (() => {
  const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
  const MAX_CITIZENS = isMobileDevice ? 34 : 58;
  const GRID_SIZE = 36;
  const MAIN_ROAD_HALF_W = 108;
  const PLAZA_INNER_R = 16 * GRID_SIZE; // 576
  const PLAZA_OUTER_R = 19 * GRID_SIZE; // 684

  let THREE_LIB = null;
  let sceneRef = null;
  let getTerrainHeightFn = () => 0;
  let citizensRoot = null;

  let sharedGeos = null;
  let sharedMats = null;

  const citizenPool = [];
  let activeCount = 0;

  // گراف ناوبری کوچه‌ها و نقاط هدف (POI)
  let navNodes = [];
  let navAdjacency = [];
  let poiBuckets = { home: [], farm: [], work: [], plaza: [], market: [], mosque: [], civic: [], alley: [] };
  let lastBuildingsSig = "";
  let lastGraphCheckMs = 0;

  // ساعت شبانه‌روز (در صورت خاموش بودن شب‌وروز واقعی، چرخه آرام روزانه اجرا می‌شود)
  let simDayHour = 8.5;
  let cachedRealDayNight = false;
  let lastSettingsCheckMs = 0;

  function eng() { return window.ABADINO_VILLAGE_ENGINE || null; }

  function getSavedBuildingsSafe() {
    if (eng()?.getSavedBuildings) return eng().getSavedBuildings();
    try {
      const raw = JSON.parse(localStorage.getItem("abadino_placed_buildings_v1") || "[]");
      return Array.isArray(raw) ? raw : [];
    } catch (e) { return []; }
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
    // هر ۱ ساعت روز بازی حدود ۲۴ ثانیه واقعی طول می‌کشد تا پویایی صبح، ظهر و شب دیده شود
    simDayHour = (simDayHour + dt / 24) % 24;
    return simDayHour;
  }

  function getDayPhase(hour) {
    if (hour >= 6 && hour < 11) return "morning";
    if (hour >= 11 && hour < 17) return "midday";
    if (hour >= 17 && hour < 21) return "evening";
    return "night";
  }

  function ensureSharedAssets(THREE) {
    if (sharedGeos) return;
    sharedGeos = {
      leg: new THREE.CylinderGeometry(1.15, 1.05, 5.2, 5),
      torso: new THREE.CylinderGeometry(2.3, 3.1, 8.2, 6),
      skirt: new THREE.CylinderGeometry(2.5, 4.2, 11.2, 7),
      head: new THREE.SphereGeometry(2.1, 6, 6),
      turban: new THREE.CylinderGeometry(2.4, 2.3, 1.9, 6),
      hat: new THREE.ConeGeometry(2.8, 2.2, 6),
      arm: new THREE.CylinderGeometry(0.7, 0.65, 5.6, 5),
      bundle: new THREE.BoxGeometry(3.2, 2.6, 3.2)
    };

    const mk = (color, roughness = 0.84) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.02 });
      m.userData = { isShared: true };
      return m;
    };

    sharedMats = {
      skin: [mk(0xf1c27d), mk(0xe0ac69), mk(0xd69e62)],
      pants: mk(0x3a2a1d, 0.9),
      robesMale: [mk(0x1d4ed8), mk(0x0f766e), mk(0x9a3412), mk(0x4d7c0f), mk(0x7c2d12), mk(0x475569), mk(0xb45309)],
      robesFemale: [mk(0x312e81), mk(0x1e293b), mk(0x7f1d1d), mk(0x065f46), mk(0x581c87)],
      robesFarmer: [mk(0x854d0e), mk(0x4d7c0f), mk(0x78350f), mk(0x3f6212)],
      headwear: [mk(0xfef3c7), mk(0xf8fafc), mk(0xd6b588), mk(0x1e293b)],
      bundle: mk(0xd9b36c, 0.92)
    };
  }

  function createCitizenMesh(THREE, variantIdx) {
    ensureSharedAssets(THREE);
    const isFemale = variantIdx % 3 === 2;
    const isFarmerStyle = variantIdx % 4 === 1;

    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const skinMat = sharedMats.skin[variantIdx % sharedMats.skin.length];
    const robePool = isFemale ? sharedMats.robesFemale : (isFarmerStyle ? sharedMats.robesFarmer : sharedMats.robesMale);
    const robeMat = robePool[variantIdx % robePool.length];
    const headMat = isFemale ? robeMat : sharedMats.headwear[variantIdx % sharedMats.headwear.length];

    const legL = new THREE.Mesh(sharedGeos.leg, sharedMats.pants);
    legL.position.set(-1.1, 2.6, 0);
    const legR = new THREE.Mesh(sharedGeos.leg, sharedMats.pants);
    legR.position.set(1.1, 2.6, 0);

    const torso = new THREE.Mesh(isFemale ? sharedGeos.skirt : sharedGeos.torso, robeMat);
    torso.position.y = isFemale ? 7.6 : 9.1;

    const head = new THREE.Mesh(sharedGeos.head, skinMat);
    head.position.y = 14.9;

    const headwear = new THREE.Mesh(isFarmerStyle && !isFemale ? sharedGeos.hat : sharedGeos.turban, headMat);
    headwear.position.y = isFarmerStyle && !isFemale ? 17.2 : 16.6;

    const armL = new THREE.Mesh(sharedGeos.arm, robeMat);
    armL.position.set(-2.9, 9.6, 0);
    const armR = new THREE.Mesh(sharedGeos.arm, robeMat);
    armR.position.set(2.9, 9.6, 0);

    // بقچه یا بار کوچک (فقط موقع حرکت به سمت بازار/انبار/مزرعه دیده می‌شود)
    const bundle = new THREE.Mesh(sharedGeos.bundle, sharedMats.bundle);
    bundle.position.set(0, 10.6, 2.8);
    bundle.visible = false;

    bodyPivot.add(legL, legR, torso, head, headwear, armL, armR, bundle);

    const scaleVar = 0.9 + ((variantIdx * 17) % 10) * 0.022;
    root.scale.set(scaleVar, scaleVar, scaleVar);

    return { root, bodyPivot, legL, legR, armL, armR, bundle };
  }

  function boxesTouchCoords(ax, az, ahw, ahd, bx, bz, bhw, bhd, tol = 16) {
    return Math.abs(ax - bx) <= (ahw + bhw + tol) && Math.abs(az - bz) <= (ahd + bhd + tol);
  }

  // ساخت گراف ناوبری دقیق از روی تمام راه‌ها، کوچه‌ها، میدان مرکزی، راه مزارع و ورودی سازه‌ها
  function rebuildNavGraph() {
    const list = getSavedBuildingsSafe();
    const now = Date.now();
    const readyList = list.filter(b => !(b.workMode === "build" && b.buildEndAt && b.buildEndAt > now));

    navNodes = [];
    navAdjacency = [];
    poiBuckets = { home: [], farm: [], work: [], plaza: [], market: [], mosque: [], civic: [], alley: [] };

    if (!readyList.length) return;

    const addNode = (x, z, hw, hd, kind = "road", buildingId = null) => {
      const idx = navNodes.length;
      navNodes.push({ id: idx, x, z, hw, hd, kind, buildingId });
      navAdjacency.push([]);
      return idx;
    };

    const connectNodes = (a, b) => {
      if (a === b || a < 0 || b < 0) return;
      if (!navAdjacency[a].includes(b)) navAdjacency[a].push(b);
      if (!navAdjacency[b].includes(a)) navAdjacency[b].push(a);
    };

    const hasPlaza = readyList.some(b => b.type === "central_plaza");

    // ۱. ثبت تمام قطعات راه قابل تردد (کوچه، جاده کاروان‌رو، راه مزرعه، مظهر قنات و رشته قنات)
    const roadTypes = new Set(["road_small", "road_big", "farm_road", "qanat_outlet", "qanat_channel"]);
    const roadNodes = [];
    let minBuiltX = -900, maxBuiltX = 900;

    for (const b of readyList) {
      if (b.x < minBuiltX) minBuiltX = b.x;
      if (b.x > maxBuiltX) maxBuiltX = b.x;
      if (!roadTypes.has(b.type)) continue;
      const hw = ((b.tilesW || 1) * GRID_SIZE) * 0.5;
      const hd = ((b.tilesD || 1) * GRID_SIZE) * 0.5;
      const idx = addNode(b.x, b.z, hw, hd, b.type === "farm_road" ? "farm_road" : "road", b.id);
      roadNodes.push(idx);
      if (b.type !== "qanat_channel") poiBuckets.alley.push(idx);
    }

    // ۲. گره‌های جاده اصلی (چپ به راست) در محدوده آبادی
    const spanMin = Math.max(-42000, Math.floor((minBuiltX - 650) / 216) * 216);
    const spanMax = Math.min(42000, Math.ceil((maxBuiltX + 650) / 216) * 216);
    const mainWestNodes = [];
    const mainEastNodes = [];

    for (let mx = spanMin; mx <= spanMax; mx += 216) {
      if (hasPlaza && Math.abs(mx) < PLAZA_OUTER_R - 40) continue;
      const idx = addNode(mx, 0, 108, MAIN_ROAD_HALF_W, "main_road", null);
      if (mx < 0) mainWestNodes.push(idx);
      else mainEastNodes.push(idx);
      poiBuckets.alley.push(idx);
    }
    for (let i = 1; i < mainWestNodes.length; i++) connectNodes(mainWestNodes[i - 1], mainWestNodes[i]);
    for (let i = 1; i < mainEastNodes.length; i++) connectNodes(mainEastNodes[i - 1], mainEastNodes[i]);
    if (!hasPlaza && mainWestNodes.length && mainEastNodes.length) {
      connectNodes(mainWestNodes[mainWestNodes.length - 1], mainEastNodes[0]);
    }

    // ۳. حلقه دور میدان مرکزی + ۴ مسیر ورود به حیاط میدان برای قدم زدن و گفت‌وگو کنار حوض
    const ringNodes = [];
    if (hasPlaza) {
      const RING_COUNT = 16;
      const ringR = (PLAZA_INNER_R + PLAZA_OUTER_R) * 0.5; // 630
      for (let i = 0; i < RING_COUNT; i++) {
        const ang = (i / RING_COUNT) * Math.PI * 2;
        const rx = Math.cos(ang) * ringR;
        const rz = Math.sin(ang) * ringR;
        const idx = addNode(rx, rz, 82, 82, "plaza_ring", null);
        ringNodes.push(idx);
      }
      for (let i = 0; i < RING_COUNT; i++) {
        connectNodes(ringNodes[i], ringNodes[(i + 1) % RING_COUNT]);
      }

      // اتصال جاده اصلی شرق و غرب به حلقه میدان
      if (mainEastNodes.length) connectNodes(mainEastNodes[0], ringNodes[0]); // زاویه 0 = شرق
      if (mainWestNodes.length) connectNodes(mainWestNodes[mainWestNodes.length - 1], ringNodes[RING_COUNT / 2]); // زاویه PI = غرب

      // ۴ نقطه داخل میدان مرکزی (برای استراحت، قدم زدن و گفت‌وگوی اهالی دور حوض)
      const innerNodes = [];
      const cardinals = [0, 4, 8, 12]; // شرق، جنوب، غرب، شمال
      cardinals.forEach((ringIdx, cIdx) => {
        const ang = (ringIdx / RING_COUNT) * Math.PI * 2;
        const gateNode = addNode(Math.cos(ang) * 440, Math.sin(ang) * 440, 42, 42, "plaza_inner", null);
        const hubNode = addNode(Math.cos(ang) * 235, Math.sin(ang) * 235, 55, 55, "plaza_hub", null);
        connectNodes(ringNodes[ringIdx], gateNode);
        connectNodes(gateNode, hubNode);
        innerNodes.push(hubNode);
        poiBuckets.plaza.push(hubNode);
      });
      for (let i = 0; i < innerNodes.length; i++) {
        connectNodes(innerNodes[i], innerNodes[(i + 1) % innerNodes.length]);
      }
    }

    // ۴. اتصال تمام قطعات راه به یکدیگر، به جاده اصلی و به حلقه میدان
    for (let i = 0; i < roadNodes.length; i++) {
      const nA = navNodes[roadNodes[i]];
      for (let j = i + 1; j < roadNodes.length; j++) {
        const nB = navNodes[roadNodes[j]];
        if (boxesTouchCoords(nA.x, nA.z, nA.hw, nA.hd, nB.x, nB.z, nB.hw, nB.hd, 14)) {
          connectNodes(nA.id, nB.id);
        }
      }

      // اتصال به جاده اصلی
      if (Math.abs(nA.z) - nA.hd <= MAIN_ROAD_HALF_W + 24) {
        let bestMain = -1, bestD = Infinity;
        for (const mIdx of mainWestNodes.concat(mainEastNodes)) {
          const d = Math.hypot(nA.x - navNodes[mIdx].x, nA.z - navNodes[mIdx].z);
          if (d < bestD && d < 280) { bestD = d; bestMain = mIdx; }
        }
        if (bestMain >= 0) connectNodes(nA.id, bestMain);
      }

      // اتصال به حلقه میدان
      if (hasPlaza && ringNodes.length) {
        const distC = Math.hypot(nA.x, nA.z);
        if (distC - Math.max(nA.hw, nA.hd) <= PLAZA_OUTER_R + 36) {
          let bestRing = -1, bestD = Infinity;
          for (const rIdx of ringNodes) {
            const d = Math.hypot(nA.x - navNodes[rIdx].x, nA.z - navNodes[rIdx].z);
            if (d < bestD) { bestD = d; bestRing = rIdx; }
          }
          if (bestRing >= 0 && bestD < 260) connectNodes(nA.id, bestRing);
        }
      }
    }

    // ۵. اتصال نقاط هدف (خانه‌ها، مزارع، خرمنگاه، انبار، مسجد، دارالحکومه، میدان کوچک و بادگیر) به نزدیک‌ترین گره راه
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
      const hw = ((b.tilesW || 2) * GRID_SIZE) * 0.5;
      const hd = ((b.tilesD || 2) * GRID_SIZE) * 0.5;

      // پیدا کردن نزدیک‌ترین گره راه به یکی از ۴ ضلع سازه
      const probes = [
        [b.x, b.z + hd + 18],
        [b.x, b.z - hd - 18],
        [b.x + hw + 18, b.z],
        [b.x - hw - 18, b.z]
      ];
      let bestNode = -1, bestDist = 140;
      for (const [px, pz] of probes) {
        const candidate = findNearestNavNode(px, pz, bestDist);
        if (candidate >= 0) {
          const d = Math.hypot(px - navNodes[candidate].x, pz - navNodes[candidate].z);
          if (d < bestDist) { bestDist = d; bestNode = candidate; }
        }
      }

      // برای مزارع متصل به هم، اجازه عبور روی حاشیه مزرعه به مزرعه مجاور
      if (bestNode < 0 && b.type === "farm") {
        bestNode = findNearestNavNode(b.x, b.z, Math.max(hw, hd) + 220);
      }

      if (bestNode < 0) continue;

      if (b.type === "house" || b.type === "noble_house") poiBuckets.home.push(bestNode);
      else if (b.type === "farm") poiBuckets.farm.push(bestNode);
      else if (b.type === "threshing_floor" || b.type === "qanat_mother_well") poiBuckets.work.push(bestNode);
      else if (b.type === "warehouse" || b.type === "ab_anbar" || b.type === "water_well" || b.type === "windcatcher") poiBuckets.market.push(bestNode);
      else if (b.type === "small_plaza") poiBuckets.plaza.push(bestNode);
      else if (b.type === "mosque") poiBuckets.mosque.push(bestNode);
      else if (b.type === "darol_hokomeh") poiBuckets.civic.push(bestNode);
    }
  }

  // محاسبه کوتاه‌ترین مسیر بدون عبور از ساختمان‌ها با BFS سبک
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
          while (p !== -1) {
            path.push(p);
            p = parent[p];
          }
          path.reverse();
          return path;
        }
        queue.push(nxt);
      }
    }
    return null;
  }

  function pickRandomFrom(arr) {
    if (!arr || !arr.length) return -1;
    return arr[Math.floor(Math.random() * arr.length)];
  }

  // انتخاب مقصد هوشمند متناسب با نقش شهروند و زمان شبانه‌روز
  function chooseDestinationForCitizen(cit, phase) {
    const r = Math.random();
    let bucketKey = "alley";

    if (phase === "night") {
      if (poiBuckets.home.length && r < 0.72) bucketKey = "home";
      else if (poiBuckets.plaza.length && r < 0.88) bucketKey = "plaza";
      else bucketKey = "alley";
    } else if (phase === "morning") {
      if (cit.role === "farmer" && poiBuckets.farm.length && r < 0.65) bucketKey = "farm";
      else if (poiBuckets.work.length && r < 0.35) bucketKey = "work";
      else if (poiBuckets.farm.length && r < 0.58) bucketKey = "farm";
      else if (poiBuckets.market.length && r < 0.76) bucketKey = "market";
      else if (poiBuckets.plaza.length && r < 0.9) bucketKey = "plaza";
      else bucketKey = "alley";
    } else if (phase === "midday") {
      if (poiBuckets.plaza.length && r < 0.36) bucketKey = "plaza";
      else if (poiBuckets.market.length && r < 0.58) bucketKey = "market";
      else if (poiBuckets.civic.length && r < 0.70) bucketKey = "civic";
      else if (poiBuckets.mosque.length && r < 0.80) bucketKey = "mosque";
      else if (poiBuckets.farm.length && r < 0.90) bucketKey = "farm";
      else bucketKey = "alley";
    } else {
      // عصر و غروب
      if (poiBuckets.plaza.length && r < 0.35) bucketKey = "plaza";
      else if (poiBuckets.mosque.length && r < 0.52) bucketKey = "mosque";
      else if (poiBuckets.home.length && r < 0.82) bucketKey = "home";
      else bucketKey = "alley";
    }

    let targetIdx = pickRandomFrom(poiBuckets[bucketKey]);
    if (targetIdx < 0) targetIdx = pickRandomFrom(poiBuckets.plaza);
    if (targetIdx < 0) targetIdx = pickRandomFrom(poiBuckets.alley);
    if (targetIdx < 0 && navNodes.length) targetIdx = Math.floor(Math.random() * navNodes.length);

    return { nodeIdx: targetIdx, intent: bucketKey };
  }

  function calculateDesiredCitizenCount() {
    const list = getSavedBuildingsSafe();
    if (!list.length) return 0;

    let housesPop = 0;
    let hubs = 0;
    let farms = 0;
    const now = Date.now();
    for (const b of list) {
      if (b.workMode === "build" && b.buildEndAt && b.buildEndAt > now) continue;
      if (b.type === "house") housesPop += 3 + (b.level || 1);
      else if (b.type === "noble_house") housesPop += 5 + (b.level || 1) * 2;
      else if (b.type === "central_plaza" || b.type === "darol_hokomeh" || b.type === "mosque") hubs += 3;
      else if (b.type === "farm" || b.type === "threshing_floor") farms += 2;
    }

    const hiredCount = window.ABADINO_WORKFORCE?.getAllHired ? window.ABADINO_WORKFORCE.getAllHired().length : 0;
    const rawCount = Math.min(MAX_CITIZENS, Math.max(hubs > 0 ? 4 : 0, Math.round(housesPop * 0.45 + hubs + farms * 0.6 + hiredCount * 0.8)));
    return rawCount;
  }

  function syncCitizenPool(phase) {
    if (!THREE_LIB || !citizensRoot) return;
    if (!navNodes.length) {
      for (const c of citizenPool) c.visual.root.visible = false;
      activeCount = 0;
      return;
    }

    const totalTarget = calculateDesiredCitizenCount();
    const desiredVisible = phase === "night" ? Math.max(2, Math.round(totalTarget * 0.28)) : totalTarget;

    while (citizenPool.length < totalTarget) {
      const idx = citizenPool.length;
      const visual = createCitizenMesh(THREE_LIB, idx);
      citizensRoot.add(visual.root);

      const startNodeIdx = pickRandomFrom(poiBuckets.home) >= 0
        ? pickRandomFrom(poiBuckets.home)
        : (pickRandomFrom(poiBuckets.plaza) >= 0 ? pickRandomFrom(poiBuckets.plaza) : (idx % navNodes.length));
      const startNode = navNodes[startNodeIdx] || { x: 0, z: 0 };

      const roles = ["resident", "farmer", "worker", "merchant"];
      const cit = {
        id: idx,
        role: roles[idx % roles.length],
        visual,
        x: startNode.x + (Math.random() - 0.5) * 18,
        z: startNode.z + (Math.random() - 0.5) * 18,
        rotY: Math.random() * Math.PI * 2,
        currentNodeIdx: startNodeIdx,
        path: [],
        pathStep: 0,
        intent: "alley",
        state: "idle",
        stateTimer: 0.6 + Math.random() * 2.5,
        speed: 17 + Math.random() * 10,
        laneOffset: (Math.random() - 0.5) * 20,
        walkPhase: Math.random() * Math.PI * 2,
        companionIdx: (idx > 0 && idx % 5 === 0) ? (idx - 1) : -1,
        chatPartnerIdx: -1
      };

      const y = getTerrainHeightFn(cit.x, cit.z);
      visual.root.position.set(cit.x, y + 2.4, cit.z);
      citizenPool.push(cit);
    }

    activeCount = desiredVisible;
    for (let i = 0; i < citizenPool.length; i++) {
      const c = citizenPool[i];
      if (i >= activeCount) {
        c.visual.root.visible = false;
        c.state = "inside_home";
      } else if (c.state === "inside_home") {
        c.state = "idle";
        c.stateTimer = 0.4 + Math.random() * 1.5;
        c.visual.root.visible = true;
      }
    }
  }

  function assignNewTask(cit, phase) {
    if (!navNodes.length) return;
    if (cit.currentNodeIdx < 0 || cit.currentNodeIdx >= navNodes.length) {
      cit.currentNodeIdx = Math.floor(Math.random() * navNodes.length);
      cit.x = navNodes[cit.currentNodeIdx].x;
      cit.z = navNodes[cit.currentNodeIdx].z;
    }

    // تلاش برای انتخاب مقصد قابل دسترس روی شبکه راه
    for (let attempt = 0; attempt < 4; attempt++) {
      const pick = chooseDestinationForCitizen(cit, phase);
      if (pick.nodeIdx < 0 || pick.nodeIdx === cit.currentNodeIdx) continue;
      const path = findGraphPath(cit.currentNodeIdx, pick.nodeIdx);
      if (path && path.length >= 2) {
        cit.path = path;
        cit.pathStep = 1;
        cit.intent = pick.intent;
        cit.state = "walking";
        cit.chatPartnerIdx = -1;
        cit.visual.bundle.visible = (pick.intent === "market" || pick.intent === "farm" || pick.intent === "work") && (cit.id % 2 === 0);
        return;
      }
    }

    // اگر مقصد انتخابی قطع بود، روی یکی از گره‌های همسایه متصل قدم بزن
    const neighbors = navAdjacency[cit.currentNodeIdx];
    if (neighbors && neighbors.length) {
      const nxt = neighbors[Math.floor(Math.random() * neighbors.length)];
      cit.path = [cit.currentNodeIdx, nxt];
      cit.pathStep = 1;
      cit.intent = "alley";
      cit.state = "walking";
      return;
    }

    cit.state = "idle";
    cit.stateTimer = 2.5 + Math.random() * 3.0;
  }

  function checkAndRefreshGraphIfNeeded() {
    const now = performance.now();
    if (now - lastGraphCheckMs < 1800) return;
    lastGraphCheckMs = now;
    const list = getSavedBuildingsSafe();
    const sig = list.length + ":" + list.map(b => `${b.id}_${b.type}_${b.x}_${b.z}_${b.buildEndAt ? 1 : 0}`).join("|");
    if (sig !== lastBuildingsSig) {
      lastBuildingsSig = sig;
      rebuildNavGraph();
      // هم‌تراز کردن شهروندان سرگردان با شبکه جدید
      for (const c of citizenPool) {
        if (c.currentNodeIdx >= navNodes.length) {
          c.currentNodeIdx = navNodes.length ? (c.id % navNodes.length) : -1;
          c.path = [];
          c.state = "idle";
          c.stateTimer = 0.5;
        }
      }
    }
  }

  function refreshNetwork() {
    lastBuildingsSig = "";
    lastGraphCheckMs = 0;
    checkAndRefreshGraphIfNeeded();
  }

  function buildAll(THREE, opts = {}) {
    THREE_LIB = THREE;
    sceneRef = opts.scene || null;
    if (typeof opts.getTerrainHeight === "function") getTerrainHeightFn = opts.getTerrainHeight;
    if (!sceneRef) return;

    if (citizensRoot) {
      sceneRef.remove(citizensRoot);
    }
    citizensRoot = new THREE.Group();
    citizensRoot.name = "abadinoCitizensGroup";
    sceneRef.add(citizensRoot);
    citizenPool.length = 0;
    activeCount = 0;

    refreshNetwork();
  }

  function update(dt, nowSec, opts = {}) {
    if (!citizensRoot || !THREE_LIB) return;
    const camDist = Number(opts.camDist) || 1000;

    // در زوم‌های خیلی دور، نمایش و پردازش افراد متوقف می‌شود تا هیچ باری روی گوشی نباشد
    if (camDist > 11000) {
      if (citizensRoot.visible) citizensRoot.visible = false;
      return;
    }
    if (!citizensRoot.visible) citizensRoot.visible = true;

    checkAndRefreshGraphIfNeeded();
    const hour = getCurrentHour(dt);
    const phase = getDayPhase(hour);
    syncCitizenPool(phase);

    if (!navNodes.length || activeCount <= 0) return;

    for (let i = 0; i < activeCount; i++) {
      const c = citizenPool[i];
      if (!c) continue;
      c.visual.root.visible = true;

      // همراهی طبیعی دونفره (اگر همراه در حال قدم زدن است، کنار او حرکت کن)
      if (c.companionIdx >= 0 && c.companionIdx < activeCount) {
        const leader = citizenPool[c.companionIdx];
        if (leader && leader.state === "walking" && Math.hypot(leader.x - c.x, leader.z - c.z) < 220) {
          const sideAng = leader.rotY + Math.PI * 0.5;
          const tx = leader.x + Math.cos(sideAng) * 12 - Math.sin(leader.rotY) * 6;
          const tz = leader.z + Math.sin(sideAng) * 12 - Math.cos(leader.rotY) * 6;
          const dx = tx - c.x, dz = tz - c.z;
          const d = Math.hypot(dx, dz);
          if (d > 4) {
            const step = Math.min(d, (leader.speed * 1.08) * dt);
            c.x += (dx / d) * step;
            c.z += (dz / d) * step;
            c.rotY = Math.atan2(dx, dz);
            c.walkPhase += dt * 9.5;
            const swing = Math.sin(c.walkPhase);
            c.visual.legL.rotation.x = swing * 0.55;
            c.visual.legR.rotation.x = -swing * 0.55;
            c.visual.armL.rotation.x = -swing * 0.4;
            c.visual.armR.rotation.x = swing * 0.4;
            c.visual.bodyPivot.position.y = Math.abs(swing) * 0.7;
            const y = getTerrainHeightFn(c.x, c.z);
            c.visual.root.position.set(c.x, y + 2.4, c.z);
            c.visual.root.rotation.y = c.rotY;
            c.currentNodeIdx = leader.currentNodeIdx;
            continue;
          }
        }
      }

      if (c.state === "walking") {
        const targetNodeIdx = c.path[c.pathStep];
        const targetNode = navNodes[targetNodeIdx];
        if (!targetNode) {
          c.state = "idle";
          c.stateTimer = 1.0;
          continue;
        }

        // افست عرضی ملایم برای جلوگیری از حرکت خطی و رباتیک
        const prevNode = navNodes[c.path[c.pathStep - 1]] || targetNode;
        const dirX = targetNode.x - prevNode.x;
        const dirZ = targetNode.z - prevNode.z;
        const dirLen = Math.hypot(dirX, dirZ) || 1;
        const perpX = -dirZ / dirLen;
        const perpZ = dirX / dirLen;
        const effOffset = targetNode.kind === "road" || targetNode.kind === "farm_road" ? c.laneOffset * 0.45 : c.laneOffset;

        const destX = targetNode.x + perpX * effOffset;
        const destZ = targetNode.z + perpZ * effOffset;
        const dx = destX - c.x;
        const dz = destZ - c.z;
        const dist = Math.hypot(dx, dz);

        if (dist <= 6.5) {
          c.currentNodeIdx = targetNodeIdx;
          c.pathStep++;
          if (c.pathStep >= c.path.length) {
            // رسیدن به مقصد: توقف، گفت‌وگو در میدان یا مشغول شدن کنار مزرعه/محل کار
            c.path = [];
            c.visual.legL.rotation.x = 0;
            c.visual.legR.rotation.x = 0;
            c.visual.armL.rotation.x = 0;
            c.visual.armR.rotation.x = 0;
            c.visual.bodyPivot.position.y = 0;

            if (c.intent === "plaza") {
              // جستجو برای یک هم‌صحبت نزدیک در میدان
              let partner = -1;
              for (let j = 0; j < activeCount; j++) {
                if (j === i) continue;
                const other = citizenPool[j];
                if (other && (other.state === "idle" || other.state === "chatting") && Math.hypot(other.x - c.x, other.z - c.z) < 42) {
                  partner = j;
                  break;
                }
              }
              if (partner >= 0) {
                c.state = "chatting";
                c.chatPartnerIdx = partner;
                c.stateTimer = 4.0 + Math.random() * 4.5;
              } else {
                c.state = "idle";
                c.stateTimer = 3.0 + Math.random() * 4.0;
              }
            } else if (c.intent === "farm" || c.intent === "work") {
              c.state = "working";
              c.stateTimer = 5.0 + Math.random() * 5.0;
            } else {
              c.state = "idle";
              c.stateTimer = 1.8 + Math.random() * 3.5;
            }
          }
        } else {
          const step = Math.min(dist, c.speed * dt);
          c.x += (dx / dist) * step;
          c.z += (dz / dist) * step;

          const desiredYaw = Math.atan2(dx, dz);
          let diff = desiredYaw - c.rotY;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          c.rotY += diff * Math.min(1, dt * 10);

          c.walkPhase += dt * (c.speed * 0.48);
          const swing = Math.sin(c.walkPhase);
          c.visual.legL.rotation.x = swing * 0.58;
          c.visual.legR.rotation.x = -swing * 0.58;
          c.visual.armL.rotation.x = -swing * 0.42;
          c.visual.armR.rotation.x = swing * 0.42;
          c.visual.bodyPivot.position.y = Math.abs(swing) * 0.75;
        }
      } else if (c.state === "chatting") {
        c.stateTimer -= dt;
        const partner = c.chatPartnerIdx >= 0 ? citizenPool[c.chatPartnerIdx] : null;
        if (partner) {
          c.rotY = Math.atan2(partner.x - c.x, partner.z - c.z);
        }
        // حرکت ظریف دست و سر هنگام گفت‌وگو
        const talkWave = Math.sin(nowSec * 4.2 + c.id);
        c.visual.armR.rotation.x = -0.35 + talkWave * 0.25;
        c.visual.armL.rotation.x = -0.2 - talkWave * 0.15;
        if (c.stateTimer <= 0) assignNewTask(c, phase);
      } else if (c.state === "working") {
        c.stateTimer -= dt;
        const workWave = Math.sin(nowSec * 5.5 + c.id);
        c.visual.armR.rotation.x = -0.5 + workWave * 0.5;
        c.visual.armL.rotation.x = -0.5 - workWave * 0.35;
        c.visual.bodyPivot.position.y = Math.abs(workWave) * 0.4;
        if (c.stateTimer <= 0) assignNewTask(c, phase);
      } else {
        // idle pause
        c.stateTimer -= dt;
        if (c.stateTimer <= 0) assignNewTask(c, phase);
      }

      const groundY = getTerrainHeightFn(c.x, c.z);
      c.visual.root.position.set(c.x, groundY + 2.4, c.z);
      c.visual.root.rotation.y = c.rotY;
    }
  }

  return { buildAll, update, refreshNetwork };
})();
