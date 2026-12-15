/* =========================================================
   آبادینو | ماژول حیات‌وحش به سبک لوپلی (پرنده، ماهی، آهو، بز کوهی)
   - سطوح چندضلعی تمیز (flatShading: true) با تناسبات طبیعی
   - کاملاً دور از جاده اصلی (بدون تداخل با کاروان‌ها و رهگذرها)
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

  // پرنده لوپلی با بال‌های زاویه‌دار
  function createLowPolyBird(THREE, isEagle = false) {
    const g = new THREE.Group();
    const sc = isEagle ? 1.85 : 1.1;
    const bodyMat = polyMat(THREE, isEagle ? 0x4a3322 : 0xe2e8f0, { roughness: 0.82 });
    const wingMat = polyMat(THREE, isEagle ? 0x2c1d12 : 0x94a3b8, { roughness: 0.85, doubleSide: true });
    const beakMat = polyMat(THREE, 0xeab308, { roughness: 0.5 });

    const bodyGeo = new THREE.ConeGeometry(1.15 * sc, 5.4 * sc, 5);
    bodyGeo.rotateX(Math.PI * 0.5);
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.scale.set(1.15, 0.85, 1.0);
    g.add(body);

    const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95 * sc, 0), bodyMat);
    head.position.set(0, 0.35 * sc, 2.5 * sc);
    g.add(head);

    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.32 * sc, 1.1 * sc, 4), beakMat);
    beak.rotation.x = Math.PI * 0.5;
    beak.position.set(0, 0.25 * sc, 3.6 * sc);
    g.add(beak);

    // بال لوپلی چندضلعی (چپ و راست)
    const wingShape = new THREE.BoxGeometry(6.2 * sc, 0.22 * sc, 2.2 * sc, 2, 1, 1);
    const wPos = wingShape.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      const wz = wPos.getZ(i);
      const wx = Math.abs(wPos.getX(i));
      if (wz < 0 && wx > 2.0 * sc) {
        wPos.setZ(i, wz - 0.55 * sc);
      }
    }
    wingShape.computeVertexNormals();

    const leftWingPivot = new THREE.Group();
    leftWingPivot.position.set(-0.7 * sc, 0.2 * sc, 0.4 * sc);
    const lw = new THREE.Mesh(wingShape, wingMat);
    lw.position.x = -3.1 * sc;
    leftWingPivot.add(lw);
    g.add(leftWingPivot);

    const rightWingPivot = new THREE.Group();
    rightWingPivot.position.set(0.7 * sc, 0.2 * sc, 0.4 * sc);
    const rw = new THREE.Mesh(wingShape, wingMat);
    rw.position.x = 3.1 * sc;
    rightWingPivot.add(rw);
    g.add(rightWingPivot);

    return { mesh: g, leftWingPivot, rightWingPivot };
  }

  // ماهی لوپلی با بدنه زاویه‌دار و دم متحرک
  function createLowPolyFish(THREE) {
    const g = new THREE.Group();
    const palettes = [
      { body: 0x64748b, fin: 0x38bdf8 },
      { body: 0xd97706, fin: 0xfbbf24 },
      { body: 0x0284c7, fin: 0xbae6fd },
      { body: 0xcbd5e1, fin: 0x64748b }
    ];
    const pal = palettes[Math.floor(Math.random() * palettes.length)];
    const bodyMat = polyMat(THREE, pal.body, { roughness: 0.35, metalness: 0.25 });
    const finMat = polyMat(THREE, pal.fin, { roughness: 0.45, doubleSide: true });

    const bodyGeo = new THREE.IcosahedronGeometry(1.5, 1);
    bodyGeo.scale(0.55, 0.85, 2.3);
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    g.add(body);

    const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.5, 4), finMat);
    dorsal.position.set(0, 1.4, -0.2);
    dorsal.rotation.x = -0.35;
    g.add(dorsal);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -3.2);
    const tailGeo = new THREE.ConeGeometry(1.3, 2.4, 4);
    tailGeo.rotateX(-Math.PI * 0.5);
    tailGeo.scale(0.25, 1.2, 1.0);
    const tail = new THREE.Mesh(tailGeo, finMat);
    tail.position.z = -1.1;
    tailPivot.add(tail);
    g.add(tailPivot);

    const sc = 1.65 + Math.random() * 1.35;
    g.scale.setScalar(sc);
    return { mesh: g, tailPivot };
  }

  // آهو و بز کوهی لوپلی
  function createLowPolyWildAnimal(THREE, type = "deer") {
    const g = new THREE.Group();
    const isGoat = type === "goat";

    const coatMat = polyMat(THREE, isGoat ? 0x8a7c6a : 0xb5743c, { roughness: 0.85 });
    const bellyMat = polyMat(THREE, isGoat ? 0xb8ad9e : 0xe2c399, { roughness: 0.88 });
    const darkMat = polyMat(THREE, isGoat ? 0x3b352e : 0x543318, { roughness: 0.9 });

    const bodyPivot = new THREE.Group();
    g.add(bodyPivot);

    const torsoGeo = new THREE.IcosahedronGeometry(2.3, 1);
    torsoGeo.scale(0.65, 0.62, 1.45);
    const torso = new THREE.Mesh(torsoGeo, coatMat);
    torso.position.y = 4.6;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 1.05, 2.8, 6), coatMat);
    neck.position.set(0, 6.2, 2.4);
    neck.rotation.x = 0.42;
    bodyPivot.add(neck);

    const headGeo = new THREE.IcosahedronGeometry(1.05, 0);
    headGeo.scale(0.75, 0.78, 1.35);
    const head = new THREE.Mesh(headGeo, coatMat);
    head.position.set(0, 7.6, 3.3);
    bodyPivot.add(head);

    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.3, 5), bellyMat);
    snout.rotation.x = Math.PI * 0.5;
    snout.position.set(0, 7.35, 4.4);
    bodyPivot.add(snout);

    const hornGeo = new THREE.ConeGeometry(0.2, isGoat ? 2.1 : 1.5, 5);
    [-0.45, 0.45].forEach(hx => {
      const horn = new THREE.Mesh(hornGeo, darkMat);
      horn.position.set(hx, 8.75, 2.85);
      horn.rotation.x = isGoat ? -0.5 : -0.15;
      bodyPivot.add(horn);
    });

    const legs = [];
    const legGeo = new THREE.CylinderGeometry(0.32, 0.22, 3.8, 5);
    [[-0.85, 2.1, 0], [0.85, 2.1, Math.PI], [-0.85, -2.1, Math.PI], [0.85, -2.1, 0]].forEach(([lx, lz, phase]) => {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 3.8, lz);
      const leg = new THREE.Mesh(legGeo, darkMat);
      leg.position.y = -1.9;
      pivot.add(leg);
      bodyPivot.add(pivot);
      legs.push({ pivot, phase });
    });

    g.scale.setScalar(isGoat ? 1.15 : 1.25);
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

    // ۱. پرنده‌های لوپلی در آسمان
    for (let i = 0; i < 34; i++) {
      const isEagle = i % 5 === 0;
      const b = createLowPolyBird(THREE, isEagle);
      const centerX = (Math.random() - 0.5) * 76000;
      const centerZ = (Math.random() - 0.5) * 76000;
      const radius = 1400 + Math.random() * 4200;
      const altitude = (isEagle ? 1150 : 520) + Math.random() * 900;
      const angle = Math.random() * Math.PI * 2;
      const speed = (isEagle ? 0.13 : 0.22) + Math.random() * 0.09;

      rootGroup.add(b.mesh);
      birds.push({
        ...b,
        centerX,
        centerZ,
        radius,
        altitude,
        angle,
        speed,
        flapSpeed: isEagle ? 4.2 : 8.2,
        phase: Math.random() * Math.PI * 2
      });
    }

    // ۲. ماهی‌های لوپلی داخل رودخانه
    for (let i = 0; i < 45; i++) {
      const f = createLowPolyFish(THREE);
      const x = (Math.random() - 0.5) * 84000;
      const laneRatio = (Math.random() - 0.5) * 1.1;
      const dir = Math.random() > 0.5 ? 1 : -1;
      const speed = 15 + Math.random() * 14;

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

    // ۳. آهوها و بزهای کوهی لوپلی (دور از جاده وسط)
    for (let i = 0; i < 26; i++) {
      const isGoat = i % 2 === 0;
      const a = createLowPolyWildAnimal(THREE, isGoat ? "goat" : "deer");
      const homeX = (Math.random() - 0.5) * 72000;
      const homeZ = isGoat
        ? (-32000 - Math.random() * 11000)
        : (riverCenterZFn(homeX) + riverHalfWidthFn(homeX) + 800 + Math.random() * 5500);

      const heading = Math.random() * Math.PI * 2;
      rootGroup.add(a.mesh);
      landAnimals.push({
        ...a,
        x: homeX,
        z: homeZ,
        homeX,
        homeZ,
        heading,
        speed: 8.5 + Math.random() * 3.5,
        idleTimer: Math.random() * 3,
        isIdle: Math.random() > 0.55,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function update(dt, nowSec, opts = {}) {
    if (!rootGroup) return;
    const camDist = opts && typeof opts.camDist === "number" ? opts.camDist : 10000;
    rootGroup.visible = camDist < 55000;
    if (!rootGroup.visible) return;

    for (let i = 0; i < birds.length; i++) {
      const b = birds[i];
      b.angle += b.speed * dt;
      const bx = b.centerX + Math.cos(b.angle) * b.radius;
      const bz = b.centerZ + Math.sin(b.angle) * b.radius;
      const gy = getHeightFn(bx, bz);
      const by = Math.max(gy + 120, b.altitude + Math.sin(nowSec * 0.8 + b.phase) * 45);

      b.mesh.position.set(bx, by, bz);
      b.mesh.rotation.y = -b.angle;

      const flap = Math.sin(nowSec * b.flapSpeed + b.phase) * 0.52;
      b.leftWingPivot.rotation.z = flap;
      b.rightWingPivot.rotation.z = -flap;
    }

    const showDetails = camDist < 28000;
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
      f.mesh.position.set(f.x, -11.5, fz);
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
        a.idleTimer = a.isIdle ? (2.5 + Math.random() * 4.0) : (4.0 + Math.random() * 6.0);
        if (!a.isIdle) {
          const dx = a.homeX - a.x;
          const dz = a.homeZ - a.z;
          if (Math.hypot(dx, dz) > 2200) {
            a.heading = Math.atan2(dx, dz);
          } else {
            a.heading += (Math.random() - 0.5) * 1.8;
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

        const t = nowSec * (a.speed * 0.55) + a.phase;
        a.bodyPivot.position.y = Math.abs(Math.sin(t)) * 0.25;
        for (let l = 0; l < a.legs.length; l++) {
          a.legs[l].pivot.rotation.x = Math.sin(t + a.legs[l].phase) * 0.52;
        }
      } else {
        a.bodyPivot.position.y = 0;
        for (let l = 0; l < a.legs.length; l++) {
          a.legs[l].pivot.rotation.x *= 0.85;
        }
      }

      const gy = getHeightFn(a.x, a.z);
      a.mesh.position.set(a.x, gy, a.z);
      a.mesh.rotation.y = a.heading;
    }
  }

  return { buildAll, update };
})();
