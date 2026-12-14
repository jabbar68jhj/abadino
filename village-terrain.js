/* =========================================================
   آبادینو | ماژول مستقل زمین، رشته‌کوه شمال، رودخانه، جاده رفت‌وآمد و آب‌وهوا
   - دشت اصلی خاکی-طلایی گرم و اصیل با بافت نقاشی‌شده باکیفیت هنگام زوم
   - رشته‌کوه صخره‌ای و برفی شمال، رودخانه فیروزه‌ای و جنگل پرپشت جنوب (سبک و سریع)
   ========================================================= */

window.ABADINO_TERRAIN = (() => {
  const VALLEY_CENTER_X = 0;
  const VALLEY_CENTER_Z = 0;
  const NORTH_MOUNTAIN_Z = -50000;
  const SOUTH_RIVER_Z = 50000;
  const PLAYABLE_HALF_X = 50000;

  const TERRAIN_SIZE = 200000;
  const TERRAIN_SEGS = 380;

  let terrainMesh = null;
  let waterMesh = null;
  let waterShimmerMesh = null;
  let detailPropsGroup = null;
  let rainPoints = null;
  let snowPoints = null;
  let dustPoints = null;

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

  function fbm(x, y, octaves = 4) {
    let val = 0, amp = 0.5, freq = 1;
    for (let i = 0; i < octaves; i++) {
      val += amp * noise2D(x * freq, y * freq);
      freq *= 2.07;
      amp *= 0.48;
    }
    return val;
  }

  function ridgedNoise(x, y, octaves = 4) {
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

  function getRoadFactor(x, z, habitableHalfSize = 4500) {
    const absX = Math.abs(x - VALLEY_CENTER_X);
    const dz = Math.abs(z - VALLEY_CENTER_Z);
    const roadHalfWidth = 340;
    const roadEdgeSoft = 520;
    const roadStartX = 450;
    const roadFadeStart = 36000;
    const roadFadeEnd = 52000;

    if (absX < roadStartX || absX > roadFadeEnd || dz > roadEdgeSoft) return 0;

    const zMask = 1 - smoothstep(roadHalfWidth, roadEdgeSoft, dz);
    const xStartMask = smoothstep(roadStartX, roadStartX + 450, absX);
    const xEndFade = 1 - smoothstep(roadFadeStart, roadFadeEnd, absX);
    return zMask * xStartMask * xEndFade;
  }

  function riverCenterZ(x) {
    const curve1 = Math.sin(x * 0.000055) * 2600;
    const curve2 = Math.cos(x * 0.000025 + 1.2) * 1800;
    const organic = (fbm(x * 0.00012, 19.7, 3) - 0.5) * 2400;
    return SOUTH_RIVER_Z + curve1 + curve2 + organic;
  }

  function riverHalfWidth(x) {
    const wNoise = fbm(x * 0.000085, 8.3, 3);
    const wave = (Math.sin(x * 0.00011 + 0.7) + 1) * 0.5;
    return 560 + Math.pow(wNoise, 1.15) * 1150 + wave * 340;
  }

  function getSouthForestDepth(x) {
    const wave = Math.sin(x * 0.000048 + 0.9) * 3200;
    const organic = fbm(x * 0.000075, 41.2, 3) * 10500;
    return 11500 + wave + organic;
  }

  function squareDistFromCenter(x, z) {
    return Math.max(Math.abs(x - VALLEY_CENTER_X), Math.abs(z - VALLEY_CENTER_Z));
  }

  function isPointBuildable(x, z, habitableHalfSize = 4500) {
    return x >= -PLAYABLE_HALF_X + 500 && x <= PLAYABLE_HALF_X - 500 && z >= -42000 && z <= 46000;
  }

  function getTerrainHeight(x, z, habitableHalfSize = 4500) {
    let h = (fbm(x * 0.00028, z * 0.00028, 4) - 0.5) * 26;
    h += (fbm(x * 0.0011, z * 0.0011, 2) - 0.5) * 6;

    const roadF = getRoadFactor(x, z, habitableHalfSize);
    if (roadF > 0.001) {
      h = h * (1 - roadF * 0.92) + 1.2 * (roadF * 0.92);
    }

    const spineZ =
      NORTH_MOUNTAIN_Z +
      Math.sin(x * 0.000042) * 3200 +
      (fbm(x * 0.00008, 3.1, 3) - 0.5) * 6200;

    const innerThickness = 6200 + fbm(x * 0.000075, 12.4, 3) * 11500;
    const outerThickness = 6800 + fbm(x * 0.000075, 27.9, 3) * 12500;

    const dz = z - spineZ;
    let rangeMask = 0;
    if (dz >= 0) {
      rangeMask = 1 - smoothstep(innerThickness * 0.12, innerThickness, dz);
    } else {
      rangeMask = 1 - smoothstep(outerThickness * 0.12, outerThickness, -dz);
    }

    const foothillMask = dz >= 0
      ? (1 - smoothstep(innerThickness * 0.45, innerThickness * 1.55, dz)) * smoothstep(0, innerThickness * 0.35, dz)
      : 0;

    if (foothillMask > 0.001) {
      const hillWave = 0.55 + fbm(x * 0.00024, z * 0.00024, 3) * 0.95;
      h += Math.pow(foothillMask, 1.2) * 1150 * hillWave;
    }

    if (rangeMask > 0.001) {
      const macroPeaks = 0.38 + Math.pow(fbm(x * 0.000065, z * 0.000065, 3), 1.4) * 1.9;
      const ridgeMain = ridgedNoise(x * 0.00024, z * 0.00024, 4);
      const ridgeSub = ridgedNoise(x * 0.00058, z * 0.00058, 3);
      const crag = fbm(x * 0.0012, z * 0.0012, 2) * 280;
      const mountainH = (Math.pow(ridgeMain, 1.32) * 5400 * macroPeaks) + (ridgeSub * 900) + crag + 260;
      h += Math.pow(rangeMask, 1.22) * mountainH;
    }

    const rz = riverCenterZ(x);
    const rw = riverHalfWidth(x);
    const distRiver = Math.abs(z - rz);

    const beachOuter = rw + 2200;
    const bankEdge = rw + 280;
    const bedEdge = rw - 160;

    if (distRiver < beachOuter) {
      const beachT = smoothstep(beachOuter, bankEdge, distRiver);
      h = h * (1 - beachT * 0.78) + 5.0 * (beachT * 0.78);
    }

    if (distRiver < bankEdge) {
      const dropT = Math.pow(smoothstep(bankEdge, bedEdge, distRiver), 1.3);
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

  // بافت خاکی نقاشی‌شده با جزئیات ریز (سنگ‌ریزه‌ها و موج‌های خاک) برای شفافیت کامل در زوم نزدیک
  function createPolishedTerrainTextures(THREE, maxAniso) {
    const size = 1024;
    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = colorCanvas.height = size;
    const cg = colorCanvas.getContext("2d");

    const bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = bumpCanvas.height = size;
    const bg = bumpCanvas.getContext("2d");

    cg.fillStyle = "#e6ca8e";
    cg.fillRect(0, 0, size, size);
    bg.fillStyle = "#808080";
    bg.fillRect(0, 0, size, size);

    // سایه‌روشن‌های نرم روی سطح خاک
    for (let i = 0; i < 380; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 16 + Math.random() * 42;
      const grad = cg.createRadialGradient(x, y, 2, x, y, r);
      if (Math.random() > 0.5) {
        grad.addColorStop(0, "rgba(255, 246, 222, 0.16)");
        grad.addColorStop(1, "rgba(255, 246, 222, 0)");
      } else {
        grad.addColorStop(0, "rgba(168, 124, 58, 0.16)");
        grad.addColorStop(1, "rgba(168, 124, 58, 0)");
      }
      cg.fillStyle = grad;
      cg.beginPath();
      cg.arc(x, y, r, 0, Math.PI * 2);
      cg.fill();
    }

    // موج‌های نرم خاک
    for (let y = 0; y < size; y += 8) {
      const alpha = 0.03 + (y % 16 === 0 ? 0.03 : 0);
      cg.strokeStyle = `rgba(145, 102, 40, ${alpha})`;
      cg.lineWidth = 2.2;
      cg.beginPath();
      for (let x = 0; x <= size; x += 24) {
        const wy = y + Math.sin(x * 0.02 + y * 0.03) * 2.8;
        if (x === 0) cg.moveTo(x, wy); else cg.lineTo(x, wy);
      }
      cg.stroke();

      bg.strokeStyle = "rgba(205, 205, 205, 0.22)";
      bg.lineWidth = 2.2;
      bg.beginPath();
      for (let x = 0; x <= size; x += 24) {
        const wy = y + Math.sin(x * 0.02 + y * 0.03) * 2.8;
        if (x === 0) bg.moveTo(x, wy); else bg.lineTo(x, wy);
      }
      bg.stroke();
    }

    // سنگ‌ریزه‌های نقاشی‌شده ظریف (وضوح بالا در زوم)
    for (let i = 0; i < 4800; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const rx = 1.4 + Math.random() * 2.6;
      const ry = 1.0 + Math.random() * 1.8;
      const bright = Math.random() > 0.48;
      cg.fillStyle = bright ? "rgba(255, 248, 230, 0.34)" : "rgba(122, 86, 38, 0.30)";
      cg.beginPath();
      cg.ellipse(x, y, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
      cg.fill();

      bg.fillStyle = bright ? "rgba(235, 235, 235, 0.38)" : "rgba(65, 65, 65, 0.35)";
      bg.beginPath();
      bg.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      bg.fill();
    }

    const mapTex = new THREE.CanvasTexture(colorCanvas);
    mapTex.wrapS = mapTex.wrapT = THREE.RepeatWrapping;
    mapTex.repeat.set(1700, 1700);
    mapTex.anisotropy = maxAniso;

    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(1700, 1700);
    bumpTex.anisotropy = maxAniso;

    const infiniteMapTex = new THREE.CanvasTexture(colorCanvas);
    infiniteMapTex.wrapS = infiniteMapTex.wrapT = THREE.RepeatWrapping;
    infiniteMapTex.repeat.set(13500, 13500);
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
    for (let i = 0; i < 2200; i++) {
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

  function createWaterFlowTexture(THREE, maxAniso, repeatX = 120) {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 512;
    const g = c.getContext("2d");

    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, "rgba(74, 198, 224, 0.0)");
    grad.addColorStop(0.12, "rgba(38, 174, 208, 0.70)");
    grad.addColorStop(0.45, "rgba(22, 146, 184, 0.84)");
    grad.addColorStop(0.88, "rgba(38, 174, 208, 0.70)");
    grad.addColorStop(1.0, "rgba(74, 198, 224, 0.0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 512);

    for (let i = 0; i < 240; i++) {
      const x = Math.random() * 900;
      const y = 60 + Math.random() * 392;
      const len = 70 + Math.random() * 160;
      const w = 1.7 + Math.random() * 3.1;
      g.fillStyle = Math.random() > 0.45 ? "rgba(170, 238, 252, 0.28)" : "rgba(12, 88, 124, 0.18)";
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

  function createWaterShimmerTexture(THREE, maxAniso, repeatX = 90) {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 256;
    const g = c.getContext("2d");
    g.clearRect(0, 0, 512, 256);

    for (let i = 0; i < 160; i++) {
      const x = Math.random() * 460;
      const y = 40 + Math.random() * 176;
      const len = 28 + Math.random() * 72;
      g.strokeStyle = "rgba(225, 248, 255, 0.34)";
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + len * 0.5, y + (Math.random() - 0.5) * 8, x + len, y);
      g.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, 1);
    tex.anisotropy = maxAniso;
    return tex;
  }

  function createSmoothRockGeometry(THREE, radius) {
    const geo = new THREE.IcosahedronGeometry(radius, 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n1 = Math.sin(vx * 0.32 + vy * 0.25) * Math.cos(vz * 0.29 - vx * 0.20);
      const n2 = Math.sin(vy * 0.65 + vz * 0.58) * 0.1;
      const scale = 0.86 + n1 * 0.2 + n2;
      const flatY = vy < -radius * 0.35 ? vy * 0.58 : vy * scale;
      pos.setXYZ(i, vx * scale, flatY, vz * scale);
    }
    geo.computeVertexNormals();
    return geo;
  }

  function createSnowflakeTexture(THREE) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(32, 32, 3, 32, 32, 28);
    grad.addColorStop(0, "rgba(255, 255, 255, 1)");
    grad.addColorStop(0.45, "rgba(245, 250, 255, 0.85)");
    grad.addColorStop(0.75, "rgba(225, 240, 255, 0.35)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  function createRaindropTexture(THREE) {
    const c = document.createElement("canvas");
    c.width = 16; c.height = 64;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(8, 0, 8, 64);
    grad.addColorStop(0, "rgba(200, 235, 255, 0)");
    grad.addColorStop(0.5, "rgba(210, 240, 255, 0.85)");
    grad.addColorStop(1, "rgba(255, 255, 255, 0.2)");
    g.fillStyle = grad;
    g.fillRect(6, 0, 4, 64);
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
    const trunkGeo = new THREE.CylinderGeometry(4.0, 8.0, 46, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.92 });
    const canopyGeo = new THREE.SphereGeometry(34, 11, 9);
    const cyTierGeo = new THREE.SphereGeometry(25, 11, 9);
    const undergrowthGeo = new THREE.SphereGeometry(17, 9, 7);
    const dummy = new THREE.Object3D();

    const forestSpanX = TERRAIN_SIZE * 0.94;

    const oakCount = 10500;
    const oakLeafMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#3d8227", "#67b840", "#204a14"), roughness: 0.76 });
    const oakTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, oakCount);
    const oakC1 = new THREE.InstancedMesh(canopyGeo, oakLeafMat, oakCount);
    const oakC2 = new THREE.InstancedMesh(canopyGeo, oakLeafMat, oakCount);
    oakTrunks.castShadow = oakC1.castShadow = true;

    for (let i = 0; i < oakCount; i++) {
      const tx = (Math.random() - 0.5) * forestSpanX;
      const startZ = riverCenterZ(tx) + riverHalfWidth(tx) + 200;
      const depth = getSouthForestDepth(tx);
      const tz = startZ + Math.pow(Math.random(), 0.85) * depth;
      const ty = getTerrainHeight(tx, tz, habitableHalfSize);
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

    const cypressCount = 8500;
    const cyLeafMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#2c6b25", "#49963f", "#163d12"), roughness: 0.78 });
    const cyTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, cypressCount);
    const cyT1 = new THREE.InstancedMesh(cyTierGeo, cyLeafMat, cypressCount);
    const cyT2 = new THREE.InstancedMesh(cyTierGeo, cyLeafMat, cypressCount);
    cyTrunks.castShadow = cyT1.castShadow = true;

    for (let i = 0; i < cypressCount; i++) {
      const tx = (Math.random() - 0.5) * forestSpanX;
      const startZ = riverCenterZ(tx) + riverHalfWidth(tx) + 240;
      const depth = getSouthForestDepth(tx);
      const tz = startZ + Math.pow(Math.random(), 0.9) * depth;
      const ty = getTerrainHeight(tx, tz, habitableHalfSize);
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

    const undergrowthCount = 7000;
    const undergrowthMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#347828", "#5cab42", "#1a4513"), roughness: 0.82 });
    const undergrowth = new THREE.InstancedMesh(undergrowthGeo, undergrowthMat, undergrowthCount);
    for (let i = 0; i < undergrowthCount; i++) {
      const ux = (Math.random() - 0.5) * forestSpanX;
      const startZ = riverCenterZ(ux) + riverHalfWidth(ux) + 180;
      const depth = getSouthForestDepth(ux);
      const uz = startZ + Math.random() * depth;
      const uy = getTerrainHeight(ux, uz, habitableHalfSize);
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

    // بوته‌های کویری و دشتی طبیعی روی زمین خاکی
    const scrubCount = 3600;
    const bushes = new THREE.InstancedMesh(new THREE.SphereGeometry(5.2, 8, 6), new THREE.MeshStandardMaterial({ color: 0x8f7a44, roughness: 0.92 }), scrubCount);
    const thorns = new THREE.InstancedMesh(new THREE.ConeGeometry(2.0, 10.5, 6), new THREE.MeshStandardMaterial({ color: 0x706034, roughness: 0.92 }), scrubCount);
    let placed = 0;
    for (let i = 0; i < scrubCount * 2 && placed < scrubCount; i++) {
      const bx = (Math.random() - 0.5) * (PLAYABLE_HALF_X * 1.9);
      const bz = -34000 + Math.random() * 76000;
      if (getRoadFactor(bx, bz, habitableHalfSize) > 0.05) continue;
      const by = getTerrainHeight(bx, bz, habitableHalfSize);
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

    // صخره‌های صیقلی و طبیعی در پای کوهستان شمال، ساحل رودخانه و نقاط پراکنده دشت
    const rockCount = 2200;
    const rockGeo = createSmoothRockGeometry(THREE, 18);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x94836e, roughness: 0.86 });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    let rPlaced = 0;
    for (let i = 0; i < rockCount * 2 && rPlaced < rockCount; i++) {
      const rx = (Math.random() - 0.5) * 120000;
      let rz;
      if (i % 3 === 0) {
        rz = riverCenterZ(rx) - (riverHalfWidth(rx) + 200 + Math.random() * 950);
      } else if (i % 3 === 1) {
        rz = NORTH_MOUNTAIN_Z + 11500 + Math.random() * 13000;
      } else {
        rz = -30000 + Math.random() * 70000;
      }
      if (getRoadFactor(rx, rz, habitableHalfSize) > 0.05) continue;
      const ry = getTerrainHeight(rx, rz, habitableHalfSize);
      const sc = (i % 3 === 2 ? 0.55 : 0.8) + Math.random() * 2.1;
      dummy.position.set(rx, ry + sc * 2.0, rz);
      dummy.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * 6, (Math.random() - 0.5) * 0.4);
      dummy.scale.set(sc * 1.25, sc * 0.62, sc);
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
    const rainCount = 2400;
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

    const snowCount = 1800;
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

    const dustCount = 420;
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
        roughness: 0.9,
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

    // دشت اصلی خاکی گرم و طلایی + کوهستان صخره‌ای و برفی باکیفیت + حاشیه سرسبز رودخانه
    const cRoadMatch = new THREE.Color(0xf2d38e);
    const cPlain = new THREE.Color(0xe3bd73);         // خاک طلایی گرم و اصیل
    const cPlainSoil = new THREE.Color(0xd1a559);     // تنوع طبیعی خاک دشت
    const cLockedDarker = new THREE.Color(0xba9454);
    const cBeachSand = new THREE.Color(0xedd49c);     // ساحل شنی رودخانه
    const cRiverShoreGreen = new THREE.Color(0x5c9638);
    const cForestFloor = new THREE.Color(0x3a6e24);
    const cRiverBed = new THREE.Color(0x8c7144);
    const cFoothill = new THREE.Color(0xb88f56);
    const cMountainRock = new THREE.Color(0x786452);  // صخره‌های کوهستان شمال
    const cMountainGreen = new THREE.Color(0x4f8232); // سبزه دامنه‌های پای کوه
    const cPeakSnow = new THREE.Color(0xf2f4f7);      // برف درخشان قله‌های شمال
    const tmpCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + VALLEY_CENTER_X;
      const wz = pos.getZ(i) + VALLEY_CENTER_Z;
      const y = getTerrainHeight(wx, wz, habitableHalfSize);
      pos.setY(i, y);

      const rz = riverCenterZ(wx);
      const rw = riverHalfWidth(wx);
      const distRiver = Math.abs(wz - rz);
      const southForestStart = rz + rw + 140;
      const southForestEnd = southForestStart + getSouthForestDepth(wx);
      const organicNoise = fbm(wx * 0.00045, wz * 0.00045, 3);
      const ridgeDetail = ridgedNoise(wx * 0.0005, wz * 0.0005, 2);
      const roadF = getRoadFactor(wx, wz, habitableHalfSize);

      if (distRiver < rw - 120) {
        tmpCol.copy(cRiverBed);
      } else if (distRiver < rw + 300) {
        const sandT = smoothstep(rw + 300, rw - 120, distRiver);
        tmpCol.copy(cBeachSand).lerp(cRiverBed, sandT * 0.65);
      } else if (wz >= southForestStart && wz <= southForestEnd + 1800) {
        const fFadeOut = 1 - smoothstep(southForestEnd - 2200, southForestEnd + 1800, wz);
        const fFadeIn = smoothstep(southForestStart - 80, southForestStart + 450, wz);
        const fBlend = fFadeIn * fFadeOut * (0.72 + organicNoise * 0.28);
        tmpCol.copy(cPlain).lerp(cForestFloor, Math.min(0.92, fBlend));
      } else if (wz < rz && distRiver < rw + 2000 && y < 140) {
        const shoreT = smoothstep(rw + 2000, rw + 300, distRiver);
        const greenPatch = smoothstep(0.38, 0.72, organicNoise) * (1 - smoothstep(rw + 1000, rw + 2000, distRiver));
        tmpCol.copy(cPlain).lerp(cBeachSand, shoreT * 0.75).lerp(cRiverShoreGreen, greenPatch * 0.72);
      } else if (y > 1550) {
        const snowFactor = Math.min(1, ((y - 1550) / 1950) * (0.65 + ridgeDetail * 0.55));
        tmpCol.copy(cMountainRock).lerp(cPeakSnow, snowFactor);
        if (y < 2350 && organicNoise > 0.52) tmpCol.lerp(cMountainGreen, Math.min(0.45, (organicNoise - 0.52) * 2.0));
      } else if (y > 42) {
        const slopeT = Math.min(1, (y - 42) / 1508);
        tmpCol.copy(cFoothill).lerp(cMountainRock, slopeT);
        if (organicNoise > 0.44) tmpCol.lerp(cMountainGreen, Math.min(0.75, (organicNoise - 0.44) * 2.3));
      } else {
        const n = fbm(wx * 0.0005, wz * 0.0005, 2);
        tmpCol.copy(cPlain).lerp(cPlainSoil, n * 0.55);
      }

      if (roadF > 0.001) {
        tmpCol.lerp(cRoadMatch, Math.min(1, roadF * 0.95));
      }

      const sideLockBlend = smoothstep(PLAYABLE_HALF_X - 400, PLAYABLE_HALF_X + 1600, Math.abs(wx));
      if (sideLockBlend > 0.001 && distRiver >= rw + 240 && y < 60 && !(wz >= southForestStart && wz <= southForestEnd) && roadF < 0.1) {
        tmpCol.lerp(cLockedDarker, sideLockBlend * 0.85);
      }

      const edgeDist = Math.max(Math.abs(wx - VALLEY_CENTER_X), Math.abs(wz - VALLEY_CENTER_Z));
      const edgeColBlend = smoothstep(TERRAIN_SIZE * 0.43, TERRAIN_SIZE * 0.495, edgeDist);
      tmpCol.lerp(cLockedDarker, edgeColBlend);

      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }

    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    terrainMesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        map: mapTex,
        bumpMap: bumpTex,
        bumpScale: 2.2,
        roughness: 0.88,
        metalness: 0.02
      })
    );
    terrainMesh.position.set(VALLEY_CENTER_X, 0, VALLEY_CENTER_Z);
    terrainMesh.receiveShadow = true;
    freezeStatic(terrainMesh);
    scene.add(terrainMesh);

    const waterGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, 2, 520, 2);
    waterGeo.rotateX(-Math.PI * 0.5);
    const wPos = waterGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const wx = wPos.getX(i) + VALLEY_CENTER_X;
      const rw = riverHalfWidth(wx);
      const band = Math.sign(wPos.getZ(i));
      wPos.setZ(i, riverCenterZ(wx) + band * (rw + 60));
      wPos.setY(i, -6.5);
    }
    waterGeo.computeVertexNormals();

    waterMesh = new THREE.Mesh(
      waterGeo,
      new THREE.MeshStandardMaterial({
        color: 0x26a4c4,
        map: createWaterFlowTexture(THREE, maxAniso, 120),
        roughness: 0.14,
        metalness: 0.18,
        transparent: true,
        opacity: 0.78,
        depthWrite: false
      })
    );
    waterMesh.receiveShadow = true;
    freezeStatic(waterMesh);
    scene.add(waterMesh);

    waterShimmerMesh = new THREE.Mesh(
      waterGeo,
      new THREE.MeshBasicMaterial({
        map: createWaterShimmerTexture(THREE, maxAniso, 90),
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2
      })
    );
    waterShimmerMesh.position.y = 0.8;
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

    if (detailPropsGroup) detailPropsGroup.visible = camDist < 65000;

    if (waterMesh && waterMesh.material && waterMesh.material.map) {
      waterMesh.material.map.offset.x -= dt * 0.35;
    }
    if (waterShimmerMesh && waterShimmerMesh.material && waterShimmerMesh.material.map) {
      waterShimmerMesh.material.map.offset.x -= dt * 0.58;
      waterShimmerMesh.material.map.offset.y = Math.sin(nowSec * 0.8) * 0.025;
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
      rainPoints.visible = rainIntensity > 0.05 && camDist < 22000;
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
      snowPoints.visible = snowIntensity > 0.05 && camDist < 22000;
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
      dustPoints.visible = !isNight && rainIntensity < 0.2 && snowIntensity < 0.2 && camDist < 9000;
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
