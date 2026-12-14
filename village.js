/* =========================================================
   آبادینو | موتور هماهنگ‌کننده صحنه سه‌بعدی آبادی (village.js)
   - اتصال به economy، citizens و hud با حفظ مقیاس اصلی
   - نمایش نشانگر خط صاف متمایز برای راه اصلی از دور و راه کاروان‌رو ظریف در زوم نزدیک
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

  // نشانگر راه اصلی از دور و راه کاروان‌رو ظریف در نزدیک
  let distantRoadLine = null;
  let caravanTrackMesh = null;
  let roadBeaconPulse = 0;

  let habitableHalfSize = 4500;
  let villageBuiltRadius = 0;

  let unlockedMinX = -50000;
  let unlockedMaxX = 50000;
  const PAN_MIN_Z = -48000;
  const PAN_MAX_Z = 56000;

  let targetX = 0;
  let targetZ = 0;
  let currentLookY = 0;
  let camDist = 180000;
  let targetCamDist = 180000;
  const MIN_CAM_DIST = 26;

  let userPitchOffset = 0;
  let targetPitchOffset = 0;
  let lastCamNear = 3;

  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;

  let twoFingerMode = null;
  let pinchStartDist = 0;
  let pinchStartCamDist = 180000;
  let twoFingerStartY0 = 0;
  let twoFingerStartY1 = 0;
  let twoFingerPrevCenterY = 0;

  let lastShadowCamX = 999999;
  let lastShadowCamZ = 999999;
  let lastShadowHalf = -1;

  let villageBuildings = [];
  let currentRainIntensity = 0;

  let ambCtx = null;
  let ambMasterGain = null;
  let ambWindGain = null;
  let ambWindFilter = null;
  let riverSynthGain = null;
  let ambTimer = 0;
  let ambRunning = false;
  let bgmWasPlaying = false;
  let riverAudio = null;
  let riverAudioUnlocked = false;

  let cloudCanvas = null;
  let cloudCtx = null;
  let cloudActive = false;
  let cloudPhase = "in";
  let cloudProgress = 0;
  let cloudPuffs = [];
  let onCloudsCoveredCallback = null;
  let onCloudsClearedCallback = null;

  function getTerrain() {
    return window.ABADINO_TERRAIN || null;
  }

  function getTerrainHeightSafe(x, z) {
    const t = getTerrain();
    return t ? t.getTerrainHeight(x, z, habitableHalfSize) : 0;
  }

  function riverCenterZSafe(x) {
    const t = getTerrain();
    return t ? t.riverCenterZ(x) : 50000;
  }

  function riverHalfWidthSafe(x) {
    const t = getTerrain();
    return t && typeof t.riverHalfWidth === "function" ? t.riverHalfWidth(x) : 1100;
  }

  function squareDistSafe(x, z) {
    const t = getTerrain();
    return t ? t.squareDistFromCenter(x, z) : Math.max(Math.abs(x), Math.abs(z));
  }

  function isPointBuildableSafe(x, z) {
    const t = getTerrain();
    if (t && t.isPointBuildable(x, z, habitableHalfSize)) return true;
    return x >= unlockedMinX + 500 && x <= unlockedMaxX - 500 && z >= -42000 && z <= 46000;
  }

  function getDynamicMaxCamDist() {
    const halfSpan = Math.max(50000, (unlockedMaxX - unlockedMinX) * 0.5) + 8000;
    const aspect = camera ? camera.aspect : (window.innerWidth / Math.max(1, window.innerHeight));
    const vFovRad = (46 * Math.PI) / 180;
    const tanHalfV = Math.tan(vFovRad * 0.5);
    const distV = halfSpan / tanHalfV;
    const distH = halfSpan / Math.max(0.22, tanHalfV * aspect);
    return Math.min(340000, Math.max(155000, Math.max(distV, distH) * 1.04));
  }

  function pauseMenuBgm() {
    const bgm = document.getElementById("bgm-audio");
    if (bgm && !bgm.paused) {
      bgmWasPlaying = true;
      bgm.pause();
    }
  }

  function resumeMenuBgm() {
    const bgm = document.getElementById("bgm-audio");
    if (bgm && bgmWasPlaying) {
      bgmWasPlaying = false;
      bgm.play().catch(() => {});
    }
  }

  function getAmbientVolumeScale() {
    try {
      const s = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null");
      if (s && s.muted) return 0;
      const m = s ? (Number(s.masterVol) || 85) / 100 : 0.85;
      const sfx = s ? (Number(s.sfxVol) || 80) / 100 : 0.8;
      return Math.max(0, Math.min(1, m * sfx));
    } catch (e) {
      return 0.75;
    }
  }

  function ensureRiverAudio() {
    if (!riverAudio) {
      riverAudio = new Audio("river.mp3");
      riverAudio.loop = true;
      riverAudio.preload = "auto";
      riverAudio.volume = 0;
    }
    if (!riverAudioUnlocked) {
      riverAudio.play().then(() => {
        riverAudioUnlocked = true;
      }).catch(() => {});
    }
  }

  function stopRiverAudio() {
    if (riverAudio) {
      try {
        riverAudio.pause();
        riverAudio.currentTime = 0;
        riverAudio.volume = 0;
      } catch (e) {}
    }
    riverAudioUnlocked = false;
  }

  function updateRiverAudio(dt) {
    const volScale = getAmbientVolumeScale();
    const rz = riverCenterZSafe(targetX);
    const rw = riverHalfWidthSafe(targetX);
    const distToWaterEdge = Math.max(0, Math.abs(targetZ - rz) - rw);

    let targetVol = 0;
    if (distToWaterEdge < 4200 && camDist < 12000 && volScale > 0.001) {
      const horizFactor = 1 - Math.min(1, distToWaterEdge / 4200);
      const zoomFactor = 1 - Math.min(1, Math.max(0, (camDist - 500) / 11500));
      targetVol = Math.max(0, Math.min(0.68, horizFactor * zoomFactor * volScale * 0.8));
    }

    if (riverAudio) {
      if (targetVol > 0.005 && riverAudio.paused) {
        riverAudio.play().catch(() => {});
      }
      const nextVol = riverAudio.volume + (targetVol - riverAudio.volume) * Math.min(1, dt * 5.0);
      riverAudio.volume = Math.max(0, Math.min(1, nextVol));
      if (riverAudio.volume < 0.002 && targetVol === 0 && !riverAudio.paused) {
        riverAudio.pause();
      }
    }

    if (riverSynthGain && ambCtx) {
      const synthTarget = targetVol * 0.22;
      riverSynthGain.gain.value += (synthTarget - riverSynthGain.gain.value) * Math.min(1, dt * 4.5);
    }
  }

  function ensureAmbientAudio() {
    ensureRiverAudio();
    if (ambRunning) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!ambCtx) ambCtx = new AudioCtx();
      if (ambCtx.state === "suspended") ambCtx.resume();

      ambMasterGain = ambCtx.createGain();
      ambMasterGain.gain.value = 0.0001;
      ambMasterGain.connect(ambCtx.destination);

      const bufferSize = ambCtx.sampleRate * 2;
      const noiseBuf = ambCtx.createBuffer(1, bufferSize, ambCtx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.02 * white) / 1.02;
        lastOut = data[i];
        data[i] *= 2.5;
      }

      const noiseSrc = ambCtx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      ambWindFilter = ambCtx.createBiquadFilter();
      ambWindFilter.type = "lowpass";
      ambWindFilter.frequency.value = 340;

      ambWindGain = ambCtx.createGain();
      ambWindGain.gain.value = 0.06;

      noiseSrc.connect(ambWindFilter);
      ambWindFilter.connect(ambWindGain);
      ambWindGain.connect(ambMasterGain);

      const riverSrc = ambCtx.createBufferSource();
      riverSrc.buffer = noiseBuf;
      riverSrc.loop = true;
      const riverFilter = ambCtx.createBiquadFilter();
      riverFilter.type = "bandpass";
      riverFilter.frequency.value = 620;
      riverFilter.Q.value = 0.65;
      riverSynthGain = ambCtx.createGain();
      riverSynthGain.gain.value = 0.0001;
      riverSrc.connect(riverFilter);
      riverFilter.connect(riverSynthGain);
      riverSynthGain.connect(ambCtx.destination);

      noiseSrc.start();
      riverSrc.start();

      ambRunning = true;
    } catch (e) {}
  }

  function stopAmbientAudio() {
    ambRunning = false;
    stopRiverAudio();
    if (ambCtx) {
      try { ambCtx.close(); } catch (e) {}
      ambCtx = null;
      ambMasterGain = null;
      ambWindGain = null;
      ambWindFilter = null;
      riverSynthGain = null;
    }
  }

  function playGentleDayBird(vol) {
    if (!ambCtx || !ambMasterGain || vol <= 0.001) return;
    const now = ambCtx.currentTime;
    const osc = ambCtx.createOscillator();
    const g = ambCtx.createGain();
    const baseFreq = 2100 + Math.random() * 1500;
    osc.type = "sine";
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.28, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.9, now + 0.2);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.022 * vol, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.23);
    osc.connect(g);
    g.connect(ambMasterGain);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  function playGentleCrow(vol) {
    if (!ambCtx || !ambMasterGain || vol <= 0.001) return;
    const now = ambCtx.currentTime;
    for (let c = 0; c < 2; c++) {
      const t0 = now + c * 0.24;
      const osc = ambCtx.createOscillator();
      const g = ambCtx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(480 + Math.random() * 70, t0);
      osc.frequency.exponentialRampToValueAtTime(310, t0 + 0.14);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.014 * vol, t0 + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
      osc.connect(g);
      g.connect(ambMasterGain);
      osc.start(t0);
      osc.stop(t0 + 0.18);
    }
  }

  function playGentleNightCricket(vol) {
    if (!ambCtx || !ambMasterGain || vol <= 0.001) return;
    const now = ambCtx.currentTime;
    for (let p = 0; p < 3; p++) {
      const t0 = now + p * 0.075;
      const osc = ambCtx.createOscillator();
      const g = ambCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(4200 + Math.random() * 250, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.015 * vol, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.055);
      osc.connect(g);
      g.connect(ambMasterGain);
      osc.start(t0);
      osc.stop(t0 + 0.06);
    }
  }

  function playGentleNightOwl(vol) {
    if (!ambCtx || !ambMasterGain || vol <= 0.001) return;
    const now = ambCtx.currentTime;
    const notes = [
      { t: 0, dur: 0.24, f1: 540, f2: 470 },
      { t: 0.34, dur: 0.36, f1: 510, f2: 410 }
    ];
    notes.forEach(n => {
      const t0 = now + n.t;
      const osc = ambCtx.createOscillator();
      const g = ambCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(n.f1, t0);
      osc.frequency.exponentialRampToValueAtTime(n.f2, t0 + n.dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.022 * vol, t0 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + n.dur + 0.04);
      osc.connect(g);
      g.connect(ambMasterGain);
      osc.start(t0);
      osc.stop(t0 + n.dur + 0.05);
    });
  }

  function updateAmbientAudio(dt) {
    updateRiverAudio(dt);
    if (!ambRunning || !ambCtx || !ambMasterGain) return;
    const vol = getAmbientVolumeScale();
    const now = new Date();
    const hour = now.getHours() + now.getMinutes() / 60;
    const isNight = Math.sin(((hour - 6) / 12) * Math.PI) <= 0;

    const targetMaster = vol * 0.65;
    ambMasterGain.gain.value += (targetMaster - ambMasterGain.gain.value) * Math.min(1, dt * 2.5);
    if (ambWindFilter) {
      const targetFreq = isNight ? 240 : 420;
      ambWindFilter.frequency.value += (targetFreq - ambWindFilter.frequency.value) * Math.min(1, dt * 1.5);
    }

    ambTimer -= dt;
    if (ambTimer <= 0) {
      if (isNight) {
        if (Math.random() < 0.28) {
          playGentleNightOwl(vol);
          ambTimer = 2.2 + Math.random() * 2.5;
        } else {
          playGentleNightCricket(vol);
          ambTimer = 1.0 + Math.random() * 1.8;
        }
      } else {
        if (Math.random() < 0.25) {
          playGentleCrow(vol);
          ambTimer = 2.0 + Math.random() * 2.6;
        } else {
          playGentleDayBird(vol);
          ambTimer = 1.3 + Math.random() * 2.2;
        }
      }
    }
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

  function buildRoadVisuals(THREE) {
    if (!scene) return;
    if (distantRoadLine) scene.remove(distantRoadLine);
    if (caravanTrackMesh) scene.remove(caravanTrackMesh);

    // ۱. خط صاف متمایز برای تشخیص واضح راه اصلی از دور
    const pts = [];
    for (let x = -48000; x <= 48000; x += 2000) {
      const y = getTerrainHeightSafe(x, 0) + 18;
      pts.push(new THREE.Vector3(x, y, 0));
    }
    const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xe67e22,
      transparent: true,
      opacity: 0.92
    });
    distantRoadLine = new THREE.Line(lineGeo, lineMat);
    scene.add(distantRoadLine);

    // ۲. مسیر کاروان‌رو ظریف و متناسب با اندازه کاروان‌ها در زوم نزدیک
    const trackGeo = new THREE.PlaneGeometry(96000, 290, 64, 1);
    trackGeo.rotateX(-Math.PI * 0.5);
    const posAttr = trackGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      posAttr.setY(i, getTerrainHeightSafe(vx, vz) + 3.5);
    }
    trackGeo.computeVertexNormals();

    const trackMat = new THREE.MeshStandardMaterial({
      color: 0x9c7444,
      roughness: 0.94,
      transparent: true,
      opacity: 0.55
    });
    caravanTrackMesh = new THREE.Mesh(trackGeo, trackMat);
    caravanTrackMesh.receiveShadow = true;
    scene.add(caravanTrackMesh);
  }

  function updateRoadVisualsVisibility(dt) {
    if (!distantRoadLine || !caravanTrackMesh) return;
    const isFar = camDist > 16000;
    const isNearCaravan = camDist <= 16000;

    distantRoadLine.visible = isFar || roadBeaconPulse > 0;
    caravanTrackMesh.visible = isNearCaravan;

    if (roadBeaconPulse > 0) {
      roadBeaconPulse = Math.max(0, roadBeaconPulse - dt);
      distantRoadLine.material.color.setHex(roadBeaconPulse > 0 ? 0xfde047 : 0xe67e22);
    }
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
    compassBtn.title = "شمال";
    compassBtn.style.cssText =
      "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:3px 0;line-height:1;";
    compassBtn.innerHTML =
      '<svg width="10" height="10" viewBox="0 0 24 24">' +
      '<polygon points="12,2 20,20 12,15 4,20" fill="#f5b942"/>' +
      '</svg>' +
      '<span style="font-family:Vazirmatn,sans-serif;font-size:9px;font-weight:800;color:#fff6c4;">شمال</span>';

    compassBtn.addEventListener("click", () => {});

    zoomInBtn.parentElement.insertBefore(compassBtn, zoomInBtn);
  }

  function updateShadowFrustum() {
    if (!sunLight) return;
    const shouldCastShadow = camDist < 16000;
    if (sunLight.castShadow !== shouldCastShadow) {
      sunLight.castShadow = shouldCastShadow;
    }
    if (shouldCastShadow) {
      const shadowHalf = Math.min(5500, Math.max(300, Math.round((camDist * 1.25) / 100) * 100));
      const movedEnough = Math.abs(targetX - lastShadowCamX) > shadowHalf * 0.16 ||
                          Math.abs(targetZ - lastShadowCamZ) > shadowHalf * 0.16 ||
                          Math.abs(shadowHalf - lastShadowHalf) > 200;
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
    const centerZ = t ? t.VALLEY_CENTER_Z : 0;
    const half = t ? t.VALLEY_HALF : 50000;

    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xd4b06c);
    scene.fog = new THREE.FogExp2(0xd4b06c, 0.0000022);

    camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 3, 950000);

    hemiLight = new THREE.HemisphereLight(0xfff8e6, 0x8f6f42, 0.84);
    scene.add(hemiLight);

    sunLight = new THREE.DirectionalLight(0xfff3d4, 1.5);
    sunLight.position.set(4200, 6500, centerZ + 3500);
    sunLight.target.position.set(centerX, 0, centerZ);
    scene.add(sunLight.target);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 1024;
    sunLight.shadow.mapSize.height = 1024;
    sunLight.shadow.camera.near = 100;
    sunLight.shadow.camera.far = 65000;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    lightningLight = new THREE.DirectionalLight(0xdbeafe, 0);
    lightningLight.position.set(centerX, 18000, centerZ);
    scene.add(lightningLight);

    if (t) {
      t.buildScene(THREE, scene, renderer, habitableHalfSize);
    }

    buildRoadVisuals(THREE);

    if (window.ABADINO_WILDLIFE) {
      try {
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
      } catch (e) {}
    }

    if (window.ABADINO_CITIZENS) {
      try {
        window.ABADINO_CITIZENS.buildAll(THREE, {
          scene,
          getTerrainHeight: getTerrainHeightSafe
        });
      } catch (e) {}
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

  function startCloudTransition(onCovered, onCleared) {
    ensureCloudLayer();
    cloudCanvas.width = window.innerWidth;
    cloudCanvas.height = window.innerHeight;
    onCloudsCoveredCallback = onCovered;
    onCloudsClearedCallback = onCleared || null;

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
      if (cloudProgress >= 1) {
        cloudActive = false;
        cloudCtx.clearRect(0, 0, w, h);
        if (onCloudsClearedCallback) {
          const clearedCb = onCloudsClearedCallback;
          onCloudsClearedCallback = null;
          clearedCb();
        }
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

  function updateCamera(dt) {
    if (!camera) return;
    const smooth = 1 - Math.exp(-9.5 * dt);
    const maxDist = getDynamicMaxCamDist();
    targetCamDist = Math.max(MIN_CAM_DIST, Math.min(maxDist, targetCamDist));
    camDist += (targetCamDist - camDist) * smooth;
    userPitchOffset += (targetPitchOffset - userPitchOffset) * smooth;

    const desiredNear = Math.max(3, Math.min(4000, camDist * 0.025));
    if (Math.abs(desiredNear - lastCamNear) > lastCamNear * 0.18) {
      lastCamNear = desiredNear;
      camera.near = desiredNear;
      camera.far = Math.max(380000, camDist * 6.0);
      camera.updateProjectionMatrix();
    }

    const desiredGroundY = Math.max(0, getTerrainHeightSafe(targetX, targetZ));
    currentLookY += (desiredGroundY - currentLookY) * smooth;

    const zoomRatio = Math.min(1, Math.max(0, (camDist - 1200) / Math.max(10000, maxDist - 1200)));
    const basePitch = 0.60 + zoomRatio * 0.68;
    const pitch = Math.max(0.14, Math.min(basePitch, basePitch + userPitchOffset));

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
      updateRoadVisualsVisibility(dt);
      updateShadowFrustum();
      updateAmbientAudio(dt);

      if (window.ABADINO_ECONOMY) {
        window.ABADINO_ECONOMY.tick(dt);
      }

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
          riverZAtX: 9999999,
          rainIntensity: currentRainIntensity,
          buildings: villageBuildings
        });
      }

      if (window.ABADINO_WILDLIFE) {
        try {
          window.ABADINO_WILDLIFE.update(dt, nowSec, {
            camDist,
            targetX,
            targetZ,
            valleyCenterX: t ? t.VALLEY_CENTER_X : 0,
            valleyCenterZ: t ? t.VALLEY_CENTER_Z : 0,
            valleyHalf: t ? t.VALLEY_HALF : 50000,
            habitableHalfSize,
            villageBuiltRadius,
            getTerrainHeight: getTerrainHeightSafe,
            riverCenterZ: riverCenterZSafe,
            riverHalfWidth: t ? t.riverHalfWidth : null,
            squareDistFromCenter: squareDistSafe
          });
        } catch (e) {}
      }

      if (window.ABADINO_CITIZENS) {
        try {
          window.ABADINO_CITIZENS.update(dt, nowSec, {
            camDist,
            targetX,
            targetZ
          });
        } catch (e) {}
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
      ensureAmbientAudio();
      isDragging = true; dragStartX = e.clientX; dragStartY = e.clientY;
    });
    window.addEventListener("mousemove", e => {
      if (!isDragging) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      const panSpeed = camDist * 0.0016;
      targetX = Math.max(unlockedMinX, Math.min(unlockedMaxX, targetX - dx * panSpeed));
      targetZ = Math.max(PAN_MIN_Z, Math.min(PAN_MAX_Z, targetZ - dy * panSpeed * 1.25));
      dragStartX = e.clientX; dragStartY = e.clientY;
    });
    window.addEventListener("mouseup", () => { isDragging = false; });

    canvas.addEventListener("wheel", e => {
      e.preventDefault();
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      ensureAmbientAudio();
      const maxDist = getDynamicMaxCamDist();
      const factor = e.deltaY > 0 ? 1.24 : 0.78;
      targetCamDist = Math.max(MIN_CAM_DIST, Math.min(maxDist, targetCamDist * factor));
    }, { passive: false });

    canvas.addEventListener("touchstart", e => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      ensureAmbientAudio();
      if (e.touches.length === 1) {
        isDragging = true;
        twoFingerMode = null;
        dragStartX = e.touches[0].clientX;
        dragStartY = e.touches[0].clientY;
      } else if (e.touches.length === 2) {
        isDragging = false;
        twoFingerMode = null;
        pinchStartDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        pinchStartCamDist = targetCamDist;
        twoFingerStartY0 = e.touches[0].clientY;
        twoFingerStartY1 = e.touches[1].clientY;
        twoFingerPrevCenterY = (twoFingerStartY0 + twoFingerStartY1) * 0.5;
      }
    }, { passive: true });

    canvas.addEventListener("touchmove", e => {
      if (e.touches.length === 1 && isDragging) {
        const dx = e.touches[0].clientX - dragStartX;
        const dy = e.touches[0].clientY - dragStartY;
        const panSpeed = camDist * 0.00175;
        targetX = Math.max(unlockedMinX, Math.min(unlockedMaxX, targetX - dx * panSpeed));
        targetZ = Math.max(PAN_MIN_Z, Math.min(PAN_MAX_Z, targetZ - dy * panSpeed * 1.25));
        dragStartX = e.touches[0].clientX;
        dragStartY = e.touches[0].clientY;
      } else if (e.touches.length === 2 && pinchStartDist > 0) {
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        const y0 = e.touches[0].clientY;
        const y1 = e.touches[1].clientY;
        const centerY = (y0 + y1) * 0.5;

        if (!twoFingerMode) {
          const distDelta = Math.abs(dist - pinchStartDist);
          const dy0 = y0 - twoFingerStartY0;
          const dy1 = y1 - twoFingerStartY1;
          const bothSameVert = (dy0 * dy1 > 0) && Math.abs(dy0) > 10 && Math.abs(dy1) > 10;
          const avgVert = Math.abs((dy0 + dy1) * 0.5);

          if (bothSameVert && avgVert > distDelta * 1.45 && avgVert > 16) {
            twoFingerMode = "tilt";
            twoFingerPrevCenterY = centerY;
          } else if (distDelta > 12) {
            twoFingerMode = "zoom";
          }
        }

        if (twoFingerMode === "zoom") {
          const maxDist = getDynamicMaxCamDist();
          targetCamDist = Math.max(MIN_CAM_DIST, Math.min(maxDist, pinchStartCamDist * (pinchStartDist / Math.max(10, dist))));
        } else if (twoFingerMode === "tilt") {
          const dyCenter = centerY - twoFingerPrevCenterY;
          twoFingerPrevCenterY = centerY;
          targetPitchOffset = Math.max(-0.55, Math.min(0, targetPitchOffset + dyCenter * 0.0024));
        }
      }
    }, { passive: true });

    canvas.addEventListener("touchend", () => {
      isDragging = false;
      pinchStartDist = 0;
      twoFingerMode = null;
    });

    document.getElementById("btn-village-zoom-in").addEventListener("click", () => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      ensureAmbientAudio();
      targetCamDist = Math.max(MIN_CAM_DIST, targetCamDist * 0.64);
      if (api && api.playChime) api.playChime(622, 0.08);
    });
    document.getElementById("btn-village-zoom-out").addEventListener("click", () => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      ensureAmbientAudio();
      targetCamDist = Math.min(getDynamicMaxCamDist(), targetCamDist * 1.55);
      if (api && api.playChime) api.playChime(440, 0.08);
    });
    document.getElementById("btn-village-center").addEventListener("click", () => {
      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.init();
      ensureAmbientAudio();
      const t = getTerrain();
      targetX = t ? t.VALLEY_CENTER_X : 0;
      targetZ = t ? t.VALLEY_CENTER_Z : 0;
      targetCamDist = getDynamicMaxCamDist();
      targetPitchOffset = 0;
      roadBeaconPulse = 3.0;
      if (api && api.playChime) api.playChime(523.25, 0.1);
    });
  }

  function close() {
    if (animId) cancelAnimationFrame(animId);
    animId = null;
    cloudActive = false;
    stopAmbientAudio();
    resumeMenuBgm();
    if (window.ABADINO_VILLAGE_HUD) window.ABADINO_VILLAGE_HUD.close();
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
      habitableHalfSize = Math.max(2000, Math.min(47000, Number(r) || 4500));
    },
    getHabitableRadius() {
      return habitableHalfSize;
    },
    setHabitableRadius(r) {
      this.setHabitableHalfSize(r);
    },
    expandTerritory(side, amount = 25000) {
      if (side === "left") unlockedMinX = Math.max(-90000, unlockedMinX - amount);
      else if (side === "right") unlockedMaxX = Math.min(90000, unlockedMaxX + amount);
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
      pauseMenuBgm();
      ensureAmbientAudio();

      if (window.ABADINO_ECONOMY) {
        window.ABADINO_ECONOMY.loadForPlayer(playerData);
      }
      if (window.ABADINO_VILLAGE_HUD && window.ABADINO_VILLAGE_HUD.init) {
        window.ABADINO_VILLAGE_HUD.init({
          onBackToWorld: () => {
            if (api && api.onBackToWorld) api.onBackToWorld();
          }
        });
      }

      if (window.ABADINO_AUDIO) window.ABADINO_AUDIO.resolvePlayerLocation(playerData);
      const t = getTerrain();
      targetX = t ? t.VALLEY_CENTER_X : 0;
      targetZ = t ? t.VALLEY_CENTER_Z : 0;
      currentLookY = 2;

      const startMaxDist = getDynamicMaxCamDist();
      camDist = startMaxDist;
      targetCamDist = startMaxDist;
      userPitchOffset = 0;
      targetPitchOffset = 0;

      const threePromise = loadThreeJS();

      startCloudTransition(
        async () => {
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
              const fittedMaxDist = getDynamicMaxCamDist();
              camDist = fittedMaxDist;
              targetCamDist = fittedMaxDist;
            }
          } catch (e) {}
        },
        () => {
          if (window.ABADINO_VILLAGE_HUD) {
            window.ABADINO_VILLAGE_HUD.showFirstTimeWelcome(playerData);
          }
        }
      );

      lastTime = performance.now();
      if (animId) cancelAnimationFrame(animId);
      animId = requestAnimationFrame(animate);
    },
    close
  };
})();
