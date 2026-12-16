/* =========================================================
   آبادینو | ماژول مستقل زمین (دشت کاملاً صاف + کوهستان شمال + رودخانه جنوب + آب‌وهوا)
   - دشت قابل ساخت کاملاً تخت و هم‌سطح (h = 0) بدون قوس و پستی‌وبلندی
   - حذف جاده قدیمی و سنگ‌های غیرقابل کلیک از دشت آبادی
   ========================================================= */

window.ABADINO_TERRAIN = (() => {
  const VALLEY_CENTER_X = 0;
  const VALLEY_CENTER_Z = 0;
  const NORTH_MOUNTAIN_Z = -50000;
  const SOUTH_RIVER_Z = 50000;
  const PLAYABLE_HALF_X = 50000;

  const TERRAIN_SIZE = 200000;
  const TERRAIN_SEGS = 240;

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
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }

  function fbm(x, y, octaves = 3) {
    let val = 0, amp = 0.5, freq = 1;
    for (let i = 0; i < octaves; i++) {
      val += amp * noise2D(x * freq, y * freq);
      freq *= 2.07; amp *= 0.48;
    }
    return val;
  }

  function ridgedNoise(x, y, octaves = 3) {
    let val = 0, amp = 0.55, freq = 1;
    for (let i = 0; i < octaves; i++) {
      const n = noise2D(x * freq, y * freq) * 2 - 1;
      val += amp * (1 - Math.abs(n));
      freq *= 2.13; amp *= 0.46;
    }
    return val;
  }

  function smoothstep(edge0, edge1, x) {
    const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
    return t * t * (3 - 2 * t);
  }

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
    if (Math.abs(z) < 108) return false;
    return x >= -PLAYABLE_HALF_X + 500 && x <= PLAYABLE_HALF_X - 500 && z >= -42000 && z <= 46000;
  }

  // دشت کاملاً صاف و هم‌سطح (h = 0)؛ ارتفاع فقط در کوهستان شمال و گودی رودخانه جنوب
  function getTerrainHeight(x, z) {
    let h = 0;

    const foothillStartZ = -18000;
    const foothillPeakZ = -46000;
    if (z < foothillStartZ) {
      const slopeT = smoothstep(foothillStartZ, foothillPeakZ, z);
      const undulation = 0.65 + fbm(x * 0.00014, z * 0.00014, 3) * 0.7;
      h += Math.pow(slopeT, 1.55) * 1150 * undulation;
    }

    const rows = [
      { zOff: 10500,  amp: 0.78, freq: 0.00028, wScale: 1.12, seed: 3.1 },
      { zOff: 1000,   amp: 1.42, freq: 0.00023, wScale: 1.24, seed: 12.4 },
      { zOff: -7800,  amp: 1.62, freq: 0.00020, wScale: 1.30, seed: 27.9 },
      { zOff: -15500, amp: 1.38, freq: 0.00019, wScale: 1.24, seed: 44.6 }
    ];

    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const spineZ =
        (NORTH_MOUNTAIN_Z + row.zOff) +
        Math.sin(x * 0.000045 + r * 1.4) * 2800 +
        (noise2D(x * 0.00009, row.seed) - 0.5) * 4800;

      const thickness = (8200 + noise2D(x * 0.00008, row.seed + 5) * 9200) * row.wScale;
      const distRow = Math.abs(z - spineZ);
      if (distRow < thickness) {
        const mask = 1 - smoothstep(thickness * 0.06, thickness, distRow);
        const macroPeaks = 0.42 + Math.pow(noise2D(x * 0.00007 + r, z * 0.00007), 1.35) * 1.85;
        const ridgeMain = ridgedNoise(x * row.freq, z * row.freq, 3);
        const ridgeSub = ridgedNoise(x * (row.freq * 2.2), z * (row.freq * 2.2), 2);
        const peakH = (Math.pow(ridgeMain, 1.28) * 6000 * macroPeaks + ridgeSub * 1100 + 260) * row.amp;
        h += Math.pow(mask, 1.25) * peakH;
      }
    }

    const rz = riverCenterZ(x);
    const rw = riverHalfWidth(x);
    const dzRiver = z - rz;
    const absRiverDist = dzRiver < 0 ? Math.abs(dzRiver) / 1.6 : dzRiver;

    const bankEdge = rw + 280;
    const bedEdge = rw - 160;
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

    cg.fillStyle = "#cfae74";
    cg.fillRect(0, 0, size, size);
    bg.fillStyle = "#808080";
    bg.fillRect(0, 0, size, size);

    for (let i = 0; i < 14000; i++) {
      const x = Math.random() * size, y = Math.random() * size, r = 1 + Math.random() * 1.5;
      const bright = Math.random() > 0.5;
      cg.fillStyle = bright ? "rgba(235, 220, 190, 0.16)" : "rgba(98, 66, 26, 0.18)";
      cg.fillRect(x, y, r, r);
      bg.fillStyle = bright ? "rgba(220, 220, 220, 0.24)" : "rgba(65, 65, 65, 0.24)";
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
    const size = 256, c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    g.fillStyle = darkHex; g.fillRect(0, 0, size, size);
    for (let i = 0; i < 1400; i++) {
      const lx = Math.random() * size, ly = Math.random() * size;
      g.fillStyle = Math.random() > 0.62 ? lightHex : (Math.random() > 0.25 ? baseHex : darkHex);
      g.save(); g.translate(lx, ly); g.rotate(Math.random() * Math.PI);
      g.beginPath(); g.ellipse(0, 0, 3.2 + Math.random() * 4.5, 1.6 + Math.random() * 2.4, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2);
    return tex;
  }

  function createWaterFlowTexture(THREE, maxAniso, repeatX = 120) {
    const c = document.createElement("canvas"); c.width = 512; c.height = 256;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0.0, "rgba(64, 200, 220, 0.0)");
    grad.addColorStop(0.12, "rgba(32, 174, 204, 0.72)");
    grad.addColorStop(0.48, "rgba(18, 146, 180, 0.85)");
    grad.addColorStop(0.88, "rgba(32, 174, 204, 0.72)");
    grad.addColorStop(1.0, "rgba(64, 200, 220, 0.0)");
    g.fillStyle = grad; g.fillRect(0, 0, 512, 256);
    for (let i = 0; i < 180; i++) {
      const x = Math.random() * 440, y = 26 + Math.random() * 204, len = 42 + Math.random() * 90;
      g.fillStyle = Math.random() > 0.4 ? "rgba(185, 246, 255, 0.36)" : "rgba(10, 92, 124, 0.24)";
      g.beginPath(); g.ellipse(x + len * 0.5, y, len * 0.5, 1.8 + Math.random() * 2.8, 0, 0, Math.PI * 2); g.fill();
    }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(repeatX, 1); tex.anisotropy = maxAniso;
    return tex;
  }

  function createWaterShimmerTexture(THREE, maxAniso, repeatX = 95) {
    const c = document.createElement("canvas"); c.width = 512; c.height = 256;
    const g = c.getContext("2d");
    for (let i = 0; i < 160; i++) {
      const x = Math.random() * 440, y = 32 + Math.random() * 192, len = 32 + Math.random() * 78;
      g.strokeStyle = "rgba(230, 252, 255, 0.48)"; g.lineWidth = 2.0;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len * 0.5, y + (Math.random() - 0.5) * 10, x + len, y); g.stroke();
    }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(repeatX, 1); tex.anisotropy = maxAniso;
    return tex;
  }

  function createSnowflakeTexture(THREE) {
    const c = document.createElement("canvas"); c.width = c.height = 32;
    const g = c.getContext("2d"), grad = g.createRadialGradient(16, 16, 2, 16, 16, 14);
    grad.addColorStop(0, "rgba(255, 255, 255, 1)"); grad.addColorStop(1, "rgba(255, 255, 255, 0)");
    g.fillStyle = grad; g.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  }

  function createRaindropTexture(THREE) {
    const c = document.createElement("canvas"); c.width = 8; c.height = 32;
    const g = c.getContext("2d"), grad = g.createLinearGradient(4, 0, 4, 32);
    grad.addColorStop(0, "rgba(200, 235, 255, 0)"); grad.addColorStop(0.5, "rgba(210, 240, 255, 0.85)"); grad.addColorStop(1, "rgba(255, 255, 255, 0.2)");
    g.fillStyle = grad; g.fillRect(3, 0, 2, 32);
    return new THREE.CanvasTexture(c);
  }

  function createSoftDotTexture(THREE, innerColor) {
    const c = document.createElement("canvas"); c.width = c.height = 32;
    const g = c.getContext("2d"), grad = g.createRadialGradient(16, 16, 1, 16, 16, 15);
    grad.addColorStop(0, innerColor); grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad; g.fillRect(0, 0, 32, 32);
    return new THREE.CanvasTexture(c);
  }

  function buildSouthVastForest(THREE, scene) {
    const trunkGeo = new THREE.CylinderGeometry(4.0, 8.0, 46, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.92, flatShading: true });
    const canopyGeo = new THREE.IcosahedronGeometry(34, 1);
    const cyTierGeo = new THREE.IcosahedronGeometry(25, 1);
    const undergrowthGeo = new THREE.IcosahedronGeometry(17, 0);
    const dummy = new THREE.Object3D();
    const forestSpanX = TERRAIN_SIZE * 0.94;

    const oakCount = 7500;
    const oakLeafMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#347021", "#5ca338", "#1c4011"), roughness: 0.78, flatShading: true });
    const oakTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, oakCount);
    const oakC1 = new THREE.InstancedMesh(canopyGeo, oakLeafMat, oakCount);
    const oakC2 = new THREE.InstancedMesh(canopyGeo, oakLeafMat, oakCount);

    for (let i = 0; i < oakCount; i++) {
      const tx = (Math.random() - 0.5) * forestSpanX;
      const tz = riverCenterZ(tx) + riverHalfWidth(tx) + 200 + Math.pow(Math.random(), 0.85) * getSouthForestDepth(tx);
      const ty = getTerrainHeight(tx, tz), sc = 0.9 + Math.random() * 1.65, rot = Math.random() * Math.PI * 2;
      dummy.position.set(tx, ty + 21 * sc, tz); dummy.rotation.set(0, rot, 0); dummy.scale.set(sc, sc, sc); dummy.updateMatrix(); oakTrunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, ty + 56 * sc, tz); dummy.scale.set(sc * 1.2, sc * 0.94, sc * 1.14); dummy.updateMatrix(); oakC1.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx + Math.cos(rot) * 18 * sc, ty + 45 * sc, tz + Math.sin(rot) * 18 * sc); dummy.scale.set(sc * 0.86, sc * 0.76, sc * 0.86); dummy.updateMatrix(); oakC2.setMatrixAt(i, dummy.matrix);
    }
    [oakTrunks, oakC1, oakC2].forEach(m => { m.instanceMatrix.needsUpdate = true; freezeStatic(m); scene.add(m); });

    const cypressCount = 6000;
    const cyLeafMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#255720", "#3f8036", "#12330f"), roughness: 0.8, flatShading: true });
    const cyTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, cypressCount);
    const cyT1 = new THREE.InstancedMesh(cyTierGeo, cyLeafMat, cypressCount);
    const cyT2 = new THREE.InstancedMesh(cyTierGeo, cyLeafMat, cypressCount);

    for (let i = 0; i < cypressCount; i++) {
      const tx = (Math.random() - 0.5) * forestSpanX;
      const tz = riverCenterZ(tx) + riverHalfWidth(tx) + 240 + Math.pow(Math.random(), 0.9) * getSouthForestDepth(tx);
      const ty = getTerrainHeight(tx, tz), sc = 0.95 + Math.random() * 1.7;
      dummy.position.set(tx, ty + 23 * sc, tz); dummy.rotation.set(0, Math.random() * 6, 0); dummy.scale.set(sc * 0.86, sc * 1.34, sc * 0.86); dummy.updateMatrix(); cyTrunks.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, ty + 54 * sc, tz); dummy.scale.set(sc * 1.14, sc * 1.44, sc * 1.14); dummy.updateMatrix(); cyT1.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, ty + 88 * sc, tz); dummy.scale.set(sc * 0.74, sc * 1.38, sc * 0.74); dummy.updateMatrix(); cyT2.setMatrixAt(i, dummy.matrix);
    }
    [cyTrunks, cyT1, cyT2].forEach(m => { m.instanceMatrix.needsUpdate = true; freezeStatic(m); scene.add(m); });

    const undergrowthCount = 4800;
    const undergrowth = new THREE.InstancedMesh(undergrowthGeo, new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#2c6622", "#509438", "#173a10"), roughness: 0.85, flatShading: true }), undergrowthCount);
    for (let i = 0; i < undergrowthCount; i++) {
      const ux = (Math.random() - 0.5) * forestSpanX;
      const uz = riverCenterZ(ux) + riverHalfWidth(ux) + 180 + Math.random() * getSouthForestDepth(ux);
      const uy = getTerrainHeight(ux, uz), sc = 0.85 + Math.random() * 1.6;
      dummy.position.set(ux, uy + 7.5 * sc, uz); dummy.rotation.set(0, Math.random() * 6, 0); dummy.scale.set(sc * 1.4, sc * 0.7, sc * 1.3); dummy.updateMatrix(); undergrowth.setMatrixAt(i, dummy.matrix);
    }
    undergrowth.instanceMatrix.needsUpdate = true; freezeStatic(undergrowth); scene.add(undergrowth);
  }

  function buildWeatherEffects(THREE, scene) {
    const rainCount = 1400, rainGeo = new THREE.BufferGeometry(), rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) { rainPos[i * 3] = (Math.random() - 0.5) * 3200; rainPos[i * 3 + 1] = Math.random() * 1400; rainPos[i * 3 + 2] = (Math.random() - 0.5) * 3200; }
    rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
    rainPoints = new THREE.Points(rainGeo, new THREE.PointsMaterial({ map: createRaindropTexture(THREE), size: 18, transparent: true, opacity: 0, depthWrite: false }));
    scene.add(rainPoints);

    const snowCount = 1000, snowGeo = new THREE.BufferGeometry(), snowPos = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) { snowPos[i * 3] = (Math.random() - 0.5) * 3200; snowPos[i * 3 + 1] = Math.random() * 1400; snowPos[i * 3 + 2] = (Math.random() - 0.5) * 3200; }
    snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
    snowPoints = new THREE.Points(snowGeo, new THREE.PointsMaterial({ map: createSnowflakeTexture(THREE), size: 16, transparent: true, opacity: 0, depthWrite: false }));
    scene.add(snowPoints);

    const dustCount = 240, dustGeo = new THREE.BufferGeometry(), dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) { dustPos[i * 3] = (Math.random() - 0.5) * 2800; dustPos[i * 3 + 1] = 10 + Math.random() * 400; dustPos[i * 3 + 2] = (Math.random() - 0.5) * 2800; }
    dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
    dustPoints = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: createSoftDotTexture(THREE, "rgba(255, 236, 179, 0.75)"), size: 10, transparent: true, opacity: 0.42, depthWrite: false }));
    scene.add(dustPoints);
  }

  function buildScene(THREE, scene, renderer, habitableHalfSize) {
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 4);
    const { mapTex, bumpTex, infiniteMapTex } = createPolishedTerrainTextures(THREE, maxAniso);

    const infiniteGroundGeo = new THREE.PlaneGeometry(1800000, 1800000);
    infiniteGroundGeo.rotateX(-Math.PI * 0.5);
    const infiniteGround = new THREE.Mesh(
      infiniteGroundGeo,
      new THREE.MeshStandardMaterial({ color: 0xa8844c, map: infiniteMapTex, roughness: 0.94, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: 4, polygonOffsetUnits: 4 })
    );
    infiniteGround.position.set(VALLEY_CENTER_X, -22, VALLEY_CENTER_Z);
    freezeStatic(infiniteGround);
    scene.add(infiniteGround);

    const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGS, TERRAIN_SEGS);
    geo.rotateX(-Math.PI * 0.5);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const cPlain = new THREE.Color(0xc9a462);
    const cPlainSoil = new THREE.Color(0xb89050);
    const cLockedDarker = new THREE.Color(0xa8844c);
    const cBeachSand = new THREE.Color(0xd9be89);
    const cRiverShoreGreen = new THREE.Color(0x528732);
    const cForestFloor = new THREE.Color(0x366322);
    const cRiverBed = new THREE.Color(0x7d643c);
    const cFoothillMid = new THREE.Color(0x9a774b);
    const cFoothillGreen = new THREE.Color(0x5a7538);
    const cMountainBrown = new THREE.Color(0x5e4028);
    const cMountainDarkBrown = new THREE.Color(0x4d3421);
    const cMountainGray = new THREE.Color(0x63646b);
    const cMountainSnow = new THREE.Color(0xf2f0eb);

    const tmpCol = new THREE.Color(), mtnCol = new THREE.Color(), fhCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + VALLEY_CENTER_X;
      const wz = pos.getZ(i) + VALLEY_CENTER_Z;
      const y = getTerrainHeight(wx, wz);
      pos.setY(i, y);

      const rz = riverCenterZ(wx), rw = riverHalfWidth(wx);
      const dzRiver = wz - rz;
      const absRiverDist = dzRiver < 0 ? Math.abs(dzRiver) / 1.6 : dzRiver;
      const southForestStart = rz + rw + 140;
      const southForestEnd = southForestStart + getSouthForestDepth(wx);
      const organicNoise = noise2D(wx * 0.00045, wz * 0.00045);

      if (absRiverDist < rw - 120) {
        tmpCol.copy(cRiverBed);
      } else if (absRiverDist < rw + 300) {
        tmpCol.copy(cBeachSand).lerp(cRiverBed, smoothstep(rw + 300, rw - 120, absRiverDist) * 0.65);
      } else if (wz >= southForestStart && wz <= southForestEnd + 1800) {
        const fBlend = smoothstep(southForestStart - 80, southForestStart + 450, wz) * (1 - smoothstep(southForestEnd - 2200, southForestEnd + 1800, wz)) * (0.72 + organicNoise * 0.28);
        tmpCol.copy(cPlain).lerp(cForestFloor, Math.min(0.92, fBlend));
      } else if (wz < rz && absRiverDist < rw + 2000 && y < 140) {
        const shoreT = smoothstep(rw + 2000, rw + 300, absRiverDist);
        const greenPatch = smoothstep(0.38, 0.72, organicNoise) * (1 - smoothstep(rw + 1000, rw + 2000, absRiverDist));
        tmpCol.copy(cPlain).lerp(cBeachSand, shoreT * 0.75).lerp(cRiverShoreGreen, greenPatch * 0.72);
      } else if (y > 25) {
        const n = noise2D(wx * 0.0005, wz * 0.0005);
        tmpCol.copy(cPlain).lerp(cPlainSoil, n * 0.55);
        fhCol.copy(cFoothillMid).lerp(cFoothillGreen, smoothstep(0.42, 0.78, organicNoise) * (1 - smoothstep(450, 1400, y)) * 0.32);
        tmpCol.lerp(fhCol, smoothstep(25, 450, y));

        const rockMix = noise2D(wx * 0.00032, wz * 0.00032);
        mtnCol.copy(cMountainBrown).lerp(cMountainDarkBrown, smoothstep(0.3, 0.8, organicNoise) * 0.6).lerp(cMountainGray, smoothstep(0.45, 0.85, rockMix) * 0.55);
        const totalSnow = Math.min(0.95, Math.max(smoothstep(2850, 4150, y), smoothstep(1850, 2900, y) * smoothstep(0.56, 0.78, fbm(wx * 0.00038, wz * 0.00038, 3)) * 0.65));
        if (totalSnow > 0.01) mtnCol.lerp(cMountainSnow, totalSnow);
        tmpCol.lerp(mtnCol, smoothstep(380, 1550, y));
      } else {
        tmpCol.copy(cPlain).lerp(cPlainSoil, noise2D(wx * 0.0005, wz * 0.0005) * 0.45);
      }

      const sideLockBlend = smoothstep(PLAYABLE_HALF_X - 400, PLAYABLE_HALF_X + 1600, Math.abs(wx));
      if (sideLockBlend > 0.001 && absRiverDist >= rw + 240 && y < 60 && !(wz >= southForestStart && wz <= southForestEnd)) {
        tmpCol.lerp(cLockedDarker, sideLockBlend * 0.85);
      }

      const edgeDist = Math.max(Math.abs(wx - VALLEY_CENTER_X), Math.abs(wz - VALLEY_CENTER_Z));
      tmpCol.lerp(cLockedDarker, smoothstep(TERRAIN_SIZE * 0.43, TERRAIN_SIZE * 0.495, edgeDist));

      const idx = i * 3;
      colors[idx] = tmpCol.r; colors[idx + 1] = tmpCol.g; colors[idx + 2] = tmpCol.b;
    }

    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    terrainMesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ vertexColors: true, map: mapTex, bumpMap: bumpTex, bumpScale: 1.5, roughness: 0.94, metalness: 0.01 })
    );
    terrainMesh.position.set(VALLEY_CENTER_X, 0, VALLEY_CENTER_Z);
    terrainMesh.receiveShadow = true;
    freezeStatic(terrainMesh);
    scene.add(terrainMesh);

    const waterGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, 2, 320, 2);
    waterGeo.rotateX(-Math.PI * 0.5);
    const wPos = waterGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const wx = wPos.getX(i) + VALLEY_CENTER_X, rw = riverHalfWidth(wx), band = Math.sign(wPos.getZ(i));
      wPos.setZ(i, riverCenterZ(wx) + (band < 0 ? -(rw * 1.6 + 60) : (rw + 60)));
      wPos.setY(i, -6.5);
    }
    waterGeo.computeVertexNormals();

    waterMesh = new THREE.Mesh(
      waterGeo,
      new THREE.MeshStandardMaterial({ color: 0x20b2c8, map: createWaterFlowTexture(THREE, maxAniso, 120), roughness: 0.14, metalness: 0.18, transparent: true, opacity: 0.80, depthWrite: false })
    );
    waterMesh.receiveShadow = true; freezeStatic(waterMesh); scene.add(waterMesh);

    waterShimmerMesh = new THREE.Mesh(
      waterGeo,
      new THREE.MeshBasicMaterial({ map: createWaterShimmerTexture(THREE, maxAniso, 95), transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
    );
    waterShimmerMesh.position.y = 0.9; freezeStatic(waterShimmerMesh); scene.add(waterShimmerMesh);

    buildSouthVastForest(THREE, scene);
    buildWeatherEffects(THREE, scene);
  }

  function update(dt, nowSec, opts) {
    const { THREE, scene, camera, sunLight, hemiLight, lightningLight, targetX, targetZ, currentLookY, camDist, onLightning, onWeatherRainChange } = opts;

    if (waterMesh?.material?.map) { waterMesh.material.map.offset.x -= dt * 0.42; waterMesh.material.map.offset.y = Math.sin(nowSec * 1.1) * 0.018; }
    if (waterShimmerMesh?.material?.map) { waterShimmerMesh.material.map.offset.x -= dt * 0.72; waterShimmerMesh.material.map.offset.y = Math.cos(nowSec * 1.35) * 0.032; }
    if (!scene || !sunLight || !hemiLight) return;

    weatherTimer -= dt;
    if (weatherTimer <= 0) {
      if (weatherState === 0) { const r = Math.random(); weatherState = r < 0.4 ? 1 : (r < 0.8 ? 2 : 3); weatherTimer = 25 + Math.random() * 18; }
      else { weatherState = 0; weatherTimer = 250 + Math.random() * 150; }
    }

    overcastFactor += ((weatherState === 0 ? 0 : (weatherState === 1 ? 0.72 : 0.9)) - overcastFactor) * dt * 0.4;
    rainIntensity += ((weatherState === 2 ? 1 : 0) - rainIntensity) * dt * 0.55;
    snowIntensity += ((weatherState === 3 ? 1 : 0) - snowIntensity) * dt * 0.55;
    if (typeof onWeatherRainChange === "function") onWeatherRainChange(rainIntensity);

    if (rainIntensity > 0.55) {
      lightningTimer -= dt;
      if (lightningTimer <= 0) { lightningFlash = 1.0; lightningTimer = 7 + Math.random() * 12; if (typeof onLightning === "function") onLightning(); }
    }
    if (lightningFlash > 0) lightningFlash = Math.max(0, lightningFlash - dt * 3.8);
    if (lightningLight) lightningLight.intensity = (lightningFlash > 0.45 && lightningFlash < 0.65 ? 0.2 : lightningFlash) * 3.2;

    const now = new Date(), hour = now.getHours() + now.getMinutes() / 60;
    const dayAngle = ((hour - 6) / 12) * Math.PI, sunElev = Math.sin(dayAngle), isNight = sunElev <= 0;
    const dayFactor = Math.max(0, sunElev), twilight = Math.max(0, 1 - Math.abs(sunElev) * 5.0);

    const skyCol = new THREE.Color();
    if (isNight) skyCol.setHex(0x1f2d45).lerp(new THREE.Color(0xc27a56), twilight * 0.35).lerp(new THREE.Color(0x6d7885), overcastFactor * 0.25);
    else skyCol.setHex(0xc27a56).lerp(new THREE.Color(0xcfa968), Math.min(1, dayFactor * 2.2)).lerp(new THREE.Color(0x6d7885), overcastFactor * 0.5);
    if (lightningFlash > 0.05) skyCol.lerp(new THREE.Color(0xdbeafe), lightningFlash * 0.45);
    scene.background.copy(skyCol);
    if (scene.fog) scene.fog.color.copy(skyCol);

    const overcastDim = 1 - overcastFactor * 0.32, sunOffsetDist = Math.min(32000, Math.max(4500, camDist * 1.8));
    if (isNight) {
      sunLight.color.setHex(0x9ec5f8); sunLight.intensity = 0.62 * overcastDim;
      sunLight.position.set(targetX - sunOffsetDist * 0.55, currentLookY + sunOffsetDist * 0.75, targetZ + sunOffsetDist * 0.35);
      hemiLight.color.setHex(0x8aa8d6); hemiLight.groundColor.setHex(0x3a4659); hemiLight.intensity = 0.68 * overcastDim;
    } else {
      sunLight.color.setHex(0xfff0cc); sunLight.intensity = Math.max(0.82, (0.88 + dayFactor * 0.55) * overcastDim);
      sunLight.position.set(targetX + Math.cos(dayAngle) * sunOffsetDist, currentLookY + Math.max(650, Math.sin(dayAngle) * sunOffsetDist), targetZ + sunOffsetDist * 0.32);
      hemiLight.color.setHex(0xfff4db); hemiLight.groundColor.setHex(0x85663b); hemiLight.intensity = (0.54 + dayFactor * 0.22) * overcastDim;
    }

    if (rainPoints) {
      rainPoints.material.opacity = rainIntensity * 0.72;
      rainPoints.visible = rainIntensity > 0.05 && camDist < 18000;
      if (rainPoints.visible && camera) {
        rainPoints.position.set(camera.position.x, Math.max(0, camera.position.y - 500), camera.position.z);
        const pos = rainPoints.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) { let y = pos.getY(i) - dt * 1050; if (y < 0) y = 1400; pos.setY(i, y); }
        pos.needsUpdate = true;
      }
    }

    if (snowPoints) {
      snowPoints.material.opacity = snowIntensity * 0.88;
      snowPoints.visible = snowIntensity > 0.05 && camDist < 18000;
      if (snowPoints.visible && camera) {
        snowPoints.position.set(camera.position.x, Math.max(0, camera.position.y - 500), camera.position.z);
        const pos = snowPoints.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) { let y = pos.getY(i) - dt * 135; if (y < 0) y = 1400; pos.setY(i, y); pos.setX(i, pos.getX(i) + Math.sin(nowSec * 1.4 + i) * dt * 28); }
        pos.needsUpdate = true;
      }
    }

    if (dustPoints && camera) {
      dustPoints.visible = !isNight && rainIntensity < 0.2 && snowIntensity < 0.2 && camDist < 7500;
      if (dustPoints.visible) {
        dustPoints.position.set(camera.position.x, Math.max(0, camera.position.y - 280), camera.position.z);
        const pos = dustPoints.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) { let x = pos.getX(i) + dt * 45; if (x > 1400) x = -1400; pos.setX(i, x); }
        pos.needsUpdate = true;
      }
    }
  }

  return {
    VALLEY_CENTER_X, VALLEY_CENTER_Z, VALLEY_HALF: PLAYABLE_HALF_X,
    NORTH_MOUNTAIN_Z, SOUTH_RIVER_Z,
    riverCenterZ, riverHalfWidth, squareDistFromCenter,
    isPointBuildable, getTerrainHeight, buildScene, update
  };
})();
