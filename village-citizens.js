/* =========================================================
   آبادینو | ماژول کاروان‌ها، آدم‌ها، اسب‌ها، شترها و گاری‌ها (village-citizens.js)
   - حیوانات کاروان (اسب و شتر) ساخته‌شده با قطعات چندوجهی IcosahedronGeometry(1,0) و استخوان‌های ۵ضلعی
   - مفاصل خم‌شونده ران و زانو + دو چشم متقارن، گوش، یال، دم و سرعت طبیعی بدون لیز خوردن
   ========================================================= */

window.ABADINO_CITIZENS = (() => {
  let rootGroup = null;
  let caravans = [];
  let roadWalkers = [];
  let spawnTimer = 28;
  let walkerSpawnTimer = 3.2;
  let threeRef = null;
  let terrainHeightFn = () => 2.5;
  let shared = null;

  function lpMat(THREE, colorHex, opts = {}) {
    return new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: opts.roughness !== undefined ? opts.roughness : 0.92,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.04,
      flatShading: true,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide
    });
  }

  function initSharedAssets(THREE) {
    if (shared) return shared;

    const skinTones = [0xdba982, 0xc99168, 0xe5b995, 0xb87e56].map(
      c => lpMat(THREE, c, { roughness: 0.78 })
    );
    const robeColors = [
      0x1d4e56,
      0x8c2d2d,
      0xc28b2c,
      0x2c3e66,
      0xd8ccb8,
      0x3b5e3c,
      0x6b3a2e
    ].map(c => lpMat(THREE, c, { roughness: 0.88 }));

    const trouserMat = lpMat(THREE, 0x3a322c, { roughness: 0.92 });
    const turbanColors = [0xf5efe0, 0xe8d5b5, 0x1e5c63, 0x9e3428, 0xd4a23a].map(
      c => lpMat(THREE, c, { roughness: 0.88 })
    );

    const guardArmorMat = lpMat(THREE, 0x4b5563, { roughness: 0.42, metalness: 0.65 });
    const guardCapeMat = lpMat(THREE, 0x991b1b, { roughness: 0.88, doubleSide: true });
    const steelMat = lpMat(THREE, 0xe2e8f0, { roughness: 0.25, metalness: 0.85 });
    const goldTrimMat = lpMat(THREE, 0xeab308, { roughness: 0.32, metalness: 0.75 });
    const leatherMat = lpMat(THREE, 0x5c371c, { roughness: 0.8 });
    const darkLeatherMat = lpMat(THREE, 0x331d0d, { roughness: 0.84 });
    const woodMat = lpMat(THREE, 0x784e2a, { roughness: 0.9 });
    const darkWoodMat = lpMat(THREE, 0x4f3219, { roughness: 0.92 });
    const ironMat = lpMat(THREE, 0x333840, { roughness: 0.48, metalness: 0.75 });
    const beardMat = lpMat(THREE, 0x241912, { roughness: 0.95 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x1a120d });
    const sashMat = lpMat(THREE, 0xc2382b, { roughness: 0.84 });
    const sackMat = lpMat(THREE, 0xd4bc8e, { roughness: 0.95 });
    const clayMat = lpMat(THREE, 0xbd683e, { roughness: 0.78 });
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd26a });

    const carpetMats = [0xa82525, 0x1f676e, 0xc48627, 0x752646].map(
      c => lpMat(THREE, c, { roughness: 0.88 })
    );

    // پالت‌های رنگی اسب‌های لوپلی (الهام از همان ساختار رنگ‌های مات و طبیعی)
    const horsePalettes = [
      {
        main: lpMat(THREE, 0x9b482b, { roughness: 1 }),
        dark: lpMat(THREE, 0x71351f, { roughness: 1 }),
        light: lpMat(THREE, 0xc77a4d, { roughness: 1 }),
        mane: lpMat(THREE, 0xe9c58a, { roughness: 1 }),
        hoof: lpMat(THREE, 0x302019, { roughness: 1 })
      },
      {
        main: lpMat(THREE, 0x6e3a20, { roughness: 1 }),
        dark: lpMat(THREE, 0x4a2513, { roughness: 1 }),
        light: lpMat(THREE, 0x965432, { roughness: 1 }),
        mane: lpMat(THREE, 0x241812, { roughness: 1 }),
        hoof: lpMat(THREE, 0x1f1612, { roughness: 1 })
      },
      {
        main: lpMat(THREE, 0xe6dfd3, { roughness: 1 }),
        dark: lpMat(THREE, 0xc4bbb0, { roughness: 1 }),
        light: lpMat(THREE, 0xf5f2eb, { roughness: 1 }),
        mane: lpMat(THREE, 0xa89f94, { roughness: 1 }),
        hoof: lpMat(THREE, 0x362d26, { roughness: 1 })
      },
      {
        main: lpMat(THREE, 0x362d29, { roughness: 1 }),
        dark: lpMat(THREE, 0x1f1917, { roughness: 1 }),
        light: lpMat(THREE, 0x52453f, { roughness: 1 }),
        mane: lpMat(THREE, 0x171311, { roughness: 1 }),
        hoof: lpMat(THREE, 0x14100e, { roughness: 1 })
      }
    ];

    // پالت رنگی شتر لوپلی
    const camelPalette = {
      main: lpMat(THREE, 0xc99c5d, { roughness: 1 }),
      dark: lpMat(THREE, 0x966e38, { roughness: 1 }),
      light: lpMat(THREE, 0xe0ba82, { roughness: 1 }),
      hoof: lpMat(THREE, 0x3d2e1e, { roughness: 1 })
    };

    shared = {
      icoGeo: new THREE.IcosahedronGeometry(1, 0),
      mats: {
        skinTones, robeColors, trouserMat, turbanColors, guardArmorMat, guardCapeMat,
        steelMat, goldTrimMat, leatherMat, darkLeatherMat, woodMat, darkWoodMat,
        ironMat, beardMat, eyeMat, sashMat, sackMat, clayMat, lanternGlowMat,
        carpetMats, horsePalettes, camelPalette
      },
      geos: {
        torso: new THREE.CylinderGeometry(1.48, 1.72, 4.9, 8),
        shoulder: new THREE.IcosahedronGeometry(0.68, 0),
        skirt: new THREE.CylinderGeometry(1.72, 2.15, 3.8, 8),
        chestArmor: new THREE.CylinderGeometry(1.62, 1.48, 3.3, 8),
        sash: new THREE.CylinderGeometry(1.78, 1.78, 0.8, 8),
        neck: new THREE.CylinderGeometry(0.45, 0.55, 0.9, 6),
        head: new THREE.IcosahedronGeometry(1.14, 1),
        nose: new THREE.ConeGeometry(0.18, 0.42, 4),
        eye: new THREE.IcosahedronGeometry(0.13, 0),
        beard: new THREE.ConeGeometry(0.82, 1.25, 6),
        turbanBase: new THREE.TorusGeometry(1.06, 0.48, 6, 10),
        turbanTop: new THREE.IcosahedronGeometry(0.98, 0),
        helmet: new THREE.IcosahedronGeometry(1.24, 1),
        helmetSpike: new THREE.ConeGeometry(0.18, 1.15, 5),
        armUpper: new THREE.CylinderGeometry(0.42, 0.35, 2.6, 6),
        armLower: new THREE.CylinderGeometry(0.33, 0.25, 2.5, 6),
        hand: new THREE.IcosahedronGeometry(0.28, 0),
        legUpper: new THREE.CylinderGeometry(0.52, 0.42, 3.1, 6),
        legLower: new THREE.CylinderGeometry(0.38, 0.29, 3.0, 6),
        boot: new THREE.BoxGeometry(0.72, 0.62, 1.45),
        cape: new THREE.PlaneGeometry(3.1, 6.4),
        swordBlade: new THREE.BoxGeometry(0.16, 4.5, 0.44),
        swordGuard: new THREE.BoxGeometry(0.26, 0.26, 1.3),
        shield: new THREE.CylinderGeometry(1.8, 1.8, 0.2, 10),
        shieldRim: new THREE.TorusGeometry(1.8, 0.14, 5, 10),
        shieldBoss: new THREE.IcosahedronGeometry(0.4, 0),
        staff: new THREE.CylinderGeometry(0.13, 0.15, 11.2, 5),

        cartBed: new THREE.BoxGeometry(8.4, 0.65, 13.4),
        cartSideRail: new THREE.BoxGeometry(0.42, 2.1, 13.4),
        cartFrontRail: new THREE.BoxGeometry(8.4, 2.1, 0.42),
        cartHandle: new THREE.CylinderGeometry(0.26, 0.3, 8.6, 5),
        wheelRim: new THREE.TorusGeometry(3.1, 0.34, 6, 12),
        wheelIron: new THREE.TorusGeometry(3.38, 0.12, 5, 12),
        wheelHub: new THREE.CylinderGeometry(0.68, 0.68, 0.92, 6),
        wheelSpoke: new THREE.CylinderGeometry(0.13, 0.13, 6.0, 4),
        barrel: new THREE.CylinderGeometry(1.38, 1.32, 3.3, 8),
        sack: new THREE.IcosahedronGeometry(1.7, 0),
        amphora: new THREE.CylinderGeometry(0.52, 1.12, 2.9, 8),
        carpetRoll: new THREE.CylinderGeometry(0.8, 0.8, 6.0, 8),
        saddle: new THREE.BoxGeometry(3.3, 0.85, 3.7),
        cargoPack: new THREE.BoxGeometry(2.2, 3.1, 4.5),
        lantern: new THREE.CylinderGeometry(0.42, 0.36, 1.05, 5)
      }
    };
    return shared;
  }

  // توابع کمکی استاندارد برای ساخت قطعات چندوجهی و استخوان‌های ۵ضلعی
  function addPolyPart(THREE, parent, x, y, z, sx, sy, sz, material, rx = 0, ry = 0, rz = 0) {
    const s = initSharedAssets(THREE);
    const mesh = new THREE.Mesh(s.icoGeo, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function addPolyBone(THREE, parent, length, radius, material) {
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.7, radius, length, 5),
      material
    );
    mesh.position.y = -length / 2;
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function createDetailedHuman(THREE, role = "merchant") {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;

    const root = new THREE.Group();
    const skinMat = mats.skinTones[Math.floor(Math.random() * mats.skinTones.length)];
    const robeMat = role === "guard"
      ? mats.guardArmorMat
      : mats.robeColors[Math.floor(Math.random() * mats.robeColors.length)];
    const turbanMat = mats.turbanColors[Math.floor(Math.random() * mats.turbanColors.length)];

    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.74, 6.2, 0);
    const leftKnee = new THREE.Group();
    leftKnee.position.set(0, -3.0, 0);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.74, 6.2, 0);
    const rightKnee = new THREE.Group();
    rightKnee.position.set(0, -3.0, 0);

    [
      { hip: leftLeg, knee: leftKnee },
      { hip: rightLeg, knee: rightKnee }
    ].forEach(({ hip, knee }) => {
      const up = new THREE.Mesh(geos.legUpper, mats.trouserMat);
      up.position.y = -1.5;
      up.castShadow = true;
      const low = new THREE.Mesh(geos.legLower, mats.leatherMat);
      low.position.y = -1.45;
      const boot = new THREE.Mesh(geos.boot, mats.darkLeatherMat);
      boot.position.set(0, -2.95, 0.28);
      knee.add(low, boot);
      hip.add(up, knee);
      bodyPivot.add(hip);
    });

    const torso = new THREE.Mesh(geos.torso, robeMat);
    torso.position.y = 8.9;
    torso.castShadow = true;
    bodyPivot.add(torso);

    [-1.65, 1.65].forEach(sx => {
      const sh = new THREE.Mesh(geos.shoulder, robeMat);
      sh.position.set(sx, 10.9, 0);
      bodyPivot.add(sh);
    });

    const skirt = new THREE.Mesh(geos.skirt, robeMat);
    skirt.position.y = 5.3;
    skirt.castShadow = true;
    bodyPivot.add(skirt);

    const sash = new THREE.Mesh(geos.sash, role === "guard" ? mats.goldTrimMat : mats.sashMat);
    sash.position.y = 6.9;
    bodyPivot.add(sash);

    if (role === "guard") {
      const armor = new THREE.Mesh(geos.chestArmor, mats.guardArmorMat);
      armor.position.y = 9.4;
      bodyPivot.add(armor);

      const cape = new THREE.Mesh(geos.cape, mats.guardCapeMat);
      cape.position.set(0, 8.1, -1.7);
      cape.rotation.x = 0.16;
      bodyPivot.add(cape);
    }

    const neck = new THREE.Mesh(geos.neck, skinMat);
    neck.position.y = 11.6;
    bodyPivot.add(neck);

    const headGroup = new THREE.Group();
    headGroup.position.y = 12.65;
    const head = new THREE.Mesh(geos.head, skinMat);
    head.castShadow = true;
    headGroup.add(head);

    const nose = new THREE.Mesh(geos.nose, skinMat);
    nose.position.set(0, -0.05, 1.12);
    nose.rotation.x = Math.PI * 0.5;
    headGroup.add(nose);

    [-0.36, 0.36].forEach(ex => {
      const eye = new THREE.Mesh(geos.eye, mats.eyeMat);
      eye.position.set(ex, 0.18, 1.02);
      headGroup.add(eye);
    });

    if (Math.random() > 0.2) {
      const beard = new THREE.Mesh(geos.beard, mats.beardMat);
      beard.position.set(0, -0.75, 0.58);
      beard.rotation.x = Math.PI;
      headGroup.add(beard);
    }

    if (role === "guard") {
      const helmet = new THREE.Mesh(geos.helmet, mats.steelMat);
      helmet.position.y = 0.15;
      const spike = new THREE.Mesh(geos.helmetSpike, mats.goldTrimMat);
      spike.position.y = 1.62;
      headGroup.add(helmet, spike);
    } else {
      const tBase = new THREE.Mesh(geos.turbanBase, turbanMat);
      tBase.rotation.x = Math.PI * 0.5;
      tBase.position.y = 0.62;
      const tTop = new THREE.Mesh(geos.turbanTop, turbanMat);
      tTop.position.y = 0.82;
      headGroup.add(tBase, tTop);
    }
    bodyPivot.add(headGroup);

    const leftArm = new THREE.Group();
    leftArm.position.set(-1.92, 10.85, 0);
    const rightArm = new THREE.Group();
    rightArm.position.set(1.92, 10.85, 0);

    [leftArm, rightArm].forEach(arm => {
      const up = new THREE.Mesh(geos.armUpper, robeMat);
      up.position.y = -1.25;
      up.castShadow = true;
      const low = new THREE.Mesh(geos.armLower, skinMat);
      low.position.y = -3.6;
      const hand = new THREE.Mesh(geos.hand, skinMat);
      hand.position.y = -4.95;
      arm.add(up, low, hand);
      bodyPivot.add(arm);
    });

    if (role === "guard") {
      const swordGroup = new THREE.Group();
      swordGroup.position.set(0, -4.9, 0.55);
      swordGroup.rotation.x = 0.95;
      const blade = new THREE.Mesh(geos.swordBlade, mats.steelMat);
      blade.position.y = 2.15;
      const guard = new THREE.Mesh(geos.swordGuard, mats.goldTrimMat);
      swordGroup.add(blade, guard);
      rightArm.add(swordGroup);

      const shield = new THREE.Mesh(geos.shield, mats.guardArmorMat);
      shield.rotation.z = Math.PI * 0.5;
      shield.position.set(-0.52, -3.4, 0.42);
      const sRim = new THREE.Mesh(geos.shieldRim, mats.goldTrimMat);
      sRim.rotation.y = Math.PI * 0.5;
      sRim.position.set(-0.52, -3.4, 0.42);
      const boss = new THREE.Mesh(geos.shieldBoss, mats.goldTrimMat);
      boss.position.set(-0.68, -3.4, 0.42);
      leftArm.add(shield, sRim, boss);
    } else if (role === "merchant") {
      const staff = new THREE.Mesh(geos.staff, mats.woodMat);
      staff.position.set(0, -3.1, 0.48);
      staff.rotation.x = 0.14;
      rightArm.add(staff);
    } else if (role === "worker") {
      leftArm.rotation.x = 0.55;
      rightArm.rotation.x = 0.55;
    } else if (role === "rider") {
      leftLeg.rotation.x = -0.95;
      leftLeg.rotation.z = -0.42;
      leftKnee.rotation.x = 0.85;
      rightLeg.rotation.x = -0.95;
      rightLeg.rotation.z = 0.42;
      rightKnee.rotation.x = 0.85;
      leftArm.rotation.x = -0.75;
      rightArm.rotation.x = -0.75;
      skirt.visible = false;
    }

    return { mesh: root, bodyPivot, leftLeg, leftKnee, rightLeg, rightKnee, leftArm, rightArm, role };
  }

  // ساخت اسب لوپلی دقیقاً با هندسه IcosahedronGeometry(1,0) و استخوان‌های ۵ضلعی (رو به +Z)
  function createDetailedHorseWithRider(THREE, hasRider = true, isGuardRider = false) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;
    const pal = mats.horsePalettes[Math.floor(Math.random() * mats.horsePalettes.length)];

    const root = new THREE.Group();
    const horse = new THREE.Group();
    // مقیاس هماهنگ با ابعاد دنیای آبادینو (ارتفاع حدود 16-18 واحد)
    const S = 7.4;
    horse.scale.setScalar(S);
    root.add(horse);

    // بدن، سینه و قسمت عقب بدن با چندوجهی IcosahedronGeometry(1, 0)
    addPolyPart(THREE, horse, 0, 1.35, 0, 0.36, 0.48, 0.85, pal.main);
    addPolyPart(THREE, horse, 0, 1.42, 0.55, 0.36, 0.48, 0.38, pal.light);
    addPolyPart(THREE, horse, 0, 1.40, -0.55, 0.36, 0.45, 0.42, pal.main);

    // گردن متحرک
    const neck = new THREE.Group();
    neck.position.set(0, 1.55, 0.48);
    horse.add(neck);

    addPolyPart(THREE, neck, 0, 0.48, 0.15, 0.28, 0.63, 0.27, pal.main);

    // سر متحرک
    const head = new THREE.Group();
    head.position.set(0, 0.95, 0.28);
    neck.add(head);

    addPolyPart(THREE, head, 0, 0, 0, 0.25, 0.34, 0.29, pal.light);
    addPolyPart(THREE, head, 0, -0.23, 0.18, 0.19, 0.14, 0.25, pal.main);

    // دو چشم متقارن (چپ و راست)
    addPolyPart(THREE, head, 0.22, 0.06, 0.12, 0.035, 0.055, 0.045, mats.eyeMat);
    addPolyPart(THREE, head, -0.22, 0.06, 0.12, 0.035, 0.055, 0.045, mats.eyeMat);

    // گوش‌ها
    addPolyPart(THREE, head, 0.10, 0.35, -0.08, 0.07, 0.18, 0.07, pal.dark);
    addPolyPart(THREE, head, -0.10, 0.35, -0.08, 0.07, 0.18, 0.07, pal.main);

    // یال ۸تکه لوپلی
    for (let i = 0; i < 8; i++) {
      addPolyPart(
        THREE,
        neck,
        0,
        0.95 - i * 0.13,
        -0.08 + i * 0.025,
        0.25,
        0.14,
        0.13,
        pal.mane
      );
    }

    // زین و قالیچه روی پشت اسب
    const blanket = new THREE.Mesh(geos.saddle, mats.carpetMats[Math.floor(Math.random() * mats.carpetMats.length)]);
    blanket.scale.set(0.24, 0.12, 0.28);
    blanket.position.set(0, 1.82, -0.02);
    const saddle = new THREE.Mesh(geos.saddle, mats.leatherMat);
    saddle.scale.set(0.21, 0.14, 0.23);
    saddle.position.set(0, 1.88, -0.02);
    horse.add(blanket, saddle);

    // چهار پا با استخوان‌های ۵ضلعی و مفصل زانو
    const legs = [];
    const legPositions = [
      [0.22, 1.15, 0.48],
      [-0.22, 1.15, 0.48],
      [0.22, 1.15, -0.55],
      [-0.22, 1.15, -0.55]
    ];

    legPositions.forEach((p, i) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(p[0], p[1], p[2]);
      horse.add(hipPivot);

      addPolyBone(THREE, hipPivot, 0.58, 0.13, i < 2 ? pal.main : pal.dark);

      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.55, 0);
      hipPivot.add(kneePivot);

      addPolyBone(THREE, kneePivot, 0.55, 0.065, pal.light);

      // سم
      addPolyPart(THREE, kneePivot, 0, -0.57, 0, 0.11, 0.09, 0.12, pal.hoof);

      const phase = (i === 0 || i === 3) ? 0 : Math.PI;
      legs.push({ hipPivot, kneePivot, phase });
    });

    // دم متحرک
    const tail = new THREE.Group();
    tail.position.set(0, 1.65, -0.82);
    horse.add(tail);

    addPolyPart(THREE, tail, 0, -0.30, -0.12, 0.13, 0.35, 0.13, pal.mane);
    addPolyPart(THREE, tail, 0, -0.58, -0.18, 0.12, 0.28, 0.12, pal.mane);

    if (hasRider) {
      const rider = createDetailedHuman(THREE, isGuardRider ? "guard" : "rider");
      rider.mesh.position.set(0, 7.6, -0.1);
      rider.mesh.scale.setScalar(1.12);
      root.add(rider.mesh);
    }

    return { mesh: root, bodyPivot: horse, baseY: 0, neck, head, tail, legs, type: "horse" };
  }

  // ساخت شتر لوپلی با همان هندسه IcosahedronGeometry(1,0) و استخوان‌های ۵ضلعی
  function createDetailedCamel(THREE, hasRider = true, hasCargo = true) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;
    const pal = mats.camelPalette;

    const root = new THREE.Group();
    const camel = new THREE.Group();
    const S = 7.8;
    camel.scale.setScalar(S);
    root.add(camel);

    // بدن، سینه، کفل و کوهان چندوجهی
    addPolyPart(THREE, camel, 0, 1.52, 0, 0.38, 0.50, 0.84, pal.main);
    addPolyPart(THREE, camel, 0, 1.56, 0.52, 0.36, 0.46, 0.38, pal.light);
    addPolyPart(THREE, camel, 0, 1.50, -0.52, 0.36, 0.44, 0.40, pal.main);
    addPolyPart(THREE, camel, 0, 2.05, -0.04, 0.34, 0.46, 0.46, pal.dark);

    // گردن خمیده متحرک
    const neck = new THREE.Group();
    neck.position.set(0, 1.62, 0.62);
    camel.add(neck);

    addPolyPart(THREE, neck, 0, 0.12, 0.32, 0.22, 0.26, 0.42, pal.main);
    addPolyPart(THREE, neck, 0, 0.58, 0.52, 0.19, 0.48, 0.22, pal.light);

    // سر شتر با دو چشم و گوش
    const head = new THREE.Group();
    head.position.set(0, 1.05, 0.56);
    neck.add(head);

    addPolyPart(THREE, head, 0, 0, 0.08, 0.22, 0.24, 0.34, pal.main);
    addPolyPart(THREE, head, 0, -0.06, 0.32, 0.16, 0.14, 0.22, pal.light);

    addPolyPart(THREE, head, 0.19, 0.07, 0.10, 0.035, 0.05, 0.045, mats.eyeMat);
    addPolyPart(THREE, head, -0.19, 0.07, 0.10, 0.035, 0.05, 0.045, mats.eyeMat);

    addPolyPart(THREE, head, 0.12, 0.22, -0.06, 0.06, 0.12, 0.06, pal.dark);
    addPolyPart(THREE, head, -0.12, 0.22, -0.06, 0.06, 0.12, 0.06, pal.dark);

    // قالیچه و بار کاروان
    const carpet = new THREE.Mesh(geos.saddle, mats.carpetMats[Math.floor(Math.random() * mats.carpetMats.length)]);
    carpet.scale.set(0.28, 0.12, 0.34);
    carpet.position.set(0, 2.02, -0.04);
    camel.add(carpet);

    if (hasCargo) {
      [-0.45, 0.45].forEach(sideX => {
        const pack = new THREE.Mesh(geos.cargoPack, mats.sackMat);
        pack.scale.set(0.16, 0.16, 0.16);
        pack.position.set(sideX, 1.78, -0.05);
        pack.castShadow = true;
        camel.add(pack);

        const roll = new THREE.Mesh(geos.carpetRoll, mats.carpetMats[Math.floor(Math.random() * mats.carpetMats.length)]);
        roll.rotation.x = Math.PI * 0.5;
        roll.scale.set(0.15, 0.14, 0.15);
        roll.position.set(sideX * 0.9, 2.08, -0.05);
        camel.add(roll);
      });

      const lantern = new THREE.Mesh(geos.lantern, mats.lanternGlowMat);
      lantern.scale.setScalar(0.16);
      lantern.position.set(0, 1.42, 0.88);
      camel.add(lantern);
    }

    // چهار پای بلند با مفصل زانو و پینه کف پا
    const legs = [];
    const legPositions = [
      [0.21, 1.28, 0.48],
      [-0.21, 1.28, 0.48],
      [0.21, 1.28, -0.50],
      [-0.21, 1.28, -0.50]
    ];

    legPositions.forEach((p, i) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(p[0], p[1], p[2]);
      camel.add(hipPivot);

      addPolyBone(THREE, hipPivot, 0.64, 0.12, pal.main);

      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.62, 0);
      hipPivot.add(kneePivot);

      addPolyBone(THREE, kneePivot, 0.62, 0.065, pal.light);
      addPolyPart(THREE, kneePivot, 0, -0.64, 0, 0.13, 0.08, 0.14, pal.hoof);

      const phase = (i === 0 || i === 3) ? 0 : Math.PI;
      legs.push({ hipPivot, kneePivot, phase });
    });

    const tail = new THREE.Group();
    tail.position.set(0, 1.72, -0.82);
    camel.add(tail);
    addPolyPart(THREE, tail, 0, -0.28, -0.08, 0.08, 0.32, 0.08, pal.dark);

    if (hasRider) {
      const rider = createDetailedHuman(THREE, "rider");
      rider.mesh.position.set(0, 10.6, -0.05);
      rider.mesh.scale.setScalar(1.08);
      root.add(rider.mesh);
    }

    return { mesh: root, bodyPivot: camel, baseY: 0, neck, head, tail, legs, type: "camel" };
  }

  function createWorkerWithCart(THREE) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;

    const group = new THREE.Group();

    const worker = createDetailedHuman(THREE, "worker");
    worker.mesh.position.set(0, 0, 11.2);
    group.add(worker.mesh);

    const cart = new THREE.Group();
    cart.position.set(0, 3.5, 0);

    const bed = new THREE.Mesh(geos.cartBed, mats.woodMat);
    bed.castShadow = true;
    cart.add(bed);

    [-4.1, 4.1].forEach(sx => {
      const rail = new THREE.Mesh(geos.cartSideRail, mats.darkWoodMat);
      rail.position.set(sx, 1.3, 0);
      cart.add(rail);
    });
    [-6.6, 6.6].forEach(sz => {
      const rail = new THREE.Mesh(geos.cartFrontRail, mats.darkWoodMat);
      rail.position.set(0, 1.3, sz);
      cart.add(rail);
    });

    [-2.1, 2.1].forEach(hx => {
      const handle = new THREE.Mesh(geos.cartHandle, mats.darkWoodMat);
      handle.rotation.x = Math.PI * 0.5;
      handle.position.set(hx, 1.4, 9.2);
      cart.add(handle);
    });

    const barrel1 = new THREE.Mesh(geos.barrel, mats.darkWoodMat);
    barrel1.position.set(-2.0, 2.0, -2.5);
    const barrel2 = new THREE.Mesh(geos.barrel, mats.darkWoodMat);
    barrel2.position.set(1.8, 2.0, -2.2);
    const sack1 = new THREE.Mesh(geos.sack, mats.sackMat);
    sack1.scale.set(1.15, 0.85, 1.35);
    sack1.position.set(0, 1.7, 2.5);
    const amphora = new THREE.Mesh(geos.amphora, mats.clayMat);
    amphora.position.set(-1.8, 1.9, 3.2);
    cart.add(barrel1, barrel2, sack1, amphora);

    const wheels = [];
    [-4.7, 4.7].forEach(wx => {
      const wGroup = new THREE.Group();
      wGroup.position.set(wx, -0.3, -0.4);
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
    group.scale.setScalar(1.15);
    return { mesh: group, worker, wheels, type: "cart" };
  }

  function animateJointedAnimal(obj, t) {
    if (obj.bodyPivot) {
      obj.bodyPivot.position.y = Math.abs(Math.sin(t)) * 0.22;
    }
    if (obj.legs) {
      for (let l = 0; l < obj.legs.length; l++) {
        const item = obj.legs[l];
        item.hipPivot.rotation.x = Math.sin(t + item.phase) * 0.34;
        item.kneePivot.rotation.x = Math.max(0, Math.sin(t + item.phase)) * 0.42;
      }
    }
    if (obj.tail) {
      obj.tail.rotation.z = Math.sin(t * 0.7) * 0.16;
    }
    if (obj.neck) {
      obj.neck.rotation.x = Math.sin(t) * 0.05;
    }
  }

  function animateHumanWalk(h, t) {
    const s = Math.sin(t);
    const c = Math.cos(t);
    h.leftLeg.rotation.x = s * 0.58;
    h.rightLeg.rotation.x = -s * 0.58;
    if (h.leftKnee) h.leftKnee.rotation.x = Math.max(0, -c) * 0.52;
    if (h.rightKnee) h.rightKnee.rotation.x = Math.max(0, c) * 0.52;
    h.leftArm.rotation.x = -s * 0.42;
    h.rightArm.rotation.x = s * 0.42;
    h.bodyPivot.position.y = Math.abs(s) * 0.3;
  }

  function spawnCaravan(THREE, startX, dir = 1, size = "large") {
    const caravanGroup = new THREE.Group();
    const laneZ = dir > 0 ? -95 : 95;
    const units = [];

    caravanGroup.rotation.y = dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

    let zCursor = 0;
    const addUnit = (unitObj, xOff = 0, zGap = 28) => {
      unitObj.mesh.position.set(xOff, 0, zCursor);
      caravanGroup.add(unitObj.mesh);
      units.push({ obj: unitObj, localX: xOff, localZ: zCursor, phase: Math.random() * 10 });
      zCursor -= zGap;
    };

    addUnit(createDetailedHorseWithRider(THREE, true, true), 0, 30);

    const camelCount = size === "large" ? 5 : 2;
    for (let i = 0; i < camelCount; i++) {
      const hasRider = i % 2 === 0;
      const sideJitter = (i % 2 === 0 ? -9 : 9);
      addUnit(createDetailedCamel(THREE, hasRider, true), sideJitter, 34);
    }

    const cartCount = size === "large" ? 2 : 1;
    for (let c = 0; c < cartCount; c++) {
      addUnit(createWorkerWithCart(THREE), c % 2 === 0 ? -11 : 11, 38);
    }

    addUnit(createDetailedHuman(THREE, "merchant"), 14, 20);
    addUnit(createDetailedHuman(THREE, "guard"), -16, 22);
    if (size === "large") {
      addUnit(createDetailedHorseWithRider(THREE, true, false), 12, 30);
      addUnit(createDetailedHuman(THREE, "guard"), 0, 24);
    }

    const y = terrainHeightFn(startX, laneZ);
    caravanGroup.position.set(startX, y, laneZ);
    rootGroup.add(caravanGroup);

    caravans.push({
      group: caravanGroup,
      units,
      x: startX,
      z: laneZ,
      dir,
      speed: size === "large" ? 14 : 18
    });
  }

  function spawnRoadWalkers(THREE, initialX = null) {
    const dir = Math.random() > 0.5 ? 1 : -1;
    const isGroup = Math.random() > 0.45;
    const count = isGroup ? (2 + Math.floor(Math.random() * 3)) : 1;
    const baseSpeed = 12 + Math.random() * 4;
    const startX = initialX !== null ? initialX : (dir > 0 ? -46000 : 46000);
    const baseZ = (dir > 0 ? -42 : 42) + (Math.random() - 0.5) * 26;

    for (let i = 0; i < count; i++) {
      const role = Math.random() > 0.72 ? "guard" : "merchant";
      const human = createDetailedHuman(THREE, role);
      const wx = startX - dir * i * 11 + (Math.random() - 0.5) * 3;
      const wz = baseZ + (Math.random() - 0.5) * 14;
      const wy = terrainHeightFn(wx, wz);

      human.mesh.rotation.y = dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      human.mesh.position.set(wx, wy, wz);
      rootGroup.add(human.mesh);

      roadWalkers.push({
        human,
        x: wx,
        z: wz,
        dir,
        speed: baseSpeed * (0.95 + Math.random() * 0.1),
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function buildAll(THREE, opts = {}) {
    threeRef = THREE;
    const { scene, getTerrainHeight } = opts;
    if (typeof getTerrainHeight === "function") {
      terrainHeightFn = getTerrainHeight;
    }

    if (rootGroup && scene) {
      scene.remove(rootGroup);
    }
    rootGroup = new THREE.Group();
    scene.add(rootGroup);
    caravans = [];
    roadWalkers = [];

    spawnCaravan(THREE, -2400, 1, "large");
    spawnCaravan(THREE, 17500, -1, "small");
    spawnTimer = 38;

    for (let k = 0; k < 14; k++) {
      const spreadX = (Math.random() - 0.5) * 76000;
      spawnRoadWalkers(THREE, spreadX);
    }
    walkerSpawnTimer = 3.2;
  }

  function update(dt, nowSec, opts = {}) {
    if (!rootGroup || !threeRef) return;
    const { camDist = 5000 } = opts;

    rootGroup.visible = camDist < 85000;
    if (!rootGroup.visible) return;

    spawnTimer -= dt;
    if (spawnTimer <= 0 && caravans.length < 3) {
      const dir = Math.random() > 0.5 ? 1 : -1;
      const size = Math.random() > 0.45 ? "large" : "small";
      const startX = dir > 0 ? -48000 : 48000;
      spawnCaravan(threeRef, startX, dir, size);
      spawnTimer = 46 + Math.random() * 28;
    }

    walkerSpawnTimer -= dt;
    if (walkerSpawnTimer <= 0 && roadWalkers.length < 36) {
      spawnRoadWalkers(threeRef, null);
      walkerSpawnTimer = 2.8 + Math.random() * 2.8;
    }

    for (let i = caravans.length - 1; i >= 0; i--) {
      const cv = caravans[i];
      cv.x += cv.dir * cv.speed * dt;
      const groundY = terrainHeightFn(cv.x, cv.z);
      cv.group.position.set(cv.x, groundY, cv.z);

      if (Math.abs(cv.x) > 52000) {
        rootGroup.remove(cv.group);
        caravans.splice(i, 1);
        continue;
      }

      const stepFreq = cv.speed * 0.36;
      for (let u = 0; u < cv.units.length; u++) {
        const item = cv.units[u];
        const obj = item.obj;
        const t = nowSec * stepFreq + item.phase;

        if (obj.type === "horse" || obj.type === "camel") {
          animateJointedAnimal(obj, t);
        } else if (obj.type === "cart") {
          if (obj.wheels) {
            for (let w = 0; w < obj.wheels.length; w++) {
              obj.wheels[w].rotation.x += (cv.speed * dt) / 3.2;
            }
          }
          if (obj.worker) {
            animateHumanWalk(obj.worker, t * 1.15);
          }
        } else if (obj.leftLeg && obj.rightLeg) {
          animateHumanWalk(obj, t * 1.15);
        }
      }
    }

    for (let w = roadWalkers.length - 1; w >= 0; w--) {
      const rw = roadWalkers[w];
      rw.x += rw.dir * rw.speed * dt;
      const gy = terrainHeightFn(rw.x, rw.z);
      const t = nowSec * (rw.speed * 0.48) + rw.phase;

      rw.human.mesh.position.set(rw.x, gy, rw.z);
      animateHumanWalk(rw.human, t);

      if (Math.abs(rw.x) > 51500) {
        rootGroup.remove(rw.human.mesh);
        roadWalkers.splice(w, 1);
      }
    }
  }

  return {
    buildAll,
    update,
    builders: {
      createDetailedHuman,
      createDetailedHorseWithRider,
      createDetailedCamel,
      createWorkerWithCart
    }
  };
})();
