/* =========================================================
   آبادینو | دره‌ی مربعی عظیم (۱۰ برابر) با کوهپایه‌های شیب‌دار و کوهستان سرسبز (village.js)
   ۴ طرف کوه (مربع ۷۲۰۰×۷۲۰۰)، کوهپایه شیب‌دار، سرسبزی روی کوه‌ها،
   گذرگاه طبیعی شرق و غرب، رودخانه پیوسته شمال و دورنمایی کامل
   ========================================================= */

window.ABADINO_VILLAGE = (() => {
  let api = null;
  let playerData = null;
  let canvas = null;
  let animId = null;

  let THREE_LIB = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let terrainMesh = null;
  let waterMesh = null;
  let isSceneBuilt = false;

  // ابعاد مربع داخلی آبادی: ۷۲۰۰ در ۷۲۰۰ واحد (بیش از ۱۰ برابر مساحت قبلی)
  // شمال: z = -300 | جنوب: z = +6900 | غرب: x = -3600 | شرق: x = +3600
  const VALLEY_CENTER_X = 0;
  const VALLEY_CENTER_Z = 3300;
  const VALLEY_HALF = 3600;
  const TERRAIN_SIZE = 14800; // زمین کاملاً یک‌تکه و یکپارچه
  const TERRAIN_SEGS = 220;

  // دوربین: زوم نزدیک (45) تا دورنمایی کامل کل مربع عظیم (19500)
  let targetX = 0;
  let targetZ = 180;
  let camDist = 520;
  let targetCamDist = 520;

  // محدودیت حرکت دوربین داخل چهاردیواری کوه‌ها
  const PAN_MIN_X = -3450;
  const PAN_MAX_X = 3450;
  const PAN_MIN_Z = -180;
  const PAN_MAX_Z = 6750;

  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let pinchStartDist = 0;
  let pinchStartCamDist = 520;

  // لایه ابرهای گذار هنگام ورود
  let cloudCanvas = null;
  let cloudCtx = null;
  let cloudActive = false;
  let cloudPhase = "in";
  let cloudProgress = 0;
  let cloudPuffs = [];
  let onCloudsCoveredCallback = null;

  // ---- توابع نویز برای کوه‌ها، کوهپایه‌ها و پوشش گیاهی طبیعی ----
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

  // مسیر رودخانه دقیقاً در حاشیه کوه‌های شمال
  function riverCenterZ(x) {
    const n1 = (noise2D(x * 0.00075, 11.3) - 0.5) * 125;
    const n2 = (noise2D(x * 0.0021, 47.8) - 0.5) * 42;
    return -95 + n1 + n2;
  }

  function riverHalfWidth(x) {
    return 36 + noise2D(x * 0.0014, 5.7) * 18;
  }

  // ارتفاع زمین: دشت صاف + کوهپایه شیب‌دار تدریجی + کوهستان بلند + گذرگاه طبیعی شرق/غرب + بستر پیوسته رود
  function getTerrainHeight(x, z) {
    // ۱. ناهمواری‌های خیلی ملایم دشت کویری
    let h = (fbm(x * 0.0016, z * 0.0016, 3) - 0.5) * 8.5;

    // ۲. فاصله از دیواره‌های چهارگانه مربع
    const northDist = (VALLEY_CENTER_Z - VALLEY_HALF) - z; // شمال: z < -300
    const southDist = z - (VALLEY_CENTER_Z + VALLEY_HALF); // جنوب: z > +6900
    const westDist = (VALLEY_CENTER_X - VALLEY_HALF) - x;  // غرب: x < -3600
    const eastDist = x - (VALLEY_CENTER_X + VALLEY_HALF);  // شرق: x > +3600

    // الف) لایه کوهپایه شیب‌دار (شروع ملایم از لبه دشت تا دامنه کوه)
    let fNorth = smoothstep(-220, 620, northDist);
    let fSouth = smoothstep(-280, 720, southDist);
    let fWest = smoothstep(-280, 720, westDist);
    let fEast = smoothstep(-280, 720, eastDist);

    // ب) لایه کوهستان اصلی و قله‌ها (عقب‌تر از کوهپایه)
    let mNorth = smoothstep(320, 1450, northDist);
    let mSouth = smoothstep(380, 1600, southDist);
    let mWest = smoothstep(380, 1600, westDist);
    let mEast = smoothstep(380, 1600, eastDist);

    // ۳. گذرگاه طبیعی دقیقاً وسط کوه‌های راست و چپ (z = VALLEY_CENTER_Z)
    const distFromPassCenter = Math.abs(z - VALLEY_CENTER_Z);
    const passOpening = smoothstep(180, 480, distFromPassCenter);
    fWest *= passOpening;
    fEast *= passOpening;
    mWest *= passOpening;
    mEast *= passOpening;

    const foothillMask = Math.max(fNorth, fSouth, fWest, fEast);
    const mountainMask = Math.max(mNorth, mSouth, mWest, mEast);

    // ارتفاع کوهپایه شیب‌دار با تپه‌های نرم
    if (foothillMask > 0.001) {
      const hillWave = 0.55 + fbm(x * 0.0014, z * 0.0014, 3) * 0.9;
      h += Math.pow(foothillMask, 1.35) * 145 * hillWave;
    }

    // ارتفاع قله‌ها و صخره‌های کوهستان
    if (mountainMask > 0.001) {
      const rangeVar = 0.68 + fbm(x * 0.00055, z * 0.00055, 3) * 1.15;
      const ridge = ridgedNoise(x * 0.00115, z * 0.00115, 4);
      const crag = fbm(x * 0.0042, z * 0.0042, 3) * 65;
      h += mountainMask * (Math.pow(ridge, 1.35) * 640 * rangeVar + crag + 80);
    }

    // ۴. حفر بستر رودخانه (پس از کوه‌ها تا رودخانه هرگز زیر زمین نرود)
    const rw = riverHalfWidth(x);
    const distRiver = Math.abs(z - riverCenterZ(x));
    if (distRiver < rw + 48) {
      const bankBlend = smoothstep(rw + 48, rw - 2, distRiver);
      const bedDepth = -16;
      h = h * (1 - bankBlend) + bedDepth * bankBlend;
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

  // بافت باکیفیت 1024×1024 کویر + Bump Map با تکرار بالا برای وضوح عالی هنگام زوم نزدیک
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
    mapTex.repeat.set(135, 135);
    mapTex.anisotropy = maxAniso;

    const bumpTex = new THREE.CanvasTexture(bumpCanvas);
    bumpTex.wrapS = bumpTex.wrapT = THREE.RepeatWrapping;
    bumpTex.repeat.set(135, 135);
    bumpTex.anisotropy = maxAniso;

    return { mapTex, bumpTex };
  }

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

    for (let i = 0; i < 130; i++) {
      const x = Math.random() * 470;
      const y = Math.random() * 250;
      const len = 26 + Math.random() * 60;
      g.fillStyle = Math.random() > 0.35 ? "rgba(186, 238, 255, 0.4)" : "rgba(255, 255, 255, 0.3)";
      g.fillRect(x, y, len, 2.6);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(96, 1.4);
    tex.anisotropy = maxAniso;
    return tex;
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
    renderer.toneMappingExposure = 1.06;

    const maxAniso = Math.min(16, renderer.capabilities.getMaxAnisotropy() || 4);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xcfb586);
    scene.fog = new THREE.FogExp2(0xcfb586, 0.000045);

    camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 3, 65000);

    const hemiLight = new THREE.HemisphereLight(0xfff6dd, 0x8a6a3d, 0.74);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1cc, 1.38);
    sunLight.position.set(1200, 1800, 1000);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 100;
    sunLight.shadow.camera.far = 8000;
    const dShadow = 3600;
    sunLight.shadow.camera.left = -dShadow;
    sunLight.shadow.camera.right = dShadow;
    sunLight.shadow.camera.top = dShadow;
    sunLight.shadow.camera.bottom = -dShadow;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    // ساخت زمین یک‌تکه و یکپارچه
    const { mapTex, bumpTex } = createHighResDesertTextures(THREE, maxAniso);
    const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGS, TERRAIN_SEGS);
    geo.rotateX(-Math.PI * 0.5);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);

    const cDesert = new THREE.Color(0xe1bc74);
    const cDesertWarm = new THREE.Color(0xcfa055);
    const cFoothill = new THREE.Color(0xb8905c);
    const cMountainRock = new THREE.Color(0x7a6552);
    const cMountainGreen = new THREE.Color(0x4f7336);
    const cPeakSnow = new THREE.Color(0xcfc6b8);
    const cGreenBank = new THREE.Color(0x528834);
    const cWetSand = new THREE.Color(0x9a7744);
    const cPassDirt = new THREE.Color(0xc49a5c);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + VALLEY_CENTER_X;
      const wz = pos.getZ(i) + VALLEY_CENTER_Z;
      const y = getTerrainHeight(wx, wz);
      pos.setY(i, y);

      const rw = riverHalfWidth(wx);
      const distRiver = Math.abs(wz - riverCenterZ(wx));
      const inPassX = Math.abs(wx) > VALLEY_HALF - 120;
      const inPassZ = Math.abs(wz - VALLEY_CENTER_Z) < 230;

      if (distRiver < rw + 5) {
        tmpCol.copy(cWetSand);
      } else if (distRiver < rw + 34 && y < 28) {
        // نوار باریک سبزه فقط در کنار رودخانه
        const gBlend = 1 - Math.abs(distRiver - (rw + 18)) / 16;
        tmpCol.copy(cDesert).lerp(cGreenBank, Math.max(0, Math.min(1, gBlend * 0.92)));
      } else if (y > 260) {
        // بخش‌های مرتفع کوه و قله
        tmpCol.copy(cMountainRock).lerp(cPeakSnow, Math.min(1, (y - 260) / 340));
        // سرسبزی ملایم در شیب‌های میانی کوه
        const gNoise = fbm(wx * 0.0022, wz * 0.0022, 3);
        if (y < 430 && gNoise > 0.54) {
          tmpCol.lerp(cMountainGreen, Math.min(0.55, (gNoise - 0.54) * 2.2));
        }
      } else if (y > 16) {
        // کوهپایه شیب‌دار با لکه‌های سرسبزی طبیعی
        const slopeT = Math.min(1, (y - 16) / 244);
        tmpCol.copy(cFoothill).lerp(cMountainRock, slopeT);
        const gNoise = fbm(wx * 0.0024, wz * 0.0024, 3);
        if (gNoise > 0.5) {
          tmpCol.lerp(cMountainGreen, Math.min(0.68, (gNoise - 0.5) * 2.4));
        }
      } else if (inPassX && inPassZ) {
        tmpCol.copy(cPassDirt);
      } else {
        const n = fbm(wx * 0.0018, wz * 0.0018, 2);
        tmpCol.copy(cDesert).lerp(cDesertWarm, n * 0.65);
      }

      colors[i * 3] = tmpCol.r;
      colors[i * 3 + 1] = tmpCol.g;
      colors[i * 3 + 2] = tmpCol.b;
    }

    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: mapTex,
      bumpMap: bumpTex,
      bumpScale: 1.6,
      roughness: 0.9,
      metalness: 0.03
    });
    terrainMesh = new THREE.Mesh(geo, terrainMat);
    terrainMesh.position.set(VALLEY_CENTER_X, 0, VALLEY_CENTER_Z);
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    // سطح آب رودخانه (همواره بالاتر از کف بستر حفرشده، پس هرگز زیر زمین نمی‌رود)
    const waterGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, 2, 240, 2);
    waterGeo.rotateX(-Math.PI * 0.5);
    const wPos = waterGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const wx = wPos.getX(i) + VALLEY_CENTER_X;
      const rw = riverHalfWidth(wx);
      const band = Math.sign(wPos.getZ(i));
      wPos.setZ(i, riverCenterZ(wx) + band * (rw + 12));
      wPos.setY(i, -3.5);
    }
    waterGeo.computeVertexNormals();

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

    // بوته‌های سبز در حاشیه باریک رودخانه در کل عرض دره
    const bushGeo = new THREE.DodecahedronGeometry(3.8, 0);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x457828, roughness: 0.9 });
    for (let x = -VALLEY_HALF + 80; x <= VALLEY_HALF - 80; x += 55) {
      const rz = riverCenterZ(x);
      const rw = riverHalfWidth(x);
      [-1, 1].forEach(side => {
        if (Math.random() < 0.45) return;
        const bx = x + (Math.random() - 0.5) * 20;
        const bz = rz + side * (rw + 12 + Math.random() * 14);
        const by = getTerrainHeight(bx, bz);
        if (by < -1 || by > 24) return;
        const bush = new THREE.Mesh(bushGeo, bushMat);
        const sc = 0.7 + Math.random() * 0.95;
        bush.scale.set(sc, sc * 0.8, sc);
        bush.position.set(bx, by + sc * 1.5, bz);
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

    // کاهش مه هنگام دورنمایی تا کل مربع عظیم و هر ۴ طرف کوه واضح دیده شوند
    if (scene && scene.fog) {
      scene.fog.density = Math.max(0.000007, 0.00012 - (camDist / 19500) * 0.00011);
    }

    const zoomRatio = Math.min(1, Math.max(0, (camDist - 520) / 16000));
    const pitch = 0.62 + zoomRatio * 0.62;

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
      isDragging = true;
      dragStartX = e.clientX; dragStartY = e.clientY;
    });
    window.addEventListener("mousemove", e => {
      if (!isDragging) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      const panSpeed = camDist * 0.0016;
      targetX = Math.max(PAN_MIN_X, Math.min(PAN_MAX_X, targetX - dx * panSpeed));
      targetZ = Math.max(PAN_MIN_Z, Math.min(PAN_MAX_Z, targetZ - dy * panSpeed * 1.25));
      dragStartX = e.clientX; dragStartY = e.clientY;
    });
    window.addEventListener("mouseup", () => { isDragging = false; });

    canvas.addEventListener("wheel", e => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.24 : 0.8;
      targetCamDist = Math.max(45, Math.min(19500, targetCamDist * factor));
    }, { passive: false });

    canvas.addEventListener("touchstart", e => {
      if (e.touches.length === 1) {
        isDragging = true;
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
        const panSpeed = camDist * 0.00175;
        targetX = Math.max(PAN_MIN_X, Math.min(PAN_MAX_X, targetX - dx * panSpeed));
        targetZ = Math.max(PAN_MIN_Z, Math.min(PAN_MAX_Z, targetZ - dy * panSpeed * 1.25));
        dragStartX = e.touches[0].clientX; dragStartY = e.touches[0].clientY;
      } else if (e.touches.length === 2 && pinchStartDist > 0) {
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        targetCamDist = Math.max(45, Math.min(19500, pinchStartCamDist * (pinchStartDist / Math.max(10, dist))));
      }
    }, { passive: true });

    canvas.addEventListener("touchend", () => { isDragging = false; pinchStartDist = 0; });

    document.getElementById("btn-village-zoom-in").addEventListener("click", () => {
      targetCamDist = Math.max(45, targetCamDist * 0.62);
      if (api && api.playChime) api.playChime(622, 0.08);
    });
    document.getElementById("btn-village-zoom-out").addEventListener("click", () => {
      targetCamDist = Math.min(19500, targetCamDist * 1.55);
      if (api && api.playChime) api.playChime(440, 0.08);
    });
    document.getElementById("btn-village-center").addEventListener("click", () => {
      targetX = 0; targetZ = VALLEY_CENTER_Z; targetCamDist = 14800;
      if (api && api.playChime) api.playChime(523.25, 0.1);
    });
    document.getElementById("btn-village-back").addEventListener("click", () => {
      if (api && api.playChime) api.playChime(440, 0.09);
      close();
      if (api && api.onBackToWorld) api.onBackToWorld();
    });
    const closeCardBtn = document.getElementById("btn-close-ruin-card");
    if (closeCardBtn) {
      closeCardBtn.addEventListener("click", () => {
        const card = document.getElementById("village-ruin-card");
        if (card) card.classList.add("hidden");
      });
    }
  }

  function close() {
    if (animId) cancelAnimationFrame(animId);
    animId = null;
    cloudActive = false;
    if (cloudCtx && cloudCanvas) cloudCtx.clearRect(0, 0, cloudCanvas.width, cloudCanvas.height);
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
      targetX = 0; targetZ = 180; camDist = 520; targetCamDist = 520;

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
