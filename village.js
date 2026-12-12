/* =========================================================
   آبادینو | موتور سه‌بعدی واقعی WebGL (Three.js) — village.js
   زمین نامحدود کویری، دورنمایی بسیار باز (8500)، قفل حرکت به سمت کوه،
   جریان زنده آب رودخانه، فاصله واقعی آبادی همسایه‌ها و ابرهای گذار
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
  let waterMesh = null;
  let neighborGroups = [];
  let raycaster = null;
  let isSceneBuilt = false;

  // مرکز فعلی چانک زمین نامحدود
  let terrainCenterX = 0;
  let terrainCenterZ = 0;
  const TERRAIN_SIZE = 4400;
  const TERRAIN_SEGS = 110;
  const KM_TO_UNITS = 20; // هر ۱ کیلومتر واقعی = ۲۰ واحد سه‌بعدی

  // کنترل دوربین (Elevated Front View with Slight Downward Angle)
  // از ۴۵ (نمای نزدیک) تا ۸۵۰۰ (دورنمایی بسیار باز برای نمایش عمودی موبایل)
  let targetX = 0;
  let targetZ = 20;
  let camDist = 360;
  let targetCamDist = 360;
  const CAM_PITCH = 0.64;
  const NORTH_LIMIT_Z = -150; // جلوگیری از ورود دوربین به سمت کوه‌ها

  let isDragging = false;
  let dragMoved = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let pinchStartDist = 0;
  let pinchStartCamDist = 360;

  // لایه ابرهای گذار روی کل صفحه
  let cloudCanvas = null;
  let cloudCtx = null;
  let cloudActive = false;
  let cloudPhase = "in";
  let cloudProgress = 0;
  let cloudPuffs = [];
  let onCloudsCoveredCallback = null;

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

  function riverCenterZ(x) {
    return 48 + Math.sin(x * 0.0052) * 68 + Math.cos(x * 0.0019) * 38;
  }

  function getTerrainHeight(x, z) {
    let h =
      Math.sin(x * 0.014) * Math.cos(z * 0.014) * 2.2 +
      Math.sin(x * 0.032 + z * 0.025) * 0.85;

    // رشته‌کوه‌ها و کوهپایه در شمال (z منفی)
    if (z < -180) {
      const mFactor = Math.min(1, (-180 - z) / 480);
      const ridge1 = Math.abs(Math.sin(x * 0.0055 + 0.7)) * 130 + Math.cos(x * 0.014) * 38;
      const ridge2 = Math.abs(Math.sin(x * 0.018 - z * 0.007)) * 45;
      h += Math.pow(mFactor, 1.4) * (ridge1 + ridge2 + 50);
    }

    // بستر گودشده رودخانه
    const distRiver = Math.abs(z - riverCenterZ(x));
    if (distRiver < 34) {
      const t = 1 - distRiver / 34;
      h -= Math.pow(t, 1.8) * 11.5;
    }

    return h;
  }

  function createSandTexture(THREE) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const g = c.getContext("2d");
    g.fillStyle = "#e0c082";
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4200; i++) {
      g.fillStyle = Math.random() > 0.5 ? "rgba(255,244,214,0.18)" : "rgba(145,102,42,0.16)";
      g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(54, 54);
    return tex;
  }

  function createWaterFlowTexture(THREE) {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 128;
    const g = c.getContext("2d");
    g.fillStyle = "#167b96";
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = "rgba(186, 230, 253, 0.34)";
    for (let i = 0; i < 48; i++) {
      g.fillRect(Math.random() * 225, Math.random() * 124, 20 + Math.random() * 28, 2.5);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(42, 2);
    return tex;
  }

  function createLabelSprite(THREE, title, subtitle) {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 144;
    const g = c.getContext("2d");
    g.fillStyle = "rgba(15, 18, 25, 0.86)";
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
    sp.scale.set(140, 40, 1);
    return sp;
  }

  function updateInfiniteTerrain(cx, cz) {
    if (!terrainMesh || !waterMesh || !THREE_LIB) return;
    terrainCenterX = cx;
    terrainCenterZ = cz;
    terrainMesh.position.set(cx, 0, cz);
    waterMesh.position.set(cx, 0, cz);

    const pos = terrainMesh.geometry.attributes.position;
    const colAttr = terrainMesh.geometry.attributes.color;

    const cDesert = new THREE_LIB.Color(0xdfb871);
    const cDesertWarm = new THREE_LIB.Color(0xcfa156);
    const cFoothill = new THREE_LIB.Color(0xb08a58);
    const cMountain = new THREE_LIB.Color(0x7c6855);
    const cPeak = new THREE_LIB.Color(0xbdb1a1);
    const cGreenBank = new THREE_LIB.Color(0x558736);
    const cWetSand = new THREE_LIB.Color(0x9b7946);
    const tmpCol = new THREE_LIB.Color();

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const wx = lx + cx;
      const wz = lz + cz;
      const y = getTerrainHeight(wx, wz);
      pos.setY(i, y);

      const distRiver = Math.abs(wz - riverCenterZ(wx));
      if (y > 68) {
        tmpCol.copy(cMountain).lerp(cPeak, Math.min(1, (y - 68) / 85));
      } else if (y > 16) {
        tmpCol.copy(cFoothill).lerp(cMountain, (y - 16) / 52);
      } else if (distRiver < 22) {
        tmpCol.copy(cWetSand);
      } else if (distRiver < 40) {
        const gBlend = 1 - Math.abs(distRiver - 30) / 10;
        tmpCol.copy(cDesert).lerp(cGreenBank, Math.max(0, Math.min(1, gBlend * 0.92)));
      } else {
        const n = (Math.sin(wx * 0.02) * Math.cos(wz * 0.02) + 1) * 0.5;
        tmpCol.copy(cDesert).lerp(cDesertWarm, n * 0.55);
      }
      colAttr.setXYZ(i, tmpCol.r, tmpCol.g, tmpCol.b);
    }

    pos.needsUpdate = true;
    colAttr.needsUpdate = true;
    terrainMesh.geometry.computeVertexNormals();

    const wPos = waterMesh.geometry.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const lx = wPos.getX(i);
      const wx = lx + cx;
      const localBand = (i % 3) - 1;
      wPos.setZ(i, riverCenterZ(wx) - cz + localBand * 32);
      wPos.setY(i, -3.2);
    }
    wPos.needsUpdate = true;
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
      const gy = getTerrainHeight(wx, wz);
      grp.position.set(wx, gy, wz);
      grp.userData = {
        isNeighbor: true,
        neighbor: ab,
        distKm: Math.max(1, distKm)
      };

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
    renderer.toneMappingExposure = 1.06;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xdcc7a1);
    scene.fog = new THREE.FogExp2(0xdcc7a1, 0.00018);

    // برد دید بسیار بالا (26000) برای دورنمایی شدید در حالت عمودی موبایل
    camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 2, 26000);
    raycaster = new THREE.Raycaster();

    const hemiLight = new THREE.HemisphereLight(0xfff6dd, 0x8a6a3d, 0.72);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1cc, 1.35);
    sunLight.position.set(280, 420, 220);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 50;
    sunLight.shadow.camera.far = 1600;
    const dShadow = 380;
    sunLight.shadow.camera.left = -dShadow;
    sunLight.shadow.camera.right = dShadow;
    sunLight.shadow.camera.top = dShadow;
    sunLight.shadow.camera.bottom = -dShadow;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    // زمین نامحدود کویری
    const geo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, TERRAIN_SEGS, TERRAIN_SEGS);
    geo.rotateX(-Math.PI * 0.5);
    const colors = new Float32Array(geo.attributes.position.count * 3);
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: createSandTexture(THREE),
      roughness: 0.92,
      metalness: 0.03
    });
    terrainMesh = new THREE.Mesh(geo, terrainMat);
    terrainMesh.receiveShadow = true;
    scene.add(terrainMesh);

    // رودخانه همراه با بافت جریان متحرک آب
    const waterGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, 64, 140, 2);
    waterGeo.rotateX(-Math.PI * 0.5);
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x2294b3,
      map: createWaterFlowTexture(THREE),
      roughness: 0.16,
      metalness: 0.25,
      transparent: true,
      opacity: 0.9
    });
    waterMesh = new THREE.Mesh(waterGeo, waterMat);
    waterMesh.receiveShadow = true;
    scene.add(waterMesh);

    updateInfiniteTerrain(0, 0);

    // بوته‌های سبز فقط در حاشیه باریک کنار رودخانه
    const bushGeo = new THREE.DodecahedronGeometry(3.2, 0);
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x457528, roughness: 0.9 });
    for (let x = -650; x <= 650; x += 28) {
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
      scene.fog.density = Math.max(0.000025, 0.00032 - (camDist / 8500) * 0.00029);
    }

    const snap = 220;
    const desiredCX = Math.round(targetX / snap) * snap;
    const desiredCZ = Math.round(targetZ / snap) * snap;
    if (desiredCX !== terrainCenterX || desiredCZ !== terrainCenterZ) {
      updateInfiniteTerrain(desiredCX, desiredCZ);
    }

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
        waterMesh.position.y = Math.sin(now * 0.0018) * 0.16;
        if (waterMesh.material && waterMesh.material.map) {
          waterMesh.material.map.offset.x -= dt * 0.42;
        }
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
      // حرکت نامحدود به چپ، راست و عقب؛ قفل به سمت کوه (NORTH_LIMIT_Z)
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
      targetCamDist = Math.max(45, Math.min(8500, targetCamDist * factor));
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
        targetCamDist = Math.max(45, Math.min(8500, pinchStartCamDist * (pinchStartDist / Math.max(10, dist))));
      }
    }, { passive: true });

    canvas.addEventListener("touchend", e => {
      if (isDragging && !dragMoved && e.changedTouches.length === 1) {
        handleTap(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
      }
      isDragging = false; pinchStartDist = 0;
    });

    document.getElementById("btn-village-zoom-in").addEventListener("click", () => {
      targetCamDist = Math.max(45, targetCamDist * 0.65);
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
