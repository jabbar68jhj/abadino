/* =========================================================
   آبادینو | موتور مکمل سازه‌ها، میدان‌ها، مسجد جامع، چاه آب ۳ سطحی و جوی آب داخلی (village-engine.js)
   - حذف نوار قهوه‌ای اضافی در اتصال مربع‌های ناقص به جاده دور میدان
   - جوی آب جاری در لبه داخلی نوار قهوه‌ای دو طرف راه
   - خانه خشتی ۳×۳، چاه آب ۳ سطحی، مسجد جامع ۳ سطحی + رفع پرش رنگ (Z-Fighting)
   ========================================================= */

window.ABADINO_VILLAGE_ENGINE = (() => {
  const GRID_SIZE = 36;
  const MAIN_ROAD_TILES = 6;
  const MAIN_ROAD_HALF_W = (MAIN_ROAD_TILES * GRID_SIZE) * 0.5; // 108
  const PLAZA_INNER_R = 16 * GRID_SIZE; // 576
  const PLAZA_OUTER_R = 19 * GRID_SIZE; // 684

  let cachedIranFlagTex = null;
  let cachedKhameneiTex = null;
  let cachedKhomeiniTex = null;
  let cachedMojtabaTex = null;
  let cachedKahgelTex = null;
  let cachedKahgelDarkTex = null;
  let cachedWoodDoorTex = null;
  let cachedWindowTex = null;
  let cachedDirtRoadTex = null;
  let cachedChannelWaterTex = null;

  function snapToGrid(val) { return Math.round(val / GRID_SIZE) * GRID_SIZE; }
  function snapForTiles(val, tiles) { return tiles % 2 === 1 ? Math.floor(val / GRID_SIZE) * GRID_SIZE + GRID_SIZE * 0.5 : Math.round(val / GRID_SIZE) * GRID_SIZE; }
  function isRoadType(type) { return type === "road_small" || type === "road_big"; }

  function getSavedBuildings() {
    try { const raw = JSON.parse(localStorage.getItem("abadino_placed_buildings_v1") || "[]"); return Array.isArray(raw) ? raw : []; } catch (e) { return []; }
  }

  function boxesTouch(a, b, tol = 10) {
    const aw = ((a.tilesW || 1) * GRID_SIZE) * 0.5, ad = ((a.tilesD || 1) * GRID_SIZE) * 0.5;
    const bw = ((b.tilesW || 1) * GRID_SIZE) * 0.5, bd = ((b.tilesD || 1) * GRID_SIZE) * 0.5;
    return Math.abs(a.x - b.x) <= (aw + bw + tol) && Math.abs(a.z - b.z) <= (ad + bd + tol);
  }

  function isConnectedToMainRoad(buildingId) {
    const list = getSavedBuildings();
    const target = list.find(b => b.id === buildingId);
    if (!target) return false;
    if (target.type === "central_plaza" || target.type === "darol_hokomeh" || target.type === "mosque") return true;

    const targetHalfD = ((target.tilesD || 1) * GRID_SIZE) * 0.5;
    if (Math.abs(target.z) - targetHalfD <= MAIN_ROAD_HALF_W + 6) return true;

    const hasPlaza = list.some(b => b.type === "central_plaza");
    if (hasPlaza) {
      const dist = Math.hypot(target.x, target.z);
      const rad = Math.max(((target.tilesW || 1) * GRID_SIZE) * 0.5, targetHalfD);
      if (dist - rad <= PLAZA_OUTER_R + 18) return true;
    }

    const roads = list.filter(b => isRoadType(b.type));
    const visited = new Set(), queue = [];
    roads.forEach(r => {
      const rHalfD = ((r.tilesD || 1) * GRID_SIZE) * 0.5;
      if (Math.abs(r.z) - rHalfD <= MAIN_ROAD_HALF_W + 8 || (hasPlaza && Math.hypot(r.x, r.z) - rHalfD <= PLAZA_OUTER_R + 18)) {
        visited.add(r.id); queue.push(r);
      }
    });
    while (queue.length > 0) {
      const cur = queue.shift();
      for (const other of roads) if (!visited.has(other.id) && boxesTouch(cur, other, 8)) { visited.add(other.id); queue.push(other); }
    }
    if (isRoadType(target.type)) return visited.has(target.id);
    return roads.some(r => visited.has(r.id) && boxesTouch(target, r, 10));
  }

  // بررسی هوشمند همسایه‌های راه (شامل جاده اصلی و حلقه دور میدان مرکزی) برای حذف نوارهای قهوه‌ای اضافی
  function getRoadNeighbors(x, z, tilesW, tilesD) {
    const hw = (tilesW * GRID_SIZE) * 0.5, hd = (tilesD * GRID_SIZE) * 0.5;
    const allList = getSavedBuildings();
    const hasPlaza = allList.some(b => b.type === "central_plaza");
    const roads = allList.filter(b => isRoadType(b.type));

    const hasRoadAt = (tx, tz) => {
      if (Math.abs(tz) < MAIN_ROAD_HALF_W - 1) return true;
      if (hasPlaza && Math.hypot(tx, tz) <= PLAZA_OUTER_R + 8) return true;
      return roads.some(r => {
        const rw = ((r.tilesW || 1) * GRID_SIZE) * 0.5, rd = ((r.tilesD || 1) * GRID_SIZE) * 0.5;
        return Math.abs(tx - r.x) < rw - 1 && Math.abs(tz - r.z) < rd - 1;
      });
    };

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
    ctx.strokeStyle = "rgba(150, 106, 56, 0.22)"; ctx.lineWidth = 2; ctx.strokeRect(1, 1, 126, 126);
    [[28, 30, 11, 5, 0.15], [88, 26, 10, 5, -0.2], [62, 66, 12, 5, 0.08], [34, 96, 10, 5, -0.12], [96, 92, 11, 5, 0.18]].forEach(([bx, by, bw, bh, rot]) => {
      ctx.save(); ctx.translate(bx, by); ctx.rotate(rot);
      ctx.fillStyle = "rgba(115, 76, 36, 0.35)"; ctx.fillRect(-bw / 2 + 1, -bh / 2 + 2, bw, bh);
      ctx.fillStyle = "#f2d8a8"; ctx.fillRect(-bw / 2, -bh / 2, bw, bh); ctx.restore();
    });
    return c;
  }

  function getDirtRoadTexture(THREE, repeatX = 1, repeatY = 1) {
    if (repeatX === 1 && repeatY === 1 && cachedDirtRoadTex) return cachedDirtRoadTex;
    const tex = new THREE.CanvasTexture(createRoadTileCanvas());
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(repeatX, repeatY);
    if (repeatX === 1 && repeatY === 1) cachedDirtRoadTex = tex;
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
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 1);
    cachedChannelWaterTex = tex; return tex;
  }

  function updateWaterChannels(dt, nowSec) {
    if (cachedChannelWaterTex) {
      cachedChannelWaterTex.offset.x -= dt * 0.85;
      cachedChannelWaterTex.offset.y = Math.sin(nowSec * 2.4) * 0.08;
    }
  }

  function createKahgelCanvas(baseHex, patchRGB, strawLight, strawDark) {
    const c = document.createElement("canvas"); c.width = 256; c.height = 256;
    const ctx = c.getContext("2d"); ctx.fillStyle = baseHex; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * 256, y = Math.random() * 256, r = 10 + Math.random() * 28, d = (Math.random() - 0.5) * 20;
      ctx.fillStyle = `rgba(${patchRGB[0] + d}, ${patchRGB[1] + d}, ${patchRGB[2] + d}, 0.22)`;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 340; i++) {
      ctx.save(); ctx.translate(Math.random() * 256, Math.random() * 256); ctx.rotate(Math.random() * Math.PI);
      ctx.fillStyle = i % 3 === 0 ? strawLight : strawDark;
      ctx.fillRect(-3.5, -0.7, 3 + Math.random() * 7, 1.4); ctx.restore();
    }
    return c;
  }

  function getKahgelTexture(THREE) {
    if (cachedKahgelTex) return cachedKahgelTex;
    const tex = new THREE.CanvasTexture(createKahgelCanvas("#d4b17f", [210, 174, 122], "rgba(245, 224, 165, 0.72)", "rgba(155, 118, 68, 0.48)"));
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2); cachedKahgelTex = tex; return tex;
  }

  function getKahgelDarkTexture(THREE) {
    if (cachedKahgelDarkTex) return cachedKahgelDarkTex;
    const tex = new THREE.CanvasTexture(createKahgelCanvas("#bc9460", [184, 144, 92], "rgba(235, 208, 148, 0.65)", "rgba(126, 92, 50, 0.52)"));
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2); cachedKahgelDarkTex = tex; return tex;
  }

  function getWoodDoorTexture(THREE) {
    if (cachedWoodDoorTex) return cachedWoodDoorTex;
    const c = document.createElement("canvas"); c.width = 128; c.height = 192;
    const ctx = c.getContext("2d"); ctx.fillStyle = "#4b2c16"; ctx.fillRect(0, 0, 128, 192);
    for (let x = 0; x < 128; x += 21) { ctx.fillStyle = x % 42 === 0 ? "#56341c" : "#442712"; ctx.fillRect(x + 1, 0, 19, 192); }
    ctx.fillStyle = "#221106"; ctx.fillRect(62, 0, 4, 192);
    [34, 96, 158].forEach(y => { ctx.fillStyle = "#2f1b0d"; ctx.fillRect(4, y, 120, 12); ctx.fillStyle = "#cbd5e1"; for (let x = 14; x < 120; x += 24) { ctx.beginPath(); ctx.arc(x, y + 6, 3, 0, Math.PI * 2); ctx.fill(); } });
    cachedWoodDoorTex = new THREE.CanvasTexture(c); return cachedWoodDoorTex;
  }

  function getLatticeWindowTexture(THREE) {
    if (cachedWindowTex) return cachedWindowTex;
    const c = document.createElement("canvas"); c.width = 128; c.height = 128;
    const ctx = c.getContext("2d"); ctx.fillStyle = "#5c3416"; ctx.fillRect(0, 0, 128, 128);
    const colors = ["#fde047", "#38bdf8", "#fb923c", "#4ade80"];
    for (let r = 0; r < 4; r++) for (let col = 0; col < 4; col++) { ctx.fillStyle = colors[(r + col) % colors.length]; ctx.fillRect(col * 32 + 5, r * 32 + 5, 22, 22); }
    ctx.strokeStyle = "#451a03"; ctx.lineWidth = 7; ctx.strokeRect(3, 3, 122, 122);
    cachedWindowTex = new THREE.CanvasTexture(c); return cachedWindowTex;
  }

  function getIranFlagTexture(THREE) {
    if (cachedIranFlagTex) return cachedIranFlagTex;
    const c = document.createElement("canvas"); c.width = 128; c.height = 84;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#239f40"; ctx.fillRect(0, 0, 128, 28); ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 28, 128, 28); ctx.fillStyle = "#da0000"; ctx.fillRect(0, 56, 128, 28);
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
    if (fileName === "khamenei.jpg") cachedKhameneiTex = tex; else if (fileName === "khomeini.jpg") cachedKhomeiniTex = tex; else if (fileName === "mojtaba.jpg") cachedMojtabaTex = tex;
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
    g.add(legs, torso, belt, head, helmet, spear, tip); return g;
  }

  // راه هوشمند + جوی آب جاری در «لبه داخلی» نوار قهوه‌ای دو طرف راه
  function createRoadMesh(THREE, type, isPreview = false, tilesW = 1, tilesD = 1, posX = null, posZ = null, hasChannel = false) {
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const w = tilesW * GRID_SIZE, d = tilesD * GRID_SIZE, h = 2.4;

    const topMat = new THREE.MeshStandardMaterial({
      map: getDirtRoadTexture(THREE, tilesW, tilesD), roughness: 0.9, metalness: 0.0,
      transparent: isPreview, opacity: isPreview ? 0.78 : 1.0,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1
    });
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0x8e653a, roughness: 0.92, metalness: 0.0,
      transparent: isPreview, opacity: isPreview ? 0.78 : 1.0
    });

    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [curbMat, curbMat, topMat, curbMat, curbMat, curbMat]);
    slab.position.set(0, h * 0.5, 0); slab.receiveShadow = !isPreview;
    buildingGroup.add(slab);

    const nb = (!isPreview && posX !== null && posZ !== null) ? getRoadNeighbors(posX, posZ, tilesW, tilesD) : { n: false, s: false, e: false, w: false };
    const curbW = 2.6, curbH = 1.35, chW = 3.0;
    const chStoneMat = hasChannel ? new THREE.MeshStandardMaterial({ color: 0x766e62, roughness: 0.92 }) : null;
    const chWaterMat = hasChannel ? new THREE.MeshStandardMaterial({
      map: getChannelWaterTexture(THREE), color: 0x38bdf8, roughness: 0.18, metalness: 0.15,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    }) : null;

    const addEdge = (isHoriz, sign) => {
      const len = isHoriz ? w : d;
      const offset = ((isHoriz ? d : w) * 0.5) - curbW * 0.5;
      const curb = new THREE.Mesh(new THREE.BoxGeometry(isHoriz ? len : curbW, curbH, isHoriz ? curbW : len), curbMat);
      curb.position.set(isHoriz ? 0 : sign * offset, h + curbH * 0.5, isHoriz ? sign * offset : 0);
      buildingGroup.add(curb);

      // جوی آب در لبه «داخلی» نوار قهوه‌ای (چسبیده به داخل نوار قهوه‌ای در دو طرف راه)
      if (hasChannel && chStoneMat && chWaterMat) {
        const innerOff = offset - curbW * 0.5 - chW * 0.5;
        const bed = new THREE.Mesh(new THREE.BoxGeometry(isHoriz ? len : chW + 0.8, 0.7, isHoriz ? chW + 0.8 : len), chStoneMat);
        bed.position.set(isHoriz ? 0 : sign * innerOff, h + 0.35, isHoriz ? sign * innerOff : 0);
        const water = new THREE.Mesh(new THREE.BoxGeometry(isHoriz ? len : chW - 0.5, 0.4, isHoriz ? chW - 0.5 : len), chWaterMat);
        water.position.set(isHoriz ? 0 : sign * innerOff, h + 0.85, isHoriz ? sign * innerOff : 0);
        buildingGroup.add(bed, water);
      }
    };

    if (!nb.n) addEdge(true, -1);
    if (!nb.s) addEdge(true, 1);
    if (!nb.e) addEdge(false, 1);
    if (!nb.w) addEdge(false, -1);

    if (isPreview) root.userData.previewMats = [topMat, curbMat];
    return root;
  }

  // میدان مرکزی دایره‌ای (۳۲×۳۲)
  function createCentralPlazaMesh(THREE, level = 1, isPreview = false) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.88, metalness: 0.04, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };

    const R = PLAZA_INNER_R;
    const matStone = mkMat(lvl === 3 ? 0xd9d2c5 : 0xb5aba0, { roughness: 0.84 }), matStoneDark = mkMat(0x8d8478, { roughness: 0.88 });
    const matKahgel = mkMat(0xdcb984, { map: getKahgelTexture(THREE), roughness: 0.9 }), matKahgelDark = mkMat(0xc0955e, { map: getKahgelDarkTexture(THREE), roughness: 0.92 });
    const matWater = mkMat(0x0ea5e9, { roughness: 0.22, metalness: 0.2, emissive: 0x0369a1, emissiveIntensity: 0.25 });
    const matTurquoise = mkMat(0x14b8a6, { roughness: 0.3, metalness: 0.2 }), matGold = mkMat(0xfacc15, { roughness: 0.28, metalness: 0.72 });
    const matGarden = mkMat(0x3f7d32, { roughness: 0.9 }), matCypress = mkMat(0x1f5c2e, { roughness: 0.85 }), matGlow = mkMat(0xffe082, { emissive: 0xffb300, emissiveIntensity: 1.1 });

    const baseCylinder = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 10, 12, 40), matStoneDark); baseCylinder.position.y = 6; baseCylinder.receiveShadow = !isPreview;
    const innerFloor = new THREE.Mesh(new THREE.CylinderGeometry(R - 18, R - 18, 2.5, 40), matKahgel); innerFloor.position.y = 13.5; innerFloor.receiveShadow = !isPreview;
    const walk1 = new THREE.Mesh(new THREE.BoxGeometry(R * 1.9, 1.8, 74), matStone); walk1.position.y = 15.8;
    const walk2 = new THREE.Mesh(new THREE.BoxGeometry(74, 1.8, R * 1.9), matStone); walk2.position.y = 16.0;
    buildingGroup.add(baseCylinder, innerFloor, walk1, walk2);

    const wallH = 14, wallSegCount = 32;
    for (let i = 0; i < wallSegCount; i++) {
      const ang = (i / wallSegCount) * Math.PI * 2;
      if ([0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].some(c => Math.abs(Math.atan2(Math.sin(ang - c), Math.cos(ang - c))) < 0.14)) continue;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(14, wallH, (2 * Math.PI * R) / wallSegCount + 4), i % 2 === 0 ? matKahgelDark : matStone);
      seg.position.set(Math.cos(ang) * (R - 10), 12 + wallH * 0.5, Math.sin(ang) * (R - 10)); seg.rotation.y = -ang;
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
    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(poolR, poolR, 10, 16), matWater); poolWater.position.y = 24;
    const fBase = new THREE.Mesh(new THREE.CylinderGeometry(20, 28, 22, 10), matStone); fBase.position.y = 30;
    buildingGroup.add(poolRim, poolWater, fBase);
    if (lvl >= 2) {
      const fTier = new THREE.Mesh(new THREE.CylinderGeometry(36, 16, 10, 12), matTurquoise); fTier.position.y = 44;
      const fJet = new THREE.Mesh(new THREE.ConeGeometry(12, 34, 8), matWater); fJet.position.y = 64;
      buildingGroup.add(fTier, fJet);
    }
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

  // میدان کوچک دایره‌ای (۸×۸)
  function createSmallPlazaMesh(THREE, level = 1, isPreview = false) {
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.88, metalness: 0.04, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };

    const R = 4 * GRID_SIZE;
    const matStone = mkMat(0xb8afa2), matKahgel = mkMat(0xdcb984, { map: getKahgelTexture(THREE) }), matKahgelDark = mkMat(0xc0955e, { map: getKahgelDarkTexture(THREE) });
    const matWater = mkMat(0x0ea5e9, { roughness: 0.2, emissive: 0x0369a1, emissiveIntensity: 0.25 }), matGarden = mkMat(0x3f7d32), matCypress = mkMat(0x1f5c2e);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 4, 8, 24), matStone); base.position.y = 4; base.receiveShadow = !isPreview;
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(R - 8, R - 8, 2, 24), matKahgel); floor.position.y = 9.2;
    const poolRim = new THREE.Mesh(new THREE.CylinderGeometry(42, 46, 8, 12), matKahgelDark); poolRim.position.y = 14;
    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(36, 36, 7, 12), matWater); poolWater.position.y = 15.2;
    buildingGroup.add(base, floor, poolRim, poolWater);

    [0.78, 2.35, 3.92, 5.50].forEach(ang => {
      const gx = Math.cos(ang) * 86, gz = Math.sin(ang) * 86;
      const g = new THREE.Mesh(new THREE.CylinderGeometry(24, 26, 4, 8), matGarden); g.position.set(gx, 12, gz);
      const t = new THREE.Mesh(new THREE.ConeGeometry(10, 32, 6), matCypress); t.position.set(gx, 28, gz); if (!isPreview) t.castShadow = true;
      const b = new THREE.Mesh(new THREE.BoxGeometry(26, 5, 10), matStone); b.position.set(Math.cos(ang) * 58, 13, Math.sin(ang) * 58); b.rotation.y = -ang + Math.PI * 0.5;
      buildingGroup.add(g, t, b);
    });
    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  // چاه آب سنتی با ارتقای ظاهری ۳ سطحی
  function createWaterWellMesh(THREE, level = 1, isPreview = false) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.88, metalness: 0.04, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };

    const matBase = mkMat(0xbfa072, { map: getKahgelDarkTexture(THREE) }), matStone = mkMat(lvl >= 2 ? 0xb4aba0 : 0x9a9286);
    const matKahgel = mkMat(0xdcb984, { map: getKahgelTexture(THREE) }), matWood = mkMat(0x5c381c);
    const matWater = mkMat(0x0ea5e9, { roughness: 0.15, emissive: 0x0369a1, emissiveIntensity: 0.35 });
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.25, metalness: 0.25 }), matGold = mkMat(0xfacc15, { metalness: 0.72, roughness: 0.26 });
    const matGlow = mkMat(0xffe082, { emissive: 0xffb300, emissiveIntensity: 1.2 });

    const pad = new THREE.Mesh(new THREE.BoxGeometry(72, 4, 72), matBase); pad.position.y = 2; pad.receiveShadow = !isPreview;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(20, 23, 16, 14), lvl >= 3 ? matTurquoise : matStone); rim.position.y = 12; if (!isPreview) rim.castShadow = true;
    const water = new THREE.Mesh(new THREE.CylinderGeometry(16.5, 16.5, 2, 12), matWater); water.position.y = 19.5;
    buildingGroup.add(pad, rim, water);

    [-18, 18].forEach(px => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, lvl >= 2 ? 40 : 34, 6), lvl >= 2 ? matKahgel : matWood);
      post.position.set(px, lvl >= 2 ? 24 : 21, 0); buildingGroup.add(post);
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(44, 4, 5), matWood); beam.position.set(0, lvl >= 2 ? 44 : 38, 0);
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 16, 5), matKahgel); rope.position.set(0, 32, 0);
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 3.5, 7, 8), matWood); bucket.position.set(0, 23, 0);
    buildingGroup.add(beam, rope, bucket);

    // سطح ۲: سایه‌بان کاه‌گلی و کوزه‌های سفالی
    if (lvl >= 2) {
      const roof = new THREE.Mesh(new THREE.ConeGeometry(30, 15, 4), matKahgel); roof.position.set(0, 52, 0); roof.rotation.y = Math.PI * 0.25;
      const jar1 = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 4.5, 9, 8), matKahgel); jar1.position.set(-24, 8.5, 20);
      const jar2 = new THREE.Mesh(new THREE.CylinderGeometry(3, 4, 8, 8), matKahgel); jar2.position.set(24, 8, 22);
      buildingGroup.add(roof, jar1, jar2);
    }
    // سطح ۳: تاج طلایی، حاشیه فیروزه‌ای و فانوس
    if (lvl >= 3) {
      const finial = new THREE.Mesh(new THREE.ConeGeometry(3.5, 10, 6), matGold); finial.position.set(0, 63, 0);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(3.2, 8, 8), matGlow); lamp.position.set(0, 41, 14);
      buildingGroup.add(finial, lamp);
    }

    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  // مسجد جامع (۲۰×۲۰) — قابل ارتقا تا ۳ سطح
  function createGrandMosqueMesh(THREE, level = 1, isPreview = false, tilesW = 20, tilesD = 20) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.9, metalness: 0.03, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };

    const matBase = mkMat(0xc4a274, { map: getKahgelDarkTexture(THREE) });
    const matCourtyard = mkMat(lvl >= 3 ? 0xedd7ae : 0xe2c79a, { map: getKahgelTexture(THREE) });
    const matKahgel = mkMat(lvl >= 3 ? 0xe8c996 : 0xe0be88, { map: getKahgelTexture(THREE) });
    const matKahgelDark = mkMat(0xc29760, { map: getKahgelDarkTexture(THREE) });
    const matDoor = mkMat(0xffffff, { map: getWoodDoorTexture(THREE), roughness: 0.72 });
    const matWin = mkMat(0xffffff, { map: getLatticeWindowTexture(THREE), emissive: 0xf59e0b, emissiveIntensity: 0.55 });
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.28, metalness: 0.25, emissive: 0x0369a1, emissiveIntensity: 0.25 });
    const matGold = mkMat(0xfacc15, { roughness: 0.26, metalness: 0.74 });
    const matGarden = mkMat(0x3f7d32, { roughness: 0.9 });
    const matCypress = mkMat(0x1f5c2e, { roughness: 0.85 });
    const matGlow = mkMat(0xffe082, { emissive: 0xffb300, emissiveIntensity: 1.2, roughness: 0.2 });

    const addBox = (w, h, d, x, y, z, mat, cast = false) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z);
      if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; } else if (!isPreview) m.receiveShadow = true;
      buildingGroup.add(m); return m;
    };

    const fullSize = tilesW * GRID_SIZE;
    addBox(fullSize, 16, fullSize, 0, 8, 0, matBase, false);
    addBox(fullSize - 36, 2.5, fullSize - 36, 0, 17.5, 0, matCourtyard, false);

    const half = 320, wallH = lvl >= 3 ? 50 : 44;
    addBox(fullSize - 56, wallH, 18, 0, 19 + wallH * 0.5, half, matKahgel, true);
    addBox(18, wallH, fullSize - 56, -half, 19 + wallH * 0.5, 0, matKahgel, true);
    addBox(18, wallH, fullSize - 56, half, 19 + wallH * 0.5, 0, matKahgel, true);
    addBox(230, wallH, 18, -205, 19 + wallH * 0.5, -half, matKahgel, true);
    addBox(230, wallH, 18, 205, 19 + wallH * 0.5, -half, matKahgel, true);

    addBox(146, 92, 34, 0, 65, -half, matKahgelDark, true);
    addBox(152, 8, 38, 0, 115, -half, lvl >= 2 ? matTurquoise : matKahgelDark, false);
    if (lvl >= 3) addBox(158, 4, 40, 0, 121.5, -half, matGold, false);
    addBox(64, 58, 8, 0, 48, -half - 16, matDoor, false);

    addBox(340, 72, 180, 0, 55, 190, matKahgel, true);
    addBox(156, 108, 42, 0, 73, 94, matKahgelDark, true);
    addBox(162, 8, 46, 0, 131, 94, lvl >= 2 ? matTurquoise : matKahgelDark, false);
    if (lvl >= 3) addBox(168, 4, 48, 0, 137.5, 94, matGold, false);
    addBox(72, 64, 8, 0, 51, 72, matDoor, false);
    [-110, -68, 68, 110].forEach(wx => addBox(22, 28, 4, wx, 56, 98, matWin, false));

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(64, 68, 22, 18), matKahgelDark); drum.position.set(0, 102, 190);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(66, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.6), lvl >= 2 ? matTurquoise : matKahgel); dome.position.set(0, 112, 190); if (!isPreview) dome.castShadow = true;
    const finial = new THREE.Mesh(new THREE.ConeGeometry(6, 32, 8), matGold); finial.position.set(0, 190, 190);
    buildingGroup.add(drum, dome, finial);
    if (lvl >= 3) { const crownRing = new THREE.Mesh(new THREE.TorusGeometry(66, 4.5, 8, 28), matGold); crownRing.rotation.x = Math.PI * 0.5; crownRing.position.set(0, 114, 190); buildingGroup.add(crownRing); }

    const minaretH = lvl >= 3 ? 195 : 175;
    [-108, 108].forEach(mx => {
      const mBody = new THREE.Mesh(new THREE.CylinderGeometry(16, 20, minaretH, 12), matKahgel); mBody.position.set(mx, 19 + minaretH * 0.5, 96); if (!isPreview) mBody.castShadow = true;
      const mBalc = new THREE.Mesh(new THREE.CylinderGeometry(23, 21, 14, 12), lvl >= 3 ? matGold : matKahgelDark); mBalc.position.set(mx, 12 + minaretH, 96);
      const mTop = new THREE.Mesh(new THREE.CylinderGeometry(13, 15, 28, 12), lvl >= 2 ? matTurquoise : matKahgelDark); mTop.position.set(mx, 32 + minaretH, 96);
      const mCap = new THREE.Mesh(new THREE.ConeGeometry(13, 24, 10), matGold); mCap.position.set(mx, 58 + minaretH, 96);
      buildingGroup.add(mBody, mBalc, mTop, mCap);
    });

    const poolRim = new THREE.Mesh(new THREE.CylinderGeometry(68, 72, 10, 12), lvl >= 2 ? matTurquoise : matKahgelDark); poolRim.position.set(0, 24, -80);
    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(60, 60, 8, 12), matTurquoise); poolWater.position.set(0, 26, -80);
    buildingGroup.add(poolRim, poolWater);

    if (lvl >= 2) {
      [[-180, -80], [180, -80]].forEach(([gx, gz]) => {
        addBox(96, 5, 130, gx, 21.5, gz, matGarden, false);
        const t1 = new THREE.Mesh(new THREE.ConeGeometry(14, 46, 7), matCypress); t1.position.set(gx, 46, gz - 28);
        const t2 = new THREE.Mesh(new THREE.ConeGeometry(12, 38, 7), matCypress); t2.position.set(gx, 42, gz + 28);
        buildingGroup.add(t1, t2);
      });
    }
    if (lvl >= 3) {
      const fBase = new THREE.Mesh(new THREE.CylinderGeometry(10, 14, 18, 8), matGold); fBase.position.set(0, 35, -80);
      const fJet = new THREE.Mesh(new THREE.ConeGeometry(8, 22, 8), matTurquoise); fJet.position.set(0, 53, -80);
      buildingGroup.add(fBase, fJet);
      [[-82, -162], [82, -162], [-82, 2], [82, 2]].forEach(([lx, lz]) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 3, 24, 6), matGold); post.position.set(lx, 31, lz);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(5, 8, 8), matGlow); lamp.position.set(lx, 46, lz);
        buildingGroup.add(post, lamp);
      });
    }

    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  // دارالحکومه ۲۰×۲۰ کاه‌گلی
  function createDarolHokomehMesh(THREE, level = 1, isPreview = false, tilesW = 20, tilesD = 20, skipFlagAnim = false, animatedFlagsOut = null) {
    const lvl = Math.max(1, Math.min(15, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const scaleFactor = (tilesW || 20) / 16;
    const inner = new THREE.Group(); inner.scale.set(scaleFactor, 1 + (scaleFactor - 1) * 0.5, scaleFactor); buildingGroup.add(inner);

    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.9, metalness: 0.02, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };
    const kahgelTex = getKahgelTexture(THREE), kahgelDarkTex = getKahgelDarkTexture(THREE), doorTex = getWoodDoorTexture(THREE), winTex = getLatticeWindowTexture(THREE);
    const matBase = mkMat(lvl >= 15 ? 0xe3cca6 : 0xc4a274, { map: kahgelDarkTex }), matCourtyard = mkMat(lvl >= 12 ? 0xeed9b4 : 0xe0c496, { map: kahgelTex }), matPath = mkMat(0xd0b284, { map: kahgelDarkTex });
    const matKahgel = mkMat(lvl >= 13 ? 0xf2dbb0 : 0xdcb984, { map: kahgelTex }), matKahgelDark = mkMat(0xc59a64, { map: kahgelDarkTex }), matDoorWood = mkMat(0xffffff, { map: doorTex, roughness: 0.72 });
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.3, metalness: 0.25, emissive: 0x0369a1, emissiveIntensity: 0.25 }), matDome = mkMat(lvl >= 13 ? 0xf59e0b : 0x0ea5e9, { roughness: 0.25, metalness: lvl >= 13 ? 0.72 : 0.28 });
    const matGold = mkMat(0xfacc15, { roughness: 0.26, metalness: 0.74 }), matWindowGlow = mkMat(0xffffff, { map: winTex, emissive: 0xf59e0b, emissiveIntensity: 0.55 });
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
      g.add(leftPillar, rightPillar, topBar, doorWood);
      if (!isPreview) { const gL = createStaticGateGuard(THREE); gL.position.set(-gW * 0.5 - 11, 0, 18); const gR = createStaticGateGuard(THREE); gR.position.set(gW * 0.5 + 11, 0, 18); g.add(gL, gR); }
      if (hasPortraits) {
        const picL = new THREE.Mesh(new THREE.PlaneGeometry(17, 27), khomeiniMat); picL.position.set(-gW * 0.5 + 12, gH * 0.52, 15.2);
        const picR = new THREE.Mesh(new THREE.PlaneGeometry(17, 27), khameneiMat); picR.position.set(gW * 0.5 - 12, gH * 0.52, 15.2);
        const picC = new THREE.Mesh(new THREE.PlaneGeometry(21, 29), mojtabaMat); picC.position.set(0, gH + 20, 15.5);
        g.add(picL, picR, picC);
      }
      inner.add(g);
    };
    buildGate(0, halfW, 0, true); buildGate(0, -halfW, Math.PI, true); buildGate(halfW, 0, Math.PI * 0.5, false); buildGate(-halfW, 0, -Math.PI * 0.5, false);

    addBox(248, 14, 192, 0, 26, -34, matBase, false); addBox(194, 48, 126, 0, 57, -44, matKahgel, true);
    addBox(52, 42, 102, -120, 54, -36, matKahgelDark, true); addBox(52, 42, 102, 120, 54, -36, matKahgelDark, true);
    [-68, -40, -14, 14, 40, 68].forEach(px => { const col = new THREE.Mesh(new THREE.CylinderGeometry(5, 6, 46, 8), lvl >= 12 ? matGold : matKahgelDark); col.position.set(px, 55, 48); inner.add(col); });
    [-52, -18, 18, 52].forEach(wx => addBox(18, 22, 4, wx, 55, 20, matWindowGlow, false));
    if (lvl >= 4) addBox(154, 44, 102, 0, 103, -44, matKahgel, true);
    if (lvl >= 8) { const dome = new THREE.Mesh(new THREE.SphereGeometry(38, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), matDome); dome.position.set(0, 137, -44); inner.add(dome); }

    const poolRim = new THREE.Mesh(new THREE.CylinderGeometry(48, 52, 9, 8), matKahgelDark); poolRim.position.set(0, 24, 148);
    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(42, 42, 7, 8), matTurquoise); poolWater.position.set(0, 26, 148);
    inner.add(poolRim, poolWater);
    [[-148, 148], [148, 148], [-176, -166], [176, -166]].forEach(([bx, bz]) => {
      addBox(94, 5, 70, bx, 22, bz, matGarden, false);
      if (lvl >= 2) { const t1 = new THREE.Mesh(new THREE.ConeGeometry(12, 44, 6), matCypress); t1.position.set(bx - 22, 44, bz); inner.add(t1); }
    });
    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  // خانه خشتی ۳×۳ مربع (کاه‌گلی با در و پنجره چوبی)
  function createMudHouseMesh(THREE, level = 1, isPreview = false, tilesW = 3, tilesD = 3) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const inner = new THREE.Group();
    const sc = ((tilesW || 3) * GRID_SIZE) / 72; // 1.5 برای ۳×۳
    inner.scale.set(sc, 1.15, sc);
    buildingGroup.add(inner);

    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.92, metalness: 0.02, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };
    const matBase = mkMat(0xbfa072, { map: getKahgelDarkTexture(THREE) }), matKahgel = mkMat(0xdcb87e, { map: getKahgelTexture(THREE) }), matKahgelDark = mkMat(0xc0955e, { map: getKahgelDarkTexture(THREE) });
    const matDoor = mkMat(0xffffff, { map: getWoodDoorTexture(THREE), roughness: 0.72 }), matWin = mkMat(0xffffff, { map: getLatticeWindowTexture(THREE), emissive: 0xf59e0b, emissiveIntensity: 0.5 });
    const matWater = mkMat(0x0ea5e9, { roughness: 0.3 }), matGarden = mkMat(0x4b7f36);
    const addBox = (w, h, d, x, y, z, mat, cast = false) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; } inner.add(m); return m; };

    addBox(72, 4, 72, 0, 2, 0, matBase, false);
    addBox(68, 11, 3.5, 0, 9.5, -33, matKahgel, false); addBox(3.5, 11, 66, -33, 9.5, 0, matKahgel, false); addBox(3.5, 11, 66, 33, 9.5, 0, matKahgel, false);
    addBox(22, 12, 3.5, -22, 10, 33, matKahgel, false); addBox(22, 12, 3.5, 22, 10, 33, matKahgel, false); addBox(16, 14, 2.5, 0, 11, 33.5, matDoor, false);
    addBox(58, 22, 34, 0, 15, -13, matKahgel, true); addBox(61, 3, 37, 0, 27.5, -13, matKahgelDark, false);
    addBox(11, 16, 2, 0, 12, 4.8, matDoor, false); addBox(9, 9, 2, -17, 16, 4.8, matWin, false); addBox(9, 9, 2, 17, 16, 4.8, matWin, false);
    const mudDome = new THREE.Mesh(new THREE.SphereGeometry(12, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), matKahgel); mudDome.position.set(0, 29, -13); inner.add(mudDome);
    if (lvl >= 2) { addBox(38, 2.5, 11, 0, 23, 9, matKahgelDark, false); const pool = new THREE.Mesh(new THREE.CylinderGeometry(8, 9, 2.5, 8), matWater); pool.position.set(0, 5.8, 20); inner.add(pool); addBox(14, 2, 11, -21, 5.5, 20, matGarden, false); addBox(14, 2, 11, 21, 5.5, 20, matGarden, false); }
    if (lvl >= 3) { addBox(32, 15, 22, -9, 36.5, -15, matKahgel, true); addBox(9, 18, 8, 18, 37.5, -18, matKahgelDark, false); }
    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  function createNobleHouseMesh(THREE, level = 1, isPreview = false, tilesW = 4, tilesD = 2) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.88, metalness: 0.04, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };
    const matBase = mkMat(0xc8a97c, { map: getKahgelDarkTexture(THREE) }), matKahgel = mkMat(0xe4c48e, { map: getKahgelTexture(THREE) }), matKahgelDark = mkMat(0xc69b64, { map: getKahgelDarkTexture(THREE) });
    const matDoor = mkMat(0xffffff, { map: getWoodDoorTexture(THREE), roughness: 0.72 }), matWin = mkMat(0xffffff, { map: getLatticeWindowTexture(THREE), emissive: 0xf59e0b, emissiveIntensity: 0.65 });
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.25, metalness: 0.25 }), matGold = mkMat(0xfacc15, { metalness: 0.72, roughness: 0.26 }), matGarden = mkMat(0x3f7d32), matCypress = mkMat(0x1f5c2e);
    const addBox = (w, h, d, x, y, z, mat, cast = false) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; } buildingGroup.add(m); return m; };

    const fw = tilesW * GRID_SIZE, fd = tilesD * GRID_SIZE;
    addBox(fw, 5, fd, 0, 2.5, 0, matBase, false);
    addBox(fw - 6, 15, 4, 0, 12, -33, matKahgelDark, false); addBox(4, 15, fd - 6, -69, 12, 0, matKahgelDark, false); addBox(4, 15, fd - 6, 69, 12, 0, matKahgelDark, false);
    addBox(52, 16, 4, -44, 13, 33, matKahgelDark, false); addBox(52, 16, 4, 44, 13, 33, matKahgelDark, false);
    addBox(38, 7, 5.5, 0, 24, 33, matTurquoise, false); addBox(42, 2.2, 6, 0, 28.8, 33, matGold, false); addBox(24, 18, 3, 0, 14, 33.8, matDoor, false);
    addBox(128, 28, 34, 0, 19, -13, matKahgel, true); addBox(132, 3.5, 38, 0, 34.8, -13, matTurquoise, false);
    [-26, -13, 0, 13, 26].forEach(px => { const c = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.0, 27, 8), lvl >= 2 ? matGold : matKahgelDark); c.position.set(px, 18, 16); buildingGroup.add(c); });
    [-46, -24, 0, 24, 46].forEach(wx => addBox(11, 12, 2, wx, 20, 4.8, matWin, false));
    addBox(40, 3.5, 16, 0, 7.2, 20, matTurquoise, false); addBox(34, 2.5, 14, -44, 6.5, 20, matGarden, false); addBox(34, 2.5, 14, 44, 6.5, 20, matGarden, false);
    if (lvl >= 2) [-44, 44].forEach(tx => { const t = new THREE.Mesh(new THREE.ConeGeometry(5, 22, 7), matCypress); t.position.set(tx, 18, 20); buildingGroup.add(t); });
    if (lvl >= 3) { addBox(74, 20, 28, -6, 45, -14, matKahgel, true); const dome = new THREE.Mesh(new THREE.SphereGeometry(15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), matTurquoise); dome.position.set(-6, 56, -14); buildingGroup.add(dome); }
    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  function createBuildingMeshByType(THREE, type, level, isPreview, tilesW, tilesD, skipFlagAnim = false, animatedFlagsOut = null, posX = null, posZ = null, hasChannel = false) {
    if (type === "central_plaza") return createCentralPlazaMesh(THREE, level, isPreview);
    if (type === "small_plaza") return createSmallPlazaMesh(THREE, level, isPreview);
    if (type === "water_well") return createWaterWellMesh(THREE, level, isPreview);
    if (type === "mosque") return createGrandMosqueMesh(THREE, level, isPreview, tilesW || 20, tilesD || 20);
    if (type === "darol_hokomeh") return createDarolHokomehMesh(THREE, level, isPreview, tilesW || 20, tilesD || 20, skipFlagAnim, animatedFlagsOut);
    if (type === "house") return createMudHouseMesh(THREE, level, isPreview, tilesW || 3, tilesD || 3);
    if (type === "noble_house") return createNobleHouseMesh(THREE, level, isPreview, tilesW || 4, tilesD || 2);
    if (type === "road_small") return createRoadMesh(THREE, "road_small", isPreview, 1, 1, posX, posZ, hasChannel);
    if (type === "road_big") return createRoadMesh(THREE, "road_big", isPreview, 6, 6, posX, posZ, hasChannel);
    if (type === "water_channel") return createRoadMesh(THREE, "road_small", isPreview, 1, 1, null, null, true);
    return null;
  }

  function buildTiledMainRoad(THREE, scene, getDirtRoadTexFn, hasPlaza = false) {
    if (!scene) return;
    const old = scene.getObjectByName("abadinoMainTiledRoad");
    if (old) scene.remove(old);
    const roadLen = 100000, roadW = MAIN_ROAD_TILES * GRID_SIZE, h = 2.6;
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x8e653a, roughness: 0.92, metalness: 0.0 });
    const roadGroup = new THREE.Group(); roadGroup.name = "abadinoMainTiledRoad";

    const addStraightSeg = (cx, len) => {
      const tilesAlongX = Math.max(1, Math.round(len / GRID_SIZE));
      const tex = (typeof getDirtRoadTexFn === "function") ? getDirtRoadTexFn(tilesAlongX, MAIN_ROAD_TILES) : getDirtRoadTexture(THREE, tilesAlongX, MAIN_ROAD_TILES);
      const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, metalness: 0.0 });
      const slab = new THREE.Mesh(new THREE.BoxGeometry(len, h, roadW), [curbMat, curbMat, topMat, curbMat, curbMat, curbMat]);
      slab.position.set(cx, h * 0.5, 0); slab.receiveShadow = true; roadGroup.add(slab);
      const curbW = 4.2, curbH = 1.8;
      const nC = new THREE.Mesh(new THREE.BoxGeometry(len, curbH, curbW), curbMat); nC.position.set(cx, h + curbH * 0.5, -(roadW * 0.5 - curbW * 0.5));
      const sC = new THREE.Mesh(new THREE.BoxGeometry(len, curbH, curbW), curbMat); sC.position.set(cx, h + curbH * 0.5, (roadW * 0.5 - curbW * 0.5));
      roadGroup.add(nC, sC);
    };

    if (!hasPlaza) addStraightSeg(0, roadLen);
    else {
      const sideLen = (roadLen * 0.5) - PLAZA_OUTER_R + 36;
      addStraightSeg(-(PLAZA_OUTER_R - 36 + sideLen * 0.5), sideLen);
      addStraightSeg(PLAZA_OUTER_R - 36 + sideLen * 0.5, sideLen);
      const ringTopMat = new THREE.MeshStandardMaterial({
        map: getDirtRoadTexture(THREE, 28, 3), roughness: 0.9, side: THREE.DoubleSide,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
      });
      const ringGeo = new THREE.RingGeometry(PLAZA_INNER_R, PLAZA_OUTER_R, 48); ringGeo.rotateX(-Math.PI * 0.5);
      const ringMesh = new THREE.Mesh(ringGeo, ringTopMat); ringMesh.position.y = h + 0.15; ringMesh.receiveShadow = true; roadGroup.add(ringMesh);
      const outerCurbGeo = new THREE.RingGeometry(PLAZA_OUTER_R - 4, PLAZA_OUTER_R + 1, 48); outerCurbGeo.rotateX(-Math.PI * 0.5);
      const outerCurb = new THREE.Mesh(outerCurbGeo, curbMat); outerCurb.position.y = h + 0.85; roadGroup.add(outerCurb);
    }
    scene.add(roadGroup);
  }

  return {
    GRID_SIZE, MAIN_ROAD_TILES, MAIN_ROAD_HALF_W,
    snapToGrid, snapForTiles, isRoadType, getSavedBuildings,
    isConnectedToMainRoad, getDirtRoadTexture, updateWaterChannels,
    createBuildingMeshByType, createConstructionOverlay, buildTiledMainRoad
  };
})();
