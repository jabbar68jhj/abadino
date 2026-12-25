/* =========================================================
   آبادینو | ماژول مکمل ۳۲ سازه اصیل ایرانی + پل چوبی خودکار روی رودخانه (village-structures-ext2.js)
   - حذف کامل سکوی سفید/مربعی زیر بناها و طراحی یکپارچه، غیرمکعبی و پرجزئیات با ۳ سطح ظاهری متمایز
   - مدل‌های چندتکه و طبیعی (غیرمکعبی) برای گاو و گوسفند آغل عمومی با حرکت آرام
   - پل چوبی صاف و مسطح خودکار روی رودخانه با پایه‌های عمیق در بستر رود
   - ۱۷ سازه پیشین بازطراحی‌شده + ۱۵ سازه جدید (هیزم‌شکن، صیادی، خشت‌مالی، معدن سنگ، کاشی‌پزی،
     کارگاه بافندگی، تولید ابریشم، ابریشم‌کشی، رنگرزخانه، گلاب‌گیری، قالی‌بافی، صنایع دستی، سوغات، مسگری، سفالگری)
   ========================================================= */

window.ABADINO_STRUCTURES_EXT2 = (() => {
  const GRID_SIZE = 36;
  const TYPES = new Set([
    "bathhouse", "windmill", "watermill", "pigeon_tower", "livestock_pen", "stable",
    "hay_barn", "granary", "bazaar", "blacksmith", "bakery", "zurkhaneh",
    "maktab", "chaykhaneh", "hosseiniyeh", "saqakhaneh", "coop",
    "woodcutter", "fishery", "brickworks", "stone_quarry", "tileworks",
    "weaving_workshop", "silk_farm", "silk_reeling", "dyehouse",
    "rosewater_workshop", "carpet_workshop", "handicrafts_workshop",
    "souvenir_workshop", "coppersmith", "pottery",
    "city_wall", "city_gate", "watchtower",
    "decor_tree", "decor_flowerbed", "decor_bench", "decor_fountain", "decor_lamp"
  ]);

  let sharedAnimalGeos = null;
  let cachedMats = null;
  function eng() { return window.ABADINO_VILLAGE_ENGINE || null; }

  function buildFacetedProfileGeo(THREE, pts, depth, bevelSize, bevelThick) {
    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevelThick, bevelSize, bevelSegments: 1 });
    geo.translate(0, 0, -depth * 0.5);
    geo.rotateY(-Math.PI * 0.5);
    geo.computeVertexNormals();
    return geo;
  }

  function getAnimalGeos(THREE) {
    if (sharedAnimalGeos) return sharedAnimalGeos;
    sharedAnimalGeos = {
      cowTorso: buildFacetedProfileGeo(THREE, [[-0.85, 0.10], [-0.50, 0.42], [0.22, 0.40], [0.76, 0.16], [0.64, -0.28], [-0.66, -0.26]], 0.36, 0.08, 0.09),
      cowNeck: buildFacetedProfileGeo(THREE, [[-0.08, -0.08], [0.26, -0.14], [0.38, 0.36], [0.06, 0.42]], 0.20, 0.05, 0.06),
      cowHead: buildFacetedProfileGeo(THREE, [[-0.08, 0.16], [0.22, 0.18], [0.42, -0.06], [0.34, -0.24], [-0.06, -0.16]], 0.18, 0.04, 0.05),
      cowLeg: new THREE.CylinderGeometry(0.11, 0.06, 0.72, 6),
      cowHorn: new THREE.ConeGeometry(0.04, 0.24, 5),
      cowTail: new THREE.CylinderGeometry(0.03, 0.02, 0.52, 5),

      sheepBody: buildFacetedProfileGeo(THREE, [[-0.62, 0.06], [-0.36, 0.38], [0.22, 0.36], [0.56, 0.14], [0.48, -0.24], [-0.50, -0.22]], 0.34, 0.10, 0.12),
      sheepHead: buildFacetedProfileGeo(THREE, [[-0.06, 0.14], [0.20, 0.14], [0.36, -0.04], [0.28, -0.18], [-0.06, -0.12]], 0.14, 0.035, 0.04),
      sheepLeg: new THREE.CylinderGeometry(0.075, 0.048, 0.56, 5),
      sheepEar: new THREE.ConeGeometry(0.045, 0.18, 4)
    };
    Object.values(sharedAnimalGeos).forEach(geo => { if (geo) geo.userData = { isShared: true }; });
    return sharedAnimalGeos;
  }

  function createOrganicFarmAnimal(THREE, kind, mats) {
    const g = getAnimalGeos(THREE);
    const root = new THREE.Group();
    const isCow = kind === "cow";
    const scale = isCow ? 6.6 : 5.4;
    root.scale.setScalar(scale);

    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    if (isCow) {
      const coat = Math.random() > 0.45 ? mats.white : mats.brickDark;
      const accent = coat === mats.white ? mats.black : mats.kahgel;
      const torso = new THREE.Mesh(g.cowTorso, coat);
      torso.position.set(0, 0.96, 0); torso.castShadow = true; bodyPivot.add(torso);

      // لکه طبیعی روی بدنه گاو
      const patch = new THREE.Mesh(new THREE.SphereGeometry(0.28, 7, 6), accent);
      patch.scale.set(1.05, 0.75, 1.15); patch.position.set(0, 1.02, -0.10); bodyPivot.add(patch);

      const neck = new THREE.Group(); neck.position.set(0, 1.08, 0.54); bodyPivot.add(neck);
      const nMesh = new THREE.Mesh(g.cowNeck, coat); neck.add(nMesh);

      const head = new THREE.Group(); head.position.set(0, 0.28, 0.28); neck.add(head);
      const hMesh = new THREE.Mesh(g.cowHead, accent); head.add(hMesh);
      [-0.12, 0.12].forEach(hx => {
        const horn = new THREE.Mesh(g.cowHorn, mats.kahgel);
        horn.position.set(hx, 0.24, 0.02); horn.rotation.z = hx > 0 ? -0.55 : 0.55; head.add(horn);
      });

      const legs = [];
      [[0.18, 0.72, 0.42], [-0.18, 0.72, 0.42], [0.18, 0.72, -0.46], [-0.18, 0.72, -0.46]].forEach(([lx, ly, lz], idx) => {
        const lp = new THREE.Group(); lp.position.set(lx, ly, lz); bodyPivot.add(lp);
        const lm = new THREE.Mesh(g.cowLeg, accent); lm.position.y = -0.36; lp.add(lm);
        legs.push({ pivot: lp, phase: (idx === 0 || idx === 3) ? 0 : Math.PI });
      });

      const tail = new THREE.Mesh(g.cowTail, accent);
      tail.position.set(0, 0.86, -0.84); tail.rotation.x = 0.25; bodyPivot.add(tail);
      return { mesh: root, neck, head, tail, legs };
    } else {
      const fleece = Math.random() > 0.25 ? mats.white : mats.sack;
      const dark = mats.stoneDark;
      const bodyM = new THREE.Mesh(g.sheepBody, fleece);
      bodyM.position.set(0, 0.78, 0); bodyM.castShadow = true; bodyPivot.add(bodyM);

      const neck = new THREE.Group(); neck.position.set(0, 0.92, 0.48); bodyPivot.add(neck);
      const head = new THREE.Group(); head.position.set(0, 0.06, 0.14); neck.add(head);
      const hMesh = new THREE.Mesh(g.sheepHead, dark); head.add(hMesh);
      [-0.11, 0.11].forEach(ex => {
        const ear = new THREE.Mesh(g.sheepEar, dark);
        ear.position.set(ex, 0.08, -0.02); ear.rotation.z = ex > 0 ? -1.1 : 1.1; head.add(ear);
      });

      const legs = [];
      [[0.14, 0.56, 0.30], [-0.14, 0.56, 0.30], [0.14, 0.56, -0.34], [-0.14, 0.56, -0.34]].forEach(([lx, ly, lz], idx) => {
        const lp = new THREE.Group(); lp.position.set(lx, ly, lz); bodyPivot.add(lp);
        const lm = new THREE.Mesh(g.sheepLeg, dark); lm.position.y = -0.28; lp.add(lm);
        legs.push({ pivot: lp, phase: (idx === 0 || idx === 3) ? 0 : Math.PI });
      });

      const tail = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), fleece);
      tail.position.set(0, 0.76, -0.62); bodyPivot.add(tail);
      return { mesh: root, neck, head, tail, legs };
    }
  }

  /* =========================================================
     پل چوبی صاف و مسطح خودکار روی رودخانه (پایه‌های عمیق داخل آب)
     ========================================================= */
  function createWoodenBridgeSegmentMesh(THREE, tilesW = 1, tilesD = 1, isPreview = false) {
    const root = new THREE.Group();
    const body = new THREE.Group();
    body.name = "buildingBody";
    root.add(body);
    root.userData.isWaterBridge = true;

    const w = (tilesW || 1) * GRID_SIZE;
    const d = (tilesD || 1) * GRID_SIZE;
    const opacity = isPreview ? 0.76 : 1.0, transparent = isPreview;
    const previewMats = [];
    const mk = (color, roughness = 0.86) => {
      if (!isPreview && eng()?.getSharedMat) return eng().getSharedMat(THREE, color, { roughness, metalness: 0.04 });
      const m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.04, transparent, opacity });
      if (isPreview) previewMats.push(m);
      return m;
    };

    const plankMat = mk(0x8a5a30, 0.88);
    const beamMat = mk(0x523016, 0.90);
    const postMat = mk(0x422510, 0.92);

    // عرشه چوبی کاملاً صاف و مسطح هم‌تراز با ساحل
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 2.0, d), plankMat);
    deck.position.set(0, 2.0, 0);
    if (!isPreview) { deck.receiveShadow = true; deck.castShadow = true; }
    body.add(deck);

    // تخته‌های عرضی چوبی با فاصله عمودی دقیق برای جلوگیری کامل از پرپر زدن (Z-Fighting)
    const plankCount = Math.max(3, Math.round(d / 12));
    for (let i = 0; i < plankCount; i++) {
      const pz = -d * 0.44 + (plankCount > 1 ? (i / (plankCount - 1)) * d * 0.88 : 0);
      const slat = new THREE.Mesh(new THREE.BoxGeometry(w - 2.0, 0.5, 2.0), beamMat);
      slat.position.set(0, 3.35, pz);
      body.add(slat);
    }

    // تیرهای حمال طولی زیر عرشه
    [-w * 0.38, w * 0.38].forEach(bx => {
      const girder = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.4, d), beamMat);
      girder.position.set(bx, 0.2, 0);
      body.add(girder);
    });

    // پایه‌های چوبی کلفت که تا عمق بستر رودخانه فرو رفته‌اند تا پل کاملاً ثابت باشد
    const pileDepth = 44;
    const pileXs = tilesW >= 4 ? [-w * 0.42, 0, w * 0.42] : [-w * 0.38, w * 0.38];
    const pileZs = tilesD >= 4 ? [-d * 0.38, d * 0.38] : [0];
    pileXs.forEach(px => {
      pileZs.forEach(pz => {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.5, pileDepth, 7), postMat);
        pile.position.set(px, -pileDepth * 0.5 + 1.5, pz);
        body.add(pile);
      });
    });

    // ستونک و نرده چوبی ظریف در دو لبه پل
    [-w * 0.46, w * 0.46].forEach(rx => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, d), beamMat);
      rail.position.set(rx, 8.2, 0);
      body.add(rail);
      [-d * 0.35, d * 0.35].forEach(rz => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 7.2, 6), postMat);
        post.position.set(rx, 6.2, rz);
        body.add(post);
      });
    });


    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  function createHelpers(THREE, body, isPreview, previewMats, lodDetail = null) {
    const lodTarget = lodDetail || body;
    const e = eng();
    const opacity = isPreview ? 0.74 : 1.0, transparent = isPreview;
    const mkMat = (color, opts = {}) => {
      const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.86, metalness: 0.05, transparent, opacity, side: THREE.DoubleSide }, opts));
      if (isPreview) previewMats.push(m);
      return m;
    };
    let mats = (!isPreview && cachedMats) ? cachedMats : null;
    if (!mats) {
    const kahgelTex = e?.getKahgelTexture ? e.getKahgelTexture(THREE) : null;
    const kahgelDarkTex = e?.getKahgelDarkTexture ? e.getKahgelDarkTexture(THREE) : null;
    const brickTex = e?.getFiredBrickTexture ? e.getFiredBrickTexture(THREE) : null;
    const stoneTex = e?.getDressedStoneTexture ? e.getDressedStoneTexture(THREE) : null;
    const winTex = e?.getLatticeWindowTexture ? e.getLatticeWindowTexture(THREE) : null;

    mats = {
      kahgel: mkMat(0xe0bc86, kahgelTex ? { map: kahgelTex } : {}),
      kahgelDark: mkMat(0xbe955e, kahgelDarkTex ? { map: kahgelDarkTex } : {}),
      brick: mkMat(0xc57d47, brickTex ? { map: brickTex } : {}),
      brickDark: mkMat(0x8c4e27, brickTex ? { map: brickTex } : {}),
      stone: mkMat(0xb0a79a, stoneTex ? { map: stoneTex } : {}),
      stoneDark: mkMat(0x696158, stoneTex ? { map: stoneTex } : {}),
      wood: mkMat(0x523016, { roughness: 0.84 }),
      woodLight: mkMat(0x8c5a30, { roughness: 0.84 }),
      voidArch: mkMat(0x18100a, { roughness: 0.98 }),
      turquoise: mkMat(0x0ea5e9, { roughness: 0.22, metalness: 0.24, emissive: 0x0369a1, emissiveIntensity: 0.20 }),
      cobalt: mkMat(0x1d4ed8, { roughness: 0.26, metalness: 0.22 }),
      water: mkMat(0x38bdf8, { roughness: 0.14, metalness: 0.2, emissive: 0x0284c7, emissiveIntensity: 0.26 }),
      gold: mkMat(0xfacc15, { roughness: 0.22, metalness: 0.78 }),
      copper: mkMat(0xd97706, { roughness: 0.26, metalness: 0.74 }),
      iron: mkMat(0x27303f, { roughness: 0.42, metalness: 0.74 }),
      win: mkMat(0xffffff, winTex ? { map: winTex } : { color: 0xb48a3c }),
      glow: mkMat(0xffe082, { emissive: 0xffb300, emissiveIntensity: 0.75 }),
      fire: mkMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 0.95 }),
      straw: mkMat(0xeab308, { roughness: 0.95 }),
      sack: mkMat(0xd6c29b, { roughness: 0.94 }),
      glass: mkMat(0xbae6fd, { roughness: 0.14, metalness: 0.25, emissive: 0x38bdf8, emissiveIntensity: 0.25 }),
      red: mkMat(0xa82525, { roughness: 0.86 }),
      rose: mkMat(0xf43f5e, { roughness: 0.82 }),
      saffron: mkMat(0xf59e0b, { roughness: 0.82 }),
      green: mkMat(0x15803d, { roughness: 0.86 }),
      leaf: mkMat(0x3f7d32, { roughness: 0.88 }),
      terracotta: mkMat(0xc25934, { roughness: 0.78 }),
      black: mkMat(0x171717, { roughness: 0.9 }),
      white: mkMat(0xf1f5f9, { roughness: 0.9 })
    };
    if (!isPreview) {
      Object.values(mats).forEach(m => { if (m) m.userData = { isShared: true }; });
      cachedMats = mats;
    }
    }

    const addBox = (w, h, d, x, y, z, mat, cast = true) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; }
      else if (!isPreview) m.receiveShadow = true;
      body.add(m);
      return m;
    };
    const addCyl = (rt, rb, h, seg, x, y, z, mat, cast = true) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
      m.position.set(x, y, z);
      if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; }
      body.add(m);
      return m;
    };
    const addDome = (r, x, y, z, mat) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.56), mat);
      m.position.set(x, y, z);
      if (!isPreview) m.castShadow = true;
      body.add(m);
      return m;
    };
    const addVault = (r, len, x, y, z, mat, alongZ = false) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12, 1, false, 0, Math.PI), mat);
      if (alongZ) { m.rotation.x = Math.PI * 0.5; m.rotation.z = Math.PI * 0.5; }
      else m.rotation.z = Math.PI * 0.5;
      m.position.set(x, y, z);
      if (!isPreview) m.castShadow = true;
      body.add(m);
      return m;
    };
    const addPortal = (w, h, d, x, z, wallMat, trimMat) => {
      addBox(w, h, d, x, h * 0.5, z, wallMat);
      addBox(w * 0.50, h * 0.62, d + 2, x, h * 0.31, z, mats.voidArch, false);
      addCyl(w * 0.25, w * 0.25, d + 2, 10, x, h * 0.62, z, mats.voidArch, false).rotation.x = Math.PI * 0.5;
      addBox(w + 3, 2.6, d + 2, x, h + 1.3, z, trimMat, false);
    };
    const addFinial = (x, y, z) => {
      addCyl(0.7, 1.3, 6.5, 6, x, y + 3.2, z, mats.gold, false);
    };
    const addLantern = (x, z) => {
      addCyl(0.65, 0.85, 8.5, 6, x, 4.25, z, mats.stoneDark, false);
      const b = new THREE.Mesh(new THREE.SphereGeometry(1.4, 6, 6), mats.glow);
      b.position.set(x, 9.2, z);
      body.add(b);
    };
    const addBanner = (x, y, z, h, mat) => {
      addCyl(0.4, 0.5, h, 6, x, y + h * 0.5, z, mats.wood, false);
      addBox(6.8, 3.6, 0.35, x + 3.4, y + h - 2.0, z, mat, false);
    };
    const addAmphora = (x, y, z, mat, sc = 1) => {
      const pot = new THREE.Mesh(new THREE.LatheGeometry([
        new THREE.Vector2(0.0, 0), new THREE.Vector2(1.8 * sc, 0.4 * sc),
        new THREE.Vector2(3.1 * sc, 3.2 * sc), new THREE.Vector2(1.3 * sc, 5.8 * sc),
        new THREE.Vector2(1.9 * sc, 7.2 * sc)
      ], 9), mat);
      pot.position.set(x, y, z);
      if (!isPreview) pot.castShadow = true;
      body.add(pot);
      return pot;
    };

    const addBasePad = (w, d) => {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(w, 2.2, d), mats.stone);
      pad.position.set(0, 1.1, 0);
      if (!isPreview) pad.receiveShadow = true;
      body.add(pad);
    };
    const addShoeRack = (x, z) => {
      addBox(12, 5.5, 4.5, x, 3.8, z, mats.wood, false);
      addBox(11, 0.8, 4.2, x, 2.4, z, mats.woodLight, false);
      addBox(11, 0.8, 4.2, x, 4.6, z, mats.woodLight, false);
    };
    const addLodBox = (w, h, d, x, y, z, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); lodTarget.add(m); return m; };
    const addAdobeParapet = (w, d, yTop, zOff = 0) => {
      const step = 14;
      for (let x = -w * 0.5 + 6; x <= w * 0.5 - 6; x += step) {
        addLodBox(7, 3.8, 3.2, x, yTop + 1.9, zOff + d * 0.5 - 1.6, mats.kahgelDark);
        addLodBox(7, 3.8, 3.2, x, yTop + 1.9, zOff - d * 0.5 + 1.6, mats.kahgelDark);
      }
      for (let z = -d * 0.5 + 10; z <= d * 0.5 - 10; z += step) {
        addLodBox(3.2, 3.8, 7, -w * 0.5 + 1.6, yTop + 1.9, zOff + z, mats.kahgelDark);
        addLodBox(3.2, 3.8, 7, w * 0.5 - 1.6, yTop + 1.9, zOff + z, mats.kahgelDark);
      }
    };
    const addWindowRow = (xs, y, z, w = 9, h = 9) => {
      xs.forEach(wx => {
        addBox(w + 2.4, h + 2.4, 2.2, wx, y, z, mats.kahgelDark, false);
        addBox(w, h, 2.8, wx, y, z + 0.2, mats.win, false);
      });
    };
    const addButtresses = (w, d, h, zOff = 0) => {
      [-w * 0.5 - 1.2, w * 0.5 + 1.2].forEach(bx => {
        [-d * 0.32, d * 0.32].forEach(bz => {
          addBox(3.8, h * 0.92, 6.5, bx, 2.2 + h * 0.46, zOff + bz, mats.kahgelDark, false);
        });
      });
    };
    return { mats, addBox, addCyl, addDome, addVault, addPortal, addFinial, addLantern, addBanner, addAmphora, addBasePad, addShoeRack, addAdobeParapet, addWindowRow, addButtresses };
  }

  function createBuildingMesh(THREE, type, level = 1, isPreview = false) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), body = new THREE.Group(), lodDetail = new THREE.Group();
    body.name = "buildingBody"; lodDetail.name = "lodDetail";
    body.add(lodDetail); root.add(body);
    const previewMats = [];
    const { mats, addBox, addCyl, addDome, addVault, addPortal, addFinial, addLantern, addBanner, addAmphora, addBasePad, addShoeRack, addAdobeParapet, addWindowRow, addButtresses } = createHelpers(THREE, body, isPreview, previewMats, lodDetail);
    const baseSizes = {
      bathhouse:[140,140], windmill:[104,104], watermill:[104,104], pigeon_tower:[70,70],
      livestock_pen:[140,140], stable:[140,104], hay_barn:[104,104], granary:[104,104],
      bazaar:[212,104], blacksmith:[104,104], bakery:[104,104], zurkhaneh:[140,140],
      maktab:[104,104], chaykhaneh:[104,104], hosseiniyeh:[176,176], saqakhaneh:[34,34],
      coop:[70,104], woodcutter:[104,104], fishery:[104,104], brickworks:[104,104],
      stone_quarry:[140,140], tileworks:[104,104], weaving_workshop:[104,104],
      silk_farm:[104,104], silk_reeling:[104,104], dyehouse:[104,104],
      rosewater_workshop:[104,104], carpet_workshop:[140,104], handicrafts_workshop:[104,104],
      souvenir_workshop:[104,104], coppersmith:[104,104], pottery:[104,104]
    };
    if (baseSizes[type]) addBasePad(baseSizes[type][0], baseSizes[type][1]);

    // معماری اصیل خشتی و کاه‌گلی در تمام سطوح (در ارتقا فرم و شکوه خشتی بنا بیشتر می‌شود، نه رنگ آبی/چوبی)
    const wallLvl = mats.kahgel;
    const trimLvl = mats.kahgelDark;

    /* ---------- ۱۷ سازه بازطراحی‌شده (بدون سکوی سفید، با ۳ سطح ظاهری متمایز) ---------- */
    if (type === "bathhouse") {
      const h = 18 + lvl * 3;
      addBox(128, h, 124, 0, h * 0.5, -4, wallLvl);
      addBox(132, 2.4, 128, 0, h + 1.2, -4, trimLvl, false);
      addPortal(36, h + 8, 16, 0, 62, mats.brickDark, trimLvl);
      addDome(26 + lvl * 2, 0, h + 1, -4, mats.kahgel);
      addDome(7, 0, h + 26 + lvl * 2, -4, mats.glass);
      [[-36, -34], [36, -34], [-36, 26], [36, 26]].forEach(([dx, dz]) => {
        addDome(16, dx, h + 1, dz, mats.kahgelDark);
        addDome(4.5, dx, h + 16, dz, mats.glass);
      });
      if (lvl >= 2) { addLantern(-24, 68); addLantern(24, 68); }
      if (lvl === 3) addFinial(0, h + 34, -4);
    }

    else if (type === "windmill") {
      const h = 34 + lvl * 6;
      addBox(82, h, 78, 0, h * 0.5, -4, wallLvl);
      addPortal(26, 20, 12, 0, 38, mats.brickDark, trimLvl);
      // دیواره‌های بادگیر آسباد نشتیفان
      addBox(13, h + 22, 64, -34, (h + 22) * 0.5, -4, mats.brickDark);
      addBox(13, h + 22, 64, 34, (h + 22) * 0.5, -4, mats.brickDark);
      if (lvl >= 2) addBox(86, 2.6, 82, 0, h + 1.3, -4, mats.turquoise, false);
      const rotor = new THREE.Group();
      rotor.position.set(0, h + 12, -4);
      rotor.add(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 34, 6), mats.wood));
      const blades = lvl === 3 ? 8 : 6;
      for (let i = 0; i < blades; i++) {
        const ang = (i / blades) * Math.PI * 2;
        const b = new THREE.Mesh(new THREE.BoxGeometry(15, 26, 1.3), lvl === 3 ? mats.gold : mats.woodLight);
        b.position.set(Math.cos(ang) * 10, 0, Math.sin(ang) * 10); b.rotation.y = -ang; rotor.add(b);
      }
      body.add(rotor); root.userData.spinY = rotor;
    }

    else if (type === "watermill") {
      const h = 24 + lvl * 4;
      addBox(74, h, 88, -12, h * 0.5, 0, lvl === 1 ? mats.stone : mats.brick);
      addVault(24, 74, -12, h, 0, mats.kahgelDark);
      addPortal(24, 19, 10, -12, 46, mats.brickDark, trimLvl);
      addBox(18, 2.2, 100, 36, 1.2, 0, mats.water, false);
      const wheel = new THREE.Group();
      wheel.position.set(31, 14, 0);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(12, 1.3, 6, 18), mats.wood);
      rim.rotation.y = Math.PI * 0.5; wheel.add(rim);
      for (let i = 0; i < 8; i++) {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(3.6, 24, 1.4), mats.woodLight);
        sp.rotation.x = (i / 8) * Math.PI; wheel.add(sp);
      }
      body.add(wheel); root.userData.spinX = wheel;
      if (lvl === 3) addDome(14, -12, h + 14, 0, mats.turquoise);
    }

    else if (type === "pigeon_tower") {
      const h = 42 + lvl * 8;
      addCyl(24, 30, h, 18, 0, h * 0.5, 0, wallLvl);
      addCyl(26, 25, 3.2, 18, 0, h + 1.5, 0, trimLvl);
      addCyl(15, 17, 16, 14, 0, h + 10, 0, mats.kahgelDark);
      addDome(15, 0, h + 18, 0, mats.kahgel);
      const turrets = lvl === 1 ? 4 : (lvl === 2 ? 6 : 8);
      for (let i = 0; i < turrets; i++) {
        const ang = (i / turrets) * Math.PI * 2;
        addCyl(4.0, 4.6, 14, 8, Math.cos(ang) * 20, h + 8, Math.sin(ang) * 20, wallLvl);
        addDome(4.0, Math.cos(ang) * 20, h + 15, Math.sin(ang) * 20, trimLvl);
      }
      if (lvl === 3) addFinial(0, h + 32, 0);
    }

    else if (type === "livestock_pen") {
      const s = 136;
      // حصار محصور چوبی-آجری مرتب (بدون سکوی سفید)
      addBox(s, 11, 5, 0, 5.5, -s * 0.5 + 2.5, lvl >= 2 ? mats.brickDark : mats.wood);
      addBox(s * 0.34, 11, 5, -s * 0.33, 5.5, s * 0.5 - 2.5, lvl >= 2 ? mats.brickDark : mats.wood);
      addBox(s * 0.34, 11, 5, s * 0.33, 5.5, s * 0.5 - 2.5, lvl >= 2 ? mats.brickDark : mats.wood);
      // دروازه چوبی ورودی آغل با سردر سرپوشیده
      addCyl(2.0, 2.3, 18, 6, -18, 9, s * 0.5 - 2.5, mats.wood);
      addCyl(2.0, 2.3, 18, 6, 18, 9, s * 0.5 - 2.5, mats.wood);
      addBox(42, 2.8, 8, 0, 18.5, s * 0.5 - 2.5, mats.woodLight);
      addBox(30, 10, 2.2, 0, 6.2, s * 0.5 - 2.5, mats.wood, false);
      addBox(5, 11, s, -s * 0.5 + 2.5, 5.5, 0, lvl >= 2 ? mats.brickDark : mats.wood);
      addBox(5, 11, s, s * 0.5 - 2.5, 5.5, 0, lvl >= 2 ? mats.brickDark : mats.wood);
      // آخور و سایبان مسقف دام‌ها
      addBox(108, 18, 34, 0, 9, -s * 0.5 + 20, wallLvl);
      addVault(16, 108, 0, 18, -s * 0.5 + 20, mats.kahgelDark);
      addBox(28, 4.5, 12, -32, 2.25, 24, mats.straw);
      addBox(24, 3.2, 10, 32, 1.6, 24, mats.stone, false);
      addBox(20, 1.4, 6.5, 32, 3.0, 24, mats.water, false);
      // گاوها و گوسفندهای چندتکه و غیرمکعبی با حرکت آرام
      const animAnimals = [];
      if (!isPreview) {
        const herd = [
          { kind: "cow", x: -28, z: 4, r: 0.4 },
          { kind: "cow", x: 22, z: 12, r: -1.3 },
          { kind: "sheep", x: -8, z: 34, r: 1.6 },
          { kind: "sheep", x: 12, z: -4, r: -0.5 },
          { kind: "sheep", x: 36, z: -10, r: 2.2 }
        ];
        if (lvl >= 2) herd.push({ kind: "cow", x: -40, z: 34, r: 1.1 });
        if (lvl === 3) herd.push({ kind: "sheep", x: 26, z: 42, r: -2.0 });
        herd.forEach(cfg => {
          const a = createOrganicFarmAnimal(THREE, cfg.kind, mats);
          a.mesh.position.set(cfg.x, 0.2, cfg.z);
          a.mesh.rotation.y = cfg.r;
          body.add(a.mesh);
          animAnimals.push({ ...a, baseX: cfg.x, baseZ: cfg.z, baseRot: cfg.r, phase: Math.random() * 6.28 });
        });
      }
      root.userData.penAnimals = animAnimals;
    }

    else if (type === "stable") {
      const h = 22 + lvl * 3;
      addBox(134, h, 64, 0, h * 0.5, -18, wallLvl);
      addVault(24, 134, 0, h, -18, mats.kahgelDark);
      [-44, -15, 15, 44].forEach(px => {
        addBox(20, 16, 4, px, 8, 14.5, mats.voidArch, false);
        addCyl(10, 10, 4, 8, px, 16, 14.5, mats.voidArch, false).rotation.x = Math.PI * 0.5;
      });
      // حصار جلوی اصطبل با دروازه
      addBox(42, 10, 4, -46, 5, 48, mats.wood);
      addBox(42, 10, 4, 46, 5, 48, mats.wood);
      // دروازه چوبی سرپوشیده ورودی طویله
      addCyl(1.8, 2.1, 17, 6, -18, 8.5, 48, mats.wood);
      addCyl(1.8, 2.1, 17, 6, 18, 8.5, 48, mats.wood);
      addBox(42, 2.6, 8, 0, 17.5, 48, mats.woodLight);
      addBox(28, 9.5, 2.0, 0, 5.8, 48, mats.wood, false);
      addBox(4, 10, 36, -65, 5, 32, mats.wood);
      addBox(4, 10, 36, 65, 5, 32, mats.wood);
      addBox(28, 3.4, 10, 0, 1.7, 30, mats.stone, false);
      addBox(24, 1.5, 6, 0, 3.0, 30, mats.water, false);
      if (lvl >= 2) addBox(138, 2.5, 68, 0, h + 1.2, -18, trimLvl, false);
      if (!isPreview && window.ABADINO_CITIZENS?.builders?.createDetailedHorseWithRider) {
        const h1 = window.ABADINO_CITIZENS.builders.createDetailedHorseWithRider(THREE, false, false);
        h1.mesh.position.set(-28, 0.3, 28); h1.mesh.scale.setScalar(0.84); body.add(h1.mesh);
        const h2 = window.ABADINO_CITIZENS.builders.createDetailedHorseWithRider(THREE, false, false);
        h2.mesh.position.set(28, 0.3, 30); h2.mesh.rotation.y = -1.1; h2.mesh.scale.setScalar(0.84); body.add(h2.mesh);
      }
    }

    else if (type === "hay_barn") {
      // کاه‌انبار یکپارچه بدون سکوی سفید با طاق بلند و نشانه کاه طلایی
      const h = 22 + lvl * 4;
      addBox(94, h, 86, 0, h * 0.5, -4, wallLvl);
      addVault(34, 94, 0, h, -4, mats.kahgelDark);
      addPortal(30, 20, 12, 0, 42, mats.brickDark, mats.straw);
      // توده‌های کاه طلایی چیده‌شده دو طرف ورودی به‌عنوان نشانه واضح
      [-32, 32].forEach(sx => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(11, 12, 8), mats.straw);
        cone.position.set(sx, 6, 40); body.add(cone);
      });
      if (lvl >= 2) addBox(98, 2.4, 90, 0, h + 1.2, -4, trimLvl, false);
    }

    else if (type === "granary") {
      // انبار غله یکپارچه با ۳ گنبد انبار غله و کیسه‌های گندم
      const h = 24 + lvl * 4;
      addBox(94, h, 86, 0, h * 0.5, -4, lvl === 1 ? mats.kahgel : mats.brick);
      [-26, 0, 26].forEach(dx => addDome(18, dx, h, -4, mats.kahgelDark));
      addPortal(30, 20, 12, 0, 42, mats.brickDark, mats.gold);
      [[-32, 42], [-24, 44], [24, 42], [32, 44]].forEach(([sx, sz]) => {
        const sack = new THREE.Mesh(new THREE.SphereGeometry(5.5, 8, 6), mats.sack);
        sack.scale.set(1, 0.85, 1); sack.position.set(sx, 4.4, sz); body.add(sack);
      });
    }

    else if (type === "bazaar") {
      // بازارچه سرپوشیده ۶×۳ بدون سکوی سفید، با تیمچه و حجره‌های رنگارنگ
      const w = 208, h = 22 + lvl * 4;
      addBox(w, h, 92, 0, h * 0.5, 0, wallLvl);
      [-74, -37, 0, 37, 74].forEach(bx => {
        addDome(19, bx, h, 0, (lvl === 3 && bx === 0) ? mats.turquoise : mats.kahgel);
        addBox(24, 15, 4, bx, 7.5, 46.5, mats.voidArch, false);
        addBox(26, 2.4, 12, bx, 17, 50, (Math.abs(bx) === 37) ? mats.turquoise : mats.red, false);
      });
      // ورودی‌های گنبدی‌شکل در دو بغل بازارچه (شرق و غرب)
      [-1, 1].forEach(side => {
        const sx = side * (w * 0.5 - 2);
        addBox(16, h + 8, 36, sx, (h + 8) * 0.5, 0, mats.brickDark);
        addBox(19, 18, 20, sx, 9, 0, mats.voidArch, false);
        addCyl(10, 10, 19, 10, sx, 18, 0, mats.voidArch, false).rotation.z = Math.PI * 0.5;
        addDome(14, sx, h + 8, 0, mats.kahgel);
      });
      if (lvl === 3) addFinial(0, h + 19, 0);
    }

    else if (type === "blacksmith") {
      // آهنگری یکپارچه بدون سکوی سفید
      const h = 22 + lvl * 3;
      addBox(92, h, 86, 0, h * 0.5, -2, lvl === 1 ? mats.stone : mats.brickDark);
      addVault(26, 92, 0, h, -2, mats.stoneDark);
      addCyl(5.5, 8.0, h + 22, 8, 28, (h + 22) * 0.5, -24, mats.brickDark);
      addPortal(32, 18, 12, -8, 43, mats.stoneDark, mats.iron);
      addBox(12, 8, 10, -8, 4, 41, mats.fire, false);
      addBox(12, 6, 7, 26, 3, 44, mats.iron);
      if (lvl >= 2) addLantern(-28, 46);
      if (lvl === 3) addBanner(28, h + 22, -24, 12, mats.red);
    }

    else if (type === "bakery") {
      // نانوایی عمومی یکپارچه بدون سکوی سفید
      const h = 21 + lvl * 3;
      addBox(92, h, 84, 0, h * 0.5, -2, wallLvl);
      addDome(26, 0, h, -4, mats.kahgel);
      addCyl(4.2, 6.0, h + 16, 8, 28, (h + 16) * 0.5, -24, mats.brickDark);
      addPortal(34, 19, 10, 0, 42, mats.brickDark, trimLvl);
      addBox(12, 7, 8, 0, 4.5, 40, mats.fire, false);
      addBox(36, 6, 10, 0, 3, 48, mats.woodLight);
      addBox(28, 2.0, 6, 0, 7, 48, mats.straw, false);
    }

    else if (type === "zurkhaneh") {
      // زورخانه اصیل هشت‌ضلعی یکپارچه بدون سکوی سفید
      const h = 24 + lvl * 4;
      addCyl(54, 58, h, 8, 0, h * 0.5, 0, wallLvl);
      addCyl(56, 56, 3.0, 8, 0, h + 1.5, 0, trimLvl);
      addDome(44, 0, h + 2, 0, mats.kahgel);
      addDome(10, 0, h + 44, 0, mats.glass);
      addPortal(34, 20, 18, 0, 56, mats.brickDark, trimLvl);
      addShoeRack(22, 62);
      if (lvl === 3) addFinial(0, h + 53, 0);
    }

    else if (type === "maktab") {
      // مکتب‌خانه یکپارچه بدون سکوی سفید (عمارت آموزشی با گنبد و پنجره‌های ارسی)
      const h = 22 + lvl * 4;
      addBox(94, h, 88, 0, h * 0.5, 0, wallLvl);
      addBox(98, 2.6, 92, 0, h + 1.3, 0, trimLvl, false);
      addDome(24, 0, h + 2, -6, mats.kahgel);
      addPortal(30, h + 4, 12, 0, 46, mats.brickDark, trimLvl);
      [-32, 32].forEach(wx => addBox(13, 11, 2.5, wx, 13, 44.5, mats.win, false));
      addShoeRack(-18, 48); addShoeRack(18, 48);
      if (lvl === 3) { addFinial(0, h + 26, -6); addLantern(-22, 52); addLantern(22, 52); }
    }

    else if (type === "chaykhaneh") {
      // چای‌خانه سنتی یکپارچه با ایوان سرپوشیده جلو (بدون سکوی سفید)
      const h = 20 + lvl * 3;
      addBox(94, h, 64, 0, h * 0.5, -16, wallLvl);
      addVault(24, 94, 0, h, -16, mats.kahgelDark);
      // ایوان چوبی سرپوشیده جلو برای تخت‌های چای‌خانه
      [-40, -14, 14, 40].forEach(px => addCyl(1.2, 1.4, 17, 6, px, 8.5, 42, mats.wood));
      addBox(94, 2.4, 30, 0, 17.5, 30, mats.woodLight);
      [-26, 26].forEach(tx => {
        addBox(24, 4.2, 18, tx, 2.1, 30, mats.wood);
        addBox(22, 1.2, 16, tx, 4.6, 30, mats.red, false);
      });
      addCyl(2.4, 3.2, 8.5, 8, 0, 4.25, 26, mats.gold, false);
      if (lvl >= 2) { addLantern(-42, 46); addLantern(42, 46); }
      if (lvl === 3) addDome(16, 0, h + 12, -16, mats.turquoise);
    }

    else if (type === "hosseiniyeh") {
      // حسینیه و تکیه یکپارچه با صحن محصور و گنبد سبز/فیروزه‌ای
      const s = 166, h = 26 + lvl * 4;
      addBox(s, h, 64, 0, h * 0.5, -48, wallLvl);
      addBox(s + 4, 3.2, 68, 0, h + 1.6, -48, mats.green, false);
      addDome(28, 0, h + 2, -48, mats.kahgel);
      // دیوارهای محصور صحن حسینیه
      addBox(12, 18, s - 64, -s * 0.5 + 6, 9, 16, wallLvl);
      addBox(12, 18, s - 64, s * 0.5 - 6, 9, 16, wallLvl);
      addBox(s * 0.34, 18, 12, -s * 0.33, 9, s * 0.5 - 6, wallLvl);
      addBox(s * 0.34, 18, 12, s * 0.33, 9, s * 0.5 - 6, wallLvl);
      addPortal(46, 30, 18, 0, s * 0.5 - 6, mats.brickDark, mats.green);
      addBanner(-52, 0, 26, 32, mats.black);
      addBanner(52, 0, 26, 32, mats.green);
      addShoeRack(-28, s * 0.5 + 4); addShoeRack(28, s * 0.5 + 4);
      if (lvl === 3) addFinial(0, h + 30, -48);
    }

    else if (type === "saqakhaneh") {
      // سقاخانه فیروزه‌ای یکپارچه
      const h = 24 + lvl * 4;
      addCyl(14, 16, h, 8, 0, h * 0.5, 0, mats.turquoise);
      addBox(12, 14, 8, 0, 9, 11, mats.voidArch, false);
      addCyl(5.5, 6.5, 5.2, 8, 0, 2.6, 13, mats.gold, false);
      addCyl(4.4, 4.4, 1.5, 8, 0, 5.4, 13, mats.water, false);
      addDome(14, 0, h, 0, lvl >= 2 ? mats.gold : mats.turquoise);
      if (lvl === 3) addFinial(0, h + 14, 0);
    }

    else if (type === "coop") {
      // مرغداری سنتی-مدرن بسته (۲×۳) کاملاً بی‌نقص از هر ۴ طرف با سقف شیروانی، هواکش، سیلو دانه و در و پنجره
      const h = 19 + lvl * 3;
      addBox(60, h, 90, 0, 2.2 + h * 0.5, 0, wallLvl);
      // سقف شیروانی کامل دوطرفه بسته از جلو و عقب (جلوگیری کامل از نامرئی شدن پشت بنا)
      const roofL = addBox(34, 2.6, 94, -15, 2.2 + h + 6.2, 0, lvl >= 2 ? mats.brickDark : mats.woodLight);
      roofL.rotation.z = 0.36;
      const roofR = addBox(34, 2.6, 94, 15, 2.2 + h + 6.2, 0, lvl >= 2 ? mats.brickDark : mats.woodLight);
      roofR.rotation.z = -0.36;
      // مثلثی‌های بسته جلو و عقب زیر شیروانی
      addBox(58, 9, 4, 0, 2.2 + h + 4, 43, wallLvl);
      addBox(58, 9, 4, 0, 2.2 + h + 4, -43, wallLvl);
      // هواکش‌های سقفی مرغداری
      [-24, 0, 24].forEach(vz => {
        addBox(8, 5, 8, 0, 2.2 + h + 13.5, vz, mats.stoneDark);
        addBox(10, 1.8, 10, 0, 2.2 + h + 16.5, vz, trimLvl, false);
      });
      // در چوبی قاب‌دار جلو + پنجره‌های تهویه دو طرف (شرق و غرب)
      addBox(18, 15, 3, 0, 2.2 + 7.5, 45.5, mats.brickDark, false);
      addBox(14, 13, 3.6, 0, 2.2 + 6.8, 45.8, mats.wood, false);
      [-26, 0, 26].forEach(wz => {
        addBox(2.5, 6, 12, -30.5, 2.2 + 12, wz, mats.win, false);
        addBox(2.5, 6, 12, 30.5, 2.2 + 12, wz, mats.win, false);
      });
      // سیلو دانه و آبخوری کنار ساختمان در سطح ۲ و ۳
      if (lvl >= 2) {
        addCyl(7, 7, 22, 10, 24, 2.2 + 11, -36, mats.stone);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(7.6, 6, 10), trimLvl);
        cone.position.set(24, 2.2 + 25, -36); body.add(cone);
      }
      if (lvl === 3) addLantern(-14, 48);
    }

    /* ---------- ۱۵ سازه جدید با معماری اصیل ایرانی و ۳ سطح ظاهری ---------- */
    else if (type === "woodcutter") {
      // کلبه هیزم‌شکن جنگلی (فقط در جنگل جنوب رودخانه)
      const h = 20 + lvl * 3;
      addBox(62, h, 56, -12, h * 0.5, -14, mats.wood);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(48, 18, 4), lvl >= 2 ? mats.brickDark : mats.woodLight);
      roof.rotation.y = Math.PI * 0.25; roof.position.set(-12, h + 9, -14); body.add(roof);
      addCyl(4, 5, h + 16, 6, 12, (h + 16) * 0.5, -24, mats.stoneDark);
      addBox(14, 13, 3, -12, 6.5, 14.5, mats.voidArch, false);
      // الوارهای بریده‌شده و کنده هیزم‌شکنی
      for (let i = 0; i < 4; i++) {
        const log = addCyl(3.2, 3.4, 28, 7, 32, 3.2 + (i > 1 ? 5.2 : 0), -10 + (i % 2) * 8, mats.woodLight);
        log.rotation.z = Math.PI * 0.5;
      }
      addCyl(5.5, 6.2, 6.5, 8, 26, 3.25, 24, mats.woodLight);
      addBox(1.2, 9, 4, 26, 8.5, 24, mats.iron);
      if (lvl === 3) addBanner(-12, h + 17, -14, 14, mats.green);
    }

    else if (type === "fishery") {
      // کلبه صیادی ساحلی (فقط روی خشکی کنار رودخانه)
      const h = 19 + lvl * 3;
      addBox(66, h, 54, -10, h * 0.5, -16, lvl >= 2 ? mats.brick : mats.woodLight);
      addVault(24, 68, -10, h, -16, mats.straw);
      addBox(14, 13, 3, -10, 6.5, 11.5, mats.voidArch, false);
      // قایق چوبی صیادی روی ساحل + رخت‌آویز خشک کردن ماهی و تور
      const boat = new THREE.Mesh(new THREE.CylinderGeometry(8, 5, 36, 6, 1, false, 0, Math.PI), mats.wood);
      boat.rotation.z = Math.PI * 0.5; boat.rotation.x = Math.PI; boat.position.set(14, 5, 30); body.add(boat);
      [-36, -12].forEach(px => addCyl(0.9, 1.1, 16, 6, px, 8, 30, mats.wood));
      addBox(28, 1.2, 1.2, -24, 15, 30, mats.woodLight);
      addBox(24, 7, 0.8, -24, 11, 30, mats.sack, false);
      if (lvl >= 2) addLantern(34, 16);
      if (lvl === 3) addBanner(-10, h + 16, -16, 14, mats.turquoise);
    }

    else if (type === "brickworks") {
      // کارگاه خشت‌مالی و کوره آجرپزی
      const h = 22 + lvl * 4;
      addCyl(26, 32, h, 12, -16, h * 0.5, -16, mats.brickDark);
      addDome(26, -16, h, -16, mats.brick);
      addCyl(6, 9, h + 26, 8, 26, (h + 26) * 0.5, -24, mats.brickDark);
      addBox(14, 12, 8, -16, 6, 12, mats.fire, false);
      // ردیف‌های خشت خام و آجر پخته
      for (let r = 0; r < 3; r++) {
        addBox(24, 4.5, 9, 22, 2.25 + r * 4.5, 22, r % 2 === 0 ? mats.brick : mats.kahgel);
        addBox(22, 3.0, 10, -24, 1.5, 28 + r * 8, mats.kahgelDark);
      }
      if (lvl === 3) addFinial(-16, h + 26, -16);
    }

    else if (type === "stone_quarry") {
      // معدن سنگ (۴×۴ — فقط در اولین ردیف چسبیده به کوه)
      addBox(132, 28, 44, 0, 14, -42, mats.stoneDark);
      addBox(118, 18, 36, -6, 9, -8, mats.stone);
      addBox(96, 10, 32, 8, 5, 22, mats.stoneDark);
      // جرثقیل استخراج سنگ و بلوک‌های برش‌خورده
      addCyl(2.2, 2.6, 44, 7, 36, 22, 16, mats.wood);
      const arm = addBox(36, 2.4, 2.4, 22, 41, 16, mats.woodLight); arm.rotation.z = 0.25;
      addCyl(0.5, 0.5, 20, 5, 6, 32, 16, mats.iron, false);
      addBox(12, 10, 12, 6, 20, 16, mats.stone);
      // بلوک‌های سنگ تراش‌خورده آماده حمل
      [[-42, 44], [-24, 46], [42, 44]].forEach(([bx, bz]) => addBox(14, 9, 12, bx, 4.5, bz, mats.stone));
      if (lvl >= 2) addBox(38, 16, 26, -42, 8, 22, mats.brickDark);
      if (lvl === 3) addBanner(36, 44, 16, 16, mats.amberFlag || mats.gold);
    }

    else if (type === "tileworks") {
      // کارگاه کاشی‌پزی (کاشی ساده و کاشی فیروزه‌ای ممتاز)
      const h = 22 + lvl * 4;
      addBox(88, h, 82, 0, h * 0.5, -4, wallLvl);
      addDome(24, 0, h, -4, mats.turquoise);
      addCyl(4.5, 6.5, h + 16, 8, 28, (h + 16) * 0.5, -24, mats.brickDark);
      addPortal(30, 19, 12, 0, 40, mats.cobalt, mats.turquoise);
      // میزهای لعاب‌کاری با کاشی‌های ساده و فیروزه‌ای
      addBox(24, 5, 12, -28, 2.5, 42, mats.wood);
      addBox(20, 1.4, 9, -28, 5.7, 42, mats.turquoise, false);
      addBox(24, 5, 12, 28, 2.5, 42, mats.wood);
      addBox(20, 1.4, 9, 28, 5.7, 42, mats.cobalt, false);
      if (lvl === 3) addFinial(0, h + 24, -4);
    }

    else if (type === "weaving_workshop") {
      // کارگاه بافندگی سنتی
      const h = 21 + lvl * 4;
      addBox(92, h, 84, 0, h * 0.5, -4, wallLvl);
      addVault(24, 92, 0, h, -4, mats.kahgelDark);
      addPortal(30, 19, 12, 0, 41, mats.brickDark, trimLvl);
      [-30, 30].forEach(wx => addBox(12, 10, 2.4, wx, 12, 38.5, mats.win, false));
      // رگال‌های پارچه بافته‌شده رنگارنگ
      [-32, 32].forEach((rx, idx) => {
        addBox(20, 13, 2, rx, 6.5, 45, mats.wood);
        addBox(16, 10, 2.6, rx, 7.2, 45, idx === 0 ? mats.red : mats.turquoise, false);
      });
      if (lvl === 3) addDome(15, 0, h + 12, -4, mats.turquoise);
    }

    else if (type === "silk_farm") {
      // تلمبار (کارگاه سنتی پرورش کرم ابریشم و تولید پیله)
      const h = 24 + lvl * 4;
      // پایه‌های چوبی تلمبار + بدنه چوبی مشبک و سقف شیروانی بلند
      [[-36, -34], [36, -34], [-36, 34], [36, 34]].forEach(([px, pz]) => addCyl(2.2, 2.6, 12, 6, px, 6, pz, mats.wood));
      addBox(86, h, 78, 0, 10 + h * 0.5, 0, mats.woodLight);
      const gable = new THREE.Mesh(new THREE.ConeGeometry(68, 20, 4), lvl >= 2 ? mats.brick : mats.straw);
      gable.rotation.y = Math.PI * 0.25; gable.position.set(0, 10 + h + 10, 0); body.add(gable);
      // سبدهای برگ توت سبز و پیله‌های سفید ابریشم
      addBox(22, 6, 12, -22, 3, 42, mats.leaf);
      addBox(22, 6, 12, 22, 3, 42, mats.white);
      if (lvl === 3) addFinial(0, 10 + h + 20, 0);
    }

    else if (type === "silk_reeling") {
      // کارگاه ابریشم‌کشی با چرخ‌های چرخان نخ‌ریسی
      const h = 22 + lvl * 4;
      addBox(92, h, 82, 0, h * 0.5, -6, wallLvl);
      addDome(22, -16, h, -6, mats.kahgel);
      addDome(22, 16, h, -6, mats.kahgelDark);
      addPortal(28, 19, 10, 0, 38, mats.brickDark, trimLvl);
      // چرخ ابریشم‌کشی متحرک در جلوی کارگاه
      const reel = new THREE.Group();
      reel.position.set(28, 12, 42);
      const rRing = new THREE.Mesh(new THREE.TorusGeometry(8, 0.9, 6, 14), mats.wood);
      reel.add(rRing);
      for (let i = 0; i < 6; i++) {
        const s = new THREE.Mesh(new THREE.BoxGeometry(15, 0.9, 0.9), mats.white);
        s.rotation.z = (i / 6) * Math.PI; reel.add(s);
      }
      body.add(reel); root.userData.spinZ = reel;
      addCyl(6, 7, 6, 10, -28, 3, 42, mats.copper);
    }

    else if (type === "dyehouse") {
      // رنگرزخانه سنتی با خم‌های رنگ و کلاف‌های رنگی آویزان
      const h = 22 + lvl * 4;
      addBox(92, h, 72, 0, h * 0.5, -14, wallLvl);
      addVault(24, 92, 0, h, -14, mats.brickDark);
      addPortal(26, 18, 10, 0, 26, mats.brickDark, trimLvl);
      // ۴ خم رنگرزی پررنگ (نیلی، روناس، زعفرانی، فیروزه‌ای)
      [[-34, mats.cobalt], [-12, mats.red], [12, mats.saffron], [34, mats.turquoise]].forEach(([vx, col]) => {
        addCyl(7.5, 8.2, 6.5, 10, vx, 3.25, 38, mats.stoneDark);
        addCyl(6.2, 6.2, 1.5, 10, vx, 6.6, 38, col, false);
        // کلاف نخ رنگی روی داربست بالا
        addBox(12, 10, 2.2, vx, 18, 46, col, false);
      });
      addBox(86, 1.6, 1.6, 0, 23.5, 46, mats.wood);
      addCyl(1.1, 1.3, 24, 6, -42, 12, 46, mats.wood);
      addCyl(1.1, 1.3, 24, 6, 42, 12, 46, mats.wood);
    }

    else if (type === "rosewater_workshop") {
      // کارگاه گلاب‌گیری کاشان با دیگ‌های مسی و سبدهای گل محمدی
      const h = 22 + lvl * 4;
      addBox(90, h, 82, 0, h * 0.5, -4, wallLvl);
      addDome(26, 0, h, -4, mats.kahgel);
      addPortal(30, 19, 10, 0, 40, mats.brickDark, mats.rose);
      // دیگ مسی گلاب‌گیری و سبدهای گل محمدی
      [-30, 30].forEach(dx => {
        addCyl(7.5, 8.5, 9, 10, dx, 4.5, 42, mats.copper);
        addDome(7.2, dx, 9, 42, mats.copper);
        const roseBasket = new THREE.Mesh(new THREE.SphereGeometry(5.5, 7, 6), mats.rose);
        roseBasket.scale.set(1.2, 0.65, 1.2); roseBasket.position.set(dx * 0.55, 3.2, 47); body.add(roseBasket);
      });
      if (lvl === 3) addFinial(0, h + 26, -4);
    }

    else if (type === "carpet_workshop") {
      // کارگاه قالی‌بافی (۴×۳) با ۳ گنبد و قالی‌های دستباف آویزان
      const h = 23 + lvl * 4;
      addBox(136, h, 88, 0, h * 0.5, -4, wallLvl);
      [-40, 0, 40].forEach(dx => addDome(20, dx, h, -4, (lvl === 3 && dx === 0) ? mats.turquoise : mats.kahgel));
      addPortal(34, h + 4, 12, 0, 44, mats.brickDark, trimLvl);
      // قالی‌های دستباف نفیس روی داربست نمایش
      [-44, 44].forEach((cx, idx) => {
        addBox(26, 17, 2.2, cx, 11, 43, idx === 0 ? mats.red : mats.cobalt, false);
        addBox(18, 11, 2.6, cx, 11, 43, mats.gold, false);
      });
      if (lvl === 3) addFinial(0, h + 20, -4);
    }

    else if (type === "handicrafts_workshop") {
      // کارگاه صنایع دستی (میناکاری و خاتم)
      const h = 22 + lvl * 4;
      addBox(92, h, 86, 0, h * 0.5, -2, wallLvl);
      addBox(96, 2.8, 90, 0, h + 1.4, -2, mats.turquoise, false);
      addDome(24, 0, h + 2, -2, mats.kahgel);
      addPortal(32, h + 5, 12, 0, 44, mats.cobalt, mats.gold);
      addAmphora(-30, 0, 45, mats.turquoise, 1.4);
      addAmphora(30, 0, 45, mats.cobalt, 1.4);
      if (lvl === 3) addFinial(0, h + 26, -2);
    }

    else if (type === "souvenir_workshop") {
      // کارگاه سوغات محلی (سوهان، گز، قطاب و شیرینی‌های سنتی بر اساس استان)
      const h = 21 + lvl * 4;
      addBox(92, h, 84, 0, h * 0.5, -4, wallLvl);
      addDome(23, 0, h, -4, mats.kahgel);
      addPortal(34, 20, 12, 0, 42, mats.brickDark, mats.gold);
      // سایه‌بان رنگارنگ قنادی سنتی و سینی‌های مسی شیرینی و سوغات
      addBox(86, 2.2, 14, 0, 18, 45, mats.red, false);
      [-28, 28].forEach(sx => {
        addBox(20, 5.5, 10, sx, 2.75, 45, mats.woodLight);
        addCyl(5.5, 5.5, 1.4, 10, sx, 6.2, 45, mats.gold, false);
      });
      if (lvl >= 2) { addLantern(-40, 48); addLantern(40, 48); }
    }

    else if (type === "coppersmith") {
      // کارگاه مسگری با کوره و ظروف مسی درخشان
      const h = 21 + lvl * 4;
      addBox(92, h, 84, 0, h * 0.5, -4, wallLvl);
      addVault(24, 92, 0, h, -4, mats.brickDark);
      addCyl(4.2, 5.8, h + 16, 8, 28, (h + 16) * 0.5, -24, mats.brickDark);
      addPortal(32, 19, 10, 0, 41, mats.brickDark, mats.copper);
      addBox(10, 6, 8, -10, 3.5, 39, mats.fire, false);
      // دیگ‌ها و ابریق‌های مسی درخشان
      addAmphora(-30, 0, 44, mats.copper, 1.45);
      addAmphora(28, 0, 44, mats.copper, 1.35);
      addCyl(7.0, 6.2, 5.5, 10, 12, 2.75, 46, mats.copper);
      if (lvl === 3) addDome(16, 0, h + 12, -4, mats.copper);
    }

    else if (type === "pottery") {
      // کارگاه سفالگری (سبک لالجین با کوره، چرخ سفالگری چرخان و خمره‌ها)
      const h = 21 + lvl * 4;
      addBox(90, h, 82, 0, h * 0.5, -4, wallLvl);
      addDome(24, 0, h, -4, mats.terracotta);
      addPortal(30, 18, 10, 0, 40, mats.brickDark, trimLvl);
      // چرخ سفالگری چرخان
      const wheel = new THREE.Group();
      wheel.position.set(28, 6, 44);
      wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 1.4, 12), mats.stone));
      const clayPot = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 5.5, 10), mats.terracotta);
      clayPot.position.y = 3.4; wheel.add(clayPot);
      body.add(wheel); root.userData.spinY = wheel;
      // خمره‌ها و کوزه‌های سفالی و لعاب‌دار
      addAmphora(-32, 0, 42, mats.terracotta, 1.6);
      addAmphora(-20, 0, 46, mats.turquoise, 1.25);
      addAmphora(14, 0, 46, mats.terracotta, 1.3);
      if (lvl === 3) addFinial(0, h + 24, -4);
    }

    /* ---------- دیوار بزرگ خشتی (ارتفاع ۴ مربع)، برج دیده‌بانی (ارتفاع ۷ مربع) و دروازه گنبدی با سردر باز (ارتفاع ۶ مربع) ---------- */
    else if (type === "city_wall") {
      // دیوار بزرگ خشتی (۲×۲، ارتفاع ۴ مربع = ۱۴۴) — بدون هیچ هم‌پوشانی لبه‌ای (رفع کامل پرپر زدن / Z-Fighting)
      const s = 71.8, h = 4 * GRID_SIZE; // 144
      addBox(s, h - 20, s - 6, 0, 18 + (h - 20) * 0.5, 0, mats.kahgel);
      addBox(s, 18, s - 2, 0, 9, 0, mats.kahgelDark, false);
      addBox(s, 4, s - 4, 0, h - 2, 0, mats.kahgelDark, false);
      // تیرهای چوبی مهاربند خشت بدون هم‌پوشانی با دیوار کناری
      [h * 0.35, h * 0.68].forEach(ty => {
        addBox(s - 0.6, 2.6, s - 1, 0, ty, 0, mats.wood, false);
      });
      // طاق‌نماهای برجسته روی نمای جلو و عقب
      [-18, 18].forEach(nx => {
        addBox(14, 34, 2.4, nx, h * 0.48, (s - 6) * 0.5 + 1.25, mats.kahgelDark, false);
        addBox(14, 34, 2.4, nx, h * 0.48, -(s - 6) * 0.5 - 1.25, mats.kahgelDark, false);
      });
      // کنگره‌های خشتی دو لبه دیوار
      [-24, 0, 24].forEach(cx => {
        addBox(14, 12, 6.5, cx, h + 6.1, (s - 6) * 0.5 - 3.2, mats.kahgel);
        addBox(14, 12, 6.5, cx, h + 6.1, -(s - 6) * 0.5 + 3.2, mats.kahgel);
      });
    }

    else if (type === "watchtower") {
      // برج دیده‌بانی خشتی مرتفع (۲×۲، ارتفاع دقیق ۷ مربع = ۲۵۲ واحد) همراه با نگهبان روی برج
      const h = 7 * GRID_SIZE; // 252
      addCyl(30, 40, h, 10, 0, h * 0.5, 0, mats.kahgel);
      addCyl(42, 44, 22, 10, 0, 11, 0, mats.kahgelDark, false);
      addCyl(36, 31, 10, 10, 0, h - 5, 0, mats.kahgelDark);
      // تیرهای چوبی و روزنه‌های دیده‌بانی
      [h * 0.32, h * 0.64].forEach(ty => {
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(35, 35, 3, 10), mats.wood);
        beam.position.set(0, ty, 0); body.add(beam);
      });
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        addBox(10, 13, 6, Math.cos(ang) * 32, h + 6.5, Math.sin(ang) * 32, mats.kahgel).rotation.y = -ang;
        addBox(4, 16, 4, Math.cos(ang) * 33, h * 0.78, Math.sin(ang) * 33, mats.voidArch, false).rotation.y = -ang;
      }
      if (!isPreview && window.ABADINO_CITIZENS?.builders?.createDetailedHuman) {
        const g = window.ABADINO_CITIZENS.builders.createDetailedHuman(THREE, "guard");
        if (g?.mesh) { g.mesh.position.set(0, h + 1, 0); body.add(g.mesh); }
      }
    }

    else if (type === "city_gate") {
      // دروازه بزرگ گنبدی خشتی (۱۴×۲):
      // - ارتفاع دیوارهای طرفین: ۴ مربع (۱۴۴)
      // - ارتفاع سردر و دروازه: ۶ مربع (۲۱۶) با سردر باز و گنبد خشتی مرتفع
      // - دو لت در چوبی-آهن‌کوب: عرض کل ۴ مربع (۱۴۴ واحد)
      // - دو برج دیده‌بانی طرفین: ارتفاع ۷ مربع (۲۵۲) با نگهبان روی هر برج
      const wallH = 4 * GRID_SIZE;   // 144
      const gateH = 6 * GRID_SIZE;   // 216
      const towerH = 7 * GRID_SIZE;  // 252
      const d = 72;                  // 2 tiles deep

      // ۱. پایه‌های طرفین دهانه باز و قوس بزرگ سردر (سردر کاملاً باز برای عبور کاروان‌ها)
      [-90, 90].forEach(px => {
        addBox(36, gateH, d, px, gateH * 0.5, 0, mats.kahgel);
        addBox(40, 20, d + 4, px, 10, 0, mats.kahgelDark, false);
      });
      // طاق و پل بالای سردر (باز بودن دهانه مرکزی به عرض ۴ مربع = ۱۴۴ واحد)
      addBox(216, 44, d, 0, gateH - 22, 0, mats.kahgel);
      addBox(222, 6, d + 6, 0, gateH + 3, 0, mats.kahgelDark, false);
      // گنبد خشتی باشکوه روی سردر دروازه (حالت گنبدی)
      addCyl(46, 52, 18, 14, 0, gateH + 12, 0, mats.kahgelDark);
      addDome(46, 0, gateH + 20, 0, mats.kahgel);
      addFinial(0, gateH + 64, 0);

      // کنگره‌های خشتی روی سردر دروازه
      for (let cx = -96; cx <= 96; cx += 24) {
        addBox(12, 11, 6, cx, gateH + 10, d * 0.5 - 3, mats.kahgel);
        addBox(12, 11, 6, cx, gateH + 10, -d * 0.5 + 3, mats.kahgel);
      }

      // دو لت در چوبی-آهن‌کوب به عرض کل ۴ مربع (هر لت ۲ مربع = ۷۲ واحد) در حالت نیمه‌باز باشکوه
      const leafW = 70, leafH = gateH - 52;
      const leftLeaf = addBox(leafW, leafH, 6, -54, leafH * 0.5, 28, mats.wood);
      leftLeaf.rotation.y = 0.65;
      const rightLeaf = addBox(leafW, leafH, 6, 54, leafH * 0.5, 28, mats.wood);
      rightLeaf.rotation.y = -0.65;

      // ۲. دو برج دیده‌بانی خشتی بلندتر از سردر (ارتفاع ۷ مربع = ۲۵۲) همراه با نگهبان روی هر برج
      [-144, 144].forEach(tx => {
        addCyl(32, 42, towerH, 10, tx, towerH * 0.5, 0, mats.kahgel);
        addCyl(44, 46, 22, 10, tx, 11, 0, mats.kahgelDark, false);
        addCyl(38, 33, 10, 10, tx, towerH - 5, 0, mats.kahgelDark);
        [towerH * 0.35, towerH * 0.68].forEach(ty => {
          const beam = new THREE.Mesh(new THREE.CylinderGeometry(37, 37, 3, 10), mats.wood);
          beam.position.set(tx, ty, 0); body.add(beam);
        });
        for (let i = 0; i < 8; i++) {
          const ang = (i / 8) * Math.PI * 2;
          addBox(10, 13, 6, tx + Math.cos(ang) * 34, towerH + 6.5, Math.sin(ang) * 34, mats.kahgel).rotation.y = -ang;
        }
        if (!isPreview && window.ABADINO_CITIZENS?.builders?.createDetailedHuman) {
          const g = window.ABADINO_CITIZENS.builders.createDetailedHuman(THREE, "guard");
          if (g?.mesh) { g.mesh.position.set(tx, towerH + 1, 0); body.add(g.mesh); }
        }
      });

      // ۳. دو خانه دیوار آماده در هر طرف (ارتفاع ۴ مربع = ۱۴۴) برای اتصال بی‌تداخل به ادامه دیوار بزرگ
      [-216, 216].forEach(wx => {
        addBox(72, wallH, d, wx, wallH * 0.5, 0, mats.kahgel);
        addBox(72, 18, d + 4, wx, 9, 0, mats.kahgelDark, false);
        addBox(72, 4, d + 2, wx, wallH - 2, 0, mats.kahgelDark, false);
        [-22, 0, 22].forEach(cx => {
          addBox(13, 12, 7, wx + cx, wallH + 6, d * 0.5 - 3.5, mats.kahgel);
          addBox(13, 12, 7, wx + cx, wallH + 6, -d * 0.5 + 3.5, mats.kahgel);
        });
      });
    }

    else if (type === "decor_tree") {
      // درخت سرو و چنار ایرانی واقع‌گرایانه سه‌بعدی داخل باغچه سنگی هشت‌ضلعی
      addCyl(13.5, 14.8, 3.4, 8, 0, 1.7, 0, mats.stone, false);
      addCyl(11.2, 11.2, 3.6, 8, 0, 1.9, 0, mats.kahgelDark, false);
      // تنه طبیعی با ریشه‌های برجسته
      addCyl(1.5, 2.8, 12, 7, 0, 7.2, 0, mats.wood);
      [0, 2.1, 4.2].forEach(ang => {
        const b = addCyl(0.5, 0.9, 6.5, 5, Math.cos(ang) * 2.2, 12.2, Math.sin(ang) * 2.2, mats.wood);
        b.rotation.z = Math.cos(ang) * 0.55; b.rotation.x = Math.sin(ang) * 0.55;
      });
      // تاج چندلایه طبیعی (غیرمخروطی و غیرکودکانه)
      [
        [0, 17.5, 0, 7.2, 6.4, 7.2, mats.green],
        [-4.2, 15.8, 2.6, 4.8, 4.4, 4.8, mats.leaf],
        [4.0, 16.2, -2.4, 5.0, 4.6, 5.0, mats.leaf],
        [1.4, 21.2, 1.2, 4.6, 4.8, 4.6, mats.green],
        [-2.2, 19.8, -2.5, 4.2, 4.0, 4.2, mats.leaf]
      ].forEach(([cx, cy, cz, sx, sy, sz, col]) => {
        const f = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), col);
        f.scale.set(sx, sy, sz); f.position.set(cx, cy, cz);
        if (!isPreview) f.castShadow = true;
        body.add(f);
      });
    }

    else if (type === "decor_flowerbed") {
      // باغچه سنگی-آجری پلکانی با بوته‌های چندلایه و گل‌های ظریف ایرانی
      addBox(30, 3.2, 30, 0, 1.6, 0, mats.stone, false);
      addBox(26, 2.4, 26, 0, 3.6, 0, mats.kahgelDark, false);
      addBox(22, 1.6, 22, 0, 4.6, 0, mats.green, false);
      // بوته‌های شمشاد طبیعی در گوشه‌ها
      [[-7.5, -7.5], [7.5, -7.5], [-7.5, 7.5], [7.5, 7.5]].forEach(([bx, bz]) => {
        const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(3.8, 1), mats.leaf);
        bush.scale.set(1.1, 0.72, 1.1); bush.position.set(bx, 6.2, bz);
        if (!isPreview) bush.castShadow = true;
        body.add(bush);
      });
      // گل‌های رز و زعفرانی ظریف روی بوته‌ها (LOD)
      [[-7, -7, mats.rose], [7, -7, mats.saffron], [-7, 7, mats.saffron], [7, 7, mats.rose], [0, 0, mats.rose], [-3, 2, mats.white], [3, -2, mats.white]].forEach(([fx, fz, col]) => {
        const fl = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5, 0), col);
        fl.position.set(fx, 8.2, fz); lodDetail.add(fl);
      });
    }

    else if (type === "decor_bench") {
      // نیمکت سنتی چوب گردو و سنگ تراش‌خورده با دسته‌ها و تکیه‌گاه مشبک
      addBox(30, 2.0, 24, 0, 1.0, 0, mats.stone, false);
      // پایه‌های سنگی تراش‌خورده
      [-9.5, 9.5].forEach(lx => {
        addBox(2.6, 4.8, 7.5, lx, 4.2, 1.5, mats.stoneDark);
        addBox(2.0, 4.2, 7.8, lx, 8.4, 1.5, mats.wood); // دسته نیمکت
      });
      // تخته‌های نشیمن و تکیه‌گاه چوبی با فاصله طبیعی
      [-1.4, 1.4, 4.2].forEach(sz => addBox(23, 0.9, 2.2, 0, 6.6, sz, mats.woodLight));
      [9.4, 11.8].forEach(sy => addBox(23, 1.6, 1.1, 0, sy, -2.2, mats.wood));
      [-7, 0, 7].forEach(px => addBox(1.2, 6.2, 1.2, px, 9.6, -2.3, mats.wood, false));
    }

    else if (type === "decor_fountain") {
      // حوض هشت‌ضلعی سنگی دوطبقه با کاسه فواره تراش‌خورده و آب متحرک
      addCyl(15.2, 16.4, 3.8, 8, 0, 1.9, 0, mats.stone, false);
      const watMat = eng()?.getSharedPoolWaterMaterial ? eng().getSharedPoolWaterMaterial(THREE) : mats.water;
      addCyl(13.0, 13.0, 2.4, 8, 0, 2.8, 0, watMat, false);
      // پایه سنگی مرکزی و کاسه بالایی
      addCyl(2.4, 3.6, 7.2, 8, 0, 5.8, 0, mats.stoneDark);
      addCyl(6.2, 2.8, 2.4, 8, 0, 9.8, 0, mats.stone);
      addCyl(5.2, 5.2, 1.2, 8, 0, 10.6, 0, watMat, false);
      const jet = new THREE.Mesh(new THREE.ConeGeometry(2.2, 8.5, 8), watMat);
      jet.position.set(0, 15.2, 0); lodDetail.add(jet);
      root.userData.spinY = jet;
    }

    else if (type === "decor_lamp") {
      // چراغ‌پایه فلزی و برنجی اصیل ایرانی روی سکو و پایه سنگی
      addCyl(5.2, 6.4, 3.6, 8, 0, 1.8, 0, mats.stone, false);
      addCyl(3.0, 4.2, 4.5, 8, 0, 5.6, 0, mats.stoneDark);
      addCyl(1.1, 1.6, 17, 8, 0, 16.0, 0, mats.iron);
      // سرچراغ شش‌ضلعی با قاب فلزی، شیشه نورانی و کلاهک برنجی
      addCyl(4.4, 3.0, 6.4, 6, 0, 27.2, 0, mats.glow, false);
      addCyl(0.8, 5.4, 3.4, 6, 0, 32.0, 0, mats.iron);
      addCyl(0.5, 0.7, 2.4, 6, 0, 34.4, 0, mats.gold, false);
    }


    // جزئیات خشتی پیشرفته در ارتقا (سبک Stylized Realism تمام‌خشتی + LOD)
    if (baseSizes[type] && !["livestock_pen", "saqakhaneh", "stone_quarry"].includes(type)) {
      const [bw, bd] = baseSizes[type];
      const topH = 22 + lvl * 4;
      addButtresses(bw * 0.86, bd * 0.80, topH * 0.85, -2);
      // پله ورودی سنگی و تیرک‌های چوبی مهار خشت
      addBox(28, 2.2, 8, 0, 2.4, bd * 0.48, mats.stoneDark, false);
      if (lvl >= 2) {
        addAdobeParapet(bw * 0.84, bd * 0.78, topH + 1.5, -2);
        addWindowRow([-bw * 0.28, bw * 0.28], 13, bd * 0.40, 8, 8);
      }
      if (lvl === 3) {
        // طبقه دوم / بادگیرک خشتی اصیل با کنگره در سطح ۳
        addBox(bw * 0.36, 12, bd * 0.32, 0, topH + 7, -4, mats.kahgel);
        addAdobeParapet(bw * 0.36, bd * 0.32, topH + 13, -4);
        addWindowRow([0], topH + 7, -4 + bd * 0.16, 10, 7);
      }
    }

    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  function updateAnimations(dt, nowSec, placedMeshes) {
    if (!Array.isArray(placedMeshes)) return;
    for (let i = 0; i < placedMeshes.length; i++) {
      const m = placedMeshes[i];
      if (!m || !m.userData) continue;

      if (m.userData.spinY) m.userData.spinY.rotation.y += dt * 1.9;
      if (m.userData.spinX) m.userData.spinX.rotation.x += dt * 1.5;
      if (m.userData.spinZ) m.userData.spinZ.rotation.z += dt * 2.2;

      if (Array.isArray(m.userData.penAnimals)) {
        for (const a of m.userData.penAnimals) {
          const t = nowSec * 1.15 + a.phase;
          const nx = a.baseX + Math.sin(t * 0.55) * 6.0;
          const nz = a.baseZ + Math.cos(t * 0.45) * 5.0;
          const dx = nx - a.mesh.position.x, dz = nz - a.mesh.position.z;
          a.mesh.position.x = nx;
          a.mesh.position.z = nz;
          if (Math.hypot(dx, dz) > 0.002) a.mesh.rotation.y = Math.atan2(dx, dz);
          if (a.neck) a.neck.rotation.x = Math.sin(t * 0.9) * 0.16;
          if (a.head) a.head.rotation.y = Math.cos(t * 0.7) * 0.18;
          if (a.tail) a.tail.rotation.z = Math.sin(t * 1.8) * 0.22;
          if (Array.isArray(a.legs)) {
            for (const lg of a.legs) lg.pivot.rotation.x = Math.sin(t * 3.4 + lg.phase) * 0.26;
          }
        }
      }
    }
  }

  return {
    hasType: (t) => TYPES.has(t),
    createWoodenBridgeSegmentMesh,
    createBuildingMesh,
    updateAnimations
  };
})();
