/* =========================================================
   آبادینو | ماژول کاروان‌ها، آدم‌ها، اسب‌ها، شترها و گاری‌ها (village-citizens.js)
   - مدل‌های پرجزئیات و واقع‌گرایانه (قابل استفاده مجدد در کل بازی از طریق builders)
   - کاروان‌های تجاری کوچک و بزرگ با وقفه + تردد مداوم آدم‌ها (تک‌نفره و گروهی) بدون حیوان تکی در جاده
   ========================================================= */

window.ABADINO_CITIZENS = (() => {
  let rootGroup = null;
  let caravans = [];
  let roadWalkers = [];
  let spawnTimer = 24;
  let walkerSpawnTimer = 2.4;
  let threeRef = null;
  let terrainHeightFn = () => 2.5;
  let shared = null;

  function initSharedAssets(THREE) {
    if (shared) return shared;

    const skinTones = [0xdba982, 0xc99168, 0xe5b995, 0xb87e56].map(
      c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.72 })
    );
    const robeColors = [
      0x1d4e56, // فیروزه‌ای تیره
      0x8c2d2d, // عنابی
      0xc28b2c, // زعفرانی
      0x2c3e66, // لاجوردی
      0xd8ccb8, // کرم کتانی
      0x3b5e3c, // سبز یشمی
      0x6b3a2e  // قهوه‌ای گرم
    ].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.84 }));

    const trouserMat = new THREE.MeshStandardMaterial({ color: 0x3a322c, roughness: 0.9 });
    const turbanColors = [0xf5efe0, 0xe8d5b5, 0x1e5c63, 0x9e3428, 0xd4a23a].map(
      c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })
    );

    const guardArmorMat = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.35, metalness: 0.78 });
    const guardCapeMat = new THREE.MeshStandardMaterial({ color: 0x7c1d1d, roughness: 0.86, side: THREE.DoubleSide });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.2, metalness: 0.92 });
    const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xd4a035, roughness: 0.28, metalness: 0.82 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x4a2c16, roughness: 0.76 });
    const darkLeatherMat = new THREE.MeshStandardMaterial({ color: 0x2b180b, roughness: 0.8 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6e4726, roughness: 0.88 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x472d17, roughness: 0.9 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a2d32, roughness: 0.45, metalness: 0.8 });
    const beardMat = new THREE.MeshStandardMaterial({ color: 0x211711, roughness: 0.92 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x14100d });
    const sashMat = new THREE.MeshStandardMaterial({ color: 0xb83227, roughness: 0.8 });
    const sackMat = new THREE.MeshStandardMaterial({ color: 0xc9b082, roughness: 0.94 });
    const clayMat = new THREE.MeshStandardMaterial({ color: 0xb5633c, roughness: 0.75 });
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd26a });

    const carpetMats = [0x9e2323, 0x1c5c63, 0xb87d24, 0x6b2240].map(
      c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.86 })
    );

    const camelMat = new THREE.MeshStandardMaterial({ color: 0xc89f65, roughness: 0.84 });
    const camelDarkMat = new THREE.MeshStandardMaterial({ color: 0x8f6b3e, roughness: 0.88 });
    const horseCoats = [
      { body: new THREE.MeshStandardMaterial({ color: 0x6b381e, roughness: 0.56 }), mane: new THREE.MeshStandardMaterial({ color: 0x160e0a, roughness: 0.92 }) },
      { body: new THREE.MeshStandardMaterial({ color: 0xeae4d8, roughness: 0.56 }), mane: new THREE.MeshStandardMaterial({ color: 0xc2bab0, roughness: 0.92 }) },
      { body: new THREE.MeshStandardMaterial({ color: 0x26211e, roughness: 0.52 }), mane: new THREE.MeshStandardMaterial({ color: 0x0d0b0a, roughness: 0.92 }) },
      { body: new THREE.MeshStandardMaterial({ color: 0x995224, roughness: 0.56 }), mane: new THREE.MeshStandardMaterial({ color: 0x3b1c0b, roughness: 0.92 }) }
    ];
    const hoofMat = new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.35 });

    shared = {
      mats: {
        skinTones, robeColors, trouserMat, turbanColors, guardArmorMat, guardCapeMat,
        steelMat, goldTrimMat, leatherMat, darkLeatherMat, woodMat, darkWoodMat,
        ironMat, beardMat, eyeMat, sashMat, sackMat, clayMat, lanternGlowMat,
        carpetMats, camelMat, camelDarkMat, horseCoats, hoofMat
      },
      geos: {
        // هندسه‌های دقیق انسان
        torso: new THREE.CylinderGeometry(1.48, 1.72, 4.9, 12),
        shoulder: new THREE.SphereGeometry(0.68, 10, 8),
        skirt: new THREE.CylinderGeometry(1.72, 2.15, 3.8, 12),
        chestArmor: new THREE.CylinderGeometry(1.62, 1.48, 3.3, 12),
        sash: new THREE.CylinderGeometry(1.78, 1.78, 0.8, 12),
        neck: new THREE.CylinderGeometry(0.45, 0.55, 0.9, 8),
        head: new THREE.SphereGeometry(1.14, 14, 12),
        nose: new THREE.ConeGeometry(0.18, 0.42, 6),
        eye: new THREE.SphereGeometry(0.11, 6, 6),
        beard: new THREE.ConeGeometry(0.82, 1.25, 10),
        turbanBase: new THREE.TorusGeometry(1.06, 0.48, 10, 16),
        turbanTop: new THREE.SphereGeometry(0.98, 12, 10),
        helmet: new THREE.SphereGeometry(1.24, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
        helmetSpike: new THREE.ConeGeometry(0.18, 1.15, 8),
        armUpper: new THREE.CylinderGeometry(0.42, 0.35, 2.6, 10),
        armLower: new THREE.CylinderGeometry(0.33, 0.25, 2.5, 10),
        hand: new THREE.SphereGeometry(0.28, 8, 8),
        legUpper: new THREE.CylinderGeometry(0.52, 0.42, 3.1, 10),
        legLower: new THREE.CylinderGeometry(0.38, 0.29, 3.0, 10),
        boot: new THREE.BoxGeometry(0.72, 0.62, 1.45),
        cape: new THREE.PlaneGeometry(3.1, 6.4),
        swordBlade: new THREE.BoxGeometry(0.16, 4.5, 0.44),
        swordGuard: new THREE.BoxGeometry(0.26, 0.26, 1.3),
        shield: new THREE.CylinderGeometry(1.8, 1.8, 0.2, 16),
        shieldRim: new THREE.TorusGeometry(1.8, 0.14, 8, 16),
        shieldBoss: new THREE.SphereGeometry(0.4, 10, 8),
        staff: new THREE.CylinderGeometry(0.13, 0.15, 11.2, 8),

        // هندسه‌های دقیق گاری چوبی
        cartBed: new THREE.BoxGeometry(8.4, 0.65, 13.4),
        cartSideRail: new THREE.BoxGeometry(0.42, 2.1, 13.4),
        cartFrontRail: new THREE.BoxGeometry(8.4, 2.1, 0.42),
        cartHandle: new THREE.CylinderGeometry(0.26, 0.3, 8.6, 8),
        wheelRim: new THREE.TorusGeometry(3.1, 0.34, 10, 20),
        wheelIron: new THREE.TorusGeometry(3.38, 0.12, 8, 20),
        wheelHub: new THREE.CylinderGeometry(0.68, 0.68, 0.92, 12),
        wheelSpoke: new THREE.CylinderGeometry(0.13, 0.13, 6.0, 6),
        barrel: new THREE.CylinderGeometry(1.38, 1.32, 3.3, 12),
        sack: new THREE.SphereGeometry(1.7, 12, 10),
        amphora: new THREE.CylinderGeometry(0.52, 1.12, 2.9, 12),
        carpetRoll: new THREE.CylinderGeometry(0.8, 0.8, 6.0, 12),

        // هندسه‌های واقع‌گرایانه اسب و شتر
        horseBarrel: new THREE.CylinderGeometry(2.05, 2.18, 7.4, 14),
        horseChest: new THREE.SphereGeometry(2.15, 14, 12),
        horseRump: new THREE.SphereGeometry(2.12, 14, 12),
        horseNeck: new THREE.CylinderGeometry(0.88, 1.5, 4.9, 12),
        horseMane: new THREE.BoxGeometry(0.32, 4.6, 0.95),
        horseSkull: new THREE.BoxGeometry(1.3, 1.4, 2.1),
        horseMuzzle: new THREE.CylinderGeometry(0.48, 0.68, 1.8, 10),
        horseEar: new THREE.ConeGeometry(0.2, 0.95, 6),
        horseTail: new THREE.CylinderGeometry(0.22, 0.42, 4.8, 8),
        horseLegUp: new THREE.CylinderGeometry(0.48, 0.34, 3.4, 10),
        horseLegLow: new THREE.CylinderGeometry(0.3, 0.24, 3.2, 10),
        hoof: new THREE.CylinderGeometry(0.28, 0.4, 0.58, 10),

        camelBody: new THREE.CylinderGeometry(2.1, 2.0, 7.2, 14),
        camelHump: new THREE.SphereGeometry(2.05, 12, 12),
        camelNeckLow: new THREE.CylinderGeometry(0.92, 1.22, 3.8, 12),
        camelNeckUp: new THREE.CylinderGeometry(0.75, 0.92, 3.8, 12),
        camelHead: new THREE.BoxGeometry(1.25, 1.3, 2.6),
        camelLegUp: new THREE.CylinderGeometry(0.46, 0.32, 4.1, 10),
        camelLegLow: new THREE.CylinderGeometry(0.3, 0.24, 4.0, 10),
        camelFoot: new THREE.CylinderGeometry(0.48, 0.58, 0.5, 10),
        saddle: new THREE.BoxGeometry(3.3, 0.85, 3.7),
        cargoPack: new THREE.BoxGeometry(2.2, 3.1, 4.5),
        lantern: new THREE.CylinderGeometry(0.42, 0.36, 1.05, 8)
      }
    };
    return shared;
  }

  /* =========================================================
     سازنده انسان با جزئیات واقع‌گرایانه
     role: "merchant" | "worker" | "guard" | "rider"
     ========================================================= */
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
    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.74, 6.2, 0);

    [leftLeg, rightLeg].forEach(leg => {
      const up = new THREE.Mesh(geos.legUpper, mats.trouserMat);
      up.position.y = -1.5;
      up.castShadow = true;
      const low = new THREE.Mesh(geos.legLower, mats.leatherMat);
      low.position.y = -4.25;
      const boot = new THREE.Mesh(geos.boot, mats.darkLeatherMat);
      boot.position.set(0, -5.8, 0.3);
      leg.add(up, low, boot);
      bodyPivot.add(leg);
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
      rightLeg.rotation.x = -0.95;
      rightLeg.rotation.z = 0.42;
      leftArm.rotation.x = -0.75;
      rightArm.rotation.x = -0.75;
      skirt.visible = false;
    }

    return { mesh: root, bodyPivot, leftLeg, rightLeg, leftArm, rightArm, role };
  }

  /* =========================================================
     سازنده اسب واقع‌گرایانه با یال، دم، پوزه، زین و سوارکار
     ========================================================= */
  function createDetailedHorseWithRider(THREE, hasRider = true, isGuardRider = false) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;
    const coat = mats.horseCoats[Math.floor(Math.random() * mats.horseCoats.length)];

    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const barrel = new THREE.Mesh(geos.horseBarrel, coat.body);
    barrel.rotation.x = Math.PI * 0.5;
    barrel.position.y = 8.4;
    barrel.castShadow = true;
    bodyPivot.add(barrel);

    const chest = new THREE.Mesh(geos.horseChest, coat.body);
    chest.position.set(0, 8.6, 3.5);
    const rump = new THREE.Mesh(geos.horseRump, coat.body);
    rump.position.set(0, 8.45, -3.5);
    bodyPivot.add(chest, rump);

    const neck = new THREE.Mesh(geos.horseNeck, coat.body);
    neck.position.set(0, 11.4, 5.1);
    neck.rotation.x = 0.56;
    neck.castShadow = true;
    bodyPivot.add(neck);

    const mane = new THREE.Mesh(geos.horseMane, coat.mane);
    mane.position.set(0, 11.9, 4.3);
    mane.rotation.x = 0.56;
    bodyPivot.add(mane);

    const skull = new THREE.Mesh(geos.horseSkull, coat.body);
    skull.position.set(0, 13.5, 6.7);
    skull.rotation.x = 0.45;
    bodyPivot.add(skull);

    const muzzle = new THREE.Mesh(geos.horseMuzzle, coat.body);
    muzzle.position.set(0, 12.6, 8.1);
    muzzle.rotation.x = 1.95;
    bodyPivot.add(muzzle);

    [-0.42, 0.42].forEach(ex => {
      const ear = new THREE.Mesh(geos.horseEar, coat.body);
      ear.position.set(ex, 14.55, 6.1);
      bodyPivot.add(ear);
    });

    const tail = new THREE.Mesh(geos.horseTail, coat.mane);
    tail.position.set(0, 7.2, -5.8);
    tail.rotation.x = -0.35;
    bodyPivot.add(tail);

    const blanket = new THREE.Mesh(geos.saddle, mats.carpetMats[Math.floor(Math.random() * mats.carpetMats.length)]);
    blanket.scale.set(1.25, 0.45, 1.38);
    blanket.position.set(0, 10.55, 0);
    const saddle = new THREE.Mesh(geos.saddle, mats.leatherMat);
    saddle.position.set(0, 10.95, 0);
    bodyPivot.add(blanket, saddle);

    const legs = [];
    [[-1.25, 3.3, 0], [1.25, 3.3, 1.57], [-1.25, -3.3, 3.14], [1.25, -3.3, 4.71]].forEach(([lx, lz, phase]) => {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 7.4, lz);
      const up = new THREE.Mesh(geos.horseLegUp, coat.body);
      up.position.y = -1.7;
      up.castShadow = true;
      const low = new THREE.Mesh(geos.horseLegLow, coat.body);
      low.position.y = -4.9;
      const hoof = new THREE.Mesh(geos.hoof, mats.hoofMat);
      hoof.position.y = -6.75;
      pivot.add(up, low, hoof);
      bodyPivot.add(pivot);
      legs.push({ pivot, phase });
    });

    if (hasRider) {
      const rider = createDetailedHuman(THREE, isGuardRider ? "guard" : "rider");
      if (isGuardRider) {
        rider.leftLeg.rotation.x = -0.95;
        rider.leftLeg.rotation.z = -0.42;
        rider.rightLeg.rotation.x = -0.95;
        rider.rightLeg.rotation.z = 0.42;
      }
      rider.mesh.position.set(0, 5.2, 0.2);
      rider.mesh.scale.setScalar(0.95);
      bodyPivot.add(rider.mesh);
    }

    root.scale.setScalar(1.22);
    return { mesh: root, bodyPivot, legs, type: "horse" };
  }

  /* =========================================================
     سازنده شتر واقع‌گرایانه با گردن خمیده، کوهان، قالیچه و بار
     ========================================================= */
  function createDetailedCamel(THREE, hasRider = true, hasCargo = true) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;

    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const torso = new THREE.Mesh(geos.camelBody, mats.camelMat);
    torso.rotation.x = Math.PI * 0.5;
    torso.position.y = 9.8;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const fCap = new THREE.Mesh(geos.horseChest, mats.camelMat);
    fCap.position.set(0, 9.9, 3.4);
    const bCap = new THREE.Mesh(geos.horseRump, mats.camelMat);
    bCap.position.set(0, 9.8, -3.4);
    const hump = new THREE.Mesh(geos.camelHump, mats.camelDarkMat);
    hump.scale.set(0.95, 1.38, 1.32);
    hump.position.set(0, 12.2, -0.2);
    bodyPivot.add(fCap, bCap, hump);

    const neckLow = new THREE.Mesh(geos.camelNeckLow, mats.camelMat);
    neckLow.position.set(0, 10.6, 5.3);
    neckLow.rotation.x = 1.05;
    neckLow.castShadow = true;
    bodyPivot.add(neckLow);

    const neckUp = new THREE.Mesh(geos.camelNeckUp, mats.camelMat);
    neckUp.position.set(0, 12.9, 6.8);
    neckUp.rotation.x = 0.12;
    neckUp.castShadow = true;
    bodyPivot.add(neckUp);

    const head = new THREE.Mesh(geos.camelHead, mats.camelMat);
    head.position.set(0, 15.0, 7.6);
    head.rotation.x = 0.1;
    bodyPivot.add(head);

    const carpet = new THREE.Mesh(geos.saddle, mats.carpetMats[Math.floor(Math.random() * mats.carpetMats.length)]);
    carpet.scale.set(1.5, 0.5, 1.72);
    carpet.position.set(0, 12.6, -0.1);
    bodyPivot.add(carpet);

    if (hasCargo) {
      [-2.8, 2.8].forEach(sideX => {
        const pack = new THREE.Mesh(geos.cargoPack, mats.sackMat);
        pack.position.set(sideX, 11.2, -0.2);
        pack.castShadow = true;
        bodyPivot.add(pack);

        const roll = new THREE.Mesh(geos.carpetRoll, mats.carpetMats[Math.floor(Math.random() * mats.carpetMats.length)]);
        roll.rotation.x = Math.PI * 0.5;
        roll.position.set(sideX * 0.9, 13.1, -0.2);
        bodyPivot.add(roll);
      });

      const lantern = new THREE.Mesh(geos.lantern, mats.lanternGlowMat);
      lantern.position.set(0, 9.2, 5.5);
      bodyPivot.add(lantern);
    }

    const legs = [];
    [[-1.25, 3.3, 0], [1.25, 3.3, 1.57], [-1.25, -3.3, 3.14], [1.25, -3.3, 4.71]].forEach(([lx, lz, phase]) => {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 8.6, lz);
      const up = new THREE.Mesh(geos.camelLegUp, mats.camelMat);
      up.position.y = -2.0;
      up.castShadow = true;
      const low = new THREE.Mesh(geos.camelLegLow, mats.camelMat);
      low.position.y = -5.9;
      const foot = new THREE.Mesh(geos.camelFoot, mats.camelDarkMat);
      foot.position.y = -8.1;
      pivot.add(up, low, foot);
      bodyPivot.add(pivot);
      legs.push({ pivot, phase });
    });

    if (hasRider) {
      const rider = createDetailedHuman(THREE, "rider");
      rider.mesh.position.set(0, 7.6, -0.1);
      rider.mesh.scale.setScalar(0.92);
      bodyPivot.add(rider.mesh);
    }

    root.scale.setScalar(1.26);
    return { mesh: root, bodyPivot, legs, type: "camel" };
  }

  /* =========================================================
     سازنده گاری چوبی با چرخ‌های چرخان و کارگر گاری‌کش
     ========================================================= */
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

  /* =========================================================
     ساخت کاروان‌های تجاری کوچک و بزرگ (فقط کاروان، بدون حیوان تکی)
     ========================================================= */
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
      speed: size === "large" ? 38 : 50
    });
  }

  /* =========================================================
     ساخت رهگذران مداوم روی جاده: گاهی تنها و گاهی همراه‌با هم
     ========================================================= */
  function spawnRoadWalkers(THREE, initialX = null) {
    const dir = Math.random() > 0.5 ? 1 : -1;
    const isGroup = Math.random() > 0.45;
    const count = isGroup ? (2 + Math.floor(Math.random() * 3)) : 1;
    const baseSpeed = 42 + Math.random() * 16;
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
    spawnTimer = 34;

    for (let k = 0; k < 14; k++) {
      const spreadX = (Math.random() - 0.5) * 76000;
      spawnRoadWalkers(THREE, spreadX);
    }
    walkerSpawnTimer = 2.6;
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
      spawnTimer = 42 + Math.random() * 28;
    }

    walkerSpawnTimer -= dt;
    if (walkerSpawnTimer <= 0 && roadWalkers.length < 36) {
      spawnRoadWalkers(threeRef, null);
      walkerSpawnTimer = 2.2 + Math.random() * 2.5;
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

      for (let u = 0; u < cv.units.length; u++) {
        const item = cv.units[u];
        const obj = item.obj;
        const t = nowSec * 5.0 + item.phase;

        if (obj.type === "horse" || obj.type === "camel") {
          if (obj.bodyPivot) obj.bodyPivot.position.y = Math.abs(Math.sin(t)) * 0.35;
          if (obj.legs) {
            for (let l = 0; l < obj.legs.length; l++) {
              obj.legs[l].pivot.rotation.x = Math.sin(t + obj.legs[l].phase) * 0.42;
            }
          }
        } else if (obj.type === "cart") {
          if (obj.wheels) {
            for (let w = 0; w < obj.wheels.length; w++) {
              obj.wheels[w].rotation.x += dt * (cv.speed * 0.25);
            }
          }
          if (obj.worker) {
            obj.worker.leftLeg.rotation.x = Math.sin(t) * 0.5;
            obj.worker.rightLeg.rotation.x = -Math.sin(t) * 0.5;
            obj.worker.bodyPivot.position.y = Math.abs(Math.sin(t)) * 0.28;
          }
        } else if (obj.leftLeg && obj.rightLeg) {
          obj.leftLeg.rotation.x = Math.sin(t) * 0.52;
          obj.rightLeg.rotation.x = -Math.sin(t) * 0.52;
          obj.leftArm.rotation.x = -Math.sin(t) * 0.38;
          obj.rightArm.rotation.x = Math.sin(t) * 0.38;
          obj.bodyPivot.position.y = Math.abs(Math.sin(t)) * 0.28;
        }
      }
    }

    for (let w = roadWalkers.length - 1; w >= 0; w--) {
      const rw = roadWalkers[w];
      rw.x += rw.dir * rw.speed * dt;
      const gy = terrainHeightFn(rw.x, rw.z);
      const t = nowSec * 6.2 + rw.phase;

      rw.human.mesh.position.set(rw.x, gy, rw.z);
      rw.human.leftLeg.rotation.x = Math.sin(t) * 0.5;
      rw.human.rightLeg.rotation.x = -Math.sin(t) * 0.5;
      rw.human.leftArm.rotation.x = -Math.sin(t) * 0.35;
      rw.human.rightArm.rotation.x = Math.sin(t) * 0.35;
      rw.human.bodyPivot.position.y = Math.abs(Math.sin(t)) * 0.25;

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
