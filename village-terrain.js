/* =========================================================
   آبادینو | ماژول مستقل زمین، رشته‌کوه شمال، رودخانه، جاده رفت‌وآمد و آب‌وهوا
   - ارتقا یافته به سبک بصری پرجنب‌وجوش، سبز و صیقلی کلش آف کلنز
   ========================================================= */

window.ABADINO_TERRAIN = (() => {
  const VALLEY_CENTER_X = 0;
  const VALLEY_CENTER_Z = 0;
  const NORTH_MOUNTAIN_Z = -50000;
  const SOUTH_RIVER_Z = 50000;
  const PLAYABLE_HALF_X = 50000;

  const TERRAIN_SIZE = 200000;
  const TERRAIN_SEGS = 400;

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
    let h = (fbm(x * 0.00028, z * 0.00028, 4) - 0.5) * 24;
    h += (fbm(x * 0.0011, z * 0.0011, 2) - 0.5) * 5;

    const roadF = getRoadFactor(x, z, habitableHalfSize);
    if (roadF > 0.001) {
      h = h * (1 - roadF * 0.92) + 2.5 * (roadF * 0.92);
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
      h += Math.pow(foothillMask, 1.2) * 1100 * hillWave;
    }

    if (rangeMask > 0.001) {
      const macroPeaks = 0.35 + Math.pow(fbm(x * 0.000065, z * 0.000065, 3), 1.45) * 1.85;
      const ridgeMain = ridgedNoise(x * 0.00023, z * 0.00023, 4);
      const ridgeSub = ridgedNoise(x * 0.00055, z * 0.00055, 3);
      const crag = fbm(x * 0.0011, z * 0.0011, 2) * 260;
      const mountainH = (Math.pow(ridgeMain, 1.35) * 5200 * macroPeaks) + (ridgeSub * 850) + crag + 240;
      h += Math.pow(rangeMask, 1.25) * mountainH;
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

  // بافت چمن نقاشی‌شده با تیغه‌های چمن ظریف و لطیف شبیه بازی‌های استراتژیک باکیفیت
  function createPolishedTerrainTextures(THREE, maxAniso) {
    const size = 1024;
    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = colorCanvas.height = size;
    const cg = colorCanvas.getContext("2d");

    const bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = bumpCanvas.height = size;
    const bg = bumpCanvas.getContext("2d");

    cg.fillStyle = "#e8eedc";
    cg.fillRect(0, 0, size, size);
    bg.fillStyle = "#808080";
    bg.fillRect(0, 0, size, size);

    // لکه‌های نور و سایه نرم روی زمین
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 18 + Math.random() * 44;
      const grad = cg.createRadialGradient(x, y, 2, x, y, r);
      if (Math.random() > 0.5) {
        grad.addColorStop(0, "rgba(255, 255, 240, 0.14)");
        grad.addColorStop(1, "rgba(255, 255, 240, 0)");
      } else {
        grad.addColorStop(0, "rgba(180, 196, 155, 0.16)");
        grad.addColorStop(1, "rgba(180, 196, 155, 0)");
      }
      cg.fillStyle = grad;
      cg.beginPath();
      cg.arc(x, y, r, 0, Math.PI * 2);
      cg.fill();
    }

    // تیغه‌های چمن و بافت ریز نقاشی‌شده دستی
    for (let i = 0; i < 16000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const h = 4 + Math.random() * 6;
      const lean = (Math.random() - 0.5) * 3.5;
      const bright = Math.random() > 0.45;

      cg.strokeStyle = bright ? "rgba(255, 255, 244, 0.28)" : "rgba(154, 174, 130, 0.25)";
      cg.lineWidth = 1.4;
      cg.beginPath();
      cg.moveTo(x, y);
      cg.quadraticCurveTo(x + lean * 0.5, y - h * 0.5, x + lean, y - h);
      cg.stroke();

      bg.strokeStyle = bright ? "rgba(210, 210, 210, 0.28)" : "rgba(95, 95, 95, 0.25)";
      bg.lineWidth = 1.3;
      bg.beginPath();
      bg.moveTo(x, y);
      bg.lineTo(x + lean, y - h);
      bg.stroke();
    }

    const mapTex = new THREE.CanvasTexture(colorCanvas);
    mapTex.wrapS = mapTex.wrapT = THREE.RepeatWrapping;
    mapTex.repeat.set(1650, 1650);
    mapTex.anisotropy = maxAniso;

    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(1650, 1650);
    bumpTex.anisotropy = maxAniso;

    const infiniteMapTex = new THREE.CanvasTexture(colorCanvas);
    infiniteMapTex.wrapS = infiniteMapTex.wrapT = THREE.RepeatWrapping;
    infiniteMapTex.repeat.set(13000, 13000);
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
    for (let i = 0; i < 2400; i++) {
      const lx = Math.random() * size;
      const ly = Math.random() * size;
      const rx = 3.5 + Math.random() * 4.8;
      const ry = 1.8 + Math.random() * 2.6;
      const ang = Math.random() * Math.PI;
      const rPick = Math.random();
      g.fillStyle = rPick > 0.6 ? lightHex : (rPick > 0.24 ? baseHex : darkHex);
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
    grad.addColorStop(0.0, "rgba(88, 212, 238, 0.0)");
    grad.addColorStop(0.12, "rgba(44, 186, 222, 0.72)");
    grad.addColorStop(0.45, "rgba(24, 158, 198, 0.85)");
    grad.addColorStop(0.88, "rgba(44, 186, 222, 0.72)");
    grad.addColorStop(1.0, "rgba(88, 212, 238, 0.0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 512);

    for (let i = 0; i < 240; i++) {
      const x = Math.random() * 900;
      const y = 60 + Math.random() * 392;
      const len = 70 + Math.random() * 160;
      const w = 1.8 + Math.random() * 3.2;
      g.fillStyle = Math.random() > 0.45 ? "rgba(185, 245, 255, 0.32)" : "rgba(14, 104, 144, 0.20)";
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
      g.strokeStyle = "rgba(235, 252, 255, 0.36)";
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

  // صخره‌های نرم و استایلیش به جای چندضلعی‌های تیز
  function createSmoothStylizedRockGeometry(THREE, radius) {
    const geo = new THREE.SphereGeometry(radius, 18, 14);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n1 = Math.sin(vx * 0.14 + vy * 0.12) * Math.cos(vz * 0.13 - vx * 0.11);
      const n2 = Math.sin(vy * 0.25 + vz * 0.22) * 0.08;
      const scale = 0.88 + n1 * 0.18 + n2;
      const flatY = vy < -radius * 0.25 ? vy * 0.52 : vy * scale;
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
    const trunkGeo = new THREE.CylinderGeometry(4.2, 8.2, 46, 10);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.88 });
    const canopyGeo = new THREE.SphereGeometry(34, 16, 12);
    const cyTierGeo = new THREE.SphereGeometry(25, 16, 12);
    const undergrowthGeo = new THREE.SphereGeometry(17, 12, 10);
    const dummy = new THREE.Object3D();

    const forestSpanX = TERRAIN_SIZE * 0.94;

    const oakCount = 10500;
    const oakLeafMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#489c2e", "#76cc49", "#276117"), roughness: 0.72 });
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
    const cyLeafMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#337d2b", "#54ad49", "#1b4d16"), roughness: 0.74 });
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
    const undergrowthMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#3d8f2e", "#68bf4b", "#205417"), roughness: 0.78 });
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

    // بوته‌های سرسبز و شاداب روی دشت
    const scrubCount = 3800;
    const bushes = new THREE.InstancedMesh(
      new THREE.SphereGeometry(5.6, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x5ca834, roughness: 0.78 }),
      scrubCount
    );
    const flowers = new THREE.InstancedMesh(
      new THREE.SphereGeometry(2.1, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xffe066, roughness: 0.6 }),
      scrubCount
    );
    let placed = 0;
    for (let i = 0; i < scrubCount * 2 && placed < scrubCount; i++) {
      const bx = (Math.random() - 0.5) * (PLAYABLE_HALF_X * 1.9);
      const bz = -34000 + Math.random() * 76000;
      if (getRoadFactor(bx, bz, habitableHalfSize) > 0.05) continue;
      const by = getTerrainHeight(bx, bz, habitableHalfSize);
      const sc = 0.8 + Math.random() * 1.4;
      dummy.position.set(bx, by + 2.2 * sc, bz);
      dummy.rotation.set(0, Math.random() * 6, 0);
      dummy.scale.set(sc * 1.3, sc * 0.62, sc * 1.15);
      dummy.updateMatrix();
      bushes.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(bx + 2.2 * sc, by + 3.8 * sc, bz - 1.4 * sc);
      dummy.scale.set(sc * 0.85, sc * 0.85, sc * 0.85);
      dummy.updateMatrix();
      flowers.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    bushes.count = flowers.count = placed;
    bushes.instanceMatrix.needsUpdate = flowers.instanceMatrix.needsUpdate = true;
    freezeStatic(bushes);
    freezeStatic(flowers);
    detailPropsGroup.add(bushes, flowers);

    // صخره‌های صیقلی و طبیعی
    const rockCount = 1600;
    const rockGeo = createSmoothStylizedRockGeometry(THREE, 18);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x9c9286, roughness: 0.82 });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    let rPlaced = 0;
    for (let i = 0; i < rockCount * 2 && rPlaced < rockCount; i++) {
      const rx = (Math.random() - 0.5) * 120000;
      const rz = i % 2 === 0
        ? (riverCenterZ(rx) - (riverHalfWidth(rx) + 220 + Math.random() * 900))
        : (NORTH_MOUNTAIN_Z + 12000 + Math.random() * 12000);
      if (getRoadFactor(rx, rz, habitableHalfSize) > 0.05) continue;
      const ry = getTerrainHeight(rx, rz, habitableHalfSize);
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
        map: createSoftDotTexture(THREE, "rgba(255, 246, 200, 0.8)"),
        size: 10,
        transparent: true,
        opacity: 0.45,
        depthWrite: false
      })
    );
    scene.add(dustPoints);
  }

  function buildScene(THREE, scene, renderer, habitableHalfSize) {
    const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 4);
    const { mapTex, bumpTex, infiniteMapTex } = createPolishedTerrainTextures(THREE, maxAniso);

    const infiniteGroundGeo = new THREE.PlaneGeometry(1800000, 1800000);
    infiniteGroundGeo.rotateX(-Math.PI * 0.5);
    const infiniteGround = new THREE.Mesh(
      infiniteGroundGeo,
      new THREE.MeshStandardMaterial({
        color: 0x6ba644,
        map: infiniteMapTex,
        roughness: 0.85,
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

    // پالت رنگی سرسبز، زنده و پرانرژی شبیه کلش آف کلنز
    const cRoadMatch = new THREE.Color(0xe5c787);
    const cPlain = new THREE.Color(0x7cc447);         // چمن سبز شاداب و روشن
    const cPlainSoil = new THREE.Color(0x64ab36);     // چمن سبز غنی‌تر برای تنوع طبیعی
    const cLockedDarker = new THREE.Color(0x589632);  // مرز سبز تیره‌تر
    const cBeachSand = new THREE.Color(0xf2d99b);     // شن طلایی گرم کنار رودخانه
    const cRiverShoreGreen = new THREE.Color(0x4d992b);
    const cForestFloor = new THREE.Color(0x3a7d22);
    const cRiverBed = new THREE.Color(0x8c7a56);
    const cFoothill = new THREE.Color(0x8fa856);      // دامنه‌های سبز و خاکی
    const cMountainRock = new THREE.Color(0x857a70);  // صخره کوهستانی تمیز
    const cMountainGreen = new THREE.Color(0x529435);
    const cPeakSnow = new THREE.Color(0xf5f7fa);      // برف درخشان قله‌ها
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
      } else if (y > 1650) {
        tmpCol.copy(cMountainRock).lerp(cPeakSnow, Math.min(1, (y - 1650) / 2100));
        if (y < 2400 && organicNoise > 0.52) tmpCol.lerp(cMountainGreen, Math.min(0.45, (organicNoise - 0.52) * 2.0));
      } else if (y > 42) {
        const slopeT = Math.min(1, (y - 42) / 1608);
        tmpCol.copy(cFoothill).lerp(cMountainRock, slopeT);
        if (organicNoise > 0.45) tmpCol.lerp(cMountainGreen, Math.min(0.7, (organicNoise - 0.45) * 2.3));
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
        bumpScale: 1.4,
        roughness: 0.82,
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
        color: 0x32bde0,
        map: createWaterFlowTexture(THREE, maxAniso, 120),
        roughness: 0.12,
        metalness: 0.15,
        transparent: true,
        opacity: 0.8,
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
        opacity: 0.5,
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

    const skyDay = new THREE.Color(0x9fd4f5);
    const skyDusk = new THREE.Color(0xd98a5f);
    const skyNight = new THREE.Color(0x1f2d45);
    const skyOvercast = new THREE.Color(0x7c8a99);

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
      sunLight.intensity = 0.68 * overcastDim;
      sunLight.position.set(targetX - sunOffsetDist * 0.55, currentLookY + sunOffsetDist * 0.75, targetZ + sunOffsetDist * 0.35);
      hemiLight.color.setHex(0x8aa8d6);
      hemiLight.groundColor.setHex(0x3a4659);
      hemiLight.intensity = 0.72 * overcastDim;
    } else {
      sunLight.color.setHex(0xfff5dc);
      sunLight.intensity = Math.max(1.05, (1.1 + dayFactor * 0.65) * overcastDim);
      const sx = targetX + Math.cos(dayAngle) * sunOffsetDist;
      const sy = currentLookY + Math.max(650, Math.sin(dayAngle) * sunOffsetDist);
      const sz = targetZ + sunOffsetDist * 0.32;
      sunLight.position.set(sx, sy, sz);
      hemiLight.color.setHex(0xdbeeff);
      hemiLight.groundColor.setHex(0x5c8a3c);
      hemiLight.intensity = (0.72 + dayFactor * 0.28) * overcastDim;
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
