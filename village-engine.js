/* =========================================================
   آبادینو | موتور مکمل سازه‌ها، قنات، آب‌انبار، انبار و شبکه جوی آب (village-engine.js)
   - فاز ۲: اتصال به ماژول سازه‌های اقلیمی و کشاورزی (village-structures-ext.js)
   - پشتیبانی از راه مزرعه، اتصال زنجیره‌ای مزارع و بررسی آب جوی آبیاری مزارع
   - قانون ۳ سطح ارتقای ساختاری برای تمام سازه‌ها + حفظ ۱۵ سطح دارالحکومه
   - پاکسازی کامل حافظه GPU (disposeObject3D) برای جلوگیری از سنگینی و کرش روی موبایل
   ========================================================= */

window.ABADINO_VILLAGE_ENGINE = (() => {
  const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
  const GRID_SIZE = 36;
  const MAIN_ROAD_TILES = 6;
  const MAIN_ROAD_HALF_W = (MAIN_ROAD_TILES * GRID_SIZE) * 0.5; // 108
  const MAIN_ROAD_CHANNEL_BLOCK_TILES = 6;
  const MAIN_ROAD_CHANNEL_BLOCK_SIZE = MAIN_ROAD_CHANNEL_BLOCK_TILES * GRID_SIZE; // 216
  const PLAZA_INNER_R = 16 * GRID_SIZE; // 576
  const PLAZA_OUTER_R = 19 * GRID_SIZE; // 684
  const PLAZA_RING_SEGMENTS = 24;

  let cachedIranFlagTex = null;
  let cachedKhameneiTex = null;
  let cachedKhomeiniTex = null;
  let cachedMojtabaTex = null;
  let cachedKahgelTex = null;
  let cachedKahgelDarkTex = null;
  let cachedFiredBrickTex = null;
  let cachedDressedStoneTex = null;
  let cachedWoodDoorTex = null;
  let cachedWindowTex = null;
  let cachedDirtRoadTex = null;
  const cachedDirtRoadTexMap = new Map();
  const cachedStonePavingTexMap = new Map();
  let cachedChannelWaterTex = null;
  let cachedWarnWaterTex = null;
  let cachedWarnRoadTex = null;

  const sharedMaterials = new Map();
  function getSharedMat(THREE, color, opts = {}) {
    const mapId = opts && opts.map ? (opts.map.uuid || "m") : "0";
    const rough = opts && opts.roughness !== undefined ? opts.roughness : 0.86;
    const metal = opts && opts.metalness !== undefined ? opts.metalness : 0.05;
    const transp = Boolean(opts && opts.transparent);
    const opac = opts && opts.opacity !== undefined ? opts.opacity : 1;
    const side = opts && opts.side !== undefined ? opts.side : THREE.FrontSide;
    const em = opts && opts.emissive !== undefined ? opts.emissive : "none";
    const emI = opts && opts.emissiveIntensity !== undefined ? opts.emissiveIntensity : (em !== "none" ? 1 : 0);
    const poly = opts && opts.polygonOffset ? `${opts.polygonOffsetFactor || 0}_${opts.polygonOffsetUnits || 0}` : "0";
    const key = `${color}_${mapId}_${rough}_${metal}_${transp ? 1 : 0}_${opac}_${side}_${em}_${emI}_${poly}`;
    if (sharedMaterials.has(key)) return sharedMaterials.get(key);
    const mat = new THREE.MeshStandardMaterial(Object.assign({
      color,
      roughness: rough,
      metalness: metal,
      map: (opts && opts.map) || null,
      transparent: transp,
      opacity: opac,
      side
    }, opts));
    mat.userData = { isShared: true };
    sharedMaterials.set(key, mat);
    return mat;
  }

  let sharedRoadCurbMat = null;
  let sharedChannelStoneMat = null;
  let sharedChannelWaterMat = null;
  let sharedDryChannelMat = null;
  let cachedPoolWaterTex = null;
  let sharedPoolWaterMat = null;
  const animatedFountains = [];

  const nightWindowMats = [];
  let isNightNow = false;

  function applyTexQuality(tex) {
    if (!tex) return tex;
    tex.anisotropy = isMobileDevice ? 2 : 4;
    return tex;
  }

  // آزادسازی ایمن حافظه GPU برای جلوگیری از نشت حافظه و بسته شدن ناگهانی اپ در اندروید
  function disposeObject3D(root) {
    if (!root) return;
    const disposedMats = new Set();
    root.traverse(obj => {
      if (obj.geometry && typeof obj.geometry.dispose === "function") {
        if (!(obj.geometry.userData && obj.geometry.userData.isShared)) {
          obj.geometry.dispose();
        }
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach(m => {
          if (!m || disposedMats.has(m)) return;
          if (m.userData && m.userData.isShared) return;
          disposedMats.add(m);
          const idx = nightWindowMats.indexOf(m);
          if (idx >= 0) nightWindowMats.splice(idx, 1);
          if (typeof m.dispose === "function") m.dispose();
        });
      }
    });
  }

  function snapToGrid(val) { return Math.round(val / GRID_SIZE) * GRID_SIZE; }
  function snapForTiles(val, tiles) { return tiles % 2 === 1 ? Math.floor(val / GRID_SIZE) * GRID_SIZE + GRID_SIZE * 0.5 : Math.round(val / GRID_SIZE) * GRID_SIZE; }
  function isRoadType(type) { return type === "road_small" || type === "road_big"; }
  function isWalkablePathType(type) { return isRoadType(type) || type === "farm_road" || type === "qanat_channel" || type === "qanat_outlet"; }
  function isDroughtNow() { return Boolean(window.ABADINO_TERRAIN?.isDroughtActive?.()); }

  let _engSavedCache = null, _engSavedCacheMs = 0;
  let _engNonRoadCache = null;
  let _engWaterNetCache = null, _engWaterNetCacheMs = 0;
  let _engRoadNetCache = null;
  const _ENG_LINEAR_TYPES = new Set(["road_small", "road_big", "farm_road", "qanat_channel", "stone_paving", "water_channel", "road_delete"]);
  function invalidateCache() {
    _engSavedCache = null; _engSavedCacheMs = 0;
    _engNonRoadCache = null;
    _engWaterNetCache = null; _engWaterNetCacheMs = 0;
    _engRoadNetCache = null;
  }
  function getSavedBuildings() {
    if (_engSavedCache !== null) return _engSavedCache;
    try {
      const raw = JSON.parse(localStorage.getItem("abadino_placed_buildings_v1") || "[]");
      _engSavedCache = Array.isArray(raw) ? raw : [];
    } catch (e) { _engSavedCache = []; }
    return _engSavedCache;
  }
  function getNonRoadBuildings() {
    if (_engNonRoadCache !== null) return _engNonRoadCache;
    const all = getSavedBuildings();
    const out = [];
    for (let i = 0; i < all.length; i++) {
      const b = all[i];
      if (b && !_ENG_LINEAR_TYPES.has(b.type)) out.push(b);
    }
    _engNonRoadCache = out;
    return out;
  }

  function getPlazaRingChannels() {
    try { const raw = JSON.parse(localStorage.getItem("abadino_plaza_ring_channels_v1") || "[]"); return Array.isArray(raw) ? raw : []; } catch (e) { return []; }
  }

  function savePlazaRingChannels(arr) {
    try { localStorage.setItem("abadino_plaza_ring_channels_v1", JSON.stringify(arr)); } catch (e) {}
  }

  function activateFullPlazaRingChannels() {
    const allSegs = [];
    for (let i = 0; i < PLAZA_RING_SEGMENTS; i++) {
      allSegs.push(i);
    }
    savePlazaRingChannels(allSegs);
    return allSegs;
  }

  function getMainRoadChannels() {
    try { const raw = JSON.parse(localStorage.getItem("abadino_main_road_channels_v1") || "[]"); return Array.isArray(raw) ? raw : []; } catch (e) { return []; }
  }

  function saveMainRoadChannels(arr) {
    try { localStorage.setItem("abadino_main_road_channels_v1", JSON.stringify(arr)); } catch (e) {}
  }

  function getMainRoadBlockIndex(x) {
    return Math.floor(x / MAIN_ROAD_CHANNEL_BLOCK_SIZE);
  }

  function addMainRoadChannelBlock(x) {
    const idx = getMainRoadBlockIndex(x);
    const list = getMainRoadChannels();
    if (!list.includes(idx)) {
      list.push(idx);
      saveMainRoadChannels(list);
      return { added: true, blockIndex: idx, list };
    }
    return { added: false, blockIndex: idx, list };
  }

  function boxesTouch(a, b, tol = 10) {
    const aw = ((a.tilesW || 1) * GRID_SIZE) * 0.5, ad = ((a.tilesD || 1) * GRID_SIZE) * 0.5;
    const bw = ((b.tilesW || 1) * GRID_SIZE) * 0.5, bd = ((b.tilesD || 1) * GRID_SIZE) * 0.5;
    return Math.abs(a.x - b.x) <= (aw + bw + tol) && Math.abs(a.z - b.z) <= (ad + bd + tol);
  }

  function getWellRadiusCells(level = 1) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    if (lvl === 1) return 3.6;
    if (lvl === 2) return 7.0;
    return 11.5;
  }

  function getAbAnbarRadiusCells(level = 1) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    if (lvl === 1) return 8.0;
    if (lvl === 2) return 13.0;
    return 19.0;
  }

  function getWindcatcherRadiusCells(level = 1) {
    if (window.ABADINO_STRUCTURES_EXT?.getWindcatcherRadiusCells) {
      return window.ABADINO_STRUCTURES_EXT.getWindcatcherRadiusCells(level);
    }
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    return lvl === 3 ? 12.5 : (lvl === 2 ? 8.5 : 5.5);
  }

  // محاسبه لبه‌های شمالی و جنوبی رودخانه در مختصات x
  function getRiverBanksAt(x) {
    const t = window.ABADINO_TERRAIN;
    if (!t) return { northZ: 46500, southZ: 51500 };
    if (typeof t.getRiverNorthBankZ === "function" && typeof t.getRiverSouthBankZ === "function") {
      return { northZ: t.getRiverNorthBankZ(x), southZ: t.getRiverSouthBankZ(x) };
    }
    const rz = t.riverCenterZ(x);
    const rw = typeof t.riverHalfWidth === "function" ? t.riverHalfWidth(x) : 1120;
    return { northZ: rz - (rw * 1.6 + 60), southZ: rz + (rw + 60) };
  }

  function isBoxNearRiver(x, z, halfD, margin = 220) {
    const { northZ, southZ } = getRiverBanksAt(x);
    const boxMinZ = z - halfD;
    const boxMaxZ = z + halfD;
    return boxMaxZ >= (northZ - margin) && boxMinZ <= (southZ + margin);
  }

  // یافتن مظهرهای قنات فعال (متصل از طریق رشته قنات به یک مادرچاه)
  function getActiveQanatOutlets(listInput = null) {
    const list = listInput || getSavedBuildings();
    const mothers = list.filter(b => b.type === "qanat_mother_well");
    const channels = list.filter(b => b.type === "qanat_channel");
    const outlets = list.filter(b => b.type === "qanat_outlet");
    if (!mothers.length || !outlets.length) return [];

    const visited = new Set();
    const queue = [];
    mothers.forEach(m => { visited.add(m.id); queue.push(m); });

    while (queue.length > 0) {
      const cur = queue.shift();
      for (const ch of channels) {
        if (!visited.has(ch.id) && boxesTouch(cur, ch, 16)) {
          visited.add(ch.id);
          queue.push(ch);
        }
      }
    }

    return outlets.filter(out => {
      if (mothers.some(m => boxesTouch(m, out, 16))) return true;
      return channels.some(ch => visited.has(ch.id) && boxesTouch(ch, out, 18));
    });
  }

  // ساخت گراف اتصال شبکه جوی‌های آب و تشخیص اینکه کدام جوی‌ها واقعاً از رودخانه یا قنات آب می‌گیرند
  function makeRoadNode(r) {
    return {
      key: "road:" + r.id,
      kind: "road",
      id: r.id,
      x: r.x,
      z: r.z,
      hw: ((r.tilesW || 1) * GRID_SIZE) * 0.5,
      hd: ((r.tilesD || 1) * GRID_SIZE) * 0.5,
      ref: r
    };
  }

  function makeMainBlockNode(blockIdx) {
    const minX = blockIdx * MAIN_ROAD_CHANNEL_BLOCK_SIZE;
    const maxX = minX + MAIN_ROAD_CHANNEL_BLOCK_SIZE;
    return {
      key: "main:" + blockIdx,
      kind: "main_block",
      blockIdx,
      minX,
      maxX,
      x: (minX + maxX) * 0.5,
      z: 0,
      hw: MAIN_ROAD_CHANNEL_BLOCK_SIZE * 0.5,
      hd: MAIN_ROAD_HALF_W
    };
  }

  function makePlazaRingNode() {
    return {
      key: "plaza:ring",
      kind: "plaza_ring",
      x: 0,
      z: 0,
      innerR: PLAZA_INNER_R,
      outerR: PLAZA_OUTER_R
    };
  }

  function channelNodesTouch(a, b) {
    if (!a || !b || a.key === b.key) return false;
    if (a.kind === "road" && b.kind === "road") {
      return Math.abs(a.x - b.x) <= (a.hw + b.hw + 16) && Math.abs(a.z - b.z) <= (a.hd + b.hd + 16);
    }
    if (a.kind === "main_block" && b.kind === "main_block") {
      return Math.abs(a.blockIdx - b.blockIdx) === 1;
    }
    if ((a.kind === "road" && b.kind === "main_block") || (a.kind === "main_block" && b.kind === "road")) {
      const rd = a.kind === "road" ? a : b;
      const mb = a.kind === "main_block" ? a : b;
      if (Math.abs(rd.z) - rd.hd > MAIN_ROAD_HALF_W + 20) return false;
      return (rd.x + rd.hw) >= (mb.minX - 18) && (rd.x - rd.hw) <= (mb.maxX + 18);
    }
    if ((a.kind === "road" && b.kind === "plaza_ring") || (a.kind === "plaza_ring" && b.kind === "road")) {
      const rd = a.kind === "road" ? a : b;
      const dist = Math.hypot(rd.x, rd.z);
      const rad = Math.max(rd.hw, rd.hd);
      return (dist - rad <= PLAZA_OUTER_R + 28) && (dist + rad >= PLAZA_INNER_R - 28);
    }
    if ((a.kind === "main_block" && b.kind === "plaza_ring") || (a.kind === "plaza_ring" && b.kind === "main_block")) {
      const mb = a.kind === "main_block" ? a : b;
      const touchesWest = mb.maxX >= (-PLAZA_OUTER_R - 40) && mb.minX <= (-PLAZA_INNER_R + 40);
      const touchesEast = mb.minX <= (PLAZA_OUTER_R + 40) && mb.maxX >= (PLAZA_INNER_R - 40);
      return touchesWest || touchesEast;
    }
    return false;
  }

  function nodeTouchesBuildingBox(node, b, tol = 24) {
    if (!node || !b) return false;
    const bw = ((b.tilesW || 1) * GRID_SIZE) * 0.5;
    const bd = ((b.tilesD || 1) * GRID_SIZE) * 0.5;
    if (node.kind === "road") {
      return Math.abs(node.x - b.x) <= (node.hw + bw + tol) && Math.abs(node.z - b.z) <= (node.hd + bd + tol);
    }
    if (node.kind === "main_block") {
      return Math.abs(b.z) - bd <= MAIN_ROAD_HALF_W + tol && (b.x + bw) >= (node.minX - tol) && (b.x - bw) <= (node.maxX + tol);
    }
    if (node.kind === "plaza_ring") {
      const rad = Math.max(bw, bd);
      return Math.hypot(b.x, b.z) - rad <= PLAZA_OUTER_R + tol + 6;
    }
    return false;
  }

  function isChannelNodeDirectlyFed(node, activeOutlets, filledAbAnbars = [], drought = false) {
    if (!node) return false;
    // ۱. آب‌انبارهای پُر (هم در زمان عادی و هم در خشکسالی جوی متصل را تغذیه می‌کنند)
    for (const ab of filledAbAnbars) {
      if (nodeTouchesBuildingBox(node, ab, 26)) return true;
    }
    if (drought) return false;

    // ۲. رودخانه و مظهر قنات فعال (در زمان غیرخشکسالی)
    if (node.kind === "road") {
      if (isBoxNearRiver(node.x, node.z, node.hd, 220)) return true;
      for (const out of activeOutlets) {
        if (nodeTouchesBuildingBox(node, out, 22)) return true;
      }
      return false;
    }
    if (node.kind === "main_block") {
      for (const out of activeOutlets) {
        if (nodeTouchesBuildingBox(node, out, 24)) return true;
      }
      return false;
    }
    if (node.kind === "plaza_ring") {
      for (const out of activeOutlets) {
        if (nodeTouchesBuildingBox(node, out, 28)) return true;
      }
      return false;
    }
    return false;
  }

  function computeWateredChannelNetwork(listInput = null, mainBlocksInput = null, ringSegsInput = null, extraNodes = []) {
    const canUseCache = !listInput && !mainBlocksInput && !ringSegsInput && (!extraNodes || extraNodes.length === 0);
    if (canUseCache && _engWaterNetCache) return _engWaterNetCache;
    const list = listInput || getSavedBuildings();
    const nonRoads = listInput ? list : getNonRoadBuildings();
    const mainBlocks = mainBlocksInput || getMainRoadChannels();
    const ringSegs = ringSegsInput || getPlazaRingChannels();
    const drought = isDroughtNow();
    const now = Date.now();

    let hasPlaza = false, hasMotherWell = false, hasOutlet = false;
    const wells = [], abAnbars = [], filledAbAnbars = [];
    for (let i = 0; i < nonRoads.length; i++) {
      const b = nonRoads[i];
      if (!b) continue;
      const t = b.type;
      if (t === "central_plaza") hasPlaza = true;
      else if (t === "qanat_mother_well") hasMotherWell = true;
      else if (t === "qanat_outlet") hasOutlet = true;
      else if (t === "water_well" && !drought && !(b.buildEndAt && b.buildEndAt > now)) wells.push(b);
      else if (t === "ab_anbar" && !(b.buildEndAt && b.buildEndAt > now)) {
        abAnbars.push(b);
        if (Number(b.waterStored || 0) > 0) filledAbAnbars.push(b);
      }
    }
    const activeOutlets = (!drought && hasMotherWell && hasOutlet) ? getActiveQanatOutlets(list) : [];

    const nodesMap = new Map();
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (b && b.hasChannel && isRoadType(b.type)) {
        const n = makeRoadNode(b);
        nodesMap.set(n.key, n);
      }
    }
    mainBlocks.forEach(idx => {
      const n = makeMainBlockNode(idx);
      nodesMap.set(n.key, n);
    });
    if (hasPlaza && ringSegs.length > 0) {
      const n = makePlazaRingNode();
      nodesMap.set(n.key, n);
    }
    if (Array.isArray(extraNodes)) {
      extraNodes.forEach(n => {
        if (n && n.key) nodesMap.set(n.key, n);
      });
    }

    const allNodes = Array.from(nodesMap.values());
    const wateredKeys = new Set();

    // Spatial grid for O(N) channel BFS (prevents 5-minute freeze with 10,000+ channels)
    const CH_CELL = 252;
    const chGrid = new Map();
    const specialNodes = [];
    for (let i = 0; i < allNodes.length; i++) {
      const n = allNodes[i];
      if (n.kind === "plaza_ring") {
        specialNodes.push(n);
      } else {
        const cx = Math.floor((n.x || 0) / CH_CELL);
        const cz = Math.floor((n.z || 0) / CH_CELL);
        const k = cx + "_" + cz;
        let bucket = chGrid.get(k);
        if (!bucket) { bucket = []; chGrid.set(k, bucket); }
        bucket.push(n);
      }
    }
    const forEachCandidateNeighbor = (cur, fn) => {
      for (let i = 0; i < specialNodes.length; i++) fn(specialNodes[i]);
      if (cur.kind === "plaza_ring") {
        const minC = Math.floor((-PLAZA_OUTER_R - 260) / CH_CELL);
        const maxC = Math.floor((PLAZA_OUTER_R + 260) / CH_CELL);
        for (let cx = minC; cx <= maxC; cx++) {
          for (let cz = minC; cz <= maxC; cz++) {
            const b = chGrid.get(cx + "_" + cz);
            if (b) for (let j = 0; j < b.length; j++) fn(b[j]);
          }
        }
        return;
      }
      const cx = Math.floor((cur.x || 0) / CH_CELL);
      const cz = Math.floor((cur.z || 0) / CH_CELL);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          const b = chGrid.get((cx + dx) + "_" + (cz + dz));
          if (b) for (let j = 0; j < b.length; j++) fn(b[j]);
        }
      }
    };

    const queue = [];
    let qHead = 0;

    // الف) منابع نامحدود (رودخانه، قنات، آب‌انبار پُر)
    for (let i = 0; i < allNodes.length; i++) {
      const node = allNodes[i];
      if (isChannelNodeDirectlyFed(node, activeOutlets, filledAbAnbars, drought)) {
        wateredKeys.add(node.key);
        queue.push(node);
      }
    }
    while (qHead < queue.length) {
      const cur = queue[qHead++];
      forEachCandidateNeighbor(cur, (other) => {
        if (!wateredKeys.has(other.key) && channelNodesTouch(cur, other)) {
          wateredKeys.add(other.key);
          queue.push(other);
        }
      });
    }

    // ب) چاه‌های آب: فقط جوی‌های داخل شعاع پوشش هر چاه را آب‌رسانی می‌کنند
    for (const w of wells) {
      const maxR = getWellRadiusCells(w.level || 1) * GRID_SIZE;
      const wVisited = new Set();
      const wQueue = [];
      let wHead = 0;
      const wCx = Math.floor((w.x || 0) / CH_CELL), wCz = Math.floor((w.z || 0) / CH_CELL);
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          const b = chGrid.get((wCx + dx) + "_" + (wCz + dz));
          if (!b) continue;
          for (let j = 0; j < b.length; j++) {
            const node = b[j];
            if (!wVisited.has(node.key) && nodeTouchesBuildingBox(node, w, 26)) {
              wVisited.add(node.key);
              wateredKeys.add(node.key);
              wQueue.push(node);
            }
          }
        }
      }
      while (wHead < wQueue.length) {
        const cur = wQueue[wHead++];
        forEachCandidateNeighbor(cur, (other) => {
          if (wVisited.has(other.key)) return;
          const distToWell = Math.hypot((other.x || 0) - w.x, (other.z || 0) - w.z);
          if (distToWell <= maxR && channelNodesTouch(cur, other)) {
            wVisited.add(other.key);
            wateredKeys.add(other.key);
            wQueue.push(other);
          }
        });
      }
    }

    // پ) پر شدن خودکار مخزن آب‌انبار وقتی در زمان غیرخشکسالی به جوی آب‌دار یا منبع آب وصل باشد
    if (!drought && abAnbars.length > 0 && !listInput) {
      let abChanged = false;
      for (const ab of abAnbars) {
        const abCap = (ab.level === 3 ? 700 : (ab.level === 2 ? 350 : 150));
        const touchesFedChannel = allNodes.some(n => wateredKeys.has(n.key) && nodeTouchesBuildingBox(n, ab, 26));
        const touchesRiverOrOutlet = isBoxNearRiver(ab.x, ab.z, ((ab.tilesD || 3) * GRID_SIZE) * 0.5, 220) || activeOutlets.some(o => boxesTouch(ab, o, 24));
        if ((touchesFedChannel || touchesRiverOrOutlet) && Number(ab.waterStored || 0) < abCap) {
          ab.waterStored = abCap;
          abChanged = true;
        }
      }
      if (abChanged) {
        try { localStorage.setItem("abadino_placed_buildings_v1", JSON.stringify(list)); } catch (e) {}
      }
    }

    const wateredChannelRoads = [];
    nodesMap.forEach(n => {
      if (n.kind === "road" && n.ref && wateredKeys.has(n.key)) wateredChannelRoads.push(n.ref);
    });
    const resNet = { wateredKeys, activeOutlets, nodesMap, wateredChannelRoads };
    if (canUseCache) { _engWaterNetCache = resNet; _engWaterNetCacheMs = performance.now(); }
    return resNet;
  }

  // ساخت کاندیدای جوی آب در نقطه (x, z) برای بررسی مجاز بودن و اتصال به منبع آب (رود یا قنات)
  function resolveWaterChannelCandidateAt(x, z, listInput = null) {
    const list = listInput || getSavedBuildings();
    const hasPlaza = list.some(b => b.type === "central_plaza");

    if (hasPlaza) {
      const dist = Math.hypot(x, z);
      if (dist >= PLAZA_INNER_R - 16 && dist <= PLAZA_OUTER_R + 16) {
        return { kind: "plaza_ring", node: makePlazaRingNode() };
      }
    }

    if (Math.abs(z) <= MAIN_ROAD_HALF_W + 8 && !(hasPlaza && Math.hypot(x, z) <= PLAZA_OUTER_R - 6)) {
      const bIdx = getMainRoadBlockIndex(x);
      return { kind: "main_block", blockIdx: bIdx, node: makeMainBlockNode(bIdx) };
    }

    const rd = list.find(b => {
      if (!isRoadType(b.type)) return false;
      const bw = ((b.tilesW || 1) * GRID_SIZE) * 0.5;
      const bd = ((b.tilesD || 1) * GRID_SIZE) * 0.5;
      return Math.abs(x - b.x) <= bw + 2 && Math.abs(z - b.z) <= bd + 2;
    });
    if (rd) {
      return { kind: "road", road: rd, node: makeRoadNode(rd) };
    }

    return null;
  }

  function canPlaceWaterChannelAt(x, z, extraNodes = [], listInput = null) {
    const list = listInput || getSavedBuildings();
    const cand = resolveWaterChannelCandidateAt(x, z, list);
    if (!cand) {
      return { ok: false, reason: "جوی آب را فقط می‌توان روی راه، راه اصلی یا دور میدان ساخت", candidate: null };
    }
    const simExtra = Array.isArray(extraNodes) ? extraNodes.concat([cand.node]) : [cand.node];
    const net = computeWateredChannelNetwork(list, null, null, simExtra);
    if (!net.wateredKeys.has(cand.node.key)) {
      return {
        ok: false,
        reason: "آب جوی تأمین نشده! راه باید به رودخانه، مظهر قنات فعال یا ادامه جوی آب‌دار وصل باشد",
        candidate: cand
      };
    }
    return { ok: true, candidate: cand };
  }

  function isConnectedToMainRoad(buildingId) {
    const list = getSavedBuildings();
    const target = getNonRoadBuildings().find(b => b.id === buildingId) || list.find(b => b.id === buildingId);
    if (!target) return false;
    if (target.type === "central_plaza" || target.type === "darol_hokomeh" || target.type === "mosque" || target.type === "qanat_mother_well" || target.type === "qanat_channel" || target.type === "qanat_outlet") return true;

    // اتصال زنجیره‌ای مزارع به شبکه راه
    if (target.type === "farm" && window.ABADINO_STRUCTURES_EXT?.isFarmConnectedToRoad) {
      return window.ABADINO_STRUCTURES_EXT.isFarmConnectedToRoad(buildingId, list);
    }

    const targetHalfD = ((target.tilesD || 1) * GRID_SIZE) * 0.5;
    if (Math.abs(target.z) - targetHalfD <= MAIN_ROAD_HALF_W + 6) return true;

    const hasPlaza = list.some(b => b.type === "central_plaza");
    if (hasPlaza) {
      const dist = Math.hypot(target.x, target.z);
      const rad = Math.max(((target.tilesW || 1) * GRID_SIZE) * 0.5, targetHalfD);
      if (dist - rad <= PLAZA_OUTER_R + 18) return true;
    }

    if (!_engRoadNetCache) {
      const CELL = GRID_SIZE * 6; // 216 (max road_big span)
      const roads = list.filter(b => isWalkablePathType(b.type));
      const cellMap = new Map();
      for (let i = 0; i < roads.length; i++) {
        const r = roads[i];
        const cx = Math.floor(r.x / CELL), cz = Math.floor(r.z / CELL);
        const key = cx + "_" + cz;
        let bucket = cellMap.get(key);
        if (!bucket) { bucket = []; cellMap.set(key, bucket); }
        bucket.push(r);
      }
      const visited = new Set(), queue = [];
      for (let i = 0; i < roads.length; i++) {
        const r = roads[i];
        const rHalfD = ((r.tilesD || 1) * GRID_SIZE) * 0.5;
        if (Math.abs(r.z) - rHalfD <= MAIN_ROAD_HALF_W + 8 || (hasPlaza && Math.hypot(r.x, r.z) - rHalfD <= PLAZA_OUTER_R + 18)) {
          visited.add(r.id); queue.push(r);
        }
      }
      let head = 0;
      while (head < queue.length) {
        const cur = queue[head++];
        const cx = Math.floor(cur.x / CELL), cz = Math.floor(cur.z / CELL);
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) {
            const bucket = cellMap.get((cx + dx) + "_" + (cz + dz));
            if (!bucket) continue;
            for (let j = 0; j < bucket.length; j++) {
              const other = bucket[j];
              if (!visited.has(other.id) && boxesTouch(cur, other, 10)) {
                visited.add(other.id);
                queue.push(other);
              }
            }
          }
        }
      }
      _engRoadNetCache = { visited, cellMap, CELL };
    }
    const { visited, cellMap, CELL } = _engRoadNetCache;
    if (isWalkablePathType(target.type)) return visited.has(target.id);
    const tHalfW = ((target.tilesW || 1) * GRID_SIZE) * 0.5 + 12;
    const tHalfD = ((target.tilesD || 1) * GRID_SIZE) * 0.5 + 12;
    const minCx = Math.floor((target.x - tHalfW) / CELL) - 1;
    const maxCx = Math.floor((target.x + tHalfW) / CELL) + 1;
    const minCz = Math.floor((target.z - tHalfD) / CELL) - 1;
    const maxCz = Math.floor((target.z + tHalfD) / CELL) + 1;
    for (let cx = minCx; cx <= maxCx; cx++) {
      for (let cz = minCz; cz <= maxCz; cz++) {
        const bucket = cellMap.get(cx + "_" + cz);
        if (!bucket) continue;
        for (let j = 0; j < bucket.length; j++) {
          const r = bucket[j];
          if (visited.has(r.id) && boxesTouch(target, r, 12)) return true;
        }
      }
    }

    // خرمنگاه اگر کنار یک مزرعه متصل به راه باشد نیز دسترسی دارد
    if (target.type === "threshing_floor" && window.ABADINO_STRUCTURES_EXT?.isFarmConnectedToRoad) {
      return list.some(f => f.type === "farm" && boxesTouch(target, f, 14) && window.ABADINO_STRUCTURES_EXT.isFarmConnectedToRoad(f.id, list));
    }

    return false;
  }

  // بررسی دسترسی سازه به آب (در دوران خشکسالی فقط از طریق آب‌انبارها)
  function hasWaterAccess(buildingId) {
    const nonRoads = getNonRoadBuildings();
    const target = nonRoads.find(b => b.id === buildingId) || getSavedBuildings().find(b => b.id === buildingId);
    if (!target) return false;

    // مزرعه: نیازمند فعال بودن جوی آبیاری و اتصال به شبکه جوی آب‌دار آبادی (و نبود خشکسالی)
    if (target.type === "farm") {
      if (!target.hasIrrigation || isDroughtNow()) return false;
      if (window.ABADINO_STRUCTURES_EXT?.canIrrigateFarm) {
        return Boolean(window.ABADINO_STRUCTURES_EXT.canIrrigateFarm(target, list).ok);
      }
      return true;
    }

    if ([
      "water_well", "ab_anbar", "warehouse", "windcatcher", "threshing_floor", "farm_road",
      "central_plaza", "small_plaza", "qanat_mother_well", "qanat_channel", "qanat_outlet"
    ].includes(target.type) || isRoadType(target.type)) return true;

    const now = Date.now();
    // ۱. آب‌انبارها فقط در صورتی که مخزنشان آب ذخیره کرده باشد (waterStored > 0) آب‌رسانی دارند
    const filledAbAnbars = getNonRoadBuildings().filter(b => b.type === "ab_anbar" && !(b.buildEndAt && b.buildEndAt > now) && Number(b.waterStored || 0) > 0);
    for (const ab of filledAbAnbars) {
      const rUnits = getAbAnbarRadiusCells(ab.level || 1) * GRID_SIZE;
      if (Math.hypot(target.x - ab.x, target.z - ab.z) <= rUnits + ((target.tilesW || 2) * GRID_SIZE * 0.35)) return true;
    }

    // ۲. شبکه جوی‌های آب (تغذیه‌شده از رودخانه، قنات، چاه درون شعاع پوشش یا آب‌انبار پُر در زمان خشکسالی)
    const net = computeWateredChannelNetwork();

    // مظهر قنات فعال مجاور
    if (net.activeOutlets.some(out => boxesTouch(target, out, 18))) return true;

    // جوی آب جاری روی راه‌های مجاور
    const wateredChannelRoads = net.wateredChannelRoads || [];
    if (wateredChannelRoads.some(r => boxesTouch(target, r, 14))) return true;

    // جوی آب روی بلوک‌های راه اصلی (چپ به راست)
    const mainCh = getMainRoadChannels();
    if (mainCh.length > 0) {
      const targetHalfW = ((target.tilesW || 2) * GRID_SIZE) * 0.5;
      const targetHalfD = ((target.tilesD || 2) * GRID_SIZE) * 0.5;
      if (Math.abs(target.z) - targetHalfD <= MAIN_ROAD_HALF_W + 24) {
        const minIdx = getMainRoadBlockIndex(target.x - targetHalfW - 14);
        const maxIdx = getMainRoadBlockIndex(target.x + targetHalfW + 14);
        for (let bIdx = minIdx; bIdx <= maxIdx; bIdx++) {
          if (mainCh.includes(bIdx) && net.wateredKeys.has("main:" + bIdx)) return true;
        }
      }
    }

    // جوی آب روی قطعات جاده دور میدان مرکزی
    const ringCh = getPlazaRingChannels();
    if (ringCh.length > 0 && net.wateredKeys.has("plaza:ring")) {
      const dist = Math.hypot(target.x, target.z);
      const rad = Math.max(((target.tilesW || 2) * GRID_SIZE) * 0.5, ((target.tilesD || 2) * GRID_SIZE) * 0.5);
      if (dist - rad <= PLAZA_OUTER_R + 28) {
        let ang = Math.atan2(-target.z, target.x);
        if (ang < 0) ang += Math.PI * 2;
        const segIdx = Math.floor((ang / (Math.PI * 2)) * PLAZA_RING_SEGMENTS) % PLAZA_RING_SEGMENTS;
        if (ringCh.includes(segIdx) || ringCh.includes((segIdx + 1) % PLAZA_RING_SEGMENTS) || ringCh.includes((segIdx + PLAZA_RING_SEGMENTS - 1) % PLAZA_RING_SEGMENTS)) return true;
      }
    }
    return false;
  }

  function hasWalkableRoadAtPoint(tx, tz, allList, hasPlaza, walkableRoads, includeMainAndPlaza = true, tol = 1) {
    if (includeMainAndPlaza) {
      if (Math.abs(tz) < MAIN_ROAD_HALF_W - 1) return true;
      if (hasPlaza && Math.hypot(tx, tz) <= PLAZA_OUTER_R + 6) return true;
    }
    return walkableRoads.some(r => {
      const rw = ((r.tilesW || 1) * GRID_SIZE) * 0.5;
      const rd = ((r.tilesD || 1) * GRID_SIZE) * 0.5;
      return Math.abs(tx - r.x) < rw - tol && Math.abs(tz - r.z) < rd - tol;
    });
  }

  function isPointAtMainRoadIntersection(tx, edgeZ, walkableRoads) {
    const sign = edgeZ < 0 ? -1 : 1;
    const probeZ = edgeZ + sign * 8;
    return walkableRoads.some(r => {
      const rw = ((r.tilesW || 1) * GRID_SIZE) * 0.5;
      const rd = ((r.tilesD || 1) * GRID_SIZE) * 0.5;
      return Math.abs(tx - r.x) < rw - 1 && Math.abs(probeZ - r.z) < rd + 2;
    });
  }

  function getRoadNeighbors(x, z, tilesW, tilesD) {
    const hw = (tilesW * GRID_SIZE) * 0.5, hd = (tilesD * GRID_SIZE) * 0.5;
    const allList = getSavedBuildings();
    const hasPlaza = allList.some(b => b.type === "central_plaza");
    const roads = allList.filter(b => isWalkablePathType(b.type));

    const hasRoadAt = (tx, tz) => hasWalkableRoadAtPoint(tx, tz, allList, hasPlaza, roads, true, 1);

    return {
      n: hasRoadAt(x, z - hd - 4) || (hasPlaza && Math.hypot(x, z - hd) <= PLAZA_OUTER_R + 4),
      s: hasRoadAt(x, z + hd + 4) || (hasPlaza && Math.hypot(x, z + hd) <= PLAZA_OUTER_R + 4),
      e: hasRoadAt(x + hw + 4, z) || (hasPlaza && Math.hypot(x + hw, z) <= PLAZA_OUTER_R + 4),
      w: hasRoadAt(x - hw - 4, z) || (hasPlaza && Math.hypot(x - hw, z) <= PLAZA_OUTER_R + 4)
    };
  }

  function createRoadTileCanvas() {
    const c = document.createElement("canvas"); c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#ddb277"; ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "rgba(150, 106, 56, 0.28)"; ctx.lineWidth = 2; ctx.strokeRect(1, 1, 126, 126);
    [[28, 30, 11, 5, 0.15], [88, 26, 10, 5, -0.2], [62, 66, 12, 5, 0.08], [34, 96, 10, 5, -0.12], [96, 92, 11, 5, 0.18]].forEach(([bx, by, bw, bh, rot]) => {
      ctx.save(); ctx.translate(bx, by); ctx.rotate(rot);
      ctx.fillStyle = "rgba(115, 76, 36, 0.35)"; ctx.fillRect(-bw / 2 + 1, -bh / 2 + 2, bw, bh);
      ctx.fillStyle = "#f2d8a8"; ctx.fillRect(-bw / 2, -bh / 2, bw, bh); ctx.restore();
    });
    return c;
  }

  function getDirtRoadTexture(THREE, repeatX = 1, repeatY = 1) {
    if (repeatX === 1 && repeatY === 1 && cachedDirtRoadTex) return cachedDirtRoadTex;
    const key = `${repeatX}_${repeatY}`;
    if (cachedDirtRoadTexMap.has(key)) return cachedDirtRoadTexMap.get(key);
    const tex = applyTexQuality(new THREE.CanvasTexture(createRoadTileCanvas()));
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(repeatX, repeatY);
    if (repeatX === 1 && repeatY === 1) cachedDirtRoadTex = tex;
    cachedDirtRoadTexMap.set(key, tex);
    return tex;
  }

  function getStonePavingTexture(THREE, repeatX = 1, repeatY = 1) {
    const key = `${repeatX}_${repeatY}`;
    if (cachedStonePavingTexMap.has(key)) return cachedStonePavingTexMap.get(key);
    const c = document.createElement("canvas"); c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#8c8376"; ctx.fillRect(0, 0, 128, 128);
    for (let r = 0; r < 8; r++) {
      const y = r * 16, off = (r % 2) * 12;
      for (let col = -1; col < 6; col++) {
        const shade = 166 + ((r * 17 + col * 23) % 28);
        ctx.fillStyle = `rgb(${shade}, ${shade - 7}, ${shade - 18})`;
        ctx.fillRect(col * 24 + off + 1.5, y + 1.5, 21, 13);
      }
    }
    const tex = applyTexQuality(new THREE.CanvasTexture(c));
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(repeatX, repeatY);
    cachedStonePavingTexMap.set(key, tex);
    return tex;
  }

  function getChannelWaterTexture(THREE) {
    if (cachedChannelWaterTex) return cachedChannelWaterTex;
    const c = document.createElement("canvas"); c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#1694b5"; ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 45; i++) {
      ctx.fillStyle = i % 2 === 0 ? "rgba(195, 245, 255, 0.55)" : "rgba(10, 96, 128, 0.38)";
      ctx.fillRect(Math.random() * 110, Math.random() * 124, 14 + Math.random() * 26, 2.5);
    }
    const tex = applyTexQuality(new THREE.CanvasTexture(c));
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 1);
    cachedChannelWaterTex = tex; return tex;
  }

  function getSharedRoadCurbMaterial(THREE) {
    if (!sharedRoadCurbMat) {
      sharedRoadCurbMat = new THREE.MeshStandardMaterial({ color: 0x8e653a, roughness: 0.92, metalness: 0.0 });
      sharedRoadCurbMat.userData = { isShared: true };
    }
    return sharedRoadCurbMat;
  }

  function getSharedChannelStoneMaterial(THREE) {
    if (!sharedChannelStoneMat) {
      sharedChannelStoneMat = new THREE.MeshStandardMaterial({ color: 0x766e62, roughness: 0.92, metalness: 0.02 });
      sharedChannelStoneMat.userData = { isShared: true };
    }
    return sharedChannelStoneMat;
  }

  function getSharedDryChannelMaterial(THREE) {
    if (!sharedDryChannelMat) {
      sharedDryChannelMat = new THREE.MeshStandardMaterial({
        color: 0x8c7a5e,
        roughness: 0.96,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      });
      sharedDryChannelMat.userData = { isShared: true };
    }
    return sharedDryChannelMat;
  }

  function getSharedChannelWaterMaterial(THREE) {
    if (!sharedChannelWaterMat) {
      sharedChannelWaterMat = new THREE.MeshStandardMaterial({
        map: getChannelWaterTexture(THREE),
        color: 0x38bdf8,
        emissive: 0x0369a1,
        emissiveIntensity: 0.22,
        roughness: 0.15,
        metalness: 0.18,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
      });
      sharedChannelWaterMat.userData = { isShared: true };
    }
    return sharedChannelWaterMat;
  }

  function getSharedPoolWaterMaterial(THREE) {
    if (!sharedPoolWaterMat) {
      if (!cachedPoolWaterTex) {
        const c = document.createElement("canvas"); c.width = 128; c.height = 128;
        const ctx = c.getContext("2d");
        ctx.fillStyle = "#0ea5e9"; ctx.fillRect(0, 0, 128, 128);
        ctx.strokeStyle = "rgba(224,242,254,0.45)"; ctx.lineWidth = 2.5;
        [18, 34, 50].forEach(r => { ctx.beginPath(); ctx.arc(64, 64, r, 0, Math.PI * 2); ctx.stroke(); });
        cachedPoolWaterTex = applyTexQuality(new THREE.CanvasTexture(c));
        cachedPoolWaterTex.wrapS = cachedPoolWaterTex.wrapT = THREE.RepeatWrapping;
      }
      sharedPoolWaterMat = new THREE.MeshStandardMaterial({
        map: cachedPoolWaterTex,
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.28,
        roughness: 0.14,
        metalness: 0.22
      });
      sharedPoolWaterMat.userData = { isShared: true };
    }
    return sharedPoolWaterMat;
  }

  function updateWaterChannels(dt, nowSec) {
    if (cachedChannelWaterTex) {
      cachedChannelWaterTex.offset.x -= dt * 1.15;
      cachedChannelWaterTex.offset.y = Math.sin(nowSec * 3.0) * 0.10;
    }
    if (cachedPoolWaterTex) {
      cachedPoolWaterTex.offset.x = Math.sin(nowSec * 0.8) * 0.08;
      cachedPoolWaterTex.offset.y = Math.cos(nowSec * 0.9) * 0.08;
    }
    for (let i = animatedFountains.length - 1; i >= 0; i--) {
      const f = animatedFountains[i];
      if (!f || !f.parent) { animatedFountains.splice(i, 1); continue; }
      f.scale.y = 0.85 + Math.sin(nowSec * 7.5 + i) * 0.22;
      f.rotation.y += dt * 2.4;
    }
  }

  function createKahgelCanvas(baseHex, patchRGB, strawLight, strawDark) {
    const c = document.createElement("canvas"); c.width = 256; c.height = 256;
    const ctx = c.getContext("2d"); ctx.fillStyle = baseHex; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 140; i++) {
      const x = Math.random() * 256, y = Math.random() * 256, r = 6 + Math.random() * 22, d = (Math.random() - 0.5) * 18;
      ctx.fillStyle = `rgba(${patchRGB[0] + d}, ${patchRGB[1] + d}, ${patchRGB[2] + d}, 0.22)`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 680; i++) {
      const len = 1.6 + Math.random() * 3.0;
      ctx.save(); ctx.translate(Math.random() * 256, Math.random() * 256); ctx.rotate(Math.random() * Math.PI);
      ctx.fillStyle = i % 3 === 0 ? strawLight : strawDark;
      ctx.fillRect(-len * 0.5, -0.4, len, 0.8); ctx.restore();
    }
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 2 === 0 ? "rgba(80, 56, 28, 0.14)" : "rgba(255, 240, 200, 0.12)";
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.2, 1.2);
    }
    return c;
  }

  function getKahgelTexture(THREE) {
    if (cachedKahgelTex) return cachedKahgelTex;
    const tex = applyTexQuality(new THREE.CanvasTexture(createKahgelCanvas("#d4b17f", [210, 174, 122], "rgba(248, 228, 172, 0.72)", "rgba(150, 112, 62, 0.48)")));
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 3); cachedKahgelTex = tex; return tex;
  }

  function getKahgelDarkTexture(THREE) {
    if (cachedKahgelDarkTex) return cachedKahgelDarkTex;
    const tex = applyTexQuality(new THREE.CanvasTexture(createKahgelCanvas("#bc9460", [184, 144, 92], "rgba(238, 212, 152, 0.65)", "rgba(122, 88, 48, 0.52)")));
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(3, 3); cachedKahgelDarkTex = tex; return tex;
  }

  function getFiredBrickTexture(THREE) {
    if (cachedFiredBrickTex) return cachedFiredBrickTex;
    const c = document.createElement("canvas"); c.width = 256; c.height = 256;
    const ctx = c.getContext("2d"); ctx.fillStyle = "#b87444"; ctx.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 16; r++) {
      const y = r * 16, off = (r % 2) * 16;
      for (let col = -1; col < 9; col++) { const s = (Math.random() - 0.5) * 18; ctx.fillStyle = `rgb(${192 + s}, ${126 + s}, ${76 + s})`; ctx.fillRect(col * 32 + off + 1.5, y + 1.5, 29, 13); }
      ctx.fillStyle = "rgba(72, 46, 26, 0.45)"; ctx.fillRect(0, y, 256, 1.5);
    }
    const tex = applyTexQuality(new THREE.CanvasTexture(c)); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2); cachedFiredBrickTex = tex; return tex;
  }

  function getDressedStoneTexture(THREE) {
    if (cachedDressedStoneTex) return cachedDressedStoneTex;
    const c = document.createElement("canvas"); c.width = 256; c.height = 256;
    const ctx = c.getContext("2d"); ctx.fillStyle = "#cfc7b8"; ctx.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 8; r++) {
      const y = r * 32, off = (r % 2) * 32;
      for (let col = -1; col < 5; col++) { const s = (Math.random() - 0.5) * 16; ctx.fillStyle = `rgb(${212 + s}, ${204 + s}, ${188 + s})`; ctx.fillRect(col * 64 + off + 2, y + 2, 60, 28); }
      ctx.fillStyle = "rgba(110, 102, 90, 0.45)"; ctx.fillRect(0, y, 256, 2);
    }
    const tex = applyTexQuality(new THREE.CanvasTexture(c)); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2); cachedDressedStoneTex = tex; return tex;
  }

  function getWoodDoorTexture(THREE) {
    if (cachedWoodDoorTex) return cachedWoodDoorTex;
    const c = document.createElement("canvas"); c.width = 128; c.height = 192;
    const ctx = c.getContext("2d"); ctx.fillStyle = "#4b2c16"; ctx.fillRect(0, 0, 128, 192);
    for (let x = 0; x < 128; x += 21) { ctx.fillStyle = x % 42 === 0 ? "#56341c" : "#442712"; ctx.fillRect(x + 1, 0, 19, 192); }
    ctx.fillStyle = "#221106"; ctx.fillRect(62, 0, 4, 192);
    [34, 96, 158].forEach(y => { ctx.fillStyle = "#2f1b0d"; ctx.fillRect(4, y, 120, 12); ctx.fillStyle = "#cbd5e1"; for (let x = 14; x < 120; x += 24) { ctx.beginPath(); ctx.arc(x, y + 6, 3, 0, Math.PI * 2); ctx.fill(); } });
    cachedWoodDoorTex = applyTexQuality(new THREE.CanvasTexture(c)); return cachedWoodDoorTex;
  }

  function getLatticeWindowTexture(THREE) {
    if (cachedWindowTex) return cachedWindowTex;
    const c = document.createElement("canvas"); c.width = 128; c.height = 128;
    const ctx = c.getContext("2d"); ctx.fillStyle = "#4a2810"; ctx.fillRect(0, 0, 128, 128);
    const colors = ["#b48a3c", "#2d6f8e", "#a85a2a", "#326e48"];
    for (let r = 0; r < 4; r++) for (let col = 0; col < 4; col++) { ctx.fillStyle = colors[(r + col) % colors.length]; ctx.fillRect(col * 32 + 5, r * 32 + 5, 22, 22); }
    ctx.strokeStyle = "#3a1c08"; ctx.lineWidth = 7; ctx.strokeRect(3, 3, 122, 122);
    cachedWindowTex = applyTexQuality(new THREE.CanvasTexture(c)); return cachedWindowTex;
  }

  function registerWindowMat(mat, isPreview) { if (!isPreview && !nightWindowMats.includes(mat)) nightWindowMats.push(mat); mat.emissiveIntensity = isNightNow ? 0.95 : 0.0; return mat; }

  function setNightLighting(isNight) {
    const next = Boolean(isNight); if (next === isNightNow) return;
    isNightNow = next;
    for (let i = nightWindowMats.length - 1; i >= 0; i--) { const m = nightWindowMats[i]; if (!m) { nightWindowMats.splice(i, 1); continue; } m.emissiveIntensity = isNightNow ? 0.95 : 0.0; }
  }

  function getIranFlagTexture(THREE) {
    if (cachedIranFlagTex) return cachedIranFlagTex;
    const c = document.createElement("canvas"); c.width = 128; c.height = 84;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#239f40"; ctx.fillRect(0, 0, 128, 28); ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 28, 128, 28); ctx.fillStyle = "#da0000"; ctx.fillRect(0, 56, 128, 28);
    ctx.fillStyle = "#da0000"; ctx.beginPath(); ctx.arc(64, 42, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(64, 41, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#da0000"; ctx.fillRect(62.5, 33, 3, 18);
    cachedIranFlagTex = applyTexQuality(new THREE.CanvasTexture(c)); return cachedIranFlagTex;
  }

  function getPortraitTexture(THREE, fileName) {
    if (fileName === "khamenei.jpg" && cachedKhameneiTex) return cachedKhameneiTex;
    if (fileName === "khomeini.jpg" && cachedKhomeiniTex) return cachedKhomeiniTex;
    if (fileName === "mojtaba.jpg" && cachedMojtabaTex) return cachedMojtabaTex;
    const tex = applyTexQuality(new THREE.TextureLoader().load(fileName));
    if (fileName === "khamenei.jpg") cachedKhameneiTex = tex; else if (fileName === "khomeini.jpg") cachedKhomeiniTex = tex; else if (fileName === "mojtaba.jpg") cachedMojtabaTex = tex;
    return tex;
  }

  function getWarningIconTexture(THREE, kind) {
    if (kind === "water" && cachedWarnWaterTex) return cachedWarnWaterTex;
    if (kind === "road" && cachedWarnRoadTex) return cachedWarnRoadTex;
    const c = document.createElement("canvas"); c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    ctx.beginPath(); ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.fillStyle = kind === "water" ? "rgba(14, 116, 144, 0.94)" : "rgba(180, 83, 9, 0.94)";
    ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = "#fef08a"; ctx.stroke();
    ctx.font = "bold 58px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(kind === "water" ? "💧" : "🛣️", 64, 68);
    const tex = new THREE.CanvasTexture(c);
    if (kind === "water") cachedWarnWaterTex = tex; else cachedWarnRoadTex = tex;
    return tex;
  }

  function createWarningSprites(THREE, needsRoad, needsWater, heightY = 75, badgeScale = 30) {
    const grp = new THREE.Group(); grp.name = "warningBadges";
    const items = []; if (needsRoad) items.push("road"); if (needsWater) items.push("water");
    items.forEach((kind, idx) => {
      const mat = new THREE.SpriteMaterial({ map: getWarningIconTexture(THREE, kind), transparent: true, depthTest: false });
      const sp = new THREE.Sprite(mat);
      const gap = badgeScale * 0.65;
      const xOff = items.length === 2 ? (idx === 0 ? -gap : gap) : 0;
      sp.position.set(xOff, heightY, 0);
      sp.scale.set(badgeScale, badgeScale, 1);
      sp.renderOrder = 900;
      grp.add(sp);
    });
    return grp;
  }

  let sharedSparkMat = null;
  function createSingleWorker(THREE) {
    const woodMat = getSharedMat(THREE, 0x7c4d25, { roughness: 0.85 });
    const tunicMat = getSharedMat(THREE, 0x1d4ed8, { roughness: 0.8 });
    const skinMat = getSharedMat(THREE, 0xf1c27d, { roughness: 0.75 });
    const hatMat = getSharedMat(THREE, 0xfef3c7, { roughness: 0.8 });
    const ironMat = getSharedMat(THREE, 0xcbd5e1, { metalness: 0.6, roughness: 0.35 });
    if (!sharedSparkMat) { sharedSparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047 }); sharedSparkMat.userData = { isShared: true }; }
    const sparkMat = sharedSparkMat;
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

  function createConstructionOverlay(THREE, buildingObj, halfSpan) {
    const group = new THREE.Group(), woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4d25, roughness: 0.85 });
    const s = halfSpan + 8, poleH = Math.min(72, Math.max(32, halfSpan * 0.32));
    [[-s, -s], [s, -s], [-s, s], [s, s]].forEach(([px, pz]) => { const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2, poleH, 5), woodMat); pole.position.set(px, poleH * 0.5, pz); group.add(pole); });
    const bN = new THREE.Mesh(new THREE.BoxGeometry(s * 2, 2, 2), woodMat); bN.position.set(0, poleH * 0.7, -s);
    const bS = new THREE.Mesh(new THREE.BoxGeometry(s * 2, 2, 2), woodMat); bS.position.set(0, poleH * 0.7, s);
    group.add(bN, bS);
    const workers = [], distOut = halfSpan + 16;
    [{ x: -halfSpan * 0.35, z: distOut, rotY: Math.PI }, { x: halfSpan * 0.35, z: distOut, rotY: Math.PI }].forEach(wp => {
      const w = createSingleWorker(THREE); w.group.position.set(wp.x, 0, wp.z); w.group.rotation.y = wp.rotY; group.add(w.group); workers.push(w);
    });
    return { group, workers, buildingObj };
  }

  function createStaticGateGuard(THREE) {
    const g = new THREE.Group();
    const bootMat = getSharedMat(THREE, 0x29180c, { roughness: 0.85 }), robeMat = getSharedMat(THREE, 0x7f1d1d, { roughness: 0.72 });
    const goldMat = getSharedMat(THREE, 0xfacc15, { metalness: 0.6, roughness: 0.35 }), skinMat = getSharedMat(THREE, 0xf1c27d, { roughness: 0.72 });
    const woodMat = getSharedMat(THREE, 0x5c3a21, { roughness: 0.8 }), steelMat = getSharedMat(THREE, 0xe2e8f0, { metalness: 0.75, roughness: 0.28 });
    const legs = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 7, 6), bootMat); legs.position.y = 3.5;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 9, 7), robeMat); torso.position.y = 11;
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 3.9, 1.4, 7), goldMat); belt.position.y = 8;
    const head = new THREE.Mesh(new THREE.SphereGeometry(2.5, 7, 7), skinMat); head.position.y = 17.5;
    const helmet = new THREE.Mesh(new THREE.ConeGeometry(2.8, 4.2, 7), goldMat); helmet.position.y = 20.5;
    const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 28, 5), woodMat); spear.position.set(4.2, 14, 1);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(1.3, 4.5, 5), steelMat); tip.position.set(4.2, 29.5, 1);
    g.add(legs, torso, belt, head, helmet, spear, tip); return g;
  }

  // راه هوشمند + نوار قهوه‌ای و جوی آب دقیق خانه به خانه (بدون رسم نوار یا جوی در تقاطع‌ها)
  function createRoadMesh(THREE, type, isPreview = false, tilesW = 1, tilesD = 1, posX = null, posZ = null, hasChannel = false, hasPaving = false) {
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const w = tilesW * GRID_SIZE, d = tilesD * GRID_SIZE, h = 2.4;
    const hw = w * 0.5, hd = d * 0.5;

    const roadTex = hasPaving ? getStonePavingTexture(THREE, tilesW, tilesD) : getDirtRoadTexture(THREE, tilesW, tilesD);
    const topMat = isPreview
      ? new THREE.MeshStandardMaterial({
          map: roadTex, roughness: 0.9, metalness: 0.0, transparent: true, opacity: 0.78,
          polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
        })
      : getSharedMat(THREE, 0xffffff, {
          map: roadTex, roughness: 0.9, metalness: 0.0,
          polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
        });
    const curbMat = isPreview
      ? new THREE.MeshStandardMaterial({ color: 0x8e653a, roughness: 0.92, metalness: 0.0, transparent: true, opacity: 0.78 })
      : getSharedRoadCurbMaterial(THREE);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), topMat);
    slab.position.set(0, h * 0.5, 0); slab.receiveShadow = !isPreview;
    buildingGroup.add(slab);

    const curbW = 2.6, curbH = 1.35, chW = 3.2;
    const chStoneMat = hasChannel ? (isPreview ? new THREE.MeshStandardMaterial({ color: 0x766e62, roughness: 0.92, transparent: true, opacity: 0.78 }) : getSharedChannelStoneMaterial(THREE)) : null;
    let isThisRoadWatered = true;
    if (hasChannel && !isPreview && posX !== null && posZ !== null) {
      const netChk = computeWateredChannelNetwork();
      const rdObj = getSavedBuildings().find(b => isRoadType(b.type) && Math.abs(b.x - posX) < 4 && Math.abs(b.z - posZ) < 4);
      isThisRoadWatered = rdObj ? netChk.wateredKeys.has("road:" + rdObj.id) : !isDroughtNow();
    }
    const chWaterMat = hasChannel ? (isPreview ? new THREE.MeshStandardMaterial({ map: getChannelWaterTexture(THREE), color: 0x38bdf8, roughness: 0.18, metalness: 0.15, transparent: true, opacity: 0.78 }) : (isThisRoadWatered ? getSharedChannelWaterMaterial(THREE) : getSharedDryChannelMaterial(THREE))) : null;

    const canCheckNeighbors = (!isPreview && posX !== null && posZ !== null);
    const allList = canCheckNeighbors ? getSavedBuildings() : [];
    const hasPlaza = canCheckNeighbors ? allList.some(b => b.type === "central_plaza") : false;
    const walkableRoads = canCheckNeighbors ? allList.filter(b => isWalkablePathType(b.type)) : [];

    const addEdgeRun = (isHoriz, sign, startIdx, endIdx) => {
      const count = endIdx - startIdx;
      if (count <= 0) return;
      const runLen = count * GRID_SIZE;
      const totalLen = isHoriz ? w : d;
      const runCenter = (-totalLen * 0.5) + (startIdx + count * 0.5) * GRID_SIZE;
      const edgeOffset = ((isHoriz ? d : w) * 0.5) - curbW * 0.5;

      const curb = new THREE.Mesh(new THREE.BoxGeometry(isHoriz ? runLen : curbW, curbH, isHoriz ? curbW : runLen), curbMat);
      curb.position.set(isHoriz ? runCenter : sign * edgeOffset, h + curbH * 0.5, isHoriz ? sign * edgeOffset : runCenter);
      buildingGroup.add(curb);

      if (hasChannel && chStoneMat && chWaterMat) {
        const innerOff = edgeOffset - curbW * 0.5 - chW * 0.5;
        const bed = new THREE.Mesh(new THREE.BoxGeometry(isHoriz ? runLen : chW + 0.8, 0.7, isHoriz ? chW + 0.8 : runLen), chStoneMat);
        bed.position.set(isHoriz ? runCenter : sign * innerOff, h + 0.35, isHoriz ? sign * innerOff : runCenter);
        const water = new THREE.Mesh(new THREE.BoxGeometry(isHoriz ? runLen : chW - 0.5, 0.4, isHoriz ? chW - 0.5 : runLen), chWaterMat);
        water.position.set(isHoriz ? runCenter : sign * innerOff, h + 0.85, isHoriz ? sign * innerOff : runCenter);
        buildingGroup.add(bed, water);
      }
    };

    const buildEdgeWithIntersectionCheck = (isHoriz, sign) => {
      const tileCount = isHoriz ? tilesW : tilesD;
      if (!canCheckNeighbors) {
        addEdgeRun(isHoriz, sign, 0, tileCount);
        return;
      }
      let runStart = -1;
      for (let i = 0; i < tileCount; i++) {
        const localAlong = (-(tileCount * GRID_SIZE) * 0.5) + (i + 0.5) * GRID_SIZE;
        const probeX = isHoriz ? (posX + localAlong) : (posX + sign * (hw + 6));
        const probeZ = isHoriz ? (posZ + sign * (hd + 6)) : (posZ + localAlong);
        const hasIntersection = hasWalkableRoadAtPoint(probeX, probeZ, allList, hasPlaza, walkableRoads, true, 1);

        if (!hasIntersection) {
          if (runStart === -1) runStart = i;
        } else if (runStart !== -1) {
          addEdgeRun(isHoriz, sign, runStart, i);
          runStart = -1;
        }
      }
      if (runStart !== -1) {
        addEdgeRun(isHoriz, sign, runStart, tileCount);
      }
    };

    buildEdgeWithIntersectionCheck(true, -1); // شمال
    buildEdgeWithIntersectionCheck(true, 1);  // جنوب
    buildEdgeWithIntersectionCheck(false, 1); // شرق
    buildEdgeWithIntersectionCheck(false, -1);// غرب

    if (isPreview) root.userData.previewMats = [topMat, curbMat];
    return root;
  }

  // کانال / رشته قنات
  function createQanatChannelMesh(THREE, isPreview = false, posX = null, posZ = null) {
    const root = createRoadMesh(THREE, "road_small", isPreview, 1, 1, posX, posZ, false);
    const body = root.getObjectByName("buildingBody");
    const rimMat = isPreview
      ? new THREE.MeshStandardMaterial({ color: 0xa68252, map: getKahgelDarkTexture(THREE), roughness: 0.92, transparent: true, opacity: 0.75 })
      : getSharedMat(THREE, 0xa68252, { map: getKahgelDarkTexture(THREE), roughness: 0.92 });
    const holeMat = isPreview
      ? new THREE.MeshStandardMaterial({ color: 0x1c140d, roughness: 0.98, transparent: true, opacity: 0.75 })
      : getSharedMat(THREE, 0x1c140d, { roughness: 0.98 });
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 7.2, 2.2, 10), rimMat); rim.position.set(0, 3.2, 0);
    const hole = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 2.5, 10), holeMat); hole.position.set(0, 3.3, 0);
    body.add(rim, hole);
    if (isPreview && root.userData.previewMats) root.userData.previewMats.push(rimMat, holeMat);
    return root;
  }

  // مادرچاه قنات (۳ سطح ارتقا)
  function createQanatMotherWellMesh(THREE, level = 1, isPreview = false) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => {
      if (!isPreview && (!opts || opts.emissive === undefined)) {
        return getSharedMat(THREE, color, Object.assign({ roughness: 0.9, metalness: 0.04 }, opts));
      }
      const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.9, metalness: 0.04, transparent, opacity }, opts));
      if (isPreview) previewMats.push(m);
      return m;
    };

    const matEarth = mkMat(0xb8925e, { map: getKahgelDarkTexture(THREE) });
    const matKahgel = mkMat(0xd6b07a, { map: getKahgelTexture(THREE) });
    const matStone = mkMat(0x9a9184, { map: getDressedStoneTexture(THREE) });
    const matBrick = mkMat(0xc07a47, { map: getFiredBrickTexture(THREE) });
    const matDark = mkMat(0x140e09, { roughness: 0.98 });
    const matWood = mkMat(0x5c381c, { roughness: 0.82 });
    const matRope = mkMat(0xd9be8a, { roughness: 0.92 });
    const matGlow = registerWindowMat(mkMat(0xffe082, { emissive: 0xffb300 }), isPreview);

    const pad = new THREE.Mesh(new THREE.BoxGeometry(108, 4.5, 108), matEarth);
    pad.position.y = 2.25;
    if (!isPreview) pad.receiveShadow = true;
    buildingGroup.add(pad);

    const mound = new THREE.Mesh(new THREE.CylinderGeometry(36, 48, 15, 16), matEarth);
    mound.position.y = 11.5;
    if (!isPreview) { mound.castShadow = true; mound.receiveShadow = true; }
    buildingGroup.add(mound);

    const stoneRim = new THREE.Mesh(new THREE.CylinderGeometry(23, 27, 10, 14), lvl >= 2 ? matBrick : matStone);
    stoneRim.position.y = 21;
    if (!isPreview) stoneRim.castShadow = true;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 16.5, 11, 14), matDark);
    shaft.position.y = 21.4;
    buildingGroup.add(stoneRim, shaft);

    [-22, 22].forEach(px => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.2, 38, 6), matWood);
      post.position.set(px, 34, 0);
      if (!isPreview) post.castShadow = true;
      const brace = new THREE.Mesh(new THREE.BoxGeometry(3.2, 22, 3.2), matWood);
      brace.position.set(px * 1.18, 25, 0);
      brace.rotation.z = px < 0 ? -0.35 : 0.35;
      buildingGroup.add(post, brace);
    });

    const axle = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 52, 8), matWood);
    axle.rotation.z = Math.PI * 0.5;
    axle.position.set(0, 49, 0);

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 22, 10), matRope);
    drum.rotation.z = Math.PI * 0.5;
    drum.position.set(0, 49, 0);

    const wheel = new THREE.Mesh(new THREE.TorusGeometry(9.5, 1.5, 6, 14), matWood);
    wheel.rotation.y = Math.PI * 0.5;
    wheel.position.set(25, 49, 0);

    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 26, 5), matRope);
    rope.position.set(0, 35, 0);

    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 3.2, 6.5, 8), matWood);
    bucket.position.set(0, 26, 0);
    buildingGroup.add(axle, drum, wheel, rope, bucket);

    [[-35, 34, 10], [36, 32, 8.5], [-34, -34, 9]].forEach(([hx, hz, hr]) => {
      const pile = new THREE.Mesh(new THREE.SphereGeometry(hr, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), matKahgel);
      pile.scale.set(1.2, 0.65, 1.1);
      pile.position.set(hx, 4.5, hz);
      buildingGroup.add(pile);
    });

    const plankStack = new THREE.Mesh(new THREE.BoxGeometry(22, 4, 9), matWood);
    plankStack.position.set(32, 6.5, -34);
    plankStack.rotation.y = 0.25;
    buildingGroup.add(plankStack);

    if (lvl >= 2) {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(58, 3.5, 34), matKahgel);
      roof.position.set(0, 56, 0);
      if (!isPreview) roof.castShadow = true;
      buildingGroup.add(roof);
    }
    if (lvl >= 3) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(3.0, 8, 8), matGlow);
      lamp.position.set(0, 52.5, 15);
      buildingGroup.add(lamp);
    }

    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  // مظهر قنات (۳ سطح ارتقای ساختاری)
  function createQanatOutletMesh(THREE, level = 1, isPreview = false, posX = null, posZ = null) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = createRoadMesh(THREE, "road_small", isPreview, 1, 1, posX, posZ, true);
    const body = root.getObjectByName("buildingBody");
    const opacity = isPreview ? 0.72 : 1.0, transparent = isPreview;
    const mkMat = (color, opts = {}) => {
      if (!isPreview) return getSharedMat(THREE, color, Object.assign({ roughness: 0.88, metalness: 0.04 }, opts));
      const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.88, metalness: 0.04, transparent, opacity }, opts));
      if (root.userData.previewMats) root.userData.previewMats.push(m);
      return m;
    };

    const matStone = mkMat(0x9a9184, { map: getDressedStoneTexture(THREE) });
    const matBrick = mkMat(0xc07a47, { map: getFiredBrickTexture(THREE) });
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.25, metalness: 0.2 });
    const matGold = mkMat(0xfacc15, { roughness: 0.28, metalness: 0.72 });
    const matDark = mkMat(0x16100a, { roughness: 0.98 });
    const matWood = mkMat(0x6b401e, { roughness: 0.84 });
    const matWater = isPreview
      ? mkMat(0x38bdf8, { map: getChannelWaterTexture(THREE), roughness: 0.16, metalness: 0.15 })
      : getSharedChannelWaterMaterial(THREE);

    const wallH = lvl === 3 ? 9.0 : (lvl === 2 ? 7.6 : 6.2);
    const mouthWall = new THREE.Mesh(new THREE.BoxGeometry(16, wallH, 5.5), lvl >= 2 ? matBrick : matStone);
    mouthWall.position.set(0, 2.3 + wallH * 0.5, -12.5);
    if (lvl >= 2) {
      [-9.2, 9.2].forEach(px => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(2.6, wallH + 1.4, 6.4), matStone);
        pillar.position.set(px, 2.3 + (wallH + 1.4) * 0.5, -12.5);
        body.add(pillar);
      });
    }
    if (lvl >= 3) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(21, 2.0, 6.8), matTurquoise);
      cap.position.set(0, 2.3 + wallH + 1.2, -12.5);
      const crest = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3.6, 6), matGold);
      crest.position.set(0, 2.3 + wallH + 4.0, -12.5);
      body.add(cap, crest);
    }

    const mouthHole = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 6.2, 10, 1, false, 0, Math.PI), matDark);
    mouthHole.rotation.z = Math.PI * 0.5;
    mouthHole.rotation.y = Math.PI * 0.5;
    mouthHole.position.set(0, 3.0, -12.2);

    const channelBed = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.9, 28), matStone);
    channelBed.position.set(0, 2.75, 2.5);
    const waterStream = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.55, 28.5), matWater);
    waterStream.position.set(0, 3.35, 2.5);

    [-2.5, 2.5, 7.5].forEach(pz => {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(14.5, 0.8, 3.6), matWood);
      plank.position.set(0, 3.9, pz);
      body.add(plank);
    });

    body.add(mouthWall, mouthHole, channelBed, waterStream);
    return root;
  }

  // آب‌انبار سنتی (۳ سطح ارتقا)
  function createAbAnbarMesh(THREE, level = 1, isPreview = false) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => {
      if (!isPreview && (!opts || opts.emissive === undefined)) {
        return getSharedMat(THREE, color, Object.assign({ roughness: 0.88, metalness: 0.04 }, opts));
      }
      const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.88, metalness: 0.04, transparent, opacity }, opts));
      if (isPreview) previewMats.push(m);
      return m;
    };

    const matStone = mkMat(0xc4bbb0, { map: getDressedStoneTexture(THREE), roughness: 0.86 });
    const matBrick = mkMat(0xc47e4a, { map: getFiredBrickTexture(THREE), roughness: 0.84 });
    const matKahgel = mkMat(0xdeb982, { map: getKahgelTexture(THREE), roughness: 0.9 });
    const matKahgelDark = mkMat(0xbc915a, { map: getKahgelDarkTexture(THREE), roughness: 0.92 });
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.25, metalness: 0.22, emissive: 0x0369a1, emissiveIntensity: 0.22 });
    const matGold = mkMat(0xfacc15, { roughness: 0.28, metalness: 0.72 });
    const matWood = mkMat(0x5c381c, { roughness: 0.82 });
    const matDarkVoid = mkMat(0x1e150e, { roughness: 0.98 });
    const matDoor = mkMat(0xffffff, { map: getWoodDoorTexture(THREE), roughness: 0.72 });
    const matWater = mkMat(0x0ea5e9, { roughness: 0.16, metalness: 0.18, emissive: 0x0284c7, emissiveIntensity: 0.28 });
    const matClayJar = mkMat(0xb8663a, { roughness: 0.82 });
    const matGlow = registerWindowMat(mkMat(0xffe082, { emissive: 0xffb300, roughness: 0.2 }), isPreview);

    const addBox = (w, h, d, x, y, z, mat, cast = false) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; }
      else if (!isPreview) m.receiveShadow = true;
      buildingGroup.add(m);
      return m;
    };

    addBox(108, 4.5, 108, 0, 2.25, 0, matStone, false);
    addBox(100, 2.2, 100, 0, 5.5, 0, matKahgelDark, false);

    addBox(100, 5, 3.5, 0, 8.5, -48, matBrick, false);
    addBox(3.5, 5, 96, -48, 8.5, 0, matBrick, false);
    addBox(3.5, 5, 96, 48, 8.5, 0, matBrick, false);
    [[-48, -48], [48, -48], [-48, 48], [48, 48]].forEach(([cx, cz]) => {
      addBox(7, 9, 7, cx, 10, cz, matStone, false);
    });

    const drumBase = new THREE.Mesh(new THREE.CylinderGeometry(35, 38, 12, 20), matBrick);
    drumBase.position.set(0, 12, -4);
    if (!isPreview) { drumBase.castShadow = true; drumBase.receiveShadow = true; }
    buildingGroup.add(drumBase);

    const drumCollar = new THREE.Mesh(new THREE.CylinderGeometry(35.8, 35.8, 3.2, 20), lvl >= 2 ? matTurquoise : matKahgelDark);
    drumCollar.position.set(0, 18.8, -4);
    buildingGroup.add(drumCollar);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(34.5, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), lvl === 3 ? matBrick : matKahgel);
    dome.scale.set(1, 1.18, 1);
    dome.position.set(0, 17.5, -4);
    if (!isPreview) { dome.castShadow = true; dome.receiveShadow = true; }
    buildingGroup.add(dome);

    const domeRing = new THREE.Mesh(new THREE.TorusGeometry(27.5, 1.3, 6, 20), lvl >= 3 ? matGold : matKahgelDark);
    domeRing.rotation.x = Math.PI * 0.5;
    domeRing.position.set(0, 39, -4);
    buildingGroup.add(domeRing);

    const finialBase = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5.2, 5, 8), lvl >= 2 ? matTurquoise : matBrick);
    finialBase.position.set(0, 58.5, -4);
    const finialTip = new THREE.Mesh(new THREE.ConeGeometry(2.2, 9, 8), lvl >= 2 ? matGold : matBrick);
    finialTip.position.set(0, 65, -4);
    buildingGroup.add(finialBase, finialTip);

    const portalZ = 37;
    addBox(34, 28, 18, 0, 19.5, portalZ, matBrick, true);
    addBox(37, 3.2, 20, 0, 34.5, portalZ, lvl >= 2 ? matTurquoise : matKahgelDark, false);

    const archShape = new THREE.Shape();
    archShape.moveTo(-15, 0);
    archShape.lineTo(15, 0);
    archShape.absarc(0, 0, 15, 0, Math.PI, false);
    const archGeo = new THREE.ExtrudeGeometry(archShape, { depth: 18, bevelEnabled: false });
    archGeo.translate(0, 0, -9);
    const archWall = new THREE.Mesh(archGeo, matKahgel);
    archWall.position.set(0, 35, portalZ);
    buildingGroup.add(archWall);

    const trimShape = new THREE.Shape();
    trimShape.moveTo(-16.5, 0);
    trimShape.absarc(0, 0, 16.5, Math.PI, 0, true);
    trimShape.lineTo(13.2, 0);
    trimShape.absarc(0, 0, 13.2, 0, Math.PI, false);
    const trimGeo = new THREE.ExtrudeGeometry(trimShape, { depth: 19.5, bevelEnabled: false });
    trimGeo.translate(0, 0, -9.75);
    const archTrim = new THREE.Mesh(trimGeo, lvl >= 3 ? matGold : matTurquoise);
    archTrim.position.set(0, 35, portalZ);
    buildingGroup.add(archTrim);

    addBox(16, 20, 4, 0, 16, portalZ + 7.5, matDarkVoid, false);
    addBox(13, 17, 2, 0, 15, portalZ + 8.6, matDoor, false);
    for (let st = 0; st < 3; st++) {
      addBox(20, 1.8, 3.6, 0, 6.5 - st * 0.6, portalZ + 10.5 + st * 3.2, matStone, false);
    }

    const lanternRod = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 5, 5), matWood);
    lanternRod.position.set(0, 29, portalZ + 9.5);
    const lanternBulb = new THREE.Mesh(new THREE.SphereGeometry(2.1, 8, 8), matGlow);
    lanternBulb.position.set(0, 26, portalZ + 9.5);
    buildingGroup.add(lanternRod, lanternBulb);

    const troughOuter = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 4.6, 5.2, 10), matStone);
    troughOuter.position.set(-25, 9.2, 38);
    const troughWater = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.4, 1.2, 10), matWater);
    troughWater.position.set(-25, 11.6, 38);
    buildingGroup.add(troughOuter, troughWater);

    [[24, 37, 1.0], [29, 41, 0.78]].forEach(([jx, jz, sc]) => {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(2.2 * sc, 3.1 * sc, 6.5 * sc, 8), matClayJar);
      jar.position.set(jx, 6.5 + 3.2 * sc, jz);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.5 * sc, 1.1 * sc, 2.2 * sc, 8), matClayJar);
      neck.position.set(jx, 6.5 + 7.2 * sc, jz);
      buildingGroup.add(jar, neck);
    });

    const buildBadgir = (bx, bz) => {
      const bH = lvl === 3 ? 66 : (lvl === 2 ? 58 : 50);
      const bW = 15, bD = 12;
      const g = new THREE.Group();
      g.position.set(bx, 6.5, bz);

      const shaft = new THREE.Mesh(new THREE.BoxGeometry(bW, bH, bD), matKahgel);
      shaft.position.y = bH * 0.5;
      if (!isPreview) { shaft.castShadow = true; shaft.receiveShadow = true; }
      g.add(shaft);

      const plinth = new THREE.Mesh(new THREE.BoxGeometry(bW + 2.4, 8, bD + 2.4), matBrick);
      plinth.position.y = 4;
      g.add(plinth);

      const band = new THREE.Mesh(new THREE.BoxGeometry(bW + 1.2, 3.2, bD + 1.2), lvl >= 2 ? matTurquoise : matBrick);
      band.position.y = bH - 15;
      g.add(band);

      [bH * 0.42, bH * 0.62].forEach(py => {
        const poleX = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, bW + 5.5, 5), matWood);
        poleX.rotation.z = Math.PI * 0.5;
        poleX.position.y = py;
        const poleZ = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, bD + 5.5, 5), matWood);
        poleZ.rotation.x = Math.PI * 0.5;
        poleZ.position.y = py;
        g.add(poleX, poleZ);
      });

      const ventH = 11;
      const ventY = bH - 7.5;
      const ventCore = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.5, ventH, bD + 0.5), matDarkVoid);
      ventCore.position.y = ventY;
      g.add(ventCore);

      [-5.2, -1.7, 1.7, 5.2].forEach(vx => {
        const finF = new THREE.Mesh(new THREE.BoxGeometry(1.4, ventH + 1, 2.2), matKahgelDark);
        finF.position.set(vx, ventY, bD * 0.5);
        const finB = new THREE.Mesh(new THREE.BoxGeometry(1.4, ventH + 1, 2.2), matKahgelDark);
        finB.position.set(vx, ventY, -bD * 0.5);
        g.add(finF, finB);
      });
      [-3.6, 0, 3.6].forEach(vz => {
        const finL = new THREE.Mesh(new THREE.BoxGeometry(2.2, ventH + 1, 1.4), matKahgelDark);
        finL.position.set(-bW * 0.5, ventY, vz);
        const finR = new THREE.Mesh(new THREE.BoxGeometry(2.2, ventH + 1, 1.4), matKahgelDark);
        finR.position.set(bW * 0.5, ventY, vz);
        g.add(finL, finR);
      });

      const cap1 = new THREE.Mesh(new THREE.BoxGeometry(bW + 3.2, 3.2, bD + 3.2), matBrick);
      cap1.position.y = bH + 1.2;
      const cap2 = new THREE.Mesh(new THREE.BoxGeometry(bW + 1.2, 2.5, bD + 1.2), lvl === 3 ? matGold : (lvl === 2 ? matTurquoise : matKahgelDark));
      cap2.position.y = bH + 4;
      g.add(cap1, cap2);

      buildingGroup.add(g);
    };

    const badgirCoords = lvl >= 2
      ? [[-35, -34], [35, -34], [-35, 18], [35, 18]]
      : [[-35, -28], [35, -28]];
    badgirCoords.forEach(([bx, bz]) => buildBadgir(bx, bz));

    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  // انبار آذوقه و مصالح (۳ سطح ارتقا)
  function createWarehouseMesh(THREE, level = 1, isPreview = false) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => {
      if (!isPreview && (!opts || opts.emissive === undefined)) {
        return getSharedMat(THREE, color, Object.assign({ roughness: 0.88, metalness: 0.04 }, opts));
      }
      const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.88, metalness: 0.04, transparent, opacity }, opts));
      if (isPreview) previewMats.push(m);
      return m;
    };

    const matStone = mkMat(0xc5bdb0, { map: getDressedStoneTexture(THREE), roughness: 0.86 });
    const matBrick = mkMat(0xc27b47, { map: getFiredBrickTexture(THREE), roughness: 0.84 });
    const matKahgel = mkMat(0xdeb984, { map: getKahgelTexture(THREE), roughness: 0.9 });
    const matKahgelDark = mkMat(0xbb8f57, { map: getKahgelDarkTexture(THREE), roughness: 0.92 });
    const matWood = mkMat(0x6e421f, { roughness: 0.82 });
    const matWoodLight = mkMat(0x9a6434, { roughness: 0.8 });
    const matSack = mkMat(0xd6c29b, { roughness: 0.95 });
    const matClay = mkMat(0xb05f36, { roughness: 0.82 });
    const matIron = mkMat(0x475569, { metalness: 0.65, roughness: 0.4 });
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.25, metalness: 0.2 });
    const matGold = mkMat(0xfacc15, { roughness: 0.28, metalness: 0.7 });
    const matDoor = mkMat(0xffffff, { map: getWoodDoorTexture(THREE), roughness: 0.72 });
    const matWin = registerWindowMat(mkMat(0xffffff, { map: getLatticeWindowTexture(THREE), emissive: 0xf59e0b }), isPreview);
    const matGlow = registerWindowMat(mkMat(0xffe082, { emissive: 0xffb300, roughness: 0.2 }), isPreview);

    const addBox = (w, h, d, x, y, z, mat, cast = false) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; }
      else if (!isPreview) m.receiveShadow = true;
      buildingGroup.add(m);
      return m;
    };

    addBox(108, 5, 108, 0, 2.5, 0, matStone, false);
    addBox(98, 2, 34, 0, 5.8, 34, matKahgelDark, false);

    const hallH = lvl >= 3 ? 38 : (lvl === 2 ? 34 : 29);
    const hallW = 88, hallD = 62, hallZ = -12;
    addBox(hallW, hallH, hallD, 0, 5 + hallH * 0.5, hallZ, matKahgel, true);
    addBox(hallW + 2.4, 8, hallD + 2.4, 0, 9, hallZ, matStone, false);

    [-34, -12, 12, 34].forEach(bx => {
      addBox(7, hallH - 2, 4.5, bx, 5 + (hallH - 2) * 0.5, hallZ - hallD * 0.5 - 1.5, matBrick, false);
    });
    [-32, -12, 8].forEach(bz => {
      addBox(4.5, hallH - 2, 7, -hallW * 0.5 - 1.5, 5 + (hallH - 2) * 0.5, bz, matBrick, false);
      addBox(4.5, hallH - 2, 7, hallW * 0.5 + 1.5, 5 + (hallH - 2) * 0.5, bz, matBrick, false);
    });

    addBox(hallW + 3, 3.6, hallD + 3, 0, 5 + hallH + 1.4, hallZ, lvl >= 3 ? matTurquoise : matBrick, false);

    const roofBaseY = 5 + hallH + 3;
    [-27, 0, 27].forEach(vx => {
      const vault = new THREE.Mesh(new THREE.CylinderGeometry(13.5, 13.5, hallD + 2, 12, 1, false, 0, Math.PI), matKahgelDark);
      vault.rotation.y = Math.PI * 0.5;
      vault.rotation.z = Math.PI * 0.5;
      vault.position.set(vx, roofBaseY, hallZ);
      if (!isPreview) { vault.castShadow = true; vault.receiveShadow = true; }
      buildingGroup.add(vault);

      const ridge = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, hallD + 2.5), matBrick);
      ridge.position.set(vx, roofBaseY + 13.4, hallZ);
      buildingGroup.add(ridge);

      const cupola = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.4, 4.2, 8), matBrick);
      cupola.position.set(vx, roofBaseY + 15.2, hallZ);
      const cupolaCap = new THREE.Mesh(new THREE.ConeGeometry(4.5, 3.2, 8), lvl >= 2 ? matTurquoise : matKahgelDark);
      cupolaCap.position.set(vx, roofBaseY + 18.8, hallZ);
      buildingGroup.add(cupola, cupolaCap);
    });

    const frontZ = hallZ + hallD * 0.5;
    addBox(34, 26, 6, 0, 18, frontZ + 1.5, matBrick, true);
    addBox(24, 21, 3, 0, 15.5, frontZ + 4, matDoor, false);
    addBox(26, 4.5, 3.5, 0, 29, frontZ + 3.5, lvl >= 3 ? matGold : (lvl >= 2 ? matTurquoise : matWood), false);

    addBox(38, 2.4, 14, 0, 27.5, frontZ + 9.5, matWood, true);
    [-16, 16].forEach(px => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 22, 6), matWood);
      post.position.set(px, 16.5, frontZ + 14.5);
      buildingGroup.add(post);

      const lamp = new THREE.Mesh(new THREE.SphereGeometry(1.9, 8, 8), matGlow);
      lamp.position.set(px, 24.5, frontZ + 16.5);
      buildingGroup.add(lamp);
    });

    [-29, 29].forEach(wx => {
      addBox(11, 10, 2.2, wx, 21, frontZ + 0.8, matWin, false);
      addBox(13, 2, 3, wx, 15.5, frontZ + 1.2, matBrick, false);
    });

    const addCrate = (cx, cy, cz, s) => {
      addBox(s, s, s, cx, cy, cz, matWoodLight, true);
      addBox(s + 0.6, 1.4, s + 0.6, cx, cy + s * 0.28, cz, matWood, false);
      addBox(s + 0.6, 1.4, s + 0.6, cx, cy - s * 0.28, cz, matWood, false);
    };
    addCrate(-34, 12, 33, 11);
    addCrate(-21, 11, 35, 9.5);
    addCrate(-29, 21.5, 34, 8.5);

    [[26, 9.5, 32], [34, 9.5, 32], [30, 9.5, 39], [30, 14.5, 34]].forEach(([sx, sy, sz]) => {
      const sack = new THREE.Mesh(new THREE.SphereGeometry(4.4, 8, 7), matSack);
      sack.scale.set(1.15, 0.72, 1.0);
      sack.position.set(sx, sy, sz);
      if (!isPreview) sack.castShadow = true;
      buildingGroup.add(sack);
    });

    [[41, 38], [41, 29]].forEach(([jx, jz]) => {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 7.5, 8), matClay);
      jar.position.set(jx, 10.2, jz);
      buildingGroup.add(jar);
    });

    addBox(13, 3.5, 8, -36, 11.5, 44, matWood, false);
    [-40, -32].forEach(wx => {
      const wheel = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.75, 6, 10), matIron);
      wheel.rotation.y = Math.PI * 0.5;
      wheel.position.set(wx, 9.5, 44);
      buildingGroup.add(wheel);
    });

    if (lvl >= 2) {
      addBox(30, 14, 22, 0, roofBaseY + 12, hallZ + 12, matKahgel, true);
      addBox(32, 2.6, 24, 0, roofBaseY + 20, hallZ + 12, lvl === 3 ? matGold : matBrick, false);
      addBox(10, 7, 2, 0, roofBaseY + 12, hallZ + 23.4, matWin, false);
    }
    if (lvl >= 3) {
      [-44, 44].forEach(px => {
        const finial = new THREE.Mesh(new THREE.ConeGeometry(2.4, 8, 6), matGold);
        finial.position.set(px, 5 + hallH + 7, frontZ);
        buildingGroup.add(finial);
      });
    }

    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  // میدان مرکزی دایره‌ای (۳ سطح ارتقا)
  function createCentralPlazaMesh(THREE, level = 1, isPreview = false) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { if (!isPreview && (!opts || opts.emissive === undefined)) return getSharedMat(THREE, color, Object.assign({ roughness: 0.88, metalness: 0.04 }, opts)); const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.88, metalness: 0.04, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };

    const R = PLAZA_INNER_R;
    const matStone = mkMat(lvl === 3 ? 0xd9d2c5 : 0xb5aba0, { roughness: 0.84 }), matStoneDark = mkMat(0x8d8478, { roughness: 0.88 });
    const matKahgel = mkMat(0xdcb984, { map: getKahgelTexture(THREE), roughness: 0.9 }), matKahgelDark = mkMat(0xc0955e, { map: getKahgelDarkTexture(THREE), roughness: 0.92 });
    const matWater = mkMat(0x0ea5e9, { roughness: 0.22, metalness: 0.2, emissive: 0x0369a1, emissiveIntensity: 0.25 });
    const matTurquoise = mkMat(0x14b8a6, { roughness: 0.3, metalness: 0.2 }), matGold = mkMat(0xfacc15, { roughness: 0.28, metalness: 0.72 });
    const matGarden = mkMat(0x3f7d32, { roughness: 0.9 }), matCypress = mkMat(0x1f5c2e, { roughness: 0.85 });
    const matGlow = registerWindowMat(mkMat(0xffe082, { emissive: 0xffb300, roughness: 0.2 }), isPreview);

    const baseCylinder = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 10, 12, 36), matStoneDark); baseCylinder.position.y = 6; baseCylinder.receiveShadow = !isPreview;
    const innerFloor = new THREE.Mesh(new THREE.CylinderGeometry(R - 18, R - 18, 2.5, 36), matKahgel); innerFloor.position.y = 13.5; innerFloor.receiveShadow = !isPreview;
    const walk1 = new THREE.Mesh(new THREE.BoxGeometry(R * 1.9, 1.8, 74), matStone); walk1.position.y = 15.7;
    const walk2 = new THREE.Mesh(new THREE.BoxGeometry(74, 1.8, R * 1.9), matStone); walk2.position.y = 16.1;
    buildingGroup.add(baseCylinder, innerFloor, walk1, walk2);

    const wallH = 14, wallSegCount = 32;
    const segLenExact = (2 * Math.PI * (R - 10)) / wallSegCount - 0.8;
    for (let i = 0; i < wallSegCount; i++) {
      const ang = (i / wallSegCount) * Math.PI * 2;
      if ([0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].some(c => Math.abs(Math.atan2(Math.sin(ang - c), Math.cos(ang - c))) < 0.14)) continue;
      const alt = i % 2 === 0;
      const rOff = R - (alt ? 10 : 10.6);
      const hOff = wallH + (alt ? 0.35 : 0);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(13.5, hOff, segLenExact), alt ? matKahgelDark : matStone);
      seg.position.set(Math.cos(ang) * rOff, 12.2 + hOff * 0.5, Math.sin(ang) * rOff); seg.rotation.y = -ang;
      if (!isPreview) { seg.castShadow = true; seg.receiveShadow = true; }
      buildingGroup.add(seg);
    }

    [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].forEach(ang => {
      const stairGrp = new THREE.Group(); stairGrp.rotation.y = ang;
      for (let st = 0; st < 3; st++) { const step = new THREE.Mesh(new THREE.BoxGeometry(84, 4, 14), matStone); step.position.set(0, 2 + st * 4, R + 20 - st * 12); stairGrp.add(step); }
      [-48, 48].forEach(sx => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(16, 22, 16), matStoneDark); post.position.set(sx, 22, R - 8); stairGrp.add(post);
        if (lvl >= 2) { const lamp = new THREE.Mesh(new THREE.CylinderGeometry(4, 3, 10, 6), matGlow); lamp.position.set(sx, 38, R - 8); stairGrp.add(lamp); }
      });
      buildingGroup.add(stairGrp);
    });

    const poolR = lvl === 3 ? 136 : (lvl === 2 ? 122 : 108);
    const poolRim = new THREE.Mesh(new THREE.CylinderGeometry(poolR + 12, poolR + 16, 12, 16), lvl >= 2 ? matTurquoise : matStone); poolRim.position.y = 22;
    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(poolR, poolR, 10, 16), isPreview ? matWater : getSharedPoolWaterMaterial(THREE)); poolWater.position.y = 24;
    const fBase = new THREE.Mesh(new THREE.CylinderGeometry(20, 28, 22, 10), matStone); fBase.position.y = 30;
    buildingGroup.add(poolRim, poolWater, fBase);
    const fJetMain = new THREE.Mesh(new THREE.ConeGeometry(10, 28, 8), isPreview ? matWater : getSharedPoolWaterMaterial(THREE)); fJetMain.position.y = 52; buildingGroup.add(fJetMain); if (!isPreview) animatedFountains.push(fJetMain);
    if (lvl >= 2) { const fTier = new THREE.Mesh(new THREE.CylinderGeometry(36, 16, 10, 12), matTurquoise); fTier.position.y = 44; fJetMain.position.y = 64; fJetMain.scale.set(1.2, 1.25, 1.2); buildingGroup.add(fTier); }
    if (lvl >= 3) { const fGold = new THREE.Mesh(new THREE.SphereGeometry(10, 10, 8), matGold); fGold.position.y = 84; buildingGroup.add(fGold); }

    [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75].forEach(ang => {
      const qx = Math.cos(ang) * (R * 0.56), qz = Math.sin(ang) * (R * 0.56);
      const garden = new THREE.Mesh(new THREE.CylinderGeometry(92, 96, 5, 12), matGarden); garden.position.set(qx, 17.5, qz); buildingGroup.add(garden);
      (lvl >= 2 ? [[-30, -20, 48], [32, 18, 42], [0, 34, 38]] : [[-24, -14, 44], [26, 16, 38]]).forEach(([ox, oz, th]) => {
        const tree = new THREE.Mesh(new THREE.ConeGeometry(16, th, 7), matCypress); tree.position.set(qx + ox, 20 + th * 0.5, qz + oz); if (!isPreview) tree.castShadow = true; buildingGroup.add(tree);
      });
      const bench = new THREE.Mesh(new THREE.BoxGeometry(58, 9, 18), matStone); bench.position.set(Math.cos(ang) * (poolR + 58), 20.5, Math.sin(ang) * (poolR + 58)); bench.rotation.y = -ang + Math.PI * 0.5; buildingGroup.add(bench);
    });

    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  // میدان کوچک دایره‌ای (۳ سطح ارتقای ساختاری)
  function createSmallPlazaMesh(THREE, level = 1, isPreview = false) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { if (!isPreview && (!opts || opts.emissive === undefined)) return getSharedMat(THREE, color, Object.assign({ roughness: 0.88, metalness: 0.04 }, opts)); const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.88, metalness: 0.04, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };

    const R = 4 * GRID_SIZE;
    const matStone = mkMat(lvl === 3 ? 0xd9d2c5 : 0xb8afa2), matKahgel = mkMat(0xdcb984, { map: getKahgelTexture(THREE) }), matKahgelDark = mkMat(0xc0955e, { map: getKahgelDarkTexture(THREE) });
    const matWater = mkMat(0x0ea5e9, { roughness: 0.2, emissive: 0x0369a1, emissiveIntensity: 0.25 }), matTurquoise = mkMat(0x14b8a6, { roughness: 0.3 }), matGold = mkMat(0xfacc15, { metalness: 0.72, roughness: 0.28 }), matGarden = mkMat(0x3f7d32), matCypress = mkMat(0x1f5c2e);
    const matGlow = registerWindowMat(mkMat(0xffe082, { emissive: 0xffb300, roughness: 0.2 }), isPreview);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 4, 8, 20), matStone); base.position.y = 4; base.receiveShadow = !isPreview;
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(R - 8, R - 8, 2, 20), matKahgel); floor.position.y = 9.2;
    const poolRim = new THREE.Mesh(new THREE.CylinderGeometry(42, 46, 8, 12), lvl >= 2 ? matTurquoise : matKahgelDark); poolRim.position.y = 14;
    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(36, 36, 7, 12), matWater); poolWater.position.y = 15.2;
    buildingGroup.add(base, floor, poolRim, poolWater);

    if (lvl >= 2) {
      const fBase = new THREE.Mesh(new THREE.CylinderGeometry(7, 11, 12, 8), matStone); fBase.position.y = 20;
      const fJet = new THREE.Mesh(new THREE.ConeGeometry(6, 16, 8), matWater); fJet.position.y = 32;
      buildingGroup.add(fBase, fJet);
    }
    if (lvl >= 3) {
      const fCrown = new THREE.Mesh(new THREE.SphereGeometry(5, 8, 6), matGold); fCrown.position.y = 42;
      buildingGroup.add(fCrown);
    }

    [0.78, 2.35, 3.92, 5.50].forEach(ang => {
      const gx = Math.cos(ang) * 86, gz = Math.sin(ang) * 86;
      const g = new THREE.Mesh(new THREE.CylinderGeometry(24, 26, 4, 8), matGarden); g.position.set(gx, 12, gz);
      const t = new THREE.Mesh(new THREE.ConeGeometry(10, lvl >= 2 ? 38 : 32, 6), matCypress); t.position.set(gx, lvl >= 2 ? 31 : 28, gz); if (!isPreview) t.castShadow = true;
      const b = new THREE.Mesh(new THREE.BoxGeometry(26, 5, 10), matStone); b.position.set(Math.cos(ang) * 58, 13, Math.sin(ang) * 58); b.rotation.y = -ang + Math.PI * 0.5;
      buildingGroup.add(g, t, b);
      if (lvl >= 3) {
        const lPost = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 15, 6), matStone); lPost.position.set(Math.cos(ang) * 116, 16, Math.sin(ang) * 116);
        const lBulb = new THREE.Mesh(new THREE.SphereGeometry(2.6, 7, 7), matGlow); lBulb.position.set(Math.cos(ang) * 116, 25, Math.sin(ang) * 116);
        buildingGroup.add(lPost, lBulb);
      }
    });
    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  // چاه آب سنتی (۳ سطح ارتقا)
  function createWaterWellMesh(THREE, level = 1, isPreview = false) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { if (!isPreview && (!opts || opts.emissive === undefined)) return getSharedMat(THREE, color, Object.assign({ roughness: 0.88, metalness: 0.04 }, opts)); const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.88, metalness: 0.04, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };

    const matBase = mkMat(0xbfa072, { map: getKahgelDarkTexture(THREE) }), matStone = mkMat(lvl >= 2 ? 0xb4aba0 : 0x9a9286);
    const matKahgel = mkMat(0xdcb984, { map: getKahgelTexture(THREE) }), matWood = mkMat(0x5c381c);
    const matWater = mkMat(isDroughtNow() ? 0x5c4b36 : 0x0ea5e9, { roughness: 0.15, emissive: isDroughtNow() ? 0x000000 : 0x0369a1, emissiveIntensity: 0.35 });
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.25, metalness: 0.25 }), matGold = mkMat(0xfacc15, { metalness: 0.72, roughness: 0.26 });
    const matGlow = registerWindowMat(mkMat(0xffe082, { emissive: 0xffb300 }), isPreview);

    const pad = new THREE.Mesh(new THREE.BoxGeometry(36, 3, 36), matBase); pad.position.y = 1.5; pad.receiveShadow = !isPreview;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(11, 13, 11, 12), lvl >= 3 ? matTurquoise : matStone); rim.position.y = 8; if (!isPreview) rim.castShadow = true;
    const water = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 1.5, 12), matWater); water.position.y = 13.5;
    buildingGroup.add(pad, rim, water);

    [-10, 10].forEach(px => { const post = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, lvl >= 2 ? 26 : 22, 6), lvl >= 2 ? matKahgel : matWood); post.position.set(px, lvl >= 2 ? 16 : 14, 0); buildingGroup.add(post); });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(25, 2.5, 3), matWood); beam.position.set(0, lvl >= 2 ? 29 : 25, 0);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 11, 5), matKahgel); rope.position.set(0, 21, 0);
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 2.2, 4.5, 7), matWood); bucket.position.set(0, 15, 0);
    buildingGroup.add(beam, rope, bucket);

    if (lvl >= 2) { const roof = new THREE.Mesh(new THREE.ConeGeometry(18, 9, 4), matKahgel); roof.position.set(0, 34, 0); roof.rotation.y = Math.PI * 0.25; const jar = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.0, 6, 8), matKahgel); jar.position.set(-12, 6, 11); buildingGroup.add(roof, jar); }
    if (lvl >= 3) { const finial = new THREE.Mesh(new THREE.ConeGeometry(2.2, 7, 6), matGold); finial.position.set(0, 41.5, 0); const lamp = new THREE.Mesh(new THREE.SphereGeometry(2.2, 8, 8), matGlow); lamp.position.set(0, 26.5, 9); buildingGroup.add(finial, lamp); }

    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  // مسجد جامع (۳ سطح ارتقا)
  function createGrandMosqueMesh(THREE, level = 1, isPreview = false, tilesW = 20, tilesD = 20) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { if (!isPreview && (!opts || opts.emissive === undefined)) return getSharedMat(THREE, color, Object.assign({ roughness: 0.9, metalness: 0.03 }, opts)); const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.9, metalness: 0.03, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };

    const matBase = mkMat(0xc4a274, { map: getKahgelDarkTexture(THREE) }), matCourtyard = mkMat(lvl >= 3 ? 0xedd7ae : 0xe2c79a, { map: getKahgelTexture(THREE) });
    const matKahgel = mkMat(lvl >= 3 ? 0xe8c996 : 0xe0be88, { map: getKahgelTexture(THREE) }), matKahgelDark = mkMat(0xc29760, { map: getKahgelDarkTexture(THREE) });
    const matDoor = mkMat(0xffffff, { map: getWoodDoorTexture(THREE), roughness: 0.72 }), matWin = registerWindowMat(mkMat(0xffffff, { map: getLatticeWindowTexture(THREE), emissive: 0xf59e0b }), isPreview);
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.28, metalness: 0.25, emissive: 0x0369a1, emissiveIntensity: 0.25 }), matGold = mkMat(0xfacc15, { roughness: 0.26, metalness: 0.74 });
    const matGarden = mkMat(0x3f7d32), matCypress = mkMat(0x1f5c2e), matGlow = registerWindowMat(mkMat(0xffe082, { emissive: 0xffb300, roughness: 0.2 }), isPreview);

    const addBox = (w, h, d, x, y, z, mat, cast = false) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; } else if (!isPreview) m.receiveShadow = true; buildingGroup.add(m); return m; };
    const addArchedTop = (x, y, z, archR, depth, mainMat, trimMat) => {
      const s = new THREE.Shape(); s.moveTo(-archR, 0); s.lineTo(archR, 0); s.absarc(0, 0, archR, 0, Math.PI, false);
      const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); geo.translate(0, 0, -depth * 0.5);
      const wall = new THREE.Mesh(geo, mainMat); wall.position.set(x, y, z); buildingGroup.add(wall);
      const ts = new THREE.Shape(); ts.moveTo(-(archR + 3), 0); ts.absarc(0, 0, archR + 3, Math.PI, 0, true); ts.lineTo(archR - 4, 0); ts.absarc(0, 0, archR - 4, 0, Math.PI, false);
      const tGeo = new THREE.ExtrudeGeometry(ts, { depth: depth + 2, bevelEnabled: false }); tGeo.translate(0, 0, -(depth + 2) * 0.5);
      const trim = new THREE.Mesh(tGeo, trimMat); trim.position.set(x, y, z); buildingGroup.add(trim);
    };

    const fullSize = tilesW * GRID_SIZE;
    addBox(fullSize, 16, fullSize, 0, 8, 0, matBase, false); addBox(fullSize - 36, 2.5, fullSize - 36, 0, 17.5, 0, matCourtyard, false);
    const half = 320, wallH = lvl >= 3 ? 50 : 44;
    addBox(fullSize - 56, wallH, 18, 0, 19 + wallH * 0.5, half, matKahgel, true); addBox(18, wallH, fullSize - 56, -half, 19 + wallH * 0.5, 0, matKahgel, true); addBox(18, wallH, fullSize - 56, half, 19 + wallH * 0.5, 0, matKahgel, true);
    addBox(230, wallH, 18, -205, 19 + wallH * 0.5, -half, matKahgel, true); addBox(230, wallH, 18, 205, 19 + wallH * 0.5, -half, matKahgel, true);

    addBox(146, 82, 34, 0, 60, -half, matKahgelDark, true); addArchedTop(0, 101, -half, 68, 34, matKahgel, lvl >= 3 ? matGold : (lvl >= 2 ? matTurquoise : matKahgelDark)); addBox(64, 58, 8, 0, 48, -half - 16, matDoor, false);
    addBox(340, 72, 180, 0, 55, 190, matKahgel, true); addBox(156, 98, 42, 0, 68, 94, matKahgelDark, true); addArchedTop(0, 117, 94, 72, 42, matKahgel, lvl >= 3 ? matGold : (lvl >= 2 ? matTurquoise : matKahgelDark));
    addBox(72, 64, 8, 0, 51, 72, matDoor, false); [-110, -68, 68, 110].forEach(wx => addBox(22, 28, 4, wx, 56, 98, matWin, false));

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(64, 68, 22, 16), matKahgelDark); drum.position.set(0, 102, 190);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(66, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), lvl >= 2 ? matTurquoise : matKahgel); dome.position.set(0, 112, 190); if (!isPreview) dome.castShadow = true;
    const finial = new THREE.Mesh(new THREE.ConeGeometry(6, 32, 8), matGold); finial.position.set(0, 190, 190);
    buildingGroup.add(drum, dome, finial);
    if (lvl >= 3) { const crownRing = new THREE.Mesh(new THREE.TorusGeometry(66, 4.5, 8, 24), matGold); crownRing.rotation.x = Math.PI * 0.5; crownRing.position.set(0, 114, 190); buildingGroup.add(crownRing); }

    const minaretH = lvl >= 3 ? 195 : 175;
    [-108, 108].forEach(mx => {
      const mBody = new THREE.Mesh(new THREE.CylinderGeometry(16, 20, minaretH, 10), matKahgel); mBody.position.set(mx, 19 + minaretH * 0.5, 96); if (!isPreview) mBody.castShadow = true;
      const mBalc = new THREE.Mesh(new THREE.CylinderGeometry(23, 21, 14, 10), lvl >= 3 ? matGold : matKahgelDark); mBalc.position.set(mx, 12 + minaretH, 96);
      const mTop = new THREE.Mesh(new THREE.CylinderGeometry(13, 15, 28, 10), lvl >= 2 ? matTurquoise : matKahgelDark); mTop.position.set(mx, 32 + minaretH, 96);
      const mCap = new THREE.Mesh(new THREE.ConeGeometry(13, 24, 8), matGold); mCap.position.set(mx, 58 + minaretH, 96);
      buildingGroup.add(mBody, mBalc, mTop, mCap);
    });

    const poolRim = new THREE.Mesh(new THREE.CylinderGeometry(68, 72, 10, 12), lvl >= 2 ? matTurquoise : matKahgelDark); poolRim.position.set(0, 24, -80);
    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(60, 60, 8, 12), matTurquoise); poolWater.position.set(0, 26, -80);
    buildingGroup.add(poolRim, poolWater);

    if (lvl >= 2) [[-180, -80], [180, -80]].forEach(([gx, gz]) => { addBox(96, 5, 130, gx, 21.5, gz, matGarden, false); const t1 = new THREE.Mesh(new THREE.ConeGeometry(14, 46, 7), matCypress); t1.position.set(gx, 46, gz - 28); const t2 = new THREE.Mesh(new THREE.ConeGeometry(12, 38, 7), matCypress); t2.position.set(gx, 42, gz + 28); buildingGroup.add(t1, t2); });
    if (lvl >= 3) {
      const fBase = new THREE.Mesh(new THREE.CylinderGeometry(10, 14, 18, 8), matGold); fBase.position.set(0, 35, -80);
      const fJet = new THREE.Mesh(new THREE.ConeGeometry(8, 22, 8), matTurquoise); fJet.position.set(0, 53, -80);
      buildingGroup.add(fBase, fJet);
      [[-82, -162], [82, -162], [-82, 2], [82, 2]].forEach(([lx, lz]) => { const post = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3, 24, 6), matGold); post.position.set(lx, 31, lz); const lamp = new THREE.Mesh(new THREE.SphereGeometry(5, 8, 8), matGlow); lamp.position.set(lx, 46, lz); buildingGroup.add(post, lamp); });
    }
    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  // دارالحکومه (۱۵ سطح ارتقا)
  function createDarolHokomehMesh(THREE, level = 1, isPreview = false, tilesW = 20, tilesD = 20, skipFlagAnim = false, animatedFlagsOut = null) {
    const lvl = Math.max(1, Math.min(15, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const scaleFactor = (tilesW || 20) / 16;
    const inner = new THREE.Group(); inner.scale.set(scaleFactor, 1 + (scaleFactor - 1) * 0.5, scaleFactor); buildingGroup.add(inner);

    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { if (!isPreview && (!opts || opts.emissive === undefined)) return getSharedMat(THREE, color, Object.assign({ roughness: 0.9, metalness: 0.02 }, opts)); const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.9, metalness: 0.02, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };
    const kahgelTex = getKahgelTexture(THREE), kahgelDarkTex = getKahgelDarkTexture(THREE), doorTex = getWoodDoorTexture(THREE), winTex = getLatticeWindowTexture(THREE);
    const matBase = mkMat(lvl >= 15 ? 0xe3cca6 : 0xc4a274, { map: kahgelDarkTex }), matCourtyard = mkMat(lvl >= 12 ? 0xeed9b4 : 0xe0c496, { map: kahgelTex }), matPath = mkMat(0xd0b284, { map: kahgelDarkTex });
    const matKahgel = mkMat(lvl >= 13 ? 0xf2dbb0 : 0xdcb984, { map: kahgelTex }), matKahgelDark = mkMat(0xc59a64, { map: kahgelDarkTex }), matDoorWood = mkMat(0xffffff, { map: doorTex, roughness: 0.72 });
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.3, metalness: 0.25, emissive: 0x0369a1, emissiveIntensity: 0.25 }), matDome = mkMat(lvl >= 13 ? 0xf59e0b : 0x0ea5e9, { roughness: 0.25, metalness: lvl >= 13 ? 0.72 : 0.28 });
    const matGold = mkMat(0xfacc15, { roughness: 0.26, metalness: 0.74 }), matWindowGlow = registerWindowMat(mkMat(0xffffff, { map: winTex, emissive: 0xf59e0b }), isPreview);
    const matGarden = mkMat(0x3f7d32), matCypress = mkMat(0x1f5c2e), matFlame = mkMat(0xffa928, { emissive: 0xff6b00, emissiveIntensity: 1.5 });
    const iranFlagMat = new THREE.MeshStandardMaterial({ map: getIranFlagTexture(THREE), roughness: 0.55, side: THREE.DoubleSide, transparent, opacity });
    const khameneiMat = new THREE.MeshBasicMaterial({ map: getPortraitTexture(THREE, "khamenei.jpg"), side: THREE.DoubleSide, transparent, opacity });
    const khomeiniMat = new THREE.MeshBasicMaterial({ map: getPortraitTexture(THREE, "khomeini.jpg"), side: THREE.DoubleSide, transparent, opacity });
    const mojtabaMat = new THREE.MeshBasicMaterial({ map: getPortraitTexture(THREE, "mojtaba.jpg"), side: THREE.DoubleSide, transparent, opacity });

    const addBox = (w, h, d, x, y, z, mat, cast = false) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; } else if (!isPreview) m.receiveShadow = true; inner.add(m); return m; };
    const fullSize = 16 * GRID_SIZE;
    addBox(fullSize, 16, fullSize, 0, 8, 0, matBase, false); addBox(fullSize - 32, 2.5, fullSize - 32, 0, 17.5, 0, matCourtyard, false);
    addBox(64, 1.5, fullSize - 44, 0, 19.6, 0, matPath, false); addBox(fullSize - 44, 1.5, 64, 0, 19.9, 0, matPath, false);

    const wallH = lvl >= 10 ? 52 : (lvl >= 6 ? 44 : 38), wallY = 19 + wallH * 0.5, wallT = 16, segLen = 186, halfW = 258;
    [-halfW, halfW].forEach(zPos => { addBox(segLen, wallH, wallT, -156, wallY, zPos, matKahgel, true); addBox(segLen, wallH, wallT, 156, wallY, zPos, matKahgel, true); });
    [-halfW, halfW].forEach(xPos => { addBox(wallT, wallH, segLen, xPos, wallY, -156, matKahgel, true); addBox(wallT, wallH, segLen, xPos, wallY, 156, matKahgel, true); });

    const addIranFlag = (fx, fy, fz, scale = 1) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.3 * scale, 1.3 * scale, 36 * scale, 6), matGold); pole.position.set(fx, fy + 18 * scale, fz);
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(28 * scale, 17 * scale, 2, 1), iranFlagMat); cloth.position.set(fx + 14 * scale, fy + 27 * scale, fz);
      inner.add(pole, cloth);
      if (!isPreview && !skipFlagAnim && Array.isArray(animatedFlagsOut)) animatedFlagsOut.push({ mesh: cloth, phase: Math.random() * 6.28 });
    };

    const towerH = lvl >= 10 ? 116 : (lvl >= 7 ? 102 : 90);
    [[-258, -258], [258, -258], [-258, 258], [258, 258]].forEach(([tx, tz]) => {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(23, 28, towerH, 10), matKahgel); body.position.set(tx, 24 + towerH * 0.5, tz);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(28, 24, 16, 10), lvl >= 10 ? matGold : matKahgelDark); crown.position.set(tx, 24 + towerH + 7, tz);
      inner.add(body, crown); addIranFlag(tx, 24 + towerH + 14, tz, 0.95);
      if (lvl >= 7) { const flame = new THREE.Mesh(new THREE.ConeGeometry(7, 17, 6), matFlame); flame.position.set(tx, 24 + towerH + 22, tz); inner.add(flame); }
    });

    const buildGate = (gx, gz, rotY, hasPortraits) => {
      const g = new THREE.Group(); g.position.set(gx, 19, gz); g.rotation.y = rotY;
      const gH = hasPortraits ? (lvl >= 8 ? 86 : 74) : 64, gW = hasPortraits ? 114 : 86;
      const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(24, gH, 26), matKahgelDark); leftPillar.position.set(-gW * 0.5 + 12, gH * 0.5, 0);
      const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(24, gH, 26), matKahgelDark); rightPillar.position.set(gW * 0.5 - 12, gH * 0.5, 0);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(gW + 4, 18, 26), matKahgelDark); topBar.position.set(0, gH - 6, 0);
      const doorWood = new THREE.Mesh(new THREE.BoxGeometry(gW - 48, gH * 0.58, 6), matDoorWood); doorWood.position.set(0, gH * 0.29, 0);

      const archShape = new THREE.Shape(), archR = gW * 0.44;
      archShape.moveTo(-archR, 0); archShape.lineTo(archR, 0); archShape.absarc(0, 0, archR, 0, Math.PI, false);
      const archGeo = new THREE.ExtrudeGeometry(archShape, { depth: 26, bevelEnabled: false }); archGeo.translate(0, 0, -13);
      const archWall = new THREE.Mesh(archGeo, matKahgel); archWall.position.set(0, gH + 1, 0);
      const trimShape = new THREE.Shape();
      trimShape.moveTo(-(archR + 2.5), 0); trimShape.absarc(0, 0, archR + 2.5, Math.PI, 0, true); trimShape.lineTo(archR - 4, 0); trimShape.absarc(0, 0, archR - 4, 0, Math.PI, false);
      const trimGeo = new THREE.ExtrudeGeometry(trimShape, { depth: 28, bevelEnabled: false }); trimGeo.translate(0, 0, -14);
      const archTrim = new THREE.Mesh(trimGeo, lvl >= 12 ? matGold : (lvl >= 4 ? matTurquoise : matKahgelDark)); archTrim.position.set(0, gH + 1, 0);
      g.add(leftPillar, rightPillar, topBar, doorWood, archWall, archTrim);

      if (!isPreview) { const gL = createStaticGateGuard(THREE); gL.position.set(-gW * 0.5 - 11, 0, 18); const gR = createStaticGateGuard(THREE); gR.position.set(gW * 0.5 + 11, 0, 18); g.add(gL, gR); }
      if (hasPortraits) {
        const frameMat = lvl >= 10 ? matGold : matKahgelDark;
        const frameL = new THREE.Mesh(new THREE.BoxGeometry(20, 30, 1.8), frameMat); frameL.position.set(-gW * 0.5 + 12, gH * 0.52, 13.8);
        const picL = new THREE.Mesh(new THREE.PlaneGeometry(17, 27), khomeiniMat); picL.position.set(-gW * 0.5 + 12, gH * 0.52, 15.6);
        const frameR = new THREE.Mesh(new THREE.BoxGeometry(20, 30, 1.8), frameMat); frameR.position.set(gW * 0.5 - 12, gH * 0.52, 13.8);
        const picR = new THREE.Mesh(new THREE.PlaneGeometry(17, 27), khameneiMat); picR.position.set(gW * 0.5 - 12, gH * 0.52, 15.6);
        const frameC = new THREE.Mesh(new THREE.BoxGeometry(24, 30, 2), matGold); frameC.position.set(0, gH + 19, 13.8);
        const picC = new THREE.Mesh(new THREE.PlaneGeometry(21, 27), mojtabaMat); picC.position.set(0, gH + 19, 15.8);
        g.add(frameL, picL, frameR, picR, frameC, picC);
      }
      inner.add(g);
    };
    buildGate(0, halfW, 0, true); buildGate(0, -halfW, Math.PI, true); buildGate(halfW, 0, Math.PI * 0.5, false); buildGate(-halfW, 0, -Math.PI * 0.5, false);

    addBox(248, 14, 192, 0, 26, -34, matBase, false); addBox(194, 48, 126, 0, 57, -44, matKahgel, true);
    addBox(52, 42, 102, -120, 54, -36, matKahgelDark, true); addBox(52, 42, 102, 120, 54, -36, matKahgelDark, true);
    [-68, -40, -14, 14, 40, 68].forEach(px => { const col = new THREE.Mesh(new THREE.CylinderGeometry(5, 6, 46, 8), lvl >= 12 ? matGold : matKahgelDark); col.position.set(px, 55, 48); inner.add(col); });
    [-52, -18, 18, 52].forEach(wx => addBox(18, 22, 4, wx, 55, 20, matWindowGlow, false));
    if (lvl >= 4) addBox(154, 44, 102, 0, 103, -44, matKahgel, true);
    if (lvl >= 8) { const dome = new THREE.Mesh(new THREE.SphereGeometry(38, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), matDome); dome.position.set(0, 137, -44); inner.add(dome); }

    const poolRim = new THREE.Mesh(new THREE.CylinderGeometry(48, 52, 9, 8), matKahgelDark); poolRim.position.set(0, 24, 148);
    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(42, 42, 7, 8), matTurquoise); poolWater.position.set(0, 26, 148);
    inner.add(poolRim, poolWater);
    [[-148, 148], [148, 148], [-176, -166], [176, -166]].forEach(([bx, bz]) => { addBox(94, 5, 70, bx, 22, bz, matGarden, false); if (lvl >= 2) { const t1 = new THREE.Mesh(new THREE.ConeGeometry(12, 44, 6), matCypress); t1.position.set(bx - 22, 44, bz); inner.add(t1); } });
    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  // خانه خشتی (۳ سطح ارتقا)
  function createMudHouseMesh(THREE, level = 1, isPreview = false, tilesW = 3, tilesD = 3) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const inner = new THREE.Group(); inner.scale.set(((tilesW || 3) * GRID_SIZE) / 72, 1.15, ((tilesD || 3) * GRID_SIZE) / 72); buildingGroup.add(inner);
    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { if (!isPreview && (!opts || opts.emissive === undefined)) return getSharedMat(THREE, color, Object.assign({ roughness: 0.92, metalness: 0.02 }, opts)); const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.92, metalness: 0.02, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };
    const matBase = mkMat(0xbfa072, { map: getKahgelDarkTexture(THREE) }), matKahgel = mkMat(0xdcb87e, { map: getKahgelTexture(THREE) }), matKahgelDark = mkMat(0xc0955e, { map: getKahgelDarkTexture(THREE) });
    const matDoor = mkMat(0xffffff, { map: getWoodDoorTexture(THREE), roughness: 0.72 }), matWin = registerWindowMat(mkMat(0xffffff, { map: getLatticeWindowTexture(THREE), emissive: 0xf59e0b }), isPreview);
    const matWater = mkMat(0x0ea5e9, { roughness: 0.3 }), matGarden = mkMat(0x4b7f36);
    const addBox = (w, h, d, x, y, z, mat, cast = false) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; } inner.add(m); return m; };

    addBox(72, 4, 72, 0, 2, 0, matBase, false); addBox(68, 11, 3.5, 0, 9.5, -33, matKahgel, false); addBox(3.5, 11, 66, -33, 9.5, 0, matKahgel, false); addBox(3.5, 11, 66, 33, 9.5, 0, matKahgel, false);
    addBox(22, 12, 3.5, -22, 10, 33, matKahgel, false); addBox(22, 12, 3.5, 22, 10, 33, matKahgel, false); addBox(16, 14, 2.5, 0, 11, 33.5, matDoor, false);
    addBox(58, 22, 34, 0, 15, -13, matKahgel, true); addBox(61, 3, 37, 0, 27.5, -13, matKahgelDark, false);
    addBox(11, 16, 2, 0, 12, 4.8, matDoor, false); addBox(9, 9, 2, -17, 16, 4.8, matWin, false); addBox(9, 9, 2, 17, 16, 4.8, matWin, false);
    const mudDome = new THREE.Mesh(new THREE.SphereGeometry(12, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), matKahgel); mudDome.position.set(0, 29, -13); inner.add(mudDome);
    if (lvl >= 2) { addBox(38, 2.5, 11, 0, 23, 9, matKahgelDark, false); const pool = new THREE.Mesh(new THREE.CylinderGeometry(8, 9, 2.5, 8), matWater); pool.position.set(0, 5.8, 20); inner.add(pool); addBox(14, 2, 11, -21, 5.5, 20, matGarden, false); addBox(14, 2, 11, 21, 5.5, 20, matGarden, false); }
    if (lvl >= 3) { addBox(32, 15, 22, -9, 36.5, -15, matKahgel, true); addBox(9, 18, 8, 18, 37.5, -18, matKahgelDark, false); }
    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  // خانه اعیانی (۳ سطح ارتقا)
  function createNobleHouseMesh(THREE, level = 1, isPreview = false, tilesW = 5, tilesD = 3) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const inner = new THREE.Group(); inner.scale.set((tilesW * GRID_SIZE) / 144, 1.18, (tilesD * GRID_SIZE) / 72); buildingGroup.add(inner);
    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { if (!isPreview && (!opts || opts.emissive === undefined)) return getSharedMat(THREE, color, Object.assign({ roughness: 0.78, metalness: 0.08 }, opts)); const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.78, metalness: 0.08, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };
    const matStone = mkMat(0xd6cfc2, { map: getDressedStoneTexture(THREE) }), matBrick = mkMat(0xc47b46, { map: getFiredBrickTexture(THREE) });
    const matDoor = mkMat(0xffffff, { map: getWoodDoorTexture(THREE), roughness: 0.72 }), matWin = registerWindowMat(mkMat(0xffffff, { map: getLatticeWindowTexture(THREE), emissive: 0xf59e0b }), isPreview);
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.25, metalness: 0.25 }), matGold = mkMat(0xfacc15, { metalness: 0.72, roughness: 0.26 }), matGarden = mkMat(0x3f7d32), matCypress = mkMat(0x1f5c2e);
    const addBox = (w, h, d, x, y, z, mat, cast = false) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; } inner.add(m); return m; };

    addBox(144, 5, 72, 0, 2.5, 0, matStone, false); addBox(138, 15, 4, 0, 12, -33, matBrick, false); addBox(4, 15, 66, -69, 12, 0, matBrick, false); addBox(4, 15, 66, 69, 12, 0, matBrick, false);
    addBox(52, 16, 4, -44, 13, 33, matBrick, false); addBox(52, 16, 4, 44, 13, 33, matBrick, false);
    addBox(38, 7, 5.5, 0, 24, 33, matTurquoise, false); addBox(42, 2.2, 6, 0, 28.8, 33, matGold, false); addBox(24, 18, 3, 0, 14, 33.8, matDoor, false);
    addBox(128, 28, 34, 0, 19, -13, matStone, true); addBox(132, 3.5, 38, 0, 34.8, -13, matTurquoise, false);
    [-26, -13, 0, 13, 26].forEach(px => { const c = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.0, 27, 8), lvl >= 2 ? matGold : matBrick); c.position.set(px, 18, 16); inner.add(c); });
    [-46, -24, 0, 24, 46].forEach(wx => addBox(11, 12, 2, wx, 20, 4.8, matWin, false));
    addBox(40, 3.5, 16, 0, 7.2, 20, matTurquoise, false); addBox(34, 2.5, 14, -44, 6.5, 20, matGarden, false); addBox(34, 2.5, 14, 44, 6.5, 20, matGarden, false);
    if (lvl >= 2) [-44, 44].forEach(tx => { const t = new THREE.Mesh(new THREE.ConeGeometry(5, 22, 7), matCypress); t.position.set(tx, 18, 20); inner.add(t); });
    if (lvl >= 3) { addBox(74, 20, 28, -6, 45, -14, matStone, true); const dome = new THREE.Mesh(new THREE.SphereGeometry(15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), matTurquoise); dome.position.set(-6, 56, -14); inner.add(dome); }
    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  function createBuildingMeshByType(THREE, type, level, isPreview, tilesW, tilesD, skipFlagAnim = false, animatedFlagsOut = null, posX = null, posZ = null, hasChannel = false, buildingData = null) {
    if (["windcatcher", "threshing_floor", "farm", "farm_road", "farm_irrigation"].includes(type)) {
      return window.ABADINO_STRUCTURES_EXT?.createBuildingMesh?.(THREE, type, level, isPreview, tilesW, tilesD, buildingData) || null;
    }
    if (type === "central_plaza") return createCentralPlazaMesh(THREE, level, isPreview);
    if (type === "small_plaza") return createSmallPlazaMesh(THREE, level, isPreview);
    if (type === "water_well") return createWaterWellMesh(THREE, level, isPreview);
    if (type === "qanat_mother_well") return createQanatMotherWellMesh(THREE, level, isPreview);
    if (type === "qanat_channel") return createQanatChannelMesh(THREE, isPreview, posX, posZ);
    if (type === "qanat_outlet") return createQanatOutletMesh(THREE, level, isPreview, posX, posZ);
    if (type === "ab_anbar") return createAbAnbarMesh(THREE, level, isPreview);
    if (type === "warehouse") return createWarehouseMesh(THREE, level, isPreview);
    if (type === "mosque") return createGrandMosqueMesh(THREE, level, isPreview, tilesW || 20, tilesD || 20);
    if (type === "darol_hokomeh") return createDarolHokomehMesh(THREE, level, isPreview, tilesW || 20, tilesD || 20, skipFlagAnim, animatedFlagsOut);
    if (type === "house") return createMudHouseMesh(THREE, level, isPreview, tilesW || 3, tilesD || 3);
    if (type === "noble_house") return createNobleHouseMesh(THREE, level, isPreview, tilesW || 5, tilesD || 3);
    if (type === "road_small") return createRoadMesh(THREE, "road_small", isPreview, 1, 1, posX, posZ, hasChannel, Boolean(buildingData && buildingData.hasPaving));
    if (type === "road_big") return createRoadMesh(THREE, "road_big", isPreview, 6, 6, posX, posZ, hasChannel, Boolean(buildingData && buildingData.hasPaving));
    if (type === "water_channel") return createRoadMesh(THREE, "road_small", isPreview, 1, 1, null, null, true, false);
    if (type === "stone_paving") return createRoadMesh(THREE, "road_small", isPreview, 1, 1, null, null, false, true);
    return null;
  }

  // ساخت جاده اصلی و دور میدان مرکزی (با آزادسازی کامل مش قبلی برای جلوگیری از نشت رم)
  function buildTiledMainRoad(THREE, scene, getDirtRoadTexFn, hasPlaza = false) {
    if (!scene) return;
    const old = scene.getObjectByName("abadinoMainTiledRoad");
    if (old) {
      scene.remove(old);
      disposeObject3D(old);
    }
    const roadLen = 100000, roadW = MAIN_ROAD_TILES * GRID_SIZE, h = 2.6;
    const curbMat = getSharedRoadCurbMaterial(THREE);
    const chStoneMat = getSharedChannelStoneMaterial(THREE);
    const chWaterMat = getSharedChannelWaterMaterial(THREE);
    const roadGroup = new THREE.Group(); roadGroup.name = "abadinoMainTiledRoad";

    const allBuildings = getSavedBuildings();
    const walkableRoads = allBuildings.filter(b => isWalkablePathType(b.type));

    const getEdgeIntersectionIntervals = (segMinX, segMaxX, edgeZ) => {
      const sign = edgeZ < 0 ? -1 : 1;
      const intervals = [];
      walkableRoads.forEach(r => {
        const rw = ((r.tilesW || 1) * GRID_SIZE) * 0.5;
        const rd = ((r.tilesD || 1) * GRID_SIZE) * 0.5;
        const touchesEdge = sign < 0
          ? (r.z + rd >= edgeZ - 4 && r.z - rd < edgeZ + 4)
          : (r.z - rd <= edgeZ + 4 && r.z + rd > edgeZ - 4);
        if (touchesEdge) {
          const a = Math.max(segMinX, r.x - rw);
          const b = Math.min(segMaxX, r.x + rw);
          if (b > a + 1) intervals.push([a, b]);
        }
      });
      intervals.sort((p, q) => p[0] - q[0]);
      const merged = [];
      for (const iv of intervals) {
        if (merged.length === 0 || iv[0] > merged[merged.length - 1][1] + 0.5) {
          merged.push([iv[0], iv[1]]);
        } else {
          merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], iv[1]);
        }
      }
      return merged;
    };

    const mainCurbBoxes = [];
    const addCurbWithGaps = (segMinX, segMaxX, edgeZ, curbW, curbH) => {
      const sign = edgeZ < 0 ? -1 : 1;
      const curbZ = sign * (roadW * 0.5 - curbW * 0.5);
      const gaps = getEdgeIntersectionIntervals(segMinX, segMaxX, edgeZ);
      let cursor = segMinX;
      for (const [gStart, gEnd] of gaps) {
        if (gStart - cursor > 1) {
          const len = gStart - cursor;
          mainCurbBoxes.push(cursor + len * 0.5, h + curbH * 0.5, curbZ, len, curbH, curbW);
        }
        cursor = Math.max(cursor, gEnd);
      }
      if (segMaxX - cursor > 1) {
        const len = segMaxX - cursor;
        mainCurbBoxes.push(cursor + len * 0.5, h + curbH * 0.5, curbZ, len, curbH, curbW);
      }
    };

    const addStraightSeg = (cx, len) => {
      const tilesAlongX = Math.max(1, Math.round(len / GRID_SIZE));
      const tex = (typeof getDirtRoadTexFn === "function") ? getDirtRoadTexFn(tilesAlongX, MAIN_ROAD_TILES) : getDirtRoadTexture(THREE, tilesAlongX, MAIN_ROAD_TILES);
      const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, metalness: 0.0 });
      const slab = new THREE.Mesh(new THREE.BoxGeometry(len, h, roadW), [curbMat, curbMat, topMat, curbMat, curbMat, curbMat]);
      slab.position.set(cx, h * 0.5, 0);
      slab.receiveShadow = true;
      slab.userData = { isMainRoadSlab: true };
      roadGroup.add(slab);

      const curbW = 4.2, curbH = 1.8;
      const segMinX = cx - len * 0.5;
      const segMaxX = cx + len * 0.5;
      const curbMinX = (hasPlaza && segMaxX > 0 && segMinX < PLAZA_OUTER_R) ? PLAZA_OUTER_R : segMinX;
      const curbMaxX = (hasPlaza && segMinX < 0 && segMaxX > -PLAZA_OUTER_R) ? -PLAZA_OUTER_R : segMaxX;
      if (curbMaxX > curbMinX) {
        addCurbWithGaps(curbMinX, curbMaxX, -MAIN_ROAD_HALF_W, curbW, curbH);
        addCurbWithGaps(curbMinX, curbMaxX, MAIN_ROAD_HALF_W, curbW, curbH);
      }
    };

    if (!hasPlaza) {
      addStraightSeg(0, roadLen);
    } else {
      const sideLen = (roadLen * 0.5) - PLAZA_OUTER_R + 36;
      addStraightSeg(-(PLAZA_OUTER_R - 36 + sideLen * 0.5), sideLen);
      addStraightSeg(PLAZA_OUTER_R - 36 + sideLen * 0.5, sideLen);

      const ringChannels = getPlazaRingChannels();
      const ringTopMat = new THREE.MeshStandardMaterial({ map: getDirtRoadTexture(THREE, 1, 1), roughness: 0.9, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const totalSubs = 72;
      const subAngle = (Math.PI * 2) / totalSubs;

      const fullRingGeo = new THREE.RingGeometry(PLAZA_INNER_R, PLAZA_OUTER_R, totalSubs, 1, 0, Math.PI * 2);
      const pos = fullRingGeo.attributes.position, uv = fullRingGeo.attributes.uv;
      for (let k = 0; k < pos.count; k++) uv.setXY(k, pos.getX(k) / GRID_SIZE, pos.getY(k) / GRID_SIZE);
      uv.needsUpdate = true;
      fullRingGeo.rotateX(-Math.PI * 0.5);
      const fullRingMesh = new THREE.Mesh(fullRingGeo, ringTopMat);
      fullRingMesh.position.y = h + 0.15;
      fullRingMesh.receiveShadow = true;
      fullRingMesh.userData = { isPlazaRingSegment: true };
      roadGroup.add(fullRingMesh);

      const isOuterRingIntersection = (midTheta) => {
        const probeR = PLAZA_OUTER_R + 8;
        const wx = probeR * Math.cos(midTheta);
        const wz = -probeR * Math.sin(midTheta);
        if (Math.abs(wz) < MAIN_ROAD_HALF_W - 2) return true;
        return walkableRoads.some(r => {
          const rw = ((r.tilesW || 1) * GRID_SIZE) * 0.5;
          const rd = ((r.tilesD || 1) * GRID_SIZE) * 0.5;
          return Math.abs(wx - r.x) < rw + 6 && Math.abs(wz - r.z) < rd + 6;
        });
      };

      const isInnerRingEntrance = (midTheta) => {
        const cardinals = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
        return cardinals.some(c => Math.abs(Math.atan2(Math.sin(midTheta - c), Math.cos(midTheta - c))) < 0.088);
      };

      const hasRingChannel = ringChannels.length > 0;

      const buildMergedRingArcs = (isOuter) => {
        let runStart = -1;
        const flushArc = (sIdx, eIdx) => {
          const count = eIdx - sIdx;
          if (count <= 0) return;
          const thetaStart = sIdx * subAngle;
          const thetaLen = count * subAngle;
          const segs = Math.max(2, count);
          const rIn = isOuter ? (PLAZA_OUTER_R - 4.2) : PLAZA_INNER_R;
          const rOut = isOuter ? PLAZA_OUTER_R : (PLAZA_INNER_R + 4.2);

          const cGeo = new THREE.RingGeometry(rIn, rOut, segs, 1, thetaStart, thetaLen);
          cGeo.rotateX(-Math.PI * 0.5);
          const cMesh = new THREE.Mesh(cGeo, curbMat);
          cMesh.position.y = h + 0.85;
          roadGroup.add(cMesh);

          if (hasRingChannel) {
            const bIn = isOuter ? (PLAZA_OUTER_R - 9.8) : (PLAZA_INNER_R + 4.2);
            const bOut = isOuter ? (PLAZA_OUTER_R - 4.2) : (PLAZA_INNER_R + 9.8);
            const bGeo = new THREE.RingGeometry(bIn, bOut, segs, 1, thetaStart, thetaLen);
            bGeo.rotateX(-Math.PI * 0.5);
            const bMesh = new THREE.Mesh(bGeo, chStoneMat);
            bMesh.position.y = h + 0.65;

            const wIn = isOuter ? (PLAZA_OUTER_R - 9.2) : (PLAZA_INNER_R + 4.8);
            const wOut = isOuter ? (PLAZA_OUTER_R - 4.8) : (PLAZA_INNER_R + 9.2);
            const wGeo = new THREE.RingGeometry(wIn, wOut, segs, 1, thetaStart, thetaLen);
            wGeo.rotateX(-Math.PI * 0.5);
            const ringNet = computeWateredChannelNetwork(allBuildings);
            const wMesh = new THREE.Mesh(wGeo, ringNet.wateredKeys.has("plaza:ring") ? chWaterMat : getSharedDryChannelMaterial(THREE));
            wMesh.position.y = h + 1.05;
            roadGroup.add(bMesh, wMesh);
          }
        };

        for (let s = 0; s < totalSubs; s++) {
          const sMid = (s + 0.5) * subAngle;
          const blocked = isOuter ? isOuterRingIntersection(sMid) : isInnerRingEntrance(sMid);
          if (!blocked) {
            if (runStart === -1) runStart = s;
          } else if (runStart !== -1) {
            flushArc(runStart, s);
            runStart = -1;
          }
        }
        if (runStart !== -1) flushArc(runStart, totalSubs);
      };

      buildMergedRingArcs(false);
      buildMergedRingArcs(true);
    }

    const mainRoadChannels = getMainRoadChannels();
    if (mainRoadChannels.length > 0) {
      const curbW = 4.2, chW = 4.0;
      const innerChOffset = (roadW * 0.5) - curbW - chW * 0.5;

      mainRoadChannels.forEach(blockIdx => {
        const blockStartX = blockIdx * MAIN_ROAD_CHANNEL_BLOCK_SIZE;
        [-1, 1].forEach(sign => {
          const edgeZ = sign * MAIN_ROAD_HALF_W;
          const chZ = sign * innerChOffset;
          let runStart = -1;

          const flushRun = (startT, endT) => {
            const count = endT - startT;
            if (count <= 0) return;
            const runLen = count * GRID_SIZE;
            const runCenterX = blockStartX + (startT + count * 0.5) * GRID_SIZE;
            const bed = new THREE.Mesh(new THREE.BoxGeometry(runLen, 0.8, chW + 1.0), chStoneMat);
            bed.position.set(runCenterX, h + 0.4, chZ);
            const mainNet = computeWateredChannelNetwork(allBuildings);
            const water = new THREE.Mesh(new THREE.BoxGeometry(runLen, 0.45, chW - 0.5), mainNet.wateredKeys.has("main:" + blockIdx) ? chWaterMat : getSharedDryChannelMaterial(THREE));
            water.position.set(runCenterX, h + 0.95, chZ);
            roadGroup.add(bed, water);
          };

          for (let t = 0; t < MAIN_ROAD_CHANNEL_BLOCK_TILES; t++) {
            const tx = blockStartX + (t + 0.5) * GRID_SIZE;
            const insidePlaza = hasPlaza && Math.hypot(tx, edgeZ) <= PLAZA_OUTER_R + 2;
            const hasIntersection = insidePlaza || isPointAtMainRoadIntersection(tx, edgeZ, walkableRoads);
            if (!hasIntersection) {
              if (runStart === -1) runStart = t;
            } else if (runStart !== -1) {
              flushRun(runStart, t);
              runStart = -1;
            }
          }
          if (runStart !== -1) {
            flushRun(runStart, MAIN_ROAD_CHANNEL_BLOCK_TILES);
          }
        });
      });
    }

    if (mainCurbBoxes.length) {
      if (!_instancedRoadUnitGeo) {
        _instancedRoadUnitGeo = new THREE.BoxGeometry(1, 1, 1);
        _instancedRoadUnitGeo.userData = { isShared: true };
      }
      const cnt = mainCurbBoxes.length / 6;
      const im = new THREE.InstancedMesh(_instancedRoadUnitGeo, curbMat, cnt);
      im.frustumCulled = false;
      const dmy = new THREE.Object3D();
      for (let i = 0; i < cnt; i++) {
        const o = i * 6;
        dmy.position.set(mainCurbBoxes[o], mainCurbBoxes[o + 1], mainCurbBoxes[o + 2]);
        dmy.scale.set(mainCurbBoxes[o + 3], mainCurbBoxes[o + 4], mainCurbBoxes[o + 5]);
        dmy.updateMatrix();
        im.setMatrixAt(i, dmy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
      roadGroup.add(im);
    }
    scene.add(roadGroup);
  }


  let _instancedRoadUnitGeo = null;
  let _instancedCylUnitGeo = null;
  let _instancedRoadGroup = null;

  function buildInstancedRoads(THREE, scene, allList, helpers = {}) {
    if (!THREE || !scene) return null;
    if (_instancedRoadGroup) {
      scene.remove(_instancedRoadGroup);
      _instancedRoadGroup.traverse(ch => {
        if (ch.isInstancedMesh && typeof ch.dispose === "function") ch.dispose();
      });
      _instancedRoadGroup = null;
    }

    const list = Array.isArray(allList) ? allList : getSavedBuildings();
    const isRoadOverRiverFn = helpers.isRoadOverRiver || (() => false);
    const getTerrainInfoFn = helpers.getPlacementTerrainInfo || ((x, z) => ({ centerY: 0, maxY: 0, drop: 0, skirtHeight: 0 }));
    const foothillStart = typeof helpers.foothillStart === "number" ? helpers.foothillStart : -34000;

    const roads = [], bridges = [], farmRoads = [], qanatChs = [], cityWalls = [];
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (!b) continue;
      if (isRoadType(b.type)) {
        if (isRoadOverRiverFn(b.x, b.z, b.tilesD || 1)) bridges.push(b);
        else roads.push(b);
      } else if (b.type === "farm_road") {
        farmRoads.push(b);
      } else if (b.type === "qanat_channel") {
        qanatChs.push(b);
      } else if (b.type === "city_wall") {
        cityWalls.push(b);
      }
    }
    if (!list.length) return null;

    if (!_instancedRoadUnitGeo) {
      _instancedRoadUnitGeo = new THREE.BoxGeometry(1, 1, 1);
      _instancedRoadUnitGeo.userData = { isShared: true };
    }
    if (!_instancedCylUnitGeo) {
      _instancedCylUnitGeo = new THREE.CylinderGeometry(1, 1, 1, 10);
      _instancedCylUnitGeo.userData = { isShared: true };
    }

    const hasPlaza = list.some(b => b.type === "central_plaza");
    const hasAnyChannel = roads.some(r => r.hasChannel);
    const netChk = hasAnyChannel ? computeWateredChannelNetwork(list) : null;

    const walkableCellSet = new Set();
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (!b || !isWalkablePathType(b.type)) continue;
      const tw = Math.max(1, Number(b.tilesW) || 1);
      const td = Math.max(1, Number(b.tilesD) || 1);
      const startX = b.x - ((tw - 1) * GRID_SIZE) * 0.5;
      const startZ = b.z - ((td - 1) * GRID_SIZE) * 0.5;
      for (let ix = 0; ix < tw; ix++) {
        for (let iz = 0; iz < td; iz++) {
          const cx = Math.floor((startX + ix * GRID_SIZE) / GRID_SIZE);
          const cz = Math.floor((startZ + iz * GRID_SIZE) / GRID_SIZE);
          walkableCellSet.add(cx + "_" + cz);
        }
      }
    }

    const hasWalkableFast = (px, pz) => {
      if (Math.abs(pz) <= MAIN_ROAD_HALF_W + 2) {
        if (!hasPlaza || Math.hypot(px, pz) > PLAZA_OUTER_R - 8) return true;
      }
      if (hasPlaza) {
        const dist = Math.hypot(px, pz);
        if (dist >= PLAZA_INNER_R - 8 && dist <= PLAZA_OUTER_R + 8) return true;
      }
      const cx = Math.floor(px / GRID_SIZE);
      const cz = Math.floor(pz / GRID_SIZE);
      return walkableCellSet.has(cx + "_" + cz);
    };

    const dirtSmall = [], dirtBig = [], pavedSmall = [], pavedBig = [];
    const curbs = [], chStones = [], chWaters = [], chDrys = [];
    const skirtsFoothill = [], skirtsStone = [];

    const h = 2.4, curbW = 2.6, curbH = 1.35, chW = 3.2;

    for (let rIdx = 0; rIdx < roads.length; rIdx++) {
      const b = roads[rIdx];
      const tilesW = Math.max(1, Number(b.tilesW) || (b.type === "road_big" ? 6 : 1));
      const tilesD = Math.max(1, Number(b.tilesD) || (b.type === "road_big" ? 6 : 1));
      const w = tilesW * GRID_SIZE, d = tilesD * GRID_SIZE;
      const hw = w * 0.5, hd = d * 0.5;

      let isOnSlope = false, baseY = 0, skirtH = 0;
      if (b.z <= foothillStart + 250) {
        const info = getTerrainInfoFn(b.x, b.z, tilesW, tilesD);
        isOnSlope = info.drop > 0.45 || b.z <= foothillStart + 250;
        baseY = isOnSlope ? (info.maxY + 0.55) : info.centerY;
        skirtH = info.skirtHeight || 0;
      }

      const slabArr = b.type === "road_big"
        ? (b.hasPaving ? pavedBig : dirtBig)
        : (b.hasPaving ? pavedSmall : dirtSmall);
      slabArr.push(b.x, baseY + h * 0.5, b.z, w, h, d);

      if (isOnSlope && skirtH > 0.6) {
        const sh = skirtH + 1.5;
        const skArr = b.z <= foothillStart + 100 ? skirtsFoothill : skirtsStone;
        skArr.push(b.x, baseY - sh * 0.5 + 0.35, b.z, w + 2, sh, d + 2);
      }

      const hasChannel = Boolean(b.hasChannel);
      const isWatered = hasChannel && netChk ? netChk.wateredKeys.has("road:" + b.id) : false;
      const waterTargetArr = isWatered ? chWaters : chDrys;

      const addEdgeRun = (isHoriz, sign, startIdx, endIdx) => {
        const count = endIdx - startIdx;
        if (count <= 0) return;
        const runLen = count * GRID_SIZE;
        const totalLen = isHoriz ? w : d;
        const runCenter = (-totalLen * 0.5) + (startIdx + count * 0.5) * GRID_SIZE;
        const edgeOffset = ((isHoriz ? d : w) * 0.5) - curbW * 0.5;

        const cx = b.x + (isHoriz ? runCenter : sign * edgeOffset);
        const cz = b.z + (isHoriz ? sign * edgeOffset : runCenter);
        curbs.push(cx, baseY + h + curbH * 0.5, cz, isHoriz ? runLen : curbW, curbH, isHoriz ? curbW : runLen);

        if (hasChannel) {
          const innerOff = edgeOffset - curbW * 0.5 - chW * 0.5;
          const ix = b.x + (isHoriz ? runCenter : sign * innerOff);
          const iz = b.z + (isHoriz ? sign * innerOff : runCenter);
          chStones.push(ix, baseY + h + 0.35, iz, isHoriz ? runLen : chW + 0.8, 0.7, isHoriz ? chW + 0.8 : runLen);
          waterTargetArr.push(ix, baseY + h + 0.85, iz, isHoriz ? runLen : chW - 0.5, 0.4, isHoriz ? chW - 0.5 : runLen);
        }
      };

      const checkEdge = (isHoriz, sign) => {
        const tileCount = isHoriz ? tilesW : tilesD;
        let runStart = -1;
        for (let i = 0; i < tileCount; i++) {
          const localAlong = (-(tileCount * GRID_SIZE) * 0.5) + (i + 0.5) * GRID_SIZE;
          const probeX = isHoriz ? (b.x + localAlong) : (b.x + sign * (hw + 6));
          const probeZ = isHoriz ? (b.z + sign * (hd + 6)) : (b.z + localAlong);
          if (!hasWalkableFast(probeX, probeZ)) {
            if (runStart === -1) runStart = i;
          } else if (runStart !== -1) {
            addEdgeRun(isHoriz, sign, runStart, i);
            runStart = -1;
          }
        }
        if (runStart !== -1) addEdgeRun(isHoriz, sign, runStart, tileCount);
      };

      checkEdge(true, -1);
      checkEdge(true, 1);
      checkEdge(false, 1);
      checkEdge(false, -1);
    }

    const group = new THREE.Group();
    group.name = "abadinoInstancedRoadsGroup";
    const dummy = new THREE.Object3D();

    const makeBatch = (arr, mat, receiveShadow = false, detailOnly = false) => {
      const count = arr.length / 6;
      if (!count) return;
      const im = new THREE.InstancedMesh(_instancedRoadUnitGeo, mat, count);
      im.receiveShadow = receiveShadow;
      im.frustumCulled = false;
      if (detailOnly) im.userData.farHide = true;
      for (let i = 0; i < count; i++) {
        const o = i * 6;
        dummy.position.set(arr[o], arr[o + 1], arr[o + 2]);
        dummy.scale.set(arr[o + 3], arr[o + 4], arr[o + 5]);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
      group.add(im);
    };

    const makeRoadMat = (tex) => getSharedMat(THREE, 0xffffff, {
      map: tex, roughness: 0.9, metalness: 0.0,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    });

    if (dirtSmall.length) makeBatch(dirtSmall, makeRoadMat(getDirtRoadTexture(THREE, 1, 1)), true);
    if (dirtBig.length) makeBatch(dirtBig, makeRoadMat(getDirtRoadTexture(THREE, 6, 6)), true);
    if (pavedSmall.length) makeBatch(pavedSmall, makeRoadMat(getStonePavingTexture(THREE, 1, 1)), true);
    if (pavedBig.length) makeBatch(pavedBig, makeRoadMat(getStonePavingTexture(THREE, 6, 6)), true);
    if (curbs.length) makeBatch(curbs, getSharedRoadCurbMaterial(THREE), false, true);
    if (chStones.length) makeBatch(chStones, getSharedChannelStoneMaterial(THREE), false, true);
    if (chWaters.length) makeBatch(chWaters, getSharedChannelWaterMaterial(THREE), false);
    if (chDrys.length) makeBatch(chDrys, getSharedDryChannelMaterial(THREE), false);
    if (skirtsFoothill.length) makeBatch(skirtsFoothill, getSharedMat(THREE, 0x754e2e, { roughness: 0.95, metalness: 0.0 }), true);
    if (skirtsStone.length) makeBatch(skirtsStone, getSharedMat(THREE, 0x8e7c64, { roughness: 0.92, metalness: 0.02 }), true);

    const makeCylBatch = (arr, mat) => {
      const count = arr.length / 6;
      if (!count) return;
      const im = new THREE.InstancedMesh(_instancedCylUnitGeo, mat, count);
      im.frustumCulled = false;
      for (let i = 0; i < count; i++) {
        const o = i * 6;
        dummy.position.set(arr[o], arr[o + 1], arr[o + 2]);
        dummy.scale.set(arr[o + 3], arr[o + 4], arr[o + 5]);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
      group.add(im);
    };

    // Instanced farm_road
    if (farmRoads.length) {
      const fSlabs = [];
      for (let i = 0; i < farmRoads.length; i++) {
        const b = farmRoads[i];
        const info = getTerrainInfoFn(b.x, b.z, b.tilesW || 1, b.tilesD || 1);
        const baseY = (info.drop > 0.45 || b.z <= foothillStart + 250) ? (info.maxY + 0.55) : info.centerY;
        fSlabs.push(b.x, baseY + 1.0, b.z, (b.tilesW || 1) * GRID_SIZE, 2.0, (b.tilesD || 1) * GRID_SIZE);
      }
      makeBatch(fSlabs, getSharedMat(THREE, 0xb89660, { roughness: 0.94, metalness: 0.0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), true);
    }

    // Instanced qanat_channel (supports merged runs)
    if (qanatChs.length) {
      const qSlabs = [], qRims = [], qHoles = [];
      for (let i = 0; i < qanatChs.length; i++) {
        const b = qanatChs[i];
        const tw = Math.max(1, Number(b.tilesW) || 1), td = Math.max(1, Number(b.tilesD) || 1);
        const info = getTerrainInfoFn(b.x, b.z, tw, td);
        const baseY = (info.drop > 0.45 || b.z <= foothillStart + 250) ? (info.maxY + 0.55) : info.centerY;
        qSlabs.push(b.x, baseY + 1.2, b.z, tw * GRID_SIZE, 2.4, td * GRID_SIZE);
        const sx = b.x - ((tw - 1) * GRID_SIZE) * 0.5;
        const sz = b.z - ((td - 1) * GRID_SIZE) * 0.5;
        for (let ix = 0; ix < tw; ix += 2) {
          for (let iz = 0; iz < td; iz += 2) {
            const hx = sx + ix * GRID_SIZE, hz = sz + iz * GRID_SIZE;
            qRims.push(hx, baseY + 3.2, hz, 6.4, 2.2, 6.4);
            qHoles.push(hx, baseY + 3.3, hz, 3.4, 2.5, 3.4);
          }
        }
      }
      makeBatch(qSlabs, makeRoadMat(getDirtRoadTexture(THREE, 1, 1)), true);
      makeCylBatch(qRims, getSharedMat(THREE, 0xa68252, { map: getKahgelDarkTexture(THREE), roughness: 0.92 }));
      makeCylBatch(qHoles, getSharedMat(THREE, 0x1c140d, { roughness: 0.98 }));
    }

    // Instanced city_wall (full 4-tile height = 144 units + fortified parapet & crenellations matching city_gate)
    if (cityWalls.length) {
      const wBodies = [], wCaps = [], wMerlons = [];
      const wallH = 4 * GRID_SIZE; // 144 units (4 tiles high)
      for (let i = 0; i < cityWalls.length; i++) {
        const b = cityWalls[i];
        const tw = Math.max(1, Number(b.tilesW) || 2), td = Math.max(1, Number(b.tilesD) || 2);
        const w = tw * GRID_SIZE, d = td * GRID_SIZE;
        let baseY = 0;
        if (b.z <= foothillStart + 250) {
          const info = getTerrainInfoFn(b.x, b.z, tw, td);
          baseY = (info.drop > 0.45 || b.z <= foothillStart + 250) ? (info.maxY + 0.55) : info.centerY;
        }
        // Main fortified mudbrick wall body
        wBodies.push(b.x, baseY + wallH * 0.5, b.z, w, wallH, d);
        // Top cornice / walkway rim
        wCaps.push(b.x, baseY + wallH + 4, b.z, w + 4, 8, d + 4);
        // Spaced crenellations (کنگره‌های دفاعی) along merged wall
        if (tw >= td) {
          const steps = Math.max(1, Math.floor(tw / 2));
          const startX = b.x - w * 0.5 + GRID_SIZE;
          for (let s = 0; s < steps; s++) {
            const mx = startX + s * GRID_SIZE * 2;
            wMerlons.push(mx, baseY + wallH + 15, b.z - d * 0.36, 14, 16, 14);
            wMerlons.push(mx, baseY + wallH + 15, b.z + d * 0.36, 14, 16, 14);
          }
        } else {
          const steps = Math.max(1, Math.floor(td / 2));
          const startZ = b.z - d * 0.5 + GRID_SIZE;
          for (let s = 0; s < steps; s++) {
            const mz = startZ + s * GRID_SIZE * 2;
            wMerlons.push(b.x - w * 0.36, baseY + wallH + 15, mz, 14, 16, 14);
            wMerlons.push(b.x + w * 0.36, baseY + wallH + 15, mz, 14, 16, 14);
          }
        }
      }
      makeBatch(wBodies, getSharedMat(THREE, 0xd8b47c, { map: getKahgelTexture(THREE), roughness: 0.9 }), true);
      makeBatch(wCaps, getSharedMat(THREE, 0xb88e56, { map: getKahgelDarkTexture(THREE), roughness: 0.92 }), false);
      makeBatch(wMerlons, getSharedMat(THREE, 0xc79e64, { map: getKahgelDarkTexture(THREE), roughness: 0.9 }), false, true);
    }


    // Instanced wooden river bridges (replaces 30+ meshes per bridge tile with 3 total draw calls)
    if (bridges.length) {
      const brDecks = [], brRails = [], brPosts = [];
      for (let i = 0; i < bridges.length; i++) {
        const b = bridges[i];
        const tw = Math.max(1, Number(b.tilesW) || (b.type === "road_big" ? 6 : 1));
        const td = Math.max(1, Number(b.tilesD) || (b.type === "road_big" ? 6 : 1));
        const w = tw * GRID_SIZE, d = td * GRID_SIZE;
        // Solid deep bridge deck (top flush at +2.5, extends down to -10.5 so river NEVER bleeds through from afar)
        brDecks.push(b.x, -4.0, b.z, w + 1.5, 13.0, d + 1.5);
        brRails.push(b.x - w * 0.5 + 1.5, 4.4, b.z, 2.6, 3.8, d);
        brRails.push(b.x + w * 0.5 - 1.5, 4.4, b.z, 2.6, 3.8, d);
        brPosts.push(b.x - w * 0.42, -16, b.z, 3.6, 34, 3.6);
        brPosts.push(b.x + w * 0.42, -16, b.z, 3.6, 34, 3.6);
      }
      makeBatch(brDecks, getSharedMat(THREE, 0x8b5a2b, { roughness: 0.88, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), true);
      makeBatch(brRails, getSharedMat(THREE, 0x6b421f, { roughness: 0.9, metalness: 0.02 }), false);
      makeBatch(brPosts, getSharedMat(THREE, 0x4e2e14, { roughness: 0.92, metalness: 0.02 }), false);
    }

    // Far-view Building & Farm Proxy (renders ALL buildings in 2 draw calls when zoomed out > 11000)
    const proxyBlds = [], proxyFarms = [];
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (!b || isRoadType(b.type) || b.type === "farm_road" || b.type === "qanat_channel" || b.type === "city_wall") continue;
      const tw = Math.max(1, Number(b.tilesW) || 2), td = Math.max(1, Number(b.tilesD) || 2);
      const w = tw * GRID_SIZE * 0.92, d = td * GRID_SIZE * 0.92;
      if (b.type === "farm") {
        proxyFarms.push(b.x, 4, b.z, w, 6, d);
      } else {
        const ph = (b.type === "darol_hokomeh" || b.type === "mosque" || b.type === "fortress") ? 130 : (b.type === "central_plaza" ? 28 : 68);
        proxyBlds.push(b.x, ph * 0.5, b.z, w, ph, d);
      }
    }
    if (proxyBlds.length) {
      const count = proxyBlds.length / 6;
      const im = new THREE.InstancedMesh(_instancedRoadUnitGeo, getSharedMat(THREE, 0xd4aa70, { roughness: 0.92 }), count);
      im.frustumCulled = false;
      im.visible = false;
      im.userData.farOnly = true;
      for (let i = 0; i < count; i++) {
        const o = i * 6;
        dummy.position.set(proxyBlds[o], proxyBlds[o + 1], proxyBlds[o + 2]);
        dummy.scale.set(proxyBlds[o + 3], proxyBlds[o + 4], proxyBlds[o + 5]);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
      group.add(im);
    }
    if (proxyFarms.length) {
      const count = proxyFarms.length / 6;
      const im = new THREE.InstancedMesh(_instancedRoadUnitGeo, getSharedMat(THREE, 0x5c7c32, { roughness: 0.95 }), count);
      im.frustumCulled = false;
      im.visible = false;
      im.userData.farOnly = true;
      for (let i = 0; i < count; i++) {
        const o = i * 6;
        dummy.position.set(proxyFarms[o], proxyFarms[o + 1], proxyFarms[o + 2]);
        dummy.scale.set(proxyFarms[o + 3], proxyFarms[o + 4], proxyFarms[o + 5]);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
      group.add(im);
    }

    scene.add(group);
    _instancedRoadGroup = group;
    return group;
  }

  function updateInstancedRoadsLOD(camDist) {
    if (!_instancedRoadGroup) return;
    const showDetails = camDist < 14000;
    const nonRoadCnt = getNonRoadBuildings().length;
    const showFarProxy = nonRoadCnt > 60 && camDist > 26000;
    const children = _instancedRoadGroup.children;
    for (let i = 0; i < children.length; i++) {
      const ch = children[i];
      if (!ch.userData) continue;
      if (ch.userData.farHide && ch.visible !== showDetails) ch.visible = showDetails;
      if (ch.userData.farOnly && ch.visible !== showFarProxy) ch.visible = showFarProxy;
    }
  }

  function mergeStaticBuildingMeshes(THREE, root, animatedFlagsList = null) {
    if (!THREE || !root) return;
    const body = root.getObjectByName("buildingBody") || root;
    if (!body) return;

    // Collect animated / special objects to never merge
    const skipSet = new Set();
    const markSkipTree = (obj) => {
      if (!obj || skipSet.has(obj)) return;
      skipSet.add(obj);
      if (obj.children) {
        for (let i = 0; i < obj.children.length; i++) markSkipTree(obj.children[i]);
      }
    };
    const scanDataForObjs = (val, depth = 0) => {
      if (!val || depth > 3) return;
      if (val.isObject3D) { markSkipTree(val); return; }
      if (Array.isArray(val)) {
        for (let i = 0; i < val.length; i++) scanDataForObjs(val[i], depth + 1);
      } else if (typeof val === "object") {
        for (const k in val) {
          if (k === "previewMats" || k === "buildingId" || k === "buildingType") continue;
          scanDataForObjs(val[k], depth + 1);
        }
      }
    };
    if (root.userData) scanDataForObjs(root.userData, 0);
    if (Array.isArray(animatedFlagsList)) {
      for (let i = 0; i < animatedFlagsList.length; i++) {
        if (animatedFlagsList[i]?.mesh) markSkipTree(animatedFlagsList[i].mesh);
      }
    }
    for (let i = 0; i < animatedFountains.length; i++) {
      if (animatedFountains[i]) markSkipTree(animatedFountains[i]);
    }

    body.updateMatrixWorld(true);
    const invBodyMat = new THREE.Matrix4().copy(body.matrixWorld).invert();
    const byMat = new Map();
    const toRemove = [];

    body.traverse(obj => {
      if (skipSet.has(obj)) return;
      if (obj.name === "lodDetail" || obj.name === "warningBadges" || obj.name === "abWarningSprites" || obj.name === "slopeFoundationSkirt") {
        markSkipTree(obj);
        return;
      }
      if (!obj.isMesh || obj.isInstancedMesh || !obj.geometry || !obj.material) return;
      if (Array.isArray(obj.material)) return;
      if (obj.userData && obj.userData.noMerge) return;

      const mat = obj.material;
      let bucket = byMat.get(mat);
      if (!bucket) { bucket = []; byMat.set(mat, bucket); }
      bucket.push(obj);
    });

    const relMat = new THREE.Matrix4();
    const normMat = new THREE.Matrix3();

    byMat.forEach((meshes, mat) => {
      if (meshes.length < 2) return;
      let totalVerts = 0;
      let hasAnyUv = false;
      const prepared = [];

      for (let i = 0; i < meshes.length; i++) {
        const m = meshes[i];
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        const pos = g.attributes.position;
        if (!pos) { g.dispose(); continue; }
        if (!g.attributes.normal) g.computeVertexNormals();
        if (g.attributes.uv) hasAnyUv = true;

        relMat.multiplyMatrices(invBodyMat, m.matrixWorld);
        g.applyMatrix4(relMat);
        prepared.push({ g, m, count: pos.count });
        totalVerts += pos.count;
      }

      if (prepared.length < 2 || totalVerts === 0) {
        for (let i = 0; i < prepared.length; i++) prepared[i].g.dispose();
        return;
      }

      const positions = new Float32Array(totalVerts * 3);
      const normals = new Float32Array(totalVerts * 3);
      const uvs = hasAnyUv ? new Float32Array(totalVerts * 2) : null;

      let vOff = 0;
      let anyCast = false, anyRecv = false;
      for (let i = 0; i < prepared.length; i++) {
        const { g, m, count } = prepared[i];
        positions.set(g.attributes.position.array, vOff * 3);
        if (g.attributes.normal) normals.set(g.attributes.normal.array, vOff * 3);
        if (uvs && g.attributes.uv) uvs.set(g.attributes.uv.array, vOff * 2);
        if (m.castShadow) anyCast = true;
        if (m.receiveShadow) anyRecv = true;
        vOff += count;
        g.dispose();
        toRemove.push(m);
      }

      const mergedGeo = new THREE.BufferGeometry();
      mergedGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      mergedGeo.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
      if (uvs) mergedGeo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
      mergedGeo.computeBoundingSphere();

      const mergedMesh = new THREE.Mesh(mergedGeo, mat);
      mergedMesh.castShadow = anyCast;
      mergedMesh.receiveShadow = anyRecv;
      mergedMesh.frustumCulled = false;
      body.add(mergedMesh);
    });

    for (let i = 0; i < toRemove.length; i++) {
      const m = toRemove[i];
      if (m.parent) m.parent.remove(m);
      if (m.geometry && !(m.geometry.userData && m.geometry.userData.isShared)) {
        m.geometry.dispose();
      }
    }
  }


  // =========================================================
  // سیستم InstancedMesh برای سازه‌های هم‌نوع (کاهش شدید Draw Call)
  // =========================================================
  const _NON_INSTANCED_ANIM_TYPES = new Set([
    "central_plaza", "darol_hokomeh", "mosque", "farm", "threshing_floor",
    "windmill", "watermill", "observatory", "horse_racing", "royal_menagerie",
    "persian_garden", "decor_fountain", "small_plaza", "qanat_mother_well", "qanat_outlet"
  ]);
  const _buildingTemplateCache = new Map();
  let _instancedBuildingsGroup = null;

  function isInstancedBuildingCandidate(b, foothillStart = -34000, nowMs = Date.now()) {
    if (!b || !b.type) return false;
    if (isRoadType(b.type) || b.type === "farm_road" || b.type === "qanat_channel" || b.type === "city_wall") return false;
    if (_NON_INSTANCED_ANIM_TYPES.has(b.type)) return false;
    if (b.buildEndAt && b.buildEndAt > nowMs) return false;
    if (b.z <= foothillStart + 250) return false;
    return true;
  }

  function getOrCreateBuildingTemplate(THREE, key, b, createMeshFn) {
    if (_buildingTemplateCache.has(key)) return _buildingTemplateCache.get(key);
    const tmpl = createMeshFn(b.type, b.level || 1, false, b.tilesW, b.tilesD, true, 0, 0, false, b);
    if (!tmpl) return null;
    try { mergeStaticBuildingMeshes(THREE, tmpl, null); } catch (e) {}
    const body = tmpl.getObjectByName("buildingBody") || tmpl;
    body.updateMatrixWorld(true);
    const invBody = new THREE.Matrix4().copy(body.matrixWorld).invert();
    const relMat = new THREE.Matrix4();
    const parts = [];
    body.traverse(obj => {
      if (!obj.isMesh || obj.isInstancedMesh || !obj.geometry || !obj.material) return;
      if (Array.isArray(obj.material)) return;
      const g = obj.geometry.clone();
      relMat.multiplyMatrices(invBody, obj.matrixWorld);
      g.applyMatrix4(relMat);
      g.computeBoundingSphere();
      g.userData = { isShared: true };
      parts.push({ geometry: g, material: obj.material, castShadow: obj.castShadow, receiveShadow: obj.receiveShadow });
    });
    disposeObject3D(tmpl);
    _buildingTemplateCache.set(key, parts);
    return parts;
  }

  function buildInstancedBuildings(THREE, scene, allList, helpers = {}) {
    if (!THREE || !scene) return null;
    if (_instancedBuildingsGroup) {
      scene.remove(_instancedBuildingsGroup);
      _instancedBuildingsGroup.traverse(ch => {
        if (ch.isInstancedMesh && typeof ch.dispose === "function") ch.dispose();
      });
      _instancedBuildingsGroup = null;
    }
    const list = Array.isArray(allList) ? allList : getSavedBuildings();
    const createMeshFn = helpers.createMesh;
    const foothillStart = typeof helpers.foothillStart === "number" ? helpers.foothillStart : -34000;
    const getTerrainH = helpers.getTerrainHeight || (() => 0);
    if (!createMeshFn || !list.length) return null;

    const nowMs = Date.now();
    const buckets = new Map();
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (!isInstancedBuildingCandidate(b, foothillStart, nowMs)) continue;
      const key = `${b.type}_${b.level || 1}_${b.tilesW || 2}_${b.tilesD || 2}`;
      let arr = buckets.get(key);
      if (!arr) { arr = []; buckets.set(key, arr); }
      arr.push(b);
    }
    if (!buckets.size) return null;

    const grp = new THREE.Group();
    grp.name = "abadinoInstancedBuildingsGroup";
    const dummy = new THREE.Object3D();

    buckets.forEach((items, key) => {
      const parts = getOrCreateBuildingTemplate(THREE, key, items[0], createMeshFn);
      if (!parts || !parts.length) return;
      const count = items.length;
      for (let p = 0; p < parts.length; p++) {
        const part = parts[p];
        const im = new THREE.InstancedMesh(part.geometry, part.material, count);
        im.castShadow = !isMobileDevice && part.castShadow;
        im.receiveShadow = part.receiveShadow;
        im.frustumCulled = false;
        for (let i = 0; i < count; i++) {
          const b = items[i];
          const y = getTerrainH(b.x, b.z);
          dummy.position.set(b.x, y, b.z);
          dummy.rotation.set(0, b.rotY || 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          im.setMatrixAt(i, dummy.matrix);
        }
        im.instanceMatrix.needsUpdate = true;
        grp.add(im);
      }
    });

    scene.add(grp);
    _instancedBuildingsGroup = grp;
    return grp;
  }

  function updateInstancedBuildingsVisibility(show) {
    if (_instancedBuildingsGroup && _instancedBuildingsGroup.visible !== show) {
      _instancedBuildingsGroup.visible = show;
    }
  }

  let _instancedFarmsGroup = null;
  let _farmCropMeshes = new Map();
  const CROP_COLORS = {
    wheat: 0xd9a834,
    barley: 0xc2b25c,
    saffron: 0x8b44c9,
    rice: 0x5ea342,
    cotton: 0xeae6dc,
    sugarcane: 0x4b8f3a,
    date: 0x7c5328,
    pomegranate: 0xb8352e,
    pistachio: 0x6f9446,
    grape: 0x5c3673
  };

  function buildInstancedFarms(THREE, scene, allList, helpers = {}) {
    if (!THREE || !scene) return null;
    if (_instancedFarmsGroup) {
      scene.remove(_instancedFarmsGroup);
      _instancedFarmsGroup.traverse(ch => {
        if (ch.isInstancedMesh) {
          ch.geometry?.dispose?.();
          ch.dispose?.();
        }
      });
      _instancedFarmsGroup = null;
      _farmCropMeshes.clear();
    }
    const list = (Array.isArray(allList) ? allList : getSavedBuildings()).filter(b => b && b.type === "farm");
    if (!list.length) return null;

    if (!_instancedRoadUnitGeo) {
      _instancedRoadUnitGeo = new THREE.BoxGeometry(1, 1, 1);
      _instancedRoadUnitGeo.userData = { isShared: true };
    }
    const getTerrainH = helpers.getTerrainHeight || (() => 0);
    const grp = new THREE.Group();
    grp.name = "abadinoInstancedFarmsGroup";
    const dummy = new THREE.Object3D();

    // 1. ALL farm soil beds -> 1 DC
    const soilMat = getSharedMat(THREE, 0x6e4d2c, { roughness: 0.96, metalness: 0.0 });
    const soilIM = new THREE.InstancedMesh(_instancedRoadUnitGeo, soilMat, list.length);
    soilIM.receiveShadow = true;
    soilIM.frustumCulled = false;

    // 2. ALL farm irrigation channels -> 1 DC (4 thin strips per irrigated farm)
    const irrigList = list.filter(b => b.hasIrrigation);
    let irrigIM = null;
    if (irrigList.length) {
      const chMat = getSharedChannelWaterMaterial(THREE);
      irrigIM = new THREE.InstancedMesh(_instancedRoadUnitGeo, chMat, irrigList.length * 4);
      irrigIM.frustumCulled = false;
    }

    const byCrop = new Map();
    let irIdx = 0;
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      const w = (b.tilesW || 2) * GRID_SIZE;
      const d = (b.tilesD || 2) * GRID_SIZE;
      const y = getTerrainH(b.x, b.z);
      dummy.position.set(b.x, y + 1.2, b.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(w - 2, 2.4, d - 2);
      dummy.updateMatrix();
      soilIM.setMatrixAt(i, dummy.matrix);

      if (b.hasIrrigation && irrigIM) {
        const chW = 3.2;
        const strips = [
          [b.x, y + 2.6, b.z - d * 0.5 + chW * 0.5, w, 0.8, chW],
          [b.x, y + 2.6, b.z + d * 0.5 - chW * 0.5, w, 0.8, chW],
          [b.x - w * 0.5 + chW * 0.5, y + 2.6, b.z, chW, 0.8, d],
          [b.x + w * 0.5 - chW * 0.5, y + 2.6, b.z, chW, 0.8, d]
        ];
        for (let s = 0; s < 4; s++) {
          const [sx, sy, sz, sw, sh, sd] = strips[s];
          dummy.position.set(sx, sy, sz);
          dummy.scale.set(sw, sh, sd);
          dummy.updateMatrix();
          irrigIM.setMatrixAt(irIdx++, dummy.matrix);
        }
      }

      if (b.cropType) {
        if (!byCrop.has(b.cropType)) byCrop.set(b.cropType, []);
        byCrop.get(b.cropType).push(b);
      }
    }
    soilIM.instanceMatrix.needsUpdate = true;
    grp.add(soilIM);
    if (irrigIM) {
      irrigIM.instanceMatrix.needsUpdate = true;
      grp.add(irrigIM);
    }

    // 3. 1 DC per cropType (e.g. ALL wheat farms = 1 DC, ALL saffron farms = 1 DC)
    byCrop.forEach((farms, cropType) => {
      const col = CROP_COLORS[cropType] || 0x5ea342;
      const cMat = getSharedMat(THREE, col, { roughness: 0.88, metalness: 0.02 });
      const im = new THREE.InstancedMesh(_instancedRoadUnitGeo, cMat, farms.length);
      im.frustumCulled = false;
      for (let i = 0; i < farms.length; i++) {
        const b = farms[i];
        const w = (b.tilesW || 2) * GRID_SIZE * 0.86;
        const d = (b.tilesD || 2) * GRID_SIZE * 0.86;
        const y = getTerrainH(b.x, b.z);
        dummy.position.set(b.x, y + 4.8, b.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(w, 4.5, d);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
      grp.add(im);
      _farmCropMeshes.set(cropType, { im, farms, getTerrainH });
    });

    scene.add(grp);
    _instancedFarmsGroup = grp;
    return grp;
  }

  function updateInstancedFarmsAnim(nowSec) {
    if (!_farmCropMeshes.size) return;
    const dummy = new THREE.Object3D();
    _farmCropMeshes.forEach(({ im, farms, getTerrainH }) => {
      const sway = Math.sin(nowSec * 2.2) * 0.025;
      for (let i = 0; i < farms.length; i++) {
        const b = farms[i];
        const w = (b.tilesW || 2) * GRID_SIZE * 0.86;
        const d = (b.tilesD || 2) * GRID_SIZE * 0.86;
        const y = getTerrainH(b.x, b.z);
        dummy.position.set(b.x, y + 4.8, b.z);
        dummy.rotation.set(sway, 0, sway * 0.5);
        dummy.scale.set(w, 4.5, d);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
    });
  }

  return {
    GRID_SIZE, MAIN_ROAD_TILES, MAIN_ROAD_HALF_W, MAIN_ROAD_CHANNEL_BLOCK_TILES, MAIN_ROAD_CHANNEL_BLOCK_SIZE,
    PLAZA_INNER_R, PLAZA_OUTER_R, PLAZA_RING_SEGMENTS,
    disposeObject3D, invalidateCache, snapToGrid, snapForTiles, isRoadType, isWalkablePathType, getSavedBuildings, getNonRoadBuildings, updateInstancedRoadsLOD,
    getPlazaRingChannels, savePlazaRingChannels, activateFullPlazaRingChannels,
    getMainRoadChannels, saveMainRoadChannels, getMainRoadBlockIndex, addMainRoadChannelBlock,
    getRiverBanksAt, isBoxNearRiver, getActiveQanatOutlets, computeWateredChannelNetwork,
    resolveWaterChannelCandidateAt, canPlaceWaterChannelAt,
    getWellRadiusCells, getAbAnbarRadiusCells, getWindcatcherRadiusCells,
    isConnectedToMainRoad, hasWaterAccess, getRoadNeighbors,
    isPointAtMainRoadIntersection, getDirtRoadTexture, updateWaterChannels,
    getKahgelTexture, getKahgelDarkTexture, getFiredBrickTexture, getDressedStoneTexture,
    getLatticeWindowTexture, getSharedMat, getSharedChannelWaterMaterial, getSharedPoolWaterMaterial,
    setNightLighting, createWarningSprites, createBuildingMeshByType, createConstructionOverlay, buildTiledMainRoad, buildInstancedRoads, mergeStaticBuildingMeshes, isInstancedBuildingCandidate, buildInstancedBuildings, updateInstancedBuildingsVisibility, buildInstancedFarms, updateInstancedFarmsAnim
  };
})();
