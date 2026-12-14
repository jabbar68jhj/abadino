/* =========================================================
   آبادینو | ماژول زمین با نقشه تصویری باکیفیت (terrain-map.png)
   ========================================================= */

window.ABADINO_TERRAIN = (() => {
  const VALLEY_CENTER_X = 0;
  const VALLEY_CENTER_Z = 0;
  const NORTH_MOUNTAIN_Z = -58000;
  const SOUTH_RIVER_Z = 53400;
  const PLAYABLE_HALF_X = 50000;

  const TERRAIN_SIZE = 200000;
  const TERRAIN_SEGS = 220;

  let terrainMesh = null;
  let detailOverlayMesh = null;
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
    return SOUTH_RIVER_Z + Math.sin(x * 0.00006) * 420;
  }

  function riverHalfWidth(x) {
    return 1900 + Math.sin(x * 0.00009) * 260;
  }

  function squareDistFromCenter(x, z) {
    return Math.max(Math.abs(x - VALLEY_CENTER_X), Math.abs(z - VALLEY_CENTER_Z));
  }

  function isPointBuildable(x, z) {
    return x >= -PLAYABLE_HALF_X + 500 && x <= PLAYABLE_HALF_X - 500 && z >= -42000 && z <= 46000;
  }

  function getTerrainHeight(x, z) {
    let h = (fbm(x * 0.0003, z * 0.0003, 3) - 0.5) * 14;

    const roadF = getRoadFactor(x, z);
    if (roadF > 0.001) {
      h = h * (1 - roadF * 0.95);
    }

    const dzMtn = Math.abs(z - NORTH_MOUNTAIN_Z);
    if (dzMtn < 12500) {
      const mtnMask = 1 - smoothstep(1500, 12500, dzMtn);
      const ridge = ridgedNoise(x * 0.00026, z * 0.00026, 3);
      h += Math.pow(mtnMask, 1.35) * (1200 + ridge * 2400);
    }

    const rz = riverCenterZ(x);
    const rw = riverHalfWidth(x);
    const distRiver = Math.abs(z - rz);
    if (distRiver < rw + 600) {
      const dropT = smoothstep(rw + 600, rw - 400, distRiver);
      h = h * (1 - dropT) + (-14) * dropT;
    }

    return h;
  }

  function freezeStatic(obj) {
    obj.matrixAutoUpdate = false;
    obj.updateMatrix();
  }

  function createCloseZoomDetailTexture(THREE, maxAniso) {
    const size = 512;
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d");

    g.clearRect(0, 0, size, size);

    for (let i = 0; i < 4200; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const rx = 1.2 + Math.random() * 2.4;
      const ry = 0.9 + Math.random() * 1.6;
      const bright = Math.random() > 0.48;
      g.fillStyle = bright ? "rgba(255, 250, 225, 0.24)" : "rgba(68, 56, 26, 0.24)";
      g.beginPath();
      g.ellipse(x, y, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(520, 440);
    tex.anisotropy = maxAniso;
    return tex;
  }

  function createWaterShimmerTexture(THREE, maxAniso, repeatX = 85) {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 256;
    const g = c.getContext("2d");
    g.clearRect(0, 0, 512, 256);

    for (let i = 0; i < 150; i++) {
      const x = Math.random() * 460;
      const y = 36 + Math.random() * 184;
      const len = 30 + Math.random() * 75;
      g.strokeStyle = "rgba(225, 250, 255, 0.42)";
      g.lineWidth = 1.7;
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

  function buildLightDetails(THREE, scene) {
    detailPropsGroup = new THREE.Group();
    const dummy = new THREE.Object3D();

    const rockCount = 180;
    const rockGeo = new THREE.IcosahedronGeometry(12, 1);
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x8f8572, roughness: 0.9, flatShading: true });
    const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
    let rPlaced = 0;
    for (let i = 0; i < rockCount * 2 && rPlaced < rockCount; i++) {
      const rx = (Math.random() - 0.5) * 92000;
      const rz = -38000 + Math.random() * 82000;
      if (getRoadFactor(rx, rz) > 0.05) continue;
      const ry = getTerrainHeight(rx, rz);
      const sc = 0.65 + Math.random() * 1.4;
      dummy.position.set(rx, ry + sc * 2.0, rz);
      dummy.rotation.set(Math.random(), Math.random() * 6, Math.random());
      dummy.scale.set(sc * 1.3, sc * 0.58, sc);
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
    const rainCount = 1500;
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

    const dustCount = 200;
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
        map: createSoftDotTexture(THREE, "rgba(255, 244, 196, 0.78)"),
        size: 10,
        transparent: true,
        opacity: 0.4,
        depthWrite: false
      })
    );
    scene.add(dustPoints);
  }

  function isRealDayNightEnabled() {
    try {
      const s = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null");
      return !!(s && s.realDayNight);
    } catch (e) {
      return false;
    }
  }

  function buildScene(THREE, scene, renderer) {
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 4);

    const loader = new THREE.TextureLoader();
    const ver = window.__ABADINO_VER || Date.now();
    const terrainMapTex = loader.load("terrain-map.png?t=" + ver);
    terrainMapTex.wrapS = THREE.MirroredRepeatWrapping;
    terrainMapTex.wrapT = THREE.ClampToEdgeWrapping;
    terrainMapTex.repeat.set(2, 1);
    terrainMapTex.anisotropy = maxAniso;

    const infiniteGroundGeo = new THREE.PlaneGeometry(1800000, 1800000);
    infiniteGroundGeo.rotateX(-Math.PI * 0.5);
    const infiniteGround = new THREE.Mesh(
      infiniteGroundGeo,
      new THREE.MeshStandardMaterial({
        color: 0x8f9648,
        roughness: 0.95,
        metalness: 0.0,
        polygonOffset: true,
        polygonOffsetFactor: 4,
        polygonOffsetUnits: 4
      })
    );
    infiniteGround.position.set(VALLEY_CENTER_X, -28, VALLEY_CENTER_Z);
    freezeStatic(infiniteGround);
    scene.add(infiniteGround);

    const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGS, TERRAIN_SEGS);
    geo.rotateX(-Math.PI * 0.5);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + VALLEY_CENTER_X;
      const wz = pos.getZ(i) + VALLEY_CENTER_Z;
      pos.setY(i, getTerrainHeight(wx, wz));
    }
    geo.computeVertexNormals();

    terrainMesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: terrainMapTex,
        roughness: 0.92,
        metalness: 0.0
      })
    );
    terrainMesh.position.set(VALLEY_CENTER_X, 0, VALLEY_CENTER_Z);
    terrainMesh.receiveShadow = true;
    freezeStatic(terrainMesh);
    scene.add(terrainMesh);

    const detailGeo = new THREE.PlaneGeometry(108000, 92000, 48, 48);
    detailGeo.rotateX(-Math.PI * 0.5);
    const dPos = detailGeo.attributes.position;
    for (let i = 0; i < dPos.count; i++) {
      const wx = dPos.getX(i) + VALLEY_CENTER_X;
      const wz = dPos.getZ(i) + VALLEY_CENTER_Z;
      dPos.setY(i, getTerrainHeight(wx, wz) + 0.15);
    }
    detailGeo.computeVertexNormals();

    detailOverlayMesh = new THREE.Mesh(
      detailGeo,
      new THREE.MeshBasicMaterial({
        map: createCloseZoomDetailTexture(THREE, maxAniso),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1
      })
    );
    detailOverlayMesh.visible = false;
    freezeStatic(detailOverlayMesh);
    scene.add(detailOverlayMesh);

    const waterGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, 2, 240, 2);
    waterGeo.rotateX(-Math.PI * 0.5);
    const wPos = waterGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const wx = wPos.getX(i) + VALLEY_CENTER_X;
      const rw = riverHalfWidth(wx);
      const band = Math.sign(wPos.getZ(i));
      wPos.setZ(i, riverCenterZ(wx) + band * (rw * 0.85));
      wPos.setY(i, -6.0);
    }
    waterGeo.computeVertexNormals();

    waterShimmerMesh = new THREE.Mesh(
      waterGeo,
      new THREE.MeshBasicMaterial({
        map: createWaterShimmerTexture(THREE, maxAniso, 85),
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2
      })
    );
    freezeStatic(waterShimmerMesh);
    scene.add(waterShimmerMesh);

    buildLightDetails(THREE, scene);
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

    if (detailPropsGroup) detailPropsGroup.visible = camDist < 24000;

    if (detailOverlayMesh) {
      if (camDist < 14000) {
        detailOverlayMesh.visible = true;
        const zoomT = 1 - Math.min(1, Math.max(0, (camDist - 800) / 13200));
        detailOverlayMesh.material.opacity = zoomT * 0.55;
      } else {
        detailOverlayMesh.visible = false;
      }
    }

    if (waterShimmerMesh && waterShimmerMesh.material && waterShimmerMesh.material.map) {
      waterShimmerMesh.material.map.offset.x -= dt * 0.42;
      waterShimmerMesh.material.map.offset.y = Math.sin(nowSec * 0.8) * 0.02;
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

    const targetOvercast = weatherState === 0 ? 0.0 : (weatherState === 1 ? 0.65 : 0.85);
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

    const useRealClock = isRealDayNightEnabled();
    let isNight = false;
    let dayFactor = 1.0;
    let twilight = 0.0;
    let dayAngle = Math.PI * 0.5;

    if (useRealClock) {
      const now = new Date();
      const hour = now.getHours() + now.getMinutes() / 60;
      dayAngle = ((hour - 6) / 12) * Math.PI;
      const sunElev = Math.sin(dayAngle);
      isNight = sunElev <= 0;
      dayFactor = Math.max(0, sunElev);
      twilight = Math.max(0, 1 - Math.abs(sunElev) * 5.0);
    }

    const skyDay = new THREE.Color(0xa6c478);
    const skyDusk = new THREE.Color(0xc27a56);
    const skyNight = new THREE.Color(0x1f2d45);
    const skyOvercast = new THREE.Color(0x6d7885);

    const skyCol = new THREE.Color();
    if (isNight) {
      skyCol.copy(skyNight).lerp(skyDusk, twilight * 0.35);
      skyCol.lerp(skyOvercast, overcastFactor * 0.25);
    } else {
      skyCol.copy(skyDusk).lerp(skyDay, Math.min(1, dayFactor * 2.2));
      skyCol.lerp(skyOvercast, overcastFactor * 0.45);
    }
    if (lightningFlash > 0.05) {
      skyCol.lerp(new THREE.Color(0xdbeafe), lightningFlash * 0.45);
    }
    scene.background.copy(skyCol);
    if (scene.fog) scene.fog.color.copy(skyCol);

    const overcastDim = 1 - overcastFactor * 0.28;
    const sunOffsetDist = Math.min(32000, Math.max(4500, camDist * 1.8));
    if (isNight) {
      sunLight.color.setHex(0x9ec5f8);
      sunLight.intensity = 0.65 * overcastDim;
      sunLight.position.set(targetX - sunOffsetDist * 0.55, currentLookY + sunOffsetDist * 0.75, targetZ + sunOffsetDist * 0.35);
      hemiLight.color.setHex(0x8aa8d6);
      hemiLight.groundColor.setHex(0x3a4659);
      hemiLight.intensity = 0.70 * overcastDim;
    } else {
      sunLight.color.setHex(0xfff9eb);
      sunLight.intensity = Math.max(0.95, (0.95 + dayFactor * 0.35) * overcastDim);
      const sx = targetX + Math.cos(dayAngle) * sunOffsetDist;
      const sy = currentLookY + Math.max(1200, Math.sin(dayAngle) * sunOffsetDist);
      const sz = targetZ + sunOffsetDist * 0.32;
      sunLight.position.set(sx, sy, sz);
      hemiLight.color.setHex(0xffffff);
      hemiLight.groundColor.setHex(0x9a9468);
      hemiLight.intensity = (0.72 + dayFactor * 0.24) * overcastDim;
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
