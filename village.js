/* =========================================================
   آبادینو | موتور هماهنگ‌کننده صحنه سه‌بعدی آبادی (village.js)
   - وسعت ۱۰ × ۱۰ کیلومتر (۱۰۰٬۰۰۰ × ۱۰۰٬۰۰۰ واحد)
   - متصل به village-terrain.js، village-wildlife.js و village-audio.js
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
  let sunLight = null;
  let hemiLight = null;
  let lightningLight = null;
  let isSceneBuilt = false;

  // نصف ضلع مربع مرکزی قابل ساخت‌وساز = ۴۵۰۰ واحد (۹۰۰ × ۹۰۰ متر)
  let habitableHalfSize = 4500;
  let villageBuiltRadius = 0;

  let targetX = 0;
  let targetZ = 49500;
  let currentLookY = 0;
  let camDist = 2400;
  let targetCamDist = 2400;
  const MIN_CAM_DIST = 26;
  const MAX_CAM_DIST = 210000;

  const PAN_MIN_X = -58000;
  const PAN_MAX_X = 58000;
  const PAN_MIN_Z = -8000;
  const PAN_MAX_Z = 108000;

  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let pinchStartDist = 0;
  let pinchStartCamDist = 2400;

  let lastShadowCamX = 999999;
  let lastShadowCamZ = 999999;
  let lastShadowHalf = -1;

  let villageBuildings = [];
  let currentRainIntensity = 0;

  let cloudCanvas = null;
  let cloudCtx = null;
  let cloudActive = false;
  let cloudPhase = "in";
  let cloudProgress = 0;
  let cloudPuffs = [];
  let onCloudsCoveredCallback = null;

  function getTerrain() {
    return window.ABADINO_TERRAIN || null;
  }

  function getTerrainHeightSafe(x, z) {
    const t = getTerrain();
    return t ? t.getTerrainHeight(x, z, habitableHalfSize) : 0;
  }

  function riverCenterZSafe(x) {
    const t = getTerrain();
    return t ? t.riverCenterZ(x) : -180;
  }

  function squareDistSafe(x, z) {
    const t = getTerrain();
    return t ? t.squareDistFromCenter(x, z) : Math.max(Math.abs(x), Math.abs(z - 49500));
  }

  function isPointBuildableSafe(x, z) {
    const t = getTerrain();
    return t ? t.isPointBuildable(x, z, habitableHalfSize) : squareDistSafe(x, z) <= habitableHalfSize - 100;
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

  function hasMosqueBuilt() {
    return villageBuildings.some(b => b.type === "mosque");
  }

  function setupVillageHUD() {
    const backBtn = document.getElementById("btn-village-back");
    if (backBtn && backBtn.parentElement) {
      backBtn.parentElement.style.display = "none";
    }

    const oldCompass = document.getElementById("village-north-compass");
    if (oldCompass) oldCompass.remove();

    const zoomInBtn = document.getElementById("btn-village-zoom-in");
    if (!zoomInBtn || !zoomInBtn.parentElement) return;

    const compassBtn = document.createElement("button");
    compassBtn.id = "village-north-compass";
    compassBtn.className = "map-ctrl-btn";
    compassBtn.title = "جهت شمال و رودخانه";
    compassBtn.style.cssText =
      "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:4px 0;line-height:1;";
    compassBtn.innerHTML =
      '<svg width="11" height="11" viewBox="0 0 24 24">' +
      '<polygon points="12,2 20,20 12,15 4,20" fill="#f5b942"/>' +
      '</svg>' +
      '<span style="font-family:Vazirmatn,sans-serif;font-size:10px;font-weight:800;color:#fff6c4;">شمال</span>';

    compassBtn.addEventListener("click", () => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      targetX = 0;
      targetZ = riverCenterZSafe(0);
      targetCamDist = 520;
      if (api && api.playChime) api.playChime(587.33, 0.08);
    });

    zoomInBtn.parentElement.insertBefore(compassBtn, zoomInBtn);
  }

  function updateShadowFrustum() {
    if (!sunLight) return;
    const shouldCastShadow = camDist < 20000;
    if (sunLight.castShadow !== shouldCastShadow) {
      sunLight.castShadow = shouldCastShadow;
    }
    if (shouldCastShadow) {
      const shadowHalf = Math.min(6500, Math.max(300, Math.round((camDist * 1.35) / 100) * 100));
      const movedEnough = Math.abs(targetX - lastShadowCamX) > shadowHalf * 0.14 ||
                          Math.abs(targetZ - lastShadowCamZ) > shadowHalf * 0.14 ||
                          Math.abs(shadowHalf - lastShadowHalf) > 160;
      if (movedEnough) {
        lastShadowCamX = targetX;
        lastShadowCamZ = targetZ;
        lastShadowHalf = shadowHalf;
        sunLight.shadow.camera.left = -shadowHalf;
        sunLight.shadow.camera.right = shadowHalf;
        sunLight.shadow.camera.top = shadowHalf;
        sunLight.shadow.camera.bottom = -shadowHalf;
        sunLight.shadow.camera.updateProjectionMatrix();
        sunLight.target.position.set(targetX, currentLookY, targetZ);
      }
    }
  }

  function buildScene(THREE) {
    if (isSceneBuilt) return;
    THREE_LIB = THREE;

    const t = getTerrain();
    const centerX = t ? t.VALLEY_CENTER_X : 0;
    const centerZ = t ? t.VALLEY_CENTER_Z : 49500;
    const half = t ? t.VALLEY_HALF : 50000;

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd1b88a);

    camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 3, 520000);

    hemiLight = new THREE.HemisphereLight(0xfff8e6, 0x8f6f42, 0.8);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfff3d4, 1.48);
    sunLight.position.set(4200, 6500, centerZ + 3500);
    sunLight.target.position.set(centerX, 0, centerZ);
    scene.add(sunLight.target);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 100;
    sunLight.shadow.camera.far = 65000;
    sunLight.shadow.bias = -0.0004;
    scene.add(sunLight);

    lightningLight = new THREE.DirectionalLight(0xdbeafe, 0);
    lightningLight.position.set(centerX, 18000, centerZ);
    scene.add(lightningLight);

    if (t) {
      t.buildScene(THREE, scene, renderer, habitableHalfSize);
    }

    if (window.ABADINO_WILDLIFE) {
      window.ABADINO_WILDLIFE.buildAll(THREE, {
        scene,
        valleyCenterX: centerX,
        valleyCenterZ: centerZ,
        valleyHalf: half,
        habitableHalfSize,
        getTerrainHeight: getTerrainHeightSafe,
        riverCenterZ: riverCenterZSafe,
        riverHalfWidth: t ? t.riverHalfWidth : null,
        squareDistFromCenter: squareDistSafe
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
        if (onCloudsCoveredCallback) { const cb = onCloudsCoveredCallback; onCloudsCoveredCallback = null; cb(); }
        cloudPhase = "out";
        cloudProgress = 0;
      }
    } else {
      cloudProgress = Math.min(1, cloudProgress + dt * 1.15);
      if (cloudProgress >= 1) { cloudActive = false; cloudCtx.clearRect(0, 0, w, h); return; }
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

  function updateCamera(dt) {
    if (!camera) return;
    const smooth = 1 - Math.exp(-9.5 * dt);
    camDist += (targetCamDist - camDist) * smooth;

    const desiredGroundY = Math.max(0, getTerrainHeightSafe(targetX, targetZ));
    currentLookY += (desiredGroundY - currentLookY) * smooth;

    const zoomRatio = Math.min(1, Math.max(0, (camDist - 1200) / 160000));
    const pitch = 0.60 + zoomRatio * 0.68;

    const camY = currentLookY + Math.sin(pitch) * camDist;
    const camOffsetZ = Math.cos(pitch) * camDist;
    camera.position.set(targetX, camY, targetZ + camOffsetZ);
    camera.lookAt(targetX, currentLookY, targetZ);
  }

  let lastTime = performance.now();
  function animate(now) {
    const dt = Math.min(0.05, (now - lastTime) * 0.001);
    lastTime = now;
    const nowSec = now * 0.001;

    if (renderer && scene && camera) {
      updateCamera(dt);
      updateShadowFrustum();

      const t = getTerrain();
      if (t) {
        t.update(dt, nowSec, {
          THREE: THREE_LIB,
          scene,
          camera,
          sunLight,
          hemiLight,
          lightningLight,
          targetX,
          targetZ,
          currentLookY,
          camDist,
          onLightning: () => {
            if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.playThunder();
            if (api && api.onLightningFlash) api.onLightningFlash();
          },
          onWeatherRainChange: r => {
            currentRainIntensity = r;
          }
        });
      }

      if (window.ABADINO_AUDIO) {
        window.ABADINO_AUDIO.updateScheduledEvents(new Date(), hasMosqueBuilt());
        window.ABADINO_AUDIO.updateSpatial(dt, {
          targetX,
          targetZ,
          camDist,
          minCamDist: MIN_CAM_DIST,
          riverZAtX: riverCenterZSafe(targetX),
          rainIntensity: currentRainIntensity,
          buildings: villageBuildings
        });
      }

      if (window.ABADINO_WILDLIFE) {
        window.ABADINO_WILDLIFE.update(dt, nowSec, {
          camDist,
          targetX,
          targetZ,
          valleyCenterX: t ? t.VALLEY_CENTER_X : 0,
          valleyCenterZ: t ? t.VALLEY_CENTER_Z : 49500,
          valleyHalf: t ? t.VALLEY_HALF : 50000,
          villageBuiltRadius,
          getTerrainHeight: getTerrainHeightSafe,
          riverCenterZ: riverCenterZSafe,
          riverHalfWidth: t ? t.riverHalfWidth : null,
          squareDistFromCenter: squareDistSafe
        });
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
      if (cloudCanvas) { cloudCanvas.width = window.innerWidth; cloudCanvas.height = window.innerHeight; }
    });

    canvas.addEventListener("mousedown", e => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      isDragging = true; dragStartX = e.clientX; dragStartY = e.clientY;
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
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      const factor = e.deltaY > 0 ? 1.24 : 0.78;
      targetCamDist = Math.max(MIN_CAM_DIST, Math.min(MAX_CAM_DIST, targetCamDist * factor));
    }, { passive: false });

    canvas.addEventListener("touchstart", e => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      if (e.touches.length === 1) {
        isDragging = true; dragStartX = e.touches[0].clientX; dragStartY = e.touches[0].clientY;
      } else if (e.touches.length === 2) {
        isDragging = false;
        pinchStartDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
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
        const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        targetCamDist = Math.max(MIN_CAM_DIST, Math.min(MAX_CAM_DIST, pinchStartCamDist * (pinchStartDist / Math.max(10, dist))));
      }
    }, { passive: true });

    canvas.addEventListener("touchend", () => { isDragging = false; pinchStartDist = 0; });

    document.getElementById("btn-village-zoom-in").addEventListener("click", () => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      targetCamDist = Math.max(MIN_CAM_DIST, targetCamDist * 0.64);
      if (api && api.playChime) api.playChime(622, 0.08);
    });
    document.getElementById("btn-village-zoom-out").addEventListener("click", () => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      targetCamDist = Math.min(MAX_CAM_DIST, targetCamDist * 1.55);
      if (api && api.playChime) api.playChime(440, 0.08);
    });
    document.getElementById("btn-village-center").addEventListener("click", () => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      const t = getTerrain();
      targetX = t ? t.VALLEY_CENTER_X : 0;
      targetZ = t ? t.VALLEY_CENTER_Z : 49500;
      targetCamDist = 6500;
      if (api && api.playChime) api.playChime(523.25, 0.1);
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
    if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.stopAll();
    if (cloudCtx && cloudCanvas) cloudCtx.clearRect(0, 0, cloudCanvas.width, cloudCanvas.height);
    const stage = document.getElementById("stage-village");
    if (stage) stage.classList.add("hidden");
  }

  return {
    init(callbacks) {
      api = callbacks;
      canvas = document.getElementById("village-canvas");
      if (!canvas) return;
      setupVillageHUD();
      bindControls();
    },
    setVillageBuiltRadius(r) {
      villageBuiltRadius = Math.max(0, Number(r) || 0);
    },
    getHabitableHalfSize() {
      return habitableHalfSize;
    },
    setHabitableHalfSize(r) {
      const t = getTerrain();
      const maxHalf = (t ? t.VALLEY_HALF : 50000) - 3000;
      habitableHalfSize = Math.max(2000, Math.min(maxHalf, Number(r) || 4500));
    },
    getHabitableRadius() {
      return habitableHalfSize;
    },
    setHabitableRadius(r) {
      this.setHabitableHalfSize(r);
    },
    isPointBuildable: isPointBuildableSafe,
    registerBuilding(id, type, x, z) {
      const idx = villageBuildings.findIndex(b => b.id === id);
      const item = { id, type, x, z };
      if (idx >= 0) villageBuildings[idx] = item;
      else villageBuildings.push(item);
    },
    setBuildings(list) {
      villageBuildings = Array.isArray(list) ? list.slice() : [];
    },
    playCaravanSound() {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.playCaravan();
    },
    setLocation(lat, lon) {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.setLocation(lat, lon);
    },
    openWithClouds(data, worldAbadisList, onSwitchScreen) {
      playerData = data || {};
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.resolvePlayerLocation(playerData);
      const t = getTerrain();
      targetX = t ? t.VALLEY_CENTER_X : 0;
      targetZ = t ? t.VALLEY_CENTER_Z : 49500;
      currentLookY = 2;
      camDist = 3200;
      targetCamDist = 3200;

      const threePromise = loadThreeJS();

      startCloudTransition(async () => {
        if (onSwitchScreen) onSwitchScreen();
        setupVillageHUD();
        const stage = document.getElementById("stage-village");
        if (stage) stage.classList.remove("hidden");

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
