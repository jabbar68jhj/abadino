/* =========================================================
   آبادینو | موتور سه‌بعدی واقع‌گرایانه WebGL (Three.js) — village.js
   نویز واقعی کوه و رود غیرتکراری، آب روان، بافت 1024 با Bump Map،
   پر بودن کامل کادر عمودی در دورنمایی شدید و فاصله واقعی همسایه‌ها
   ========================================================= */

window.ABADINO_VILLAGE = (() => {
  let api = null;
  let playerData = null;
  let allAbadis = [];
  let canvas = null;
  let animId = null;

  let THREE_LIB = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let terrainMesh = null;
  let outerSkirtMesh = null;
  let waterMesh = null;
  let waterOrigZ = null;
  let neighborGroups = [];
  let raycaster = null;
  let isSceneBuilt = false;

  let terrainCenterX = 0;
  let terrainCenterZ = 0;
  const TERRAIN_SIZE = 7200;
  const TERRAIN_SEGS = 136;
  const WATER_SEGS_X = 160;
  const KM_TO_UNITS = 20;

  // دوربین: زوم نزدیک (42) تا دورنمایی خیلی باز (8500)
  let targetX = 0;
  let targetZ = 20;
  let camDist = 360;
  let targetCamDist = 360;
  const NORTH_LIMIT_Z = -140;

  let isDragging = false;
  let dragMoved = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let pinchStartDist = 0;
  let pinchStartCamDist = 360;

  // لایه ابرهای گذار روی صفحه قبلی
  let cloudCanvas = null;
  let cloudCtx = null;
  let cloudActive = false;
  let cloudPhase = "in";
  let cloudProgress = 0;
  let cloudPuffs = [];
  let onCloudsCoveredCallback = null;

  // ---- توابع نویز واقعی (Value Noise + fBm + Ridged) برای طبیعت غیرتکراری ----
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
    let val = 0;
    let amp = 0.5;
    let freq = 1;
    for (let i = 0; i < octaves; i++) {
      val += amp * noise2D(x * freq, y * freq);
      freq *= 2.07;
      amp *= 0.48;
    }
    return val;
  }

  function ridgedNoise(x, y, octaves = 4) {
    let val = 0;
    let amp = 0.55;
    let freq = 1;
    for (let i = 0; i < octaves; i++) {
      const n = noise2D(x * freq, y * freq) * 2 - 1;
      val += amp * (1 - Math.abs(n));
      freq *= 2.13;
      amp *= 0.46;
    }
    return val;
  }

  // مسیر غیرتکراری رودخانه (با حرکت به چپ و راست، پیچ‌وخم و پهنا عوض می‌شود)
  function riverCenterZ(x) {
    const n1 = (noise2D(x * 0.00095, 11.3) - 0.5) * 260;
    const n2 = (noise2D(x * 0.0027, 47.8) - 0.5) * 95;
    const n3 = (noise2D(x * 0.0061, 93.2) - 0.5) * 32;
    return 65 + n1 + n2 + n3;
  }

  function riverHalfWidth(x) {
    return 24 + noise2D(x * 0.0018, 5.7) * 16;
  }

  // ارتفاع زمین با کوه‌های کاملاً متفاوت و غیرتکراری در طول محور X
  function getTerrainHeight(x, z) {
    // تپه‌ماهورها و ناهمواری‌های طبیعی دشت کویری
    const dune = (fbm(x * 0.0022, z * 0.0022, 3) - 0.5) * 10;
    let h = dune;

    // رشته‌کوه‌های واقعی و متنوع در شمال (z منفی)
    if (z < -160) {
      const distNorth = -160 - z;
      const mask = Math.min(1, distNorth / 420);
      const smoothMask = mask * mask * (3 - 2 * mask);

      // تنوع ارتفاعی در طول X تا کوه‌ها شبیه هم نباشند
      const rangeVar = 0.55 + fbm(x * 0.00075, 2.4, 3) * 1.15;
      const ridge = ridgedNoise(x * 0.00165, z * 0.00165, 4);
      const crag = fbm(x * 0.0065, z * 0.0065, 3) * 36;

      h += smoothMask * (Math.pow(ridge, 1.45) * 260 * rangeVar + crag + 18);
    }

    // گود شدن بستر رودخانه با پهنای متغیر
    const rw = riverHalfWidth(x);
    const distRiver = Math.abs(z - riverCenterZ(x));
    if (distRiver < rw + 14) {
      const t = 1 - distRiver / (rw + 14);
      h -= Math.pow(t, 1.7) * 15;
    }

    return h;
  }

  function loadThreeJS() {
    return new Promise((resolve, reject) => {
      if (window.THREE) return resolve(window.THREE);
      const s = document.createElement("script");
      s.src = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js";
      s.onload = () => resolve(window.THREE);
      s.onerror = () => reject(new Error("Three.js load failed"));
      document.head.appendChild(s);
    });
  }

  // بافت باکیفیت 1024×1024 شن کویری + Bump Map برای وضوح بالا در زوم نزدیک
  function createHighResDesertTextures(THREE, maxAniso) {
    const size = 1024;
    const colorCanvas = document.createElement("canvas");
    colorCanvas.width = colorCanvas.height = size;
    const cg = colorCanvas.getContext("2d");

    const bumpCanvas = document.createElement("canvas");
    bumpCanvas.width = bumpCanvas.height = size;
    const bg = bumpCanvas.getContext("2d");

    cg.fillStyle = "#e3c588";
    cg.fillRect(0, 0, size, size);
    bg.fillStyle = "#808080";
    bg.fillRect(0, 0, size, size);

    // موج‌های ریز شن کویر
    for (let y = 0; y < size; y += 12) {
      const alpha = 0.04 + (y % 24 === 0 ? 0.04 : 0);
      cg.strokeStyle = `rgba(165, 120, 52, ${alpha})`;
      cg.lineWidth = 4;
      cg.beginPath();
      for (let x = 0; x <= size; x += 32) {
        const wy = y + Math.sin(x * 0.018 + y * 0.03) * 4;
        if (x === 0) cg.moveTo(x, wy); else cg.lineTo(x, wy);
      }
      cg.stroke();

      bg.strokeStyle = "rgba(210, 210, 210, 0.22)";
      bg.lineWidth = 4;
      bg.beginPath();
      for (let x = 0; x <= size; x += 32) {
        const wy = y + Math.sin(x * 0.018 + y * 0.03) * 4;
        if (x === 0) bg.moveTo(x, wy); else bg.lineTo(x, wy);
      }
      bg.stroke();
    }

    // دانه‌های ریز خاک و سنگ‌ریزه‌های کویری برای وضوح در زوم نزدیک
    for (let i = 0; i < 24000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const r = 1 + Math.random() * 2.2;
      const bright = Math.random() > 0.48;
      cg.fillStyle = bright ? "rgba(255, 246, 222, 0.22)" : "rgba(130, 88, 34, 0.22)";
      cg.fillRect(x, y, r, r);

      bg.fillStyle = bright ? "rgba(235, 235, 235, 0.35)" : "rgba(60, 60, 60, 0.35)";
      bg.fillRect(x, y, r, r);
    }

    const mapTex = new THREE.CanvasTexture(colorCanvas);
    mapTex.wrapS = mapTex.wrapT = THREE.RepeatWrapping;
    mapTex.repeat.set(64, 64);
    mapTex.anisotropy = maxAniso;

    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(64, 64);
    bumpTex.anisotropy = maxAniso;

    return { mapTex, bumpTex };
  }

  // بافت آب روان و شفاف رودخانه با خطوط جریان و درخشش
  function createWaterFlowTexture(THREE, maxAniso) {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 256;
    const g = c.getContext("2d");

    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, "#1c89a6");
    grad.addColorStop(0.5, "#0e6480");
    grad.addColorStop(1, "#1c89a6");
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 256);

    // خطوط جریان و کف‌آب
    for (let i = 0; i < 120; i++) {
      const x = Math.random() * 470;
      const y = Math.random() * 250;
      const len = 26 + Math.random() * 58;
      g.fillStyle = Math.random() > 0.35 ? "rgba(186, 238, 255, 0.38)" : "rgba(255, 255, 255, 0.28)";
      g.fillRect(x, y, len, 2.6);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(56, 1.4);
    tex.anisotropy = maxAniso;
    return tex;
  }

  function createLabelSprite(THREE, title, subtitle) {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 144;
    const g = c.getContext("2d");
    g.fillStyle = "rgba(15, 18, 25, 0.88)";
    g.strokeStyle = "#f5b942";
    g.lineWidth = 5;
    g.beginPath();
    g.roundRect(12, 12, 488, 120, 28);
    g.fill();
    g.stroke();

    g.fillStyle = "#fff6c4";
    g.font = "bold 40px Vazirmatn, Tahoma, sans-serif";
    g.textAlign = "center";
    g.fillText(title, 256, 68);

    g.fillStyle = "#5eead4";
    g.font = "600 28px Vazirmatn, Tahoma, sans-serif";
    g.fillText(subtitle, 256, 112);

    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(145, 42, 1);
    return sp;
  }

  function updateInfiniteTerrain(cx, cz) {
    if (!terrainMesh || !waterMesh || !THREE_LIB) return;
    terrainCenterX = cx;
    terrainCenterZ = cz;
    terrainMesh.position.set(cx, 0, cz);
    waterMesh.position.set(cx, 0, cz);
    if (outerSkirtMesh) outerSkirtMesh.position.set(cx, -18, cz);

    const pos = terrainMesh.geometry.attributes.position;
    const colAttr = terrainMesh.geometry.attributes.color;

    const cDesert = new THREE_LIB.Color(0xe1bc74);
    const cDesertWarm = new THREE_LIB.Color(0xcfa055);
    const cFoothill = new THREE_LIB.Color(0xb38a56);
    const cMountainRock = new THREE_LIB.Color(0x7a6552);
    const cPeakSnow = new THREE_LIB.Color(0xc8bfb2);
    const cGreenBank = new THREE_LIB.Color(0x528834);
    const cWetSand = new THREE_LIB.Color(0x9a7744);
    const tmpCol = new THREE_LIB.Color();

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const wx = lx + cx;
      const wz = lz + cz;
      const y = getTerrainHeight(wx, wz);
      pos.setY(i, y);

      const rw = riverHalfWidth(wx);
      const distRiver = Math.abs(wz - riverCenterZ(wx));

      if (y > 95) {
        tmpCol.copy(cMountainRock).lerp(cPeakSnow, Math.min(1, (y - 95) / 110));
      } else if (y > 22) {
        tmpCol.copy(cFoothill).lerp(cMountainRock, (y - 22) / 73);
      } else if (distRiver < rw - 2) {
        tmpCol.copy(cWetSand);
      } else if (distRiver < rw + 18) {
        const gBlend = 1 - Math.abs(distRiver - (rw + 8)) / 10;
        tmpCol.copy(cDesert).lerp(cGreenBank, Math.max(0, Math.min(1, gBlend * 0.92)));
      } else {
        const n = fbm(wx * 0.0025, wz * 0.0025, 2);
        tmpCol.copy(cDesert).lerp(cDesertWarm, n * 0.65);
      }
      colAttr.setXYZ(i, tmpCol.r, tmpCol.g, tmpCol.b);
    }

    pos.needsUpdate = true;
    colAttr.needsUpdate = true;
    terrainMesh.geometry.computeVertexNormals();

    // به‌روزرسانی دقیق سطح آب رودخانه (بدون به‌هم‌ریختگی ردیف‌ها)
    const wPos = waterMesh.geometry.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const lx = wPos.getX(i);
      const wx = lx + cx;
      const rw = riverHalfWidth(wx);
      const bandFactor = waterOrigZ[i]; // -1 یا 0 یا +1
      wPos.setZ(i, riverCenterZ(wx) - cz + bandFactor * (rw + 5));
      wPos.setY(i, -2.4);
    }
    wPos.needsUpdate = true;
    waterMesh.geometry.computeVertexNormals();
  }

  function rebuildNeighborAbadis() {
    if (!scene || !THREE_LIB || !window.ABADINO_DATA || !playerData) return;
    neighborGroups.forEach(g => scene.remove(g));
    neighborGroups = [];

    const [myLat, myLng] = window.ABADINO_DATA.getCityCoords(playerData.province, playerData.city);
    const adobeMat = new THREE_LIB.MeshStandardMaterial({ color: 0xb8864b, roughness: 0.92 });
    const roofMat = new THREE_LIB.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.55 });

    allAbadis.forEach(ab => {
      if (!ab || ab.uid === playerData.uid) return;
      const [lat, lng] = window.ABADINO_DATA.getCityCoords(ab.province, ab.city);
      const dLatKm = (lat - myLat) * 111.32;
      const dLngKm = (lng - myLng) * 111.32 * Math.cos((myLat * Math.PI) / 180);
      const distKm = Math.round(Math.hypot(dLatKm, dLngKm));

      let wx = dLngKm * KM_TO_UNITS;
      let wz = -dLatKm * KM_TO_UNITS;
      if (Math.hypot(wx, wz) < 220) {
        const ang = (ab.uid.charCodeAt(0) % 12) * (Math.PI / 6);
        wx = Math.cos(ang) * 260;
        wz = Math.sin(ang) * 260;
      }

      const grp = new THREE_LIB.Group();
      grp.position.set(wx, getTerrainHeight(wx, wz), wz);
      grp.userData = { isNeighbor: true, neighbor: ab, distKm: Math.max(1, distKm) };

      const mainKeep = new THREE_LIB.Mesh(new THREE_LIB.BoxGeometry(44, 28, 38), adobeMat);
      mainKeep.position.set(0, 14, 0);
      mainKeep.castShadow = true;
      grp.add(mainKeep);

      const dome = new THREE_LIB.Mesh(new THREE_LIB.SphereGeometry(12, 14, 10), roofMat);
      dome.position.set(0, 30, 0);
      grp.add(dome);

      for (let i = 0; i < 3; i++) {
        const house = new THREE_LIB.Mesh(new THREE_LIB.BoxGeometry(22, 14, 18), adobeMat);
        const a = (i / 3) * Math.PI * 2;
        house.position.set(Math.cos(a) * 46, 7, Math.sin(a) * 42);
        grp.add(house);
      }

      const distLabel = `${ab.city} • ${api ? api.toFa(Math.max(1, distKm)) : Math.max(1, distKm)} کیلومتر`;
      const label = createLabelSprite(THREE_LIB, `🏘️ ${ab.abadiName}`, distLabel);
      label.position.set(0, 62, 0);
      grp.add(label);

      scene.add(grp);
      neighborGroups.push(grp);
    });
  }

  function buildScene(THREE) {
    if (isSceneBuilt) return;
    THREE_LIB = THREE;

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 4);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd8bd8a);
    scene.fog = new THREE.FogExp2(0xd8bd8a, 0.00014);

    camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 2, 42000);
    raycaster = new THREE.Raycaster();

    const hemiLight = new THREE.HemisphereLight(0xfff6dd, 0x8a6a3d, 0.72);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1cc, 1.38);
    sunLight.position.set(320, 480, 260);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 50;
    sunLight.shadow.camera.far = 1800;
    const dShadow = 420;
    sunLight.shadow.camera.left = -dShadow;
    sunLight.shadow.camera.right = dShadow;
    sunLight.shadow.camera.top = dShadow;
    sunLight.shadow.camera.bottom = -dShadow;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    // پهنه عظیم پس‌زمینه زیر زمین اصلی تا در دورنمایی شدید هرگز کادر خالی دیده نشود
    const skirtGeo = new THREE.PlaneGeometry(52000, 52000);
    skirtGeo.rotateX(-Math.PI * 0.5);
    const skirtMat = new THREE.MeshBasicMaterial({ color: 0xd8b878 });
    outerSkirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
    outerSkirtMesh.position.y = -18;
    scene.add(outerSkirtMesh);

    // زمین نامحدود با بافت 1024 و Bump Map برای وضوح بالا هنگام زوم
    const { mapTex, bumpTex } = createHighResDesertTextures(THREE, maxAniso);
    const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGS, TERRAIN_SEGS);
    geo.rotateX(-Math.PI * 0.5);
    const colors = new Float32Array(geo.attributes.position.count * 3);
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: mapTex,
      bumpMap: bumpTex,
      bumpScale: 1.6,
      roughness: 0.9,
      metalness: 0.03
    });
    terrainMesh = new THREE.Mesh(geo, terrainMat);
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    // سطح آب رودخانه (با ذخیره دقیق ردیف‌های عرضی: -1، 0، +1)
    const waterGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, 2, WATER_SEGS_X, 2);
    waterGeo.rotateX(-Math.PI * 0.5);
    const wPos = waterGeo.attributes.position;
    waterOrigZ = new Float32Array(wPos.count);
    for (let i = 0; i < wPos.count; i++) {
      waterOrigZ[i] = Math.sign(wPos.getZ(i)); // -1، 0 یا +1
    }

    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x2299ba,
      map: createWaterFlowTexture(THREE, maxAniso),
      roughness: 0.14,
      metalness: 0.22,
      transparent: true,
      opacity: 0.92
    });
    waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.receiveShadow = true;
    scene.add(waterMesh);

    updateInfiniteTerrain(0, 0);

    // بوته‌های سبز فقط در حاشیه باریک کنار رودخانه
    const bushGeo = new THREE.DodecahedronGeometry(3.2, 0);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x457828, roughness: 0.9 });
    for (let x = -900; x <= 900; x += 28) {
      const rz = riverCenterZ(x);
      const rw = riverHalfWidth(x);
      [-1, 1].forEach(side => {
        if (Math.random() < 0.42) return;
        const bx = x + (Math.random() - 0.5) * 14;
        const bz = rz + side * (rw + 5 + Math.random() * 10);
        const by = getTerrainHeight(bx, bz);
        const bush = new THREE.Mesh(bushGeo, bushMat);
        const sc = 0.65 + Math.random() * 0.85;
        bush.scale.set(sc, sc * 0.8, sc);
        bush.position.set(bx, by + sc * 1.4, bz);
        bush.castShadow = true;
        scene.add(bush);
      });
    }

    isSceneBuilt = true;
  }

  function ensureCloudLayer() {
    if (cloudCanvas) return;
    cloudCanvas = document.createElement("canvas");
    cloudCanvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:9999;pointer-events:none;";
    document.body.appendChild(cloudCanvas);
    cloudCtx = cloudCanvas.getContext("2d");
  }

  function startCloudTransition(onCovered) {
    ensureCloudLayer();
    cloudCanvas.width = window.innerWidth;
    cloudCanvas.height = window.innerHeight;
    onCloudsCoveredCallback = onCovered;

    cloudPuffs = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 7; c++) {
        cloudPuffs.push({
          nx: (c + 0.5) / 7 + (Math.random() - 0.5) * 0.08,
          ny: (r + 0.5) / 5 + (Math.random() - 0.5) * 0.08,
          rad: 185 + Math.random() * 95,
          speed: 0.82 + Math.random() * 0.4,
          bright: Math.random() > 0.45
        });
      }
    }
    cloudActive = true;
    cloudPhase = "in";
    cloudProgress = 0;
  }

  function renderClouds(dt) {
    if (!cloudActive || !cloudCtx) return;
    const w = cloudCanvas.width;
    const h = cloudCanvas.height;
    const diag = Math.hypot(w, h);
    cloudCtx.clearRect(0, 0, w, h);

    if (cloudPhase === "in") {
      cloudProgress = Math.min(1, cloudProgress + dt * 1.65);
      if (cloudProgress >= 1) {
        if (onCloudsCoveredCallback) {
          const cb = onCloudsCoveredCallback;
          onCloudsCoveredCallback = null;
          cb();
        }
        cloudPhase = "out";
        cloudProgress = 0;
      }
    } else {
      cloudProgress = Math.min(1, cloudProgress + dt * 1.15);
      if (cloudProgress >= 1) {
        cloudActive = false;
        cloudCtx.clearRect(0, 0, w, h);
        return;
      }
    }

    for (const p of cloudPuffs) {
      let cx = p.nx * w;
      let cy = p.ny * h;
      let alpha = 0.98;

      if (cloudPhase === "in") {
        const ease = 1 - Math.pow(1 - cloudProgress, 3);
        const off = (1 - ease) * diag * 0.65 * p.speed;
        cx += (cx < w * 0.5 ? -off : off);
        cy += (cy < h * 0.5 ? -off * 0.4 : off * 0.4);
        alpha = Math.min(0.99, ease * 1.2);
      } else {
        const ease = Math.pow(cloudProgress, 2.1);
        const off = ease * diag * 0.88 * p.speed;
        cx += (cx < w * 0.5 ? -off : off);
        cy += (cy < h * 0.5 ? -off * 0.35 : off * 0.35);
        alpha = Math.max(0, 1 - ease * 1.05);
      }

      const r = p.rad * Math.max(w, h) / 560;
      const grad = cloudCtx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
      grad.addColorStop(0, p.bright ? `rgba(255,252,245,${alpha})` : `rgba(240,234,222,${alpha})`);
      grad.addColorStop(0.6, `rgba(218,209,194,${alpha * 0.82})`);
      grad.addColorStop(1, "rgba(180,168,150,0)");
      cloudCtx.fillStyle = grad;
      cloudCtx.beginPath();
      cloudCtx.arc(cx, cy, r, 0, Math.PI * 2);
      cloudCtx.fill();
    }
  }

  function updateCamera() {
    if (!camera) return;
    camDist += (targetCamDist - camDist) * 0.14;

    if (scene && scene.fog) {
      scene.fog.density = Math.max(0.000018, 0.00024 - (camDist / 8500) * 0.00022);
    }

    const snap = 280;
    const desiredCX = Math.round(targetX / snap) * snap;
    const desiredCZ = Math.round(targetZ / snap) * snap;
    if (desiredCX !== terrainCenterX || desiredCZ !== terrainCenterZ) {
      updateInfiniteTerrain(desiredCX, desiredCZ);
    }

    // شیب ملایم رو به پایین (Elevated Front View) که در دورنمایی شدید کمی بیشتر متمایل می‌شود تا کل صفحه عمودی پر از زمین بماند
    const zoomRatio = Math.min(1, Math.max(0, (camDist - 360) / 7000));
    const pitch = 0.66 + zoomRatio * 0.36;

    const camY = Math.sin(pitch) * camDist;
    const camOffsetZ = Math.cos(pitch) * camDist;
    camera.position.set(targetX, camY, targetZ + camOffsetZ);
    camera.lookAt(targetX, 0, targetZ);
  }

  let lastTime = performance.now();
  function animate(now) {
    const dt = Math.min(0.05, (now - lastTime) * 0.001);
    lastTime = now;

    if (renderer && scene && camera) {
      updateCamera();
      if (waterMesh && waterMesh.material && waterMesh.material.map) {
        waterMesh.material.map.offset.x -= dt * 0.65;
      }
      renderer.render(scene, camera);
    }
    renderClouds(dt);
    animId = requestAnimationFrame(animate);
  }

  function showInfoCard(title, desc) {
    const card = document.getElementById("village-ruin-card");
    if (!card) return;
    document.getElementById("ruin-card-title").textContent = title;
    document.getElementById("ruin-card-desc").textContent = desc;
    card.classList.remove("hidden");
  }

  function hideInfoCard() {
    const card = document.getElementById("village-ruin-card");
    if (card) card.classList.add("hidden");
  }

  function handleTap(clientX, clientY) {
    if (!raycaster || !camera || !THREE_LIB || cloudActive) return;
    const rect = canvas.getBoundingClientRect();
    const mouse = new THREE_LIB.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    raycaster.setFromCamera(mouse, camera);

    const hits = raycaster.intersectObjects(neighborGroups, true);
    if (hits.length > 0) {
      let obj = hits[0].object;
      while (obj && !obj.userData.isNeighbor) obj = obj.parent;
      if (obj && obj.userData.isNeighbor) {
        const nb = obj.userData.neighbor;
        const dKm = api ? api.toFa(obj.userData.distKm) : obj.userData.distKm;
        if (api && api.playChime) api.playChime(523.25, 0.1);
        showInfoCard(
          `🏘️ آبادی ${nb.abadiName} (فقط مشاهده)`,
          `کدخدا: ${nb.username} • ${nb.city} (${nb.province}) • فاصله واقعی: ${dKm} کیلومتر. امکان تغییر یا دستکاری آبادی همسایه وجود ندارد.`
        );
        return;
      }
    }
    hideInfoCard();
  }

  function bindControls() {
    window.addEventListener("resize", () => {
      if (renderer && camera) {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
      }
      if (cloudCanvas) {
        cloudCanvas.width = window.innerWidth;
        cloudCanvas.height = window.innerHeight;
      }
    });

    canvas.addEventListener("mousedown", e => {
      isDragging = true; dragMoved = false;
      dragStartX = e.clientX; dragStartY = e.clientY;
    });
    window.addEventListener("mousemove", e => {
      if (!isDragging) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (Math.hypot(dx, dy) > 4) dragMoved = true;
      const panSpeed = camDist * 0.0016;
      targetX -= dx * panSpeed;
      targetZ = Math.max(NORTH_LIMIT_Z, targetZ - dy * panSpeed * 1.25);
      dragStartX = e.clientX; dragStartY = e.clientY;
    });
    window.addEventListener("mouseup", e => {
      if (isDragging && !dragMoved) handleTap(e.clientX, e.clientY);
      isDragging = false;
    });

    canvas.addEventListener("wheel", e => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.22 : 0.82;
      targetCamDist = Math.max(42, Math.min(8500, targetCamDist * factor));
    }, { passive: false });

    canvas.addEventListener("touchstart", e => {
      if (e.touches.length === 1) {
        isDragging = true; dragMoved = false;
        dragStartX = e.touches[0].clientX; dragStartY = e.touches[0].clientY;
      } else if (e.touches.length === 2) {
        isDragging = false;
        pinchStartDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        pinchStartCamDist = targetCamDist;
      }
    }, { passive: true });

    canvas.addEventListener("touchmove", e => {
      if (e.touches.length === 1 && isDragging) {
        const dx = e.touches[0].clientX - dragStartX;
        const dy = e.touches[0].clientY - dragStartY;
        if (Math.hypot(dx, dy) > 5) dragMoved = true;
        const panSpeed = camDist * 0.00175;
        targetX -= dx * panSpeed;
        targetZ = Math.max(NORTH_LIMIT_Z, targetZ - dy * panSpeed * 1.25);
        dragStartX = e.touches[0].clientX; dragStartY = e.touches[0].clientY;
      } else if (e.touches.length === 2 && pinchStartDist > 0) {
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        targetCamDist = Math.max(42, Math.min(8500, pinchStartCamDist * (pinchStartDist / Math.max(10, dist))));
      }
    }, { passive: true });

    canvas.addEventListener("touchend", e => {
      if (isDragging && !dragMoved && e.changedTouches.length === 1) {
        handleTap(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
      }
      isDragging = false; pinchStartDist = 0;
    });

    document.getElementById("btn-village-zoom-in").addEventListener("click", () => {
      targetCamDist = Math.max(42, targetCamDist * 0.65);
      if (api && api.playChime) api.playChime(622, 0.08);
    });
    document.getElementById("btn-village-zoom-out").addEventListener("click", () => {
      targetCamDist = Math.min(8500, targetCamDist * 1.55);
      if (api && api.playChime) api.playChime(440, 0.08);
    });
    document.getElementById("btn-village-center").addEventListener("click", () => {
      targetX = 0; targetZ = 20; targetCamDist = 360;
      hideInfoCard();
      if (api && api.playChime) api.playChime(523.25, 0.1);
    });
    document.getElementById("btn-village-back").addEventListener("click", () => {
      if (api && api.playChime) api.playChime(440, 0.09);
      close();
      if (api && api.onBackToWorld) api.onBackToWorld();
    });
    document.getElementById("btn-close-ruin-card").addEventListener("click", hideInfoCard);
  }

  function close() {
    if (animId) cancelAnimationFrame(animId);
    animId = null;
    cloudActive = false;
    if (cloudCtx && cloudCanvas) cloudCtx.clearRect(0, 0, cloudCanvas.width, cloudCanvas.height);
    hideInfoCard();
    const stage = document.getElementById("stage-village");
    if (stage) stage.classList.add("hidden");
  }

  return {
    init(callbacks) {
      api = callbacks;
      canvas = document.getElementById("village-canvas");
      if (!canvas) return;
      bindControls();
    },
    openWithClouds(data, worldAbadisList, onSwitchScreen) {
      playerData = data || {};
      allAbadis = Array.isArray(worldAbadisList) ? worldAbadisList : [];
      targetX = 0; targetZ = 20; camDist = 360; targetCamDist = 360;

      const threePromise = loadThreeJS();

      startCloudTransition(async () => {
        if (onSwitchScreen) onSwitchScreen();
        const stage = document.getElementById("stage-village");
        if (stage) stage.classList.remove("hidden");
        document.getElementById("village-hud-title").textContent =
          `${playerData.abadiName || "آبادی"} • ${playerData.city || ""}`;

        try {
          const THREE = await threePromise;
          buildScene(THREE);
          rebuildNeighborAbadis();
          if (renderer && camera) {
            camera.aspect = window.innerWidth / window.innerHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(window.innerWidth, window.innerHeight);
          }
        } catch (e) {}
      });

      lastTime = performance.now();
      if (animId) cancelAnimationFrame(animId);
      animId = requestAnimationFrame(animate);
    },
    close
  };
})();
