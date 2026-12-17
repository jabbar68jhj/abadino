/* =========================================================
   آبادینو | ماژول کاروان‌ها و رهگذران جاده با GLTFLoader و AnimationMixer (village-citizens.js)
   ========================================================= */

window.ABADINO_CITIZENS = (() => {
  const ROAD_SURFACE_Y = 2.65;

  const MODEL_URLS = {
    horse: "abadino_horse_rigged.glb",
    camel: "abadino_camel_rigged.glb",
    woman: "abadino_hijab_woman_rigged.glb",
    elder: "abadino_elder_man_rigged.glb",
    young: "abadino_young_man_rigged.glb"
  };

  let rootGroup = null;
  let caravans = [];
  let roadWalkers = [];
  let spawnTimer = 28;
  let walkerSpawnTimer = 3.2;
  let threeRef = null;
  let terrainHeightFn = () => 0;
  let shared = null;
  let debugBox = null;

  const gltfTemplates = {};
  const gltfLoading = {};

  function showDebugNotice(msg, isError = false) {
    if (!debugBox) {
      debugBox = document.createElement("div");
      debugBox.style.cssText =
        "position:fixed;top:64px;left:12px;right:12px;z-index:9999;padding:8px 12px;" +
        "border-radius:10px;font-family:Vazirmatn,sans-serif;font-size:12px;text-align:center;" +
        "pointer-events:none;background:rgba(15,23,42,0.88);color:#fde68a;border:1px solid rgba(245,185,66,0.45);";
      document.body.appendChild(debugBox);
    }
    debugBox.style.color = isError ? "#fca5a5" : "#86efac";
    debugBox.textContent = msg;
  }

  function getSkeletonUtils(THREE) {
    return (window.THREE && window.THREE.SkeletonUtils) || THREE.SkeletonUtils || null;
  }

  function cloneGltfAsset(THREE, key) {
    const asset = gltfTemplates[key];
    if (!asset || !asset.scene) return null;

    const skelUtils = getSkeletonUtils(THREE);
    if (!skelUtils || typeof skelUtils.clone !== "function") {
      showDebugNotice("❌ SkeletonUtils لود نشد", true);
      return null;
    }

    const clonedScene = skelUtils.clone(asset.scene);
    clonedScene.updateMatrixWorld(true);

    const fallbackColorMap = {
      horse: 0x5c3c24,
      camel: 0xc89656,
      woman: 0x8d3b32,
      elder: 0x9c8f7a,
      young: 0x2f646b
    };

    clonedScene.traverse(obj => {
      if (obj.isMesh) {
        obj.visible = true;
        obj.frustumCulled = false;
        obj.castShadow = true;
        obj.receiveShadow = true;

        const hasVertexColor = !!(obj.geometry && obj.geometry.attributes && obj.geometry.attributes.color);
        obj.material = new THREE.MeshStandardMaterial({
          color: hasVertexColor ? 0xffffff : (fallbackColorMap[key] || 0xb5844c),
          vertexColors: hasVertexColor,
          roughness: 0.82,
          metalness: 0.05,
          flatShading: true,
          side: THREE.DoubleSide,
          skinning: !!obj.isSkinnedMesh
        });
      }
    });

    const mixer = new THREE.AnimationMixer(clonedScene);
    const clips = asset.animations || [];
    if (clips.length > 0) {
      const walkClip = clips.find(c => /walk/i.test(c.name)) || clips[0];
      const action = mixer.clipAction(walkClip);
      action.reset();
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.play();
      mixer.update(0.016);
    }

    return { scene: clonedScene, mixer };
  }

  function preloadGltfModels(THREE, onLoadedCallback) {
    const LoaderCtor = THREE.GLTFLoader || (window.THREE && window.THREE.GLTFLoader);
    if (!LoaderCtor) {
      showDebugNotice("❌ کتابخانه GLTFLoader لود نشد", true);
      return;
    }

    const loader = new LoaderCtor();
    const keys = Object.keys(MODEL_URLS);
    const statusMap = {};
    keys.forEach(k => (statusMap[k] = "⏳"));

    const renderStatus = () => {
      const text = keys.map(k => `${k}:${statusMap[k]}`).join(" | ");
      const hasErr = Object.values(statusMap).some(v => v.startsWith("❌"));
      showDebugNotice(text, hasErr);
    };

    renderStatus();

    keys.forEach(key => {
      const url = MODEL_URLS[key];
      if (gltfTemplates[key] || gltfLoading[key]) return;
      gltfLoading[key] = true;
      loader.load(
        url,
        gltf => {
          gltfLoading[key] = false;
          gltfTemplates[key] = {
            scene: gltf.scene,
            animations: gltf.animations || []
          };
          statusMap[key] = "✅";
          renderStatus();
          if (typeof onLoadedCallback === "function") {
            onLoadedCallback(key);
          }
        },
        undefined,
        err => {
          gltfLoading[key] = false;
          const reason = err && err.message ? err.message : "خطا";
          statusMap[key] = `❌(${reason.slice(0, 18)})`;
          renderStatus();
        }
      );
    });
  }

  function lpMat(THREE, colorHex, opts = {}) {
    return new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: opts.roughness !== undefined ? opts.roughness : 0.85,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.05,
      flatShading: true,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide
    });
  }

  function initSharedAssets(THREE) {
    if (shared) return shared;
    shared = {
      mats: {
        leatherMat: lpMat(THREE, 0x5c371c, { roughness: 0.85 }),
        woodMat: lpMat(THREE, 0x784e2a, { roughness: 0.92 }),
        darkWoodMat: lpMat(THREE, 0x4f3219, { roughness: 0.94 }),
        crateMat: lpMat(THREE, 0x9c6e3b, { roughness: 0.92 }),
        crateTrimMat: lpMat(THREE, 0x694520, { roughness: 0.94 }),
        ironMat: lpMat(THREE, 0x333840, { roughness: 0.5, metalness: 0.72 }),
        steelMat: lpMat(THREE, 0xe2e8f0, { roughness: 0.28, metalness: 0.8 }),
        sackMat: lpMat(THREE, 0xd4bc8e, { roughness: 0.95 }),
        clayMat: lpMat(THREE, 0xbd683e, { roughness: 0.8 }),
        carpetMats: [0xa82525, 0x1f676e, 0xc48627, 0x752646].map(c => lpMat(THREE, c)),
        silkMats: [0xd62839, 0x0ea5e9, 0xf59e0b, 0x9333ea, 0x10b981, 0xf43f5e].map(
          c => lpMat(THREE, c, { roughness: 0.55, metalness: 0.15 })
        )
      },
      geos: {
        cartBed: new THREE.BoxGeometry(8.8, 0.65, 14.2),
        cartSideRail: new THREE.BoxGeometry(0.42, 2.2, 14.2),
        cartFrontRail: new THREE.BoxGeometry(8.8, 2.2, 0.42),
        cartHandle: new THREE.CylinderGeometry(0.26, 0.3, 8.8, 5),
        wheelRim: new THREE.TorusGeometry(3.1, 0.34, 6, 12),
        wheelIron: new THREE.TorusGeometry(3.38, 0.12, 5, 12),
        wheelHub: new THREE.CylinderGeometry(0.68, 0.68, 0.92, 6),
        wheelSpoke: new THREE.CylinderGeometry(0.13, 0.13, 6.0, 4),
        barrel: new THREE.CylinderGeometry(1.32, 1.26, 3.1, 7),
        crate: new THREE.BoxGeometry(2.6, 2.3, 2.6),
        crateSmall: new THREE.BoxGeometry(1.9, 1.7, 2.2),
        silkBolt: new THREE.CylinderGeometry(0.62, 0.62, 4.4, 7),
        sack: new THREE.IcosahedronGeometry(1.55, 0),
        amphora: new THREE.CylinderGeometry(0.48, 1.05, 2.7, 7),
        carpetRoll: new THREE.CylinderGeometry(0.76, 0.76, 5.8, 7),
        saddle: new THREE.BoxGeometry(3.3, 0.85, 3.7),
        cargoPack: new THREE.BoxGeometry(2.2, 3.1, 4.5)
      }
    };
    return shared;
  }

  function createFallbackCapsuleMesh(THREE, colorHex, h = 6, r = 1.6) {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.8, r, h, 6),
      lpMat(THREE, colorHex)
    );
    m.position.y = h * 0.5;
    return m;
  }

  function createGltfHumanUnit(THREE, variant = "young") {
    const key = MODEL_URLS[variant] ? variant : "young";
    const cloned = cloneGltfAsset(THREE, key);

    const root = new THREE.Group();
    if (cloned && cloned.scene) {
      cloned.scene.rotation.x = -Math.PI * 0.5;
      cloned.scene.scale.setScalar(3.35);
      root.add(cloned.scene);
    } else {
      root.add(createFallbackCapsuleMesh(THREE, variant === "woman" ? 0x94362e : 0x2a5c63, 7.5, 1.5));
    }

    return {
      mesh: root,
      mixer: cloned ? cloned.mixer : null,
      type: "human"
    };
  }

  function createGltfHorseUnit(THREE, hasRider = true, isGuardRider = false) {
    const cloned = cloneGltfAsset(THREE, "horse");
    const root = new THREE.Group();

    if (cloned && cloned.scene) {
      cloned.scene.rotation.x = -Math.PI * 0.5;
      cloned.scene.scale.setScalar(6.4);
      root.add(cloned.scene);
    } else {
      root.add(createFallbackCapsuleMesh(THREE, 0x3b3836, 9.5, 2.4));
    }

    let riderUnit = null;
    if (hasRider) {
      riderUnit = createGltfHumanUnit(THREE, isGuardRider ? "elder" : "young");
      riderUnit.mesh.position.set(0, 10.2, 0.2);
      root.add(riderUnit.mesh);
    }

    return {
      mesh: root,
      mixer: cloned ? cloned.mixer : null,
      riderMixer: riderUnit ? riderUnit.mixer : null,
      type: "horse"
    };
  }

  function createGltfCamelUnit(THREE, hasRider = true, hasCargo = true) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;
    const cloned = cloneGltfAsset(THREE, "camel");

    const root = new THREE.Group();
    if (cloned && cloned.scene) {
      cloned.scene.rotation.x = -Math.PI * 0.5;
      cloned.scene.scale.setScalar(6.6);
      root.add(cloned.scene);
    } else {
      root.add(createFallbackCapsuleMesh(THREE, 0xc99c5d, 11.5, 2.8));
    }

    if (hasCargo) {
      const cargoGroup = new THREE.Group();
      cargoGroup.position.set(0, 11.2, -0.2);
      [-2.8, 2.8].forEach(sideX => {
        const pack = new THREE.Mesh(geos.cargoPack, mats.sackMat);
        pack.scale.set(0.85, 0.85, 0.85);
        pack.position.set(sideX, 0, 0);
        pack.castShadow = true;
        cargoGroup.add(pack);

        const roll = new THREE.Mesh(geos.carpetRoll, mats.carpetMats[Math.floor(Math.random() * mats.carpetMats.length)]);
        roll.rotation.x = Math.PI * 0.5;
        roll.scale.set(0.72, 0.72, 0.72);
        roll.position.set(sideX * 0.85, 1.5, 0);
        cargoGroup.add(roll);
      });
      root.add(cargoGroup);
    }

    let riderUnit = null;
    if (hasRider) {
      riderUnit = createGltfHumanUnit(THREE, "elder");
      riderUnit.mesh.position.set(0, 13.4, 0.3);
      root.add(riderUnit.mesh);
    }

    return {
      mesh: root,
      mixer: cloned ? cloned.mixer : null,
      riderMixer: riderUnit ? riderUnit.mixer : null,
      type: "camel"
    };
  }

  function createWorkerWithCart(THREE) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;

    const group = new THREE.Group();
    const worker = createGltfHumanUnit(THREE, "young");
    worker.mesh.position.set(0, 0, 11.8);
    group.add(worker.mesh);

    const cart = new THREE.Group();
    cart.position.set(0, 3.85, 0);

    const bed = new THREE.Mesh(geos.cartBed, mats.woodMat);
    bed.castShadow = true;
    cart.add(bed);

    [-4.3, 4.3].forEach(sx => {
      const rail = new THREE.Mesh(geos.cartSideRail, mats.darkWoodMat);
      rail.position.set(sx, 1.35, 0);
      cart.add(rail);
    });
    [-7.0, 7.0].forEach(sz => {
      const rail = new THREE.Mesh(geos.cartFrontRail, mats.darkWoodMat);
      rail.position.set(0, 1.35, sz);
      cart.add(rail);
    });
    [-2.1, 2.1].forEach(hx => {
      const handle = new THREE.Mesh(geos.cartHandle, mats.darkWoodMat);
      handle.rotation.x = Math.PI * 0.5;
      handle.position.set(hx, 1.45, 9.6);
      cart.add(handle);
    });

    const crate1 = new THREE.Mesh(geos.crate, mats.crateMat);
    crate1.position.set(-2.1, 1.5, -4.2);
    crate1.castShadow = true;
    const crate2 = new THREE.Mesh(geos.crateSmall, mats.crateTrimMat);
    crate2.position.set(-1.9, 3.4, -4.1);
    crate2.rotation.y = 0.25;
    crate2.castShadow = true;
    const crate3 = new THREE.Mesh(geos.crate, mats.crateMat);
    crate3.position.set(2.0, 1.5, -4.0);
    crate3.castShadow = true;
    cart.add(crate1, crate2, crate3);

    for (let k = 0; k < 4; k++) {
      const bolt = new THREE.Mesh(geos.silkBolt, mats.silkMats[Math.floor(Math.random() * mats.silkMats.length)]);
      bolt.rotation.z = Math.PI * 0.5;
      bolt.position.set(0.1, 1.2 + Math.floor(k / 2) * 1.15, -0.6 + (k % 2) * 1.35);
      bolt.castShadow = true;
      cart.add(bolt);
    }

    const barrel1 = new THREE.Mesh(geos.barrel, mats.darkWoodMat);
    barrel1.position.set(2.3, 1.85, 3.2);
    const sack1 = new THREE.Mesh(geos.sack, mats.sackMat);
    sack1.scale.set(1.2, 0.85, 1.35);
    sack1.position.set(-1.8, 1.45, 3.0);
    const sack2 = new THREE.Mesh(geos.sack, mats.sackMat);
    sack2.scale.set(1.0, 0.78, 1.15);
    sack2.position.set(-1.5, 2.55, 2.8);
    const amphora = new THREE.Mesh(geos.amphora, mats.clayMat);
    amphora.position.set(0.3, 1.75, 4.9);
    cart.add(barrel1, sack1, sack2, amphora);

    const wheels = [];
    [-4.9, 4.9].forEach(wx => {
      const wGroup = new THREE.Group();
      wGroup.position.set(wx, -0.35, -0.4);
      const rim = new THREE.Mesh(geos.wheelRim, mats.darkWoodMat);
      rim.rotation.y = Math.PI * 0.5;
      const iron = new THREE.Mesh(geos.wheelIron, mats.ironMat);
      iron.rotation.y = Math.PI * 0.5;
      const hub = new THREE.Mesh(geos.wheelHub, mats.steelMat);
      hub.rotation.z = Math.PI * 0.5;
      wGroup.add(rim, iron, hub);
      for (let sp = 0; sp < 4; sp++) {
        const spoke = new THREE.Mesh(geos.wheelSpoke, mats.woodMat);
        spoke.rotation.x = (sp / 4) * Math.PI;
        wGroup.add(spoke);
      }
      cart.add(wGroup);
      wheels.push(wGroup);
    });

    group.add(cart);
    group.scale.setScalar(1.12);
    return { mesh: group, workerMixer: worker.mixer, wheels, type: "cart" };
  }

  function spawnCaravan(THREE, startX, dir = 1, size = "large") {
    if (!rootGroup) return;
    const caravanGroup = new THREE.Group();
    const laneZ = dir < 0 ? -52 : 52;
    const units = [];

    caravanGroup.rotation.y = dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

    let zCursor = 0;
    const addUnit = (unitObj, xOff = 0, zGap = 30) => {
      unitObj.mesh.position.set(xOff, 0, zCursor);
      caravanGroup.add(unitObj.mesh);
      units.push({ obj: unitObj, localX: xOff, localZ: zCursor });
      zCursor -= zGap;
    };

    addUnit(createGltfHorseUnit(THREE, true, true), 0, 32);

    const camelCount = size === "large" ? 4 : 2;
    for (let i = 0; i < camelCount; i++) {
      addUnit(createGltfCamelUnit(THREE, i % 2 === 0, true), i % 2 === 0 ? -8 : 8, 36);
    }

    const cartCount = size === "large" ? 3 : 2;
    for (let c = 0; c < cartCount; c++) {
      addUnit(createWorkerWithCart(THREE), c % 2 === 0 ? -10 : 10, 38);
    }

    addUnit(createGltfHumanUnit(THREE, "elder"), 12, 22);
    addUnit(createGltfHumanUnit(THREE, "young"), -12, 24);
    if (size === "large") {
      addUnit(createGltfHorseUnit(THREE, true, false), 10, 32);
      addUnit(createGltfHumanUnit(THREE, "woman"), 0, 24);
    }

    caravanGroup.position.set(startX, 0, laneZ);
    rootGroup.add(caravanGroup);

    caravans.push({ group: caravanGroup, units, x: startX, z: laneZ, dir, speed: size === "large" ? 14 : 18 });
  }

  function spawnRoadWalkers(THREE, initialX = null) {
    if (!rootGroup) return;
    const dir = Math.random() > 0.5 ? 1 : -1;
    const count = Math.random() > 0.45 ? (2 + Math.floor(Math.random() * 2)) : 1;
    const baseSpeed = 12 + Math.random() * 4;
    const startX = initialX !== null ? initialX : (dir > 0 ? -46000 : 46000);
    const baseZ = (dir < 0 ? -86 : 86) + (Math.random() - 0.5) * 10;
    const variants = ["young", "elder", "woman"];

    for (let i = 0; i < count; i++) {
      const variant = variants[Math.floor(Math.random() * variants.length)];
      const human = createGltfHumanUnit(THREE, variant);
      const wx = startX - dir * i * 11 + (Math.random() - 0.5) * 3;
      const wz = Math.max(-95, Math.min(95, baseZ + (Math.random() - 0.5) * 6));
      const wy = terrainHeightFn(wx, wz) + ROAD_SURFACE_Y;

      human.mesh.rotation.y = dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      human.mesh.position.set(wx, wy, wz);
      rootGroup.add(human.mesh);

      roadWalkers.push({ human, x: wx, z: wz, dir, speed: baseSpeed * (0.95 + Math.random() * 0.1) });
    }
  }

  function rebuildPopulation(THREE) {
    if (!rootGroup || !THREE) return;
    caravans.forEach(c => rootGroup.remove(c.group));
    roadWalkers.forEach(w => rootGroup.remove(w.human.mesh));
    caravans = [];
    roadWalkers = [];

    spawnCaravan(THREE, -110, 1, "small");
    spawnCaravan(THREE, 130, -1, "small");
    for (let k = 0; k < 10; k++) {
      spawnRoadWalkers(THREE, -160 + k * 34);
    }
  }

  function buildAll(THREE, opts = {}) {
    threeRef = THREE;
    const { scene, getTerrainHeight } = opts;
    if (typeof getTerrainHeight === "function") terrainHeightFn = getTerrainHeight;

    if (rootGroup && scene) scene.remove(rootGroup);
    rootGroup = new THREE.Group();
    scene.add(rootGroup);

    spawnTimer = 38;
    walkerSpawnTimer = 3.5;
    rebuildPopulation(THREE);

    preloadGltfModels(THREE, () => {
      if (rootGroup && threeRef) rebuildPopulation(threeRef);
    });
  }

  function update(dt, nowSec, opts = {}) {
    if (!rootGroup || !threeRef) return;
    const { camDist = 5000 } = opts;
    rootGroup.visible = camDist < 85000;
    if (!rootGroup.visible) return;

    spawnTimer -= dt;
    if (spawnTimer <= 0 && caravans.length < 4) {
      const dir = Math.random() > 0.5 ? 1 : -1;
      spawnCaravan(threeRef, dir > 0 ? -48000 : 48000, dir, Math.random() > 0.45 ? "large" : "small");
      spawnTimer = 42 + Math.random() * 26;
    }

    walkerSpawnTimer -= dt;
    if (walkerSpawnTimer <= 0 && roadWalkers.length < 28) {
      spawnRoadWalkers(threeRef, null);
      walkerSpawnTimer = 3.0 + Math.random() * 2.8;
    }

    for (let i = caravans.length - 1; i >= 0; i--) {
      const cv = caravans[i];
      cv.x += cv.dir * cv.speed * dt;
      cv.group.position.set(cv.x, 0, cv.z);

      if (Math.abs(cv.x) > 52000) {
        rootGroup.remove(cv.group);
        caravans.splice(i, 1);
        continue;
      }

      const animDt = dt * (cv.speed / 12);
      for (let u = 0; u < cv.units.length; u++) {
        const item = cv.units[u];
        const obj = item.obj;

        const worldX = cv.x + cv.dir * item.localZ;
        const worldZ = cv.z - cv.dir * item.localX;
        obj.mesh.position.y = terrainHeightFn(worldX, worldZ) + ROAD_SURFACE_Y;

        if (obj.mixer) obj.mixer.update(animDt);
        if (obj.riderMixer) obj.riderMixer.update(animDt);
        if (obj.workerMixer) obj.workerMixer.update(animDt * 1.1);

        if (obj.type === "cart" && obj.wheels) {
          for (let w = 0; w < obj.wheels.length; w++) {
            obj.wheels[w].rotation.x += (cv.speed * dt) / 3.2;
          }
        }
      }
    }

    for (let w = roadWalkers.length - 1; w >= 0; w--) {
      const rw = roadWalkers[w];
      rw.x += rw.dir * rw.speed * dt;
      const gy = terrainHeightFn(rw.x, rw.z) + ROAD_SURFACE_Y;
      rw.human.mesh.position.set(rw.x, gy, rw.z);
      if (rw.human.mixer) rw.human.mixer.update(dt * (rw.speed / 11));

      if (Math.abs(rw.x) > 51500) {
        rootGroup.remove(rw.human.mesh);
        roadWalkers.splice(w, 1);
      }
    }
  }

  return { buildAll, update };
})();
