/* =========================================================
   آبادینو | ماژول سازه‌های پیشرفته، حکومتی، کارگاهی و تفریحی (village-structures-ext3.js)
   - معماری اصیل خشتی و کاه‌گلی در هر ۳ سطح ارتقا (بدون آبی یا چوبی شدن در ارتقا)
   - ۳۳ سازه جدید: کبابی با دود و منقل، یخچال خشتی واقعی، مسجد محله، دارالشفا، داروخانه، کتابخانه،
     رصدخانه، دکان، تیمچه، ضرابخانه، خزانه‌خانه، دیوان‌خانه، محکمه، دفتر مالیات، پست‌خانه، مهمان‌سرای حکومتی،
     گورستان، غسال‌خانه، ۹ کارگاه سنتی جدید، وحش سلطنتی با حیوانات وحشی، میدان اسب‌دوانی با مسابقه زنده،
     باغ ایرانی، باغ تفرج، میدان کشتی و نقال‌خانه.
   ========================================================= */

window.ABADINO_STRUCTURES_EXT3 = (() => {
  const GRID_SIZE = 36;
  const TYPES = new Set([
    "kababi", "yakhchal", "small_mosque", "darolshafa", "pharmacy", "library", "observatory",
    "dokan", "timcheh", "mint", "treasury_house", "divan_house", "court_house", "tax_office",
    "post_office", "gov_guesthouse", "cemetery", "ghassalkhaneh",
    "felt_workshop", "woodturning", "saddlery", "basketry", "tannery",
    "soap_workshop", "candle_workshop", "lime_kiln", "harness_workshop",
    "royal_menagerie", "persian_garden", "pleasure_garden", "wrestling_arena",
    "horse_racing", "naqqalkhaneh"
  ]);

  const BASE_SIZES = {
    kababi: [104, 104], yakhchal: [176, 176], small_mosque: [176, 176],
    darolshafa: [176, 176], pharmacy: [104, 104], library: [140, 140], observatory: [140, 140],
    dokan: [70, 70], timcheh: [176, 176], mint: [140, 140], treasury_house: [140, 140],
    divan_house: [140, 140], court_house: [140, 140], tax_office: [104, 104],
    post_office: [104, 104], gov_guesthouse: [176, 140], cemetery: [140, 140], ghassalkhaneh: [104, 104],
    felt_workshop: [104, 104], woodturning: [104, 104], saddlery: [104, 104], basketry: [104, 104],
    tannery: [104, 104], soap_workshop: [104, 104], candle_workshop: [104, 104],
    lime_kiln: [104, 104], harness_workshop: [104, 104],
    royal_menagerie: [212, 212], persian_garden: [212, 212], pleasure_garden: [176, 176],
    wrestling_arena: [176, 176], horse_racing: [284, 212], naqqalkhaneh: [140, 140]
  };

  function eng() { return window.ABADINO_VILLAGE_ENGINE || null; }

  function createWildAnimal(THREE, kind, mats) {
    const g = new THREE.Group();
    if (kind === "lion") {
      const body = new THREE.Mesh(new THREE.BoxGeometry(10, 6.2, 16), mats.saffron);
      body.position.y = 7.2; g.add(body);
      const mane = new THREE.Mesh(new THREE.DodecahedronGeometry(5.2, 0), mats.wood);
      mane.position.set(0, 9.2, 7.6); g.add(mane);
      const head = new THREE.Mesh(new THREE.BoxGeometry(4.8, 4.4, 5.2), mats.saffron);
      head.position.set(0, 9.0, 9.8); g.add(head);
      [[-3.2, 5.2], [3.2, 5.2], [-3.2, -5.2], [3.2, -5.2]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 0.9, 6.2, 6), mats.saffron);
        leg.position.set(lx, 3.1, lz); g.add(leg);
      });
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.3, 9, 5), mats.wood);
      tail.position.set(0, 7.5, -10); tail.rotation.x = 0.7; g.add(tail);
    } else if (kind === "gazelle") {
      const body = new THREE.Mesh(new THREE.BoxGeometry(6.5, 5.0, 12.5), mats.kahgelDark);
      body.position.y = 7.6; g.add(body);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.8, 7.5, 6), mats.kahgelDark);
      neck.position.set(0, 11.4, 5.5); neck.rotation.x = 0.35; g.add(neck);
      const head = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.5, 4.5), mats.kahgel);
      head.position.set(0, 14.5, 7.2); g.add(head);
      [-0.9, 0.9].forEach(hx => {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.35, 4.5, 5), mats.stoneDark);
        horn.position.set(hx, 17.2, 6.4); horn.rotation.x = -0.35; g.add(horn);
      });
      [[-2.2, 4.2], [2.2, 4.2], [-2.2, -4.2], [2.2, -4.2]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.5, 7.4, 5), mats.kahgelDark);
        leg.position.set(lx, 3.7, lz); g.add(leg);
      });
    } else {
      // طاووس سلطنتی
      const body = new THREE.Mesh(new THREE.SphereGeometry(3.2, 8, 6), mats.cobalt);
      body.position.y = 4.6; g.add(body);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.0, 4.5, 6), mats.cobalt);
      neck.position.set(0, 7.4, 2.2); g.add(neck);
      const fan = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 1.2, 0.8, 10, 1, false, 0, Math.PI), mats.green);
      fan.rotation.x = Math.PI * 0.42; fan.position.set(0, 8.2, -3.5); g.add(fan);
    }
    return g;
  }

  function createHelpers(THREE, body, isPreview, previewMats) {
    const e = eng();
    const opacity = isPreview ? 0.74 : 1.0, transparent = isPreview;
    const mkMat = (color, opts = {}) => {
      const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.88, metalness: 0.04, transparent, opacity, side: THREE.DoubleSide }, opts));
      if (isPreview) previewMats.push(m);
      return m;
    };
    const kahgelTex = e?.getKahgelTexture ? e.getKahgelTexture(THREE) : null;
    const kahgelDarkTex = e?.getKahgelDarkTexture ? e.getKahgelDarkTexture(THREE) : null;
    const stoneTex = e?.getDressedStoneTexture ? e.getDressedStoneTexture(THREE) : null;
    const winTex = e?.getLatticeWindowTexture ? e.getLatticeWindowTexture(THREE) : null;

    const mats = {
      kahgel: mkMat(0xe0bc86, kahgelTex ? { map: kahgelTex } : {}),
      kahgelDark: mkMat(0xbc935c, kahgelDarkTex ? { map: kahgelDarkTex } : {}),
      stone: mkMat(0xc5bdb0, stoneTex ? { map: stoneTex } : {}),
      stoneDark: mkMat(0x746c62, stoneTex ? { map: stoneTex } : {}),
      wood: mkMat(0x523016, { roughness: 0.84 }),
      woodLight: mkMat(0x8c5a30, { roughness: 0.84 }),
      voidArch: mkMat(0x18100a, { roughness: 0.98 }),
      water: e?.getSharedPoolWaterMaterial && !isPreview ? e.getSharedPoolWaterMaterial(THREE) : mkMat(0x38bdf8, { roughness: 0.16, metalness: 0.2 }),
      gold: mkMat(0xfacc15, { roughness: 0.24, metalness: 0.75 }),
      copper: mkMat(0xd97706, { roughness: 0.28, metalness: 0.72 }),
      iron: mkMat(0x27303f, { roughness: 0.42, metalness: 0.74 }),
      win: mkMat(0xffffff, winTex ? { map: winTex } : { color: 0xb48a3c }),
      glow: mkMat(0xffe082, { emissive: 0xffb300, emissiveIntensity: 0.8 }),
      fire: mkMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 0.95 }),
      smoke: mkMat(0xd6d3d1, { transparent: true, opacity: isPreview ? 0.25 : 0.52, roughness: 1.0 }),
      red: mkMat(0xa82525),
      rose: mkMat(0xf43f5e),
      saffron: mkMat(0xd97706),
      green: mkMat(0x15803d),
      leaf: mkMat(0x3f7d32),
      cobalt: mkMat(0x1d4ed8),
      white: mkMat(0xf1f5f9),
      sand: mkMat(0xd6b47c)
    };

    const addBox = (w, h, d, x, y, z, mat, cast = true) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; }
      else if (!isPreview) m.receiveShadow = true;
      body.add(m); return m;
    };
    const addCyl = (rt, rb, h, seg, x, y, z, mat, cast = true) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
      m.position.set(x, y, z);
      if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; }
      body.add(m); return m;
    };
    const addDome = (r, x, y, z, mat) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.56), mat);
      m.position.set(x, y, z);
      if (!isPreview) m.castShadow = true;
      body.add(m); return m;
    };
    const addPortal = (w, h, d, x, z) => {
      addBox(w, h, d, x, 2.2 + h * 0.5, z, mats.kahgelDark);
      addBox(w * 0.52, h * 0.62, d + 2, x, 2.2 + h * 0.31, z, mats.voidArch, false);
      addCyl(w * 0.26, w * 0.26, d + 2, 10, x, 2.2 + h * 0.62, z, mats.voidArch, false).rotation.x = Math.PI * 0.5;
      addBox(w + 3, 2.4, d + 2, x, 2.2 + h + 1.2, z, mats.kahgel, false);
    };
    const addParapet = (w, d, yTop, zOff = 0) => {
      for (let x = -w * 0.5 + 6; x <= w * 0.5 - 6; x += 14) {
        addBox(7, 3.6, 3, x, yTop + 1.8, zOff + d * 0.5 - 1.5, mats.kahgelDark, false);
        addBox(7, 3.6, 3, x, yTop + 1.8, zOff - d * 0.5 + 1.5, mats.kahgelDark, false);
      }
    };
    const addShoeRack = (x, z) => {
      addBox(12, 5.5, 4.5, x, 4.9, z, mats.wood, false);
      addBox(11, 0.8, 4.2, x, 3.6, z, mats.woodLight, false);
    };
    const addPoolWithFountain = (r, x, z, root) => {
      addCyl(r + 2.5, r + 3.5, 3.6, 10, x, 4.0, z, mats.stone, false);
      addCyl(r, r, 2.6, 10, x, 4.6, z, mats.water, false);
      addCyl(1.8, 2.4, 6.0, 8, x, 7.2, z, mats.stone);
      const jet = new THREE.Mesh(new THREE.ConeGeometry(2.6, 8.5, 7), mats.water);
      jet.position.set(x, 12.8, z); body.add(jet);
      if (!isPreview) root.userData.fountainJet = jet;
    };
    const addBasePad = (w, d) => {
      addBox(w, 2.2, d, 0, 1.1, 0, mats.stone, false);
    };

    return { mats, addBox, addCyl, addDome, addPortal, addParapet, addShoeRack, addPoolWithFountain, addBasePad };
  }

  function createBuildingMesh(THREE, type, level = 1, isPreview = false) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), body = new THREE.Group();
    body.name = "buildingBody"; root.add(body);
    const previewMats = [];
    const { mats, addBox, addCyl, addDome, addPortal, addParapet, addShoeRack, addPoolWithFountain, addBasePad } = createHelpers(THREE, body, isPreview, previewMats);

    const [bw, bd] = BASE_SIZES[type] || [104, 104];
    addBasePad(bw, bd);
    const h = 21 + lvl * 4;

    if (type === "kababi") {
      // کبابی سنتی خشتی با منقل زغالی، سیخ‌های کباب و افکت دود متحرک
      addBox(88, h, 66, 0, 2.2 + h * 0.5, -14, mats.kahgel);
      addDome(22, 0, 2.2 + h, -14, mats.kahgel);
      addPortal(30, 18, 10, 0, 20);
      addCyl(4.5, 6.5, h + 18, 8, 26, 2.2 + (h + 18) * 0.5, -24, mats.kahgelDark);
      // منقل کباب‌پزی جلوی مغازه با زغال گداخته و سیخ‌ها
      addBox(28, 8, 11, -18, 6.2, 34, mats.stoneDark);
      addBox(24, 1.6, 8, -18, 10.6, 34, mats.fire, false);
      for (let i = -9; i <= 9; i += 3) addBox(1.1, 0.8, 10, -18 + i, 11.8, 34, mats.iron, false);
      // افکت دود متحرک روی منقل
      const smokes = [];
      for (let s = 0; s < 4; s++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(2.6 + s * 0.7, 7, 6), mats.smoke);
        puff.position.set(-18 + (s % 2) * 3, 14 + s * 5.5, 34);
        body.add(puff); smokes.push({ mesh: puff, phase: s * 1.5, baseY: 14 });
      }
      root.userData.smokes = smokes;
      // تخت چوبی مشتریان
      addBox(26, 4.5, 16, 24, 4.4, 34, mats.woodLight);
      addBox(24, 1.2, 14, 24, 7.0, 34, mats.red, false);
      if (lvl >= 2) addParapet(88, 66, 2.2 + h, -14);
    }

    else if (type === "yakhchal") {
      // یخچال خشتی اصیل ایرانی: گنبد مخروطی پلکانی + دیوار سایه‌انداز بلند + حوضچه یخ‌گیری
      const coneH = 54 + lvl * 8;
      // گنبد مخروطی پلکانی خشتی
      for (let step = 0; step < 7; step++) {
        const t = step / 7;
        const rB = 42 * (1 - t * 0.82), rT = 42 * (1 - (t + 0.9) * 0.12 - t * 0.76);
        addCyl(Math.max(4, rT), rB, coneH / 7 + 0.6, 16, 0, 2.2 + (step + 0.5) * (coneH / 7), -18, step % 2 === 0 ? mats.kahgel : mats.kahgelDark);
      }
      addPortal(24, 18, 14, 0, 24);
      // دیوار سایه‌انداز بلند قوس‌دار خشتی در سمت جنوب برای حفظ سایه روی حوضچه یخ
      addBox(146, 36 + lvl * 5, 10, 0, 2.2 + (36 + lvl * 5) * 0.5, 64, mats.kahgel);
      addBox(10, 28 + lvl * 4, 44, -68, 2.2 + (28 + lvl * 4) * 0.5, 42, mats.kahgelDark);
      addBox(10, 28 + lvl * 4, 44, 68, 2.2 + (28 + lvl * 4) * 0.5, 42, mats.kahgelDark);
      // حوضچه کم‌عمق یخ‌گیری در سایه دیوار
      addBox(114, 2.2, 28, 0, 3.3, 42, mats.water, false);
    }

    else if (type === "small_mosque") {
      // مسجد محله (کوچک‌تر از مسجد جامع، تمام‌خشتی با یک مناره، حوض و جاکفشی)
      addBox(156, h + 4, 72, 0, 2.2 + (h + 4) * 0.5, -42, mats.kahgel);
      addDome(28, 0, 2.2 + h + 4, -42, mats.kahgel);
      // یک مناره خشتی اصیل
      addCyl(8, 11, 62 + lvl * 8, 10, 56, 2.2 + (62 + lvl * 8) * 0.5, -24, mats.kahgel);
      addCyl(11, 9, 6, 10, 56, 2.2 + 62 + lvl * 8, -24, mats.kahgelDark);
      addDome(8, 56, 2.2 + 65 + lvl * 8, -24, mats.kahgel);
      // دیوارهای صحن و ورودی
      addBox(8, 15, 92, -74, 9.7, 30, mats.kahgel);
      addBox(8, 15, 92, 74, 9.7, 30, mats.kahgel);
      addPortal(38, 24, 14, 0, 72);
      addPoolWithFountain(18, 0, 28, root);
      addShoeRack(-26, 78); addShoeRack(26, 78);
      if (lvl >= 2) addParapet(156, 72, 2.2 + h + 4, -42);
    }

    else if (type === "darolshafa") {
      // دارالشفا (مرکز درمانی خشتی چهارایوانی با حیاط آرام و حوض)
      addBox(160, h + 2, 54, 0, 2.2 + (h + 2) * 0.5, -52, mats.kahgel);
      addBox(42, h, 100, -59, 2.2 + h * 0.5, 16, mats.kahgel);
      addBox(42, h, 100, 59, 2.2 + h * 0.5, 16, mats.kahgel);
      addDome(24, 0, 2.2 + h + 2, -52, mats.kahgel);
      addPortal(40, 24, 14, 0, 72);
      addPoolWithFountain(18, 0, 18, root);
      [-36, 36].forEach(wx => addBox(12, 10, 2.5, wx, 14, -24.5, mats.win, false));
      if (lvl >= 2) addParapet(160, 54, 2.2 + h + 2, -52);
    }

    else if (type === "observatory") {
      // رصدخانه خشتی (برج مدور، قوس نصف‌النهار و حلقه ذات‌الحلق چرخان)
      const towerH = 26 + lvl * 5;
      addCyl(46, 52, towerH, 16, 0, 2.2 + towerH * 0.5, 0, mats.kahgel);
      addCyl(49, 47, 3.2, 16, 0, 2.2 + towerH + 1.5, 0, mats.kahgelDark);
      // حلقه نجومی ذات‌الحلق چرخان روی بام رصدخانه
      const armillary = new THREE.Group();
      armillary.position.set(0, 2.2 + towerH + 18, 0);
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(14, 1.1, 6, 18), mats.copper);
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(11, 0.9, 6, 16), mats.gold);
      r2.rotation.x = Math.PI * 0.5;
      const r3 = new THREE.Mesh(new THREE.TorusGeometry(8, 0.8, 6, 14), mats.copper);
      r3.rotation.y = Math.PI * 0.5;
      armillary.add(r1, r2, r3);
      body.add(armillary); root.userData.spinY = armillary;
      addPortal(28, 20, 12, 0, 48);
    }

    else if (type === "royal_menagerie") {
      // وحش سلطنتی (۶×۶): محوطه خشتی با جایگاه‌های باز و حیوانات وحشی باکیفیت (شیر، آهو، طاووس)
      const s = 204;
      addBox(s, 14, 8, 0, 9.2, -s * 0.5 + 4, mats.kahgel);
      addBox(8, 14, s, -s * 0.5 + 4, 9.2, 0, mats.kahgel);
      addBox(8, 14, s, s * 0.5 - 4, 9.2, 0, mats.kahgel);
      addBox(s * 0.34, 14, 8, -s * 0.33, 9.2, s * 0.5 - 4, mats.kahgel);
      addBox(s * 0.34, 14, 8, s * 0.33, 9.2, s * 0.5 - 4, mats.kahgel);
      addPortal(52, 32, 16, 0, s * 0.5 - 4);
      // سایبان خشتی سلطنتی در شمال محوطه
      addBox(120, 22, 34, 0, 13.2, -s * 0.5 + 24, mats.kahgel);
      addDome(20, 0, 24.2, -s * 0.5 + 24, mats.kahgel);
      // باغچه و حوض وسط
      addPoolWithFountain(20, 0, 0, root);
      const wildList = [];
      if (!isPreview) {
        const specs = [
          { kind: "lion", x: -56, z: -26 },
          { kind: "lion", x: -46, z: 32 },
          { kind: "gazelle", x: 54, z: -20 },
          { kind: "gazelle", x: 48, z: 36 },
          { kind: "peacock", x: -16, z: 48 },
          { kind: "peacock", x: 18, z: -42 }
        ];
        specs.forEach((sp, i) => {
          const an = createWildAnimal(THREE, sp.kind, mats);
          an.position.set(sp.x, 2.3, sp.z);
          body.add(an);
          wildList.push({ mesh: an, bx: sp.x, bz: sp.z, phase: i * 1.3 });
        });
      }
      root.userData.wildAnimals = wildList;
    }

    else if (type === "horse_racing") {
      // میدان اسب‌دوانی (۸×۶): پیست بیضی، نرده‌ها، جایگاه تماشاچیان خشتی و ۳ اسب در حال مسابقه!
      // پیست خاکی
      addBox(272, 1.4, 198, 0, 2.9, 0, mats.sand, false);
      // چمن وسط پیست
      addBox(160, 2.0, 92, 0, 3.2, 0, mats.leaf, false);
      // جایگاه تماشاچیان خشتی در شمال پیست
      addBox(176, 18 + lvl * 4, 28, 0, 2.2 + (18 + lvl * 4) * 0.5, -84, mats.kahgel);
      addParapet(176, 28, 2.2 + 18 + lvl * 4, -84);
      // پرچم‌های خط شروع/پایان
      addCyl(1.0, 1.2, 24, 6, 0, 14, 52, mats.wood);
      addBox(10, 5, 0.8, 5, 23, 52, mats.red, false);
      addCyl(1.0, 1.2, 24, 6, 0, 14, 92, mats.wood);
      addBox(10, 5, 0.8, 5, 23, 92, mats.gold, false);
      // اسب‌های در حال مسابقه دور پیست بیضی
      const racers = [];
      if (!isPreview && window.ABADINO_CITIZENS?.builders?.createDetailedHorseWithRider) {
        [0, 1, 2].forEach(idx => {
          const rObj = window.ABADINO_CITIZENS.builders.createDetailedHorseWithRider(THREE, true, idx === 0);
          rObj.mesh.scale.setScalar(0.82);
          body.add(rObj.mesh);
          racers.push({ obj: rObj, laneRx: 102 + idx * 12, laneRz: 60 + idx * 10, angle: idx * 2.1, speed: 0.95 + idx * 0.08 });
        });
      }
      root.userData.raceHorses = racers;
    }

    else if (type === "persian_garden" || type === "pleasure_garden") {
      // باغ ایرانی (چهارباغ) و باغ تفرج با کوشک خشتی مرکزی، جوی‌های آب، حوض فواره‌دار و سروها
      const isIranian = type === "persian_garden";
      const s = isIranian ? 204 : 168;
      // دیوار کوتاه خشتی دور باغ
      addBox(s, 9, 5, 0, 6.7, -s * 0.5 + 2.5, mats.kahgel);
      addBox(5, 9, s, -s * 0.5 + 2.5, 6.7, 0, mats.kahgel);
      addBox(5, 9, s, s * 0.5 - 2.5, 6.7, 0, mats.kahgel);
      addPortal(36, 22, 12, 0, s * 0.5 - 2.5);
      // چهار باغچه سرسبز و جوی‌های متقاطع آب
      const qOff = s * 0.24, qS = s * 0.36;
      [[-qOff, -qOff], [qOff, -qOff], [-qOff, qOff], [qOff, qOff]].forEach(([qx, qz]) => {
        addBox(qS, 2.0, qS, qx, 3.2, qz, mats.leaf, false);
        const tree = new THREE.Mesh(new THREE.ConeGeometry(10, 30 + lvl * 4, 7), mats.green);
        tree.position.set(qx, 19, qz); if (!isPreview) tree.castShadow = true; body.add(tree);
      });
      addBox(s - 18, 1.6, 12, 0, 3.2, 0, mats.water, false);
      addBox(12, 1.6, s - 18, 0, 3.2, 0, mats.water, false);
      // کوشک خشتی و حوض فواره‌دار
      if (isIranian) {
        addBox(46, 20 + lvl * 4, 46, 0, 2.2 + (20 + lvl * 4) * 0.5, -28, mats.kahgel);
        addDome(18, 0, 2.2 + 20 + lvl * 4, -28, mats.kahgel);
        addPoolWithFountain(18, 0, 34, root);
      } else {
        addPoolWithFountain(22, 0, 0, root);
      }
    }

    else if (type === "wrestling_arena") {
      // میدان کشتی سنتی با گود خاکی و سکوهای تماشاچیان خشتی
      addCyl(72, 78, 12 + lvl * 3, 12, 0, 2.2 + (12 + lvl * 3) * 0.5, 0, mats.kahgel);
      addCyl(52, 52, 14 + lvl * 3, 12, 0, 2.2 + (12 + lvl * 3) * 0.5, 0, mats.sand, false);
      addPortal(36, 22, 14, 0, 74);
      if (!isPreview && window.ABADINO_CITIZENS?.builders?.createDetailedHuman) {
        const w1 = window.ABADINO_CITIZENS.builders.createDetailedHuman(THREE, "worker");
        const w2 = window.ABADINO_CITIZENS.builders.createDetailedHuman(THREE, "worker");
        w1.mesh.position.set(-14, 15 + lvl * 3, 0); w1.mesh.rotation.y = Math.PI * 0.5;
        w2.mesh.position.set(14, 15 + lvl * 3, 0); w2.mesh.rotation.y = -Math.PI * 0.5;
        body.add(w1.mesh, w2.mesh);
      }
    }

    else if (type === "cemetery") {
      // گورستان آبادی: محوطه خشتی آرام با درختان سرو و سنگ‌قبرهای سنتی
      addBox(132, 10, 5, 0, 7.2, -64, mats.kahgel);
      addBox(5, 10, 132, -64, 7.2, 0, mats.kahgel);
      addBox(5, 10, 132, 64, 7.2, 0, mats.kahgel);
      addPortal(30, 18, 10, 0, 64);
      for (let gx = -44; gx <= 44; gx += 22) {
        for (let gz = -40; gz <= 26; gz += 22) {
          addBox(9, 2.6, 15, gx, 3.5, gz, mats.stone, false);
          addBox(6, 5.5, 2, gx, 6.2, gz - 6, mats.stoneDark, false);
        }
      }
      [[-48, -48], [48, -48]].forEach(([tx, tz]) => {
        const t = new THREE.Mesh(new THREE.ConeGeometry(8, 28, 7), mats.green);
        t.position.set(tx, 16, tz); body.add(t);
      });
    }

    else {
      // الگوی جامع خشتی پرجزئیات برای سایر سازه‌های حکومتی، تجاری و کارگاهی (تیمچه، ضرابخانه، خزانه‌خانه، دیوان‌خانه، محکمه، دفتر مالیات، پست‌خانه، مهمان‌سرا، کتابخانه، داروخانه، دکان، غسال‌خانه، نقال‌خانه و ۹ کارگاه جدید)
      const wMain = bw * 0.84, dMain = bd * 0.72;
      addBox(wMain, h, dMain, 0, 2.2 + h * 0.5, -bd * 0.08, mats.kahgel);
      addDome(Math.min(wMain, dMain) * 0.28, 0, 2.2 + h, -bd * 0.08, mats.kahgel);
      addPortal(Math.min(40, wMain * 0.36), Math.min(24, h * 0.85), 12, 0, -bd * 0.08 + dMain * 0.5 + 4);
      [-wMain * 0.28, wMain * 0.28].forEach(wx => addBox(10, 9, 2.4, wx, 13, -bd * 0.08 + dMain * 0.5 + 0.6, mats.win, false));
      addParapet(wMain, dMain, 2.2 + h, -bd * 0.08);

      // نشانه‌های اختصاصی هر سازه
      if (type === "mint" || type === "lime_kiln" || type === "harness_workshop") {
        addCyl(4.5, 6.5, h + 18, 8, wMain * 0.32, 2.2 + (h + 18) * 0.5, -dMain * 0.3, mats.kahgelDark);
        addBox(12, 6, 10, -wMain * 0.26, 5.2, bd * 0.36, type === "lime_kiln" ? mats.white : mats.fire, false);
      } else if (type === "tannery" || type === "soap_workshop" || type === "candle_workshop") {
        [-22, 0, 22].forEach(vx => {
          addCyl(6.5, 7.2, 5.5, 8, vx, 5.0, bd * 0.36, mats.stoneDark);
          addCyl(5.4, 5.4, 1.2, 8, vx, 7.8, bd * 0.36, type === "candle_workshop" ? mats.saffron : mats.water, false);
        });
      } else if (type === "woodturning") {
        const lathe = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 16, 8), mats.woodLight);
        lathe.rotation.z = Math.PI * 0.5; lathe.position.set(22, 8, bd * 0.36); body.add(lathe);
        root.userData.spinX = lathe;
      } else if (type === "gov_guesthouse" || type === "timcheh" || type === "naqqalkhaneh") {
        addPoolWithFountain(14, 0, bd * 0.34, root);
      } else if (type === "library" || type === "court_house" || type === "divan_house") {
        addShoeRack(wMain * 0.26, bd * 0.38);
      }

      if (lvl === 3) {
        addBox(wMain * 0.42, 12, dMain * 0.38, 0, 2.2 + h + 6, -bd * 0.08, mats.kahgel);
        addParapet(wMain * 0.42, dMain * 0.38, 2.2 + h + 12, -bd * 0.08);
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

      if (m.userData.spinY) m.userData.spinY.rotation.y += dt * 1.4;
      if (m.userData.spinX) m.userData.spinX.rotation.x += dt * 2.2;
      if (m.userData.fountainJet) {
        m.userData.fountainJet.scale.y = 0.85 + Math.sin(nowSec * 7.2 + i) * 0.22;
        m.userData.fountainJet.rotation.y += dt * 2.4;
      }
      if (Array.isArray(m.userData.smokes)) {
        for (const s of m.userData.smokes) {
          const cycle = (nowSec * 0.65 + s.phase) % 1;
          s.mesh.position.y = s.baseY + cycle * 24;
          const sc = 0.7 + cycle * 0.9;
          s.mesh.scale.set(sc, sc, sc);
        }
      }
      if (Array.isArray(m.userData.wildAnimals)) {
        for (const a of m.userData.wildAnimals) {
          const t = nowSec * 0.9 + a.phase;
          const nx = a.bx + Math.sin(t * 0.6) * 14, nz = a.bz + Math.cos(t * 0.5) * 12;
          const dx = nx - a.mesh.position.x, dz = nz - a.mesh.position.z;
          a.mesh.position.x = nx; a.mesh.position.z = nz;
          if (Math.hypot(dx, dz) > 0.002) a.mesh.rotation.y = Math.atan2(dx, dz);
        }
      }
      if (Array.isArray(m.userData.raceHorses)) {
        for (const r of m.userData.raceHorses) {
          r.angle += dt * r.speed;
          const x = Math.cos(r.angle) * r.laneRx;
          const z = Math.sin(r.angle) * r.laneRz;
          const nx = Math.cos(r.angle + 0.06) * r.laneRx;
          const nz = Math.sin(r.angle + 0.06) * r.laneRz;
          r.obj.mesh.position.set(x, 3.2, z);
          r.obj.mesh.rotation.y = Math.atan2(nx - x, nz - z);
          if (r.obj.legs) {
            const t = nowSec * 11 + r.laneRx;
            for (const lg of r.obj.legs) lg.hipPivot.rotation.x = Math.sin(t + lg.phase) * 0.48;
          }
        }
      }
    }
  }

  return {
    hasType: (t) => TYPES.has(t),
    BASE_SIZES,
    createBuildingMesh,
    updateAnimations
  };
})();
