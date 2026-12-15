/* =========================================================
   آبادینو | ماژول کاروان‌ها، آدم‌ها، اسب‌ها، شترها و گاری‌ها (village-citizens.js)
   - انسان‌ها با مدل پرحجم و پرجزئیات (ExtrudeGeometry + کره‌ها و حلقه‌های باکیفیت)
   - تراز دقیق کف چکمه‌ها، سم‌ها و چرخ گاری‌ها روی زمین (بدون معلق ماندن یا فرو رفتن)
   - اسب‌ها، شترها و گاری‌های پربار با جعبه و طاقه‌های ابریشم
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

    const leatherMat = lpMat(THREE, 0x5c371c, { roughness: 0.85 });
    const woodMat = lpMat(THREE, 0x784e2a, { roughness: 0.92 });
    const darkWoodMat = lpMat(THREE, 0x4f3219, { roughness: 0.94 });
    const crateMat = lpMat(THREE, 0x9c6e3b, { roughness: 0.92 });
    const crateTrimMat = lpMat(THREE, 0x694520, { roughness: 0.94 });
    const ironMat = lpMat(THREE, 0x333840, { roughness: 0.5, metalness: 0.72 });
    const steelMat = lpMat(THREE, 0xe2e8f0, { roughness: 0.28, metalness: 0.8 });
    const goldTrimMat = lpMat(THREE, 0xeab308, { roughness: 0.35, metalness: 0.7 });
    const guardArmorMat = lpMat(THREE, 0x525c69, { roughness: 0.45, metalness: 0.6 });
    const guardCapeMat = lpMat(THREE, 0x991b1b, { roughness: 0.9, doubleSide: true });
    const sackMat = lpMat(THREE, 0xd4bc8e, { roughness: 0.95 });
    const clayMat = lpMat(THREE, 0xbd683e, { roughness: 0.8 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x211810 });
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
      mats: {
        leatherMat, woodMat, darkWoodMat, crateMat, crateTrimMat, ironMat,
        steelMat, goldTrimMat, guardArmorMat, guardCapeMat, sackMat, clayMat,
        eyeMat, lanternGlowMat, carpetMats, silkMats, horsePalettes, camelPalette
      },
      geos: {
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

  // ساخت شخصیت پرحجم و پرجزئیات (دقیقاً مطابق کد ارسالی + اصلاح تراز کف پا روی زمین)
  function createDetailedHuman(THREE, role = "merchant") {
    const T = THREE;
    const s = initSharedAssets(T);

    const tunicPool = ["#d8c39c", "#2a5c63", "#94362e", "#c48f35", "#384b73", "#456944", "#784434"];
    const turbanPool = ["#e7dcc5", "#f2ead7", "#d9c298", "#1f5c63", "#9e3428"];
    const skinPool = ["#bd805e", "#c98d69", "#a96e4d"];

    const palette = {
      tunic: role === "guard" ? "#4b5563" : tunicPool[Math.floor(Math.random() * tunicPool.length)],
      vest: role === "guard" ? "#374151" : "#765039",
      trim: role === "guard" ? "#eab308" : "#b58a54",
      trousers: "#806044",
      sash: "#873f35",
      skin: skinPool[Math.floor(Math.random() * skinPool.length)],
      skinLight: "#d99b73",
      hair: "#34251f",
      turban: turbanPool[Math.floor(Math.random() * turbanPool.length)],
      boot: "#493326",
      metal: "#77766f"
    };

    const root = new T.Group();
    root.scale.setScalar(3.2);

    const material = (color, roughness = 0.88, extra = {}) =>
      new T.MeshStandardMaterial({ color, roughness, ...extra });

    const M = {
      tunic: material(palette.tunic),
      vest: material(palette.vest),
      trim: material(palette.trim),
      trousers: material(palette.trousers),
      sash: material(palette.sash),
      skin: material(palette.skin),
      skinLight: material(palette.skinLight),
      hair: material(palette.hair),
      turban: material(palette.turban),
      boot: material(palette.boot),
      metal: material(palette.metal, 0.48, { metalness: 0.55 }),
      eye: material("#211b18", 0.35),
      eyeWhite: material("#f4eadb", 0.4),
      shadow: new T.MeshBasicMaterial({
        color: "#30251d",
        transparent: true,
        opacity: 0.18,
        depthWrite: false
      })
    };

    const addMesh = (parent, geometry, mat, name) => {
      const mesh = new T.Mesh(geometry, mat);
      if (name) mesh.name = name;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };

    const ellipsoid = (parent, name, x, y, z, sx, sy, sz, mat, segments = 20) => {
      const mesh = addMesh(parent, new T.SphereGeometry(1, segments, 16), mat, name);
      mesh.position.set(x, y, z);
      mesh.scale.set(sx, sy, sz);
      return mesh;
    };

    const box = (parent, name, x, y, z, sx, sy, sz, mat, bevel = 0) => {
      let geometry;
      if (bevel > 0) {
        const shape = new T.Shape();
        const w = sx / 2;
        const h = sy / 2;
        const r = Math.min(bevel, w * 0.45, h * 0.45);
        shape.moveTo(-w + r, -h);
        shape.lineTo(w - r, -h);
        shape.quadraticCurveTo(w, -h, w, -h + r);
        shape.lineTo(w, h - r);
        shape.quadraticCurveTo(w, h, w - r, h);
        shape.lineTo(-w + r, h);
        shape.quadraticCurveTo(-w, h, -w, h - r);
        shape.lineTo(-w, -h + r);
        shape.quadraticCurveTo(-w, -h, -w + r, -h);

        geometry = new T.ExtrudeGeometry(shape, {
          depth: sz,
          bevelEnabled: true,
          bevelSegments: 2,
          steps: 1,
          bevelSize: r * 0.18,
          bevelThickness: r * 0.18,
          curveSegments: 4
        });
        geometry.translate(0, 0, -sz / 2);
      } else {
        geometry = new T.BoxGeometry(sx, sy, sz);
      }
      const mesh = addMesh(parent, geometry, mat, name);
      mesh.position.set(x, y, z);
      return mesh;
    };

    const limb = (parent, name, a, b, radiusTop, radiusBottom, mat, radial = 14) => {
      const A = new T.Vector3(...a);
      const B = new T.Vector3(...b);
      const direction = new T.Vector3().subVectors(B, A);
      const mesh = addMesh(
        parent,
        new T.CylinderGeometry(radiusTop, radiusBottom, direction.length(), radial, 1),
        mat,
        name
      );
      mesh.position.copy(A).add(B).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), direction.normalize());
      return mesh;
    };

    // سایه زیر پا روی سطح زمین
    const shadow = addMesh(root, new T.CircleGeometry(0.72, 32), M.shadow, "soft_contact_shadow");
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.025;
    shadow.scale.set(1, 0.56, 1);
    shadow.castShadow = false;

    // گروه بدن با اصلاح ارتفاع (-1.14) تا کف چکمه‌ها دقیقاً روی زمین باشد
    const bodyGroup = new T.Group();
    bodyGroup.position.y = -1.14;
    root.add(bodyGroup);

    // پاها
    const hips = new T.Group();
    hips.position.set(0, 2.55, 0);
    bodyGroup.add(hips);

    const legPivots = [];
    [-1, 1].forEach((side, index) => {
      const pivot = new T.Group();
      pivot.position.set(side * 0.27, 0, 0);
      hips.add(pivot);
      legPivots.push(pivot);

      limb(pivot, "loose_trouser_leg", [0, 0, 0], [0, -1.12, 0], 0.205, 0.155, M.trousers, 16);
      ellipsoid(pivot, "knee_fold", 0, -0.55, 0.015, 0.19, 0.22, 0.18, M.trousers);

      for (let k = 0; k < 2; k++) {
        const fold = box(pivot, "trouser_fold", 0, -0.78 - k * 0.09, 0.142, 0.23, 0.025, 0.018, M.trim);
        fold.rotation.z = (index ? -1 : 1) * 0.08;
      }

      limb(pivot, "ankle_wrap", [0, -1.02, 0], [0, -1.20, 0], 0.16, 0.15, M.trim, 12);

      const foot = new T.Group();
      foot.position.set(0, -1.22, 0.12);
      pivot.add(foot);

      ellipsoid(foot, "leather_boot", 0, -0.06, 0.12, 0.19, 0.14, 0.34, M.boot);
      ellipsoid(foot, "boot_toe", 0, -0.075, 0.34, 0.18, 0.105, 0.18, M.boot);
      box(foot, "boot_sole", 0, -0.17, 0.17, 0.35, 0.045, 0.48, M.trim);
    });

    // تنه و پیراهن
    const torso = new T.Group();
    torso.position.y = 3.25;
    bodyGroup.add(torso);

    const tunic = addMesh(torso, new T.CylinderGeometry(0.43, 0.59, 1.65, 24, 4, false), M.tunic, "long_traditional_tunic");
    tunic.position.y = 0.05;
    tunic.scale.z = 0.78;

    ellipsoid(torso, "shoulder_cloth", 0, 0.77, 0, 0.55, 0.32, 0.43, M.tunic);

    const collar = addMesh(torso, new T.TorusGeometry(0.205, 0.045, 8, 24), M.trim, "embroidered_collar");
    collar.position.set(0, 0.91, 0);
    collar.rotation.x = Math.PI / 2;

    box(torso, "front_tunic_placket", 0, 0.48, 0.414, 0.055, 0.67, 0.025, M.trim);

    for (let i = 0; i < 3; i++) {
      ellipsoid(torso, "small_tunic_button", 0, 0.69 - i * 0.2, 0.438, 0.035, 0.035, 0.018, M.metal, 12);
    }

    // جلیقه چرمی
    const vestLeft = box(torso, "leather_vest_left", -0.235, 0.22, 0.405, 0.30, 1.20, 0.105, M.vest, 0.055);
    vestLeft.rotation.z = -0.035;
    const vestRight = box(torso, "leather_vest_right", 0.235, 0.22, 0.405, 0.30, 1.20, 0.105, M.vest, 0.055);
    vestRight.rotation.z = 0.035;

    [-1, 1].forEach(side => {
      const piping = box(torso, "vest_decorative_piping", side * 0.37, 0.22, 0.47, 0.035, 1.13, 0.025, M.trim);
      piping.rotation.z = side * 0.035;
    });

    for (let i = 0; i < 3; i++) {
      ellipsoid(torso, "vest_brass_button", 0, 0.48 - i * 0.28, 0.472, 0.045, 0.045, 0.025, M.metal, 12);
    }

    // شال و کمربند
    const belt = addMesh(torso, new T.TorusGeometry(0.47, 0.075, 8, 32), M.sash, "wrapped_waist_sash");
    belt.position.y = -0.46;
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1, 0.78, 1);

    const sashEnd = box(torso, "hanging_sash_tail", 0.31, -0.83, 0.48, 0.20, 0.63, 0.075, M.sash, 0.035);
    sashEnd.rotation.z = -0.17;
    box(torso, "sash_gold_buckle", -0.04, -0.47, 0.49, 0.25, 0.12, 0.045, M.metal, 0.025);

    if (role === "guard") {
      const cape = addMesh(torso, new T.PlaneGeometry(1.15, 2.2), s.mats.guardCapeMat, "guard_cape");
      cape.position.set(0, -0.15, -0.48);
      cape.rotation.x = 0.14;
    }

    // دست‌ها و بازوها
    const armPivots = [];
    [-1, 1].forEach(side => {
      const shoulder = new T.Group();
      shoulder.position.set(side * 0.52, 0.70, 0);
      torso.add(shoulder);
      armPivots.push(shoulder);

      ellipsoid(shoulder, "shoulder_cap", 0, 0, 0, 0.22, 0.25, 0.22, M.vest);
      limb(shoulder, "loose_tunic_sleeve", [0, -0.08, 0], [side * 0.08, -0.72, 0.015], 0.19, 0.145, M.tunic, 16);
      ellipsoid(shoulder, "sleeve_cuff", side * 0.08, -0.72, 0.015, 0.15, 0.105, 0.15, M.trim);
      limb(shoulder, "forearm", [side * 0.08, -0.76, 0.015], [side * 0.10, -1.10, 0.10], 0.12, 0.105, M.skin, 14);
      ellipsoid(shoulder, "hand", side * 0.10, -1.16, 0.12, 0.115, 0.14, 0.105, M.skinLight);
      ellipsoid(shoulder, "thumb", side * 0.20, -1.14, 0.17, 0.055, 0.095, 0.06, M.skin);
    });

    // گردن و سر
    const neck = addMesh(bodyGroup, new T.CylinderGeometry(0.17, 0.19, 0.30, 16), M.skin, "neck");
    neck.position.set(0, 4.25, 0);

    const headPivot = new T.Group();
    headPivot.position.set(0, 4.86, 0.015);
    bodyGroup.add(headPivot);

    ellipsoid(headPivot, "head", 0, 0, 0, 0.43, 0.53, 0.39, M.skinLight, 24);
    ellipsoid(headPivot, "ear_left", -0.425, -0.04, 0, 0.105, 0.16, 0.105, M.skin);
    ellipsoid(headPivot, "ear_right", 0.425, -0.04, 0, 0.105, 0.16, 0.105, M.skin);
    ellipsoid(headPivot, "nose_bridge", 0, -0.035, 0.365, 0.085, 0.16, 0.10, M.skinLight, 16);
    ellipsoid(headPivot, "nose_tip", 0, -0.12, 0.43, 0.105, 0.075, 0.09, M.skin, 16);

    [-1, 1].forEach(side => {
      ellipsoid(headPivot, "eye_white", side * 0.17, 0.085, 0.333, 0.095, 0.078, 0.035, M.eyeWhite, 16);
      ellipsoid(headPivot, "eye_pupil", side * 0.17, 0.083, 0.365, 0.040, 0.052, 0.022, M.eye, 12);
      const brow = ellipsoid(headPivot, "expressive_eyebrow", side * 0.17, 0.205, 0.345, 0.12, 0.035, 0.035, M.hair, 12);
      brow.rotation.z = side * -0.10;
    });

    // سبیل، ریش و مو
    ellipsoid(headPivot, "moustache_left", -0.105, -0.205, 0.37, 0.15, 0.075, 0.075, M.hair, 16).rotation.z = -0.18;
    ellipsoid(headPivot, "moustache_right", 0.105, -0.205, 0.37, 0.15, 0.075, 0.075, M.hair, 16).rotation.z = 0.18;
    ellipsoid(headPivot, "beard_main", 0, -0.39, 0.20, 0.30, 0.26, 0.25, M.hair, 20);
    ellipsoid(headPivot, "beard_tip", 0, -0.55, 0.23, 0.17, 0.17, 0.16, M.hair, 16);
    ellipsoid(headPivot, "hair_cap", 0, 0.36, -0.02, 0.43, 0.18, 0.38, M.hair, 18);

    // دستار سنتی یا کلاه‌خود نگهبان
    if (role === "guard") {
      ellipsoid(headPivot, "helmet_dome", 0, 0.32, 0, 0.48, 0.36, 0.44, s.mats.steelMat, 20);
      const spike = addMesh(headPivot, new T.ConeGeometry(0.08, 0.38, 12), s.mats.goldTrimMat, "helmet_spike");
      spike.position.set(0, 0.80, 0);
    } else {
      ellipsoid(headPivot, "turban_base", 0, 0.48, -0.015, 0.49, 0.25, 0.43, M.turban, 24);
      ellipsoid(headPivot, "turban_crown", 0, 0.62, -0.015, 0.37, 0.20, 0.35, M.turban, 20);
      const turbanBand = addMesh(headPivot, new T.TorusGeometry(0.405, 0.052, 8, 32), M.trim, "turban_trim");
      turbanBand.position.set(0, 0.49, 0);
      turbanBand.rotation.x = Math.PI / 2;
      const turbanFold = box(headPivot, "turban_fold", -0.18, 0.59, 0.31, 0.12, 0.24, 0.035, M.trim, 0.025);
      turbanFold.rotation.z = -0.35;
    }

    // کیف ابزار کنار کمر
    const pouch = box(torso, "leather_tool_pouch", -0.40, -0.62, 0.43, 0.22, 0.28, 0.16, M.vest, 0.035);
    pouch.rotation.z = -0.12;
    box(torso, "pouch_flap", -0.40, -0.50, 0.53, 0.22, 0.09, 0.035, M.trim, 0.02);

    // ابزار نقش‌ها
    const leftArm = armPivots[0];
    const rightArm = armPivots[1];
    const leftLeg = legPivots[0];
    const rightLeg = legPivots[1];

    if (role === "guard") {
      const swordGroup = new T.Group();
      swordGroup.position.set(0.10, -1.16, 0.18);
      swordGroup.rotation.x = 0.92;
      const blade = addMesh(swordGroup, new T.BoxGeometry(0.06, 1.75, 0.16), s.mats.steelMat, "sword_blade");
      blade.position.y = 0.85;
      addMesh(swordGroup, new T.BoxGeometry(0.10, 0.10, 0.50), s.mats.goldTrimMat, "sword_guard");
      rightArm.add(swordGroup);

      const shield = addMesh(leftArm, new T.CylinderGeometry(0.68, 0.68, 0.10, 16), s.mats.guardArmorMat, "shield");
      shield.rotation.z = Math.PI * 0.5;
      shield.position.set(-0.24, -0.95, 0.18);
    } else if (role === "merchant") {
      const staff = addMesh(rightArm, new T.CylinderGeometry(0.05, 0.06, 3.8, 10), s.mats.woodMat, "staff");
      staff.position.set(0.10, -0.65, 0.22);
      staff.rotation.x = 0.12;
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
      shadow.visible = false;
    }

    return {
      mesh: root,
      bodyPivot: torso,
      baseTorsoY: 3.25,
      head: headPivot,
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
      return;
    }
    const s = Math.sin(t);
    h.leftLeg.rotation.x = s * 0.48;
    h.rightLeg.rotation.x = -s * 0.48;
    h.leftArm.rotation.x = -s * 0.28;
    h.rightArm.rotation.x = s * 0.28;
    h.bodyPivot.position.y = (h.baseTorsoY || 3.25) + Math.abs(Math.sin(t * 2)) * 0.035;
    h.bodyPivot.rotation.z = Math.sin(t * 0.5) * 0.018;
    if (h.head) h.head.rotation.z = Math.sin(t * 0.5) * 0.018;
  }

  function spawnCaravan(THREE, startX, dir = 1, size = "large") {
    const caravanGroup = new THREE.Group();
    const laneZ = dir > 0 ? -55 : 55;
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
    const count = isGroup ? (2 + Math.floor(Math.random() * 2)) : 1;
    const baseSpeed = 12 + Math.random() * 4;
    const startX = initialX !== null ? initialX : (dir > 0 ? -46000 : 46000);
    const baseZ = (dir > 0 ? -28 : 28) + (Math.random() - 0.5) * 18;

    for (let i = 0; i < count; i++) {
      const role = Math.random() > 0.72 ? "guard" : (Math.random() > 0.45 ? "merchant" : "worker");
      const human = createDetailedHuman(THREE, role);
      const wx = startX - dir * i * 11 + (Math.random() - 0.5) * 3;
      const wz = baseZ + (Math.random() - 0.5) * 10;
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

    for (let k = 0; k < 10; k++) {
      const spreadX = (Math.random() - 0.5) * 76000;
      spawnRoadWalkers(THREE, spreadX);
    }
    walkerSpawnTimer = 3.5;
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
    if (walkerSpawnTimer <= 0 && roadWalkers.length < 24) {
      spawnRoadWalkers(threeRef, null);
      walkerSpawnTimer = 3.2 + Math.random() * 3.0;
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
