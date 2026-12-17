/* =========================================================
   آبادینو | موتور مکمل سازه‌ها، میدان‌ها، جوی آب جاری، چاه آب و مسجد جامع (village-engine.js)
   ========================================================= */

window.ABADINO_VILLAGE_ENGINE = (() => {
  const GRID_SIZE = 36;
  const MAIN_ROAD_TILES = 6;
  const MAIN_ROAD_HALF_W = (MAIN_ROAD_TILES * GRID_SIZE) * 0.5; // 108

  let cachedIranFlagTex = null, cachedKhameneiTex = null, cachedKhomeiniTex = null, cachedMojtabaTex = null;
  let cachedKahgelTex = null, cachedKahgelDarkTex = null, cachedWoodDoorTex = null, cachedWindowTex = null;
  let cachedDirtRoadTex = null, cachedCanalWaterTex = null;

  function snapToGrid(val) { return Math.round(val / GRID_SIZE) * GRID_SIZE; }
  function snapForTiles(val, tiles) { return tiles % 2 === 1 ? Math.floor(val / GRID_SIZE) * GRID_SIZE + GRID_SIZE * 0.5 : Math.round(val / GRID_SIZE) * GRID_SIZE; }
  function isRoadType(type) { return type === "road_small" || type === "road_big"; }

  function getSavedBuildings() {
    try { const raw = JSON.parse(localStorage.getItem("abadino_placed_buildings_v1") || "[]"); return Array.isArray(raw) ? raw : []; }
    catch (e) { return []; }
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
    if (target.type === "central_plaza" || target.type === "darol_hokomeh" || target.type === "grand_mosque") return true;

    const targetHalfD = ((target.tilesD || 1) * GRID_SIZE) * 0.5;
    if (Math.abs(target.z) - targetHalfD <= MAIN_ROAD_HALF_W + 6) return true;

    const hasPlaza = list.some(b => b.type === "central_plaza");
    if (hasPlaza && Math.hypot(target.x, target.z) - Math.max(((target.tilesW || 1) * GRID_SIZE) * 0.5, targetHalfD) <= 684 + 18) return true;

    const roads = list.filter(b => isRoadType(b.type));
    const visited = new Set(), queue = [];
    roads.forEach(r => {
      const rHalfD = ((r.tilesD || 1) * GRID_SIZE) * 0.5;
      if (Math.abs(r.z) - rHalfD <= MAIN_ROAD_HALF_W + 8 || (hasPlaza && Math.hypot(r.x, r.z) - rHalfD <= 684 + 18)) {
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

  function getRoadNeighbors(x, z, tilesW, tilesD) {
    const hw = (tilesW * GRID_SIZE) * 0.5, hd = (tilesD * GRID_SIZE) * 0.5;
    const list = getSavedBuildings().filter(b => isRoadType(b.type));
    const hasRoadAt = (tx, tz) => {
      if (Math.abs(tz) < MAIN_ROAD_HALF_W - 1) return true;
      return list.some(r => Math.abs(tx - r.x) < ((r.tilesW || 1) * GRID_SIZE) * 0.5 - 1 && Math.abs(tz - r.z) < ((r.tilesD || 1) * GRID_SIZE) * 0.5 - 1);
    };
    return { n: hasRoadAt(x, z - hd - 6), s: hasRoadAt(x, z + hd + 6), e: hasRoadAt(x + hw + 6, z), w: hasRoadAt(x - hw - 6, z) };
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

  // بافت آب جاری برای جوی‌های کنار راه
  function getCanalWaterTexture(THREE) {
    if (cachedCanalWaterTex) return cachedCanalWaterTex;
    const c = document.createElement("canvas"); c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#0ea5e9"; ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 28; i++) {
      ctx.fillStyle = i % 2 === 0 ? "rgba(224, 242, 254, 0.55)" : "rgba(3, 105, 161, 0.45)";
      ctx.fillRect(Math.random() * 100, Math.random() * 124, 18 + Math.random() * 26, 3);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 1);
    cachedCanalWaterTex = tex;
    return tex;
  }

  function updateWaterCanals(dt) {
    if (cachedCanalWaterTex) {
      cachedCanalWaterTex.offset.x -= dt * 0.85;
      cachedCanalWaterTex.offset.y += dt * 0.12;
    }
  }

  function createKahgelCanvas(baseHex, patchRGB, strawLight, strawDark) {
    const c = document.createElement("canvas"); c.width = 256; c.height = 256;
    const ctx = c.getContext("2d"); ctx.fillStyle = baseHex; ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) {
      const delta = (Math.random() - 0.5) * 20;
      ctx.fillStyle = `rgba(${patchRGB[0] + delta}, ${patchRGB[1] + delta}, ${patchRGB[2] + delta}, 0.22)`;
      ctx.beginPath(); ctx.arc(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 28, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = 0; i < 340; i++) {
      ctx.save(); ctx.translate(Math.random() * 256, Math.random() * 256); ctx.rotate(Math.random() * Math.PI);
      ctx.fillStyle = i % 3 === 0 ? strawLight : strawDark;
      ctx.fillRect(-3, -0.7, 3 + Math.random() * 7, 1.4); ctx.restore();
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
    [34, 96, 158].forEach(y => { ctx.fillStyle = "#2f1b0d"; ctx.fillRect(4, y, 120, 12); });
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
    cachedIranFlagTex = new THREE.CanvasTexture(c); return cachedIranFlagTex;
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
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2, poleH, 5), woodMat); pole.position.set(px, poleH * 0.5, pz); group.add(pole);
    });
    const workers = [], distOut = halfSpan + 16;
    [{ x: -halfSpan * 0.35, z: distOut, rotY: Math.PI }, { x: halfSpan * 0.35, z: distOut, rotY: Math.PI }].forEach(wp => {
      const w = createSingleWorker(THREE); w.group.position.set(wp.x, 0, wp.z); w.group.rotation.y = wp.rotY; group.add(w.group); workers.push(w);
    });
    return { group, workers, buildingObj };
  }

  function createStaticGateGuard(THREE) {
    const g = new THREE.Group();
    const robeMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.72 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6, roughness: 0.35 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.72 });
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 12, 7), robeMat); torso.position.y = 8;
    const head = new THREE.Mesh(new THREE.SphereGeometry(2.5, 7, 7), skinMat); head.position.y = 16.5;
    const helmet = new THREE.Mesh(new THREE.ConeGeometry(2.8, 4.2, 7), goldMat); helmet.position.y = 19.5;
    g.add(torso, head, helmet); return g;
  }

  // راه هوشمند + جوی آب جاری دوطرفه کنار لبه قهوه‌ای راه
  function createRoadMesh(THREE, type, isPreview = false, tilesW = 1, tilesD = 1, posX = null, posZ = null, hasCanal = false) {
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const w = tilesW * GRID_SIZE, d = tilesD * GRID_SIZE, h = 2.6;

    const topMat = new THREE.MeshStandardMaterial({ map: getDirtRoadTexture(THREE, tilesW, tilesD), roughness: 0.9, transparent: isPreview, opacity: isPreview ? 0.78 : 1.0 });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x8e653a, roughness: 0.92, transparent: isPreview, opacity: isPreview ? 0.78 : 1.0 });

    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [curbMat, curbMat, topMat, curbMat, curbMat, curbMat]);
    slab.position.set(0, h * 0.5, 0); slab.receiveShadow = !isPreview;
    buildingGroup.add(slab);

    const nb = (!isPreview && posX !== null && posZ !== null) ? getRoadNeighbors(posX, posZ, tilesW, tilesD) : { n: false, s: false, e: false, w: false };
    const curbW = 2.8, curbH = 1.4;
    const canalMat = hasCanal ? new THREE.MeshStandardMaterial({ map: getCanalWaterTexture(THREE), roughness: 0.2, metalness: 0.15, emissive: 0x0284c7, emissiveIntensity: 0.2 }) : null;
    const stoneRimMat = hasCanal ? new THREE.MeshStandardMaterial({ color: 0x7c7468, roughness: 0.9 }) : null;

    const addEdge = (isNS, sign) => {
      if (isNS) {
        const zCurb = sign * (d * 0.5 - curbW * 0.5);
        const c = new THREE.Mesh(new THREE.BoxGeometry(w, curbH, curbW), curbMat); c.position.set(0, h + curbH * 0.5, zCurb); buildingGroup.add(c);
        if (hasCanal) {
          const zCanal = sign * (d * 0.5 + 3.0);
          const rim = new THREE.Mesh(new THREE.BoxGeometry(w, 2.0, 6.2), stoneRimMat); rim.position.set(0, 1.0, zCanal);
          const water = new THREE.Mesh(new THREE.BoxGeometry(w, 0.8, 3.8), canalMat); water.position.set(0, 2.1, zCanal);
          buildingGroup.add(rim, water);
        }
      } else {
        const xCurb = sign * (w * 0.5 - curbW * 0.5);
        const c = new THREE.Mesh(new THREE.BoxGeometry(curbW, curbH, d), curbMat); c.position.set(xCurb, h + curbH * 0.5, 0); buildingGroup.add(c);
        if (hasCanal) {
          const xCanal = sign * (w * 0.5 + 3.0);
          const rim = new THREE.Mesh(new THREE.BoxGeometry(6.2, 2.0, d), stoneRimMat); rim.position.set(xCanal, 1.0, 0);
          const water = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.8, d), canalMat); water.position.set(xCanal, 2.1, 0);
          buildingGroup.add(rim, water);
        }
      }
    };

    if (!nb.n) addEdge(true, -1);
    if (!nb.s) addEdge(true, 1);
    if (!nb.e) addEdge(false, 1);
    if (!nb.w) addEdge(false, -1);

    if (isPreview) root.userData.previewMats = [topMat, curbMat];
    return root;
  }

  // میدان مرکزی (۳۲×۳۲)
  function createCentralPlazaMesh(THREE, level = 1, isPreview = false) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.88, metalness: 0.04, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };

    const R = 16 * GRID_SIZE; // 576
    const matStone = mkMat(lvl === 3 ? 0xd9d2c5 : 0xb5aba0), matStoneDark = mkMat(0x8d8478);
    const matKahgel = mkMat(0xdcb984, { map: getKahgelTexture(THREE) }), matKahgelDark = mkMat(0xc0955e, { map: getKahgelDarkTexture(THREE) });
    const matWater = mkMat(0x0ea5e9, { roughness: 0.22, emissive: 0x0369a1, emissiveIntensity: 0.25 });
    const matTurquoise = mkMat(0x14b8a6, { roughness: 0.3 }), matGold = mkMat(0xfacc15, { metalness: 0.72, roughness: 0.28 });
    const matGarden = mkMat(0x3f7d32), matCypress = mkMat(0x1f5c2e), matGlow = mkMat(0xffe082, { emissive: 0xffb300, emissiveIntensity: 1.1 });

    const baseCylinder = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 10, 12, 40), matStoneDark); baseCylinder.position.y = 6;
    const innerFloor = new THREE.Mesh(new THREE.CylinderGeometry(R - 18, R - 18, 3, 40), matKahgel); innerFloor.position.y = 12.5;
    buildingGroup.add(baseCylinder, innerFloor);

    const walk1 = new THREE.Mesh(new THREE.BoxGeometry(R * 1.92, 2, 74), matStone); walk1.position.y = 14.2;
    const walk2 = new THREE.Mesh(new THREE.BoxGeometry(74, 2, R * 1.92), matStone); walk2.position.y = 14.2;
    buildingGroup.add(walk1, walk2);

    const wallH = 14, wallSegCount = 32;
    for (let i = 0; i < wallSegCount; i++) {
      const ang = (i / wallSegCount) * Math.PI * 2;
      if ([0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].some(c => Math.abs(Math.atan2(Math.sin(ang - c), Math.cos(ang - c))) < 0.14)) continue;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(14, wallH, (2 * Math.PI * R) / wallSegCount + 4), i % 2 === 0 ? matKahgelDark : matStone);
      seg.position.set(Math.cos(ang) * (R - 10), 12 + wallH * 0.5, Math.sin(ang) * (R - 10)); seg.rotation.y = -ang;
      buildingGroup.add(seg);
    }

    [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].forEach(ang => {
      const stairGrp = new THREE.Group(); stairGrp.rotation.y = ang;
      for (let st = 0; st < 3; st++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(84, 4, 14), matStone); step.position.set(0, 2 + st * 4, R + 20 - st * 12); stairGrp.add(step);
      }
      [-48, 48].forEach(sx => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(16, 22, 16), matStoneDark); post.position.set(sx, 22, R - 8); stairGrp.add(post);
        if (lvl >= 2) { const lamp = new THREE.Mesh(new THREE.CylinderGeometry(4, 3, 10, 6), matGlow); lamp.position.set(sx, 38, R - 8); stairGrp.add(lamp); }
      });
      buildingGroup.add(stairGrp);
    });

    const poolR = lvl === 3 ? 136 : (lvl === 2 ? 122 : 108);
    const poolRim = new THREE.Mesh(new THREE.CylinderGeometry(poolR + 12, poolR + 16, 14, 16), lvl >= 2 ? matTurquoise : matStone); poolRim.position.y = 20;
    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(poolR, poolR, 12, 16), matWater); poolWater.position.y = 20.5;
    const fBase = new THREE.Mesh(new THREE.CylinderGeometry(20, 28, 22, 10), matStone); fBase.position.y = 28;
    buildingGroup.add(poolRim, poolWater, fBase);
    if (lvl >= 2) {
      const fTier = new THREE.Mesh(new THREE.CylinderGeometry(36, 16, 10, 12), matTurquoise); fTier.position.y = 42;
      const fJet = new THREE.Mesh(new THREE.ConeGeometry(12, 34, 8), matWater); fJet.position.y = 62;
      buildingGroup.add(fTier, fJet);
    }
    if (lvl >= 3) { const fGold = new THREE.Mesh(new THREE.SphereGeometry(10, 10, 8), matGold); fGold.position.y = 82; buildingGroup.add(fGold); }

    [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75].forEach(ang => {
      const qx = Math.cos(ang) * (R * 0.56), qz = Math.sin(ang) * (R * 0.56);
      const garden = new THREE.Mesh(new THREE.CylinderGeometry(92, 96, 6, 12), matGarden); garden.position.set(qx, 16, qz); buildingGroup.add(garden);
      [[-24, -14, 44], [26, 16, 38]].forEach(([ox, oz, th]) => {
        const tree = new THREE.Mesh(new THREE.ConeGeometry(16, th, 7), matCypress); tree.position.set(qx + ox, 19 + th * 0.5, qz + oz); buildingGroup.add(tree);
      });
      const bench = new THREE.Mesh(new THREE.BoxGeometry(58, 9, 18), matStone);
      bench.position.set(Math.cos(ang) * (poolR + 58), 18.5, Math.sin(ang) * (poolR + 58)); bench.rotation.y = -ang + Math.PI * 0.5; buildingGroup.add(bench);
    });

    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  // میدان کوچک دایره‌ای (۸×۸ مربع = قطر ۲۸۸ واحد)
  function createSmallPlazaMesh(THREE, level = 1, isPreview = false) {
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.88, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };

    const R = 4 * GRID_SIZE; // 144
    const matStone = mkMat(0xb5aba0), matKahgel = mkMat(0xdcb984, { map: getKahgelTexture(THREE) });
    const matWater = mkMat(0x0ea5e9, { roughness: 0.22, emissive: 0x0369a1, emissiveIntensity: 0.25 });
    const matGarden = mkMat(0x3f7d32), matCypress = mkMat(0x1f5c2e);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(R, R + 5, 8, 24), matStone); base.position.y = 4;
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(R - 10, R - 10, 2, 24), matKahgel); floor.position.y = 8.5;
    const poolRim = new THREE.Mesh(new THREE.CylinderGeometry(42, 46, 9, 12), matStone); poolRim.position.y = 12;
    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(36, 36, 8, 12), matWater); poolWater.position.y = 12.6;
    buildingGroup.add(base, floor, poolRim, poolWater);

    [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75].forEach(ang => {
      const gx = Math.cos(ang) * (R * 0.62), gz = Math.sin(ang) * (R * 0.62);
      const garden = new THREE.Mesh(new THREE.CylinderGeometry(24, 26, 4, 8), matGarden); garden.position.set(gx, 10, gz);
      const tree = new THREE.Mesh(new THREE.ConeGeometry(10, 32, 6), matCypress); tree.position.set(gx, 26, gz);
      buildingGroup.add(garden, tree);
    });

    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  // چاه آب سنتی شیک (۲×۲ مربع)
  function createWaterWellMesh(THREE, level = 1, isPreview = false) {
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.88, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };

    const matStone = mkMat(0x9a9184), matKahgel = mkMat(0xd4b17f, { map: getKahgelTexture(THREE) });
    const matWood = mkMat(0x5c381c), matWater = mkMat(0x0ea5e9, { roughness: 0.2, emissive: 0x0369a1, emissiveIntensity: 0.3 });

    const pad = new THREE.Mesh(new THREE.BoxGeometry(70, 4, 70), matKahgel); pad.position.y = 2;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(18, 21, 14, 14), matStone); rim.position.y = 11;
    const water = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 2, 12), matWater); water.position.y = 15;
    buildingGroup.add(pad, rim, water);

    [-18, 18].forEach(px => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.3, 34, 6), matWood); post.position.set(px, 21, 0); buildingGroup.add(post);
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 42, 6), matWood); beam.rotation.z = Math.PI * 0.5; beam.position.set(0, 34, 0);
    const roof1 = new THREE.Mesh(new THREE.BoxGeometry(44, 2.5, 16), matKahgel); roof1.position.set(0, 40, -6); roof1.rotation.x = 0.45;
    const roof2 = new THREE.Mesh(new THREE.BoxGeometry(44, 2.5, 16), matKahgel); roof2.position.set(0, 40, 6); roof2.rotation.x = -0.45;
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(4, 3.2, 6, 8), matWood); bucket.position.set(0, 23, 0);
    buildingGroup.add(beam, roof1, roof2, bucket);

    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  // مسجد جامع کاه‌گلی باشکوه (۲۰×۲۰ مربع — قرینه دارالحکومه در جنوب میدان)
  function createGrandMosqueMesh(THREE, level = 1, isPreview = false, tilesW = 20, tilesD = 20) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);

    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.9, metalness: 0.03, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };

    const matBase = mkMat(0xc4a274, { map: getKahgelDarkTexture(THREE) });
    const matKahgel = mkMat(0xe2c390, { map: getKahgelTexture(THREE) });
    const matKahgelDark = mkMat(0xc39760, { map: getKahgelDarkTexture(THREE) });
    const matDoor = mkMat(0xffffff, { map: getWoodDoorTexture(THREE), roughness: 0.72 });
    const matWin = mkMat(0xffffff, { map: getLatticeWindowTexture(THREE), emissive: 0xf59e0b, emissiveIntensity: 0.5 });
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.25, metalness: 0.25, emissive: 0x0369a1, emissiveIntensity: 0.25 });
    const matGold = mkMat(0xfacc15, { metalness: 0.72, roughness: 0.26 });
    const matGarden = mkMat(0x3f7d32);

    const addBox = (w, h, d, x, y, z, mat, cast = false) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z);
      if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; }
      buildingGroup.add(m); return m;
    };

    const fullSize = (tilesW || 20) * GRID_SIZE; // 720
    addBox(fullSize, 16, fullSize, 0, 8, 0, matBase, false);
    addBox(fullSize - 36, 3, fullSize - 36, 0, 17.5, 0, matKahgel, false);

    // حصار و شبستان‌های چهارطرف حیاط (کاه‌گلی)
    const wallH = 44, hw = 326;
    addBox(660, wallH, 24, 0, 19 + wallH * 0.5, hw, matKahgel, true); // ضلع جنوبی
    addBox(240, wallH, 24, -210, 19 + wallH * 0.5, -hw, matKahgel, true); // ضلع شمالی (رو به میدان)
    addBox(240, wallH, 24, 210, 19 + wallH * 0.5, -hw, matKahgel, true);
    addBox(24, wallH, 660, -hw, 19 + wallH * 0.5, 0, matKahgel, true);
    addBox(24, wallH, 660, hw, 19 + wallH * 0.5, 0, matKahgel, true);

    // سردر ورودی شمالی رو به میدان مرکزی (با در چوبی و طاق فیروزه‌ای)
    addBox(140, 84, 34, 0, 61, -hw, matKahgelDark, true);
    addBox(146, 8, 38, 0, 105, -hw, matTurquoise, false);
    addBox(74, 54, 8, 0, 46, -hw, matDoor, false);

    // شبستان اصلی و گنبدخانه باشکوه در جنوب حیاط
    addBox(280, 74, 190, 0, 56, 175, matKahgel, true);
    addBox(118, 98, 48, 0, 68, 72, matKahgelDark, true); // ایوان بلند رو به حیاط
    addBox(124, 8, 52, 0, 120, 72, matTurquoise, false);
    [-90, -45, 45, 90].forEach(wx => addBox(22, 26, 4, wx, 58, 78, matWin, false));

    // گنبد اصلی مسجد جامع (کاه‌گلی در سطح ۱، فیروزه‌ای در سطوح بالاتر)
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(74, 78, 22, 20), matKahgelDark); drum.position.set(0, 104, 175);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(76, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), lvl >= 2 ? matTurquoise : matKahgel); dome.position.set(0, 114, 175);
    const finial = new THREE.Mesh(new THREE.ConeGeometry(7, 36, 8), matGold); finial.position.set(0, 204, 175);
    buildingGroup.add(drum, dome, finial);

    // دو مناره بلند کاه‌گلی در دو طرف ایوان اصلی
    [-86, 86].forEach(mx => {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(13, 18, 185, 12), matKahgel); shaft.position.set(mx, 112, 72);
      const balcony = new THREE.Mesh(new THREE.CylinderGeometry(20, 15, 14, 12), matKahgelDark); balcony.position.set(mx, 196, 72);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(14, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), lvl >= 2 ? matTurquoise : matKahgelDark); cap.position.set(mx, 212, 72);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(3.5, 18, 6), matGold); tip.position.set(mx, 232, 72);
      buildingGroup.add(shaft, balcony, cap, tip);
    });

    // حوض وضو و باغچه وسط حیاط مسجد
    const poolRim = new THREE.Mesh(new THREE.BoxGeometry(118, 10, 86), matKahgelDark); poolRim.position.set(0, 23, -86);
    const poolWater = new THREE.Mesh(new THREE.BoxGeometry(104, 11, 72), matTurquoise); poolWater.position.set(0, 23.5, -86);
    buildingGroup.add(poolRim, poolWater);
    [-168, 168].forEach(gx => addBox(90, 5, 130, gx, 21, -86, matGarden, false));

    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  // دارالحکومه (۲۰×۲۰)
  function createDarolHokomehMesh(THREE, level = 1, isPreview = false, tilesW = 20, tilesD = 20, skipFlagAnim = false, animatedFlagsOut = null) {
    const lvl = Math.max(1, Math.min(15, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const scaleFactor = (tilesW || 20) / 16;
    const inner = new THREE.Group(); inner.scale.set(scaleFactor, 1 + (scaleFactor - 1) * 0.5, scaleFactor); buildingGroup.add(inner);

    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.9, metalness: 0.02, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };

    const matBase = mkMat(0xc4a274, { map: getKahgelDarkTexture(THREE) }), matCourtyard = mkMat(0xe0c496, { map: getKahgelTexture(THREE) });
    const matKahgel = mkMat(0xdcb984, { map: getKahgelTexture(THREE) }), matKahgelDark = mkMat(0xc59a64, { map: getKahgelDarkTexture(THREE) });
    const matDoorWood = mkMat(0xffffff, { map: getWoodDoorTexture(THREE), roughness: 0.72 });
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.3, emissive: 0x0369a1, emissiveIntensity: 0.25 });
    const matDome = mkMat(lvl >= 13 ? 0xf59e0b : 0x0ea5e9, { roughness: 0.25, metalness: lvl >= 13 ? 0.72 : 0.28 });
    const matGold = mkMat(0xfacc15, { roughness: 0.26, metalness: 0.74 });
    const matWindowGlow = mkMat(0xffffff, { map: getLatticeWindowTexture(THREE), emissive: 0xf59e0b, emissiveIntensity: 0.55 });
    const matGarden = mkMat(0x3f7d32), matCypress = mkMat(0x1f5c2e);
    const iranFlagMat = new THREE.MeshStandardMaterial({ map: getIranFlagTexture(THREE), roughness: 0.55, side: THREE.DoubleSide, transparent, opacity });
    const khameneiMat = new THREE.MeshBasicMaterial({ map: getPortraitTexture(THREE, "khamenei.jpg"), side: THREE.DoubleSide, transparent, opacity });
    const khomeiniMat = new THREE.MeshBasicMaterial({ map: getPortraitTexture(THREE, "khomeini.jpg"), side: THREE.DoubleSide, transparent, opacity });
    const mojtabaMat = new THREE.MeshBasicMaterial({ map: getPortraitTexture(THREE, "mojtaba.jpg"), side: THREE.DoubleSide, transparent, opacity });

    const addBox = (w, h, d, x, y, z, mat, cast = false) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z);
      if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; }
      inner.add(m); return m;
    };

    const fullSize = 16 * GRID_SIZE;
    addBox(fullSize, 16, fullSize, 0, 8, 0, matBase, false);
    addBox(fullSize - 32, 3, fullSize - 32, 0, 17.5, 0, matCourtyard, false);
    const wallH = lvl >= 10 ? 52 : 38, wallY = 19 + wallH * 0.5, halfW = 258;
    [-halfW, halfW].forEach(zPos => { addBox(186, wallH, 16, -156, wallY, zPos, matKahgel, true); addBox(186, wallH, 16, 156, wallY, zPos, matKahgel, true); });
    [-halfW, halfW].forEach(xPos => { addBox(16, wallH, 186, xPos, wallY, -156, matKahgel, true); addBox(16, wallH, 186, xPos, wallY, 156, matKahgel, true); });

    const addIranFlag = (fx, fy, fz, scale = 1) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(1.3 * scale, 1.3 * scale, 36 * scale, 6), matGold); pole.position.set(fx, fy + 18 * scale, fz);
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(28 * scale, 17 * scale, 2, 1), iranFlagMat); cloth.position.set(fx + 14 * scale, fy + 27 * scale, fz);
      inner.add(pole, cloth);
      if (!isPreview && !skipFlagAnim && Array.isArray(animatedFlagsOut)) animatedFlagsOut.push({ mesh: cloth, phase: Math.random() * 6.28 });
    };

    const towerH = lvl >= 10 ? 116 : 90;
    [[-258, -258], [258, -258], [-258, 258], [258, 258]].forEach(([tx, tz]) => {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(23, 28, towerH, 10), matKahgel); body.position.set(tx, 24 + towerH * 0.5, tz);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(28, 24, 16, 10), lvl >= 10 ? matGold : matKahgelDark); crown.position.set(tx, 24 + towerH + 7, tz);
      inner.add(body, crown); addIranFlag(tx, 24 + towerH + 14, tz, 0.95);
    });

    const buildGate = (gx, gz, rotY, hasPortraits) => {
      const g = new THREE.Group(); g.position.set(gx, 19, gz); g.rotation.y = rotY;
      const gH = hasPortraits ? 74 : 64, gW = hasPortraits ? 114 : 86;
      const lP = new THREE.Mesh(new THREE.BoxGeometry(24, gH, 26), matKahgelDark); lP.position.set(-gW * 0.5 + 12, gH * 0.5, 0);
      const rP = new THREE.Mesh(new THREE.BoxGeometry(24, gH, 26), matKahgelDark); rP.position.set(gW * 0.5 - 12, gH * 0.5, 0);
      const tB = new THREE.Mesh(new THREE.BoxGeometry(gW + 4, 18, 26), matKahgelDark); tB.position.set(0, gH - 6, 0);
      const dW = new THREE.Mesh(new THREE.BoxGeometry(gW - 48, gH * 0.58, 6), matDoorWood); dW.position.set(0, gH * 0.29, 0);
      g.add(lP, rP, tB, dW);
      if (!isPreview) { const gL = createStaticGateGuard(THREE); gL.position.set(-gW * 0.5 - 11, 0, 18); const gR = createStaticGateGuard(THREE); gR.position.set(gW * 0.5 + 11, 0, 18); g.add(gL, gR); }
      if (hasPortraits) {
        const picL = new THREE.Mesh(new THREE.PlaneGeometry(17, 27), khomeiniMat); picL.position.set(-gW * 0.5 + 12, gH * 0.52, 14.5);
        const picR = new THREE.Mesh(new THREE.PlaneGeometry(17, 27), khameneiMat); picR.position.set(gW * 0.5 - 12, gH * 0.52, 14.5);
        const picC = new THREE.Mesh(new THREE.PlaneGeometry(21, 29), mojtabaMat); picC.position.set(0, gH + 14, 14.5);
        g.add(picL, picR, picC);
      }
      inner.add(g);
    };
    buildGate(0, halfW, 0, true); buildGate(0, -halfW, Math.PI, true); buildGate(halfW, 0, Math.PI * 0.5, false); buildGate(-halfW, 0, -Math.PI * 0.5, false);

    addBox(194, 48, 126, 0, 57, -44, matKahgel, true);
    addBox(170, 9, 44, 0, 80, 36, matKahgelDark, false);
    [-52, -18, 18, 52].forEach(wx => addBox(18, 22, 4, wx, 55, 20, matWindowGlow, false));
    if (lvl >= 4) addBox(154, 44, 102, 0, 103, -44, matKahgel, true);
    if (lvl >= 8) { const dome = new THREE.Mesh(new THREE.SphereGeometry(38, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), matDome); dome.position.set(0, 137, -44); inner.add(dome); }
    const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(42, 42, 10, 8), matTurquoise); poolWater.position.set(0, 24, 148); inner.add(poolWater);
    [[-148, 148], [148, 148]].forEach(([bx, bz]) => { addBox(94, 5, 70, bx, 21, bz, matGarden, false); if (lvl >= 2) { const t = new THREE.Mesh(new THREE.ConeGeometry(12, 44, 6), matCypress); t.position.set(bx, 44, bz); inner.add(t); } });

    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  function createMudHouseMesh(THREE, level = 1, isPreview = false, tilesW = 2, tilesD = 2) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.92, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };
    const matBase = mkMat(0xbfa072, { map: getKahgelDarkTexture(THREE) }), matKahgel = mkMat(0xdcb87e, { map: getKahgelTexture(THREE) }), matKahgelDark = mkMat(0xc0955e, { map: getKahgelDarkTexture(THREE) });
    const matDoor = mkMat(0xffffff, { map: getWoodDoorTexture(THREE) }), matWin = mkMat(0xffffff, { map: getLatticeWindowTexture(THREE), emissive: 0xf59e0b, emissiveIntensity: 0.5 });
    const addBox = (w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); buildingGroup.add(m); };
    addBox(tilesW * GRID_SIZE, 4, tilesD * GRID_SIZE, 0, 2, 0, matBase);
    addBox(58, 22, 34, 0, 15, -13, matKahgel); addBox(61, 3, 37, 0, 27, -13, matKahgelDark);
    addBox(11, 16, 2, 0, 12, 4.5, matDoor); addBox(9, 9, 2, -17, 16, 4.5, matWin); addBox(9, 9, 2, 17, 16, 4.5, matWin);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(12, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), matKahgel); dome.position.set(0, 28, -13); buildingGroup.add(dome);
    if (lvl >= 3) addBox(32, 15, 22, -9, 36, -15, matKahgel);
    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  function createNobleHouseMesh(THREE, level = 1, isPreview = false, tilesW = 4, tilesD = 2) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const opacity = isPreview ? 0.68 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => { const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.88, transparent, opacity }, opts)); if (isPreview) previewMats.push(m); return m; };
    const matBase = mkMat(0xc8a97c, { map: getKahgelDarkTexture(THREE) }), matKahgel = mkMat(0xe4c48e, { map: getKahgelTexture(THREE) }), matKahgelDark = mkMat(0xc69b64, { map: getKahgelDarkTexture(THREE) });
    const matDoor = mkMat(0xffffff, { map: getWoodDoorTexture(THREE) }), matWin = mkMat(0xffffff, { map: getLatticeWindowTexture(THREE), emissive: 0xf59e0b, emissiveIntensity: 0.65 });
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.25 }), matGold = mkMat(0xfacc15, { metalness: 0.72, roughness: 0.26 });
    const addBox = (w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); buildingGroup.add(m); };
    addBox(tilesW * GRID_SIZE, 5, tilesD * GRID_SIZE, 0, 2.5, 0, matBase);
    addBox(128, 28, 34, 0, 19, -13, matKahgel); addBox(132, 3.5, 38, 0, 34, -13, matTurquoise);
    addBox(24, 18, 3, 0, 14, 33, matDoor); addBox(38, 7, 5.5, 0, 24, 33, matTurquoise); addBox(42, 2.2, 6, 0, 28.5, 33, matGold);
    [-46, -24, 0, 24, 46].forEach(wx => addBox(11, 12, 2, wx, 20, 4.5, matWin));
    addBox(40, 3.5, 16, 0, 6.8, 20, matTurquoise);
    if (lvl >= 3) { addBox(74, 20, 28, -6, 44, -14, matKahgel); const d = new THREE.Mesh(new THREE.SphereGeometry(15, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), matTurquoise); d.position.set(-6, 56, -14); buildingGroup.add(d); }
    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  function createBuildingMeshByType(THREE, type, level, isPreview, tilesW, tilesD, skipFlagAnim = false, animatedFlagsOut = null, posX = null, posZ = null, extraOpts = {}) {
    if (type === "central_plaza") return createCentralPlazaMesh(THREE, level, isPreview);
    if (type === "small_plaza") return createSmallPlazaMesh(THREE, level, isPreview);
    if (type === "water_well") return createWaterWellMesh(THREE, level, isPreview);
    if (type === "grand_mosque") return createGrandMosqueMesh(THREE, level, isPreview, tilesW || 20, tilesD || 20);
    if (type === "darol_hokomeh") return createDarolHokomehMesh(THREE, level, isPreview, tilesW || 20, tilesD || 20, skipFlagAnim, animatedFlagsOut);
    if (type === "house") return createMudHouseMesh(THREE, level, isPreview, tilesW || 2, tilesD || 2);
    if (type === "noble_house") return createNobleHouseMesh(THREE, level, isPreview, tilesW || 4, tilesD || 2);
    if (type === "road_small") return createRoadMesh(THREE, "road_small", isPreview, 1, 1, posX, posZ, Boolean(extraOpts.hasCanal));
    if (type === "road_big") return createRoadMesh(THREE, "road_big", isPreview, 6, 6, posX, posZ, Boolean(extraOpts.hasCanal));
    if (type === "water_canal") return createRoadMesh(THREE, "road_small", true, 1, 1, null, null, true);
    return null;
  }

  function buildTiledMainRoad(THREE, scene, getDirtRoadTexFn, hasPlaza = false) {
    if (!scene) return;
    const old = scene.getObjectByName("abadinoMainTiledRoad"); if (old) scene.remove(old);
    const roadLen = 100000, roadW = MAIN_ROAD_TILES * GRID_SIZE, h = 2.6;
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x8e653a, roughness: 0.92 });
    const roadGroup = new THREE.Group(); roadGroup.name = "abadinoMainTiledRoad";

    const addStraightSeg = (cx, len) => {
      const tex = (typeof getDirtRoadTexFn === "function") ? getDirtRoadTexFn(Math.max(1, Math.round(len / GRID_SIZE)), MAIN_ROAD_TILES) : getDirtRoadTexture(THREE, Math.max(1, Math.round(len / GRID_SIZE)), MAIN_ROAD_TILES);
      const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
      const slab = new THREE.Mesh(new THREE.BoxGeometry(len, h, roadW), [curbMat, curbMat, topMat, curbMat, curbMat, curbMat]);
      slab.position.set(cx, h * 0.5, 0); slab.receiveShadow = true; roadGroup.add(slab);
      const nC = new THREE.Mesh(new THREE.BoxGeometry(len, 1.8, 4.2), curbMat); nC.position.set(cx, h + 0.9, -(roadW * 0.5 - 2.1));
      const sC = new THREE.Mesh(new THREE.BoxGeometry(len, 1.8, 4.2), curbMat); sC.position.set(cx, h + 0.9, (roadW * 0.5 - 2.1));
      roadGroup.add(nC, sC);
    };

    if (!hasPlaza) addStraightSeg(0, roadLen);
    else {
      const innerR = 16 * GRID_SIZE, outerR = innerR + 3 * GRID_SIZE, sideLen = (roadLen * 0.5) - outerR + 36;
      addStraightSeg(-(outerR - 36 + sideLen * 0.5), sideLen);
      addStraightSeg(outerR - 36 + sideLen * 0.5, sideLen);
      const ringGeo = new THREE.RingGeometry(innerR, outerR, 48); ringGeo.rotateX(-Math.PI * 0.5);
      const ringMesh = new THREE.Mesh(ringGeo, new THREE.MeshStandardMaterial({ map: getDirtRoadTexture(THREE, 28, 3), roughness: 0.9, side: THREE.DoubleSide }));
      ringMesh.position.y = h + 0.1; ringMesh.receiveShadow = true; roadGroup.add(ringMesh);
      const outerCurbGeo = new THREE.RingGeometry(outerR - 4, outerR + 1, 48); outerCurbGeo.rotateX(-Math.PI * 0.5);
      const outerCurb = new THREE.Mesh(outerCurbGeo, curbMat); outerCurb.position.y = h + 0.8; roadGroup.add(outerCurb);
    }
    scene.add(roadGroup);
  }

  return {
    GRID_SIZE, MAIN_ROAD_TILES, MAIN_ROAD_HALF_W, snapToGrid, snapForTiles, isRoadType,
    getSavedBuildings, isConnectedToMainRoad, getDirtRoadTexture, updateWaterCanals,
    createBuildingMeshByType, createConstructionOverlay, buildTiledMainRoad
  };
})();
