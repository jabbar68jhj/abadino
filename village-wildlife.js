/* =========================================================
   آبادینو | ماژول حیات‌وحش (پرنده‌ها، ماهی‌ها، آهوها و بزهای کوهی)
   - کاملاً دور از جاده اصلی (هیچ حیوانی وارد مسیر کاروان‌ها نمی‌شود)
   - سرعت طبیعی و بهینه برای گوشی
   ========================================================= */

window.ABADINO_WILDLIFE = (() => {
  let rootGroup = null;
  let birds = [];
  let fishes = [];
  let landAnimals = [];

  let getHeightFn = () => 0;
  let riverCenterZFn = () => 48000;
  let riverHalfWidthFn = () => 1200;

  function createBird(THREE, isEagle = false) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: isEagle ? 0x3b2a1e : 0xf1f5f9,
      roughness: 0.85
    });
    const wingMat = new THREE.MeshStandardMaterial({
      color: isEagle ? 0x261a12 : 0xcbd5e1,
      roughness: 0.85,
      side: THREE.DoubleSide
    });

    const sc = isEagle ? 1.8 : 1.05;
    const body = new THREE.Mesh(new THREE.ConeGeometry(1.1 * sc, 5.2 * sc, 6), mat);
    body.rotation.x = Math.PI * 0.5;
    g.add(body);

    const wingGeo = new THREE.BoxGeometry(5.6 * sc, 0.18 * sc, 1.9 * sc);

    const leftWingPivot = new THREE.Group();
    leftWingPivot.position.set(-0.6 * sc, 0.1 * sc, 0);
    const lw = new THREE.Mesh(wingGeo, wingMat);
    lw.position.x = -2.8 * sc;
    leftWingPivot.add(lw);
    g.add(leftWingPivot);

    const rightWingPivot = new THREE.Group();
    rightWingPivot.position.set(0.6 * sc, 0.1 * sc, 0);
    const rw = new THREE.Mesh(wingGeo, wingMat);
    rw.position.x = 2.8 * sc;
    rightWingPivot.add(rw);
    g.add(rightWingPivot);

    return { mesh: g, leftWingPivot, rightWingPivot };
  }

  function createFish(THREE) {
    const g = new THREE.Group();
    const colors = [0x94a3b8, 0xd97706, 0x38bdf8, 0xe2e8f0];
    const col = colors[Math.floor(Math.random() * colors.length)];
    const mat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.3 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(1.6, 8, 6), mat);
    body.scale.set(0.6, 0.75, 2.2);
    g.add(body);

    const tailPivot = new THREE.Group();
    tailPivot.position.set(0, 0, -3.2);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(1.1, 2.4, 4), mat);
    tail.rotation.x = -Math.PI * 0.5;
    tail.position.z = -1.0;
    tailPivot.add(tail);
    g.add(tailPivot);

    const sc = 1.6 + Math.random() * 1.4;
    g.scale.setScalar(sc);
    return { mesh: g, tailPivot };
  }

  function createWildAnimal(THREE, type = "deer") {
    const g = new THREE.Group();
    const isGoat = type === "goat";
    const bodyMat = new THREE.MeshStandardMaterial({
      color: isGoat ? 0x8b7d6b : 0xb57b45,
      roughness: 0.88
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: isGoat ? 0x4a433b : 0x5c3a1e,
      roughness: 0.9
    });

    const bodyPivot = new THREE.Group();
    g.add(bodyPivot);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 5.6), bodyMat);
    torso.position.y = 4.6;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const neck = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.8, 1.5), bodyMat);
    neck.position.set(0, 6.2, 2.5);
    neck.rotation.x = 0.35;
    bodyPivot.add(neck);

    const head = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.4, 2.3), bodyMat);
    head.position.set(0, 7.6, 3.3);
    bodyPivot.add(head);

    // شاخ برای بز کوهی یا آهو
    const hornGeo = new THREE.ConeGeometry(0.18, isGoat ? 1.9 : 1.4, 5);
    [-0.45, 0.45].forEach(hx => {
      const horn = new THREE.Mesh(hornGeo, darkMat);
      horn.position.set(hx, 8.7, 2.8);
      horn.rotation.x = isGoat ? -0.45 : -0.15;
      bodyPivot.add(horn);
    });

    const legs = [];
    const legGeo = new THREE.BoxGeometry(0.55, 3.8, 0.55);
    [[-0.9, 2.0, 0], [0.9, 2.0, 1.57], [-0.9, -2.0, 3.14], [0.9, -2.0, 4.71]].forEach(([lx, lz, phase]) => {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 3.8, lz);
      const leg = new THREE.Mesh(legGeo, darkMat);
      leg.position.y = -1.9;
      pivot.add(leg);
      bodyPivot.add(pivot);
      legs.push({ pivot, phase });
    });

    const sc = isGoat ? 1.15 : 1.25;
    g.scale.setScalar(sc);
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

    // ۱. پرنده‌ها در آسمان
    const birdCount = 34;
    for (let i = 0; i < birdCount; i++) {
      const isEagle = i % 5 === 0;
      const b = createBird(THREE, isEagle);
      const centerX = (Math.random() - 0.5) * 76000;
      const centerZ = (Math.random() - 0.5) * 76000;
      const radius = 1400 + Math.random() * 4200;
      const altitude = (isEagle ? 1100 : 480) + Math.random() * 900;
      const angle = Math.random() * Math.PI * 2;
      const speed = (isEagle ? 0.14 : 0.24) + Math.random() * 0.1;

      rootGroup.add(b.mesh);
      birds.push({
        ...b,
        centerX,
        centerZ,
        radius,
        altitude,
        angle,
        speed,
        flapSpeed: isEagle ? 4.2 : 8.5,
        phase: Math.random() * Math.PI * 2
      });
    }

    // ۲. ماهی‌ها داخل رودخانه
    const fishCount = 45;
    for (let i = 0; i < fishCount; i++) {
      const f = createFish(THREE);
      const x = (Math.random() - 0.5) * 84000;
      const rw = riverHalfWidthFn(x);
      const laneRatio = (Math.random() - 0.5) * 1.1; // کاملاً داخل آب رودخانه
      const dir = Math.random() > 0.5 ? 1 : -1;
      const speed = 18 + Math.random() * 20;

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

    // ۳. آهوها در حاشیه جنگل جنوب و بزهای کوهی در کوه‌پایه شمال (کاملاً دور از جاده)
    const animalCount = 26;
    for (let i = 0; i < animalCount; i++) {
      const isGoat = i % 2 === 0;
      const a = createWildAnimal(THREE, isGoat ? "goat" : "deer");
      const homeX = (Math.random() - 0.5) * 72000;
      const homeZ = isGoat
        ? (-32000 - Math.random() * 11000) // کوه‌پایه‌های شمال
        : (riverCenterZFn(homeX) + riverHalfWidthFn(homeX) + 800 + Math.random() * 5500); // جنگل و حاشیه رود جنوب

      const heading = Math.random() * Math.PI * 2;
      rootGroup.add(a.mesh);
      landAnimals.push({
        ...a,
        x: homeX,
        z: homeZ,
        homeX,
        homeZ,
        heading,
        speed: 7 + Math.random() * 4,
        turnTimer: 2 + Math.random() * 5,
        idleTimer: Math.random() * 3,
        isIdle: Math.random() > 0.6,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function update(dt, nowSec, opts = {}) {
    if (!rootGroup) return;
    const camDist = opts && typeof opts.camDist === "number" ? opts.camDist : 10000;
    rootGroup.visible = camDist < 55000;
    if (!rootGroup.visible) return;

    // به‌روزرسانی پرنده‌ها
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

    // به‌روزرسانی ماهی‌ها (فقط وقتی دوربین به اندازه کافی نزدیک است)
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

    // به‌روزرسانی آهوها و بزهای کوهی
    for (let i = 0; i < landAnimals.length; i++) {
      const a = landAnimals[i];
      a.mesh.visible = showDetails;
      if (!showDetails) continue;

      a.idleTimer -= dt;
      if (a.idleTimer <= 0) {
        a.isIdle = !a.isIdle;
        a.idleTimer = a.isIdle ? (2.5 + Math.random() * 4.0) : (4.0 + Math.random() * 6.0);
        if (!a.isIdle) {
          // اگر از محدوده خودش دور شده، به سمت خانه برگردد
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

        // جلوگیری کامل از نزدیک شدن به جاده وسط (|z| < 1800)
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
