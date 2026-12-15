/* =========================================================
   آبادینو | ماژول کاروان‌ها، آدم‌ها، اسب‌ها، شترها و گاری‌ها (village-citizens.js)
   - حیوانات کاروان (اسب و شتر) به سبک لوپلی چندضلعی ساده و خوش‌فرم
   - حرکت هماهنگ بدون لیز خوردن / حالت اسکیت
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

  function makeLowPolyMat(THREE, colorHex, opts = {}) {
    return new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: opts.roughness !== undefined ? opts.roughness : 0.78,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.08,
      flatShading: true,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide
    });
  }

  function initSharedAssets(THREE) {
    if (shared) return shared;

    const skinTones = [0xdba982, 0xc99168, 0xe5b995, 0xb87e56].map(
      c => makeLowPolyMat(THREE, c, { roughness: 0.72 })
    );
    const robeColors = [
      0x1d4e56,
      0x8c2d2d,
      0xc28b2c,
      0x2c3e66,
      0xd8ccb8,
      0x3b5e3c,
      0x6b3a2e
    ].map(c => makeLowPolyMat(THREE, c, { roughness: 0.84 }));

    const trouserMat = makeLowPolyMat(THREE, 0x3a322c, { roughness: 0.9 });
    const turbanColors = [0xf5efe0, 0xe8d5b5, 0x1e5c63, 0x9e3428, 0xd4a23a].map(
      c => makeLowPolyMat(THREE, c, { roughness: 0.85 })
    );

    const guardArmorMat = makeLowPolyMat(THREE, 0x3b424c, { roughness: 0.35, metalness: 0.78 });
    const guardCapeMat = makeLowPolyMat(THREE, 0x7c1d1d, { roughness: 0.86, doubleSide: true });
    const steelMat = makeLowPolyMat(THREE, 0xdbe4ee, { roughness: 0.2, metalness: 0.92 });
    const goldTrimMat = makeLowPolyMat(THREE, 0xd4a035, { roughness: 0.28, metalness: 0.82 });
    const leatherMat = makeLowPolyMat(THREE, 0x4a2c16, { roughness: 0.76 });
    const darkLeatherMat = makeLowPolyMat(THREE, 0x2b180b, { roughness: 0.8 });
    const woodMat = makeLowPolyMat(THREE, 0x6e4726, { roughness: 0.88 });
    const darkWoodMat = makeLowPolyMat(THREE, 0x472d17, { roughness: 0.9 });
    const ironMat = makeLowPolyMat(THREE, 0x2a2d32, { roughness: 0.45, metalness: 0.8 });
    const beardMat = makeLowPolyMat(THREE, 0x211711, { roughness: 0.92 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x14100d });
    const sashMat = makeLowPolyMat(THREE, 0xb83227, { roughness: 0.8 });
    const sackMat = makeLowPolyMat(THREE, 0xc9b082, { roughness: 0.94 });
    const clayMat = makeLowPolyMat(THREE, 0xb5633c, { roughness: 0.75 });
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd26a });

    const carpetMats = [0x9e2323, 0x1c5c63, 0xb87d24, 0x6b2240].map(
      c => makeLowPolyMat(THREE, c, { roughness: 0.86 })
    );

    const camelMat = makeLowPolyMat(THREE, 0xc89f65, { roughness: 0.84 });
    const camelDarkMat = makeLowPolyMat(THREE, 0x8f6b3e, { roughness: 0.88 });
    const horseCoats = [
      {
        body: makeLowPolyMat(THREE, 0x7a3e20, { roughness: 0.62 }),
        mane: makeLowPolyMat(THREE, 0x1d130e, { roughness: 0.9 })
      },
      {
        body: makeLowPolyMat(THREE, 0xe6dfd3, { roughness: 0.62 }),
        mane: makeLowPolyMat(THREE, 0xb8afa2, { roughness: 0.9 })
      },
      {
        body: makeLowPolyMat(THREE, 0x2c2522, { roughness: 0.58 }),
        mane: makeLowPolyMat(THREE, 0x110e0d, { roughness: 0.9 })
      },
      {
        body: makeLowPolyMat(THREE, 0x9e5626, { roughness: 0.62 }),
        mane: makeLowPolyMat(THREE, 0x3d1e0c, { roughness: 0.9 })
      }
    ];
    const hoofMat = makeLowPolyMat(THREE, 0x1a1410, { roughness: 0.4 });

    // هندسه‌های لوپلی برای اسب و شتر
    const lpHorseBarrel = new THREE.CylinderGeometry(1.95, 2.1, 7.2, 8);
    lpHorseBarrel.rotateX(Math.PI * 0.5);
    const lpHorseChest = new THREE.IcosahedronGeometry(2.1, 1);
    const lpHorseRump = new THREE.IcosahedronGeometry(2.05, 1);
    const lpHorseNeck = new THREE.CylinderGeometry(0.85, 1.45, 4.8, 6);
    const lpHorseMane = new THREE.BoxGeometry(0.36, 4.5, 1.0, 1, 4, 1);
    const lpHorseSkull = new THREE.IcosahedronGeometry(1.15, 0);
    lpHorseSkull.scale(0.82, 0.88, 1.45);
    const lpHorseMuzzle = new THREE.ConeGeometry(0.68, 1.9, 5);
    lpHorseMuzzle.rotateX(Math.PI * 0.5);
    const lpHorseEar = new THREE.ConeGeometry(0.24, 1.0, 4);
    const lpHorseTail = new THREE.ConeGeometry(0.55, 4.6, 5);
    const lpHorseLegUp = new THREE.CylinderGeometry(0.45, 0.32, 3.4, 6);
    const lpHorseLegLow = new THREE.CylinderGeometry(0.28, 0.22, 3.2, 6);
    const lpHoof = new THREE.CylinderGeometry(0.28, 0.42, 0.6, 6);

    const lpCamelBody = new THREE.CylinderGeometry(2.05, 1.95, 7.0, 8);
    lpCamelBody.rotateX(Math.PI * 0.5);
    const lpCamelCap = new THREE.IcosahedronGeometry(2.05, 1);
    const lpCamelHump = new THREE.IcosahedronGeometry(2.0, 1);
    lpCamelHump.scale(0.95, 1.38, 1.32);
    const lpCamelNeckLow = new THREE.CylinderGeometry(0.9, 1.2, 3.8, 6);
    const lpCamelNeckUp = new THREE.CylinderGeometry(0.72, 0.9, 3.8, 6);
    const lpCamelHead = new THREE.IcosahedronGeometry(1.15, 0);
    lpCamelHead.scale(0.85, 0.88, 1.5);
    const lpCamelLegUp = new THREE.CylinderGeometry(0.44, 0.3, 4.1, 6);
    const lpCamelLegLow = new THREE.CylinderGeometry(0.28, 0.22, 4.0, 6);
    const lpCamelFoot = new THREE.CylinderGeometry(0.48, 0.6, 0.52, 6);

    shared = {
      mats: {
        skinTones, robeColors, trouserMat, turbanColors, guardArmorMat, guardCapeMat,
        steelMat, goldTrimMat, leatherMat, darkLeatherMat, woodMat, darkWoodMat,
        ironMat, beardMat, eyeMat, sashMat, sackMat, clayMat, lanternGlowMat,
        carpetMats, camelMat, camelDarkMat, horseCoats, hoofMat
      },
      geos: {
        torso: new THREE.CylinderGeometry(1.48, 1.72, 4.9, 10),
        shoulder: new THREE.IcosahedronGeometry(0.68, 1),
        skirt: new THREE.CylinderGeometry(1.72, 2.15, 3.8, 10),
        chestArmor: new THREE.CylinderGeometry(1.62, 1.48, 3.3, 10),
        sash: new THREE.CylinderGeometry(1.78, 1.78, 0.8, 10),
        neck: new THREE.CylinderGeometry(0.45, 0.55, 0.9, 8),
        head: new THREE.IcosahedronGeometry(1.14, 1),
        nose: new THREE.ConeGeometry(0.18, 0.42, 5),
        eye: new THREE.SphereGeometry(0.11, 6, 6),
        beard: new THREE.ConeGeometry(0.82, 1.25, 8),
        turbanBase: new THREE.TorusGeometry(1.06, 0.48, 8, 12),
        turbanTop: new THREE.IcosahedronGeometry(0.98, 1),
        helmet: new THREE.IcosahedronGeometry(1.24, 1),
        helmetSpike: new THREE.ConeGeometry(0.18, 1.15, 6),
        armUpper: new THREE.CylinderGeometry(0.42, 0.35, 2.6, 8),
        armLower: new THREE.CylinderGeometry(0.33, 0.25, 2.5, 8),
        hand: new THREE.IcosahedronGeometry(0.28, 0),
        legUpper: new THREE.CylinderGeometry(0.52, 0.42, 3.1, 8),
        legLower: new THREE.CylinderGeometry(0.38, 0.29, 3.0, 8),
        boot: new THREE.BoxGeometry(0.72, 0.62, 1.45),
        cape: new THREE.PlaneGeometry(3.1, 6.4),
        swordBlade: new THREE.BoxGeometry(0.16, 4.5, 0.44),
        swordGuard: new THREE.BoxGeometry(0.26, 0.26, 1.3),
        shield: new THREE.CylinderGeometry(1.8, 1.8, 0.2, 12),
        shieldRim: new THREE.TorusGeometry(1.8, 0.14, 6, 12),
        shieldBoss: new THREE.IcosahedronGeometry(0.4, 1),
        staff: new THREE.CylinderGeometry(0.13, 0.15, 11.2, 6),

        cartBed: new THREE.BoxGeometry(8.4, 0.65, 13.4),
        cartSideRail: new THREE.BoxGeometry(0.42, 2.1, 13.4),
        cartFrontRail: new THREE.BoxGeometry(8.4, 2.1, 0.42),
        cartHandle: new THREE.CylinderGeometry(0.26, 0.3, 8.6, 6),
        wheelRim: new THREE.TorusGeometry(3.1, 0.34, 8, 14),
        wheelIron: new THREE.TorusGeometry(3.38, 0.12, 6, 14),
        wheelHub: new THREE.CylinderGeometry(0.68, 0.68, 0.92, 8),
        wheelSpoke: new THREE.CylinderGeometry(0.13, 0.13, 6.0, 5),
        barrel: new THREE.CylinderGeometry(1.38, 1.32, 3.3, 10),
        sack: new THREE.IcosahedronGeometry(1.7, 1),
        amphora: new THREE.CylinderGeometry(0.52, 1.12, 2.9, 10),
        carpetRoll: new THREE.CylinderGeometry(0.8, 0.8, 6.0, 10),

        horseBarrel: lpHorseBarrel,
        horseChest: lpHorseChest,
        horseRump: lpHorseRump,
        horseNeck: lpHorseNeck,
        horseMane: lpHorseMane,
        horseSkull: lpHorseSkull,
        horseMuzzle: lpHorseMuzzle,
        horseEar: lpHorseEar,
        horseTail: lpHorseTail,
        horseLegUp: lpHorseLegUp,
        horseLegLow: lpHorseLegLow,
        hoof: lpHoof,

        camelBody: lpCamelBody,
        camelCap: lpCamelCap,
        camelHump: lpCamelHump,
        camelNeckLow: lpCamelNeckLow,
        camelNeckUp: lpCamelNeckUp,
        camelHead: lpCamelHead,
        camelLegUp: lpCamelLegUp,
        camelLegLow: lpCamelLegLow,
        camelFoot: lpCamelFoot,
        saddle: new THREE.BoxGeometry(3.3, 0.85, 3.7),
        cargoPack: new THREE.BoxGeometry(2.2, 3.1, 4.5),
        lantern: new THREE.CylinderGeometry(0.42, 0.36, 1.05, 6)
      }
    };
    return shared;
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

  // اسب لوپلی ساده و خوش‌فرم با سوارکار
  function createDetailedHorseWithRider(THREE, hasRider = true, isGuardRider = false) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;
    const coat = mats.horseCoats[Math.floor(Math.random() * mats.horseCoats.length)];

    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const barrel = new THREE.Mesh(geos.horseBarrel, coat.body);
    barrel.position.y = 8.4;
    barrel.castShadow = true;
    bodyPivot.add(barrel);

    const chest = new THREE.Mesh(geos.horseChest, coat.body);
    chest.position.set(0, 8.6, 3.4);
    const rump = new THREE.Mesh(geos.horseRump, coat.body);
    rump.position.set(0, 8.45, -3.4);
    bodyPivot.add(chest, rump);

    const neck = new THREE.Mesh(geos.horseNeck, coat.body);
    neck.position.set(0, 11.4, 5.0);
    neck.rotation.x = 0.56;
    neck.castShadow = true;
    bodyPivot.add(neck);

    const mane = new THREE.Mesh(geos.horseMane, coat.mane);
    mane.position.set(0, 11.9, 4.25);
    mane.rotation.x = 0.56;
    bodyPivot.add(mane);

    const skull = new THREE.Mesh(geos.horseSkull, coat.body);
    skull.position.set(0, 13.5, 6.5);
    skull.rotation.x = 0.42;
    bodyPivot.add(skull);

    const muzzle = new THREE.Mesh(geos.horseMuzzle, coat.body);
    muzzle.position.set(0, 12.65, 7.8);
    muzzle.rotation.x = 1.95;
    bodyPivot.add(muzzle);

    [-0.42, 0.42].forEach(ex => {
      const ear = new THREE.Mesh(geos.horseEar, coat.body);
      ear.position.set(ex, 14.6, 6.0);
      bodyPivot.add(ear);
    });

    const tail = new THREE.Mesh(geos.horseTail, coat.mane);
    tail.position.set(0, 7.3, -5.4);
    tail.rotation.x = -0.42;
    bodyPivot.add(tail);

    const blanket = new THREE.Mesh(geos.saddle, mats.carpetMats[Math.floor(Math.random() * mats.carpetMats.length)]);
    blanket.scale.set(1.22, 0.45, 1.32);
    blanket.position.set(0, 10.5, 0);
    const saddle = new THREE.Mesh(geos.saddle, mats.leatherMat);
    saddle.position.set(0, 10.9, 0);
    bodyPivot.add(blanket, saddle);

    const legs = [];
    [[-1.2, 3.2, 0], [1.2, 3.2, Math.PI], [-1.2, -3.2, Math.PI], [1.2, -3.2, 0]].forEach(([lx, lz, phase]) => {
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

  // شتر لوپلی ساده و خوش‌فرم با کوهان و بار
  function createDetailedCamel(THREE, hasRider = true, hasCargo = true) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;

    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const torso = new THREE.Mesh(geos.camelBody, mats.camelMat);
    torso.position.y = 9.8;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const fCap = new THREE.Mesh(geos.camelCap, mats.camelMat);
    fCap.position.set(0, 9.9, 3.3);
    const bCap = new THREE.Mesh(geos.camelCap, mats.camelMat);
    bCap.position.set(0, 9.8, -3.3);
    const hump = new THREE.Mesh(geos.camelHump, mats.camelDarkMat);
    hump.position.set(0, 12.2, -0.2);
    bodyPivot.add(fCap, bCap, hump);

    const neckLow = new THREE.Mesh(geos.camelNeckLow, mats.camelMat);
    neckLow.position.set(0, 10.6, 5.2);
    neckLow.rotation.x = 1.05;
    neckLow.castShadow = true;
    bodyPivot.add(neckLow);

    const neckUp = new THREE.Mesh(geos.camelNeckUp, mats.camelMat);
    neckUp.position.set(0, 12.9, 6.7);
    neckUp.rotation.x = 0.12;
    neckUp.castShadow = true;
    bodyPivot.add(neckUp);

    const head = new THREE.Mesh(geos.camelHead, mats.camelMat);
    head.position.set(0, 15.0, 7.5);
    head.rotation.x = 0.1;
    bodyPivot.add(head);

    const carpet = new THREE.Mesh(geos.saddle, mats.carpetMats[Math.floor(Math.random() * mats.carpetMats.length)]);
    carpet.scale.set(1.45, 0.5, 1.65);
    carpet.position.set(0, 12.55, -0.1);
    bodyPivot.add(carpet);

    if (hasCargo) {
      [-2.75, 2.75].forEach(sideX => {
        const pack = new THREE.Mesh(geos.cargoPack, mats.sackMat);
        pack.position.set(sideX, 11.2, -0.2);
        pack.castShadow = true;
        bodyPivot.add(pack);

        const roll = new THREE.Mesh(geos.carpetRoll, mats.carpetMats[Math.floor(Math.random() * mats.carpetMats.length)]);
        roll.rotation.x = Math.PI * 0.5;
        roll.position.set(sideX * 0.9, 13.05, -0.2);
        bodyPivot.add(roll);
      });

      const lantern = new THREE.Mesh(geos.lantern, mats.lanternGlowMat);
      lantern.position.set(0, 9.2, 5.4);
      bodyPivot.add(lantern);
    }

    const legs = [];
    [[-1.2, 3.2, 0], [1.2, 3.2, Math.PI], [-1.2, -3.2, Math.PI], [1.2, -3.2, 0]].forEach(([lx, lz, phase]) => {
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

      const stepFreq = cv.speed * 0.34;
      for (let u = 0; u < cv.units.length; u++) {
        const item = cv.units[u];
        const obj = item.obj;
        const t = nowSec * stepFreq + item.phase;

        if (obj.type === "horse" || obj.type === "camel") {
          if (obj.bodyPivot) obj.bodyPivot.position.y = Math.abs(Math.sin(t)) * 0.32;
          if (obj.legs) {
            for (let l = 0; l < obj.legs.length; l++) {
              obj.legs[l].pivot.rotation.x = Math.sin(t + obj.legs[l].phase) * 0.48;
            }
          }
        } else if (obj.type === "cart") {
          if (obj.wheels) {
            for (let w = 0; w < obj.wheels.length; w++) {
              obj.wheels[w].rotation.x += (cv.speed * dt) / 3.2;
            }
          }
          if (obj.worker) {
            obj.worker.leftLeg.rotation.x = Math.sin(t * 1.15) * 0.62;
            obj.worker.rightLeg.rotation.x = -Math.sin(t * 1.15) * 0.62;
            obj.worker.bodyPivot.position.y = Math.abs(Math.sin(t * 1.15)) * 0.32;
          }
        } else if (obj.leftLeg && obj.rightLeg) {
          obj.leftLeg.rotation.x = Math.sin(t * 1.15) * 0.65;
          obj.rightLeg.rotation.x = -Math.sin(t * 1.15) * 0.65;
          obj.leftArm.rotation.x = -Math.sin(t * 1.15) * 0.44;
          obj.rightArm.rotation.x = Math.sin(t * 1.15) * 0.44;
          obj.bodyPivot.position.y = Math.abs(Math.sin(t * 1.15)) * 0.32;
        }
      }
    }

    for (let w = roadWalkers.length - 1; w >= 0; w--) {
      const rw = roadWalkers[w];
      rw.x += rw.dir * rw.speed * dt;
      const gy = terrainHeightFn(rw.x, rw.z);
      const t = nowSec * (rw.speed * 0.46) + rw.phase;

      rw.human.mesh.position.set(rw.x, gy, rw.z);
      rw.human.leftLeg.rotation.x = Math.sin(t) * 0.66;
      rw.human.rightLeg.rotation.x = -Math.sin(t) * 0.66;
      rw.human.leftArm.rotation.x = -Math.sin(t) * 0.45;
      rw.human.rightArm.rotation.x = Math.sin(t) * 0.45;
      rw.human.bodyPivot.position.y = Math.abs(Math.sin(t)) * 0.34;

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
