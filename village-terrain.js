/* =========================================================
   آبادینو | ماژول مستقل زمین، رشته‌کوه شمال، رودخانه، جاده رفت‌وآمد و آب‌وهوا
   ========================================================= */

window.ABADINO_TERRAIN = (() => {
  const VALLEY_CENTER_X = 0;
  const VALLEY_CENTER_Z = 0;
  const NORTH_MOUNTAIN_Z = -50000;
  const SOUTH_RIVER_Z = 50000;
  const PLAYABLE_HALF_X = 50000;

  const TERRAIN_SIZE = 200000;
  const TERRAIN_SEGS = 240;
  const SMALL_CENTER_SQUARE_HALF = 2800;

  let terrainMesh = null;
  let waterMesh = null;
  let waterShimmerMesh = null;
  let detailPropsGroup = null;
  let rainPoints = null;
  let snowPoints = null;
  let dustPoints = null;

  // ذخیره رنگ‌های پایه و برفی برای تغییر نرم پوشش برف کوه‌ها در زمستان
  let baseVertexColors = null;
  let winterVertexColors = null;
  let currentSnowCover = 0;
  let lastAppliedSnowCover = -1;

  let weatherState = 0;
  let weatherTimer = 270;
  let overcastFactor = 0;
  let rainIntensity = 0;
  let snowIntensity = 0;
  let lightningTimer = 5;
  let lightningFlash = 0;

  function hash2(x, y) {
    const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
    return h - Math.floor(h);
  }

  function noise2D(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy);
    const b = hash2(ix + 1, iy);
    const c = hash2(ix, iy + 1);
    const d = hash2(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  function fbm(x, y, octaves = 3) {
    let val = 0, amp = 0.5, freq = 1;
    for (let i = 0; i < octaves; i++) {
      val += amp * noise2D(x * freq, y * freq);
      freq *= 2.07;
      amp *= 0.48;
    }
    return val;
  }

  function ridgedNoise(x, y, octaves = 3) {
    let val = 0, amp = 0.55, freq = 1;
    for (let i = 0; i < octaves; i++) {
      const n = noise2D(x * freq, y * freq) * 2 - 1;
      val += amp * (1 - Math.abs(n));
      freq *= 2.13;
      amp *= 0.46;
    }
    return val;
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

  function getRoadFactor(x, z) {
    const absX = Math.abs(x - VALLEY_CENTER_X);
    const dz = Math.abs(z - VALLEY_CENTER_Z);
    const roadHalfWidth = 175;
    const roadEdgeSoft = 285;
    const roadStartX = 420;
    const roadFadeStart = 35000;
    const roadFadeEnd = 51000;

    if (absX < roadStartX || absX > roadFadeEnd || dz > roadEdgeSoft) return 0;

    const zMask = 1 - smoothstep(roadHalfWidth, roadEdgeSoft, dz);
    const xStartMask = smoothstep(roadStartX, roadStartX + 420, absX);
    const xEndFade = 1 - smoothstep(roadFadeStart, roadFadeEnd, absX);
    return zMask * xStartMask * xEndFade;
  }

  function getRoadWearPattern(x, z) {
    const rutWave = Math.sin(z * 0.045 + Math.sin(x * 0.0004) * 2.2) * 0.5 + 0.5;
    const treadNoise = noise2D(x * 0.0035, z * 0.018);
    return Math.min(1, Math.max(0, rutWave * 0.55 + treadNoise * 0.45));
  }

  function getSmallCenterSquareBorder(x, z) {
    const dx = Math.abs(x - VALLEY_CENTER_X);
    const dz = Math.abs(z - VALLEY_CENTER_Z);
    const cheb = Math.max(dx, dz);
    const distFromEdge = Math.abs(cheb - SMALL_CENTER_SQUARE_HALF);
    return 1 - smoothstep(25, 190, distFromEdge);
  }

  // رودخانه کمی عریض‌تر به سمت شمال (مناسب تصفیه‌خانه نفت بدون مزاحمت برای جنگل جنوب)
  function riverCenterZ(x) {
    const curve1 = Math.sin(x * 0.000055) * 2100;
    const curve2 = Math.cos(x * 0.000025 + 1.2) * 1400;
    const organic = (fbm(x * 0.00012, 19.7, 3) - 0.5) * 1900;
    return (SOUTH_RIVER_Z - 1900) + curve1 + curve2 + organic;
  }

  function riverHalfWidth(x) {
    const wNoise = fbm(x * 0.000085, 8.3, 3);
    const wave = (Math.sin(x * 0.00011 + 0.7) + 1) * 0.5;
    return 1120 + Math.pow(wNoise, 1.15) * 1450 + wave * 420;
  }

  function getSouthForestDepth(x) {
    const wave = Math.sin(x * 0.000048 + 0.9) * 3200;
    const organic = fbm(x * 0.000075, 41.2, 3) * 10500;
    return 11500 + wave + organic;
  }

  function squareDistFromCenter(x, z) {
    return Math.max(Math.abs(x - VALLEY_CENTER_X), Math.abs(z - VALLEY_CENTER_Z));
  }

  function isPointBuildable(x, z) {
    return x >= -PLAYABLE_HALF_X + 500 && x <= PLAYABLE_HALF_X - 500 && z >= -42000 && z <= 46000;
  }

  function getTerrainHeight(x, z) {
    let h = (fbm(x * 0.00028, z * 0.00028, 3) - 0.5) * 28;
    h += (noise2D(x * 0.0012, z * 0.0012) - 0.5) * 6;

    const roadF = getRoadFactor(x, z);
    if (roadF > 0.001) {
      const wear = getRoadWearPattern(x, z);
      const slightRutDrop = (wear - 0.5) * 6.5;
      h = h * (1 - roadF * 0.45) + (h + slightRutDrop) * (roadF * 0.45);
    }

    const sqBorder = getSmallCenterSquareBorder(x, z);
    if (sqBorder > 0.001) {
      h += sqBorder * 16;
    }

    // رشته‌کوه‌های پشت‌سرهم و بلندتر در شمال + شیب مشخص کوه‌پایه
    const rows = [
      { zOff: 7800,   amp: 0.72, freq: 0.00031, wScale: 0.92, seed: 3.1 },
      { zOff: 0,      amp: 1.44, freq: 0.00024, wScale: 1.15, seed: 12.4 },
      { zOff: -7800,  amp: 1.65, freq: 0.00021, wScale: 1.25, seed: 27.9 },
      { zOff: -15500, amp: 1.40, freq: 0.00019, wScale: 1.20, seed: 44.6 }
    ];

    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const spineZ =
        (NORTH_MOUNTAIN_Z + row.zOff) +
        Math.sin(x * 0.000045 + r * 1.4) * 2800 +
        (noise2D(x * 0.00009, row.seed) - 0.5) * 4800;

      const thickness = (7000 + noise2D(x * 0.00008, row.seed + 5) * 8500) * row.wScale;
      const distRow = Math.abs(z - spineZ);
      if (distRow < thickness) {
        const mask = 1 - smoothstep(thickness * 0.08, thickness, distRow);
        const macroPeaks = 0.42 + Math.pow(noise2D(x * 0.00007 + r, z * 0.00007), 1.35) * 1.85;
        const ridgeMain = ridgedNoise(x * row.freq, z * row.freq, 3);
        const ridgeSub = ridgedNoise(x * (row.freq * 2.2), z * (row.freq * 2.2), 2);
        const peakH = (Math.pow(ridgeMain, 1.28) * 6200 * macroPeaks + ridgeSub * 1150 + 280) * row.amp;
        h += Math.pow(mask, 1.22) * peakH;
      }
    }

    // گسترش عرض رودخانه به سمت شمال (z < rz)
    const rz = riverCenterZ(x);
    const rw = riverHalfWidth(x);
    const dzRiver = z - rz;
    const absRiverDist = dzRiver < 0 ? Math.abs(dzRiver) / 1.6 : dzRiver;

    const beachOuter = rw + 2200;
    const bankEdge = rw + 280;
    const bedEdge = rw - 160;

    if (absRiverDist < beachOuter) {
      const beachT = smoothstep(beachOuter, bankEdge, absRiverDist);
      h = h * (1 - beachT * 0.78) + 5.0 * (beachT * 0.78);
    }

    if (absRiverDist < bankEdge) {
      const dropT = Math.pow(smoothstep(bankEdge, bedEdge, absRiverDist), 1.3);
      h = h * (1 - dropT) + (-38) * dropT;
    }

    const edgeDist = Math.max(Math.abs(x - VALLEY_CENTER_X), Math.abs(z - VALLEY_CENTER_Z));
    const edgeBlend = smoothstep(TERRAIN_SIZE * 0.44, TERRAIN_SIZE * 0.495, edgeDist);
    h = h * (1 - edgeBlend) + (-18) * edgeBlend;

    return h;
  }

  function freezeStatic(obj) {
    obj.matrixAutoUpdate = false;
    obj.updateMatrix();
  }

  function createPolishedTerrainTextures(THREE, maxAniso) {
    const size = 512;
    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = colorCanvas.height = size;
    const cg = colorCanvas.getContext("2d");

    const bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = bumpCanvas.height = size;
    const bg = bumpCanvas.getContext("2d");

    cg.fillStyle = "#e2c385";
    cg.fillRect(0, 0, size, size);
    bg.fillStyle = "#808080";
    bg.fillRect(0, 0, size, size);

    for (let y = 0; y < size; y += 8) {
      const alpha = 0.032 + (y % 16 === 0 ? 0.032 : 0);
      cg.strokeStyle = `rgba(145, 102, 40, ${alpha})`;
      cg.lineWidth = 2.2;
      cg.beginPath();
      for (let x = 0; x <= size; x += 24) {
        const wy = y + Math.sin(x * 0.02 + y * 0.03) * 3.0;
        if (x === 0) cg.moveTo(x, wy); else cg.lineTo(x, wy);
      }
      cg.stroke();

      bg.strokeStyle = "rgba(212, 212, 212, 0.22)";
      bg.lineWidth = 2.2;
      bg.beginPath();
      for (let x = 0; x <= size; x += 24) {
        const wy = y + Math.sin(x * 0.02 + y * 0.03) * 3.0;
        if (x === 0) bg.moveTo(x, wy); else bg.lineTo(x, wy);
      }
      bg.stroke();
    }

    for (let i = 0; i < 16000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 1 + Math.random() * 1.6;
      const bright = Math.random() > 0.48;
      cg.fillStyle = bright ? "rgba(255, 249, 232, 0.22)" : "rgba(116, 78, 28, 0.20)";
      cg.fillRect(x, y, r, r);
      bg.fillStyle = bright ? "rgba(240, 240, 240, 0.34)" : "rgba(55, 55, 55, 0.34)";
      bg.fillRect(x, y, r, r);
    }

    const mapTex = new THREE.CanvasTexture(colorCanvas);
    mapTex.wrapS = mapTex.wrapT = THREE.RepeatWrapping;
    mapTex.repeat.set(1750, 1750);
    mapTex.anisotropy = maxAniso;

    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(1750, 1750);
    bumpTex.anisotropy = maxAniso;

    const infiniteMapTex = new THREE.CanvasTexture(colorCanvas);
    infiniteMapTex.wrapS = infiniteMapTex.wrapT = THREE.RepeatWrapping;
    infiniteMapTex.repeat.set(14000, 14000);
    infiniteMapTex.anisotropy = maxAniso;

    return { mapTex, bumpTex, infiniteMapTex };
  }

  function createFoliageTexture(THREE, baseHex, lightHex, darkHex) {
    const size = 256;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    g.fillStyle = darkHex;
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 1600; i++) {
      const lx = Math.random() * size;
      const ly = Math.random() * size;
      const rx = 3.2 + Math.random() * 4.5;
      const ry = 1.6 + Math.random() * 2.4;
      const ang = Math.random() * Math.PI;
      const rPick = Math.random();
      g.fillStyle = rPick > 0.62 ? lightHex : (rPick > 0.25 ? baseHex : darkHex);
      g.save();
      g.translate(lx, ly);
      g.rotate(ang);
      g.beginPath();
      g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }

  // بافت رودخانه فیروزه‌ای با موج‌های واضح متحرک
  function createWaterFlowTexture(THREE, maxAniso, repeatX = 120) {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 256;
    const g = c.getContext("2d");

    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, "rgba(64, 200, 220, 0.0)");
    grad.addColorStop(0.12, "rgba(32, 174, 204, 0.72)");
    grad.addColorStop(0.48, "rgba(18, 146, 180, 0.85)");
    grad.addColorStop(0.88, "rgba(32, 174, 204, 0.72)");
    grad.addColorStop(1.0, "rgba(64, 200, 220, 0.0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 256);

    for (let i = 0; i < 180; i++) {
      const x = Math.random() * 440;
      const y = 26 + Math.random() * 204;
      const len = 42 + Math.random() * 90;
      const w = 1.8 + Math.random() * 2.8;
      g.fillStyle = Math.random() > 0.4 ? "rgba(185, 246, 255, 0.36)" : "rgba(10, 92, 124, 0.24)";
      g.beginPath();
      g.ellipse(x + len * 0.5, y, len * 0.5, w, 0, 0, Math.PI * 2);
      g.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, 1);
    tex.anisotropy = maxAniso;
    return tex;
  }

  function createWaterShimmerTexture(THREE, maxAniso, repeatX = 95) {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 256;
    const g = c.getContext("2d");
    g.clearRect(0, 0, 512, 256);

    for (let i = 0; i < 160; i++) {
      const x = Math.random() * 440;
      const y = 32 + Math.random() * 192;
      const len = 32 + Math.random() * 78;
      g.strokeStyle = "rgba(230, 252, 255, 0.48)";
      g.lineWidth = 2.0;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + len * 0.5, y + (Math.random() - 0.5) * 10, x + len, y);
      g.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, 1);
    tex.anisotropy = maxAniso;
    return tex;
  }

  function createRockGeometry(THREE, radius) {
    const geo = new THREE.IcosahedronGeometry(radius, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n1 = Math.sin(vx * 0.35 + vy * 0.27) * Math.cos(vz * 0.31 - vx * 0.21);
      const scale = 0.85 + n1 * 0.2;
      const flatY = vy < -radius * 0.35 ? vy * 0.62 : vy * scale;
      pos.setXYZ(i, vx * scale, flatY, vz * scale);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function createSnowflakeTexture(THREE) {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(16, 16, 2, 16, 16, 14);
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  }

  function createRaindropTexture(THREE) {
    const c = document.createElement("canvas");
    c.width = 8; c.height = 32;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(4, 0, 4, 32);
    grad.addColorStop(0, "rgba(200, 235, 255, 0)");
    grad.addColorStop(0.5, "rgba(210, 240, 255, 0.85)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0.2)");
    g.fillStyle = grad;
    g.fillRect(3, 0, 2, 32);
    return new THREE.CanvasTexture(c);
  }

  function createSoftDotTexture(THREE, innerColor) {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(16, 16, 1, 16, 16, 15);
    grad.addColorStop(0, innerColor);
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  }

  function buildSouthVastForest(THREE, scene, habitableHalfSize) {
    const trunkGeo = new THREE.CylinderGeometry(4.0, 8.0, 46, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.92 });
    const canopyGeo = new THREE.SphereGeometry(34, 8, 6);
    const cyTierGeo = new THREE.SphereGeometry(25, 8, 6);
    const undergrowthGeo = new THREE.SphereGeometry(17, 6, 5);
    const dummy = new THREE.Object3D();

    const forestSpanX = TERRAIN_SIZE * 0.94;

    const oakCount = 7500;
    const oakLeafMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#347021", "#5ca338", "#1c4011"), roughness: 0.78 });
    const oakTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, oakCount);
    const oakC1 = new THREE.InstancedMesh(canopyGeo, oakLeafMat, oakCount);
    const oakC2 = new THREE.InstancedMesh(canopyGeo, oakLeafMat, oakCount);

    for (let i = 0; i < oakCount; i++) {
      const tx = (Math.random() - 0.5) * forestSpanX;
      const startZ = riverCenterZ(tx) + riverHalfWidth(tx) + 200;
      const depth = getSouthForestDepth(tx);
      const tz = startZ + Math.pow(Math.random(), 0.85) * depth;
      const ty = getTerrainHeight(tx, tz);
      const sc = 0.9 + Math.random() * 1.65;
      const rot = Math.random() * Math.PI * 2;

      dummy.position.set(tx, ty + 21 * sc, tz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      oakTrunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 56 * sc, tz);
      dummy.scale.set(sc * 1.2, sc * 0.94, sc * 1.14);
      dummy.updateMatrix();
      oakC1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx + Math.cos(rot) * 18 * sc, ty + 45 * sc, tz + Math.sin(rot) * 18 * sc);
      dummy.scale.set(sc * 0.86, sc * 0.76, sc * 0.86);
      dummy.updateMatrix();
      oakC2.setMatrixAt(i, dummy.matrix);
    }
    [oakTrunks, oakC1, oakC2].forEach(m => { m.instanceMatrix.needsUpdate = true; freezeStatic(m); scene.add(m); });

    const cypressCount = 6000;
    const cyLeafMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#255720", "#3f8036", "#12330f"), roughness: 0.8 });
    const cyTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, cypressCount);
    const cyT1 = new THREE.InstancedMesh(cyTierGeo, cyLeafMat, cypressCount);
    const cyT2 = new THREE.InstancedMesh(cyTierGeo, cyLeafMat, cypressCount);

    for (let i = 0; i < cypressCount; i++) {
      const tx = (Math.random() - 0.5) * forestSpanX;
      const startZ = riverCenterZ(tx) + riverHalfWidth(tx) + 240;
      const depth = getSouthForestDepth(tx);
      const tz = startZ + Math.pow(Math.random(), 0.9) * depth;
      const ty = getTerrainHeight(tx, tz);
      const sc = 0.95 + Math.random() * 1.7;

      dummy.position.set(tx, ty + 23 * sc, tz);
      dummy.rotation.set(0, Math.random() * 6, 0);
      dummy.scale.set(sc * 0.86, sc * 1.34, sc * 0.86);
      dummy.updateMatrix();
      cyTrunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 54 * sc, tz);
      dummy.scale.set(sc * 1.14, sc * 1.44, sc * 1.14);
      dummy.updateMatrix();
      cyT1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 88 * sc, tz);
      dummy.scale.set(sc * 0.74, sc * 1.38, sc * 0.74);
      dummy.updateMatrix();
      cyT2.setMatrixAt(i, dummy.matrix);
    }
    [cyTrunks, cyT1, cyT2].forEach(m => { m.instanceMatrix.needsUpdate = true; freezeStatic(m); scene.add(m); });

    const undergrowthCount = 4800;
    const undergrowthMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#2c6622", "#509438", "#173a10"), roughness: 0.85 });
    const undergrowth = new THREE.InstancedMesh(undergrowthGeo, undergrowthMat, undergrowthCount);
    for (let i = 0; i < undergrowthCount; i++) {
      const ux = (Math.random() - 0.5) * forestSpanX;
      const startZ = riverCenterZ(ux) + riverHalfWidth(ux) + 180;
      const depth = getSouthForestDepth(ux);
      const uz = startZ + Math.random() * depth;
      const uy = getTerrainHeight(ux, uz);
      const sc = 0.85 + Math.random() * 1.6;
      dummy.position.set(ux, uy + 7.5 * sc, uz);
      dummy.rotation.set(0, Math.random() * 6, 0);
      dummy.scale.set(sc * 1.4, sc * 0.7, sc * 1.3);
      dummy.updateMatrix();
      undergrowth.setMatrixAt(i, dummy.matrix);
    }
    undergrowth.instanceMatrix.needsUpdate = true;
    freezeStatic(undergrowth);
    scene.add(undergrowth);
  }

  function buildEnvironmentDetails(THREE, scene, habitableHalfSize) {
    detailPropsGroup = new THREE.Group();
    const dummy = new THREE.Object3D();

    const scrubCount = 2200;
    const bushes = new THREE.InstancedMesh(new THREE.SphereGeometry(5.2, 6, 5), new THREE.MeshStandardMaterial({ color: 0x877442, roughness: 0.94 }), scrubCount);
    const thorns = new THREE.InstancedMesh(new THREE.ConeGeometry(2.0, 10.5, 5), new THREE.MeshStandardMaterial({ color: 0x6b5c33, roughness: 0.94 }), scrubCount);
    let placed = 0;
    for (let i = 0; i < scrubCount * 2 && placed < scrubCount; i++) {
      const bx = (Math.random() - 0.5) * (PLAYABLE_HALF_X * 1.9);
      const bz = -34000 + Math.random() * 76000;
      if (getRoadFactor(bx, bz) > 0.05) continue;
      const by = getTerrainHeight(bx, bz);
      const sc = 0.8 + Math.random() * 1.4;
      dummy.position.set(bx, by + 2.2 * sc, bz);
      dummy.rotation.set(0, Math.random() * 6, 0);
      dummy.scale.set(sc * 1.25, sc * 0.65, sc);
      dummy.updateMatrix();
      bushes.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(bx + 3.0, by + 3.8 * sc, bz - 1.6);
      dummy.rotation.set(0.2, Math.random() * 6, -0.15);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      thorns.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    bushes.count = thorns.count = placed;
    bushes.instanceMatrix.needsUpdate = thorns.instanceMatrix.needsUpdate = true;
    freezeStatic(bushes);
    freezeStatic(thorns);
    detailPropsGroup.add(bushes, thorns);

    const rockCount = 1100;
    const rockGeo = createRockGeometry(THREE, 18);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x8c7b66, roughness: 0.9, flatShading: true });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    let rPlaced = 0;
    for (let i = 0; i < rockCount * 2 && rPlaced < rockCount; i++) {
      const rx = (Math.random() - 0.5) * 120000;
      const rz = i % 2 === 0
        ? (riverCenterZ(rx) - (riverHalfWidth(rx) * 1.6 + 220 + Math.random() * 900))
        : (NORTH_MOUNTAIN_Z + 12000 + Math.random() * 12000);
      if (getRoadFactor(rx, rz) > 0.05) continue;
      const ry = getTerrainHeight(rx, rz);
      const sc = 0.75 + Math.random() * 2.2;
      dummy.position.set(rx, ry + sc * 2.0, rz);
      dummy.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * 6, (Math.random() - 0.5) * 0.4);
      dummy.scale.set(sc * 1.2, sc * 0.65, sc);
      dummy.updateMatrix();
      rocks.setMatrixAt(rPlaced, dummy.matrix);
      rPlaced++;
    }
    rocks.count = rPlaced;
    rocks.instanceMatrix.needsUpdate = true;
    freezeStatic(rocks);
    detailPropsGroup.add(rocks);

    scene.add(detailPropsGroup);
  }

  function buildWeatherEffects(THREE, scene) {
    const rainCount = 1400;
    const rainGeo = new THREE.BufferGeometry();
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 3200;
      rainPos[i * 3 + 1] = Math.random() * 1400;
      rainPos[i * 3 + 2] = (Math.random() - 0.5) * 3200;
    }
    rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
    rainPoints = new THREE.Points(
      rainGeo,
      new THREE.PointsMaterial({
        map: createRaindropTexture(THREE),
        size: 18,
        transparent: true,
        opacity: 0,
        depthWrite: false
      })
    );
    scene.add(rainPoints);

    const snowCount = 1000;
    const snowGeo = new THREE.BufferGeometry();
    const snowPos = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      snowPos[i * 3] = (Math.random() - 0.5) * 3200;
      snowPos[i * 3 + 1] = Math.random() * 1400;
      snowPos[i * 3 + 2] = (Math.random() - 0.5) * 3200;
    }
    snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
    snowPoints = new THREE.Points(
      snowGeo,
      new THREE.PointsMaterial({
        map: createSnowflakeTexture(THREE),
        size: 16,
        transparent: true,
        opacity: 0,
        depthWrite: false
      })
    );
    scene.add(snowPoints);

    const dustCount = 240;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 2800;
      dustPos[i * 3 + 1] = 10 + Math.random() * 400;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 2800;
    }
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    dustPoints = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({
        map: createSoftDotTexture(THREE, "rgba(255, 236, 179, 0.75)"),
        size: 10,
        transparent: true,
        opacity: 0.42,
        depthWrite: false
      })
    );
    scene.add(dustPoints);
  }

  function applySnowCoverToTerrain(cover) {
    if (!terrainMesh || !baseVertexColors || !winterVertexColors) return;
    const colAttr = terrainMesh.geometry.attributes.color;
    const arr = colAttr.array;
    const len = arr.length;
    for (let i = 0; i < len; i++) {
      arr[i] = baseVertexColors[i] + (winterVertexColors[i] - baseVertexColors[i]) * cover;
    }
    colAttr.needsUpdate = true;
  }

  function buildScene(THREE, scene, renderer, habitableHalfSize) {
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 4);
    const { mapTex, bumpTex, infiniteMapTex } = createPolishedTerrainTextures(THREE, maxAniso);

    const infiniteGroundGeo = new THREE.PlaneGeometry(1800000, 1800000);
    infiniteGroundGeo.rotateX(-Math.PI * 0.5);
    const infiniteGround = new THREE.Mesh(
      infiniteGroundGeo,
      new THREE.MeshStandardMaterial({
        color: 0xba9454,
        map: infiniteMapTex,
        roughness: 0.92,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: 4,
        polygonOffsetUnits: 4
      })
    );
    infiniteGround.position.set(VALLEY_CENTER_X, -22, VALLEY_CENTER_Z);
    freezeStatic(infiniteGround);
    scene.add(infiniteGround);

    const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGS, TERRAIN_SEGS);
    geo.rotateX(-Math.PI * 0.5);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    baseVertexColors = new Float32Array(pos.count * 3);
    winterVertexColors = new Float32Array(pos.count * 3);

    const cRoadBase = new THREE.Color(0xc99c52);
    const cRoadRut = new THREE.Color(0xa87a38);
    const cSquareEdge = new THREE.Color(0xb08442);
    const cPlain = new THREE.Color(0xe1ba70);
    const cPlainSoil = new THREE.Color(0xcfa358);
    const cLockedDarker = new THREE.Color(0xba9454);
    const cBeachSand = new THREE.Color(0xebd29a);
    const cRiverShoreGreen = new THREE.Color(0x5b9436);
    const cForestFloor = new THREE.Color(0x3a6b24);
    const cRiverBed = new THREE.Color(0x8c7144);

    // کوه‌پایه خاکی با کمی سبزی، بدنه کوه قهوه‌ای و خاکستری، نوک قله سفید برفی
    const cFoothillEarth = new THREE.Color(0xcfa664);
    const cFoothillGreen = new THREE.Color(0x5b8236);
    const cMountainBrown = new THREE.Color(0x70533b);
    const cMountainGray = new THREE.Color(0x6e7178);
    const cPeakSnow = new THREE.Color(0xf4f2ee);

    const tmpCol = new THREE.Color();
    const winterCol = new THREE.Color();
    const roadCol = new THREE.Color();
    const mtnBaseCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + VALLEY_CENTER_X;
      const wz = pos.getZ(i) + VALLEY_CENTER_Z;
      const y = getTerrainHeight(wx, wz);
      pos.setY(i, y);

      const rz = riverCenterZ(wx);
      const rw = riverHalfWidth(wx);
      const dzRiver = wz - rz;
      const absRiverDist = dzRiver < 0 ? Math.abs(dzRiver) / 1.6 : dzRiver;
      const southForestStart = rz + rw + 140;
      const southForestEnd = southForestStart + getSouthForestDepth(wx);
      const organicNoise = noise2D(wx * 0.00045, wz * 0.00045);
      const roadF = getRoadFactor(wx, wz);
      const sqBorder = getSmallCenterSquareBorder(wx, wz);

      if (absRiverDist < rw - 120) {
        tmpCol.copy(cRiverBed);
      } else if (absRiverDist < rw + 300) {
        const sandT = smoothstep(rw + 300, rw - 120, absRiverDist);
        tmpCol.copy(cBeachSand).lerp(cRiverBed, sandT * 0.65);
      } else if (wz >= southForestStart && wz <= southForestEnd + 1800) {
        const fFadeOut = 1 - smoothstep(southForestEnd - 2200, southForestEnd + 1800, wz);
        const fFadeIn = smoothstep(southForestStart - 80, southForestStart + 450, wz);
        const fBlend = fFadeIn * fFadeOut * (0.72 + organicNoise * 0.28);
        tmpCol.copy(cPlain).lerp(cForestFloor, Math.min(0.92, fBlend));
      } else if (wz < rz && absRiverDist < rw + 2000 && y < 140) {
        const shoreT = smoothstep(rw + 2000, rw + 300, absRiverDist);
        const greenPatch = smoothstep(0.38, 0.72, organicNoise) * (1 - smoothstep(rw + 1000, rw + 2000, absRiverDist));
        tmpCol.copy(cPlain).lerp(cBeachSand, shoreT * 0.75).lerp(cRiverShoreGreen, greenPatch * 0.72);
      } else if (y > 42) {
        const grayMix = noise2D(wx * 0.00035, wz * 0.00035);
        mtnBaseCol.copy(cMountainBrown).lerp(cMountainGray, grayMix);

        if (y < 950) {
          // کوه‌پایه: خاکی با کمی سبزی و شیب مشخص به سمت بدنه کوه
          const foothillT = smoothstep(42, 950, y);
          const greenMix = smoothstep(0.36, 0.78, organicNoise) * (1 - foothillT * 0.55);
          tmpCol.copy(cFoothillEarth).lerp(cFoothillGreen, greenMix * 0.52);
          tmpCol.lerp(mtnBaseCol, smoothstep(520, 950, y) * 0.75);
        } else if (y > 3150) {
          // فقط نوک قله‌ها در حالت عادی سفید و برفی است
          const snowTipT = smoothstep(3150, 4450, y);
          tmpCol.copy(mtnBaseCol).lerp(cPeakSnow, Math.min(0.96, snowTipT));
        } else {
          // بدنه اصلی کوه: قهوه‌ای و خاکستری
          tmpCol.copy(mtnBaseCol);
        }
      } else {
        const n = noise2D(wx * 0.0005, wz * 0.0005);
        tmpCol.copy(cPlain).lerp(cPlainSoil, n * 0.55);
      }

      if (sqBorder > 0.001) {
        tmpCol.lerp(cSquareEdge, Math.min(0.85, sqBorder * 0.85));
      }

      if (roadF > 0.001) {
        const wear = getRoadWearPattern(wx, wz);
        roadCol.copy(cRoadBase).lerp(cRoadRut, wear * 0.75);
        tmpCol.lerp(roadCol, Math.min(0.88, roadF * 0.88));
      }

      const sideLockBlend = smoothstep(PLAYABLE_HALF_X - 400, PLAYABLE_HALF_X + 1600, Math.abs(wx));
      if (sideLockBlend > 0.001 && absRiverDist >= rw + 240 && y < 60 && !(wz >= southForestStart && wz <= southForestEnd) && roadF < 0.1) {
        tmpCol.lerp(cLockedDarker, sideLockBlend * 0.85);
      }

      const edgeDist = Math.max(Math.abs(wx - VALLEY_CENTER_X), Math.abs(wz - VALLEY_CENTER_Z));
      const edgeColBlend = smoothstep(TERRAIN_SIZE * 0.43, TERRAIN_SIZE * 0.495, edgeDist);
      tmpCol.lerp(cLockedDarker, edgeColBlend);

      // رنگ زمستانی: در زمستان/برف اکثر جاهای کوه پوشیده از برف می‌شود
      winterCol.copy(tmpCol);
      if (y > 550) {
        const winterSnowT = smoothstep(550, 1650, y);
        winterCol.lerp(cPeakSnow, Math.min(0.94, winterSnowT));
      }

      const idx = i * 3;
      baseVertexColors[idx] = colors[idx] = tmpCol.r;
      baseVertexColors[idx + 1] = colors[idx + 1] = tmpCol.g;
      baseVertexColors[idx + 2] = colors[idx + 2] = tmpCol.b;

      winterVertexColors[idx] = winterCol.r;
      winterVertexColors[idx + 1] = winterCol.g;
      winterVertexColors[idx + 2] = winterCol.b;
    }

    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    terrainMesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: mapTex,
        bumpMap: bumpTex,
        bumpScale: 2.8,
        roughness: 0.91,
        metalness: 0.02
      })
    );
    terrainMesh.position.set(VALLEY_CENTER_X, 0, VALLEY_CENTER_Z);
    terrainMesh.receiveShadow = true;
    freezeStatic(terrainMesh);
    scene.add(terrainMesh);

    const waterGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, 2, 320, 2);
    waterGeo.rotateX(-Math.PI * 0.5);
    const wPos = waterGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const wx = wPos.getX(i) + VALLEY_CENTER_X;
      const rw = riverHalfWidth(wx);
      const band = Math.sign(wPos.getZ(i));
      const zOffset = band < 0 ? -(rw * 1.6 + 60) : (rw + 60);
      wPos.setZ(i, riverCenterZ(wx) + zOffset);
      wPos.setY(i, -6.5);
    }
    waterGeo.computeVertexNormals();

    // رنگ فیروزه‌ای رودخانه با موج متحرک واضح
    waterMesh = new THREE.Mesh(
      waterGeo,
      new THREE.MeshStandardMaterial({
        color: 0x20b2c8,
        map: createWaterFlowTexture(THREE, maxAniso, 120),
        roughness: 0.14,
        metalness: 0.18,
        transparent: true,
        opacity: 0.80,
        depthWrite: false
      })
    );
    waterMesh.receiveShadow = true;
    freezeStatic(waterMesh);
    scene.add(waterMesh);

    waterShimmerMesh = new THREE.Mesh(
      waterGeo,
      new THREE.MeshBasicMaterial({
        map: createWaterShimmerTexture(THREE, maxAniso, 95),
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2
      })
    );
    waterShimmerMesh.position.y = 0.9;
    freezeStatic(waterShimmerMesh);
    scene.add(waterShimmerMesh);

    buildSouthVastForest(THREE, scene, habitableHalfSize);
    buildEnvironmentDetails(THREE, scene, habitableHalfSize);
    buildWeatherEffects(THREE, scene);
  }

  function update(dt, nowSec, opts) {
    const {
      THREE,
      scene,
      camera,
      sunLight,
      hemiLight,
      lightningLight,
      targetX,
      targetZ,
      currentLookY,
      camDist,
      onLightning,
      onWeatherRainChange
    } = opts;

    if (detailPropsGroup) detailPropsGroup.visible = camDist < 55000;

    // حرکت واضح موج‌های رودخانه
    if (waterMesh && waterMesh.material && waterMesh.material.map) {
      waterMesh.material.map.offset.x -= dt * 0.42;
      waterMesh.material.map.offset.y = Math.sin(nowSec * 1.1) * 0.018;
    }
    if (waterShimmerMesh && waterShimmerMesh.material && waterShimmerMesh.material.map) {
      waterShimmerMesh.material.map.offset.x -= dt * 0.72;
      waterShimmerMesh.material.map.offset.y = Math.cos(nowSec * 1.35) * 0.032;
    }

    if (!scene || !sunLight || !hemiLight) return;

    weatherTimer -= dt;
    if (weatherTimer <= 0) {
      if (weatherState === 0) {
        const r = Math.random();
        weatherState = r < 0.4 ? 1 : (r < 0.8 ? 2 : 3);
        weatherTimer = 25 + Math.random() * 18;
      } else {
        weatherState = 0;
        weatherTimer = 250 + Math.random() * 150;
      }
    }

    const targetOvercast = weatherState === 0 ? 0.0 : (weatherState === 1 ? 0.72 : 0.9);
    const targetRain = weatherState === 2 ? 1.0 : 0.0;
    const targetSnow = weatherState === 3 ? 1.0 : 0.0;
    overcastFactor += (targetOvercast - overcastFactor) * dt * 0.4;
    rainIntensity += (targetRain - rainIntensity) * dt * 0.55;
    snowIntensity += (targetSnow - snowIntensity) * dt * 0.55;

    // بررسی فصل زمستان در سیستم اقتصاد بازی (seasonIndex === 3) یا بارش برف
    let isWinterSeason = false;
    if (window.ABADINO_ECONOMY && typeof window.ABADINO_ECONOMY.getState === "function") {
      const ecoSt = window.ABADINO_ECONOMY.getState();
      if (ecoSt && ecoSt.seasonIndex === 3) isWinterSeason = true;
    }
    const targetMountainSnow = isWinterSeason ? 1.0 : Math.min(1.0, snowIntensity * 1.2);
    currentSnowCover += (targetMountainSnow - currentSnowCover) * Math.min(1, dt * 0.35);
    if (Math.abs(currentSnowCover - lastAppliedSnowCover) > 0.04) {
      lastAppliedSnowCover = currentSnowCover;
      applySnowCoverToTerrain(currentSnowCover);
    }

    if (typeof onWeatherRainChange === "function") {
      onWeatherRainChange(rainIntensity);
    }

    if (rainIntensity > 0.55) {
      lightningTimer -= dt;
      if (lightningTimer <= 0) {
        lightningFlash = 1.0;
        lightningTimer = 7 + Math.random() * 12;
        if (typeof onLightning === "function") onLightning();
      }
    }
    if (lightningFlash > 0) lightningFlash = Math.max(0, lightningFlash - dt * 3.8);
    if (lightningLight) {
      const pulse = lightningFlash > 0.45 && lightningFlash < 0.65 ? 0.2 : lightningFlash;
      lightningLight.intensity = pulse * 3.2;
    }

    const now = new Date();
    const hour = now.getHours() + now.getMinutes() / 60;
    const dayAngle = ((hour - 6) / 12) * Math.PI;
    const sunElev = Math.sin(dayAngle);
    const isNight = sunElev <= 0;
    const dayFactor = Math.max(0, sunElev);
    const twilight = Math.max(0, 1 - Math.abs(sunElev) * 5.0);

    const skyDay = new THREE.Color(0xd4b06c);
    const skyDusk = new THREE.Color(0xc27a56);
    const skyNight = new THREE.Color(0x1f2d45);
    const skyOvercast = new THREE.Color(0x6d7885);

    const skyCol = new THREE.Color();
    if (isNight) {
      skyCol.copy(skyNight).lerp(skyDusk, twilight * 0.35);
      skyCol.lerp(skyOvercast, overcastFactor * 0.25);
    } else {
      skyCol.copy(skyDusk).lerp(skyDay, Math.min(1, dayFactor * 2.2));
      skyCol.lerp(skyOvercast, overcastFactor * 0.5);
    }
    if (lightningFlash > 0.05) {
      skyCol.lerp(new THREE.Color(0xdbeafe), lightningFlash * 0.45);
    }
    scene.background.copy(skyCol);
    if (scene.fog) scene.fog.color.copy(skyCol);

    const overcastDim = 1 - overcastFactor * 0.32;
    const sunOffsetDist = Math.min(32000, Math.max(4500, camDist * 1.8));
    if (isNight) {
      sunLight.color.setHex(0x9ec5f8);
      sunLight.intensity = 0.62 * overcastDim;
      sunLight.position.set(targetX - sunOffsetDist * 0.55, currentLookY + sunOffsetDist * 0.75, targetZ + sunOffsetDist * 0.35);
      hemiLight.color.setHex(0x8aa8d6);
      hemiLight.groundColor.setHex(0x3a4659);
      hemiLight.intensity = 0.68 * overcastDim;
    } else {
      sunLight.color.setHex(0xfff3d4);
      sunLight.intensity = Math.max(0.86, (0.94 + dayFactor * 0.65) * overcastDim);
      const sx = targetX + Math.cos(dayAngle) * sunOffsetDist;
      const sy = currentLookY + Math.max(650, Math.sin(dayAngle) * sunOffsetDist);
      const sz = targetZ + sunOffsetDist * 0.32;
      sunLight.position.set(sx, sy, sz);
      hemiLight.color.setHex(0xfff8e6);
      hemiLight.groundColor.setHex(0x8f6f42);
      hemiLight.intensity = (0.58 + dayFactor * 0.26) * overcastDim;
    }

    if (rainPoints) {
      rainPoints.material.opacity = rainIntensity * 0.72;
      rainPoints.visible = rainIntensity > 0.05 && camDist < 18000;
      if (rainPoints.visible && camera) {
        rainPoints.position.set(camera.position.x, Math.max(0, camera.position.y - 500), camera.position.z);
        const pos = rainPoints.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          let y = pos.getY(i) - dt * 1050;
          if (y < 0) y = 1400;
          pos.setY(i, y);
        }
        pos.needsUpdate = true;
      }
    }

    if (snowPoints) {
      snowPoints.material.opacity = snowIntensity * 0.88;
      snowPoints.visible = snowIntensity > 0.05 && camDist < 18000;
      if (snowPoints.visible && camera) {
        snowPoints.position.set(camera.position.x, Math.max(0, camera.position.y - 500), camera.position.z);
        const pos = snowPoints.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          let y = pos.getY(i) - dt * 135;
          let x = pos.getX(i) + Math.sin(nowSec * 1.4 + i) * dt * 28;
          if (y < 0) y = 1400;
          pos.setY(i, y);
          pos.setX(i, x);
        }
        pos.needsUpdate = true;
      }
    }

    if (dustPoints && camera) {
      dustPoints.visible = !isNight && rainIntensity < 0.2 && snowIntensity < 0.2 && camDist < 7500;
      if (dustPoints.visible) {
        dustPoints.position.set(camera.position.x, Math.max(0, camera.position.y - 280), camera.position.z);
        const pos = dustPoints.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          let x = pos.getX(i) + dt * 45;
          if (x > 1400) x = -1400;
          pos.setX(i, x);
        }
        pos.needsUpdate = true;
      }
    }
  }

  return {
    VALLEY_CENTER_X,
    VALLEY_CENTER_Z,
    VALLEY_HALF: PLAYABLE_HALF_X,
    NORTH_MOUNTAIN_Z,
    SOUTH_RIVER_Z,
    riverCenterZ,
    riverHalfWidth,
    squareDistFromCenter,
    isPointBuildable,
    getTerrainHeight,
    buildScene,
    update
  };
})();
