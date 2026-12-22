/* =========================================================
   آبادینو | بازطراحی کامل، اختصاصی و تمام‌سه‌بعدی ۳۳ سازه (village-structures-ext3.js)
   - سبک Stylized Realism تمام‌خشتی و کاه‌گلی در هر ۳ سطح (بدون تکرار قالب و بدون آبی/چوبی شدن در ارتقا)
   - پشتیبانی کامل از سیستم LOD (گروه lodDetail برای حذف جزئیات ریز در زوم دور و اجرای روان روی موبایل)
   - رفع کامل دیوارهای ناقص (مسجد محله و دارالشفا)، حذف درِ بی‌دیوار (باغ ایرانی و گورستان ۱۴×۱۴)،
     طراحی مستطیلی کتابخانه (۵×۳) و داروخانه (۴×۳)، پیست واقعی میدان اسب‌دوانی (۱۰×۶) و هویت مستقل برای همه ۳۳ سازه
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
    darolshafa: [176, 176], pharmacy: [140, 104], library: [176, 104], observatory: [140, 140],
    dokan: [70, 70], timcheh: [176, 176], mint: [212, 176], treasury_house: [140, 140],
    divan_house: [140, 140], court_house: [140, 140], tax_office: [104, 104],
    post_office: [104, 104], gov_guesthouse: [176, 140], cemetery: [500, 500], ghassalkhaneh: [104, 104],
    felt_workshop: [104, 104], woodturning: [104, 104], saddlery: [104, 104], basketry: [104, 104],
    tannery: [104, 104], soap_workshop: [104, 104], candle_workshop: [104, 104],
    lime_kiln: [104, 104], harness_workshop: [104, 104],
    royal_menagerie: [212, 212], persian_garden: [212, 212], pleasure_garden: [176, 176],
    wrestling_arena: [176, 176], horse_racing: [356, 212], naqqalkhaneh: [140, 140]
  };

  let cachedMats = null;
  function eng() { return window.ABADINO_VILLAGE_ENGINE || null; }

  function createWildAnimal(THREE, kind, mats) {
    const g = new THREE.Group();
    if (kind === "lion") {
      const body = new THREE.Mesh(new THREE.BoxGeometry(10, 6.2, 16), mats.saffron);
      body.position.y = 7.2; g.add(body);
      const mane = new THREE.Mesh(new THREE.DodecahedronGeometry(5.4, 0), mats.wood);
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
      const body = new THREE.Mesh(new THREE.SphereGeometry(3.2, 8, 6), mats.cobalt);
      body.position.y = 4.6; g.add(body);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.0, 4.5, 6), mats.cobalt);
      neck.position.set(0, 7.4, 2.2); g.add(neck);
      const fan = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 1.2, 0.8, 10, 1, false, 0, Math.PI), mats.green);
      fan.rotation.x = Math.PI * 0.42; fan.position.set(0, 8.2, -3.5); g.add(fan);
    }
    return g;
  }

  function createHelpers(THREE, body, lodDetail, isPreview, previewMats) {
    const e = eng();
    const opacity = isPreview ? 0.74 : 1.0, transparent = isPreview;
    const mkMat = (color, opts = {}) => {
      const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.88, metalness: 0.04, transparent, opacity, side: THREE.DoubleSide }, opts));
      if (isPreview) previewMats.push(m);
      return m;
    };
    let mats = (!isPreview && cachedMats) ? cachedMats : null;
    if (!mats) {
    const kahgelTex = e?.getKahgelTexture ? e.getKahgelTexture(THREE) : null;
    const kahgelDarkTex = e?.getKahgelDarkTexture ? e.getKahgelDarkTexture(THREE) : null;
    const stoneTex = e?.getDressedStoneTexture ? e.getDressedStoneTexture(THREE) : null;
    const winTex = e?.getLatticeWindowTexture ? e.getLatticeWindowTexture(THREE) : null;

    mats = {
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
      sand: mkMat(0xd6b47c),
      leather: mkMat(0x6b3e26)
    };
    if (!isPreview) {
      Object.values(mats).forEach(m => { if (m) m.userData = { isShared: true }; });
      cachedMats = mats;
    }
    }

    const addBox = (w, h, d, x, y, z, mat, cast = true, toLod = false) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; }
      else if (!isPreview) m.receiveShadow = true;
      (toLod ? lodDetail : body).add(m); return m;
    };
    const addCyl = (rt, rb, h, seg, x, y, z, mat, cast = true, toLod = false) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
      m.position.set(x, y, z);
      if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; }
      (toLod ? lodDetail : body).add(m); return m;
    };
    const addDome = (r, x, y, z, mat) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.56), mat);
      m.position.set(x, y, z);
      if (!isPreview) m.castShadow = true;
      body.add(m); return m;
    };
    const addVault = (r, len, x, y, z, mat, alongZ = false) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12, 1, false, 0, Math.PI), mat);
      if (alongZ) { m.rotation.x = Math.PI * 0.5; m.rotation.z = Math.PI * 0.5; }
      else m.rotation.z = Math.PI * 0.5;
      m.position.set(x, y, z);
      if (!isPreview) m.castShadow = true;
      body.add(m); return m;
    };
    const addPortal = (w, h, d, x, z) => {
      addBox(w, h, d, x, 2.2 + h * 0.5, z, mats.kahgelDark);
      addBox(w * 0.52, h * 0.62, d + 2, x, 2.2 + h * 0.31, z, mats.voidArch, false);
      addCyl(w * 0.26, w * 0.26, d + 2, 10, x, 2.2 + h * 0.62, z, mats.voidArch, false).rotation.x = Math.PI * 0.5;
      addBox(w + 3, 2.6, d + 2, x, 2.2 + h + 1.3, z, mats.kahgel, false);
    };
    const addParapet = (w, d, yTop, zOff = 0) => {
      for (let x = -w * 0.5 + 6; x <= w * 0.5 - 6; x += 14) {
        addBox(7, 3.6, 3, x, yTop + 1.8, zOff + d * 0.5 - 1.5, mats.kahgelDark, false, true);
        addBox(7, 3.6, 3, x, yTop + 1.8, zOff - d * 0.5 + 1.5, mats.kahgelDark, false, true);
      }
    };
    const addShoeRack = (x, z) => {
      addBox(12, 5.5, 4.5, x, 4.9, z, mats.wood, false, true);
      addBox(11, 0.8, 4.2, x, 3.6, z, mats.woodLight, false, true);
    };
    const addCypress = (x, z, h = 28) => {
      addCyl(1.1, 1.5, 6, 5, x, 5.2, z, mats.wood, false);
      const c = new THREE.Mesh(new THREE.ConeGeometry(5.5, h, 7), mats.green);
      c.position.set(x, 8 + h * 0.45, z);
      if (!isPreview) c.castShadow = true;
      body.add(c);
    };
    const addPoolWithFountain = (r, x, z, root) => {
      addCyl(r + 2.5, r + 3.5, 3.6, 10, x, 4.0, z, mats.stone, false);
      addCyl(r, r, 2.6, 10, x, 4.6, z, mats.water, false);
      addCyl(1.8, 2.4, 6.0, 8, x, 7.2, z, mats.stone, true, true);
      const jet = new THREE.Mesh(new THREE.ConeGeometry(2.6, 8.5, 7), mats.water);
      jet.position.set(x, 12.8, z); lodDetail.add(jet);
      if (!isPreview) root.userData.fountainJet = jet;
    };
    const addBasePad = (w, d) => {
      addBox(w, 2.2, d, 0, 1.1, 0, mats.stone, false);
    };

    return { mats, addBox, addCyl, addDome, addVault, addPortal, addParapet, addShoeRack, addCypress, addPoolWithFountain, addBasePad };
  }

  function createBuildingMesh(THREE, type, level = 1, isPreview = false) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), body = new THREE.Group(), lodDetail = new THREE.Group();
    body.name = "buildingBody"; lodDetail.name = "lodDetail";
    body.add(lodDetail); root.add(body);
    const previewMats = [];
    const { mats, addBox, addCyl, addDome, addVault, addPortal, addParapet, addShoeRack, addCypress, addPoolWithFountain, addBasePad } = createHelpers(THREE, body, lodDetail, isPreview, previewMats);

    const [bw, bd] = BASE_SIZES[type] || [104, 104];
    if (type !== "cemetery" && type !== "persian_garden" && type !== "pleasure_garden" && type !== "horse_racing") {
      addBasePad(bw, bd);
    }
    const h = 21 + lvl * 4;

    /* ---------- ۱. کبابی سنتی ---------- */
    if (type === "kababi") {
      addBox(88, h, 62, 0, 2.2 + h * 0.5, -16, mats.kahgel);
      addVault(24, 88, 0, 2.2 + h, -16, mats.kahgelDark);
      addPortal(30, 18, 10, 0, 18);
      addCyl(4.5, 6.5, h + 20, 8, 28, 2.2 + (h + 20) * 0.5, -24, mats.kahgelDark);
      // منقل زغالی + سیخ کباب + دود متحرک
      addBox(30, 8.5, 12, -20, 6.4, 34, mats.stoneDark);
      addBox(26, 1.6, 8.5, -20, 11.0, 34, mats.fire, false);
      for (let i = -10; i <= 10; i += 3.2) addBox(1.0, 0.8, 10.5, -20 + i, 12.2, 34, mats.iron, false, true);
      const smokes = [];
      for (let s = 0; s < 4; s++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(2.6 + s * 0.7, 7, 6), mats.smoke);
        puff.position.set(-20 + (s % 2) * 3, 14 + s * 5.5, 34);
        lodDetail.add(puff); smokes.push({ mesh: puff, phase: s * 1.5, baseY: 14 });
      }
      root.userData.smokes = smokes;
      // تخت مشتریان با فرش
      addBox(28, 4.5, 18, 22, 4.4, 34, mats.woodLight);
      addBox(25, 1.2, 15, 22, 7.0, 34, mats.red, false, true);
      if (lvl >= 2) addParapet(88, 62, 2.2 + h, -16);
    }

    /* ---------- ۲. یخچال خشتی واقعی ---------- */
    else if (type === "yakhchal") {
      const coneH = 58 + lvl * 8;
      for (let step = 0; step < 8; step++) {
        const t = step / 8;
        const rB = 44 * (1 - t * 0.84), rT = 44 * (1 - (t + 0.9) * 0.10 - t * 0.78);
        addCyl(Math.max(4, rT), rB, coneH / 8 + 0.6, 16, 0, 2.2 + (step + 0.5) * (coneH / 8), -20, step % 2 === 0 ? mats.kahgel : mats.kahgelDark);
      }
      addPortal(24, 18, 14, 0, 22);
      // دیوار سایه‌انداز بلند خشتی
      addBox(152, 38 + lvl * 5, 11, 0, 2.2 + (38 + lvl * 5) * 0.5, 64, mats.kahgel);
      addBox(11, 30 + lvl * 4, 46, -70, 2.2 + (30 + lvl * 4) * 0.5, 42, mats.kahgelDark);
      addBox(11, 30 + lvl * 4, 46, 70, 2.2 + (30 + lvl * 4) * 0.5, 42, mats.kahgelDark);
      addBox(118, 2.2, 28, 0, 3.3, 42, mats.water, false);
    }

    /* ---------- ۳. مسجد محله (۴ دیوار کامل + مناره + حوض + جاکفشی) ---------- */
    else if (type === "small_mosque") {
      const s = 164;
      // شبستان شمالی
      addBox(s, h + 4, 62, 0, 2.2 + (h + 4) * 0.5, -51, mats.kahgel);
      addDome(28, 0, 2.2 + h + 4, -51, mats.kahgel);
      // مناره خشتی
      addCyl(8, 11, 64 + lvl * 8, 10, 58, 2.2 + (64 + lvl * 8) * 0.5, -24, mats.kahgel);
      addCyl(11, 9, 6, 10, 58, 2.2 + 64 + lvl * 8, -24, mats.kahgelDark);
      addDome(8, 58, 2.2 + 67 + lvl * 8, -24, mats.kahgel);
      // تکمیل کامل هر ۴ دیوار حیاط (شمال، شرق، غرب و جنوب در دو طرف سردر)
      addBox(10, 18, 102, -s * 0.5 + 5, 11.2, 31, mats.kahgel);
      addBox(10, 18, 102, s * 0.5 - 5, 11.2, 31, mats.kahgel);
      addBox(s * 0.35, 18, 10, -s * 0.325, 11.2, s * 0.5 - 5, mats.kahgel);
      addBox(s * 0.35, 18, 10, s * 0.325, 11.2, s * 0.5 - 5, mats.kahgel);
      addPortal(42, 26, 14, 0, s * 0.5 - 5);
      addPoolWithFountain(18, 0, 24, root);
      addShoeRack(-30, s * 0.5 + 3); addShoeRack(30, s * 0.5 + 3);
      if (lvl >= 2) addParapet(s, 62, 2.2 + h + 4, -51);
    }

    /* ---------- ۴. دارالشفا (۴ دیوار کامل + ۴ ایوان درمانی + حوض آرامش) ---------- */
    else if (type === "darolshafa") {
      const s = 166;
      addBox(s, h + 2, 48, 0, 2.2 + (h + 2) * 0.5, -59, mats.kahgel);
      addBox(38, h, 118, -s * 0.5 + 19, 2.2 + h * 0.5, 24, mats.kahgel);
      addBox(38, h, 118, s * 0.5 - 19, 2.2 + h * 0.5, 24, mats.kahgel);
      // دیوار جنوبی کامل در دو طرف سردر
      addBox(s * 0.34, h * 0.85, 12, -s * 0.33, 2.2 + h * 0.425, s * 0.5 - 6, mats.kahgel);
      addBox(s * 0.34, h * 0.85, 12, s * 0.33, 2.2 + h * 0.425, s * 0.5 - 6, mats.kahgel);
      addDome(24, 0, 2.2 + h + 2, -59, mats.kahgel);
      addPortal(42, 26, 14, 0, s * 0.5 - 6);
      addPoolWithFountain(17, 0, 16, root);
      // باغچه‌های گیاهان دارویی در حیاط
      [-32, 32].forEach(gx => addBox(18, 2.2, 34, gx, 3.3, 16, mats.leaf, false, true));
      if (lvl >= 2) addParapet(s, 48, 2.2 + h + 2, -59);
    }

    /* ---------- ۵. کتابخانه مستطیلی (۵×۳) ---------- */
    else if (type === "library") {
      addBox(164, h + 4, 72, 0, 2.2 + (h + 4) * 0.5, -10, mats.kahgel);
      addVault(24, 164, 0, 2.2 + h + 4, -10, mats.kahgelDark);
      // رواق ستون‌دار مطالعه در جلو
      [-60, -30, 30, 60].forEach(cx => addCyl(2.2, 2.6, 20, 8, cx, 12.2, 36, mats.kahgelDark));
      addBox(150, 3.2, 16, 0, 23.2, 36, mats.kahgel);
      addPortal(32, 22, 12, 0, 32);
      // قفسه‌های کتاب و طومار در ایوان
      [-45, 45].forEach(bx => {
        addBox(18, 12, 4, bx, 8.2, 28, mats.wood, false, true);
        addBox(15, 2.5, 4.4, bx, 6.2, 28, mats.saffron, false, true);
        addBox(15, 2.5, 4.4, bx, 10.2, 28, mats.red, false, true);
      });
      addShoeRack(22, 44);
      if (lvl >= 2) addParapet(164, 72, 2.2 + h + 4, -10);
    }

    /* ---------- ۶. داروخانه سنتی و عطاری مستطیلی (۴×۳) ---------- */
    else if (type === "pharmacy") {
      addBox(128, h, 66, 0, 2.2 + h * 0.5, -14, mats.kahgel);
      addDome(22, 0, 2.2 + h, -14, mats.kahgel);
      addPortal(28, 18, 10, 0, 22);
      // سایه‌بان عطاری + سبدهای گیاهان دارویی + هاون سنگی
      addBox(118, 2.2, 18, 0, 17, 32, mats.woodLight);
      [[-44, mats.leaf], [-26, mats.rose], [26, mats.saffron], [44, mats.green]].forEach(([hx, col]) => {
        addCyl(6.2, 5.2, 5.2, 8, hx, 4.8, 34, mats.wood, false, true);
        const herb = new THREE.Mesh(new THREE.SphereGeometry(5.2, 7, 5), col);
        herb.scale.set(1, 0.55, 1); herb.position.set(hx, 7.6, 34); lodDetail.add(herb);
      });
      addCyl(4.2, 3.2, 6, 8, 0, 5.2, 38, mats.stoneDark, false, true); // هاون سنگی
      if (lvl >= 2) addParapet(128, 66, 2.2 + h, -14);
    }

    /* ---------- ۷. گورستان بزرگ آبادی (۱۴×۱۴ — بدون درِ بی‌ربط!) ---------- */
    else if (type === "cemetery") {
      const s = 480;
      // زمین خاکی آرام و مسیرهای سنگ‌فرش صلیبی (بدون هیچ در یا دروازه‌ای!)
      addBox(s, 1.4, s, 0, 0.7, 0, mats.sand, false);
      addBox(s - 20, 1.8, 22, 0, 1.1, 0, mats.stone, false);
      addBox(22, 1.8, s - 20, 0, 1.1, 0, mats.stone, false);
      // آرامگاه خشتی کوچک مرکزی
      addBox(56, 22, 56, 0, 11, 0, mats.kahgel);
      addDome(24, 0, 22, 0, mats.kahgel);
      // درختان سرو بلند در گوشه‌ها و کنار مسیرها
      [[-200, -200], [200, -200], [-200, 200], [200, 200], [-110, -110], [110, -110], [-110, 110], [110, 110]].forEach(([tx, tz]) => addCypress(tx, tz, 44));
      // ردیف‌های سنگ‌قبرهای متنوع در چهار بخش گورستان (در گروه lodDetail برای حفظ FPS)
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
        for (let r = 0; r < 5; r++) {
          for (let c = 0; c < 4; c++) {
            const gx = sx * (55 + c * 42), gz = sz * (55 + r * 36);
            addBox(11, 2.4, 18, gx, 2.2, gz, mats.stone, false, true);
            addBox(7, 6.5, 2.2, gx, 5.5, gz - 7, mats.stoneDark, false, true);
          }
        }
      });
    }

    /* ---------- ۸. غسال‌خانه (معماری مستقل با حوض و سنگاب شست‌وشو) ---------- */
    else if (type === "ghassalkhaneh") {
      addBox(86, h, 78, 0, 2.2 + h * 0.5, -8, mats.kahgel);
      addDome(24, 0, 2.2 + h, -8, mats.kahgel);
      addPortal(26, 18, 10, 0, 34);
      // حوضچه آب و سنگاب شست‌وشو در محوطه جلو
      addBox(30, 3.8, 14, -22, 4.1, 42, mats.stone, false);
      addBox(24, 1.5, 10, -22, 5.8, 42, mats.water, false);
      addBox(22, 4.5, 10, 22, 4.4, 42, mats.stoneDark, false, true);
      addCypress(38, -36, 26);
    }

    /* ---------- ۹. باغ ایرانی واقعی (۶×۶ — چهارباغ بی‌درِ شناور، کوشک خشتی و فواره) ---------- */
    else if (type === "persian_garden") {
      const s = 206;
      addBox(s, 2.0, s, 0, 1.0, 0, mats.stone, false);
      // چهار باغچه سرسبز با گل‌های رنگارنگ و سروهای قرینه (بدون درِ بی‌دیوار!)
      const qOff = 50, qS = 74;
      [[-qOff, -qOff], [qOff, -qOff], [-qOff, qOff], [qOff, qOff]].forEach(([qx, qz]) => {
        addBox(qS, 2.2, qS, qx, 2.6, qz, mats.leaf, false);
        addCypress(qx - 18, qz - 18, 34);
        addCypress(qx + 18, qz + 18, 30);
        addBox(14, 2.0, 14, qx, 4.2, qz, mats.rose, false, true);
      });
      // جوی‌های متقاطع آب روان
      addBox(s - 12, 1.6, 14, 0, 2.6, 0, mats.water, false);
      addBox(14, 1.6, s - 12, 0, 2.6, 0, mats.water, false);
      // کوشک هشت‌ضلعی خشتی مرکزی
      addCyl(26, 28, 22 + lvl * 4, 8, 0, 2.2 + (22 + lvl * 4) * 0.5, -24, mats.kahgel);
      addDome(22, 0, 2.2 + 22 + lvl * 4, -24, mats.kahgel);
      addPoolWithFountain(18, 0, 32, root);
    }

    /* ---------- ۱۰. باغ تفرج (۵×۵ — آلاچیق، نیمکت، گل و فواره) ---------- */
    else if (type === "pleasure_garden") {
      const s = 170;
      addBox(s, 2.0, s, 0, 1.0, 0, mats.leaf, false);
      addBox(s - 10, 2.2, 18, 0, 1.4, 0, mats.stone, false);
      addBox(18, 2.2, s - 10, 0, 1.4, 0, mats.stone, false);
      addPoolWithFountain(20, 0, 0, root);
      [[-52, -52], [52, -52], [-52, 52], [52, 52]].forEach(([tx, tz]) => {
        addCypress(tx, tz, 30);
        addBox(18, 3.2, 7, tx * 0.65, 3.8, tz * 0.65, mats.woodLight, false, true);
      });
    }

    /* ---------- ۱۱. میدان اسب‌دوانی واقعی (۱۰×۶ — پیست بیضی، نرده چوبی، جایگاه پلکانی و مسابقه زنده) ---------- */
    else if (type === "horse_racing") {
      addBox(348, 1.6, 206, 0, 0.8, 0, mats.sand, false);
      // چمن مرکزی بیضی‌نما
      addBox(210, 2.0, 88, 0, 1.4, 0, mats.leaf, false);
      // نرده‌های چوبی دورتادور پیست
      for (let rx = -156; rx <= 156; rx += 26) {
        addCyl(1.0, 1.2, 8, 5, rx, 4.5, 92, mats.wood, false, true);
        addCyl(1.0, 1.2, 8, 5, rx, 4.5, -52, mats.wood, false, true);
      }
      addBox(316, 1.4, 1.4, 0, 7.2, 92, mats.woodLight, false, true);
      addBox(316, 1.4, 1.4, 0, 7.2, -52, mats.woodLight, false, true);
      // جایگاه پلکانی تماشاچیان خشتی در شمال پیست با سایه‌بان
      addBox(220, 10, 32, 0, 6, -84, mats.kahgel);
      addBox(220, 10, 20, 0, 16, -90, mats.kahgelDark);
      addBox(224, 3, 36, 0, 32, -84, mats.kahgel);
      [-90, -30, 30, 90].forEach(px => addCyl(1.8, 2.0, 22, 6, px, 21, -70, mats.wood));
      // دروازه شروع مسابقه با پرچم‌ها
      addCyl(1.2, 1.4, 24, 6, 0, 12, 46, mats.wood);
      addBox(12, 5, 0.8, 6, 21, 46, mats.red, false);
      addCyl(1.2, 1.4, 24, 6, 0, 12, 92, mats.wood);
      addBox(12, 5, 0.8, 6, 21, 92, mats.gold, false);
      const racers = [];
      if (!isPreview && window.ABADINO_CITIZENS?.builders?.createDetailedHorseWithRider) {
        [0, 1, 2].forEach(idx => {
          const rObj = window.ABADINO_CITIZENS.builders.createDetailedHorseWithRider(THREE, true, idx === 0);
          rObj.mesh.scale.setScalar(0.84);
          body.add(rObj.mesh);
          racers.push({ obj: rObj, laneRx: 130 + idx * 12, laneRz: 56 + idx * 10, angle: idx * 2.1, speed: 1.0 + idx * 0.08 });
        });
      }
      root.userData.raceHorses = racers;
    }

    /* ---------- ۱۲. رصدخانه ---------- */
    else if (type === "observatory") {
      const towerH = 28 + lvl * 5;
      addCyl(46, 54, towerH, 16, 0, 2.2 + towerH * 0.5, 0, mats.kahgel);
      addCyl(50, 48, 3.6, 16, 0, 2.2 + towerH + 1.8, 0, mats.kahgelDark);
      const armillary = new THREE.Group();
      armillary.position.set(0, 2.2 + towerH + 18, 0);
      armillary.add(new THREE.Mesh(new THREE.TorusGeometry(15, 1.2, 6, 18), mats.copper));
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(11.5, 0.9, 6, 16), mats.gold); r2.rotation.x = Math.PI * 0.5;
      const r3 = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.8, 6, 14), mats.copper); r3.rotation.y = Math.PI * 0.5;
      armillary.add(r2, r3); body.add(armillary); root.userData.spinY = armillary;
      addPortal(28, 20, 12, 0, 48);
    }

    /* ---------- ۱۳. وحش سلطنتی (۶×۶) ---------- */
    else if (type === "royal_menagerie") {
      const s = 204;
      addBox(s, 14, 8, 0, 9.2, -s * 0.5 + 4, mats.kahgel);
      addBox(8, 14, s, -s * 0.5 + 4, 9.2, 0, mats.kahgel);
      addBox(8, 14, s, s * 0.5 - 4, 9.2, 0, mats.kahgel);
      addBox(s * 0.34, 14, 8, -s * 0.33, 9.2, s * 0.5 - 4, mats.kahgel);
      addBox(s * 0.34, 14, 8, s * 0.33, 9.2, s * 0.5 - 4, mats.kahgel);
      addPortal(52, 32, 16, 0, s * 0.5 - 4);
      addBox(120, 22, 34, 0, 13.2, -s * 0.5 + 24, mats.kahgel);
      addDome(20, 0, 24.2, -s * 0.5 + 24, mats.kahgel);
      addPoolWithFountain(20, 0, 0, root);
      const wildList = [];
      if (!isPreview) {
        [{ kind: "lion", x: -56, z: -26 }, { kind: "lion", x: -46, z: 32 }, { kind: "gazelle", x: 54, z: -20 }, { kind: "gazelle", x: 48, z: 36 }, { kind: "peacock", x: -16, z: 48 }, { kind: "peacock", x: 18, z: -42 }].forEach((sp, i) => {
          const an = createWildAnimal(THREE, sp.kind, mats);
          an.position.set(sp.x, 2.3, sp.z); body.add(an);
          wildList.push({ mesh: an, bx: sp.x, bz: sp.z, phase: i * 1.3 });
        });
      }
      root.userData.wildAnimals = wildList;
    }

    /* ---------- ۱۴. میدان کشتی و ۱۵. نقال‌خانه ---------- */
    else if (type === "wrestling_arena") {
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

    else if (type === "naqqalkhaneh") {
      // تالار هشت‌ضلعی نقال‌خانه با صحنه شاهنامه‌خوانی و نیمکت‌ها
      addCyl(54, 58, h, 8, 0, 2.2 + h * 0.5, -6, mats.kahgel);
      addDome(38, 0, 2.2 + h, -6, mats.kahgel);
      addPortal(32, 20, 12, 0, 52);
      addBox(28, 3.2, 14, 0, 3.8, 56, mats.red, false, true);
    }

    /* ---------- ۱۶ تا ۳۳: سازه‌های حکومتی، تجاری و ۹ کارگاه — هرکدام با فرم و نشانه اختصاصی ---------- */
    else if (type === "dokan") {
      // دکان سنتی پرجزئیات (۲×۲): سقف طاق‌دار خشتی، ایوانچه ورودی قوسی، سایه‌بان چوبی با تیرک مایل، پیشخوان، سبدهای ادویه، خمره سفالی و فانوس آویزان
      const dh = 19 + lvl * 2;
      addBox(58, dh, 42, 0, 2.2 + dh * 0.5, -10, mats.kahgel);
      addVault(17, 58, 0, 2.2 + dh, -10, mats.kahgelDark);
      addPortal(34, 16, 8, 0, 12);
      // سایه‌بان چوبی شیب‌دار با دو تیرک چوبی نگه‌دارنده
      const awning = addBox(60, 1.8, 22, 0, 18.2, 20, mats.woodLight);
      awning.rotation.x = 0.22;
      [-26, 26].forEach(px => {
        addCyl(1.1, 1.3, 15.5, 6, px, 10.0, 28, mats.wood);
      });
      // پیشخوان چوبی فروشنده + سبدهای رنگارنگ ادویه و غلات + کوزه و فانوس
      addBox(38, 6.2, 9, -6, 5.3, 22, mats.wood);
      [[-18, mats.saffron], [-8, mats.red], [2, mats.leaf]].forEach(([bx, col]) => {
        addCyl(3.8, 3.0, 3.2, 8, bx, 9.8, 22, mats.woodLight, false, true);
        const mound = new THREE.Mesh(new THREE.SphereGeometry(3.2, 7, 5), col);
        mound.scale.set(1, 0.5, 1); mound.position.set(bx, 11.4, 22); lodDetail.add(mound);
      });
      addCyl(3.4, 4.2, 8.5, 8, 20, 6.4, 22, mats.copper, false, true);
      addBox(3.4, 4.4, 3.4, 22, 14.5, 28, mats.glow, false, true);
      if (lvl >= 2) addParapet(58, 42, 2.2 + dh, -10);
    }

    else if (type === "timcheh") {
      // تیمچه سرپوشیده باشکوه با ۳ گنبد بلند، کنگره و مسافران/تاجران واقعی فقط هنگام حضور کاروان
      addBox(160, h + 6, 146, 0, 2.2 + (h + 6) * 0.5, 0, mats.kahgel);
      addDome(36, 0, 2.2 + h + 6, 0, mats.kahgel);
      [-48, 48].forEach(dx => addDome(20, dx, 2.2 + h + 6, 0, mats.kahgelDark));
      addPortal(44, 26, 16, 0, 74);
      addParapet(160, 146, 2.2 + h + 6, 0);
      if (!isPreview && window.ABADINO_CITIZENS?.builders?.createDetailedHuman) {
        const guestGrp = new THREE.Group();
        guestGrp.visible = false;
        const m1 = window.ABADINO_CITIZENS.builders.createDetailedHuman(THREE, "merchant");
        const m2 = window.ABADINO_CITIZENS.builders.createDetailedHuman(THREE, "merchant");
        if (m1?.mesh) { m1.mesh.position.set(-28, 2.4, 82); m1.mesh.rotation.y = 0.5; guestGrp.add(m1.mesh); }
        if (m2?.mesh) { m2.mesh.position.set(28, 2.4, 82); m2.mesh.rotation.y = -0.5; guestGrp.add(m2.mesh); }
        body.add(guestGrp);
        root.userData.caravanGuestGroup = guestGrp;
      }
    }

    else if (type === "mint") {
      // ضرابخانه بزرگ و مستحکم حکومتی (۶×۵ = ۲۱۲×۱۷۶): تالار مرکزی گنبددار، دو بال ذوب فلز، دودکش بلند با دود متحرک، کوره گداخته، سندان و صندوق‌های سکه طلا
      const mh = 26 + lvl * 5;
      addBox(186, mh, 108, 0, 2.2 + mh * 0.5, -24, mats.kahgel);
      addDome(36, 0, 2.2 + mh, -24, mats.kahgel);
      // دو بال کناری مستحکم و ۴ برجک نگهبانی خزانه ضرابخانه
      [[-92, -76], [92, -76], [-92, 28], [92, 28]].forEach(([tx, tz]) => {
        addCyl(11, 13, mh + 12, 8, tx, 2.2 + (mh + 12) * 0.5, tz, mats.kahgelDark);
      });
      // دودکش بلند کوره ذوب طلا + دود متحرک
      addCyl(6.5, 10, mh + 36, 8, 56, 2.2 + (mh + 36) * 0.5, -52, mats.kahgelDark);
      const smokes = [];
      for (let s = 0; s < 4; s++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(3.2 + s * 0.9, 7, 6), mats.smoke);
        puff.position.set(56, mh + 38 + s * 6, -52);
        lodDetail.add(puff); smokes.push({ mesh: puff, phase: s * 1.4, baseY: mh + 38 });
      }
      root.userData.smokes = smokes;
      // سردر بزرگ و محوطه ضرب سکه در جلو
      addPortal(46, 26, 16, 0, 34);
      addBox(26, 9, 14, -54, 6.7, 56, mats.stoneDark);
      addBox(20, 2.0, 10, -54, 11.6, 56, mats.fire, false);
      // میز ضرب سکه و صندوق‌های سکه طلا
      addBox(26, 7, 12, 0, 5.7, 60, mats.iron, false, true);
      [42, 62].forEach(gx => {
        addBox(14, 7, 10, gx, 5.7, 58, mats.wood, false, true);
        addCyl(5.5, 6.5, 2.5, 8, gx, 10.2, 58, mats.gold, false, true);
      });
      addParapet(186, 108, 2.2 + mh, -24);
    }

    else if (type === "treasury_house") {
      // خزانه‌خانه مستحکم با ۴ برجک گوشه و درِ آهنین
      addBox(116, h + 6, 104, 0, 2.2 + (h + 6) * 0.5, -6, mats.kahgel);
      [[-56, -56], [56, -56], [-56, 44], [56, 44]].forEach(([tx, tz]) => addCyl(10, 12, h + 14, 8, tx, 2.2 + (h + 14) * 0.5, tz, mats.kahgelDark));
      addBox(28, 20, 6, 0, 12.2, 47, mats.iron);
      addParapet(116, 104, 2.2 + h + 6, -6);
    }

    else if (type === "divan_house" || type === "court_house") {
      // دیوان‌خانه و محکمه (دارالقضا) با ایوان ستون‌دار بلند و پله‌های ورودی
      addBox(122, h + 4, 82, 0, 2.2 + (h + 4) * 0.5, -18, mats.kahgel);
      addDome(24, 0, 2.2 + h + 4, -18, mats.kahgel);
      [-42, -18, 18, 42].forEach(cx => addCyl(2.2, 2.6, 22, 8, cx, 13.2, 32, mats.kahgelDark));
      addBox(114, 3.2, 18, 0, 25.2, 32, mats.kahgel);
      addBox(46, 3.0, 14, 0, 3.7, 48, mats.stone, false);
      if (type === "court_house") {
        // ترازوی عدالت روی بام محکمه
        addCyl(1.0, 1.2, 14, 6, 0, 2.2 + h + 30, -18, mats.gold, false, true);
        addBox(16, 1.2, 1.2, 0, 2.2 + h + 36, -18, mats.gold, false, true);
      }
      addParapet(122, 82, 2.2 + h + 4, -18);
    }

    else if (type === "tax_office" || type === "post_office") {
      addBox(86, h, 72, 0, 2.2 + h * 0.5, -10, mats.kahgel);
      addVault(22, 86, 0, 2.2 + h, -10, mats.kahgelDark);
      addPortal(28, 18, 10, 0, 28);
      if (type === "post_office") {
        // تیرک پرچم پستی و صندوق بسته‌ها
        addCyl(0.8, 1.0, 26, 6, -32, 15, 36, mats.wood);
        addBox(10, 5, 0.6, -27, 25, 36, mats.saffron, false);
        addBox(18, 8, 12, 26, 6.2, 36, mats.woodLight, false, true);
      } else {
        addBox(20, 7, 12, -26, 5.7, 36, mats.wood, false, true);
        addCyl(4.5, 4.5, 3.5, 8, -26, 10.5, 36, mats.gold, false, true);
      }
    }

    else if (type === "gov_guesthouse") {
      addBox(160, h + 4, 72, 0, 2.2 + (h + 4) * 0.5, -24, mats.kahgel);
      addDome(24, -36, 2.2 + h + 4, -24, mats.kahgel);
      addDome(24, 36, 2.2 + h + 4, -24, mats.kahgel);
      addPortal(38, 22, 12, 0, 16);
      addPoolWithFountain(16, 0, 44, root);
      addCypress(-60, 46, 28); addCypress(60, 46, 28);
    }

    else if (type === "woodturning") {
      addBox(86, h, 66, 0, 2.2 + h * 0.5, -14, mats.kahgel);
      addPortal(28, 18, 10, 0, 22);
      // چرخ خراطی چرخان + الوارها
      const lathe = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 4.8, 18, 8), mats.woodLight);
      lathe.rotation.z = Math.PI * 0.5; lathe.position.set(22, 8, 36); body.add(lathe);
      root.userData.spinX = lathe;
      addBox(24, 6, 10, -24, 5.2, 36, mats.wood, false, true);
    }

    else if (type === "tannery" || type === "soap_workshop" || type === "candle_workshop") {
      addBox(88, h, 60, 0, 2.2 + h * 0.5, -18, mats.kahgel);
      addVault(20, 88, 0, 2.2 + h, -18, mats.kahgelDark);
      addPortal(26, 18, 10, 0, 14);
      [-28, 0, 28].forEach(vx => {
        addCyl(7, 7.8, 5.5, 8, vx, 5.0, 34, mats.stoneDark);
        const fillCol = type === "tannery" ? mats.leather : (type === "soap_workshop" ? mats.white : mats.saffron);
        addCyl(5.8, 5.8, 1.4, 8, vx, 7.8, 34, fillCol, false, true);
      });
    }

    else if (type === "lime_kiln") {
      // کوره آهک‌پزی استوانه‌ای بلند خشتی با توده آهک سفید
      addCyl(26, 34, h + 16, 12, -14, 2.2 + (h + 16) * 0.5, -12, mats.kahgel);
      addCyl(18, 22, 10, 12, -14, 2.2 + h + 21, -12, mats.kahgelDark);
      addBox(14, 12, 8, -14, 8.2, 18, mats.fire, false);
      const limeHeap = new THREE.Mesh(new THREE.ConeGeometry(16, 12, 9), mats.white);
      limeHeap.position.set(26, 8.2, 24); body.add(limeHeap);
    }

    else {
      // felt_workshop, saddlery, basketry, harness_workshop — هرکدام با قفسه و کالای اختصاصی
      addBox(88, h, 66, 0, 2.2 + h * 0.5, -14, mats.kahgel);
      addDome(22, 0, 2.2 + h, -14, mats.kahgel);
      addPortal(28, 18, 10, 0, 22);
      if (type === "felt_workshop") {
        // رول‌های نمد رنگی
        [-26, 26].forEach(fx => addCyl(5, 5, 18, 8, fx, 11, 36, mats.sand, false, true));
      } else if (type === "saddlery" || type === "harness_workshop") {
        // خرک زین‌سازی و ابزار فلزی
        addBox(22, 10, 8, -24, 7.2, 36, mats.leather, false, true);
        addBox(20, 8, 8, 24, 6.2, 36, mats.iron, false, true);
      } else {
        // سبدهای حصیری
        [-28, -14, 22].forEach(bx => addCyl(5.5, 4.2, 7.5, 8, bx, 6, 36, mats.woodLight, false, true));
      }
      if (lvl >= 2) addParapet(88, 66, 2.2 + h, -14);
    }

    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  function updateAnimations(dt, nowSec, placedMeshes, hasCaravanInVillage) {
    if (!Array.isArray(placedMeshes)) return;
    for (let i = 0; i < placedMeshes.length; i++) {
      const m = placedMeshes[i];
      if (!m || !m.userData) continue;
      if (m.userData.caravanGuestGroup && typeof hasCaravanInVillage === "boolean") {
        m.userData.caravanGuestGroup.visible = hasCaravanInVillage;
      }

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
