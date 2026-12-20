/* =========================================================
   آبادینو | ماژول مکمل ۱۹ سازه جدید اصیل ایرانی (village-structures-ext2.js)
   - حمام عمومی، آسیاب بادی (آسباد چرخان)، آسیاب آبی (چرخ‌آب چرخان)، کبوترخانه
   - آغل عمومی (با گاو و گوسفند متحرک)، طویله، مرغداری بسته (۲×۳)، کاه‌انبار و انبار غله
   - بازارچه مستطیلی، آهنگری، نانوایی عمومی، زورخانه، مکتب‌خانه، چای‌خانه، حسینیه، سقاخانه و پل روی رودخانه
   ========================================================= */

window.ABADINO_STRUCTURES_EXT2 = (() => {
  const TYPES = new Set([
    "bathhouse", "windmill", "watermill", "pigeon_tower", "livestock_pen", "stable",
    "hay_barn", "granary", "bazaar", "blacksmith", "bakery", "zurkhaneh",
    "maktab", "chaykhaneh", "hosseiniyeh", "saqakhaneh", "coop", "river_bridge"
  ]);

  function eng() { return window.ABADINO_VILLAGE_ENGINE || null; }

  function createHelpers(THREE, body, isPreview, previewMats) {
    const e = eng();
    const opacity = isPreview ? 0.74 : 1.0, transparent = isPreview;
    const mkMat = (color, opts = {}) => {
      const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.86, metalness: 0.05, transparent, opacity }, opts));
      if (isPreview) previewMats.push(m);
      return m;
    };
    const kahgelTex = e?.getKahgelTexture ? e.getKahgelTexture(THREE) : null;
    const kahgelDarkTex = e?.getKahgelDarkTexture ? e.getKahgelDarkTexture(THREE) : null;
    const brickTex = e?.getFiredBrickTexture ? e.getFiredBrickTexture(THREE) : null;
    const stoneTex = e?.getDressedStoneTexture ? e.getDressedStoneTexture(THREE) : null;
    const winTex = e?.getLatticeWindowTexture ? e.getLatticeWindowTexture(THREE) : null;

    const mats = {
      kahgel: mkMat(0xe0bc86, kahgelTex ? { map: kahgelTex } : {}),
      kahgelDark: mkMat(0xbe955e, kahgelDarkTex ? { map: kahgelDarkTex } : {}),
      brick: mkMat(0xc57d47, brickTex ? { map: brickTex } : {}),
      brickDark: mkMat(0x8c4e27, brickTex ? { map: brickTex } : {}),
      stone: mkMat(0xb8afa2, stoneTex ? { map: stoneTex } : {}),
      stoneDark: mkMat(0x6e665c, stoneTex ? { map: stoneTex } : {}),
      wood: mkMat(0x523016, { roughness: 0.84 }),
      woodLight: mkMat(0x8c5a30, { roughness: 0.84 }),
      voidArch: mkMat(0x18100a, { roughness: 0.98 }),
      turquoise: mkMat(0x0ea5e9, { roughness: 0.24, metalness: 0.22, emissive: 0x0369a1, emissiveIntensity: 0.18 }),
      water: mkMat(0x38bdf8, { roughness: 0.14, metalness: 0.2, emissive: 0x0284c7, emissiveIntensity: 0.25 }),
      gold: mkMat(0xfacc15, { roughness: 0.24, metalness: 0.76 }),
      iron: mkMat(0x27303f, { roughness: 0.42, metalness: 0.72 }),
      win: mkMat(0xffffff, winTex ? { map: winTex } : { color: 0xb48a3c }),
      glow: mkMat(0xffe082, { emissive: 0xffb300, emissiveIntensity: 0.75 }),
      fire: mkMat(0xf97316, { emissive: 0xea580c, emissiveIntensity: 0.95 }),
      straw: mkMat(0xeab308, { roughness: 0.95 }),
      sack: mkMat(0xd6c29b, { roughness: 0.94 }),
      glass: mkMat(0xbae6fd, { roughness: 0.15, metalness: 0.25, emissive: 0x38bdf8, emissiveIntensity: 0.2 }),
      red: mkMat(0xa82525, { roughness: 0.88 }),
      green: mkMat(0x15803d, { roughness: 0.88 }),
      black: mkMat(0x171717, { roughness: 0.9 }),
      white: mkMat(0xf1f5f9, { roughness: 0.9 })
    };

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
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), mat);
      m.position.set(x, y, z);
      if (!isPreview) m.castShadow = true;
      body.add(m);
      return m;
    };

    return { mats, mkMat, addBox, addCyl, addDome };
  }

  // مدل‌های کم‌چندضلعی گاو و گوسفند برای آغل عمومی
  function createFarmAnimal(THREE, kind, mats) {
    const g = new THREE.Group();
    const isCow = kind === "cow";
    const bodyMat = isCow ? (Math.random() > 0.5 ? mats.white : mats.brickDark) : mats.white;
    const headMat = isCow ? mats.black : mats.stoneDark;
    const sx = isCow ? 1.35 : 0.85;

    const torso = new THREE.Mesh(new THREE.BoxGeometry(7.2 * sx, 4.4 * sx, 4.2 * sx), bodyMat);
    torso.position.y = 4.6 * sx;
    const head = new THREE.Mesh(new THREE.BoxGeometry(2.8 * sx, 2.5 * sx, 2.4 * sx), headMat);
    head.position.set(4.4 * sx, 5.6 * sx, 0);
    g.add(torso, head);

    if (isCow) {
      const patch = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.8, 4.35 * sx), mats.black);
      patch.position.set(-0.6, 5.0 * sx, 0);
      g.add(patch);
    }

    [[-2.2, -1.2], [2.2, -1.2], [-2.2, 1.2], [2.2, 1.2]].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * sx, 0.35 * sx, 3.2 * sx, 5), headMat);
      leg.position.set(lx * sx, 1.6 * sx, lz * sx);
      g.add(leg);
    });
    return { mesh: g, head };
  }

  function createBuildingMesh(THREE, type, level = 1, isPreview = false) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), body = new THREE.Group();
    body.name = "buildingBody"; root.add(body);
    const previewMats = [];
    const { mats, addBox, addCyl, addDome } = createHelpers(THREE, body, isPreview, previewMats);

    if (type === "bathhouse") {
      // حمام عمومی سنتی ایرانی (گنبدهای متعدد با جام‌خانه شیشه‌ای)
      const s = 136;
      addBox(s, 3.0, s, 0, 1.5, 0, mats.stone, false);
      addBox(s - 12, 18, s - 16, 0, 12, -4, lvl >= 2 ? mats.brick : mats.kahgel);
      addBox(34, 22, 16, 0, 14, s * 0.5 - 10, mats.brickDark);
      addBox(16, 15, 18, 0, 10.5, s * 0.5 - 10, mats.voidArch, false);
      addBox(36, 2.4, 18, 0, 26, s * 0.5 - 10, mats.turquoise);
      // گنبد اصلی سربینه + ۴ گنبدک گرمخانه با نورگیرهای شیشه‌ای (گلجام)
      addDome(24, 0, 21, -4, mats.kahgel);
      addDome(6, 0, 44, -4, mats.glass);
      [[-32, -32], [32, -32], [-32, 22], [32, 22]].forEach(([dx, dz]) => {
        addDome(14, dx, 21, dz, mats.kahgelDark);
        addDome(4, dx, 34, dz, mats.glass);
      });
      if (lvl === 3) addDome(25, 0, 21, -4, mats.turquoise);
    }

    else if (type === "windmill") {
      // آسیاب بادی (آسباد اصیل ایرانی با پره‌های چرخان)
      addBox(102, 3.2, 102, 0, 1.6, 0, mats.stone, false);
      addBox(56, 36, 56, 0, 21.2, -10, lvl >= 2 ? mats.brick : mats.kahgel);
      addBox(14, 15, 4, 0, 10.5, 18.5, mats.voidArch, false);
      // دیواره بادگیر آسباد
      addBox(12, 52, 46, -24, 29, -10, mats.kahgelDark);
      addBox(12, 52, 46, 24, 29, -10, mats.kahgelDark);
      const rotor = new THREE.Group();
      rotor.position.set(0, 42, -10);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 34, 6), mats.wood);
      rotor.add(shaft);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(14, 24, 1.2), mats.woodLight);
        blade.position.set(Math.cos(ang) * 9, 0, Math.sin(ang) * 9);
        blade.rotation.y = -ang;
        rotor.add(blade);
      }
      body.add(rotor);
      root.userData.spinY = rotor;
    }

    else if (type === "watermill") {
      // آسیاب آبی سنتی با چرخ‌آب چرخان
      addBox(102, 3.2, 102, 0, 1.6, 0, mats.stoneDark, false);
      addBox(64, 26, 54, -8, 16.2, 0, mats.stone);
      addBox(68, 2.4, 58, -8, 30.2, 0, mats.brick);
      addBox(14, 14, 4, -8, 10.2, 27.5, mats.voidArch, false);
      // کانال آب و چرخ‌آب چوبی چرخان در ضلع شرقی
      addBox(14, 2.2, 96, 36, 3.8, 0, mats.water, false);
      const wheel = new THREE.Group();
      wheel.position.set(32, 14, 0);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(11, 1.2, 6, 16), mats.wood);
      rim.rotation.y = Math.PI * 0.5;
      wheel.add(rim);
      for (let i = 0; i < 8; i++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(3.2, 22, 1.4), mats.woodLight);
        spoke.rotation.x = (i / 8) * Math.PI;
        wheel.add(spoke);
      }
      body.add(wheel);
      root.userData.spinX = wheel;
    }

    else if (type === "pigeon_tower") {
      // کبوترخانه اصیل ایرانی (برج استوانه‌ای با برجک‌های لانه‌کبوتر در بالا)
      addBox(68, 2.8, 68, 0, 1.4, 0, mats.stone, false);
      addCyl(20, 25, 42, 16, 0, 23.8, 0, mats.kahgel);
      addCyl(22, 21, 3.2, 16, 0, 45.5, 0, mats.brick);
      addCyl(14, 16, 16, 12, 0, 54, 0, mats.kahgelDark);
      addDome(14, 0, 62, 0, lvl >= 2 ? mats.turquoise : mats.kahgel);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        addCyl(3.5, 4.2, 12, 8, Math.cos(ang) * 17, 51, Math.sin(ang) * 17, mats.kahgel);
      }
    }

    else if (type === "livestock_pen") {
      // آغل عمومی با حصار چوبی-خشتی، سایبان و گاو و گوسفندهای متحرک
      const s = 136;
      addBox(s, 2.4, s, 0, 1.2, 0, mats.kahgelDark, false);
      addBox(s, 9, 4, 0, 6.5, -s * 0.5 + 2, mats.wood);
      addBox(s * 0.36, 9, 4, -s * 0.32, 6.5, s * 0.5 - 2, mats.wood);
      addBox(s * 0.36, 9, 4, s * 0.32, 6.5, s * 0.5 - 2, mats.wood);
      addBox(4, 9, s, -s * 0.5 + 2, 6.5, 0, mats.wood);
      addBox(4, 9, s, s * 0.5 - 2, 6.5, 0, mats.wood);
      // سایبان علوفه
      addBox(96, 16, 28, 0, 10.4, -s * 0.5 + 18, mats.kahgel);
      addBox(100, 2.0, 32, 0, 19.2, -s * 0.5 + 18, mats.woodLight);
      addBox(26, 4.5, 12, -30, 4.6, 20, mats.straw);
      // گاوها و گوسفندهای قابل مشاهده با حرکت کوچک
      const animAnimals = [];
      if (!isPreview) {
        [
          { kind: "cow", x: -24, z: 6, r: 0.5 },
          { kind: "cow", x: 24, z: 18, r: -1.2 },
          { kind: "sheep", x: -8, z: 32, r: 1.8 },
          { kind: "sheep", x: 14, z: -4, r: -0.4 },
          { kind: "sheep", x: 34, z: -12, r: 2.3 }
        ].forEach(cfg => {
          const a = createFarmAnimal(THREE, cfg.kind, mats);
          a.mesh.position.set(cfg.x, 2.4, cfg.z);
          a.mesh.rotation.y = cfg.r;
          body.add(a.mesh);
          animAnimals.push({ mesh: a.mesh, head: a.head, baseX: cfg.x, baseZ: cfg.z, phase: Math.random() * 6.28 });
        });
      }
      root.userData.penAnimals = animAnimals;
    }

    else if (type === "stable") {
      // طویله (۴×۳) برای اسب و چهارپایان
      addBox(138, 2.6, 102, 0, 1.3, 0, mats.stone, false);
      addBox(126, 22, 42, 0, 13.6, -24, mats.brick);
      addBox(132, 2.4, 48, 0, 25.4, -24, mats.woodLight);
      [-40, -14, 14, 40].forEach(px => addBox(18, 15, 4, px, 10, -2, mats.voidArch, false));
      addBox(28, 3.6, 10, 0, 4.4, 24, mats.stone, false);
      addBox(24, 1.6, 6, 0, 5.6, 24, mats.water, false);
      addBox(16, 6, 12, -48, 5.6, 24, mats.straw);
      if (!isPreview && window.ABADINO_CITIZENS?.builders?.createDetailedHorseWithRider) {
        const h1 = window.ABADINO_CITIZENS.builders.createDetailedHorseWithRider(THREE, false, false);
        h1.mesh.position.set(-24, 2.8, 14); h1.mesh.scale.setScalar(0.82); body.add(h1.mesh);
        const h2 = window.ABADINO_CITIZENS.builders.createDetailedHorseWithRider(THREE, false, false);
        h2.mesh.position.set(28, 2.8, 18); h2.mesh.rotation.y = -1.2; h2.mesh.scale.setScalar(0.82); body.add(h2.mesh);
      }
    }

    else if (type === "hay_barn") {
      // کاه‌انبار (مشابه انبار ولی با توده‌های کاه زرد و نشانه مشخص کاه)
      addBox(102, 3.0, 102, 0, 1.5, 0, mats.stone, false);
      addBox(74, 24, 62, 0, 15, -10, mats.kahgel);
      addCyl(31, 31, 74, 10, 0, 27, -10, mats.kahgelDark);
      body.children[body.children.length - 1].rotation.z = Math.PI * 0.5;
      addBox(18, 16, 4, 0, 11, 21.5, mats.voidArch, false);
      // نشانه واضح کاه‌انبار: توده‌های بزرگ کاه طلایی جلوی انبار و روی بام
      addBox(24, 11, 14, -24, 8.5, 32, mats.straw);
      addBox(18, 8, 12, 26, 7.0, 32, mats.straw);
      addBox(30, 5, 4, 0, 22, 22, mats.straw, false);
    }

    else if (type === "granary") {
      // انبار غله (با کیسه‌های گندم و جو و نشانه خوشه طلایی)
      addBox(102, 3.0, 102, 0, 1.5, 0, mats.stone, false);
      addBox(74, 26, 62, 0, 16, -10, mats.brick);
      addCyl(31, 31, 74, 10, 0, 29, -10, mats.kahgel);
      body.children[body.children.length - 1].rotation.z = Math.PI * 0.5;
      addBox(18, 16, 4, 0, 11, 21.5, mats.voidArch, false);
      // نشانه واضح انبار غله: کیسه‌های گندم چیده‌شده + نوار طلایی گندم
      [[-26, 32], [-18, 34], [22, 32], [30, 34]].forEach(([sx, sz]) => {
        const sack = new THREE.Mesh(new THREE.SphereGeometry(5.2, 7, 6), mats.sack);
        sack.scale.set(1, 0.85, 1); sack.position.set(sx, 6.8, sz); body.add(sack);
      });
      addBox(28, 4.5, 4, 0, 23, 22, mats.gold, false);
    }

    else if (type === "bazaar") {
      // بازارچه مستطیلی (۶×۳) با سقف گنبدی ردیفی و حجره‌های رنگارنگ
      const w = 210, d = 102;
      addBox(w, 2.8, d, 0, 1.4, 0, mats.stone, false);
      addBox(w - 10, 22, 62, 0, 13.8, 0, mats.brick);
      [-72, -36, 0, 36, 72].forEach(bx => {
        addDome(17, bx, 24.8, 0, mats.kahgel);
        addBox(22, 13, 4, bx, 9.5, 31.5, mats.voidArch, false);
        addBox(24, 2.2, 12, bx, 17.5, 36, (Math.abs(bx) === 36) ? mats.turquoise : mats.red, false);
        addBox(10, 5, 8, bx - 4, 5.2, 38, mats.sack, false);
      });
      addBox(26, 26, 14, -w * 0.5 + 8, 15.8, 0, mats.brickDark);
      addBox(26, 26, 14, w * 0.5 - 8, 15.8, 0, mats.brickDark);
    }

    else if (type === "blacksmith") {
      // آهنگری با کوره شعله‌ور، دودکش و سندان
      addBox(102, 2.8, 102, 0, 1.4, 0, mats.stoneDark, false);
      addBox(72, 22, 54, -8, 13.8, -14, mats.stone);
      addBox(76, 2.2, 58, -8, 25.6, -14, mats.brickDark);
      addCyl(5.5, 7.5, 38, 8, 26, 21.8, -22, mats.brickDark);
      addBox(18, 14, 4, -12, 9.8, 13.5, mats.voidArch, false);
      addBox(10, 7, 10, -12, 6.5, 11, mats.fire, false);
      addBox(12, 7, 7, 18, 6.2, 24, mats.iron);
    }

    else if (type === "bakery") {
      // نانوایی عمومی با تنور گنبدی، دودکش و پیشخوان نان
      addBox(102, 2.8, 102, 0, 1.4, 0, mats.stone, false);
      addBox(76, 22, 56, 0, 13.8, -12, mats.kahgel);
      addDome(18, 0, 24.8, -12, mats.brick);
      addCyl(4.0, 5.5, 30, 8, 24, 18, -24, mats.brickDark);
      addBox(24, 13, 4, 0, 9.5, 16.5, mats.voidArch, false);
      addBox(10, 6, 8, 0, 6.2, 14, mats.fire, false);
      addBox(34, 6.5, 10, 0, 6.0, 26, mats.woodLight);
      addBox(26, 2.2, 6, 0, 10.2, 26, mats.straw, false);
    }

    else if (type === "zurkhaneh") {
      // زورخانه اصیل ایرانی (سردر کوتاه، گنبد هشت‌ضلعی نورگیر و نشان پهلوانی)
      const s = 138;
      addBox(s, 3.0, s, 0, 1.5, 0, mats.stone, false);
      addCyl(46, 50, 24, 8, 0, 15, -4, mats.brick);
      addDome(38, 0, 27, -4, lvl >= 2 ? mats.turquoise : mats.kahgel);
      addCyl(6, 7, 8, 8, 0, 64, -4, mats.gold, false);
      addBox(36, 18, 18, 0, 12, 48, mats.brickDark);
      addBox(14, 11, 20, 0, 8.5, 48, mats.voidArch, false);
      addBox(38, 2.4, 20, 0, 22, 48, mats.turquoise);
    }

    else if (type === "maktab") {
      // مکتب‌خانه سنتی
      addBox(102, 2.8, 102, 0, 1.4, 0, mats.stone, false);
      addBox(82, 22, 46, 0, 13.8, -18, mats.kahgel);
      addBox(86, 2.4, 50, 0, 25.6, -18, mats.turquoise);
      [-28, 0, 28].forEach(wx => addBox(14, 10, 2, wx, 14, 5.5, mats.win, false));
      addBox(24, 2.2, 16, 0, 4.0, 24, mats.stone, false);
      addBox(18, 1.2, 10, 0, 5.0, 24, mats.water, false);
    }

    else if (type === "chaykhaneh") {
      // چای‌خانه سنتی با تخت‌های چوبی، فرش قرمز، سماور و فانوس
      addBox(102, 2.8, 102, 0, 1.4, 0, mats.stone, false);
      addBox(76, 20, 42, 0, 12.8, -22, mats.brick);
      addBox(80, 2.2, 46, 0, 23.6, -22, mats.woodLight);
      addBox(16, 13, 3, 0, 9.5, -0.5, mats.voidArch, false);
      // تخت‌های چوبی با فرش قرمز در حیاط
      [-26, 26].forEach(tx => {
        addBox(24, 4.5, 18, tx, 5.0, 22, mats.wood);
        addBox(22, 1.2, 16, tx, 7.6, 22, mats.red, false);
      });
      // سماور طلایی
      addCyl(2.4, 3.0, 7.5, 8, 0, 6.8, 12, mats.gold, false);
    }

    else if (type === "hosseiniyeh") {
      // حسینیه (۵×۵) با صحن، گنبد، ایوان و پرچم‌های سبز و مشکی
      const s = 172;
      addBox(s, 3.2, s, 0, 1.6, 0, mats.stone, false);
      addBox(s - 14, 28, 56, 0, 17.2, -42, mats.brick);
      addBox(s - 10, 3.0, 60, 0, 32.4, -42, mats.green);
      addDome(24, 0, 33.4, -42, mats.turquoise);
      addBox(44, 34, 16, 0, 20, s * 0.5 - 12, mats.brickDark);
      addBox(22, 20, 18, 0, 13, s * 0.5 - 12, mats.voidArch, false);
      // پرچم‌های مشکی و سبز حسینیه
      [-48, 48].forEach((fx, idx) => {
        addCyl(0.5, 0.6, 32, 6, fx, 19, 26, mats.wood, false);
        addBox(9, 5, 0.5, fx + 4.5, 32, 26, idx === 0 ? mats.black : mats.green, false);
      });
    }

    else if (type === "saqakhaneh") {
      // سقاخانه (۱×۱) با کاشی فیروزه‌ای، طاقچه و سنگاب برنجی
      addBox(34, 2.4, 34, 0, 1.2, 0, mats.stone, false);
      addBox(22, 24, 18, 0, 14.4, -4, mats.turquoise);
      addBox(12, 14, 6, 0, 11.4, 4.5, mats.voidArch, false);
      addCyl(5.5, 6.5, 5.0, 8, 0, 5.0, 8, mats.gold, false);
      addCyl(4.4, 4.4, 1.5, 8, 0, 7.6, 8, mats.water, false);
      addDome(10, 0, 26.4, -4, mats.gold);
    }

    else if (type === "coop") {
      // مرغداری بسته (۲×۳) بدون دیده شدن مرغ‌ها
      addBox(68, 2.6, 102, 0, 1.3, 0, mats.stone, false);
      addBox(56, 18, 86, 0, 11.6, 0, mats.brick);
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(32, 32, 88, 3), mats.woodLight);
      roof.rotation.x = Math.PI * 0.5;
      roof.scale.set(1.0, 1.0, 0.48);
      roof.position.set(0, 26.5, 0);
      if (!isPreview) roof.castShadow = true;
      body.add(roof);
      addBox(14, 12, 3, 0, 8.6, 43.5, mats.wood, false);
      addBox(12, 5, 2, -28.5, 14, -18, mats.win, false);
      addBox(12, 5, 2, -28.5, 14, 18, mats.win, false);
    }

    else if (type === "river_bridge") {
      // پل تاریخی چنددهانه روی رودخانه (عرض ۴ خانه × طول ۶۶ خانه = ۲۳۷۶ واحد از ساحل شمالی تا جنوبی)
      const bw = 4 * 36; // 144
      const bl = 66 * 36; // 2376
      addBox(bw, 5.5, bl, 0, 16, 0, mats.stone, false);
      // جان‌پناه‌های آجری دو طرف پل
      addBox(6, 10, bl, -bw * 0.5 + 3, 23.5, 0, mats.brick, false);
      addBox(6, 10, bl, bw * 0.5 - 3, 23.5, 0, mats.brick, false);
      // پایه‌های قوسی سنگی در طول پل (شبیه سی‌وسه‌پل)
      const pierCount = 13;
      for (let i = 0; i < pierCount; i++) {
        const pz = -bl * 0.46 + (i / (pierCount - 1)) * bl * 0.92;
        addBox(bw + 10, 48, 26, 0, -10, pz, mats.stoneDark, false);
        addBox(10, 16, 10, -bw * 0.5 + 3, 28, pz, mats.brickDark, false);
        addBox(10, 16, 10, bw * 0.5 - 3, 28, pz, mats.brickDark, false);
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

      if (m.userData.spinY) m.userData.spinY.rotation.y += dt * 1.8;
      if (m.userData.spinX) m.userData.spinX.rotation.x += dt * 1.4;

      if (Array.isArray(m.userData.penAnimals)) {
        for (const a of m.userData.penAnimals) {
          const t = nowSec * 1.2 + a.phase;
          a.mesh.position.x = a.baseX + Math.sin(t * 0.6) * 5.5;
          a.mesh.position.z = a.baseZ + Math.cos(t * 0.5) * 4.5;
          if (a.head) a.head.rotation.z = Math.sin(t * 1.8) * 0.16;
        }
      }
    }
  }

  return {
    hasType: (t) => TYPES.has(t),
    createBuildingMesh,
    updateAnimations
  };
})();
