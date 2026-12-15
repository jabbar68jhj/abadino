/* =========================================================
   آبادینو | ماژول کاروان‌ها، آدم‌ها، اسب‌ها، شترها و گاری‌ها (village-citizens.js)
   - انسان‌های لوپلی پرجزئیات (جلیقه، شال کمر، شلوار گشاد، گوش، ابرو، سبیل، ریش و سایه زیر پا)
   - اسب‌ها و شترهای لوپلی با مفاصل خم‌شونده، دو چشم، گوش و یال
   - تراز دقیق کف پاها، سم‌ها و چرخ گاری‌ها روی زمین + گاری‌های پربار با جعبه و طاقه‌های ابریشم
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
      roughness: opts.roughness !== undefined ? opts.roughness : 1,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.04,
      flatShading: true,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide
    });
  }

  function initSharedAssets(THREE) {
    if (shared) return shared;

    const skinTones = [
      { main: lpMat(THREE, 0xb9825b), light: lpMat(THREE, 0xc9956d) },
      { main: lpMat(THREE, 0xc89068), light: lpMat(THREE, 0xd8a37c) },
      { main: lpMat(THREE, 0xa8724e), light: lpMat(THREE, 0xba845e) }
    ];
    const shirtColors = [
      0xc5a77c, 0x2a5c63, 0x94362e, 0xc48f35, 0x384b73, 0x456944, 0x784434
    ].map(c => lpMat(THREE, c));
    const shirtDarkMat = lpMat(THREE, 0x9c7953);
    const vestMat = lpMat(THREE, 0x60402d);
    const trousersMat = lpMat(THREE, 0x59402e);
    const beltMat = lpMat(THREE, 0x38271d);
    const bootsMat = lpMat(THREE, 0x35251c);
    const beardMat = lpMat(THREE, 0x35271f);
    const hairMat = lpMat(THREE, 0x30231c);
    const hatMat = lpMat(THREE, 0x806044);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x211810 });
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.18,
      depthWrite: false
    });

    const turbanColors = [0xf2ead7, 0xe3cfa9, 0x1f5c63, 0x9e3428, 0xd4a23a].map(c => lpMat(THREE, c));
    const guardArmorMat = lpMat(THREE, 0x525c69, { roughness: 0.45, metalness: 0.6 });
    const guardCapeMat = lpMat(THREE, 0x991b1b, { roughness: 0.9, doubleSide: true });
    const steelMat = lpMat(THREE, 0xe2e8f0, { roughness: 0.28, metalness: 0.8 });
    const goldTrimMat = lpMat(THREE, 0xeab308, { roughness: 0.35, metalness: 0.7 });
    const leatherMat = lpMat(THREE, 0x5c371c, { roughness: 0.85 });
    const woodMat = lpMat(THREE, 0x784e2a, { roughness: 0.92 });
    const darkWoodMat = lpMat(THREE, 0x4f3219, { roughness: 0.94 });
    const crateMat = lpMat(THREE, 0x9c6e3b, { roughness: 0.92 });
    const crateTrimMat = lpMat(THREE, 0x694520, { roughness: 0.94 });
    const ironMat = lpMat(THREE, 0x333840, { roughness: 0.5, metalness: 0.72 });
    const sackMat = lpMat(THREE, 0xd4bc8e, { roughness: 0.95 });
    const clayMat = lpMat(THREE, 0xbd683e, { roughness: 0.8 });
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd26a });

    const carpetMats = [0xa82525, 0x1f676e, 0xc48627, 0x752646].map(c => lpMat(THREE, c));
    const silkMats = [0xd62839, 0x0ea5e9, 0xf59e0b, 0x9333ea, 0x10b981, 0xf43f5e].map(
      c => lpMat(THREE, c, { roughness: 0.55, metalness: 0.15 })
    );

    const horsePalettes = [
      {
        main: lpMat(THREE, 0x9b482b),
        dark: lpMat(THREE, 0x71351f),
        light: lpMat(THREE, 0xc77a4d),
        mane: lpMat(THREE, 0xe9c58a),
        hoof: lpMat(THREE, 0x302019)
      },
      {
        main: lpMat(THREE, 0x6e3a20),
        dark: lpMat(THREE, 0x4a2513),
        light: lpMat(THREE, 0x965432),
        mane: lpMat(THREE, 0x241812),
        hoof: lpMat(THREE, 0x1f1612)
      },
      {
        main: lpMat(THREE, 0xe6dfd3),
        dark: lpMat(THREE, 0xc4bbb0),
        light: lpMat(THREE, 0xf5f2eb),
        mane: lpMat(THREE, 0xa89f94),
        hoof: lpMat(THREE, 0x362d26)
      },
      {
        main: lpMat(THREE, 0x362d29),
        dark: lpMat(THREE, 0x1f1917),
        light: lpMat(THREE, 0x52453f),
        mane: lpMat(THREE, 0x171311),
        hoof: lpMat(THREE, 0x14100e)
      }
    ];

    const camelPalette = {
      main: lpMat(THREE, 0xc99c5d),
      dark: lpMat(THREE, 0x966e38),
      light: lpMat(THREE, 0xe0ba82),
      hoof: lpMat(THREE, 0x3d2e1e)
    };

    shared = {
      icoGeo: new THREE.IcosahedronGeometry(1, 0),
      icoGeo1: new THREE.IcosahedronGeometry(1, 1),
      mats: {
        skinTones, shirtColors, shirtDarkMat, vestMat, trousersMat, beltMat,
        bootsMat, beardMat, hairMat, hatMat, eyeMat, shadowMat, turbanColors,
        guardArmorMat, guardCapeMat, steelMat, goldTrimMat, leatherMat, woodMat,
        darkWoodMat, crateMat, crateTrimMat, ironMat, sackMat, clayMat,
        lanternGlowMat, carpetMats, silkMats, horsePalettes, camelPalette
      },
      geos: {
        shadowCircle: new THREE.CircleGeometry(0.43, 10),
        legMid: new THREE.CylinderGeometry(0.105, 0.13, 0.25, 6),
        legShin: new THREE.CylinderGeometry(0.085, 0.10, 0.25, 6),
        bootSole: new THREE.CylinderGeometry(0.11, 0.11, 0.045, 7),
        torso: new THREE.CylinderGeometry(0.245, 0.31, 0.82, 8, 1),
        tunicLow: new THREE.CylinderGeometry(0.29, 0.33, 0.22, 8),
        tunicHem: new THREE.CylinderGeometry(0.32, 0.32, 0.045, 8),
        collar: new THREE.CylinderGeometry(0.105, 0.11, 0.07, 8),
        vestSide: new THREE.CylinderGeometry(0.105, 0.13, 0.65, 5),
        sashBand: new THREE.CylinderGeometry(0.255, 0.29, 0.12, 8),
        sashHang: new THREE.BoxGeometry(0.10, 0.27, 0.035),
        neck: new THREE.CylinderGeometry(0.09, 0.10, 0.18, 7),
        hatLow: new THREE.CylinderGeometry(0.19, 0.20, 0.16, 8),
        hatTop: new THREE.CylinderGeometry(0.16, 0.18, 0.10, 8),
        hatBrim: new THREE.CylinderGeometry(0.23, 0.23, 0.045, 8),
        helmetBase: new THREE.CylinderGeometry(0.21, 0.25, 0.22, 8),
        sleeve: new THREE.CylinderGeometry(0.105, 0.09, 0.45, 7),
        forearm: new THREE.CylinderGeometry(0.075, 0.09, 0.34, 7),
        cuff: new THREE.CylinderGeometry(0.078, 0.078, 0.06, 7),

        cape: new THREE.PlaneGeometry(0.68, 1.38),
        swordBlade: new THREE.BoxGeometry(0.04, 1.05, 0.11),
        swordGuard: new THREE.BoxGeometry(0.07, 0.07, 0.32),
        shield: new THREE.CylinderGeometry(0.42, 0.42, 0.06, 8),
        staff: new THREE.CylinderGeometry(0.032, 0.038, 2.35, 5),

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
        cargoPack: new THREE.BoxGeometry(2.2, 3.1, 4.5),
        lantern: new THREE.CylinderGeometry(0.42, 0.36, 1.05, 5)
      }
    };
    return shared;
  }

  function addPolyPart(THREE, parent, x, y, z, sx, sy, sz, material, rx = 0, ry = 0, rz = 0, useDetail1 = false) {
    const s = initSharedAssets(THREE);
    const mesh = new THREE.Mesh(useDetail1 ? s.icoGeo1 : s.icoGeo, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function addSharedMesh(THREE, geometry, material, parent, x, y, z) {
    const obj = new THREE.Mesh(geometry, material);
    obj.position.set(x, y, z);
    obj.castShadow = true;
    parent.add(obj);
    return obj;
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

  // ساخت شخصیت لوپلی پرجزئیات (createRealisticVillager بهینه‌شده برای موبایل + تنوع نقش‌ها)
  function createDetailedHuman(THREE, role = "merchant") {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;

    const root = new THREE.Group();
    const character = new THREE.Group();
    const S = 5.4;
    character.scale.setScalar(S);
    // تراز دقیق کف کفش روی y = 0
    character.position.y = 0.04 * S;
    root.add(character);

    const skinPair = mats.skinTones[Math.floor(Math.random() * mats.skinTones.length)];
    const skin = skinPair.main;
    const skinLight = skinPair.light;
    const shirt = role === "guard"
      ? mats.guardArmorMat
      : mats.shirtColors[Math.floor(Math.random() * mats.shirtColors.length)];
    const turbanMat = mats.turbanColors[Math.floor(Math.random() * mats.turbanColors.length)];

    // سایه زیر شخصیت
    const shadow = new THREE.Mesh(geos.shadowCircle, mats.shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -0.015;
    character.add(shadow);

    const body = new THREE.Group();
    character.add(body);

    // پاها و شلوار گشاد
    const legs = [];
    [-0.15, 0.15].forEach(lx => {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 0.93, 0);
      body.add(pivot);

      addPolyPart(THREE, pivot, 0, -0.22, 0, 0.155, 0.34, 0.17, mats.trousersMat, 0, 0, 0, true);
      addSharedMesh(THREE, geos.legMid, mats.trousersMat, pivot, 0, -0.47, 0);
      addSharedMesh(THREE, geos.legShin, mats.trousersMat, pivot, 0, -0.70, 0);
      addPolyPart(THREE, pivot, 0, -0.88, 0.065, 0.115, 0.09, 0.19, mats.bootsMat, 0, 0, 0, true);
      addSharedMesh(THREE, geos.bootSole, mats.bootsMat, pivot, 0, -0.94, 0.07);

      legs.push(pivot);
    });

    // بالاتنه، پیراهن، جلیقه و شال کمر
    const tunic = new THREE.Group();
    body.add(tunic);

    const torso = addSharedMesh(THREE, geos.torso, shirt, tunic, 0, 1.48, 0);
    torso.scale.z = 0.78;

    const tunicLow = addSharedMesh(THREE, geos.tunicLow, shirt, tunic, 0, 1.10, 0);
    const tunicHem = addSharedMesh(THREE, geos.tunicHem, mats.shirtDarkMat, tunic, 0, 0.985, 0);
    addSharedMesh(THREE, geos.collar, role === "guard" ? mats.goldTrimMat : mats.shirtDarkMat, tunic, 0, 1.90, 0);

    // جلیقه سنتی
    const vestMatUse = role === "guard" ? mats.goldTrimMat : mats.vestMat;
    const vestLeft = addSharedMesh(THREE, geos.vestSide, vestMatUse, tunic, -0.115, 1.51, 0.165);
    vestLeft.rotation.z = -0.08;
    const vestRight = addSharedMesh(THREE, geos.vestSide, vestMatUse, tunic, 0.115, 1.51, 0.165);
    vestRight.rotation.z = 0.08;

    // شال کمر، گره و قسمت آویزان
    addSharedMesh(THREE, geos.sashBand, role === "guard" ? mats.goldTrimMat : mats.beltMat, tunic, 0, 1.23, 0);
    addPolyPart(THREE, tunic, 0.20, 1.21, 0.20, 0.095, 0.075, 0.06, mats.beltMat);
    const sashHang = addSharedMesh(THREE, geos.sashHang, mats.beltMat, tunic, 0.22, 1.04, 0.20);
    sashHang.rotation.z = -0.20;

    // دکمه‌های تزئینی پیراهن
    for (let i = 0; i < 3; i++) {
      addPolyPart(THREE, tunic, 0, 1.72 - i * 0.12, 0.205, 0.018, 0.018, 0.012, mats.shirtDarkMat);
    }

    if (role === "guard") {
      const cape = addSharedMesh(THREE, geos.cape, mats.guardCapeMat, tunic, 0, 1.32, -0.28);
      cape.rotation.x = 0.14;
    }

    // گردن و سر
    addSharedMesh(THREE, geos.neck, skin, body, 0, 1.98, 0);

    const head = new THREE.Group();
    head.position.set(0, 2.08, 0);
    body.add(head);

    addPolyPart(THREE, head, 0, 0.12, 0, 0.245, 0.30, 0.22, skin, 0, 0, 0, true);
    addPolyPart(THREE, head, -0.245, 0.12, 0, 0.065, 0.09, 0.06, skin);
    addPolyPart(THREE, head, 0.245, 0.12, 0, 0.065, 0.09, 0.06, skin);
    addPolyPart(THREE, head, 0, 0.07, 0.215, 0.055, 0.09, 0.075, skinLight);

    // چشم‌ها و ابروها
    addPolyPart(THREE, head, -0.09, 0.17, 0.195, 0.025, 0.025, 0.018, mats.eyeMat);
    addPolyPart(THREE, head, 0.09, 0.17, 0.195, 0.025, 0.025, 0.018, mats.eyeMat);
    addPolyPart(THREE, head, -0.09, 0.225, 0.19, 0.065, 0.018, 0.025, mats.hairMat, 0, 0, 0.12);
    addPolyPart(THREE, head, 0.09, 0.225, 0.19, 0.065, 0.018, 0.025, mats.hairMat, 0, 0, -0.12);

    // ریش، سبیل و موهای کناره سر
    addPolyPart(THREE, head, 0, -0.105, 0.12, 0.19, 0.20, 0.13, mats.beardMat, 0, 0, 0, true);
    addPolyPart(THREE, head, -0.075, 0.005, 0.205, 0.095, 0.035, 0.045, mats.beardMat);
    addPolyPart(THREE, head, 0.075, 0.005, 0.205, 0.095, 0.035, 0.045, mats.beardMat);
    addPolyPart(THREE, head, -0.19, 0.28, 0, 0.075, 0.09, 0.18, mats.hairMat);
    addPolyPart(THREE, head, 0.19, 0.28, 0, 0.075, 0.09, 0.18, mats.hairMat);

    // کلاه سنتی / عمامه / کلاه‌خود نگهبان
    if (role === "guard") {
      addSharedMesh(THREE, geos.helmetBase, mats.steelMat, head, 0, 0.36, 0);
      addPolyPart(THREE, head, 0, 0.54, 0, 0.055, 0.14, 0.055, mats.goldTrimMat);
    } else if (role === "merchant" || role === "rider") {
      addPolyPart(THREE, head, 0, 0.36, 0, 0.29, 0.16, 0.29, turbanMat, 0, 0, 0, true);
      addPolyPart(THREE, head, 0, 0.46, 0, 0.19, 0.11, 0.19, turbanMat);
    } else {
      addSharedMesh(THREE, geos.hatLow, mats.hatMat, head, 0, 0.39, 0);
      addSharedMesh(THREE, geos.hatTop, mats.hatMat, head, 0, 0.48, 0);
      addSharedMesh(THREE, geos.hatBrim, mats.shirtDarkMat, head, 0, 0.34, 0);
    }

    // بازوها
    const arms = [];
    [-1, 1].forEach(side => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.25, 1.78, 0);
      body.add(pivot);

      const sleeve = addSharedMesh(THREE, geos.sleeve, shirt, pivot, 0, -0.22, 0);
      sleeve.rotation.z = side * -0.10;
      addSharedMesh(THREE, geos.forearm, shirt, pivot, 0, -0.57, 0.015);
      addSharedMesh(THREE, geos.cuff, mats.shirtDarkMat, pivot, 0, -0.72, 0.015);
      addPolyPart(THREE, pivot, 0, -0.83, 0.02, 0.075, 0.10, 0.07, skin);

      arms.push(pivot);
    });

    const leftArm = arms[0];
    const rightArm = arms[1];
    const leftLeg = legs[0];
    const rightLeg = legs[1];

    if (role === "guard") {
      const swordGroup = new THREE.Group();
      swordGroup.position.set(0, -0.84, 0.12);
      swordGroup.rotation.x = 0.92;
      const blade = new THREE.Mesh(geos.swordBlade, mats.steelMat);
      blade.position.y = 0.5;
      const guard = new THREE.Mesh(geos.swordGuard, mats.goldTrimMat);
      swordGroup.add(blade, guard);
      rightArm.add(swordGroup);

      const shield = new THREE.Mesh(geos.shield, mats.guardArmorMat);
      shield.rotation.z = Math.PI * 0.5;
      shield.position.set(-0.18, -0.62, 0.12);
      leftArm.add(shield);
    } else if (role === "merchant") {
      const staff = new THREE.Mesh(geos.staff, mats.woodMat);
      staff.position.set(0, -0.45, 0.14);
      staff.rotation.x = 0.12;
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
      tunicLow.visible = false;
      tunicHem.visible = false;
      shadow.visible = false;
    }

    return {
      mesh: root,
      bodyPivot: body,
      head,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      isWalking: true,
      role
    };
  }

  // اسب لوپلی با کف سم تراز شده روی y = 0
  function createDetailedHorseWithRider(THREE, hasRider = true, isGuardRider = false) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;
    const pal = mats.horsePalettes[Math.floor(Math.random() * mats.horsePalettes.length)];

    const root = new THREE.Group();
    const horse = new THREE.Group();
    const S = 7.4;
    horse.scale.setScalar(S);
    horse.position.y = 0.08 * S;
    root.add(horse);

    addPolyPart(THREE, horse, 0, 1.35, 0, 0.36, 0.48, 0.85, pal.main);
    addPolyPart(THREE, horse, 0, 1.42, 0.55, 0.36, 0.48, 0.38, pal.light);
    addPolyPart(THREE, horse, 0, 1.40, -0.55, 0.36, 0.45, 0.42, pal.main);

    const neck = new THREE.Group();
    neck.position.set(0, 1.55, 0.48);
    horse.add(neck);
    addPolyPart(THREE, neck, 0, 0.48, 0.15, 0.28, 0.63, 0.27, pal.main);

    const head = new THREE.Group();
    head.position.set(0, 0.95, 0.28);
    neck.add(head);

    addPolyPart(THREE, head, 0, 0, 0, 0.25, 0.34, 0.29, pal.light);
    addPolyPart(THREE, head, 0, -0.23, 0.18, 0.19, 0.14, 0.25, pal.main);

    addPolyPart(THREE, head, 0.22, 0.06, 0.12, 0.035, 0.055, 0.045, mats.eyeMat);
    addPolyPart(THREE, head, -0.22, 0.06, 0.12, 0.035, 0.055, 0.045, mats.eyeMat);

    addPolyPart(THREE, head, 0.10, 0.35, -0.08, 0.07, 0.18, 0.07, pal.dark);
    addPolyPart(THREE, head, -0.10, 0.35, -0.08, 0.07, 0.18, 0.07, pal.main);

    for (let i = 0; i < 8; i++) {
      addPolyPart(THREE, neck, 0, 0.95 - i * 0.13, -0.08 + i * 0.025, 0.25, 0.14, 0.13, pal.mane);
    }

    const blanket = new THREE.Mesh(geos.saddle, mats.carpetMats[Math.floor(Math.random() * mats.carpetMats.length)]);
    blanket.scale.set(0.24, 0.12, 0.28);
    blanket.position.set(0, 1.82, -0.02);
    const saddle = new THREE.Mesh(geos.saddle, mats.leatherMat);
    saddle.scale.set(0.21, 0.14, 0.23);
    saddle.position.set(0, 1.88, -0.02);
    horse.add(blanket, saddle);

    const legs = [];
    [
      [0.22, 1.15, 0.48],
      [-0.22, 1.15, 0.48],
      [0.22, 1.15, -0.55],
      [-0.22, 1.15, -0.55]
    ].forEach((p, i) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(p[0], p[1], p[2]);
      horse.add(hipPivot);

      addPolyBone(THREE, hipPivot, 0.58, 0.13, i < 2 ? pal.main : pal.dark);

      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.55, 0);
      hipPivot.add(kneePivot);

      addPolyBone(THREE, kneePivot, 0.55, 0.065, pal.light);
      addPolyPart(THREE, kneePivot, 0, -0.57, 0, 0.11, 0.09, 0.12, pal.hoof);

      const phase = (i === 0 || i === 3) ? 0 : Math.PI;
      legs.push({ hipPivot, kneePivot, phase });
    });

    const tail = new THREE.Group();
    tail.position.set(0, 1.65, -0.82);
    horse.add(tail);
    addPolyPart(THREE, tail, 0, -0.30, -0.12, 0.13, 0.35, 0.13, pal.mane);
    addPolyPart(THREE, tail, 0, -0.58, -0.18, 0.12, 0.28, 0.12, pal.mane);

    if (hasRider) {
      const rider = createDetailedHuman(THREE, isGuardRider ? "guard" : "rider");
      rider.mesh.position.set(0, 8.2, -0.1);
      rider.mesh.scale.setScalar(1.04);
      root.add(rider.mesh);
    }

    return { mesh: root, bodyPivot: horse, baseY: 0.08 * S, neck, head, tail, legs, type: "horse" };
  }

  // شتر لوپلی با کف پای تراز شده روی y = 0
  function createDetailedCamel(THREE, hasRider = true, hasCargo = true) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;
    const pal = mats.camelPalette;

    const root = new THREE.Group();
    const camel = new THREE.Group();
    const S = 7.8;
    camel.scale.setScalar(S);
    camel.position.y = 0.08 * S;
    root.add(camel);

    addPolyPart(THREE, camel, 0, 1.52, 0, 0.38, 0.50, 0.84, pal.main);
    addPolyPart(THREE, camel, 0, 1.56, 0.52, 0.36, 0.46, 0.38, pal.light);
    addPolyPart(THREE, camel, 0, 1.50, -0.52, 0.36, 0.44, 0.40, pal.main);
    addPolyPart(THREE, camel, 0, 2.05, -0.04, 0.34, 0.46, 0.46, pal.dark);

    const neck = new THREE.Group();
    neck.position.set(0, 1.62, 0.62);
    camel.add(neck);
    addPolyPart(THREE, neck, 0, 0.12, 0.32, 0.22, 0.26, 0.42, pal.main);
    addPolyPart(THREE, neck, 0, 0.58, 0.52, 0.19, 0.48, 0.22, pal.light);

    const head = new THREE.Group();
    head.position.set(0, 1.05, 0.56);
    neck.add(head);

    addPolyPart(THREE, head, 0, 0, 0.08, 0.22, 0.24, 0.34, pal.main);
    addPolyPart(THREE, head, 0, -0.06, 0.32, 0.16, 0.14, 0.22, pal.light);

    addPolyPart(THREE, head, 0.19, 0.07, 0.10, 0.035, 0.05, 0.045, mats.eyeMat);
    addPolyPart(THREE, head, -0.19, 0.07, 0.10, 0.035, 0.05, 0.045, mats.eyeMat);

    addPolyPart(THREE, head, 0.12, 0.22, -0.06, 0.06, 0.12, 0.06, pal.dark);
    addPolyPart(THREE, head, -0.12, 0.22, -0.06, 0.06, 0.12, 0.06, pal.dark);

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

    const legs = [];
    [
      [0.21, 1.28, 0.48],
      [-0.21, 1.28, 0.48],
      [0.21, 1.28, -0.50],
      [-0.21, 1.28, -0.50]
    ].forEach((p, i) => {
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
      rider.mesh.position.set(0, 11.2, -0.05);
      rider.mesh.scale.setScalar(1.02);
      root.add(rider.mesh);
    }

    return { mesh: root, bodyPivot: camel, baseY: 0.08 * S, neck, head, tail, legs, type: "camel" };
  }

  // گاری پربار با جعبه، طاقه‌های ابریشم، بشکه، گونی و چرخ‌های تراز شده روی زمین
  function createWorkerWithCart(THREE) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;

    const group = new THREE.Group();

    const worker = createDetailedHuman(THREE, "worker");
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
      const silkMat = mats.silkMats[Math.floor(Math.random() * mats.silkMats.length)];
      const bolt = new THREE.Mesh(geos.silkBolt, silkMat);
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
    return { mesh: group, worker, wheels, type: "cart" };
  }

  function animateJointedAnimal(obj, t) {
    if (obj.bodyPivot) {
      obj.bodyPivot.position.y = (obj.baseY || 0) + Math.abs(Math.sin(t)) * 0.22;
    }
    if (obj.legs) {
      for (let l = 0; l < obj.legs.length; l++) {
        const item = obj.legs[l];
        item.hipPivot.rotation.x = Math.sin(t + item.phase) * 0.34;
        item.kneePivot.rotation.x = Math.max(0, Math.sin(t + item.phase)) * 0.42;
      }
    }
    if (obj.tail) obj.tail.rotation.z = Math.sin(t * 0.7) * 0.16;
    if (obj.neck) obj.neck.rotation.x = Math.sin(t) * 0.05;
  }

  function animateHumanWalk(h, t) {
    if (!h.isWalking) {
      h.leftLeg.rotation.x *= 0.85;
      h.rightLeg.rotation.x *= 0.85;
      h.leftArm.rotation.x *= 0.85;
      h.rightArm.rotation.x *= 0.85;
      h.bodyPivot.position.y *= 0.85;
      return;
    }
    const s = Math.sin(t);
    h.leftLeg.rotation.x = s * 0.38;
    h.rightLeg.rotation.x = -s * 0.38;
    h.leftArm.rotation.x = -s * 0.24;
    h.rightArm.rotation.x = s * 0.24;
    h.bodyPivot.position.y = Math.abs(Math.sin(t * 2)) * 0.025;
    if (h.head) h.head.rotation.y = Math.sin(t * 0.3) * 0.03;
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

    const camelCount = size === "large" ? 4 : 2;
    for (let i = 0; i < camelCount; i++) {
      const hasRider = i % 2 === 0;
      const sideJitter = (i % 2 === 0 ? -9 : 9);
      addUnit(createDetailedCamel(THREE, hasRider, true), sideJitter, 34);
    }

    const cartCount = size === "large" ? 4 : 2;
    for (let c = 0; c < cartCount; c++) {
      addUnit(createWorkerWithCart(THREE), c % 2 === 0 ? -12 : 12, 36);
    }

    addUnit(createDetailedHuman(THREE, "merchant"), 14, 20);
    addUnit(createDetailedHuman(THREE, "guard"), -16, 22);
    if (size === "large") {
      addUnit(createDetailedHorseWithRider(THREE, true, false), 12, 30);
      addUnit(createDetailedHuman(THREE, "guard"), 0, 24);
    }

    caravanGroup.position.set(startX, 0, laneZ);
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
      const role = Math.random() > 0.72 ? "guard" : (Math.random() > 0.45 ? "merchant" : "worker");
      const human = createDetailedHuman(THREE, role);
      const wx = startX - dir * i * 11 + (Math.random() - 0.5) * 3;
      const wz = baseZ + (Math.random() - 0.5) * 14;
      const wy = terrainHeightFn(wx, wz) + 0.35;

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
      cv.group.position.set(cv.x, 0, cv.z);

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

        const worldX = cv.x + cv.dir * item.localZ;
        const worldZ = cv.z - cv.dir * item.localX;
        const unitGroundY = terrainHeightFn(worldX, worldZ) + 0.35;
        obj.mesh.position.y = unitGroundY;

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
      const gy = terrainHeightFn(rw.x, rw.z) + 0.35;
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
