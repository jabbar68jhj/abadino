/* =========================================================
   آبادینو | ماژول حیات‌وحش با GLTFLoader و AnimationMixer (village-wildlife.js)
   - اسب‌های آزاد با مدل abadino_horse_rigged.glb و انیمیشن Walk Cycle
   ========================================================= */

window.ABADINO_WILDLIFE = (() => {
  const HORSE_MODEL_URL = "abadino_horse_rigged.glb";

  let rootGroup = null;
  let birds = [];
  let fishes = [];
  let landAnimals = [];
  let shared = null;
  let threeRef = null;
  let lastBuildOpts = null;

  let getHeightFn = () => 0;
  let riverCenterZFn = () => 48000;
  let riverHalfWidthFn = () => 1200;

  let horseGltfTemplate = null;
  let horseGltfLoading = false;

  function getSkeletonUtils(THREE) {
    return THREE.SkeletonUtils || (window.THREE && window.THREE.SkeletonUtils) || null;
  }

  function cloneHorseGltf(THREE) {
    if (!horseGltfTemplate || !horseGltfTemplate.scene) return null;
    const skelUtils = getSkeletonUtils(THREE);
    const clonedScene = skelUtils ? skelUtils.clone(horseGltfTemplate.scene) : horseGltfTemplate.scene.clone(true);

    clonedScene.traverse(obj => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (obj.material) {
          obj.material = obj.material.clone();
          if (obj.geometry && obj.geometry.attributes && obj.geometry.attributes.color) {
            obj.material.vertexColors = true;
          }
        }
      }
    });

    const mixer = new THREE.AnimationMixer(clonedScene);
    const clips = horseGltfTemplate.animations || [];
    if (clips.length > 0) {
      const walkClip = clips.find(c => /walk/i.test(c.name)) || clips[0];
      const action = mixer.clipAction(walkClip);
      action.reset();
      action.setLoop(THREE.LoopRepeat, Infinity);
      action.play();
    }

    return { scene: clonedScene, mixer };
  }

  function preloadHorseModel(THREE, onDone) {
    const LoaderCtor = THREE.GLTFLoader || (window.THREE && window.THREE.GLTFLoader);
    if (!LoaderCtor || horseGltfTemplate || horseGltfLoading) return;
    horseGltfLoading = true;
    const loader = new LoaderCtor();
    loader.load(
      HORSE_MODEL_URL,
      gltf => {
        horseGltfLoading = false;
        horseGltfTemplate = { scene: gltf.scene, animations: gltf.animations || [] };
        if (typeof onDone === "function") onDone();
      },
      undefined,
      () => {
        horseGltfLoading = false;
      }
    );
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
      icoGeo: new THREE.IcosahedronGeometry(1, 0),
      sphereGeo: new THREE.SphereGeometry(1, 8, 6),
      mats: {
        deerPalette: { main: lpMat(THREE, 0xb5743c), dark: lpMat(THREE, 0x693f1d), light: lpMat(THREE, 0xe8cca4), hoof: lpMat(THREE, 0x29211b) },
        goatPalette: { main: lpMat(THREE, 0x8a7c6a), dark: lpMat(THREE, 0x4f473d), light: lpMat(THREE, 0xc2b6a6), hoof: lpMat(THREE, 0x29211b) },
        fishPalettes: [
          { body: lpMat(THREE, 0x475569, { roughness: 0.45, metalness: 0.2 }), fin: lpMat(THREE, 0x38bdf8, { doubleSide: true }) },
          { body: lpMat(THREE, 0xd97706, { roughness: 0.45, metalness: 0.2 }), fin: lpMat(THREE, 0xfbbf24, { doubleSide: true }) },
          { body: lpMat(THREE, 0x0284c7, { roughness: 0.45, metalness: 0.2 }), fin: lpMat(THREE, 0xe0f2fe, { doubleSide: true }) },
          { body: lpMat(THREE, 0xe2e8f0, { roughness: 0.45, metalness: 0.2 }), fin: lpMat(THREE, 0x64748b, { doubleSide: true }) }
        ],
        eagleBodyMat: lpMat(THREE, 0x5c3e28),
        eagleWingMat: lpMat(THREE, 0x3b2617, { doubleSide: true }),
        gullBodyMat: lpMat(THREE, 0xf1f5f9),
        gullWingMat: lpMat(THREE, 0x94a3b8, { doubleSide: true }),
        beakMat: lpMat(THREE, 0xeab308),
        eyeMat: new THREE.MeshBasicMaterial({ color: 0x1a120d }),
        eyeWhiteMat: new THREE.MeshBasicMaterial({ color: 0xf4eadb }),
        shadowMat: new THREE.MeshBasicMaterial({ color: 0x2b2118, transparent: true, opacity: 0.16, depthWrite: false })
      },
      geos: {
        shadowCircle: new THREE.CircleGeometry(0.65, 10),
        wildUpperLeg: new THREE.CylinderGeometry(0.065, 0.09, 0.48, 6),
        wildLowerLeg: new THREE.CylinderGeometry(0.035, 0.05, 0.46, 6),
        hornCone: new THREE.ConeGeometry(0.045, 0.34, 5),
        earCone: new THREE.ConeGeometry(0.075, 0.24, 5),
        wingInner: new THREE.BoxGeometry(1.8, 0.12, 1.15),
        wingOuter: new THREE.BoxGeometry(1.6, 0.09, 0.85)
      }
    };
    return shared;
  }

  function addPoly(THREE, parent, x, y, z, sx, sy, sz, material, rx = 0, ry = 0, rz = 0) {
    const s = initSharedAssets(THREE);
    const mesh = new THREE.Mesh(s.icoGeo, material);
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true; parent.add(mesh); return mesh;
  }

  function addEllipsoid(THREE, parent, x, y, z, sx, sy, sz, material, rx = 0, ry = 0, rz = 0) {
    const s = initSharedAssets(THREE);
    const mesh = new THREE.Mesh(s.sphereGeo, material);
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true; parent.add(mesh); return mesh;
  }

  function addShared(geometry, material, parent, x, y, z, rx = 0, ry = 0, rz = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true; parent.add(mesh); return mesh;
  }

  function createWildHorseFromGltf(THREE) {
    const cloned = cloneHorseGltf(THREE);
    const root = new THREE.Group();

    if (cloned && cloned.scene) {
      cloned.scene.rotation.x = -Math.PI * 0.5;
      cloned.scene.scale.setScalar(7.2);
      root.add(cloned.scene);
    } else {
      const fallback = new THREE.Mesh(new THREE.BoxGeometry(3.2, 6.5, 8.5), lpMat(THREE, 0x3b3836));
      fallback.position.y = 3.25;
      root.add(fallback);
    }

    return { mesh: root, mixer: cloned ? cloned.mixer : null, legs: [] };
  }

  function createLowPolyWildAnimal(THREE, type = "deer") {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;
    const isGoat = type === "goat";
    const pal = isGoat ? mats.goatPalette : mats.deerPalette;

    const root = new THREE.Group();
    root.scale.setScalar(isGoat ? 6.8 : 7.2);

    const shadow = new THREE.Mesh(geos.shadowCircle, mats.shadowMat);
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; shadow.scale.set(0.65, 1.25, 1);
    root.add(shadow);

    const bodyPivot = new THREE.Group(); root.add(bodyPivot);
    addEllipsoid(THREE, bodyPivot, 0, 1.15, 0, 0.27, 0.35, 0.68, pal.main);
    addEllipsoid(THREE, bodyPivot, 0, 1.20, 0.42, 0.26, 0.34, 0.30, pal.light);
    addEllipsoid(THREE, bodyPivot, 0, 1.18, -0.42, 0.26, 0.33, 0.32, pal.main);

    const neck = new THREE.Group(); neck.position.set(0, 1.32, 0.38); bodyPivot.add(neck);
    addEllipsoid(THREE, neck, 0, 0.38, 0.12, 0.17, 0.48, 0.19, pal.main, -0.2);

    const head = new THREE.Group(); head.position.set(0, 0.76, 0.22); neck.add(head);
    addEllipsoid(THREE, head, 0, 0, 0, 0.18, 0.23, 0.23, pal.main);
    addEllipsoid(THREE, head, 0, -0.10, 0.18, 0.12, 0.10, 0.17, pal.light);
    addEllipsoid(THREE, head, 0.15, 0.05, 0.09, 0.032, 0.045, 0.032, mats.eyeWhiteMat);
    addEllipsoid(THREE, head, -0.15, 0.05, 0.09, 0.032, 0.045, 0.032, mats.eyeWhiteMat);
    addEllipsoid(THREE, head, 0.17, 0.05, 0.10, 0.022, 0.035, 0.025, mats.eyeMat);
    addEllipsoid(THREE, head, -0.17, 0.05, 0.10, 0.022, 0.035, 0.025, mats.eyeMat);
    addShared(geos.earCone, pal.main, head, 0.12, 0.22, -0.04, -0.1, 0, -0.35);
    addShared(geos.earCone, pal.main, head, -0.12, 0.22, -0.04, -0.1, 0, 0.35);

    const hornTilt = isGoat ? -0.45 : -0.15;
    addShared(geos.hornCone, pal.dark, head, 0.07, 0.32, -0.07, hornTilt, 0, 0);
    addShared(geos.hornCone, pal.dark, head, -0.07, 0.32, -0.07, hornTilt, 0, 0);
    if (isGoat) addPoly(THREE, head, 0, -0.22, 0.14, 0.06, 0.14, 0.06, pal.dark);

    const legs = [];
    [[0.17, 0.96, 0.38], [-0.17, 0.96, 0.38], [0.17, 0.96, -0.42], [-0.17, 0.96, -0.42]].forEach((p, i) => {
      const hipPivot = new THREE.Group(); hipPivot.position.set(p[0], p[1], p[2]); bodyPivot.add(hipPivot);
      addShared(geos.wildUpperLeg, pal.main, hipPivot, 0, -0.24, 0);
      const kneePivot = new THREE.Group(); kneePivot.position.set(0, -0.46, 0); hipPivot.add(kneePivot);
      addShared(geos.wildLowerLeg, pal.dark, kneePivot, 0, -0.23, 0);
      addPoly(THREE, kneePivot, 0, -0.48, 0, 0.08, 0.07, 0.09, pal.hoof);
      legs.push({ hipPivot, kneePivot, phase: i % 2 === 0 ? 0 : Math.PI });
    });

    const tail = new THREE.Group(); tail.position.set(0, 1.32, -0.66); bodyPivot.add(tail);
    addEllipsoid(THREE, tail, 0, -0.12, -0.06, 0.07, 0.16, 0.07, pal.light);

    return { mesh: root, mixer: null, bodyPivot, neck, head, tail, legs, canGraze: true };
  }

  function createLowPolyBird(THREE, isEagle = false) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;
    const g = new THREE.Group();
    g.scale.setScalar(isEagle ? 3.8 : 2.5);
    const bodyMat = isEagle ? mats.eagleBodyMat : mats.gullBodyMat;
    const wingMat = isEagle ? mats.eagleWingMat : mats.gullWingMat;

    addEllipsoid(THREE, g, 0, 0, 0, 0.72, 0.58, 2.45, bodyMat);
    addEllipsoid(THREE, g, 0, 0.32, 2.25, 0.62, 0.58, 0.72, bodyMat);
    addPoly(THREE, g, 0, 0.24, 3.05, 0.24, 0.20, 0.55, mats.beakMat);
    addPoly(THREE, g, 0, 0.08, -2.55, 0.85, 0.08, 0.95, wingMat);

    const leftWingPivot = new THREE.Group(); leftWingPivot.position.set(-0.55, 0.15, 0.3);
    addShared(geos.wingInner, wingMat, leftWingPivot, -0.9, 0, -0.1);
    const leftTipPivot = new THREE.Group(); leftTipPivot.position.set(-1.8, 0, -0.1);
    addShared(geos.wingOuter, wingMat, leftTipPivot, -0.8, 0, -0.15);
    leftWingPivot.add(leftTipPivot); g.add(leftWingPivot);

    const rightWingPivot = new THREE.Group(); rightWingPivot.position.set(0.55, 0.15, 0.3);
    addShared(geos.wingInner, wingMat, rightWingPivot, 0.9, 0, -0.1);
    const rightTipPivot = new THREE.Group(); rightTipPivot.position.set(1.8, 0, -0.1);
    addShared(geos.wingOuter, wingMat, rightTipPivot, 0.8, 0, -0.15);
    rightWingPivot.add(rightTipPivot); g.add(rightWingPivot);

    return { mesh: g, leftWingPivot, rightWingPivot, leftTipPivot, rightTipPivot };
  }

  function createLowPolyFish(THREE) {
    const s = initSharedAssets(THREE);
    const pal = s.mats.fishPalettes[Math.floor(Math.random() * s.mats.fishPalettes.length)];
    const g = new THREE.Group();
    addEllipsoid(THREE, g, 0, 0, 0, 0.82, 1.2, 3.3, pal.body);
    addPoly(THREE, g, 0, 1.22, -0.2, 0.16, 0.72, 0.92, pal.fin);
    const tailPivot = new THREE.Group(); tailPivot.position.set(0, 0, -3.0);
    addPoly(THREE, tailPivot, 0, 0, -1.05, 0.18, 1.3, 1.15, pal.fin);
    g.add(tailPivot);
    g.scale.setScalar(3.6 + Math.random() * 2.2);
    return { mesh: g, tailPivot };
  }

  function buildAll(THREE, opts = {}) {
    threeRef = THREE;
    lastBuildOpts = opts;

    if (rootGroup && opts.scene) opts.scene.remove(rootGroup);
    birds = []; fishes = []; landAnimals = [];

    if (typeof opts.getTerrainHeight === "function") getHeightFn = opts.getTerrainHeight;
    if (typeof opts.riverCenterZ === "function") riverCenterZFn = opts.riverCenterZ;
    if (typeof opts.riverHalfWidth === "function") riverHalfWidthFn = opts.riverHalfWidth;

    rootGroup = new THREE.Group();
    if (opts.scene) opts.scene.add(rootGroup);

    for (let i = 0; i < 85; i++) {
      const isEagle = i % 6 === 0, isNearCenter = i < 45;
      const b = createLowPolyBird(THREE, isEagle);
      rootGroup.add(b.mesh);
      birds.push({
        ...b,
        centerX: isNearCenter ? (Math.random() - 0.5) * 12000 : (Math.random() - 0.5) * 42000,
        centerZ: isNearCenter ? (Math.random() - 0.5) * 12000 : (Math.random() - 0.5) * 42000,
        radius: isNearCenter ? (450 + Math.random() * 1400) : (1000 + Math.random() * 3000),
        altitude: (isEagle ? 460 : 180) + Math.random() * 340,
        angle: Math.random() * Math.PI * 2,
        speed: (isEagle ? 0.16 : 0.26) + Math.random() * 0.1,
        flapSpeed: isEagle ? 4.4 : 8.5,
        phase: Math.random() * Math.PI * 2
      });
    }

    for (let i = 0; i < 55; i++) {
      const f = createLowPolyFish(THREE);
      rootGroup.add(f.mesh);
      fishes.push({ ...f, x: (Math.random() - 0.5) * 68000, laneRatio: (Math.random() - 0.5) * 1.1, dir: Math.random() > 0.5 ? 1 : -1, speed: 16 + Math.random() * 14, phase: Math.random() * Math.PI * 2 });
    }

    for (let i = 0; i < 60; i++) {
      const isNearVillage = i < 28, mod = i % 3;
      let animalObj, homeX, homeZ;
      if (isNearVillage) {
        homeX = (Math.random() - 0.5) * 11000;
        homeZ = (i % 2 === 0 ? 1 : -1) * (900 + Math.random() * 4800);
        animalObj = mod === 0 ? createWildHorseFromGltf(THREE) : createLowPolyWildAnimal(THREE, mod === 1 ? "deer" : "goat");
      } else {
        homeX = (Math.random() - 0.5) * 44000;
        if (mod === 0) { animalObj = createWildHorseFromGltf(THREE); homeZ = i % 6 === 0 ? (-6500 - Math.random() * 14000) : (8000 + Math.random() * 22000); }
        else if (mod === 1) { animalObj = createLowPolyWildAnimal(THREE, "goat"); homeZ = -22000 - Math.random() * 15000; }
        else { animalObj = createLowPolyWildAnimal(THREE, "deer"); homeZ = riverCenterZFn(homeX) + riverHalfWidthFn(homeX) + 600 + Math.random() * 6500; }
      }
      rootGroup.add(animalObj.mesh);
      landAnimals.push({ ...animalObj, x: homeX, z: homeZ, homeX, homeZ, heading: Math.random() * Math.PI * 2, speed: 9 + Math.random() * 3.5, time: Math.random() * 20 });
    }

    preloadHorseModel(THREE, () => {
      if (threeRef && lastBuildOpts) buildAll(threeRef, lastBuildOpts);
    });
  }

  function update(dt, nowSec, opts = {}) {
    if (!rootGroup) return;
    const camDist = opts && typeof opts.camDist === "number" ? opts.camDist : 10000;
    rootGroup.visible = camDist < 75000;
    if (!rootGroup.visible) return;

    for (let i = 0; i < birds.length; i++) {
      const b = birds[i]; b.angle += b.speed * dt;
      const bx = b.centerX + Math.cos(b.angle) * b.radius, bz = b.centerZ + Math.sin(b.angle) * b.radius;
      b.mesh.position.set(bx, Math.max(getHeightFn(bx, bz) + 95, b.altitude + Math.sin(nowSec * 0.9 + b.phase) * 35), bz);
      b.mesh.rotation.y = -b.angle;
      const flap = Math.sin(nowSec * b.flapSpeed + b.phase) * 0.52, tipFlap = Math.sin(nowSec * b.flapSpeed + b.phase - 0.45) * 0.38;
      b.leftWingPivot.rotation.z = flap; b.rightWingPivot.rotation.z = -flap;
      if (b.leftTipPivot) b.leftTipPivot.rotation.z = tipFlap;
      if (b.rightTipPivot) b.rightTipPivot.rotation.z = -tipFlap;
    }

    const showDetails = camDist < 58000;
    for (let i = 0; i < fishes.length; i++) {
      const f = fishes[i]; f.mesh.visible = showDetails; if (!showDetails) continue;
      f.x += f.dir * f.speed * dt; if (f.x > 44000) f.x = -44000; if (f.x < -44000) f.x = 44000;
      const rz = riverCenterZFn(f.x), rw = riverHalfWidthFn(f.x);
      f.mesh.position.set(f.x, -4.5, rz + f.laneRatio * rw * 0.75 + Math.sin(nowSec * 1.4 + f.phase) * 18);
      f.mesh.rotation.y = f.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      f.tailPivot.rotation.y = Math.sin(nowSec * 8.5 + f.phase) * 0.45;
    }

    for (let i = 0; i < landAnimals.length; i++) {
      const a = landAnimals[i]; a.mesh.visible = showDetails; if (!showDetails) continue;
      a.time += dt;
      const grazing = a.canGraze && Math.sin(a.time * 0.25) > 0.25, walkAmount = grazing ? 0.05 : 1;
      if (!grazing) {
        const dx = a.homeX - a.x, dz = a.homeZ - a.z;
        if (Math.hypot(dx, dz) > 2200) a.heading += (Math.atan2(dx, dz) - a.heading) * Math.min(1, dt * 1.5);
        else a.heading += Math.sin(a.time * 0.4) * dt * 0.35;
        const nextX = a.x + Math.sin(a.heading) * a.speed * dt, nextZ = a.z + Math.cos(a.heading) * a.speed * dt;
        if (Math.abs(nextZ) > 500) { a.x = nextX; a.z = nextZ; } else a.heading += Math.PI * 0.75;
      }

      if (a.mixer) a.mixer.update(dt * (a.speed / 10) * walkAmount);

      for (let l = 0; l < a.legs.length; l++) {
        const item = a.legs[l];
        item.hipPivot.rotation.x = Math.sin(a.time * 3 + item.phase) * 0.32 * walkAmount;
        item.kneePivot.rotation.x = Math.max(0, Math.sin(a.time * 3 + item.phase)) * 0.40 * walkAmount;
      }
      if (a.neck) a.neck.rotation.x += ((grazing ? 0.85 : 0) - a.neck.rotation.x) * Math.min(dt * 2, 1);
      if (a.head) a.head.rotation.x = grazing ? -0.15 + Math.sin(a.time * 2) * 0.08 : 0;
      if (a.tail) a.tail.rotation.z = Math.sin(a.time * 2) * 0.15;
      a.mesh.position.set(a.x, getHeightFn(a.x, a.z) + (a.mixer ? 0 : Math.abs(Math.sin(a.time * 3)) * 0.18 * walkAmount) + 0.15, a.z);
      a.mesh.rotation.y = a.heading;
    }
  }

  return { buildAll, update };
})();
