/* =========================================================
   آبادینو | ماژول حیات‌وحش به سبک لوپلی (اسب‌های آزاد، آهو، بز کوهی، پرنده و ماهی)
   - ساخته‌شده با قطعات چندوجهی IcosahedronGeometry(1,0) و استخوان‌های ۵ضلعی
   - چرخه طبیعی راه رفتن و چریدن (خم کردن گردن به سمت زمین) + پرنده‌ها و ماهی‌ها
   - کاملاً دور از جاده اصلی (هیچ حیوانی وارد مسیر کاروان‌ها نمی‌شود)
   ========================================================= */

window.ABADINO_WILDLIFE = (() => {
  let rootGroup = null;
  let birds = [];
  let fishes = [];
  let landAnimals = [];
  let icoGeo = null;

  let getHeightFn = () => 0;
  let riverCenterZFn = () => 48000;
  let riverHalfWidthFn = () => 1200;

  function polyMat(THREE, colorHex, opts = {}) {
    return new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: opts.roughness !== undefined ? opts.roughness : 1,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.04,
      flatShading: true,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide
    });
  }

  function addPart(THREE, parent, x, y, z, sx, sy, sz, material, rx = 0, ry = 0, rz = 0) {
    if (!icoGeo) icoGeo = new THREE.IcosahedronGeometry(1, 0);
    const mesh = new THREE.Mesh(icoGeo, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function addBone(THREE, parent, length, radius, material) {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.7, radius, length, 5),
      material
    );
    mesh.position.y = -length / 2;
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  // ۱. اسب وحشی لوپلی (با قابلیت راه رفتن و چریدن)
  function createWildLowPolyHorse(THREE) {
    const palettes = [
      {
        main: polyMat(THREE, 0x9b482b),
        dark: polyMat(THREE, 0x71351f),
        light: polyMat(THREE, 0xc77a4d),
        mane: polyMat(THREE, 0xe9c58a),
        hoof: polyMat(THREE, 0x302019)
      },
      {
        main: polyMat(THREE, 0x6b381e),
        dark: polyMat(THREE, 0x452211),
        light: polyMat(THREE, 0x8f4e2d),
        mane: polyMat(THREE, 0x241711),
        hoof: polyMat(THREE, 0x1f1612)
      },
      {
        main: polyMat(THREE, 0xe5ded2),
        dark: polyMat(THREE, 0xc2b8ab),
        light: polyMat(THREE, 0xf5f2eb),
        mane: polyMat(THREE, 0xa69d92),
        hoof: polyMat(THREE, 0x362d26)
      }
    ];
    const pal = palettes[Math.floor(Math.random() * palettes.length)];
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a120d });

    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    addPart(THREE, bodyPivot, 0, 1.35, 0, 0.36, 0.48, 0.85, pal.main);
    addPart(THREE, bodyPivot, 0, 1.42, 0.55, 0.36, 0.48, 0.38, pal.light);
    addPart(THREE, bodyPivot, 0, 1.40, -0.55, 0.36, 0.45, 0.42, pal.main);

    const neck = new THREE.Group();
    neck.position.set(0, 1.55, 0.48);
    bodyPivot.add(neck);

    addPart(THREE, neck, 0, 0.48, 0.15, 0.28, 0.63, 0.27, pal.main);

    const head = new THREE.Group();
    head.position.set(0, 0.95, 0.28);
    neck.add(head);

    addPart(THREE, head, 0, 0, 0, 0.25, 0.34, 0.29, pal.light);
    addPart(THREE, head, 0, -0.23, 0.18, 0.19, 0.14, 0.25, pal.main);

    addPart(THREE, head, 0.22, 0.06, 0.12, 0.035, 0.055, 0.045, eyeMat);
    addPart(THREE, head, -0.22, 0.06, 0.12, 0.035, 0.055, 0.045, eyeMat);

    addPart(THREE, head, 0.10, 0.35, -0.08, 0.07, 0.18, 0.07, pal.dark);
    addPart(THREE, head, -0.10, 0.35, -0.08, 0.07, 0.18, 0.07, pal.main);

    for (let i = 0; i < 8; i++) {
      addPart(THREE, neck, 0, 0.95 - i * 0.13, -0.08 + i * 0.025, 0.25, 0.14, 0.13, pal.mane);
    }

    const legs = [];
    [
      [0.22, 1.15, 0.48],
      [-0.22, 1.15, 0.48],
      [0.22, 1.15, -0.55],
      [-0.22, 1.15, -0.55]
    ].forEach((p, i) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(p[0], p[1], p[2]);
      bodyPivot.add(hipPivot);

      addBone(THREE, hipPivot, 0.58, 0.13, i < 2 ? pal.main : pal.dark);

      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.55, 0);
      hipPivot.add(kneePivot);

      addBone(THREE, kneePivot, 0.55, 0.065, pal.light);
      addPart(THREE, kneePivot, 0, -0.57, 0, 0.11, 0.09, 0.12, pal.hoof);

      const phase = i % 2 === 0 ? 0 : Math.PI;
      legs.push({ hipPivot, kneePivot, phase });
    });

    const tail = new THREE.Group();
    tail.position.set(0, 1.65, -0.82);
    bodyPivot.add(tail);
    addPart(THREE, tail, 0, -0.30, -0.12, 0.13, 0.35, 0.13, pal.mane);
    addPart(THREE, tail, 0, -0.58, -0.18, 0.12, 0.28, 0.12, pal.mane);

    root.scale.setScalar(7.6);
    return { mesh: root, bodyPivot, neck, head, tail, legs, canGraze: true };
  }

  // ۲. آهو و بز کوهی لوپلی با همان قطعات چندوجهی و استخوان‌های ۵ضلعی
  function createLowPolyWildAnimal(THREE, type = "deer") {
    const isGoat = type === "goat";
    const mainMat = polyMat(THREE, isGoat ? 0x8a7c6a : 0xb5743c);
    const darkMat = polyMat(THREE, isGoat ? 0x4f473d : 0x693f1d);
    const lightMat = polyMat(THREE, isGoat ? 0xc2b6a6 : 0xe8cca4);
    const hoofMat = polyMat(THREE, 0x29211b);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a120d });

    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    addPart(THREE, bodyPivot, 0, 1.15, 0, 0.28, 0.36, 0.68, mainMat);
    addPart(THREE, bodyPivot, 0, 1.20, 0.42, 0.27, 0.35, 0.30, lightMat);
    addPart(THREE, bodyPivot, 0, 1.18, -0.42, 0.27, 0.34, 0.32, mainMat);

    const neck = new THREE.Group();
    neck.position.set(0, 1.32, 0.38);
    bodyPivot.add(neck);
    addPart(THREE, neck, 0, 0.38, 0.12, 0.18, 0.48, 0.20, mainMat);

    const head = new THREE.Group();
    head.position.set(0, 0.76, 0.22);
    neck.add(head);

    addPart(THREE, head, 0, 0, 0, 0.19, 0.24, 0.24, mainMat);
    addPart(THREE, head, 0, -0.10, 0.18, 0.13, 0.11, 0.18, lightMat);

    addPart(THREE, head, 0.16, 0.05, 0.10, 0.03, 0.045, 0.035, eyeMat);
    addPart(THREE, head, -0.16, 0.05, 0.10, 0.03, 0.045, 0.035, eyeMat);

    // گوش‌ها و شاخ‌ها
    addPart(THREE, head, 0.11, 0.22, -0.05, 0.05, 0.14, 0.05, mainMat);
    addPart(THREE, head, -0.11, 0.22, -0.05, 0.05, 0.14, 0.05, mainMat);

    const hornH = isGoat ? 0.34 : 0.25;
    const hornTilt = isGoat ? -0.45 : -0.15;
    addPart(THREE, head, 0.07, 0.28, -0.08, 0.04, hornH, 0.04, darkMat, hornTilt, 0, 0);
    addPart(THREE, head, -0.07, 0.28, -0.08, 0.04, hornH, 0.04, darkMat, hornTilt, 0, 0);

    const legs = [];
    [
      [0.17, 0.96, 0.38],
      [-0.17, 0.96, 0.38],
      [0.17, 0.96, -0.42],
      [-0.17, 0.96, -0.42]
    ].forEach((p, i) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(p[0], p[1], p[2]);
      bodyPivot.add(hipPivot);

      addBone(THREE, hipPivot, 0.48, 0.09, mainMat);

      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.46, 0);
      hipPivot.add(kneePivot);

      addBone(THREE, kneePivot, 0.46, 0.05, darkMat);
      addPart(THREE, kneePivot, 0, -0.48, 0, 0.08, 0.07, 0.09, hoofMat);

      const phase = i % 2 === 0 ? 0 : Math.PI;
      legs.push({ hipPivot, kneePivot, phase });
    });

    const tail = new THREE.Group();
    tail.position.set(0, 1.32, -0.66);
    bodyPivot.add(tail);
    addPart(THREE, tail, 0, -0.12, -0.06, 0.07, 0.16, 0.07, lightMat);

    root.scale.setScalar(isGoat ? 6.4 : 6.8);
    return { mesh: root, bodyPivot, neck, head, tail, legs, canGraze: true };
  }

  // ۳. پرنده لوپلی چندوجهی
  function createLowPolyBird(THREE, isEagle = false) {
    const g = new THREE.Group();
    const sc = isEagle ? 3.5 : 2.3;
    const bodyMat = polyMat(THREE, isEagle ? 0x5c3e28 : 0xf1f5f9);
    const wingMat = polyMat(THREE, isEagle ? 0x3b2617 : 0x94a3b8, { doubleSide: true });
    const beakMat = polyMat(THREE, 0xeab308);

    addPart(THREE, g, 0, 0, 0, 0.75 * sc, 0.62 * sc, 2.5 * sc, bodyMat);
    addPart(THREE, g, 0, 0.35 * sc, 2.3 * sc, 0.65 * sc, 0.62 * sc, 0.75 * sc, bodyMat);
    addPart(THREE, g, 0, 0.25 * sc, 3.1 * sc, 0.25 * sc, 0.22 * sc, 0.55 * sc, beakMat);

    const leftWingPivot = new THREE.Group();
    leftWingPivot.position.set(-0.55 * sc, 0.15 * sc, 0.3 * sc);
    addPart(THREE, leftWingPivot, -2.8 * sc, 0, -0.1 * sc, 2.9 * sc, 0.14 * sc, 1.15 * sc, wingMat);
    g.add(leftWingPivot);

    const rightWingPivot = new THREE.Group();
    rightWingPivot.position.set(0.55 * sc, 0.15 * sc, 0.3 * sc);
    addPart(THREE, rightWingPivot, 2.8 * sc, 0, -0.1 * sc, 2.9 * sc, 0.14 * sc, 1.15 * sc, wingMat);
    g.add(rightWingPivot);

    return { mesh: g, leftWingPivot, rightWingPivot };
  }

  // ۴. ماهی لوپلی چندوجهی
  function createLowPolyFish(THREE) {
    const g = new THREE.Group();
    const palettes = [
      { body: 0x475569, fin: 0x38bdf8 },
      { body: 0xd97706, fin: 0xfbbf24 },
      { body: 0x0284c7, fin: 0xe0f2fe },
      { body: 0xe2e8f0, fin: 0x64748b }
    ];
    const pal = palettes[Math.floor(Math.random() * palettes.length)];
    const bodyMat = polyMat(THREE, pal.body, { roughness: 0.45, metalness: 0.2 });
    const finMat = polyMat(THREE, pal.fin, { roughness: 0.5, doubleSide: true });

    addPart(THREE, g, 0, 0, 0, 0.85, 1.25, 3.4, bodyMat);
    addPart(THREE, g, 0, 1.25, -0.2, 0.18, 0.75, 0.95, finMat);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -3.1);
    addPart(THREE, tailPivot, 0, 0, -1.1, 0.2, 1.35, 1.2, finMat);
    g.add(tailPivot);

    const sc = 3.4 + Math.random() * 2.2;
    g.scale.setScalar(sc);
    return { mesh: g, tailPivot };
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
    for (let i = 0; i < 36; i++) {
      const isEagle = i % 5 === 0;
      const b = createLowPolyBird(THREE, isEagle);
      const centerX = (Math.random() - 0.5) * 32000;
      const centerZ = (Math.random() - 0.5) * 32000;
      const radius = 900 + Math.random() * 2800;
      const altitude = (isEagle ? 620 : 260) + Math.random() * 520;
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

    // ۲. ماهی‌های لوپلی داخل رودخانه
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

    // ۳. گله اسب‌های آزاد در دشت + آهو در حاشیه جنگل + بز کوهی در کوه‌پایه (دور از جاده وسط)
    for (let i = 0; i < 36; i++) {
      const mod = i % 3;
      let animalObj;
      let homeX = (Math.random() - 0.5) * 44000;
      let homeZ;

      if (mod === 0) {
        // اسب وحشی لوپلی در دشت‌های شمال و جنوب آبادی
        animalObj = createWildLowPolyHorse(THREE);
        homeZ = i % 6 === 0
          ? (-6500 - Math.random() * 14000)
          : (12000 + Math.random() * 24000);
      } else if (mod === 1) {
        // بز کوهی در کوه‌پایه‌های شمال
        animalObj = createLowPolyWildAnimal(THREE, "goat");
        homeZ = -26000 - Math.random() * 14000;
      } else {
        // آهو در حاشیه رودخانه و جنگل جنوب
        animalObj = createLowPolyWildAnimal(THREE, "deer");
        homeZ = riverCenterZFn(homeX) + riverHalfWidthFn(homeX) + 600 + Math.random() * 6500;
      }

      const heading = Math.random() * Math.PI * 2;
      rootGroup.add(animalObj.mesh);
      landAnimals.push({
        ...animalObj,
        x: homeX,
        z: homeZ,
        homeX,
        homeZ,
        heading,
        speed: 9 + Math.random() * 3.5,
        time: Math.random() * 20
      });
    }
  }

  function update(dt, nowSec, opts = {}) {
    if (!rootGroup) return;
    const camDist = opts && typeof opts.camDist === "number" ? opts.camDist : 10000;
    rootGroup.visible = camDist < 65000;
    if (!rootGroup.visible) return;

    // به‌روزرسانی پرنده‌ها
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

    // به‌روزرسانی ماهی‌ها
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

    // به‌روزرسانی اسب‌های آزاد، آهوها و بزهای کوهی (چرخه راه رفتن و چریدن)
    for (let i = 0; i < landAnimals.length; i++) {
      const a = landAnimals[i];
      a.mesh.visible = showDetails;
      if (!showDetails) continue;

      a.time += dt;

      // چرخه راه رفتن و چریدن دقیقاً مطابق منطق کد ارسالی
      const grazing = Math.sin(a.time * 0.25) > 0.25;
      const walkAmount = grazing ? 0.05 : 1;

      if (!grazing) {
        const dx = a.homeX - a.x;
        const dz = a.homeZ - a.z;
        if (Math.hypot(dx, dz) > 2600) {
          const targetH = Math.atan2(dx, dz);
          a.heading += (targetH - a.heading) * Math.min(1, dt * 1.5);
        } else {
          a.heading += Math.sin(a.time * 0.4) * dt * 0.35;
        }

        const nextX = a.x + Math.sin(a.heading) * a.speed * dt;
        const nextZ = a.z + Math.cos(a.heading) * a.speed * dt;

        // جلوگیری کامل از نزدیک شدن به جاده وسط (|z| < 1800)
        if (Math.abs(nextZ) > 1800) {
          a.x = nextX;
          a.z = nextZ;
        } else {
          a.heading += Math.PI * 0.75;
        }
      }

      // حرکت چهار پا با مفصل زانو
      for (let l = 0; l < a.legs.length; l++) {
        const item = a.legs[l];
        item.hipPivot.rotation.x = Math.sin(a.time * 3 + item.phase) * 0.32 * walkAmount;
        item.kneePivot.rotation.x = Math.max(0, Math.sin(a.time * 3 + item.phase)) * 0.40 * walkAmount;
      }

      // خم شدن گردن و سر برای چریدن روی زمین
      if (a.neck) {
        const targetNeck = grazing ? 0.85 : 0;
        a.neck.rotation.x += (targetNeck - a.neck.rotation.x) * Math.min(dt * 2, 1);
      }
      if (a.head) {
        a.head.rotation.x = grazing ? -0.15 + Math.sin(a.time * 2) * 0.08 : 0;
      }
      if (a.tail) {
        a.tail.rotation.z = Math.sin(a.time * 2) * 0.15;
      }

      const gy = getHeightFn(a.x, a.z);
      const bounceY = Math.abs(Math.sin(a.time * 3)) * 0.18 * walkAmount;
      a.mesh.position.set(a.x, gy + bounceY, a.z);
      a.mesh.rotation.y = a.heading;
    }
  }

  return { buildAll, update };
})();
