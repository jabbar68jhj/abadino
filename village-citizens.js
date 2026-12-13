/* =========================================================
   آبادینو | ماژول آدم‌ها، کارگران، نگهبانان و کاروان‌های جاده (village-citizens.js)
   - اصلاح دید و مقیاس کاروان‌ها برای مشاهده واضح روی جاده
   - کاروان‌های کوچک و بزرگ در دو لاین رفت و برگشت جاده
   ========================================================= */

window.ABADINO_CITIZENS = (() => {
  let rootGroup = null;
  let caravans = [];
  let spawnTimer = 18;
  let threeRef = null;
  let terrainHeightFn = () => 2.5;
  let shared = null;

  function initSharedAssets(THREE) {
    if (shared) return shared;

    const skinTones = [0xdba982, 0xc99168, 0xe5b995, 0xb87e56].map(
      c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.72 })
    );
    const robeColors = [
      0x1d4e56,
      0x8c2d2d,
      0xc28b2c,
      0x2c3e66,
      0xd8ccb8,
      0x3b5e3c,
      0x6b3a2e
    ].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.82 }));

    const turbanColors = [0xf5efe0, 0xe8d5b5, 0x1e5c63, 0x9e3428, 0xd4a23a].map(
      c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 })
    );

    const guardArmorMat = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.35, metalness: 0.75 });
    const guardCapeMat = new THREE.MeshStandardMaterial({ color: 0x7c1d1d, roughness: 0.85, side: THREE.DoubleSide });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.2, metalness: 0.9 });
    const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xd4a035, roughness: 0.3, metalness: 0.8 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x4a2c16, roughness: 0.78 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6e4726, roughness: 0.88 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x472d17, roughness: 0.9 });
    const beardMat = new THREE.MeshStandardMaterial({ color: 0x241a14, roughness: 0.92 });
    const sashMat = new THREE.MeshStandardMaterial({ color: 0xb83227, roughness: 0.8 });
    const sackMat = new THREE.MeshStandardMaterial({ color: 0xc9b082, roughness: 0.94 });
    const clayMat = new THREE.MeshStandardMaterial({ color: 0xb5633c, roughness: 0.75 });
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd26a });

    const carpetMats = [0x9e2323, 0x1c5c63, 0xb87d24].map(
      c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.86 })
    );

    const camelMat = new THREE.MeshStandardMaterial({ color: 0xc89f65, roughness: 0.8 });
    const camelDarkMat = new THREE.MeshStandardMaterial({ color: 0x8f6b3e, roughness: 0.85 });
    const horseCoats = [
      { body: new THREE.MeshStandardMaterial({ color: 0x6b381e, roughness: 0.58 }), mane: new THREE.MeshStandardMaterial({ color: 0x160e0a, roughness: 0.9 }) },
      { body: new THREE.MeshStandardMaterial({ color: 0xeae4d8, roughness: 0.58 }), mane: new THREE.MeshStandardMaterial({ color: 0xc2bab0, roughness: 0.9 }) },
      { body: new THREE.MeshStandardMaterial({ color: 0x26211e, roughness: 0.55 }), mane: new THREE.MeshStandardMaterial({ color: 0x0d0b0a, roughness: 0.9 }) },
      { body: new THREE.MeshStandardMaterial({ color: 0x995224, roughness: 0.58 }), mane: new THREE.MeshStandardMaterial({ color: 0x3b1c0b, roughness: 0.9 }) }
    ];
    const hoofMat = new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.38 });

    shared = {
      mats: {
        skinTones, robeColors, turbanColors, guardArmorMat, guardCapeMat,
        steelMat, goldTrimMat, leatherMat, woodMat, darkWoodMat, beardMat,
        sashMat, sackMat, clayMat, lanternGlowMat, carpetMats, camelMat,
        camelDarkMat, horseCoats, hoofMat
      },
      geos: {
        torso: new THREE.CylinderGeometry(1.55, 1.85, 5.2, 10),
        skirt: new THREE.CylinderGeometry(1.85, 2.25, 3.6, 10),
        chestArmor: new THREE.CylinderGeometry(1.7, 1.55, 3.4, 10),
        sash: new THREE.CylinderGeometry(1.9, 1.9, 0.85, 10),
        head: new THREE.SphereGeometry(1.22, 12, 10),
        beard: new THREE.ConeGeometry(0.9, 1.35, 8),
        turbanBase: new THREE.TorusGeometry(1.12, 0.52, 8, 14),
        turbanTop: new THREE.SphereGeometry(1.02, 10, 8),
        helmet: new THREE.SphereGeometry(1.32, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62),
        helmetSpike: new THREE.ConeGeometry(0.22, 1.1, 6),
        armUpper: new THREE.CylinderGeometry(0.46, 0.38, 2.8, 8),
        armLower: new THREE.CylinderGeometry(0.36, 0.28, 2.6, 8),
        hand: new THREE.SphereGeometry(0.32, 8, 6),
        legUpper: new THREE.CylinderGeometry(0.56, 0.44, 3.2, 8),
        legLower: new THREE.CylinderGeometry(0.42, 0.32, 3.1, 8),
        boot: new THREE.BoxGeometry(0.75, 0.65, 1.45),
        cape: new THREE.PlaneGeometry(3.2, 6.2),
        swordBlade: new THREE.BoxGeometry(0.18, 4.4, 0.48),
        swordGuard: new THREE.BoxGeometry(0.28, 0.28, 1.35),
        shield: new THREE.CylinderGeometry(1.85, 1.85, 0.22, 14),
        shieldBoss: new THREE.SphereGeometry(0.42, 8, 6),
        staff: new THREE.CylinderGeometry(0.14, 0.16, 11.5, 6),

        cartBed: new THREE.BoxGeometry(8.5, 0.7, 13.5),
        cartSideRail: new THREE.BoxGeometry(0.45, 2.2, 13.5),
        cartFrontRail: new THREE.BoxGeometry(8.5, 2.2, 0.45),
        cartHandle: new THREE.CylinderGeometry(0.28, 0.32, 8.5, 6),
        wheelRim: new THREE.TorusGeometry(3.1, 0.35, 8, 18),
        wheelHub: new THREE.CylinderGeometry(0.7, 0.7, 0.9, 10),
        wheelSpoke: new THREE.CylinderGeometry(0.14, 0.14, 6.0, 6),
        barrel: new THREE.CylinderGeometry(1.4, 1.35, 3.4, 10),
        sack: new THREE.SphereGeometry(1.75, 10, 8),
        amphora: new THREE.CylinderGeometry(0.55, 1.15, 3.0, 10),
        carpetRoll: new THREE.CylinderGeometry(0.85, 0.85, 6.2, 10),

        animalBody: new THREE.CylinderGeometry(2.15, 2.25, 7.6, 12),
        animalCap: new THREE.SphereGeometry(2.2, 12, 10),
        camelHump: new THREE.SphereGeometry(2.1, 10, 10),
        horseNeck: new THREE.CylinderGeometry(0.95, 1.45, 4.8, 10),
        camelNeck: new THREE.CylinderGeometry(0.82, 1.15, 6.4, 10),
        animalHead: new THREE.BoxGeometry(1.4, 1.5, 3.1),
        animalEar: new THREE.ConeGeometry(0.24, 1.0, 6),
        animalLeg: new THREE.CylinderGeometry(0.46, 0.32, 6.4, 8),
        camelLeg: new THREE.CylinderGeometry(0.44, 0.32, 7.8, 8),
        hoof: new THREE.CylinderGeometry(0.32, 0.44, 0.6, 8),
        saddle: new THREE.BoxGeometry(3.4, 0.9, 3.8),
        cargoPack: new THREE.BoxGeometry(2.2, 3.2, 4.6),
        lantern: new THREE.CylinderGeometry(0.45, 0.38, 1.1, 6)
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
    leftLeg.position.set(-0.78, 6.2, 0);
    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.78, 6.2, 0);

    [leftLeg, rightLeg].forEach(leg => {
      const up = new THREE.Mesh(geos.legUpper, robeMat);
      up.position.y = -1.5;
      up.castShadow = true;
      const low = new THREE.Mesh(geos.legLower, mats.leatherMat);
      low.position.y = -4.3;
      const boot = new THREE.Mesh(geos.boot, mats.leatherMat);
      boot.position.set(0, -5.8, 0.28);
      leg.add(up, low, boot);
      bodyPivot.add(leg);
    });

    const torso = new THREE.Mesh(geos.torso, robeMat);
    torso.position.y = 9.0;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const skirt = new THREE.Mesh(geos.skirt, robeMat);
    skirt.position.y = 5.4;
    skirt.castShadow = true;
    bodyPivot.add(skirt);

    const sash = new THREE.Mesh(geos.sash, role === "guard" ? mats.goldTrimMat : mats.sashMat);
    sash.position.y = 6.9;
    bodyPivot.add(sash);

    if (role === "guard") {
      const armor = new THREE.Mesh(geos.chestArmor, mats.guardArmorMat);
      armor.position.y = 9.5;
      bodyPivot.add(armor);

      const cape = new THREE.Mesh(geos.cape, mats.guardCapeMat);
      cape.position.set(0, 8.2, -1.75);
      cape.rotation.x = 0.16;
      bodyPivot.add(cape);
    }

    const headGroup = new THREE.Group();
    headGroup.position.y = 12.6;
    const head = new THREE.Mesh(geos.head, skinMat);
    head.castShadow = true;
    headGroup.add(head);

    if (Math.random() > 0.25) {
      const beard = new THREE.Mesh(geos.beard, mats.beardMat);
      beard.position.set(0, -0.75, 0.62);
      beard.rotation.x = Math.PI;
      headGroup.add(beard);
    }

    if (role === "guard") {
      const helmet = new THREE.Mesh(geos.helmet, mats.steelMat);
      helmet.position.y = 0.15;
      const spike = new THREE.Mesh(geos.helmetSpike, mats.goldTrimMat);
      spike.position.y = 1.65;
      headGroup.add(helmet, spike);
    } else {
      const tBase = new THREE.Mesh(geos.turbanBase, turbanMat);
      tBase.rotation.x = Math.PI * 0.5;
      tBase.position.y = 0.65;
      const tTop = new THREE.Mesh(geos.turbanTop, turbanMat);
      tTop.position.y = 0.85;
      headGroup.add(tBase, tTop);
    }
    bodyPivot.add(headGroup);

    const leftArm = new THREE.Group();
    leftArm.position.set(-2.0, 10.9, 0);
    const rightArm = new THREE.Group();
    rightArm.position.set(2.0, 10.9, 0);

    [leftArm, rightArm].forEach(arm => {
      const up = new THREE.Mesh(geos.armUpper, robeMat);
      up.position.y = -1.3;
      up.castShadow = true;
      const low = new THREE.Mesh(geos.armLower, skinMat);
      low.position.y = -3.7;
      const hand = new THREE.Mesh(geos.hand, skinMat);
      hand.position.y = -5.1;
      arm.add(up, low, hand);
      bodyPivot.add(arm);
    });

    if (role === "guard") {
      const swordGroup = new THREE.Group();
      swordGroup.position.set(0, -5.0, 0.6);
      swordGroup.rotation.x = 0.95;
      const blade = new THREE.Mesh(geos.swordBlade, mats.steelMat);
      blade.position.y = 2.1;
      const guard = new THREE.Mesh(geos.swordGuard, mats.goldTrimMat);
      swordGroup.add(blade, guard);
      rightArm.add(swordGroup);

      const shield = new THREE.Mesh(geos.shield, mats.guardArmorMat);
      shield.rotation.z = Math.PI * 0.5;
      shield.position.set(-0.55, -3.5, 0.45);
      const boss = new THREE.Mesh(geos.shieldBoss, mats.goldTrimMat);
      boss.position.set(-0.7, -3.5, 0.45);
      leftArm.add(shield, boss);
    } else if (role === "merchant") {
      const staff = new THREE.Mesh(geos.staff, mats.woodMat);
      staff.position.set(0, -3.2, 0.5);
      staff.rotation.x = 0.15;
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

  function createDetailedHorseWithRider(THREE, hasRider = true, isGuardRider = false) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;
    const coat = mats.horseCoats[Math.floor(Math.random() * mats.horseCoats.length)];

    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const torso = new THREE.Mesh(geos.animalBody, coat.body);
    torso.rotation.x = Math.PI * 0.5;
    torso.position.y = 8.4;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const frontCap = new THREE.Mesh(geos.animalCap, coat.body);
    frontCap.position.set(0, 8.5, 3.6);
    const backCap = new THREE.Mesh(geos.animalCap, coat.body);
    backCap.position.set(0, 8.4, -3.6);
    bodyPivot.add(frontCap, backCap);

    const neck = new THREE.Mesh(geos.horseNeck, coat.body);
    neck.position.set(0, 11.4, 5.2);
    neck.rotation.x = 0.55;
    neck.castShadow = true;
    bodyPivot.add(neck);

    const head = new THREE.Mesh(geos.animalHead, coat.body);
    head.position.set(0, 13.4, 7.1);
    head.rotation.x = 0.48;
    bodyPivot.add(head);

    [-0.45, 0.45].forEach(ex => {
      const ear = new THREE.Mesh(geos.animalEar, coat.body);
      ear.position.set(ex, 14.4, 6.2);
      bodyPivot.add(ear);
    });

    const blanket = new THREE.Mesh(geos.saddle, mats.carpetMats[Math.floor(Math.random() * mats.carpetMats.length)]);
    blanket.scale.set(1.25, 0.45, 1.35);
    blanket.position.set(0, 10.6, 0);
    const saddle = new THREE.Mesh(geos.saddle, mats.leatherMat);
    saddle.position.set(0, 11.0, 0);
    bodyPivot.add(blanket, saddle);

    const legs = [];
    [[-1.3, 3.4, 0], [1.3, 3.4, 1.57], [-1.3, -3.4, 3.14], [1.3, -3.4, 4.71]].forEach(([lx, lz, phase]) => {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 7.4, lz);
      const legMesh = new THREE.Mesh(geos.animalLeg, coat.body);
      legMesh.position.y = -3.2;
      legMesh.castShadow = true;
      const hoof = new THREE.Mesh(geos.hoof, mats.hoofMat);
      hoof.position.y = -6.7;
      pivot.add(legMesh, hoof);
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

  function createDetailedCamel(THREE, hasRider = true, hasCargo = true) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;

    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    const torso = new THREE.Mesh(geos.animalBody, mats.camelMat);
    torso.rotation.x = Math.PI * 0.5;
    torso.position.y = 9.8;
    torso.castShadow = true;
    bodyPivot.add(torso);

    const fCap = new THREE.Mesh(geos.animalCap, mats.camelMat);
    fCap.position.set(0, 9.9, 3.6);
    const bCap = new THREE.Mesh(geos.animalCap, mats.camelMat);
    bCap.position.set(0, 9.8, -3.6);
    const hump = new THREE.Mesh(geos.camelHump, mats.camelDarkMat);
    hump.scale.set(0.95, 1.35, 1.3);
    hump.position.set(0, 12.2, -0.2);
    bodyPivot.add(fCap, bCap, hump);

    const neck = new THREE.Mesh(geos.camelNeck, mats.camelMat);
    neck.position.set(0, 11.8, 5.6);
    neck.rotation.x = 0.42;
    neck.castShadow = true;
    bodyPivot.add(neck);

    const head = new THREE.Mesh(geos.animalHead, mats.camelMat);
    head.position.set(0, 14.8, 7.6);
    head.rotation.x = 0.12;
    bodyPivot.add(head);

    const carpet = new THREE.Mesh(geos.saddle, mats.carpetMats[Math.floor(Math.random() * mats.carpetMats.length)]);
    carpet.scale.set(1.5, 0.5, 1.7);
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
    [[-1.3, 3.4, 0], [1.3, 3.4, 1.57], [-1.3, -3.4, 3.14], [1.3, -3.4, 4.71]].forEach(([lx, lz, phase]) => {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 8.6, lz);
      const legMesh = new THREE.Mesh(geos.camelLeg, mats.camelMat);
      legMesh.position.y = -3.9;
      legMesh.castShadow = true;
      const hoof = new THREE.Mesh(geos.hoof, mats.hoofMat);
      hoof.position.y = -8.1;
      pivot.add(legMesh, hoof);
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
      const hub = new THREE.Mesh(geos.wheelHub, mats.steelMat);
      hub.rotation.z = Math.PI * 0.5;
      wGroup.add(rim, hub);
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
    const laneZ = dir > 0 ? -125 : 125;
    const units = [];

    caravanGroup.rotation.y = dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    caravanGroup.scale.setScalar(1.65);

    let zCursor = 0;
    const addUnit = (unitObj, xOff = 0, zGap = 28) => {
      unitObj.mesh.position.set(xOff, 0, zCursor);
      caravanGroup.add(unitObj.mesh);
      units.push({ obj: unitObj, localX: xOff, localZ: zCursor, phase: Math.random() * 10 });
      zCursor -= zGap;
    };

    addUnit(createDetailedHorseWithRider(THREE, true, true), 0, 32);

    const camelCount = size === "large" ? 4 : 2;
    for (let i = 0; i < camelCount; i++) {
      const hasRider = i % 2 === 0;
      const sideJitter = (i % 2 === 0 ? -10 : 10);
      addUnit(createDetailedCamel(THREE, hasRider, true), sideJitter, 34);
    }

    const cartCount = size === "large" ? 2 : 1;
    for (let c = 0; c < cartCount; c++) {
      addUnit(createWorkerWithCart(THREE), c % 2 === 0 ? -14 : 14, 38);
    }

    addUnit(createDetailedHuman(THREE, "merchant"), 18, 20);
    addUnit(createDetailedHuman(THREE, "guard"), -22, 22);
    if (size === "large") {
      addUnit(createDetailedHorseWithRider(THREE, true, false), 14, 30);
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
      speed: size === "large" ? 42 : 52
    });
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

    // سه کاروان در نقاط مختلف جاده تا در هر نقطه از جاده زوم کنی دیده شوند
    spawnCaravan(THREE, -900, 1, "large");
    spawnCaravan(THREE, 5800, -1, "small");
    spawnCaravan(THREE, -8200, 1, "large");
    spawnTimer = 26;
  }

  function update(dt, nowSec, opts = {}) {
    if (!rootGroup || !threeRef) return;
    const { camDist = 5000 } = opts;

    rootGroup.visible = camDist < 120000;
    if (!rootGroup.visible) return;

    spawnTimer -= dt;
    if (spawnTimer <= 0 && caravans.length < 4) {
      const dir = Math.random() > 0.5 ? 1 : -1;
      const size = Math.random() > 0.45 ? "large" : "small";
      const startX = dir > 0 ? -46000 : 46000;
      spawnCaravan(threeRef, startX, dir, size);
      spawnTimer = 32 + Math.random() * 24;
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
        const t = nowSec * 5.2 + item.phase;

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
              obj.wheels[w].rotation.x += dt * (cv.speed * 0.28);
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
