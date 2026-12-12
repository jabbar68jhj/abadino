/* =========================================================
   آبادینو | موتور سه‌بعدی واقعی WebGL (Three.js) — village.js
   نمای روبرو از ارتفاع با شیب ملایم، کویر زرد، کوهستان سه‌بعدی،
   رودخانه با حاشیه سبز باریک، خرابه‌های خشتی با خشت‌های مجزا و ابر گذار
   ========================================================= */

window.ABADINO_VILLAGE = (() => {
  let api = null;
  let playerData = null;
  let canvas = null;
  let animId = null;

  // متغیرهای Three.js
  let THREE_LIB = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let waterMesh = null;
  let ruinGroups = [];
  let raycaster = null;
  let selectedRuinId = null;
  let isSceneBuilt = false;

  // کنترل دوربین (Elevated Front View with Slight Downward Angle)
  // فاصله از ۴۵ (نمای خیلی نزدیک خشت‌ها) تا ۹۵۰ (دورنمایی بسیار وسیع)
  let targetX = 0;
  let targetZ = 20;
  let camDist = 360;
  let targetCamDist = 360;
  const CAM_PITCH = 0.62; // شیب ملایم رو به پایین (رادیان ~ ۳۵ درجه)

  let isDragging = false;
  let dragMoved = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let pinchStartDist = 0;
  let pinchStartCamDist = 360;

  // لایه ابرهای گذار (Clash of Clans style)
  let cloudCanvas = null;
  let cloudCtx = null;
  let cloudActive = false;
  let cloudPhase = "in";
  let cloudProgress = 0;
  let cloudPuffs = [];

  // مشخصات خرابه‌های خشتی و گلی
  const RUINS_DATA = [
    {
      id: "ruin_qanat_tower",
      title: "برج و دهانه خشتی قنات کهن",
      note: "دیواره‌های خشتی در اثر فرسایش کویر فرو ریخته و توده‌های گل و خشت خام در پای پی جمع شده‌اند؛ رگه آب در عمق قنات زنده است.",
      x: -135, z: -25, w: 34, d: 28, h: 24, brokenCorner: 1
    },
    {
      id: "ruin_mud_granary",
      title: "انبار غله خشتی و گلی فروریخته",
      note: "طاق گلی انبار فرو ریخته است؛ ردیف خشت‌های آفتاب‌خشک در بخش سالم‌تر دیوار دیده می‌شوند و گلِ خشک‌شده اطرافش را گرفته.",
      x: 125, z: -55, w: 42, d: 30, h: 20, brokenCorner: -1
    },
    {
      id: "ruin_river_mill",
      title: "آسیاب خشتی حاشیه رود",
      note: "دیوارهای گلی کنار نوار سبزِ رودخانه شسته و فرسوده شده‌اند؛ تکه‌های خشت و توده‌های گل در حاشیه آن ریخته است.",
      x: -55, z: 125, w: 36, d: 28, h: 19, brokenCorner: 1
    },
    {
      id: "ruin_caravan_gate",
      title: "دروازه و باروی خشتی کاروان‌سرا",
      note: "بقایای کاروان‌سرای قدیمی در مسیر کویر با خشت‌های چیده‌شده و توده‌های گل ریخته‌شده از طاقِ شکسته.",
      x: 155, z: 105, w: 46, d: 34, h: 26, brokenCorner: 1
    }
  ];

  // بارگذاری خودکار Three.js از CDN بدون نیاز به تغییر index.html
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

  // معادله مسیر رودخانه (z بر حسب x)
  function riverCenterZ(x) {
    return 48 + Math.sin(x * 0.0055) * 62 + Math.cos(x * 0.0021) * 34;
  }

  // ارتفاع زمین در هر نقطه (کوهستان در شمال، دشت زرد در میانه، بستر گود رودخانه)
  function getTerrainHeight(x, z) {
    // ۱. موج‌های ملایم شن کویری
    let h =
      Math.sin(x * 0.014) * Math.cos(z * 0.014) * 2.2 +
      Math.sin(x * 0.032 + z * 0.025) * 0.85;

    // ۲. کوهستان و کوهپایه واقعی در شمال (z منفی)
    if (z < -170) {
      const mFactor = Math.min(1, (-170 - z) / 420);
      const ridge1 = Math.abs(Math.sin(x * 0.0062 + 0.7)) * 125 + Math.cos(x * 0.015) * 38;
      const ridge2 = Math.abs(Math.sin(x * 0.019 - z * 0.008)) * 45;
      h += Math.pow(mFactor, 1.45) * (ridge1 + ridge2 + 55);
    }

    // ۳. گود شدن بستر رودخانه
    const distRiver = Math.abs(z - riverCenterZ(x));
    if (distRiver < 34) {
      const t = 1 - distRiver / 34;
      h -= Math.pow(t, 1.8) * 11.5;
    }

    return h;
  }

  // ساخت بافت رویه‌ای شن کویری و بافت خشت خام (بدون نیاز به عکس بیرونی)
  function createSandTexture(THREE) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#e0c082";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4500; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      g.fillStyle = Math.random() > 0.5 ? "rgba(255,244,214,0.18)" : "rgba(145,102,42,0.16)";
      g.fillRect(x, y, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(36, 36);
    return tex;
  }

  function createAdobeTexture(THREE) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#b88952";
    g.fillRect(0, 0, 256, 256);
    // ردیف‌های خشت و ملات کاهگل
    const rows = 10;
    const rowH = 256 / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      const offset = (r % 2) * 32;
      g.strokeStyle = "rgba(82, 52, 22, 0.45)";
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke();
      for (let x = -32; x < 288; x += 64) {
        g.fillStyle = `rgba(${175 + Math.random() * 30}, ${125 + Math.random() * 25}, ${70 + Math.random() * 20}, 0.55)`;
        g.fillRect(x + offset + 2, y + 2, 60, rowH - 4);
        g.beginPath(); g.moveTo(x + offset, y); g.lineTo(x + offset, y + rowH); g.stroke();
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  // ساخت یک خرابه سه‌بعدی خشتی و گلی با خشت‌های جداگانه و توده‌های گل
  function buildMudBrickRuin(THREE, data, adobeMat, brickMat, mudMat) {
    const group = new THREE.Group();
    const groundY = getTerrainHeight(data.x, data.z);
    group.position.set(data.x, groundY, data.z);
    group.userData = { ruin: data };

    const wallThick = 3.2;
    const w = data.w;
    const d = data.d;
    const h = data.h;

    // دیوار پشتی (سالم‌تر)
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(w, h, wallThick), adobeMat);
    backWall.position.set(0, h * 0.5 - 1, -d * 0.5);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    group.add(backWall);

    // دیوار کناری سالم
    const intactSideX = data.brokenCorner > 0 ? -w * 0.5 : w * 0.5;
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(wallThick, h * 0.88, d), adobeMat);
    sideWall.position.set(intactSideX, h * 0.44 - 1, 0);
    sideWall.castShadow = true;
    sideWall.receiveShadow = true;
    group.add(sideWall);

    // دیوار کناری نیمه‌فروریخته (ارتفاع کوتاه‌تر)
    const brokenSideX = -intactSideX;
    const brokenSide = new THREE.Mesh(new THREE.BoxGeometry(wallThick, h * 0.36, d * 0.55), adobeMat);
    brokenSide.position.set(brokenSideX, h * 0.18 - 1, -d * 0.22);
    brokenSide.castShadow = true;
    brokenSide.receiveShadow = true;
    group.add(brokenSide);

    // دیوار جلویی شکسته (فقط نیمه سالم)
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(w * 0.46, h * 0.62, wallThick), adobeMat);
    frontWall.position.set(intactSideX * 0.52, h * 0.31 - 1, d * 0.5);
    frontWall.castShadow = true;
    frontWall.receiveShadow = true;
    group.add(frontWall);

    // خشت‌های جداگانه سه‌بعدی روی لبه‌های شکسته دیوار (وقتی زوم کنی تک‌تک خشت‌ها دیده می‌شوند)
    const brickGeo = new THREE.BoxGeometry(3.4, 1.7, 2.2);
    for (let i = 0; i < 16; i++) {
      const b = new THREE.Mesh(brickGeo, brickMat);
      const t = i / 16;
      const bx = (t - 0.5) * w * 0.85;
      const by = (i % 3 === 0 ? h * 0.96 : h * 0.62) - (data.brokenCorner > 0 ? Math.max(0, bx * 0.35) : Math.max(0, -bx * 0.35));
      b.position.set(bx, Math.max(2, by), -d * 0.5 + (Math.random() - 0.5) * 1.4);
      b.rotation.set((Math.random() - 0.5) * 0.15, (Math.random() - 0.5) * 0.25, (Math.random() - 0.5) * 0.15);
      b.castShadow = true;
      b.receiveShadow = true;
      group.add(b);
    }

    // توده‌های گل و آوار ریخته‌شده روی زمین در سمت فروریخته
    const mudGeo = new THREE.DodecahedronGeometry(1, 1);
    const rubbleBaseX = brokenSideX * 0.65;
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(mudGeo, mudMat);
      const sx = 4 + Math.random() * 7;
      const sy = 1.6 + Math.random() * 2.8;
      const sz = 4 + Math.random() * 6;
      m.scale.set(sx, sy, sz);
      m.position.set(
        rubbleBaseX + (Math.random() - 0.5) * 22,
        sy * 0.35 - 0.8,
        d * 0.25 + (Math.random() - 0.5) * 22
      );
      m.rotation.y = Math.random() * Math.PI;
      m.castShadow = true;
      m.receiveShadow = true;
      group.add(m);
    }

    // خشت‌های افتاده و پراکنده روی توده‌های گل
    for (let i = 0; i < 18; i++) {
      const fb = new THREE.Mesh(brickGeo, brickMat);
      fb.position.set(
        rubbleBaseX + (Math.random() - 0.5) * 26,
        0.9 + Math.random() * 1.6,
        d * 0.28 + (Math.random() - 0.5) * 26
      );
      fb.rotation.set(
        (Math.random() - 0.5) * 0.6,
        Math.random() * Math.PI,
        (Math.random() - 0.5) * 0.6
      );
      fb.castShadow = true;
      fb.receiveShadow = true;
      group.add(fb);
    }

    // حلقه طلایی انتخاب (مخفی تا وقتی روی خرابه کلیک شود)
    const ringGeo = new THREE.RingGeometry(Math.max(w, d) * 0.66, Math.max(w, d) * 0.72, 40);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xf5b942, side: THREE.DoubleSide, transparent: true, opacity: 0.85 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = 0.6;
    ring.visible = false;
    group.add(ring);
    group.userData.ring = ring;

    return group;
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

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdcc7a1);
    scene.fog = new THREE.FogExp2(0xdcc7a1, 0.00068);

    camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 2, 4200);
    raycaster = new THREE.Raycaster();

    // نورپردازی واقعی آفتاب کویر ایران
    const hemiLight = new THREE.HemisphereLight(0xfff6dd, 0x8a6a3d, 0.68);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1cc, 1.35);
    sunLight.position.set(280, 390, 220);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 50;
    sunLight.shadow.camera.far = 1400;
    const dShadow = 360;
    sunLight.shadow.camera.left = -dShadow;
    sunLight.shadow.camera.right = dShadow;
    sunLight.shadow.camera.top = dShadow;
    sunLight.shadow.camera.bottom = -dShadow;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    // زمین بسیار وسیع سه‌بعدی (۲۲۰۰ در ۲۲۰۰ واحد) با کوهستان، دشت زرد و بستر رود
    const size = 2200;
    const segs = 170;
    const geo = new THREE.PlaneGeometry(size, size, segs, segs);
    geo.rotateX(-Math.PI * 0.5);

    const pos = geo.attributes.position;
    const colors = [];
    const cDesert = new THREE.Color(0xdfb871);
    const cDesertWarm = new THREE.Color(0xcfa156);
    const cFoothill = new THREE.Color(0xb08a58);
    const cMountain = new THREE.Color(0x7c6855);
    const cPeak = new THREE.Color(0xbdb1a1);
    const cGreenBank = new THREE.Color(0x558736);
    const cWetSand = new THREE.Color(0x9b7946);
    const tmpCol = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = getTerrainHeight(x, z);
      pos.setY(i, y);

      const distRiver = Math.abs(z - riverCenterZ(x));

      if (y > 68) {
        tmpCol.copy(cMountain).lerp(cPeak, Math.min(1, (y - 68) / 85));
      } else if (y > 16) {
        tmpCol.copy(cFoothill).lerp(cMountain, (y - 16) / 52);
      } else if (distRiver < 22) {
        tmpCol.copy(cWetSand);
      } else if (distRiver < 40) {
        // فقط یک نوار باریک سبز در کنار رودخانه
        const gBlend = 1 - Math.abs(distRiver - 30) / 10;
        tmpCol.copy(cDesert).lerp(cGreenBank, Math.max(0, Math.min(1, gBlend * 0.92)));
      } else {
        const n = (Math.sin(x * 0.02) * Math.cos(z * 0.02) + 1) * 0.5;
        tmpCol.copy(cDesert).lerp(cDesertWarm, n * 0.55);
      }
      colors.push(tmpCol.r, tmpCol.g, tmpCol.b);
    }

    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: createSandTexture(THREE),
      roughness: 0.92,
      metalness: 0.03
    });
    const terrainMesh = new THREE.Mesh(geo, terrainMat);
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    // سطح آب رودخانه درون بستر گودشده
    const waterGeo = new THREE.PlaneGeometry(size, 64, 140, 2);
    waterGeo.rotateX(-Math.PI * 0.5);
    const wPos = waterGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const wx = wPos.getX(i);
      const wzOffset = wPos.getZ(i);
      wPos.setZ(i, riverCenterZ(wx) + wzOffset);
      wPos.setY(i, -3.2);
    }
    waterGeo.computeVertexNormals();
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x167b96,
      roughness: 0.18,
      metalness: 0.28,
      transparent: true,
      opacity: 0.88
    });
    waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.receiveShadow = true;
    scene.add(waterMesh);

    // بوته‌ها و درختچه‌های سبز فقط در نوار باریک کنار رودخانه
    const bushGeo = new THREE.DodecahedronGeometry(3.2, 0);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x457528, roughness: 0.9 });
    for (let x = -520; x <= 520; x += 26) {
      const rz = riverCenterZ(x);
      [-1, 1].forEach(side => {
        if (Math.random() < 0.45) return;
        const bx = x + (Math.random() - 0.5) * 14;
        const bz = rz + side * (25 + Math.random() * 11);
        const by = getTerrainHeight(bx, bz);
        const bush = new THREE.Mesh(bushGeo, bushMat);
        const sc = 0.65 + Math.random() * 0.85;
        bush.scale.set(sc, sc * 0.8, sc);
        bush.position.set(bx, by + sc * 1.4, bz);
        bush.castShadow = true;
        scene.add(bush);
      });
    }

    // خرابه‌های واقعی خشتی و گلی
    const adobeMat = new THREE.MeshStandardMaterial({
      map: createAdobeTexture(THREE),
      roughness: 0.94,
      metalness: 0.02
    });
    const brickMat = new THREE.MeshStandardMaterial({
      color: 0xc9965b,
      roughness: 0.9,
      metalness: 0.02
    });
    const mudMat = new THREE.MeshStandardMaterial({
      color: 0x9c7040,
      roughness: 0.96,
      metalness: 0.01
    });

    ruinGroups = [];
    RUINS_DATA.forEach(data => {
      const grp = buildMudBrickRuin(THREE, data, adobeMat, brickMat, mudMat);
      scene.add(grp);
      ruinGroups.push(grp);
    });

    isSceneBuilt = true;
  }

  // ساخت لایه ابرهای گذار روی صفحه
  function ensureCloudLayer() {
    if (cloudCanvas) return;
    const stage = document.getElementById("stage-village");
    if (!stage) return;
    cloudCanvas = document.createElement("canvas");
    cloudCanvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:60;pointer-events:none;";
    stage.appendChild(cloudCanvas);
    cloudCtx = cloudCanvas.getContext("2d");
  }

  function startClouds() {
    ensureCloudLayer();
    if (!cloudCanvas) return;
    cloudCanvas.width = window.innerWidth;
    cloudCanvas.height = window.innerHeight;
    cloudPuffs = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 7; c++) {
        cloudPuffs.push({
          nx: (c + 0.5) / 7 + (Math.random() - 0.5) * 0.08,
          ny: (r + 0.5) / 5 + (Math.random() - 0.5) * 0.08,
          rad: 165 + Math.random() * 90,
          speed: 0.8 + Math.random() * 0.4,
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
      cloudProgress = Math.min(1, cloudProgress + dt * 1.5);
      if (cloudProgress >= 1) { cloudPhase = "out"; cloudProgress = 0; }
    } else {
      cloudProgress = Math.min(1, cloudProgress + dt * 1.15);
      if (cloudProgress >= 1) { cloudActive = false; cloudCtx.clearRect(0, 0, w, h); return; }
    }

    for (const p of cloudPuffs) {
      let cx = p.nx * w;
      let cy = p.ny * h;
      let alpha = 0.96;

      if (cloudPhase === "in") {
        const ease = 1 - Math.pow(1 - cloudProgress, 3);
        const off = (1 - ease) * diag * 0.65 * p.speed;
        cx += (cx < w * 0.5 ? -off : off);
        cy += (cy < h * 0.5 ? -off * 0.4 : off * 0.4);
        alpha = Math.min(0.98, ease * 1.15);
      } else {
        const ease = Math.pow(cloudProgress, 2.2);
        const off = ease * diag * 0.85 * p.speed;
        cx += (cx < w * 0.5 ? -off : off);
        cy += (cy < h * 0.5 ? -off * 0.35 : off * 0.35);
        alpha = Math.max(0, 1 - ease * 1.05);
      }

      const r = p.rad * Math.max(w, h) / 600;
      const grad = cloudCtx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
      grad.addColorStop(0, p.bright ? `rgba(255,252,244,${alpha})` : `rgba(238,232,220,${alpha})`);
      grad.addColorStop(0.58, `rgba(214,205,190,${alpha * 0.78})`);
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
    const camY = Math.sin(CAM_PITCH) * camDist;
    const camOffsetZ = Math.cos(CAM_PITCH) * camDist;
    camera.position.set(targetX, camY, targetZ + camOffsetZ);
    camera.lookAt(targetX, 0, targetZ);
  }

  let lastTime = performance.now();
  function animate(now) {
    const dt = Math.min(0.05, (now - lastTime) * 0.001);
    lastTime = now;

    if (renderer && scene && camera) {
      updateCamera();
      if (waterMesh) {
        waterMesh.position.y = Math.sin(now * 0.0018) * 0.18;
      }
      renderer.render(scene, camera);
    }
    renderClouds(dt);
    animId = requestAnimationFrame(animate);
  }

  function showRuinInfo(ruin) {
    selectedRuinId = ruin.id;
    ruinGroups.forEach(g => {
      if (g.userData.ring) g.userData.ring.visible = g.userData.ruin.id === ruin.id;
    });
    const card = document.getElementById("village-ruin-card");
    if (!card) return;
    document.getElementById("ruin-card-title").textContent = `🏚️ ${ruin.title}`;
    document.getElementById("ruin-card-desc").textContent = ruin.note;
    card.classList.remove("hidden");
  }

  function hideRuinInfo() {
    selectedRuinId = null;
    ruinGroups.forEach(g => { if (g.userData.ring) g.userData.ring.visible = false; });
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
    const hits = raycaster.intersectObjects(ruinGroups, true);
    if (hits.length > 0) {
      let obj = hits[0].object;
      while (obj && !obj.userData.ruin) obj = obj.parent;
      if (obj && obj.userData.ruin) {
        if (api && api.playChime) api.playChime(587.33, 0.1);
        showRuinInfo(obj.userData.ruin);
        return;
      }
    }
    hideRuinInfo();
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
      const panSpeed = camDist * 0.00145;
      targetX = Math.max(-580, Math.min(580, targetX - dx * panSpeed));
      targetZ = Math.max(-280, Math.min(480, targetZ - dy * panSpeed * 1.25));
      dragStartX = e.clientX; dragStartY = e.clientY;
    });
    window.addEventListener("mouseup", e => {
      if (isDragging && !dragMoved) handleTap(e.clientX, e.clientY);
      isDragging = false;
    });

    canvas.addEventListener("wheel", e => {
      e.preventDefault();
      targetCamDist = Math.max(45, Math.min(950, targetCamDist + (e.deltaY > 0 ? 48 : -48)));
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
        const panSpeed = camDist * 0.0016;
        targetX = Math.max(-580, Math.min(580, targetX - dx * panSpeed));
        targetZ = Math.max(-280, Math.min(480, targetZ - dy * panSpeed * 1.25));
        dragStartX = e.touches[0].clientX; dragStartY = e.touches[0].clientY;
      } else if (e.touches.length === 2 && pinchStartDist > 0) {
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        targetCamDist = Math.max(45, Math.min(950, pinchStartCamDist * (pinchStartDist / Math.max(10, dist))));
      }
    }, { passive: true });

    canvas.addEventListener("touchend", e => {
      if (isDragging && !dragMoved && e.changedTouches.length === 1) {
        handleTap(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
      }
      isDragging = false; pinchStartDist = 0;
    });

    document.getElementById("btn-village-zoom-in").addEventListener("click", () => {
      targetCamDist = Math.max(45, targetCamDist * 0.72);
      if (api && api.playChime) api.playChime(622, 0.08);
    });
    document.getElementById("btn-village-zoom-out").addEventListener("click", () => {
      targetCamDist = Math.min(950, targetCamDist * 1.38);
      if (api && api.playChime) api.playChime(440, 0.08);
    });
    document.getElementById("btn-village-center").addEventListener("click", () => {
      targetX = 0; targetZ = 20; targetCamDist = 360;
      hideRuinInfo();
      if (api && api.playChime) api.playChime(523.25, 0.1);
    });
    document.getElementById("btn-village-back").addEventListener("click", () => {
      if (api && api.playChime) api.playChime(440, 0.09);
      close();
      if (api && api.onBackToWorld) api.onBackToWorld();
    });
    document.getElementById("btn-close-ruin-card").addEventListener("click", hideRuinInfo);
  }

  function close() {
    if (animId) cancelAnimationFrame(animId);
    animId = null;
    cloudActive = false;
    hideRuinInfo();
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
    async open(data) {
      playerData = data || {};
      const stage = document.getElementById("stage-village");
      if (!stage) return;
      stage.classList.remove("hidden");
      document.getElementById("village-hud-title").textContent =
        `${playerData.abadiName || "آبادی"} • ${playerData.city || ""}`;

      targetX = 0; targetZ = 20; camDist = 360; targetCamDist = 360;
      startClouds();

      try {
        const THREE = await loadThreeJS();
        buildScene(THREE);
        if (renderer && camera) {
          camera.aspect = window.innerWidth / window.innerHeight;
          camera.updateProjectionMatrix();
          renderer.setSize(window.innerWidth, window.innerHeight);
        }
      } catch (e) {}

      lastTime = performance.now();
      if (animId) cancelAnimationFrame(animId);
      animId = requestAnimationFrame(animate);
    },
    close
  };
})();
