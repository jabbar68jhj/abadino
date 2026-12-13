/* =========================================================
   آبادینو | ماژول مستقل زمین، کوهستان، جنگل، رودخانه و آب‌وهوا (village-terrain.js)
   - حفظ فرم مربعی کوه‌ها با شیب طبیعی رو به پایین در سمت بیرون
   - یکپارچگی کامل رنگ و بافت بیرون محوطه با خاک داخل دشت (بدون دورنگی)
   - رفع کامل سفیدی کنار رودخانه و جلوگیری از Z-fighting در دورنمایی
   ========================================================= */

window.ABADINO_TERRAIN = (() => {
  const VALLEY_CENTER_X = 0;
  const VALLEY_CENTER_Z = 49500;
  const VALLEY_HALF = 50000;
  const TERRAIN_SIZE = 152000;
  const TERRAIN_SEGS = 340;
  const SOUTH_STREAMS_X = [-41000, -29500, -18000, -6500, 6500, 18000, 29500, 41000];

  let terrainMesh = null;
  let waterMesh = null;
  let waterShimmerMesh = null;
  let streamMesh = null;
  let detailPropsGroup = null;
  let firefliesPoints = null;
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

  // پروفیل کوهستان با حفظ فرم مربعی و شیب طبیعی رو به پایین در سمت بیرون
  function mountainBand(dist, riseStart, risePeak, fallStart, fallEnd) {
    const rise = smoothstep(riseStart, risePeak, dist);
    const fall = 1 - smoothstep(fallStart, fallEnd, dist);
    return rise * fall;
  }

  function riverCenterZ(x) {
    const n1 = (noise2D(x * 0.00012, 11.3) - 0.5) * 480;
    const n2 = (noise2D(x * 0.0004, 47.8) - 0.5) * 130;
    return -180 + n1 + n2;
  }

  function riverHalfWidth(x) {
    return 115 + noise2D(x * 0.0003, 5.7) * 52;
  }

  function getSouthStreamFactor(x, z) {
    const southEdgeZ = VALLEY_CENTER_Z + VALLEY_HALF;
    if (z < southEdgeZ - 3500 || z > southEdgeZ + 6000) return 0;
    let best = 0;
    for (let i = 0; i < SOUTH_STREAMS_X.length; i++) {
      const sx = SOUTH_STREAMS_X[i] + Math.sin(z * 0.0006 + i) * 450;
      const dist = Math.abs(x - sx);
      if (dist < 110) {
        const f = 1 - dist / 110;
        if (f > best) best = f;
      }
    }
    return best;
  }

  function squareDistFromCenter(x, z) {
    return Math.max(Math.abs(x - VALLEY_CENTER_X), Math.abs(z - VALLEY_CENTER_Z));
  }

  function isPointBuildable(x, z, habitableHalfSize = 4500) {
    return squareDistFromCenter(x, z) <= habitableHalfSize - 100;
  }

  function getTerrainHeight(x, z, habitableHalfSize = 4500) {
    let h = (fbm(x * 0.0004, z * 0.0004, 4) - 0.5) * 30;
    h += (fbm(x * 0.0016, z * 0.0016, 2) - 0.5) * 7;

    const sqDist = squareDistFromCenter(x, z);
    const flatBlend = 1 - smoothstep(habitableHalfSize * 0.92, habitableHalfSize * 1.22, sqDist);
    h = h * (1 - flatBlend * 0.95) + 2.0 * (flatBlend * 0.95);

    // صاف شدن نرم در بیرونِ خیلی دور تا با زمین بیرونی هم‌سطح باشد
    const outerFlat = smoothstep(VALLEY_HALF + 12000, VALLEY_HALF + 17000, sqDist);
    h = h * (1 - outerFlat);

    const northDist = (VALLEY_CENTER_Z - VALLEY_HALF) - z;
    const southDist = z - (VALLEY_CENTER_Z + VALLEY_HALF);
    const westDist = (VALLEY_CENTER_X - VALLEY_HALF) - x;
    const eastDist = x - (VALLEY_CENTER_X + VALLEY_HALF);

    // فرم مربعی حفظ می‌شود و فقط در بیرون کوه شیب طبیعی به پایین دارد
    let fNorth = mountainBand(northDist, -400, 3400, 7200, 12500);
    let fWest = mountainBand(westDist, -600, 3200, 7000, 12200);
    let fEast = mountainBand(eastDist, -600, 3200, 7000, 12200);

    let mNorth = mountainBand(northDist, 1800, 5600, 7400, 12000);
    let mSouth = mountainBand(southDist, 500, 4800, 7000, 11800);
    let mWest = mountainBand(westDist, 1600, 5400, 7200, 11800);
    let mEast = mountainBand(eastDist, 1600, 5400, 7200, 11800);

    const distFromPassCenter = Math.abs(z - VALLEY_CENTER_Z);
    const passOpening = smoothstep(420, 1100, distFromPassCenter);
    fWest *= passOpening;
    fEast *= passOpening;
    mWest *= passOpening;
    mEast *= passOpening;

    const streamFactor = getSouthStreamFactor(x, z);
    if (streamFactor > 0.01) mSouth *= (1 - streamFactor * 0.65);

    const foothillMask = Math.max(fNorth, fWest, fEast);
    const mountainMask = Math.max(mNorth, mSouth, mWest, mEast);

    if (foothillMask > 0.001) {
      const hillWave = 0.55 + fbm(x * 0.00025, z * 0.00025, 3) * 0.95;
      h += Math.pow(foothillMask, 1.3) * 580 * hillWave;
    }

    if (mountainMask > 0.001) {
      const rangeVar = 0.68 + fbm(x * 0.00014, z * 0.00014, 3) * 1.15;
      const ridge = ridgedNoise(x * 0.00025, z * 0.00025, 4);
      const crag = fbm(x * 0.001, z * 0.001, 3) * 200;
      h += mountainMask * (Math.pow(ridge, 1.32) * 3000 * rangeVar + crag + 260);
    }

    if (streamFactor > 0.2) h -= Math.pow(streamFactor, 1.5) * 12;

    const rw = riverHalfWidth(x);
    const distRiver = Math.abs(z - riverCenterZ(x));
    const bankRimDist = rw + 500;
    const outerBank = rw + 390;
    const innerBed = rw + 120;

    if (distRiver < bankRimDist && distRiver >= outerBank) {
      const rimFactor = 1 - Math.abs((distRiver - (outerBank + bankRimDist) * 0.5) / ((bankRimDist - outerBank) * 0.5));
      h += Math.max(0, rimFactor) * 13;
    }
    if (distRiver < outerBank) {
      const bankBlend = Math.pow(smoothstep(outerBank, innerBed, distRiver), 1.35);
      h = h * (1 - bankBlend) + (-42) * bankBlend;
    }

    return h;
  }

  function freezeStatic(obj) {
    obj.matrixAutoUpdate = false;
    obj.updateMatrix();
  }

  function createPolishedTerrainTextures(THREE, maxAniso) {
    const size = 1024;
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
      cg.lineWidth = 2.4;
      cg.beginPath();
      for (let x = 0; x <= size; x += 24) {
        const wy = y + Math.sin(x * 0.02 + y * 0.03) * 3.0;
        if (x === 0) cg.moveTo(x, wy); else cg.lineTo(x, wy);
      }
      cg.stroke();

      bg.strokeStyle = "rgba(212, 212, 212, 0.24)";
      bg.lineWidth = 2.4;
      bg.beginPath();
      for (let x = 0; x <= size; x += 24) {
        const wy = y + Math.sin(x * 0.02 + y * 0.03) * 3.0;
        if (x === 0) bg.moveTo(x, wy); else bg.lineTo(x, wy);
      }
      bg.stroke();
    }

    for (let i = 0; i < 46000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 1 + Math.random() * 1.7;
      const bright = Math.random() > 0.48;
      cg.fillStyle = bright ? "rgba(255, 249, 232, 0.22)" : "rgba(116, 78, 28, 0.20)";
      cg.fillRect(x, y, r, r);
      bg.fillStyle = bright ? "rgba(240, 240, 240, 0.36)" : "rgba(55, 55, 55, 0.36)";
      bg.fillRect(x, y, r, r);
    }

    for (let i = 0; i < 1500; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const rx = 1.8 + Math.random() * 3.0;
      const ry = 1.2 + Math.random() * 2.1;
      cg.fillStyle = Math.random() > 0.5 ? "rgba(130, 108, 78, 0.30)" : "rgba(178, 156, 120, 0.30)";
      cg.beginPath();
      cg.ellipse(x, y, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
      cg.fill();

      bg.fillStyle = "rgba(246, 246, 246, 0.48)";
      bg.beginPath();
      bg.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      bg.fill();
    }

    const mapTex = new THREE.CanvasTexture(colorCanvas);
    mapTex.wrapS = mapTex.wrapT = THREE.RepeatWrapping;
    mapTex.repeat.set(1400, 1400);
    mapTex.anisotropy = maxAniso;

    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(1400, 1400);
    bumpTex.anisotropy = maxAniso;

    const outerMapTex = new THREE.CanvasTexture(colorCanvas);
    outerMapTex.wrapS = outerMapTex.wrapT = THREE.RepeatWrapping;
    outerMapTex.repeat.set(7400, 7400);
    outerMapTex.anisotropy = maxAniso;

    return { mapTex, bumpTex, outerMapTex };
  }

  // بافت آب بدون حاشیه سفید (لبه‌ها کاملاً شفاف و محو در رنگ خاک ساحل)
  function createWaterFlowTexture(THREE, maxAniso, repeatX = 900) {
    const c = document.createElement("canvas");
    c.width = 1024; c.height = 512;
    const g = c.getContext("2d");

    const grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, "rgba(26, 120, 148, 0.0)");
    grad.addColorStop(0.10, "rgba(26, 132, 162, 0.72)");
    grad.addColorStop(0.28, "rgba(18, 120, 156, 0.90)");
    grad.addColorStop(0.50, "rgba(10, 88, 124, 0.96)");
    grad.addColorStop(0.72, "rgba(18, 120, 156, 0.90)");
    grad.addColorStop(0.90, "rgba(26, 132, 162, 0.72)");
    grad.addColorStop(1.0, "rgba(26, 120, 148, 0.0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 512);

    for (let i = 0; i < 240; i++) {
      const x = Math.random() * 900;
      const y = 70 + Math.random() * 372;
      const len = 60 + Math.random() * 140;
      const w = 1.6 + Math.random() * 3.2;
      g.fillStyle = Math.random() > 0.45 ? "rgba(110, 200, 228, 0.22)" : "rgba(8, 62, 92, 0.18)";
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

  function createWaterShimmerTexture(THREE, maxAniso, repeatX = 640) {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 256;
    const g = c.getContext("2d");
    g.clearRect(0, 0, 512, 256);

    for (let i = 0; i < 160; i++) {
      const x = Math.random() * 460;
      const y = 44 + Math.random() * 168;
      const len = 24 + Math.random() * 64;
      g.strokeStyle = "rgba(190, 236, 250, 0.28)";
      g.lineWidth = 1.5;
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

  function createFoliageTexture(THREE, baseHex, lightHex, darkHex) {
    const size = 256;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");
    g.fillStyle = darkHex;
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < 2000; i++) {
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

  function createRockGeometry(THREE, radius) {
    const geo = new THREE.IcosahedronGeometry(radius, 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n1 = Math.sin(vx * 0.35 + vy * 0.27) * Math.cos(vz * 0.31 - vx * 0.21);
      const n2 = Math.sin(vy * 0.72 + vz * 0.65) * 0.12;
      const scale = 0.85 + n1 * 0.22 + n2;
      const flatY = vy < -radius * 0.35 ? vy * 0.62 : vy * scale;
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

  function buildSouthForestAndStreams(THREE, scene, maxAniso, habitableHalfSize) {
    const southEdgeZ = VALLEY_CENTER_Z + VALLEY_HALF;

    const streamPositions = [];
    const streamUvs = [];
    SOUTH_STREAMS_X.forEach((baseX, sIdx) => {
      const zStart = southEdgeZ - 3500;
      const zEnd = southEdgeZ + 5600;
      const steps = 80;
      for (let i = 0; i < steps; i++) {
        const t1 = i / steps;
        const t2 = (i + 1) / steps;
        const z1 = zStart + (zEnd - zStart) * t1;
        const z2 = zStart + (zEnd - zStart) * t2;
        const x1 = baseX + Math.sin(z1 * 0.0006 + sIdx) * 450;
        const x2 = baseX + Math.sin(z2 * 0.0006 + sIdx) * 450;
        const y1 = getTerrainHeight(x1, z1, habitableHalfSize) + 4.5;
        const y2 = getTerrainHeight(x2, z2, habitableHalfSize) + 4.5;
        const w = 18;
        streamPositions.push(
          x1 - w, y1, z1,  x1 + w, y1, z1,  x2 - w, y2, z2,
          x1 + w, y1, z1,  x2 + w, y2, z2,  x2 - w, y2, z2
        );
        streamUvs.push(0, t1 * 60, 1, t1 * 60, 0, t2 * 60, 1, t1 * 60, 1, t2 * 60, 0, t2 * 60);
      }
    });
    const streamGeo = new THREE.BufferGeometry();
    streamGeo.setAttribute("position", new THREE.Float32BufferAttribute(streamPositions, 3));
    streamGeo.setAttribute("uv", new THREE.Float32BufferAttribute(streamUvs, 2));
    streamGeo.computeVertexNormals();
    const streamTex = createWaterFlowTexture(THREE, maxAniso, 1);
    streamTex.repeat.set(1, 1);
    streamMesh = new THREE.Mesh(
      streamGeo,
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        map: streamTex,
        roughness: 0.12,
        metalness: 0.25,
        transparent: true,
        opacity: 0.94
      })
    );
    freezeStatic(streamMesh);
    scene.add(streamMesh);

    const trunkGeo = new THREE.CylinderGeometry(3.2, 6.8, 38, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.92 });
    const canopyGeo = new THREE.SphereGeometry(28, 10, 8);
    const dummy = new THREE.Object3D();

    const oakCount = 4600;
    const oakLeafMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#377323", "#60a63b", "#1e4213"), roughness: 0.78 });
    const oakTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, oakCount);
    const oakC1 = new THREE.InstancedMesh(canopyGeo, oakLeafMat, oakCount);
    const oakC2 = new THREE.InstancedMesh(canopyGeo, oakLeafMat, oakCount);
    oakTrunks.castShadow = oakC1.castShadow = true;

    for (let i = 0; i < oakCount; i++) {
      const tx = -VALLEY_HALF + 400 + Math.random() * (VALLEY_HALF * 2 - 800);
      const tz = southEdgeZ - 4800 + Math.random() * 5200;
      const ty = getTerrainHeight(tx, tz, habitableHalfSize);
      const sc = 0.85 + Math.random() * 1.45;
      const rot = Math.random() * Math.PI * 2;

      dummy.position.set(tx, ty + 18 * sc, tz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      oakTrunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 48 * sc, tz);
      dummy.scale.set(sc * 1.15, sc * 0.9, sc * 1.08);
      dummy.updateMatrix();
      oakC1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx + Math.cos(rot) * 15 * sc, ty + 39 * sc, tz + Math.sin(rot) * 15 * sc);
      dummy.scale.set(sc * 0.82, sc * 0.72, sc * 0.82);
      dummy.updateMatrix();
      oakC2.setMatrixAt(i, dummy.matrix);
    }
    [oakTrunks, oakC1, oakC2].forEach(m => { m.instanceMatrix.needsUpdate = true; freezeStatic(m); scene.add(m); });

    const cypressCount = 3800;
    const cyLeafMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#285c22", "#43853a", "#143611"), roughness: 0.8 });
    const cyTierGeo = new THREE.SphereGeometry(21, 10, 8);
    const cyTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, cypressCount);
    const cyT1 = new THREE.InstancedMesh(cyTierGeo, cyLeafMat, cypressCount);
    const cyT2 = new THREE.InstancedMesh(cyTierGeo, cyLeafMat, cypressCount);
    cyTrunks.castShadow = cyT1.castShadow = true;

    for (let i = 0; i < cypressCount; i++) {
      const tx = -VALLEY_HALF + 400 + Math.random() * (VALLEY_HALF * 2 - 800);
      const tz = southEdgeZ - 4500 + Math.random() * 4900;
      const ty = getTerrainHeight(tx, tz, habitableHalfSize);
      const sc = 0.9 + Math.random() * 1.45;
      dummy.position.set(tx, ty + 20 * sc, tz);
      dummy.rotation.set(0, Math.random() * 6, 0);
      dummy.scale.set(sc * 0.85, sc * 1.28, sc * 0.85);
      dummy.updateMatrix();
      cyTrunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 46 * sc, tz);
      dummy.scale.set(sc * 1.08, sc * 1.38, sc * 1.08);
      dummy.updateMatrix();
      cyT1.setMatrixAt(i, dummy.matrix);

      dummy.position.set(tx, ty + 75 * sc, tz);
      dummy.scale.set(sc * 0.68, sc * 1.32, sc * 0.68);
      dummy.updateMatrix();
      cyT2.setMatrixAt(i, dummy.matrix);
    }
    [cyTrunks, cyT1, cyT2].forEach(m => { m.instanceMatrix.needsUpdate = true; freezeStatic(m); scene.add(m); });

    const undergrowthCount = 3600;
    const undergrowthGeo = new THREE.SphereGeometry(13, 8, 6);
    const undergrowthMat = new THREE.MeshStandardMaterial({ map: createFoliageTexture(THREE, "#2f6b24", "#54993a", "#193d12"), roughness: 0.85 });
    const undergrowth = new THREE.InstancedMesh(undergrowthGeo, undergrowthMat, undergrowthCount);
    for (let i = 0; i < undergrowthCount; i++) {
      const ux = -VALLEY_HALF + 500 + Math.random() * (VALLEY_HALF * 2 - 1000);
      const uz = southEdgeZ - 4700 + Math.random() * 5000;
      const uy = getTerrainHeight(ux, uz, habitableHalfSize);
      const sc = 0.7 + Math.random() * 1.4;
      dummy.position.set(ux, uy + 6 * sc, uz);
      dummy.rotation.set(0, Math.random() * 6, 0);
      dummy.scale.set(sc * 1.3, sc * 0.65, sc * 1.2);
      dummy.updateMatrix();
      undergrowth.setMatrixAt(i, dummy.matrix);
    }
    undergrowth.instanceMatrix.needsUpdate = true;
    freezeStatic(undergrowth);
    scene.add(undergrowth);

    const shrineX = -4800;
    const shrineZ = southEdgeZ - 1100;
    const shrineGrp = new THREE.Group();
    shrineGrp.position.set(shrineX, getTerrainHeight(shrineX, shrineZ, habitableHalfSize), shrineZ);
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x5c5751, roughness: 0.88 });
    const runeMat = new THREE.MeshBasicMaterial({ color: 0x2dd4bf });
    const baseStone = new THREE.Mesh(new THREE.CylinderGeometry(36, 44, 10, 12), stoneMat);
    baseStone.position.y = 5;
    shrineGrp.add(baseStone);
    for (let p = 0; p < 5; p++) {
      const ang = (p / 5) * Math.PI * 2;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.0, 34 + (p % 2) * 10, 10), stoneMat);
      pillar.position.set(Math.cos(ang) * 26, 20, Math.sin(ang) * 26);
      pillar.rotation.z = (p - 2) * 0.06;
      shrineGrp.add(pillar);
    }
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(9, 0), runeMat);
    crystal.position.y = 28;
    shrineGrp.add(crystal);
    freezeStatic(shrineGrp);
    scene.add(shrineGrp);

    const ffGeo = new THREE.BufferGeometry();
    const ffCount = 650;
    const ffPos = new Float32Array(ffCount * 3);
    for (let i = 0; i < ffCount; i++) {
      const fx = -VALLEY_HALF + 1200 + Math.random() * (VALLEY_HALF * 2 - 2400);
      const fz = southEdgeZ - 4200 + Math.random() * 4400;
      ffPos[i * 3] = fx;
      ffPos[i * 3 + 1] = getTerrainHeight(fx, fz, habitableHalfSize) + 14 + Math.random() * 60;
      ffPos[i * 3 + 2] = fz;
    }
    ffGeo.setAttribute("position", new THREE.BufferAttribute(ffPos, 3));
    firefliesPoints = new THREE.Points(
      ffGeo,
      new THREE.PointsMaterial({
        map: createSoftDotTexture(THREE, "rgba(254, 240, 138, 1)"),
        size: 18,
        transparent: true,
        opacity: 0.9,
        depthWrite: false
      })
    );
    scene.add(firefliesPoints);
  }

  function buildDesertDetails(THREE, scene, habitableHalfSize) {
    detailPropsGroup = new THREE.Group();
    const dummy = new THREE.Object3D();

    const scrubCount = 4200;
    const bushes = new THREE.InstancedMesh(new THREE.SphereGeometry(4.2, 8, 6), new THREE.MeshStandardMaterial({ color: 0x877442, roughness: 0.94 }), scrubCount);
    const thorns = new THREE.InstancedMesh(new THREE.ConeGeometry(1.6, 8.5, 6), new THREE.MeshStandardMaterial({ color: 0x6b5c33, roughness: 0.94 }), scrubCount);
    let placed = 0;
    for (let i = 0; i < scrubCount * 2 && placed < scrubCount; i++) {
      const bx = (Math.random() - 0.5) * (VALLEY_HALF * 1.94);
      const bz = 500 + Math.random() * (VALLEY_HALF * 1.88);
      if (squareDistFromCenter(bx, bz) < habitableHalfSize + 150) continue;
      const by = getTerrainHeight(bx, bz, habitableHalfSize);
      const sc = 0.7 + Math.random() * 1.3;
      dummy.position.set(bx, by + 1.8 * sc, bz);
      dummy.rotation.set(0, Math.random() * 6, 0);
      dummy.scale.set(sc * 1.25, sc * 0.65, sc);
      dummy.updateMatrix();
      bushes.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(bx + 2.4, by + 3.2 * sc, bz - 1.4);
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

    const reedCoords = [];
    for (let x = -VALLEY_HALF + 600; x <= VALLEY_HALF - 600; x += 140) {
      const rz = riverCenterZ(x);
      const rw = riverHalfWidth(x);
      [-1, 1].forEach(side => {
        if (Math.random() < 0.35) return;
        const rx = x + (Math.random() - 0.5) * 45;
        const rzPos = rz + side * (rw + 75 + Math.random() * 35);
        const ry = getTerrainHeight(rx, rzPos, habitableHalfSize);
        if (ry > -8 && ry < 22) reedCoords.push({ rx, ry, rz: rzPos, sc: 0.9 + Math.random() * 0.9 });
      });
    }
    if (reedCoords.length > 0) {
      const reedGeo = new THREE.CylinderGeometry(0.55, 0.9, 20, 6);
      const reedMat = new THREE.MeshStandardMaterial({ color: 0x587d30, roughness: 0.86 });
      const reeds = new THREE.InstancedMesh(reedGeo, reedMat, reedCoords.length);
      reedCoords.forEach((r, idx) => {
        dummy.position.set(r.rx, r.ry + 9 * r.sc, r.rz);
        dummy.rotation.set((Math.random() - 0.5) * 0.22, Math.random() * 6, (Math.random() - 0.5) * 0.22);
        dummy.scale.set(r.sc, r.sc, r.sc);
        dummy.updateMatrix();
        reeds.setMatrixAt(idx, dummy.matrix);
      });
      reeds.instanceMatrix.needsUpdate = true;
      freezeStatic(reeds);
      detailPropsGroup.add(reeds);
    }

    const rockCount = 1700;
    const rockGeo = createRockGeometry(THREE, 14);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x857562, roughness: 0.92, flatShading: true });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    let rPlaced = 0;
    for (let i = 0; i < rockCount * 2 && rPlaced < rockCount; i++) {
      const rx = (Math.random() - 0.5) * 100000;
      const rz = (i % 3 === 0)
        ? (-1100 - Math.random() * 5500)
        : (800 + Math.random() * 97000);
      if (squareDistFromCenter(rx, rz) < habitableHalfSize + 250) continue;
      const ry = getTerrainHeight(rx, rz, habitableHalfSize);
      const sc = 0.8 + Math.random() * 2.4;
      dummy.position.set(rx, ry + sc * 2.2, rz);
      dummy.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * 6, (Math.random() - 0.5) * 0.4);
      dummy.scale.set(sc * (1.1 + Math.random() * 0.4), sc * (0.65 + Math.random() * 0.35), sc);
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
    const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 4);
    const { mapTex, bumpTex, outerMapTex } = createPolishedTerrainTextures(THREE, maxAniso);

    // زمین بیرونی کاملاً هم‌رنگ و هم‌بافت خاک داخل محیط + قرارگیری در عمق امن (بدون پرپر زدن)
    const outerGroundGeo = new THREE.PlaneGeometry(800000, 800000);
    outerGroundGeo.rotateX(-Math.PI * 0.5);
    const outerGround = new THREE.Mesh(
      outerGroundGeo,
      new THREE.MeshStandardMaterial({
        color: 0xd4aa60,
        map: outerMapTex,
        roughness: 0.9,
        metalness: 0.03,
        polygonOffset: true,
        polygonOffsetFactor: 4,
        polygonOffsetUnits: 4
      })
    );
    outerGround.position.set(VALLEY_CENTER_X, -95, VALLEY_CENTER_Z);
    freezeStatic(outerGround);
    scene.add(outerGround);

    const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGS, TERRAIN_SEGS);
    geo.rotateX(-Math.PI * 0.5);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const cHabitableLightSand = new THREE.Color(0xf2d594);
    const cHabitableWarmDirt = new THREE.Color(0xe6c47c);
    const cDesert = new THREE.Color(0xdfb86e);
    const cDesertWild = new THREE.Color(0xc6964c);
    const cOuterUnified = new THREE.Color(0xd4aa60);
    const cFoothill = new THREE.Color(0xb58d58);
    const cMountainRock = new THREE.Color(0x78624f);
    const cMountainGreen = new THREE.Color(0x4a7a2e);
    const cLushRiverGreen = new THREE.Color(0x4f9130);
    const cForestFloor = new THREE.Color(0x3a6b22);
    const cPeakSnow = new THREE.Color(0xd9d2c5);
    const cWetSand = new THREE.Color(0x8a6a3c);
    const cRiverBankEdge = new THREE.Color(0xb08a52);
    const cPassDirt = new THREE.Color(0xc79d5e);
    const tmpCol = new THREE.Color();

    const southEdgeZ = VALLEY_CENTER_Z + VALLEY_HALF;

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + VALLEY_CENTER_X;
      const wz = pos.getZ(i) + VALLEY_CENTER_Z;
      const y = getTerrainHeight(wx, wz, habitableHalfSize);
      pos.setY(i, y);

      const rw = riverHalfWidth(wx);
      const distRiver = Math.abs(wz - riverCenterZ(wx));
      const inPassX = Math.abs(wx) > VALLEY_HALF - 500;
      const inPassZ = Math.abs(wz - VALLEY_CENTER_Z) < 550;
      const organicNoise = fbm(wx * 0.0005, wz * 0.0005, 3);
      const streamFactor = getSouthStreamFactor(wx, wz);
      const sqDist = squareDistFromCenter(wx, wz);

      const forestEdgeWave = southEdgeZ - 4900 + (organicNoise - 0.5) * 1600;
      const inSouthForest = wz > forestEdgeWave && wz < southEdgeZ + 1000 && Math.abs(wx) < VALLEY_HALF + 600;

      if (distRiver < rw + 80 || streamFactor > 0.4) {
        tmpCol.copy(cWetSand);
      } else if (distRiver < rw + 480) {
        const edgeBlend = smoothstep(rw + 480, rw + 80, distRiver);
        tmpCol.copy(cDesert).lerp(cRiverBankEdge, edgeBlend);
      } else if (distRiver < rw + 860 + (organicNoise - 0.5) * 320 && y < 220) {
        const greenReach = rw + 860 + (organicNoise - 0.5) * 320;
        const gBlend = smoothstep(greenReach, rw + 480, distRiver) * (0.55 + organicNoise * 0.5);
        tmpCol.copy(y > 32 ? cFoothill : cDesert).lerp(cLushRiverGreen, Math.min(0.9, gBlend));
      } else if (inSouthForest && y < 320) {
        const fBlend = smoothstep(forestEdgeWave, forestEdgeWave + 1400, wz) * (0.65 + organicNoise * 0.45);
        tmpCol.copy(cDesert).lerp(cForestFloor, Math.min(0.9, fBlend));
      } else if (y > 950) {
        tmpCol.copy(cMountainRock).lerp(cPeakSnow, Math.min(1, (y - 950) / 1500));
        if (y < 1800 && organicNoise > 0.52) tmpCol.lerp(cMountainGreen, Math.min(0.6, (organicNoise - 0.52) * 2.4));
      } else if (y > 38) {
        const slopeT = Math.min(1, (y - 38) / 912);
        tmpCol.copy(cFoothill).lerp(cMountainRock, slopeT);
        if (organicNoise > 0.44) tmpCol.lerp(cMountainGreen, Math.min(0.76, (organicNoise - 0.44) * 2.5));
      } else if (inPassX && inPassZ) {
        tmpCol.copy(cPassDirt);
      } else if (sqDist < habitableHalfSize * 1.04) {
        const hBlend = 1 - smoothstep(habitableHalfSize * 0.94, habitableHalfSize * 1.04, sqDist);
        const dirtMix = fbm(wx * 0.0008, wz * 0.0008, 2) * 0.35;
        tmpCol.copy(cHabitableLightSand).lerp(cHabitableWarmDirt, dirtMix);
        tmpCol.lerp(cDesert, 1 - hBlend);
      } else {
        const n = fbm(wx * 0.00045, wz * 0.00045, 2);
        tmpCol.copy(cDesert).lerp(cDesertWild, n * 0.72);
        // محو شدن یکدست به رنگ زمین بیرونی در پشت کوه‌ها
        const outerEdgeBlend = smoothstep(VALLEY_HALF + 12000, VALLEY_HALF + 19000, sqDist);
        tmpCol.lerp(cOuterUnified, outerEdgeBlend);
      }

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
        bumpScale: 2.5,
        roughness: 0.9,
        metalness: 0.03
      })
    );
    terrainMesh.position.set(VALLEY_CENTER_X, 0, VALLEY_CENTER_Z);
    terrainMesh.receiveShadow = true;
    freezeStatic(terrainMesh);
    scene.add(terrainMesh);

    const waterGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, 2, 460, 2);
    waterGeo.rotateX(-Math.PI * 0.5);
    const wPos = waterGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const wx = wPos.getX(i) + VALLEY_CENTER_X;
      const rw = riverHalfWidth(wx);
      const band = Math.sign(wPos.getZ(i));
      wPos.setZ(i, riverCenterZ(wx) + band * (rw + 55));
      wPos.setY(i, -4.5);
    }
    waterGeo.computeVertexNormals();
    waterMesh = new THREE.Mesh(
      waterGeo,
      new THREE.MeshStandardMaterial({
        color: 0x2496b8,
        map: createWaterFlowTexture(THREE, maxAniso, 900),
        roughness: 0.14,
        metalness: 0.22,
        transparent: true,
        opacity: 0.88,
        depthWrite: false
      })
    );
    waterMesh.receiveShadow = true;
    freezeStatic(waterMesh);
    scene.add(waterMesh);

    waterShimmerMesh = new THREE.Mesh(
      waterGeo,
      new THREE.MeshBasicMaterial({
        map: createWaterShimmerTexture(THREE, maxAniso, 640),
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2
      })
    );
    waterShimmerMesh.position.y = 1.2;
    freezeStatic(waterShimmerMesh);
    scene.add(waterShimmerMesh);

    buildSouthForestAndStreams(THREE, scene, maxAniso, habitableHalfSize);
    buildDesertDetails(THREE, scene, habitableHalfSize);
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
    if (firefliesPoints) firefliesPoints.position.y = Math.sin(nowSec * 1.8) * 4.0;

    if (waterMesh && waterMesh.material && waterMesh.material.map) {
      waterMesh.material.map.offset.x -= dt * 0.58;
    }
    if (waterShimmerMesh && waterShimmerMesh.material && waterShimmerMesh.material.map) {
      waterShimmerMesh.material.map.offset.x -= dt * 0.92;
      waterShimmerMesh.material.map.offset.y = Math.sin(nowSec * 0.8) * 0.03;
    }
    if (streamMesh && streamMesh.material && streamMesh.material.map) {
      streamMesh.material.map.offset.y += dt * 0.85;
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

    const skyDay = new THREE.Color(0xd4aa60);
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

    const overcastDim = 1 - overcastFactor * 0.32;
    const sunOffsetDist = Math.min(28000, Math.max(4500, camDist * 1.8));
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
    VALLEY_HALF,
    riverCenterZ,
    riverHalfWidth,
    squareDistFromCenter,
    isPointBuildable,
    getTerrainHeight,
    buildScene,
    update
  };
})();
