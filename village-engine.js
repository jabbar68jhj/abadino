/* =========================================================
   آبادینو | موتور مکمل سازه‌ها، بافت‌ها و راه‌های هوشمند (village-engine.js)
   - [اصلاح باگ ۲] کش کردن لیست ساختمان‌ها برای جلوگیری از کندی
   ========================================================= */

window.ABADINO_VILLAGE_ENGINE = (() => {
  const GRID_SIZE = 36;
  const MAIN_ROAD_TILES = 6;
  const MAIN_ROAD_HALF_W = (MAIN_ROAD_TILES * GRID_SIZE) * 0.5;

  let cachedIranFlagTex = null;
  let cachedKhameneiTex = null;
  let cachedKhomeiniTex = null;
  let cachedMojtabaTex = null;
  let cachedMudBrickTex = null;
  let cachedFiredBrickTex = null;
  let cachedWoodDoorTex = null;
  let cachedWindowTex = null;
  let cachedDirtRoadTex = null;

  // ✅ [اصلاح باگ ۲] کش لیست ساختمان‌ها در حافظه (RAM)
  let _savedBuildingsCache = null;

  function snapToGrid(val) {
    return Math.round(val / GRID_SIZE) * GRID_SIZE;
  }

  function snapForTiles(val, tiles) {
    if (tiles % 2 === 1) {
      return Math.floor(val / GRID_SIZE) * GRID_SIZE + GRID_SIZE * 0.5;
    }
    return Math.round(val / GRID_SIZE) * GRID_SIZE;
  }

  function isRoadType(type) {
    return type === "road_small" || type === "road_big";
  }

  // ✅ [باگ ۲] نسخه‌ی کش‌شده
  function getSavedBuildings() {
    if (_savedBuildingsCache !== null) return _savedBuildingsCache;
    try {
      const raw = JSON.parse(localStorage.getItem("abadino_placed_buildings_v1") || "[]");
      _savedBuildingsCache = Array.isArray(raw) ? raw : [];
    } catch (e) {
      _savedBuildingsCache = [];
    }
    return _savedBuildingsCache;
  }

  // ✅ [باگ ۲] تابع جدید برای ریست کردن کش (از village.js صدا زده می‌شود)
  function invalidateCache() {
    _savedBuildingsCache = null;
  }

  function boxesTouch(a, b, tol = 10) {
    const aw = ((a.tilesW || 1) * GRID_SIZE) * 0.5;
    const ad = ((a.tilesD || 1) * GRID_SIZE) * 0.5;
    const bw = ((b.tilesW || 1) * GRID_SIZE) * 0.5;
    const bd = ((b.tilesD || 1) * GRID_SIZE) * 0.5;
    return Math.abs(a.x - b.x) <= (aw + bw + tol) && Math.abs(a.z - b.z) <= (ad + bd + tol);
  }

  function isConnectedToMainRoad(buildingId) {
    const list = getSavedBuildings();
    const target = list.find(b => b.id === buildingId);
    if (!target) return false;

    const targetHalfD = ((target.tilesD || 1) * GRID_SIZE) * 0.5;
    if (Math.abs(target.z) - targetHalfD <= MAIN_ROAD_HALF_W + 6) return true;

    const roads = list.filter(b => isRoadType(b.type));
    const visited = new Set();
    const queue = [];

    roads.forEach(r => {
      const rHalfD = ((r.tilesD || 1) * GRID_SIZE) * 0.5;
      if (Math.abs(r.z) - rHalfD <= MAIN_ROAD_HALF_W + 8) {
        visited.add(r.id);
        queue.push(r);
      }
    });

    while (queue.length > 0) {
      const cur = queue.shift();
      for (const other of roads) {
        if (!visited.has(other.id) && boxesTouch(cur, other, 8)) {
          visited.add(other.id);
          queue.push(other);
        }
      }
    }

    if (isRoadType(target.type)) return visited.has(target.id);
    return roads.some(r => visited.has(r.id) && boxesTouch(target, r, 10));
  }

  function getRoadNeighbors(x, z, tilesW, tilesD) {
    const hw = (tilesW * GRID_SIZE) * 0.5;
    const hd = (tilesD * GRID_SIZE) * 0.5;
    const list = getSavedBuildings().filter(b => isRoadType(b.type));

    const hasRoadAt = (tx, tz) => {
      if (Math.abs(tz) < MAIN_ROAD_HALF_W - 1) return true;
      return list.some(r => {
        const rw = ((r.tilesW || 1) * GRID_SIZE) * 0.5;
        const rd = ((r.tilesD || 1) * GRID_SIZE) * 0.5;
        return Math.abs(tx - r.x) < rw - 1 && Math.abs(tz - r.z) < rd - 1;
      });
    };

    return {
      n: hasRoadAt(x, z - hd - 6),
      s: hasRoadAt(x, z + hd + 6),
      e: hasRoadAt(x + hw + 6, z),
      w: hasRoadAt(x - hw - 6, z)
    };
  }

  function createRoadTileCanvas() {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");

    ctx.fillStyle = "#ddb277";
    ctx.fillRect(0, 0, 128, 128);

    ctx.strokeStyle = "rgba(150, 106, 56, 0.22)";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 126, 126);

    const bricks = [
      [28, 30, 11, 5, 0.15],
      [88, 26, 10, 5, -0.2],
      [62, 66, 12, 5, 0.08],
      [34, 96, 10, 5, -0.12],
      [96, 92, 11, 5, 0.18]
    ];
    bricks.forEach(([bx, by, bw, bh, rot]) => {
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(rot);
      ctx.fillStyle = "rgba(115, 76, 36, 0.35)";
      ctx.fillRect(-bw / 2 + 1, -bh / 2 + 2, bw, bh);
      ctx.fillStyle = "#f2d8a8";
      ctx.fillRect(-bw / 2, -bh / 2, bw, bh);
      ctx.restore();
    });

    return c;
  }

  // ✅ [باگ ۵ هم در همین تابع حل شد] کش برای همه‌ی repeatX/repeatY
  const _dirtRoadTexCache = new Map();
  function getDirtRoadTexture(THREE, repeatX = 1, repeatY = 1) {
    const key = `${repeatX}_${repeatY}`;
    if (_dirtRoadTexCache.has(key)) return _dirtRoadTexCache.get(key);
    const tex = new THREE.CanvasTexture(createRoadTileCanvas());
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    _dirtRoadTexCache.set(key, tex);
    return tex;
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
    for (let r = 0; r < 8; r++) {
      const y = r * rowH, offset = (r % 2) * 32;
      for (let col = 0; col < 5; col++) ctx.fillRect(col * colW + offset, y, 2.2, rowH);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    cachedMudBrickTex = tex;
    return tex;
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
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    cachedFiredBrickTex = tex;
    return tex;
  }

  function getWoodDoorTexture(THREE) {
    if (cachedWoodDoorTex) return cachedWoodDoorTex;
    const c = document.createElement("canvas");
    c.width = 128; c.height = 192;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#4b2c16"; ctx.fillRect(0, 0, 128, 192);
    for (let x = 0; x < 128; x += 21) {
      ctx.fillStyle = x % 42 === 0 ? "#56341c" : "#442712";
      ctx.fillRect(x + 1, 0, 19, 192);
    }
    ctx.fillStyle = "#221106"; ctx.fillRect(62, 0, 4, 192);
    [34, 96, 158].forEach(y => {
      ctx.fillStyle = "#2f1b0d"; ctx.fillRect(4, y, 120, 12);
      ctx.fillStyle = "#cbd5e1";
      for (let x = 14; x < 120; x += 24) { ctx.beginPath(); ctx.arc(x, y + 6, 3, 0, Math.PI * 2); ctx.fill(); }
    });
    cachedWoodDoorTex = new THREE.CanvasTexture(c);
    return cachedWoodDoorTex;
  }

  function getLatticeWindowTexture(THREE) {
    if (cachedWindowTex) return cachedWindowTex;
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#f59e0b"; ctx.fillRect(0, 0, 128, 128);
    const colors = ["#fde047", "#38bdf8", "#fb923c", "#4ade80"];
    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 4; col++) {
        ctx.fillStyle = colors[(r + col) % colors.length];
        ctx.fillRect(col * 32 + 4, r * 32 + 4, 24, 24);
      }
    }
    ctx.strokeStyle = "#451a03"; ctx.lineWidth = 6; ctx.strokeRect(3, 3, 122, 122);
    cachedWindowTex = new THREE.CanvasTexture(c);
    return cachedWindowTex;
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
    cachedIranFlagTex = new THREE.CanvasTexture(c);
    return cachedIranFlagTex;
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

  function createConstructionOverlay(THREE, buildingObj, halfSpan) {
    const group = new THREE.Group();
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4d25, roughness: 0.85 });
    const s = halfSpan + 8, poleH = Math.min(72, Math.max(32, halfSpan * 0.32));
    [[-s, -s], [s, -s], [-s, s], [s, s]].forEach(([px, pz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2, poleH, 5), woodMat);
      pole.position.set(px, poleH * 0.5, pz);
      group.add(pole);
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

  function createRoadMesh(THREE, type, isPreview = false, tilesW = 1, tilesD = 1, posX = null, posZ = null) {
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const w = tilesW * GRID_SIZE, d = tilesD * GRID_SIZE, h = 2.6;

    const topMat = new THREE.MeshStandardMaterial({
      map: getDirtRoadTexture(THREE, tilesW, tilesD),
      roughness: 0.9, metalness: 0.0,
      transparent: isPreview, opacity: isPreview ? 0.78 : 1.0
    });
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0x8e653a,
      roughness: 0.92, metalness: 0.0,
      transparent: isPreview, opacity: isPreview ? 0.78 : 1.0
    });

    const materials = [curbMat, curbMat, topMat, curbMat, curbMat, curbMat];
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), materials);
    slab.position.set(0, h * 0.5, 0);
    slab.receiveShadow = !isPreview;
    slab.castShadow = !isPreview;
    buildingGroup.add(slab);

    const nb = (!isPreview && posX !== null && posZ !== null)
      ? getRoadNeighbors(posX, posZ, tilesW, tilesD)
      : { n: false, s: false, e: false, w: false };

    const curbW = 2.8, curbH = 1.4;
    if (!nb.n) {
      const cN = new THREE.Mesh(new THREE.BoxGeometry(w, curbH, curbW), curbMat);
      cN.position.set(0, h + curbH * 0.5, -(d * 0.5 - curbW * 0.5));
      buildingGroup.add(cN);
    }
    if (!nb.s) {
      const cS = new THREE.Mesh(new THREE.BoxGeometry(w, curbH, curbW), curbMat);
      cS.position.set(0, h + curbH * 0.5, (d * 0.5 - curbW * 0.5));
      buildingGroup.add(cS);
    }
    if (!nb.e) {
      const cE = new THREE.Mesh(new THREE.BoxGeometry(curbW, curbH, d), curbMat);
      cE.position.set((w * 0.5 - curbW * 0.5), h + curbH * 0.5, 0);
      buildingGroup.add(cE);
    }
    if (!nb.w) {
      const cW = new THREE.Mesh(new THREE.BoxGeometry(curbW, curbH, d), curbMat);
      cW.position.set(-(w * 0.5 - curbW * 0.5), h + curbH * 0.5, 0);
      buildingGroup.add(cW);
    }

    if (!isPreview && tilesW === 1 && tilesD === 1) {
      const chipMat = new THREE.MeshStandardMaterial({ color: 0xf2d9aa, roughness: 0.9 });
      [[-8, -7, 0.2], [7, 5, -0.3]].forEach(([cx, cz, rot]) => {
        const chip = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.65, 1.8), chipMat);
        chip.position.set(cx, h + 0.3, cz);
        chip.rotation.y = rot;
        buildingGroup.add(chip);
      });
    }

    if (isPreview) root.userData.previewMats = [topMat, curbMat];
    return root;
  }

  function createDarolHokomehMesh(THREE, level = 1, isPreview = false, tilesW = 16, tilesD = 16, skipFlagAnim = false, animatedFlagsOut = null) {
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
      if (!isPreview && !skipFlagAnim && Array.isArray(animatedFlagsOut)) animatedFlagsOut.push({ mesh: cloth, phase: Math.random() * 6.28 });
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

    if (isPreview) root.userData.previewMats = previewMats;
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

    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  function createBuildingMeshByType(THREE, type, level, isPreview, tilesW, tilesD, skipFlagAnim = false, animatedFlagsOut = null, posX = null, posZ = null) {
    if (type === "darol_hokomeh") return createDarolHokomehMesh(THREE, level, isPreview, tilesW || 16, tilesD || 16, skipFlagAnim, animatedFlagsOut);
    if (type === "house") return createMudHouseMesh(THREE, level, isPreview, tilesW || 2, tilesD || 2);
    if (type === "noble_house") return createNobleHouseMesh(THREE, level, isPreview, tilesW || 4, tilesD || 2);
    if (type === "road_small") return createRoadMesh(THREE, "road_small", isPreview, 1, 1, posX, posZ);
    if (type === "road_big") return createRoadMesh(THREE, "road_big", isPreview, 6, 6, posX, posZ);
    return null;
  }

  function buildTiledMainRoad(THREE, scene, getDirtRoadTexFn) {
    if (!scene) return;
    const roadLen = 100000;
    const roadW = MAIN_ROAD_TILES * GRID_SIZE;
    const h = 2.6;
    const tilesAlongX = Math.round(roadLen / GRID_SIZE);
    const tex = (typeof getDirtRoadTexFn === "function") ? getDirtRoadTexFn(tilesAlongX, MAIN_ROAD_TILES) : getDirtRoadTexture(THREE, tilesAlongX, MAIN_ROAD_TILES);

    const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, metalness: 0.0 });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x8e653a, roughness: 0.92, metalness: 0.0 });

    const roadGroup = new THREE.Group();
    roadGroup.name = "abadinoMainTiledRoad";

    const slab = new THREE.Mesh(new THREE.BoxGeometry(roadLen, h, roadW), [curbMat, curbMat, topMat, curbMat, curbMat, curbMat]);
    slab.position.set(0, h * 0.5, 0);
    slab.receiveShadow = true;
    roadGroup.add(slab);

    const curbW = 4.2, curbH = 1.8;
    const northCurb = new THREE.Mesh(new THREE.BoxGeometry(roadLen, curbH, curbW), curbMat);
    northCurb.position.set(0, h + curbH * 0.5, -(roadW * 0.5 - curbW * 0.5));
    const southCurb = new THREE.Mesh(new THREE.BoxGeometry(roadLen, curbH, curbW), curbMat);
    southCurb.position.set(0, h + curbH * 0.5, (roadW * 0.5 - curbW * 0.5));
    roadGroup.add(northCurb, southCurb);

    scene.add(roadGroup);
  }

  return {
    GRID_SIZE, MAIN_ROAD_TILES, MAIN_ROAD_HALF_W,
    snapToGrid, snapForTiles, isRoadType, getSavedBuildings,
    invalidateCache, // ✅ [باگ ۲]
    isConnectedToMainRoad, getDirtRoadTexture,
    createBuildingMeshByType, createConstructionOverlay, buildTiledMainRoad
  };
})();
