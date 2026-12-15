/* =========================================================
   آبادینو | ماژول حیات‌وحش به سبک لوپلی (پرنده، ماهی، آهو، بز کوهی)
   - مقیاس و ارتفاع مناسب برای دیده‌شدن واضح در نمای آبادی
   - مفصل‌های خم‌شونده برای پاهای آهو و بز کوهی + بال‌زدن پرنده و دم ماهی
   ========================================================= */

window.ABADINO_WILDLIFE = (() => {
  let rootGroup = null;
  let birds = [];
  let fishes = [];
  let landAnimals = [];

  let getHeightFn = () => 0;
  let riverCenterZFn = () => 48000;
  let riverHalfWidthFn = () => 1200;

  function polyMat(THREE, colorHex, opts = {}) {
    return new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: opts.roughness !== undefined ? opts.roughness : 0.78,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.06,
      flatShading: true,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide
    });
  }

  function createLowPolyBird(THREE, isEagle = false) {
    const g = new THREE.Group();
    const sc = isEagle ? 3.2 : 2.1;
    const bodyMat = polyMat(THREE, isEagle ? 0x4a3322 : 0xf1f5f9, { roughness: 0.8 });
    const wingMat = polyMat(THREE, isEagle ? 0x2c1d12 : 0x94a3b8, { roughness: 0.84, doubleSide: true });
    const beakMat = polyMat(THREE, 0xeab308, { roughness: 0.5 });

    const bodyGeo = new THREE.ConeGeometry(1.25 * sc, 5.6 * sc, 5);
    bodyGeo.rotateX(Math.PI * 0.5);
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.scale.set(1.15, 0.85, 1.0);
    g.add(body);

    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(1.0 * sc, 0), bodyMat);
    head.position.set(0, 0.35 * sc, 2.5 * sc);
    g.add(head);

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.35 * sc, 1.2 * sc, 4), beakMat);
    beak.rotation.x = Math.PI * 0.5;
    beak.position.set(0, 0.25 * sc, 3.6 * sc);
    g.add(beak);

    const wingShape = new THREE.BoxGeometry(6.8 * sc, 0.26 * sc, 2.4 * sc, 2, 1, 1);
    const wPos = wingShape.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const wz = wPos.getZ(i);
      const wx = Math.abs(wPos.getX(i));
      if (wz < 0 && wx > 2.2 * sc) {
        wPos.setZ(i, wz - 0.65 * sc);
      }
    }
    wingShape.computeVertexNormals();

    const leftWingPivot = new THREE.Group();
    leftWingPivot.position.set(-0.75 * sc, 0.2 * sc, 0.4 * sc);
    const lw = new THREE.Mesh(wingShape, wingMat);
    lw.position.x = -3.4 * sc;
    leftWingPivot.add(lw);
    g.add(leftWingPivot);

    const rightWingPivot = new THREE.Group();
    rightWingPivot.position.set(0.75 * sc, 0.2 * sc, 0.4 * sc);
    const rw = new THREE.Mesh(wingShape, wingMat);
    rw.position.x = 3.4 * sc;
    rightWingPivot.add(rw);
    g.add(rightWingPivot);

    return { mesh: g, leftWingPivot, rightWingPivot };
  }

  function createLowPolyFish(THREE) {
    const g = new THREE.Group();
    const palettes = [
      { body: 0x475569, fin: 0x38bdf8 },
      { body: 0xd97706, fin: 0xfbbf24 },
      { body: 0x0284c7, fin: 0xe0f2fe },
      { body: 0xe2e8f0, fin: 0x64748b }
    ];
    const pal = palettes[Math.floor(Math.random() * palettes.length)];
    const bodyMat = polyMat(THREE, pal.body, { roughness: 0.35, metalness: 0.25 });
    const finMat = polyMat(THREE, pal.fin, { roughness: 0.45, doubleSide: true });

    const bodyGeo = new THREE.IcosahedronGeometry(1.7, 1);
    bodyGeo.scale(0.55, 0.85, 2.4);
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    g.add(body);

    const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.7, 4), finMat);
    dorsal.position.set(0, 1.5, -0.2);
    dorsal.rotation.x = -0.35;
    g.add(dorsal);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -3.5);
    const tailGeo = new THREE.ConeGeometry(1.4, 2.6, 4);
    tailGeo.rotateX(-Math.PI * 0.5);
    tailGeo.scale(0.25, 1.25, 1.0);
    const tail = new THREE.Mesh(tailGeo, finMat);
    tail.position.z = -1.2;
    tailPivot.add(tail);
    g.add(tailPivot);

    const sc = 3.2 + Math.random() * 2.2;
    g.scale.setScalar(sc);
    return { mesh: g, tailPivot };
  }

  function createLowPolyWildAnimal(THREE, type = "deer") {
    const g = new THREE.Group();
    const isGoat = type === "goat";

    const coatMat = polyMat(THREE, isGoat ? 0x8a7c6a : 0xb5743c, { roughness: 0.82 });
    const bellyMat = polyMat(THREE, isGoat ? 0xc2b6a6 : 0xe8cca4, { roughness: 0.86 });
    const darkMat = polyMat(THREE, isGoat ? 0x3b352e : 0x543318, { roughness: 0.9 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x110d0a });

    const bodyPivot = new THREE.Group();
    g.add(bodyPivot);

    const torsoGeo = new THREE.IcosahedronGeometry(2.4, 1);
    torsoGeo.scale(0.66, 0.64, 1.48);
    const torso = new THREE.Mesh(torsoGeo, coatMat);
    torso.position.y = 4.8;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.08, 2.9, 6), coatMat);
    neck.position.set(0, 6.4, 2.4);
    neck.rotation.x = 0.42;
    neck.castShadow = true;
    bodyPivot.add(neck);

    const headGeo = new THREE.IcosahedronGeometry(1.1, 1);
    headGeo.scale(0.75, 0.8, 1.38);
    const head = new THREE.Mesh(headGeo, coatMat);
    head.position.set(0, 7.8, 3.35);
    bodyPivot.add(head);

    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.35, 5), bellyMat);
    snout.rotation.x = Math.PI * 0.5;
    snout.position.set(0, 7.55, 4.45);
    bodyPivot.add(snout);

    [-0.45, 0.45].forEach(ex => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.95, 4), coatMat);
      ear.position.set(ex * 1.2, 8.75, 3.05);
      ear.rotation.z = ex > 0 ? -0.25 : 0.25;
      bodyPivot.add(ear);

      const eye = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), eyeMat);
      eye.position.set(ex * 1.65, 7.95, 3.65);
      bodyPivot.add(eye);

      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.22, isGoat ? 2.2 : 1.6, 5), darkMat);
      horn.position.set(ex, 8.95, 2.85);
      horn.rotation.x = isGoat ? -0.52 : -0.15;
      bodyPivot.add(horn);
    });

    const legs = [];
    const upGeo = new THREE.CylinderGeometry(0.38, 0.26, 2.0, 6);
    const lowGeo = new THREE.CylinderGeometry(0.24, 0.18, 2.0, 6);

    [
      [-0.85, 2.1, 0],
      [0.85, 2.1, Math.PI],
      [-0.85, -2.1, Math.PI],
      [0.85, -2.1, 0]
    ].forEach(([lx, lz, phase]) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(lx, 4.0, lz);

      const up = new THREE.Mesh(upGeo, coatMat);
      up.position.y = -1.0;

      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -1.95, 0);

      const low = new THREE.Mesh(lowGeo, darkMat);
      low.position.y = -1.0;

      kneePivot.add(low);
      hipPivot.add(up, kneePivot);
      bodyPivot.add(hipPivot);
      legs.push({ hipPivot, kneePivot, phase });
    });

    g.scale.setScalar(isGoat ? 2.1 : 2.3);
    return { mesh: g, bodyPivot, legs };
  }

  function buildAll(THREE, opts = {}) {
    if (rootGroup && opts.scene) opts.scene.remove(rootGroup);
    birds = [];
    fishes = [];
    landAnimals = [];

    if (typeof opts.getTerrainHeight === "function") getHeightFn = opts.getTerrainHeight;
    if (typeof opts.riverCenterZ === "function") riverCenterZFn = opts.riverCenterZ;
    if (typeof opts.riverHalfWidth === "function") riverHalfWidthFn = opts.riverHalfWidth;

    rootGroup = new THREE.Group();
    if (opts.scene) opts.scene.add(rootGroup);

    // ۱. پرنده‌ها در ارتفاع قابل‌دید آسمان اطراف آبادی
    for (let i = 0; i < 36; i++) {
      const isEagle = i % 5 === 0;
      const b = createLowPolyBird(THREE, isEagle);
      const centerX = (Math.random() - 0.5) * 32000;
      const centerZ = (Math.random() - 0.5) * 32000;
      const radius = 900 + Math.random() * 2800;
      const altitude = (isEagle ? 650 : 280) + Math.random() * 550;
      const angle = Math.random() * Math.PI * 2;
      const speed = (isEagle ? 0.14 : 0.24) + Math.random() * 0.09;

      rootGroup.add(b.mesh);
      birds.push({
        ...b,
        centerX,
        centerZ,
        radius,
        altitude,
        angle,
        speed,
        flapSpeed: isEagle ? 4.4 : 8.5,
        phase: Math.random() * Math.PI * 2
      });
    }

    // ۲. ماهی‌ها در مسیر رودخانه
    for (let i = 0; i < 48; i++) {
      const f = createLowPolyFish(THREE);
      const x = (Math.random() - 0.5) * 68000;
      const laneRatio = (Math.random() - 0.5) * 1.1;
      const dir = Math.random() > 0.5 ? 1 : -1;
      const speed = 16 + Math.random() * 14;

      rootGroup.add(f.mesh);
      fishes.push({
        ...f,
        x,
        laneRatio,
        dir,
        speed,
        phase: Math.random() * Math.PI * 2
      });
    }

    // ۳. آهوها و بزهای کوهی در کوه‌پایه و حاشیه جنگل (دور از جاده وسط)
    for (let i = 0; i < 32; i++) {
      const isGoat = i % 2 === 0;
      const a = createLowPolyWildAnimal(THREE, isGoat ? "goat" : "deer");
      const homeX = (Math.random() - 0.5) * 44000;
      const homeZ = isGoat
        ? (-26000 - Math.random() * 14000)
        : (riverCenterZFn(homeX) + riverHalfWidthFn(homeX) + 600 + Math.random() * 6500);

      const heading = Math.random() * Math.PI * 2;
      rootGroup.add(a.mesh);
      landAnimals.push({
        ...a,
        x: homeX,
        z: homeZ,
        homeX,
        homeZ,
        heading,
        speed: 9 + Math.random() * 3.5,
        idleTimer: Math.random() * 2.5,
        isIdle: false,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function update(dt, nowSec, opts = {}) {
    if (!rootGroup) return;
    const camDist = opts && typeof opts.camDist === "number" ? opts.camDist : 10000;
    rootGroup.visible = camDist < 65000;
    if (!rootGroup.visible) return;

    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      b.angle += b.speed * dt;
      const bx = b.centerX + Math.cos(b.angle) * b.radius;
      const bz = b.centerZ + Math.sin(b.angle) * b.radius;
      const gy = getHeightFn(bx, bz);
      const by = Math.max(gy + 110, b.altitude + Math.sin(nowSec * 0.9 + b.phase) * 35);

      b.mesh.position.set(bx, by, bz);
      b.mesh.rotation.y = -b.angle;

      const flap = Math.sin(nowSec * b.flapSpeed + b.phase) * 0.55;
      b.leftWingPivot.rotation.z = flap;
      b.rightWingPivot.rotation.z = -flap;
    }

    const showDetails = camDist < 42000;
    for (let i = 0; i < fishes.length; i++) {
      const f = fishes[i];
      f.mesh.visible = showDetails;
      if (!showDetails) continue;

      f.x += f.dir * f.speed * dt;
      if (f.x > 44000) f.x = -44000;
      if (f.x < -44000) f.x = 44000;

      const rz = riverCenterZFn(f.x);
      const rw = riverHalfWidthFn(f.x);
      const fz = rz + f.laneRatio * rw * 0.75 + Math.sin(nowSec * 1.4 + f.phase) * 18;
      f.mesh.position.set(f.x, -4.5, fz);
      f.mesh.rotation.y = f.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      f.tailPivot.rotation.y = Math.sin(nowSec * 8.5 + f.phase) * 0.45;
    }

    for (let i = 0; i < landAnimals.length; i++) {
      const a = landAnimals[i];
      a.mesh.visible = showDetails;
      if (!showDetails) continue;

      a.idleTimer -= dt;
      if (a.idleTimer <= 0) {
        a.isIdle = !a.isIdle;
        a.idleTimer = a.isIdle ? (1.8 + Math.random() * 2.5) : (4.5 + Math.random() * 5.0);
        if (!a.isIdle) {
          const dx = a.homeX - a.x;
          const dz = a.homeZ - a.z;
          if (Math.hypot(dx, dz) > 2500) {
            a.heading = Math.atan2(dx, dz);
          } else {
            a.heading += (Math.random() - 0.5) * 1.6;
          }
        }
      }

      if (!a.isIdle) {
        const nextX = a.x + Math.sin(a.heading) * a.speed * dt;
        const nextZ = a.z + Math.cos(a.heading) * a.speed * dt;

        if (Math.abs(nextZ) > 1800) {
          a.x = nextX;
          a.z = nextZ;
        } else {
          a.heading += Math.PI * 0.75;
        }

        const t = nowSec * (a.speed * 0.65) + a.phase;
        a.bodyPivot.position.y = Math.abs(Math.sin(t)) * 0.35;
        for (let l = 0; l < a.legs.length; l++) {
          const leg = a.legs[l];
          const w = Math.sin(t + leg.phase);
          leg.hipPivot.rotation.x = w * 0.52;
          leg.kneePivot.rotation.x = Math.max(0, -Math.cos(t + leg.phase)) * 0.58;
        }
      } else {
        a.bodyPivot.position.y = 0;
        for (let l = 0; l < a.legs.length; l++) {
          a.legs[l].hipPivot.rotation.x *= 0.82;
          a.legs[l].kneePivot.rotation.x *= 0.82;
        }
      }

      const gy = getHeightFn(a.x, a.z);
      a.mesh.position.set(a.x, gy, a.z);
      a.mesh.rotation.y = a.heading;
    }
  }

  return { buildAll, update };
})();
