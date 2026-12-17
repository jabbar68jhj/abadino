/* =========================================================
   آبادینو | ماژول کاروان‌ها، آدم‌ها، اسب‌های Low-Poly، شترها و گاری‌ها (village-citizens.js)
   - [جدید] اسب Low-Poly با BufferGeometry دست‌ساز شبیه عکس مرجع (خاکستری، زاویه‌دار، سم سفید)
   - حرکت مردم و کاروان‌ها صرفاً روی راه و تراز دقیق روی ارتفاع سطح راه
   ========================================================= */

window.ABADINO_CITIZENS = (() => {
  const ROAD_SURFACE_Y = 2.65;

  let rootGroup = null;
  let caravans = [];
  let roadWalkers = [];
  let spawnTimer = 28;
  let walkerSpawnTimer = 3.2;
  let threeRef = null;
  let terrainHeightFn = () => 0;
  let shared = null;

  function lpMat(THREE, colorHex, opts = {}) {
    return new THREE.MeshStandardMaterial({
      color: colorHex,
      roughness: opts.roughness !== undefined ? opts.roughness : 0.85,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.05,
      flatShading: true,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide
    });
  }

  function buildFacetedProfileGeo(THREE, pts, depth, bevelSize, bevelThick) {
    const shape = new THREE.Shape();
    shape.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: true, bevelThickness: bevelThick, bevelSize, bevelSegments: 1
    });
    geo.translate(0, 0, -depth * 0.5);
    geo.rotateY(-Math.PI * 0.5);
    geo.computeVertexNormals();
    return geo;
  }

  /* =========================================================
     ✅ [جدید] ساخت هندسه‌ی اسب Low-Poly با BufferGeometry
     هر مثلث جداگانه با رنگ خودش — شبیه عکس مرجع
     ========================================================= */
  function buildHorseBodyGeo(THREE, palette) {
    const positions = [];
    const colors = [];
    const c = new THREE.Color();

    // helper: اضافه کردن یه مثلث با رنگ
    const addTri = (p1, p2, p3, hex) => {
      positions.push(p1[0], p1[1], p1[2]);
      positions.push(p2[0], p2[1], p2[2]);
      positions.push(p3[0], p3[1], p3[2]);
      c.setHex(hex);
      colors.push(c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b);
    };

    // helper: اضافه کردن یه چهارضلعی (۲ مثلث)
    const addQuad = (p1, p2, p3, p4, hex) => {
      addTri(p1, p2, p3, hex);
      addTri(p1, p3, p4, hex);
    };

    const P = palette;
    // ابعاد اسب (واحدها نسبت به scale نهایی 7.4)
    // محور +Z جلو، +Y بالا، +X راست

    // ===== بدن =====
    // کپل (عقب) — ۸ ضلعی
    const rumpBack = [
      [0, 1.68, -0.78],   // بالای کپل
      [0.34, 1.55, -0.72], // راست بالا
      [0.42, 1.32, -0.68], // راست میانه
      [0.34, 1.05, -0.62], // راست پایین
      [0, 0.98, -0.58],   // پایین کپل
      [-0.34, 1.05, -0.62],
      [-0.42, 1.32, -0.68],
      [-0.34, 1.55, -0.72],
    ];
    // پشت (وسط) — ۸ ضلعی
    const midBack = [
      [0, 1.72, -0.15],
      [0.38, 1.58, -0.18],
      [0.44, 1.35, -0.15],
      [0.38, 1.08, -0.12],
      [0, 1.0, -0.10],
      [-0.38, 1.08, -0.12],
      [-0.44, 1.35, -0.15],
      [-0.38, 1.58, -0.18],
    ];
    // سینه (جلو) — ۸ ضلعی
    const chest = [
      [0, 1.78, 0.48],
      [0.36, 1.62, 0.55],
      [0.42, 1.35, 0.62],
      [0.35, 1.05, 0.58],
      [0, 0.95, 0.52],
      [-0.35, 1.05, 0.58],
      [-0.42, 1.35, 0.62],
      [-0.36, 1.62, 0.55],
    ];

    // اتصال کپل به پشت
    for (let i = 0; i < 8; i++) {
      const next = (i + 1) % 8;
      const hex = i % 2 === 0 ? P.bodyDark : P.bodyMid;
      addQuad(rumpBack[i], rumpBack[next], midBack[next], midBack[i], hex);
    }
    // اتصال پشت به سینه
    for (let i = 0; i < 8; i++) {
      const next = (i + 1) % 8;
      const hex = i % 2 === 0 ? P.bodyMid : P.bodyLight;
      addQuad(midBack[i], midBack[next], chest[next], chest[i], hex);
    }
    // پر کردن کپل (عقب)
    for (let i = 1; i < 7; i++) {
      addTri(rumpBack[0], rumpBack[i], rumpBack[i + 1], i % 2 === 0 ? P.bodyDark : P.bodyMid);
    }
    // پر کردن سینه (جلو)
    for (let i = 1; i < 7; i++) {
      addTri(chest[0], chest[i], chest[i + 1], i % 2 === 0 ? P.bodyMid : P.bodyLight);
    }

    // ===== برجستگی‌های عضلانی =====
    // شانه (کتل شانه) — برجستگی روی سینه
    addTri([0.42, 1.35, 0.62], [0.55, 1.42, 0.35], [0.44, 1.35, -0.15], P.bodyLight);
    addTri([-0.42, 1.35, 0.62], [-0.44, 1.35, -0.15], [-0.55, 1.42, 0.35], P.bodyLight);
    // برجستگی ران
    addTri([0.42, 1.32, -0.68], [0.52, 1.45, -0.35], [0.44, 1.35, -0.15], P.bodyLight);
    addTri([-0.42, 1.32, -0.68], [-0.44, 1.35, -0.15], [-0.52, 1.45, -0.35], P.bodyLight);
    // پشته‌ی کمر
    addTri([0, 1.72, -0.15], [0.38, 1.58, -0.18], [0.34, 1.55, -0.72], P.bodyMid);
    addTri([0, 1.72, -0.15], [-0.34, 1.55, -0.72], [-0.38, 1.58, -0.18], P.bodyMid);

    // ===== گردن =====
    // پایین گردن — از سینه به سمت بالا
    const neckBase = [
      [0, 1.78, 0.48],
      [0.36, 1.62, 0.55],
      [0.30, 1.85, 0.62],
      [0, 2.02, 0.58],
      [-0.30, 1.85, 0.62],
      [-0.36, 1.62, 0.55],
    ];
    // وسط گردن
    const neckMid = [
      [0, 2.15, 0.55],
      [0.28, 2.02, 0.62],
      [0.22, 2.25, 0.65],
      [0, 2.38, 0.60],
      [-0.22, 2.25, 0.65],
      [-0.28, 2.02, 0.62],
    ];
    // بالای گردن — نزدیک سر
    const neckTop = [
      [0, 2.48, 0.52],
      [0.22, 2.38, 0.58],
      [0.16, 2.55, 0.62],
      [0, 2.65, 0.58],
      [-0.16, 2.55, 0.62],
      [-0.22, 2.38, 0.58],
    ];

    // اتصال سینه به پایین گردن
    for (let i = 0; i < 6; i++) {
      const next = (i + 1) % 6;
      addQuad(chest[0], chest[1], neckBase[1], neckBase[0], P.bodyMid);
      break;
    }
    // ساده‌تر: اتصال گردن به سینه
    addQuad(chest[0], chest[1], neckBase[1], neckBase[0], P.bodyMid);
    addQuad(chest[1], chest[2], neckBase[2], neckBase[1], P.bodyMid);
    addQuad(chest[2], chest[3], neckBase[3], neckBase[2], P.bodyDark);
    addQuad(chest[3], chest[4], neckBase[4], neckBase[3], P.bodyDark);
    addQuad(chest[4], chest[5], neckBase[5], neckBase[4], P.bodyDark);
    addQuad(chest[5], chest[0], neckBase[0], neckBase[5], P.bodyMid);

    // اتصال پایین گردن به وسط
    for (let i = 0; i < 6; i++) {
      const next = (i + 1) % 6;
      const hex = i % 2 === 0 ? P.bodyDark : P.bodyMid;
      addQuad(neckBase[i], neckBase[next], neckMid[next], neckMid[i], hex);
    }
    // اتصال وسط به بالا
    for (let i = 0; i < 6; i++) {
      const next = (i + 1) % 6;
      const hex = i % 2 === 0 ? P.bodyMid : P.bodyLight;
      addQuad(neckMid[i], neckMid[next], neckTop[next], neckTop[i], hex);
    }

    // ===== یال (Mane) — تکه‌های زاویه‌دار پشت گردن =====
    // ۴ تکه‌ی یال از پایین به بالا
    const maneHex = P.mane;
    // تکه ۱ (پایین)
    addTri([0.05, 2.02, 0.58], [0.18, 2.05, 0.35], [0.05, 2.15, 0.55], maneHex);
    addTri([-0.05, 2.02, 0.58], [-0.05, 2.15, 0.55], [-0.18, 2.05, 0.35], maneHex);
    // تکه ۲
    addTri([0.05, 2.15, 0.55], [0.16, 2.20, 0.35], [0.05, 2.30, 0.52], maneHex);
    addTri([-0.05, 2.15, 0.55], [-0.05, 2.30, 0.52], [-0.16, 2.20, 0.35], maneHex);
    // تکه ۳
    addTri([0.05, 2.30, 0.52], [0.14, 2.38, 0.35], [0.05, 2.48, 0.50], maneHex);
    addTri([-0.05, 2.30, 0.52], [-0.05, 2.48, 0.50], [-0.14, 2.38, 0.35], maneHex);
    // تکه ۴ (بالا)
    addTri([0.05, 2.48, 0.50], [0.12, 2.55, 0.38], [0.05, 2.65, 0.48], maneHex);
    addTri([-0.05, 2.48, 0.50], [-0.05, 2.65, 0.48], [-0.12, 2.55, 0.38], maneHex);

    // ===== سر =====
    // جمجمه — ۶ ضلعی
    const skull = [
      [0, 2.68, 0.45],      // بالا
      [0.18, 2.62, 0.48],   // راست بالا
      [0.20, 2.48, 0.52],   // راست میانه
      [0.14, 2.35, 0.55],   // راست پایین
      [0, 2.30, 0.58],      // پایین
      [-0.14, 2.35, 0.55],
      [-0.20, 2.48, 0.52],
      [-0.18, 2.62, 0.48],
    ];
    // اتصال بالای گردن به جمجمه
    for (let i = 0; i < 6; i++) {
      const next = (i + 1) % 6;
      addQuad(neckTop[i], neckTop[next], skull[next], skull[i], i % 2 === 0 ? P.bodyDark : P.bodyMid);
    }

    // پوزه — ۶ ضلعی باریک‌تر، به سمت جلو
    const muzzle = [
      [0, 2.52, 0.95],
      [0.14, 2.48, 0.92],
      [0.15, 2.35, 0.88],
      [0.10, 2.22, 0.85],
      [0, 2.18, 0.82],
      [-0.10, 2.22, 0.85],
      [-0.15, 2.35, 0.88],
      [-0.14, 2.48, 0.92],
    ];
    // اتصال جمجمه به پوزه
    for (let i = 0; i < 8; i++) {
      const next = (i + 1) % 8;
      addQuad(skull[i], skull[next], muzzle[next], muzzle[i], i % 2 === 0 ? P.bodyMid : P.muzzleDark);
    }
    // پر کردن نوک پوزه
    addTri(muzzle[0], muzzle[2], muzzle[1], P.muzzleDark);
    addTri(muzzle[0], muzzle[3], muzzle[2], P.muzzleDark);
    addTri(muzzle[0], muzzle[4], muzzle[3], P.muzzleDark);
    addTri(muzzle[0], muzzle[5], muzzle[4], P.muzzleDark);
    addTri(muzzle[0], muzzle[6], muzzle[5], P.muzzleDark);
    addTri(muzzle[0], muzzle[7], muzzle[6], P.muzzleDark);

    // ===== گوش‌ها =====
    // گوش چپ
    addTri([0.15, 2.68, 0.48], [0.28, 2.95, 0.42], [0.20, 2.72, 0.55], P.mane);
    addTri([0.15, 2.68, 0.48], [0.20, 2.72, 0.55], [0.28, 2.95, 0.42], P.bodyDark);
    // گوش راست
    addTri([-0.15, 2.68, 0.48], [-0.20, 2.72, 0.55], [-0.28, 2.95, 0.42], P.mane);
    addTri([-0.15, 2.68, 0.48], [-0.28, 2.95, 0.42], [-0.20, 2.72, 0.55], P.bodyDark);

    // ===== چشم‌ها (نقطه‌ی تیره) =====
    // چشم چپ
    addTri([0.21, 2.52, 0.55], [0.19, 2.48, 0.58], [0.20, 2.50, 0.52], 0x0a0a0a);
    // چشم راست
    addTri([-0.21, 2.52, 0.55], [-0.20, 2.50, 0.52], [-0.19, 2.48, 0.58], 0x0a0a0a);

    // ===== بینی (سوراخ‌های سیاه) =====
    addTri([0.08, 2.28, 0.95], [0.04, 2.25, 0.98], [0.08, 2.32, 0.96], 0x0a0a0a);
    addTri([-0.08, 2.28, 0.95], [-0.08, 2.32, 0.96], [-0.04, 2.25, 0.98], 0x0a0a0a);

    // ===== پاها =====
    // helper برای ساخت یه پا
    const addLeg = (sideX, topY, topZ, isFront) => {
      // ران (thigh) — از بدن به پایین
      const thighTop = [
        [sideX, topY, topZ],
        [sideX + 0.18, topY - 0.05, topZ - 0.05],
        [sideX + 0.22, topY - 0.35, topZ - 0.10],
        [sideX + 0.15, topY - 0.55, topZ - 0.12],
        [sideX, topY - 0.60, topZ - 0.10],
        [sideX - 0.15, topY - 0.55, topZ - 0.12],
        [sideX - 0.22, topY - 0.35, topZ - 0.10],
        [sideX - 0.18, topY - 0.05, topZ - 0.05],
      ];
      // اتصال به بدن (ساده: فقط از بالا)
      // کنارهای ران
      for (let i = 0; i < 8; i++) {
        const next = (i + 1) % 8;
        const hex = i % 2 === 0 ? P.bodyDark : P.bodyMid;
        addQuad(thighTop[i], thighTop[next], thighTop[next], thighTop[i], hex);
      }
      // پر کردن بالا و پایین
      for (let i = 1; i < 7; i++) {
        addTri(thighTop[0], thighTop[i], thighTop[i + 1], i % 2 === 0 ? P.bodyDark : P.bodyMid);
        addTri(thighTop[4], thighTop[i + 1], thighTop[i], i % 2 === 0 ? P.bodyDark : P.bodyMid);
      }

      // ساق (gaskin) — از ران به پایین
      const gaskinTop = [
        [sideX, topY - 0.58, topZ - 0.10],
        [sideX + 0.14, topY - 0.62, topZ - 0.12],
        [sideX + 0.16, topY - 0.85, topZ - 0.15],
        [sideX + 0.12, topY - 1.05, topZ - 0.18],
        [sideX, topY - 1.10, topZ - 0.18],
        [sideX - 0.12, topY - 1.05, topZ - 0.18],
        [sideX - 0.16, topY - 0.85, topZ - 0.15],
        [sideX - 0.14, topY - 0.62, topZ - 0.12],
      ];
      for (let i = 0; i < 8; i++) {
        const next = (i + 1) % 8;
        const hex = i % 2 === 0 ? P.bodyMid : P.bodyDark;
        addQuad(gaskinTop[i], gaskinTop[next], gaskinTop[next], gaskinTop[i], hex);
      }
      for (let i = 1; i < 7; i++) {
        addTri(gaskinTop[0], gaskinTop[i], gaskinTop[i + 1], P.bodyDark);
        addTri(gaskinTop[4], gaskinTop[i + 1], gaskinTop[i], P.bodyDark);
      }

      // قلم (cannon) — باریک‌تر
      const cannonTop = [
        [sideX, topY - 1.08, topZ - 0.18],
        [sideX + 0.10, topY - 1.12, topZ - 0.20],
        [sideX + 0.11, topY - 1.35, topZ - 0.22],
        [sideX + 0.08, topY - 1.55, topZ - 0.24],
        [sideX, topY - 1.58, topZ - 0.24],
        [sideX - 0.08, topY - 1.55, topZ - 0.24],
        [sideX - 0.11, topY - 1.35, topZ - 0.22],
        [sideX - 0.10, topY - 1.12, topZ - 0.20],
      ];
      for (let i = 0; i < 8; i++) {
        const next = (i + 1) % 8;
        const hex = i % 2 === 0 ? P.bodyDark : P.bodyDarker;
        addQuad(cannonTop[i], cannonTop[next], cannonTop[next], cannonTop[i], hex);
      }
      for (let i = 1; i < 7; i++) {
        addTri(cannonTop[0], cannonTop[i], cannonTop[i + 1], P.bodyDarker);
        addTri(cannonTop[4], cannonTop[i + 1], cannonTop[i], P.bodyDarker);
      }

      // سم (hoof) — سفید
      const hoofTop = [
        [sideX, topY - 1.56, topZ - 0.24],
        [sideX + 0.12, topY - 1.58, topZ - 0.26],
        [sideX + 0.14, topY - 1.72, topZ - 0.30],
        [sideX + 0.10, topY - 1.80, topZ - 0.34],
        [sideX, topY - 1.82, topZ - 0.34],
        [sideX - 0.10, topY - 1.80, topZ - 0.34],
        [sideX - 0.14, topY - 1.72, topZ - 0.30],
        [sideX - 0.12, topY - 1.58, topZ - 0.26],
      ];
      for (let i = 0; i < 8; i++) {
        const next = (i + 1) % 8;
        addQuad(hoofTop[i], hoofTop[next], hoofTop[next], hoofTop[i], P.hoof);
      }
      for (let i = 1; i < 7; i++) {
        addTri(hoofTop[0], hoofTop[i], hoofTop[i + 1], P.hoof);
        addTri(hoofTop[4], hoofTop[i + 1], hoofTop[i], P.hoof);
      }
    };

    // ۴ پا: جلو-راست، جلو-چپ، عقب-راست، عقب-چپ
    addLeg(0.28, 1.05, 0.50, true);    // جلو-راست
    addLeg(-0.28, 1.05, 0.50, true);   // جلو-چپ
    addLeg(0.28, 1.05, -0.58, false);  // عقب-راست
    addLeg(-0.28, 1.05, -0.58, false); // عقب-چپ

    // ===== دم =====
    // ۳ تکه‌ی دم از کپل به سمت پایین
    // تکه ۱ (بالا)
    addTri([0, 1.68, -0.78], [0.15, 1.65, -0.92], [0, 1.55, -0.95], P.mane);
    addTri([0, 1.68, -0.78], [0, 1.55, -0.95], [-0.15, 1.65, -0.92], P.mane);
    addTri([0.15, 1.65, -0.92], [0, 1.45, -1.15], [0, 1.55, -0.95], P.mane);
    addTri([-0.15, 1.65, -0.92], [-0.15, 1.65, -0.92], [0, 1.45, -1.15], P.mane);
    // تکه ۲ (وسط)
    addTri([0, 1.55, -0.95], [0, 1.45, -1.15], [0.12, 1.25, -1.20], P.mane);
    addTri([0, 1.55, -0.95], [0.12, 1.25, -1.20], [0, 1.30, -1.18], P.mane);
    addTri([0, 1.55, -0.95], [-0.12, 1.25, -1.20], [-0.12, 1.25, -1.20], P.mane);
    // تکه ۳ (پایین)
    addTri([0, 1.45, -1.15], [0.12, 1.25, -1.20], [0.10, 1.05, -1.25], P.mane);
    addTri([0, 1.45, -1.15], [0.10, 1.05, -1.25], [0, 1.08, -1.28], P.mane);
    addTri([0, 1.45, -1.15], [-0.10, 1.05, -1.25], [0.10, 1.05, -1.25], P.mane);
    addTri([0, 1.45, -1.15], [-0.10, 1.05, -1.25], [0, 1.08, -1.28], P.mane);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    return geo;
  }

  function initSharedAssets(THREE) {
    if (shared) return shared;

    const tunicMats = ["#d8c39c", "#2a5c63", "#94362e", "#c48f35", "#384b73", "#456944", "#784434"].map(
      c => lpMat(THREE, c, { roughness: 0.88 })
    );
    const turbanMats = ["#e7dcc5", "#f2ead7", "#d9c298", "#1f5c63", "#9e3428"].map(
      c => lpMat(THREE, c, { roughness: 0.88 })
    );
    const skinPairs = [
      { main: lpMat(THREE, "#bd805e", { roughness: 0.82 }), light: lpMat(THREE, "#d99b73", { roughness: 0.82 }) },
      { main: lpMat(THREE, "#c98d69", { roughness: 0.82 }), light: lpMat(THREE, "#e2a782", { roughness: 0.82 }) },
      { main: lpMat(THREE, "#a96e4d", { roughness: 0.82 }), light: lpMat(THREE, "#c48764", { roughness: 0.82 }) }
    ];

    const vestMat = lpMat(THREE, "#765039", { roughness: 0.88 });
    const guardVestMat = lpMat(THREE, "#374151", { roughness: 0.55, metalness: 0.5 });
    const trimMat = lpMat(THREE, "#b58a54", { roughness: 0.85 });
    const trousersMat = lpMat(THREE, "#806044", { roughness: 0.9 });
    const sashMat = lpMat(THREE, "#873f35", { roughness: 0.86 });
    const hairMat = lpMat(THREE, "#34251f", { roughness: 0.94 });
    const bootMat = lpMat(THREE, "#493326", { roughness: 0.86 });
    const metalMat = lpMat(THREE, "#77766f", { roughness: 0.48, metalness: 0.55 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x211b18 });
    const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf4eadb });
    const shadowMat = new THREE.MeshBasicMaterial({ color: 0x30251d, transparent: true, opacity: 0.18, depthWrite: false });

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
    const lanternGlowMat = new THREE.MeshBasicMaterial({ color: 0xffd26a });

    const carpetMats = [0xa82525, 0x1f676e, 0xc48627, 0x752646].map(c => lpMat(THREE, c));
    const silkMats = [0xd62839, 0x0ea5e9, 0xf59e0b, 0x9333ea, 0x10b981, 0xf43f5e].map(
      c => lpMat(THREE, c, { roughness: 0.55, metalness: 0.15 })
    );

    // ✅ [جدید] پالت‌های اسب Low-Poly خاکستری (شبیه عکس)
    const horseLowPolyPalettes = [
      // اسب سیاه/خاکستری تیره (شبیه عکس)
      {
        bodyDark: 0x2a2a2a,
        bodyDarker: 0x1a1a1a,
        bodyMid: 0x3d3d3d,
        bodyLight: 0x555555,
        muzzleDark: 0x151515,
        mane: 0x0f0f0f,
        hoof: 0xd8d8d8
      },
      // اسب خاکستری متوسط
      {
        bodyDark: 0x4a4a4a,
        bodyDarker: 0x2e2e2e,
        bodyMid: 0x5c5c5c,
        bodyLight: 0x787878,
        muzzleDark: 0x2a2a2a,
        mane: 0x1e1e1e,
        hoof: 0xe0e0e0
      },
      // اسب سفید/خاکستری روشن
      {
        bodyDark: 0x8a8a8a,
        bodyDarker: 0x5a5a5a,
        bodyMid: 0xa0a0a0,
        bodyLight: 0xc0c0c0,
        muzzleDark: 0x555555,
        mane: 0x3a3a3a,
        hoof: 0xf0f0f0
      }
    ];

    // پالت شتر (همون قبلی)
    const camelPalette = {
      main: lpMat(THREE, 0xc99c5d), dark: lpMat(THREE, 0x966e38),
      light: lpMat(THREE, 0xe0ba82), hoof: lpMat(THREE, 0x3d2e1e)
    };

    // ✅ [جدید] هندسه‌های اسب Low-Poly (برای هر پالت یه بار ساخته می‌شه)
    const horseBodyGeos = horseLowPolyPalettes.map(p => buildHorseBodyGeo(THREE, p));
    const horseFacetMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.04,
      flatShading: true,
      side: THREE.DoubleSide
    });

    // هندسه‌های ساده‌ی قدیمی (برای سازگاری با کدهایی که حذف نشدن — ولی دیگه استفاده نمی‌شن)
    const horseRumpGeo = buildFacetedProfileGeo(THREE, [
      [-0.80, 0.16], [-0.52, 0.40], [-0.14, 0.34], [-0.18, -0.22], [-0.56, -0.22], [-0.78, -0.06]
    ], 0.28, 0.08, 0.10);
    const horseMidBackGeo = buildFacetedProfileGeo(THREE, [
      [-0.18, 0.34], [0.22, 0.31], [0.26, -0.24], [-0.20, -0.23]
    ], 0.30, 0.085, 0.105);
    const horseChestGeo = buildFacetedProfileGeo(THREE, [
      [0.20, 0.32], [0.56, 0.44], [0.76, 0.12], [0.64, -0.24], [0.22, -0.25]
    ], 0.27, 0.08, 0.10);
    const horseNeckLowerGeo = buildFacetedProfileGeo(THREE, [
      [-0.16, 0.0], [0.24, -0.10], [0.34, 0.42], [-0.06, 0.42]
    ], 0.15, 0.05, 0.07);
    const horseNeckUpperGeo = buildFacetedProfileGeo(THREE, [
      [-0.08, 0.38], [0.32, 0.38], [0.46, 0.74], [0.24, 0.90], [0.02, 0.78]
    ], 0.13, 0.045, 0.065);
    const horseManeUpperGeo = buildFacetedProfileGeo(THREE, [
      [-0.06, 0.42], [0.06, 0.78], [0.28, 0.94], [0.36, 0.88], [0.14, 0.74]
    ], 0.055, 0.022, 0.03);
    const horseManeLowerGeo = buildFacetedProfileGeo(THREE, [
      [-0.18, 0.20], [-0.08, 0.45], [0.02, 0.45], [-0.08, 0.24]
    ], 0.055, 0.022, 0.03);
    const horseSkullGeo = buildFacetedProfileGeo(THREE, [
      [-0.10, 0.20], [0.12, 0.24], [0.22, 0.02], [0.14, -0.18], [-0.08, -0.12]
    ], 0.12, 0.04, 0.055);
    const horseMuzzleGeo = buildFacetedProfileGeo(THREE, [
      [0.18, 0.06], [0.44, -0.16], [0.36, -0.34], [0.12, -0.16]
    ], 0.095, 0.035, 0.045);
    const horseTailTopGeo = buildFacetedProfileGeo(THREE, [
      [0.0, 0.04], [-0.15, -0.08], [-0.24, -0.44], [-0.12, -0.48], [-0.04, -0.14]
    ], 0.06, 0.025, 0.035);
    const horseTailTipGeo = buildFacetedProfileGeo(THREE, [
      [-0.23, -0.42], [-0.13, -0.46], [-0.02, -0.94], [-0.19, -0.86]
    ], 0.055, 0.022, 0.032);

    shared = {
      icoGeo: new THREE.IcosahedronGeometry(1, 0),
      sphereGeo: new THREE.SphereGeometry(1, 8, 6),
      sphereHeadGeo: new THREE.SphereGeometry(1, 10, 8),
      mats: {
        tunicMats, turbanMats, skinPairs, vestMat, guardVestMat, trimMat,
        trousersMat, sashMat, hairMat, bootMat, metalMat, eyeMat, eyeWhiteMat,
        shadowMat, leatherMat, woodMat, darkWoodMat, crateMat, crateTrimMat,
        ironMat, steelMat, goldTrimMat, guardArmorMat, guardCapeMat, sackMat,
        clayMat, lanternGlowMat, carpetMats, silkMats,
        horseLowPolyPalettes, horseFacetMat, camelPalette
      },
      geos: {
        shadowCircle: new THREE.CircleGeometry(0.72, 12),
        trouserLeg: new THREE.CylinderGeometry(0.205, 0.155, 1.12, 7),
        trouserFold: new THREE.BoxGeometry(0.23, 0.025, 0.018),
        ankleWrap: new THREE.CylinderGeometry(0.16, 0.15, 0.18, 7),
        bootSole: new THREE.BoxGeometry(0.35, 0.045, 0.48),
        tunic: new THREE.CylinderGeometry(0.43, 0.59, 1.65, 9, 1, false),
        collar: new THREE.TorusGeometry(0.205, 0.045, 5, 10),
        placket: new THREE.BoxGeometry(0.055, 0.67, 0.025),
        vestPanel: new THREE.BoxGeometry(0.30, 1.20, 0.105),
        vestPiping: new THREE.BoxGeometry(0.035, 1.13, 0.025),
        waistBelt: new THREE.TorusGeometry(0.47, 0.075, 5, 12),
        sashTail: new THREE.BoxGeometry(0.20, 0.63, 0.075),
        sashBuckle: new THREE.BoxGeometry(0.25, 0.12, 0.045),
        pouch: new THREE.BoxGeometry(0.22, 0.28, 0.16),
        pouchFlap: new THREE.BoxGeometry(0.22, 0.09, 0.035),
        sleeve: new THREE.CylinderGeometry(0.19, 0.145, 0.66, 7),
        forearm: new THREE.CylinderGeometry(0.12, 0.105, 0.36, 6),
        neck: new THREE.CylinderGeometry(0.17, 0.19, 0.30, 7),
        turbanBand: new THREE.TorusGeometry(0.405, 0.052, 5, 12),
        turbanFold: new THREE.BoxGeometry(0.12, 0.24, 0.035),
        helmetSpike: new THREE.ConeGeometry(0.08, 0.38, 6),
        cape: new THREE.PlaneGeometry(1.15, 2.2),
        swordBlade: new THREE.BoxGeometry(0.06, 1.75, 0.16),
        swordGuard: new THREE.BoxGeometry(0.10, 0.10, 0.50),
        shield: new THREE.CylinderGeometry(0.68, 0.68, 0.10, 8),
        staff: new THREE.CylinderGeometry(0.05, 0.06, 3.8, 5),

        // ✅ [جدید] هندسه‌های اسب Low-Poly (آرایه)
        horseBodyGeos,

        // هندسه‌های قدیمی (برای سازگاری)
        horseRumpGeo, horseMidBackGeo, horseChestGeo,
        horseNeckLowerGeo, horseNeckUpperGeo,
        horseManeUpperGeo, horseManeLowerGeo,
        horseSkullGeo, horseMuzzleGeo,
        horseTailTopGeo, horseTailTipGeo,
        horseThigh: new THREE.CylinderGeometry(0.13, 0.072, 0.34, 5),
        horseGaskin: new THREE.CylinderGeometry(0.082, 0.056, 0.28, 5),
        horseCannon: new THREE.CylinderGeometry(0.056, 0.044, 0.28, 5),
        horseSock: new THREE.CylinderGeometry(0.052, 0.068, 0.15, 5),
        horseHoof: new THREE.CylinderGeometry(0.066, 0.088, 0.10, 5),
        horseEar: new THREE.ConeGeometry(0.045, 0.22, 4),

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
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true; parent.add(mesh); return mesh;
  }

  function addEllipsoid(THREE, parent, x, y, z, sx, sy, sz, material, useHeadGeo = false, rz = 0) {
    const s = initSharedAssets(THREE);
    const mesh = new THREE.Mesh(useHeadGeo ? s.sphereHeadGeo : s.sphereGeo, material);
    mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz);
    if (rz) mesh.rotation.z = rz;
    mesh.castShadow = true; parent.add(mesh); return mesh;
  }

  function addShared(geometry, material, parent, x, y, z, rx = 0, ry = 0, rz = 0) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true; parent.add(mesh); return mesh;
  }

  function addPolyBone(THREE, parent, length, radius, material) {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.7, radius, length, 5), material);
    mesh.position.y = -length / 2; mesh.castShadow = true; parent.add(mesh); return mesh;
  }

  function createDetailedHuman(THREE, role = "merchant") {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;

    const skinPair = mats.skinPairs[Math.floor(Math.random() * mats.skinPairs.length)];
    const skin = skinPair.main, skinLight = skinPair.light;
    const tunicMat = role === "guard" ? mats.guardArmorMat : mats.tunicMats[Math.floor(Math.random() * mats.tunicMats.length)];
    const vestMat = role === "guard" ? mats.guardVestMat : mats.vestMat;
    const trimMat = role === "guard" ? mats.goldTrimMat : mats.trimMat;
    const turbanMat = mats.turbanMats[Math.floor(Math.random() * mats.turbanMats.length)];

    const root = new THREE.Group(); root.scale.setScalar(3.2);
    const shadow = new THREE.Mesh(geos.shadowCircle, mats.shadowMat);
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.025; shadow.scale.set(1, 0.56, 1); root.add(shadow);

    const bodyGroup = new THREE.Group(); bodyGroup.position.y = -1.14; root.add(bodyGroup);
    const hips = new THREE.Group(); hips.position.set(0, 2.55, 0); bodyGroup.add(hips);
    const legPivots = [];
    [-1, 1].forEach((side, index) => {
      const pivot = new THREE.Group(); pivot.position.set(side * 0.27, 0, 0); hips.add(pivot); legPivots.push(pivot);
      addShared(geos.trouserLeg, mats.trousersMat, pivot, 0, -0.56, 0);
      addEllipsoid(THREE, pivot, 0, -0.55, 0.015, 0.19, 0.22, 0.18, mats.trousersMat);
      for (let k = 0; k < 2; k++) addShared(geos.trouserFold, trimMat, pivot, 0, -0.78 - k * 0.09, 0.142, 0, 0, (index ? -1 : 1) * 0.08);
      addShared(geos.ankleWrap, trimMat, pivot, 0, -1.11, 0);
      const foot = new THREE.Group(); foot.position.set(0, -1.22, 0.12); pivot.add(foot);
      addEllipsoid(THREE, foot, 0, -0.06, 0.12, 0.19, 0.14, 0.34, mats.bootMat);
      addEllipsoid(THREE, foot, 0, -0.075, 0.34, 0.18, 0.105, 0.18, mats.bootMat);
      addShared(geos.bootSole, trimMat, foot, 0, -0.17, 0.17);
    });

    const torso = new THREE.Group(); torso.position.y = 3.25; bodyGroup.add(torso);
    const tunic = addShared(geos.tunic, tunicMat, torso, 0, 0.05, 0); tunic.scale.z = 0.78;
    addEllipsoid(THREE, torso, 0, 0.77, 0, 0.55, 0.32, 0.43, tunicMat);
    addShared(geos.collar, trimMat, torso, 0, 0.91, 0, Math.PI / 2, 0, 0);
    addShared(geos.placket, trimMat, torso, 0, 0.48, 0.414);
    for (let i = 0; i < 3; i++) addEllipsoid(THREE, torso, 0, 0.69 - i * 0.2, 0.438, 0.035, 0.035, 0.018, mats.metalMat);
    addShared(geos.vestPanel, vestMat, torso, -0.235, 0.22, 0.405, 0, 0, -0.035);
    addShared(geos.vestPanel, vestMat, torso, 0.235, 0.22, 0.405, 0, 0, 0.035);
    [-1, 1].forEach(side => addShared(geos.vestPiping, trimMat, torso, side * 0.37, 0.22, 0.47, 0, 0, side * 0.035));
    for (let i = 0; i < 3; i++) addEllipsoid(THREE, torso, 0, 0.48 - i * 0.28, 0.472, 0.045, 0.045, 0.025, mats.metalMat);

    const belt = addShared(geos.waistBelt, mats.sashMat, torso, 0, -0.46, 0, Math.PI / 2, 0, 0); belt.scale.set(1, 0.78, 1);
    addShared(geos.sashTail, mats.sashMat, torso, 0.31, -0.83, 0.48, 0, 0, -0.17);
    addShared(geos.sashBuckle, mats.metalMat, torso, -0.04, -0.47, 0.49);
    if (role === "guard") addShared(geos.cape, mats.guardCapeMat, torso, 0, -0.15, -0.48, 0.14, 0, 0);

    const armPivots = [];
    [-1, 1].forEach(side => {
      const shoulder = new THREE.Group(); shoulder.position.set(side * 0.52, 0.70, 0); torso.add(shoulder); armPivots.push(shoulder);
      addEllipsoid(THREE, shoulder, 0, 0, 0, 0.22, 0.25, 0.22, vestMat);
      addShared(geos.sleeve, tunicMat, shoulder, side * 0.04, -0.40, 0.008, 0, 0, side * 0.12);
      addEllipsoid(THREE, shoulder, side * 0.08, -0.72, 0.015, 0.15, 0.105, 0.15, trimMat);
      addShared(geos.forearm, skin, shoulder, side * 0.09, -0.93, 0.058, 0.24, 0, 0);
      addEllipsoid(THREE, shoulder, side * 0.10, -1.16, 0.12, 0.115, 0.14, 0.105, skinLight);
      addEllipsoid(THREE, shoulder, side * 0.20, -1.14, 0.17, 0.055, 0.095, 0.06, skin);
    });

    addShared(geos.neck, skin, bodyGroup, 0, 4.25, 0);
    const headPivot = new THREE.Group(); headPivot.position.set(0, 4.86, 0.015); bodyGroup.add(headPivot);
    addEllipsoid(THREE, headPivot, 0, 0, 0, 0.43, 0.53, 0.39, skinLight, true);
    addEllipsoid(THREE, headPivot, -0.425, -0.04, 0, 0.105, 0.16, 0.105, skin);
    addEllipsoid(THREE, headPivot, 0.425, -0.04, 0, 0.105, 0.16, 0.105, skin);
    addEllipsoid(THREE, headPivot, 0, -0.035, 0.365, 0.085, 0.16, 0.10, skinLight);
    addEllipsoid(THREE, headPivot, 0, -0.12, 0.43, 0.105, 0.075, 0.09, skin);

    [-1, 1].forEach(side => {
      addEllipsoid(THREE, headPivot, side * 0.17, 0.085, 0.333, 0.095, 0.078, 0.035, mats.eyeWhiteMat);
      addEllipsoid(THREE, headPivot, side * 0.17, 0.083, 0.365, 0.040, 0.052, 0.022, mats.eyeMat);
      addEllipsoid(THREE, headPivot, side * 0.17, 0.205, 0.345, 0.12, 0.035, 0.035, mats.hairMat, false, side * -0.10);
    });

    addEllipsoid(THREE, headPivot, -0.105, -0.205, 0.37, 0.15, 0.075, 0.075, mats.hairMat, false, -0.18);
    addEllipsoid(THREE, headPivot, 0.105, -0.205, 0.37, 0.15, 0.075, 0.075, mats.hairMat, false, 0.18);
    addEllipsoid(THREE, headPivot, 0, -0.39, 0.20, 0.30, 0.26, 0.25, mats.hairMat);
    addEllipsoid(THREE, headPivot, 0, -0.55, 0.23, 0.17, 0.17, 0.16, mats.hairMat);
    addEllipsoid(THREE, headPivot, 0, 0.36, -0.02, 0.43, 0.18, 0.38, mats.hairMat);

    if (role === "guard") {
      addEllipsoid(THREE, headPivot, 0, 0.32, 0, 0.48, 0.36, 0.44, mats.steelMat, true);
      addShared(geos.helmetSpike, mats.goldTrimMat, headPivot, 0, 0.80, 0);
    } else {
      addEllipsoid(THREE, headPivot, 0, 0.48, -0.015, 0.49, 0.25, 0.43, turbanMat, true);
      addEllipsoid(THREE, headPivot, 0, 0.62, -0.015, 0.37, 0.20, 0.35, turbanMat);
      addShared(geos.turbanBand, trimMat, headPivot, 0, 0.49, 0, Math.PI / 2, 0, 0);
      addShared(geos.turbanFold, trimMat, headPivot, -0.18, 0.59, 0.31, 0, 0, -0.35);
    }

    addShared(geos.pouch, vestMat, torso, -0.40, -0.62, 0.43, 0, 0, -0.12);
    addShared(geos.pouchFlap, trimMat, torso, -0.40, -0.50, 0.53);

    const [leftArm, rightArm] = armPivots;
    const [leftLeg, rightLeg] = legPivots;
    if (role === "guard") {
      const swordGroup = new THREE.Group(); swordGroup.position.set(0.10, -1.16, 0.18); swordGroup.rotation.x = 0.92;
      addShared(geos.swordBlade, mats.steelMat, swordGroup, 0, 0.85, 0);
      addShared(geos.swordGuard, mats.goldTrimMat, swordGroup, 0, 0, 0);
      rightArm.add(swordGroup);
      addShared(geos.shield, mats.guardArmorMat, leftArm, -0.24, -0.95, 0.18, 0, 0, Math.PI * 0.5);
    } else if (role === "merchant") {
      addShared(geos.staff, mats.woodMat, rightArm, 0.10, -0.65, 0.22, 0.12, 0, 0);
    } else if (role === "worker") {
      leftArm.rotation.x = 0.55; rightArm.rotation.x = 0.55;
    } else if (role === "rider") {
      leftLeg.rotation.x = -0.95; leftLeg.rotation.z = -0.42;
      rightLeg.rotation.x = -0.95; rightLeg.rotation.z = 0.42;
      leftArm.rotation.x = -0.75; rightArm.rotation.x = -0.75;
      shadow.visible = false;
    }

    return { mesh: root, bodyPivot: torso, baseTorsoY: 3.25, head: headPivot, leftLeg, rightLeg, leftArm, rightArm, isWalking: true, role };
  }

  // ✅ [جدید] اسب Low-Poly با هندسه‌ی BufferGeometry شبیه عکس مرجع
  function createDetailedHorseWithRider(THREE, hasRider = true, isGuardRider = false) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;

    // انتخاب یه پالت تصادفی
    const palIdx = Math.floor(Math.random() * mats.horseLowPolyPalettes.length);
    const bodyGeo = geos.horseBodyGeos[palIdx];

    const root = new THREE.Group();
    const horse = new THREE.Group();

    const S = 7.4;
    horse.scale.setScalar(S);
    horse.position.y = 0.04 * S;
    root.add(horse);

    // بدنه‌ی اصلی (همه‌ی مثلث‌ها با رنگ‌های مختلف در یه mesh)
    const bodyMesh = new THREE.Mesh(bodyGeo, mats.horseFacetMat);
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    horse.add(bodyMesh);

    // زین و پتو (فقط برای کاروان)
    if (hasRider) {
      const blanket = new THREE.Mesh(geos.saddle, mats.carpetMats[Math.floor(Math.random() * mats.carpetMats.length)]);
      blanket.scale.set(0.18, 0.08, 0.24); blanket.position.set(0, 1.72, -0.02);
      blanket.castShadow = true;
      horse.add(blanket);
      const saddle = new THREE.Mesh(geos.saddle, mats.leatherMat);
      saddle.scale.set(0.16, 0.10, 0.19); saddle.position.set(0, 1.78, -0.02);
      saddle.castShadow = true;
      horse.add(saddle);
    }

    // رایدر
    if (hasRider) {
      const rider = createDetailedHuman(THREE, isGuardRider ? "guard" : "rider");
      rider.mesh.position.set(0, 7.8, -0.1);
      root.add(rider.mesh);
    }

    // ✅ [جدید] برای انیمیشن، فقط یه bodyPivot ساده — پاها داخل هندسه هستن
    // برای اینکه انیمیشن راه رفتن ساده باشه، کل بدن رو کمی بالا-پایین می‌بریم
    return {
      mesh: root,
      bodyPivot: horse,
      baseY: 0.04 * S,
      // برای سازگاری با animateJointedAnimal — پاها دیگه جدا نیستن
      legs: [],
      tail: null,
      tailTip: null,
      neck: null,
      head: null,
      type: "horse"
    };
  }

  // ===== شتر (همون قبلی) =====
  function createDetailedCamel(THREE, hasRider = true, hasCargo = true) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;
    const pal = mats.camelPalette;

    const root = new THREE.Group();
    const camel = new THREE.Group();
    const S = 7.8; camel.scale.setScalar(S); camel.position.y = 0.08 * S; root.add(camel);

    addPolyPart(THREE, camel, 0, 1.52, 0, 0.38, 0.50, 0.84, pal.main);
    addPolyPart(THREE, camel, 0, 1.56, 0.52, 0.36, 0.46, 0.38, pal.light);
    addPolyPart(THREE, camel, 0, 1.50, -0.52, 0.36, 0.44, 0.40, pal.main);
    addPolyPart(THREE, camel, 0, 2.05, -0.04, 0.34, 0.46, 0.46, pal.dark);

    const neck = new THREE.Group(); neck.position.set(0, 1.62, 0.62); camel.add(neck);
    addPolyPart(THREE, neck, 0, 0.12, 0.32, 0.22, 0.26, 0.42, pal.main);
    addPolyPart(THREE, neck, 0, 0.58, 0.52, 0.19, 0.48, 0.22, pal.light);

    const head = new THREE.Group(); head.position.set(0, 1.05, 0.56); neck.add(head);
    addPolyPart(THREE, head, 0, 0, 0.08, 0.22, 0.24, 0.34, pal.main);
    addPolyPart(THREE, head, 0, -0.06, 0.32, 0.16, 0.14, 0.22, pal.light);
    addPolyPart(THREE, head, 0.19, 0.07, 0.10, 0.035, 0.05, 0.045, mats.eyeMat);
    addPolyPart(THREE, head, -0.19, 0.07, 0.10, 0.035, 0.05, 0.045, mats.eyeMat);

    const carpet = new THREE.Mesh(geos.saddle, mats.carpetMats[Math.floor(Math.random() * mats.carpetMats.length)]);
    carpet.scale.set(0.28, 0.12, 0.34); carpet.position.set(0, 2.02, -0.04); camel.add(carpet);

    if (hasCargo) {
      [-0.45, 0.45].forEach(sideX => {
        const pack = new THREE.Mesh(geos.cargoPack, mats.sackMat); pack.scale.set(0.16, 0.16, 0.16); pack.position.set(sideX, 1.78, -0.05); pack.castShadow = true; camel.add(pack);
        const roll = new THREE.Mesh(geos.carpetRoll, mats.carpetMats[Math.floor(Math.random() * mats.carpetMats.length)]); roll.rotation.x = Math.PI * 0.5; roll.scale.set(0.15, 0.14, 0.15); roll.position.set(sideX * 0.9, 2.08, -0.05); camel.add(roll);
      });
      const lantern = new THREE.Mesh(geos.lantern, mats.lanternGlowMat); lantern.scale.setScalar(0.16); lantern.position.set(0, 1.42, 0.88); camel.add(lantern);
    }

    const legs = [];
    [[0.21, 1.28, 0.48], [-0.21, 1.28, 0.48], [0.21, 1.28, -0.50], [-0.21, 1.28, -0.50]].forEach((p, i) => {
      const hipPivot = new THREE.Group(); hipPivot.position.set(p[0], p[1], p[2]); camel.add(hipPivot);
      addPolyBone(THREE, hipPivot, 0.64, 0.12, pal.main);
      const kneePivot = new THREE.Group(); kneePivot.position.set(0, -0.62, 0); hipPivot.add(kneePivot);
      addPolyBone(THREE, kneePivot, 0.62, 0.065, pal.light);
      addPolyPart(THREE, kneePivot, 0, -0.64, 0, 0.13, 0.08, 0.14, pal.hoof);
      legs.push({ hipPivot, kneePivot, phase: (i === 0 || i === 3) ? 0 : Math.PI });
    });

    const tail = new THREE.Group(); tail.position.set(0, 1.72, -0.82); camel.add(tail);
    addPolyPart(THREE, tail, 0, -0.28, -0.08, 0.08, 0.32, 0.08, pal.dark);

    if (hasRider) {
      const rider = createDetailedHuman(THREE, "rider");
      rider.mesh.position.set(0, 11.2, -0.05);
      root.add(rider.mesh);
    }

    return { mesh: root, bodyPivot: camel, baseY: 0.08 * S, neck, head, tail, legs, type: "camel" };
  }

  function createWorkerWithCart(THREE) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;

    const group = new THREE.Group();
    const worker = createDetailedHuman(THREE, "worker");
    worker.mesh.position.set(0, 0, 11.8);
    group.add(worker.mesh);

    const cart = new THREE.Group();
    cart.position.set(0, 3.85, 0);

    const bed = new THREE.Mesh(geos.cartBed, mats.woodMat); bed.castShadow = true; cart.add(bed);
    [-4.3, 4.3].forEach(sx => { const rail = new THREE.Mesh(geos.cartSideRail, mats.darkWoodMat); rail.position.set(sx, 1.35, 0); cart.add(rail); });
    [-7.0, 7.0].forEach(sz => { const rail = new THREE.Mesh(geos.cartFrontRail, mats.darkWoodMat); rail.position.set(0, 1.35, sz); cart.add(rail); });
    [-2.1, 2.1].forEach(hx => { const handle = new THREE.Mesh(geos.cartHandle, mats.darkWoodMat); handle.rotation.x = Math.PI * 0.5; handle.position.set(hx, 1.45, 9.6); cart.add(handle); });

    const crate1 = new THREE.Mesh(geos.crate, mats.crateMat); crate1.position.set(-2.1, 1.5, -4.2); crate1.castShadow = true;
    const crate2 = new THREE.Mesh(geos.crateSmall, mats.crateTrimMat); crate2.position.set(-1.9, 3.4, -4.1); crate2.rotation.y = 0.25; crate2.castShadow = true;
    const crate3 = new THREE.Mesh(geos.crate, mats.crateMat); crate3.position.set(2.0, 1.5, -4.0); crate3.castShadow = true;
    cart.add(crate1, crate2, crate3);

    for (let k = 0; k < 4; k++) {
      const bolt = new THREE.Mesh(geos.silkBolt, mats.silkMats[Math.floor(Math.random() * mats.silkMats.length)]);
      bolt.rotation.z = Math.PI * 0.5; bolt.position.set(0.1, 1.2 + Math.floor(k / 2) * 1.15, -0.6 + (k % 2) * 1.35); bolt.castShadow = true;
      cart.add(bolt);
    }

    const barrel1 = new THREE.Mesh(geos.barrel, mats.darkWoodMat); barrel1.position.set(2.3, 1.85, 3.2);
    const sack1 = new THREE.Mesh(geos.sack, mats.sackMat); sack1.scale.set(1.2, 0.85, 1.35); sack1.position.set(-1.8, 1.45, 3.0);
    const sack2 = new THREE.Mesh(geos.sack, mats.sackMat); sack2.scale.set(1.0, 0.78, 1.15); sack2.position.set(-1.5, 2.55, 2.8);
    const amphora = new THREE.Mesh(geos.amphora, mats.clayMat); amphora.position.set(0.3, 1.75, 4.9);
    cart.add(barrel1, sack1, sack2, amphora);

    const wheels = [];
    [-4.9, 4.9].forEach(wx => {
      const wGroup = new THREE.Group(); wGroup.position.set(wx, -0.35, -0.4);
      const rim = new THREE.Mesh(geos.wheelRim, mats.darkWoodMat); rim.rotation.y = Math.PI * 0.5;
      const iron = new THREE.Mesh(geos.wheelIron, mats.ironMat); iron.rotation.y = Math.PI * 0.5;
      const hub = new THREE.Mesh(geos.wheelHub, mats.steelMat); hub.rotation.z = Math.PI * 0.5;
      wGroup.add(rim, iron, hub);
      for (let sp = 0; sp < 4; sp++) { const spoke = new THREE.Mesh(geos.wheelSpoke, mats.woodMat); spoke.rotation.x = (sp / 4) * Math.PI; wGroup.add(spoke); }
      cart.add(wGroup); wheels.push(wGroup);
    });

    group.add(cart);
    group.scale.setScalar(1.12);
    return { mesh: group, worker, wheels, type: "cart" };
  }

  function animateJointedAnimal(obj, t) {
    if (obj.bodyPivot) obj.bodyPivot.position.y = (obj.baseY || 0) + Math.abs(Math.sin(t)) * 0.22;
    if (obj.legs && obj.legs.length) {
      for (let l = 0; l < obj.legs.length; l++) {
        const item = obj.legs[l];
        item.hipPivot.rotation.x = Math.sin(t + item.phase) * 0.34;
        item.kneePivot.rotation.x = Math.max(0, Math.sin(t + item.phase)) * 0.42;
        if (item.anklePivot) item.anklePivot.rotation.x = -Math.max(0, Math.sin(t + item.phase + 0.5)) * 0.22;
      }
    }
    if (obj.tail) obj.tail.rotation.z = Math.sin(t * 0.7) * 0.16;
    if (obj.tailTip) obj.tailTip.rotation.x = Math.sin(t * 1.1) * 0.14;
    if (obj.neck) obj.neck.rotation.x = Math.sin(t) * 0.05;
  }

  function animateHumanWalk(h, t) {
    if (!h.isWalking) {
      h.leftLeg.rotation.x *= 0.85; h.rightLeg.rotation.x *= 0.85;
      h.leftArm.rotation.x *= 0.85; h.rightArm.rotation.x *= 0.85;
      return;
    }
    const s = Math.sin(t);
    h.leftLeg.rotation.x = s * 0.48; h.rightLeg.rotation.x = -s * 0.48;
    h.leftArm.rotation.x = -s * 0.28; h.rightArm.rotation.x = s * 0.28;
    h.bodyPivot.position.y = (h.baseTorsoY || 3.25) + Math.abs(Math.sin(t * 2)) * 0.035;
    h.bodyPivot.rotation.z = Math.sin(t * 0.5) * 0.018;
    if (h.head) h.head.rotation.z = Math.sin(t * 0.5) * 0.018;
  }

  function spawnCaravan(THREE, startX, dir = 1, size = "large") {
    const caravanGroup = new THREE.Group();
    const laneZ = dir < 0 ? -52 : 52;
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
    for (let i = 0; i < camelCount; i++) addUnit(createDetailedCamel(THREE, i % 2 === 0, true), i % 2 === 0 ? -8 : 8, 34);

    const cartCount = size === "large" ? 4 : 2;
    for (let c = 0; c < cartCount; c++) addUnit(createWorkerWithCart(THREE), c % 2 === 0 ? -10 : 10, 36);

    addUnit(createDetailedHuman(THREE, "merchant"), 12, 20);
    addUnit(createDetailedHuman(THREE, "guard"), -12, 22);
    if (size === "large") {
      addUnit(createDetailedHorseWithRider(THREE, true, false), 10, 30);
      addUnit(createDetailedHuman(THREE, "guard"), 0, 24);
    }

    caravanGroup.position.set(startX, 0, laneZ);
    rootGroup.add(caravanGroup);

    caravans.push({ group: caravanGroup, units, x: startX, z: laneZ, dir, speed: size === "large" ? 14 : 18 });
  }

  function spawnRoadWalkers(THREE, initialX = null) {
    const dir = Math.random() > 0.5 ? 1 : -1;
    const isGroup = Math.random() > 0.45;
    const count = isGroup ? (2 + Math.floor(Math.random() * 2)) : 1;
    const baseSpeed = 12 + Math.random() * 4;
    const startX = initialX !== null ? initialX : (dir > 0 ? -46000 : 46000);
    const baseZ = (dir < 0 ? -86 : 86) + (Math.random() - 0.5) * 10;

    for (let i = 0; i < count; i++) {
      const role = Math.random() > 0.72 ? "guard" : (Math.random() > 0.45 ? "merchant" : "worker");
      const human = createDetailedHuman(THREE, role);
      const wx = startX - dir * i * 11 + (Math.random() - 0.5) * 3;
      const wz = Math.max(-95, Math.min(95, baseZ + (Math.random() - 0.5) * 6));
      const wy = terrainHeightFn(wx, wz) + ROAD_SURFACE_Y;

      human.mesh.rotation.y = dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      human.mesh.position.set(wx, wy, wz);
      rootGroup.add(human.mesh);

      roadWalkers.push({ human, x: wx, z: wz, dir, speed: baseSpeed * (0.95 + Math.random() * 0.1), phase: Math.random() * Math.PI * 2 });
    }
  }

  function buildAll(THREE, opts = {}) {
    threeRef = THREE;
    const { scene, getTerrainHeight } = opts;
    if (typeof getTerrainHeight === "function") terrainHeightFn = getTerrainHeight;

    if (rootGroup && scene) scene.remove(rootGroup);
    rootGroup = new THREE.Group();
    scene.add(rootGroup);
    caravans = [];
    roadWalkers = [];

    spawnCaravan(THREE, -2400, 1, "large");
    spawnCaravan(THREE, 2400, -1, "large");
    spawnTimer = 38;

    for (let k = 0; k < 12; k++) spawnRoadWalkers(THREE, (Math.random() - 0.5) * 76000);
    walkerSpawnTimer = 3.5;
  }

  function update(dt, nowSec, opts = {}) {
    if (!rootGroup || !threeRef) return;
    const { camDist = 5000 } = opts;
    rootGroup.visible = camDist < 85000;
    if (!rootGroup.visible) return;

    spawnTimer -= dt;
    if (spawnTimer <= 0 && caravans.length < 4) {
      const dir = Math.random() > 0.5 ? 1 : -1;
      spawnCaravan(threeRef, dir > 0 ? -48000 : 48000, dir, Math.random() > 0.45 ? "large" : "small");
      spawnTimer = 42 + Math.random() * 26;
    }

    walkerSpawnTimer -= dt;
    if (walkerSpawnTimer <= 0 && roadWalkers.length < 28) {
      spawnRoadWalkers(threeRef, null);
      walkerSpawnTimer = 3.0 + Math.random() * 2.8;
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
        obj.mesh.position.y = terrainHeightFn(worldX, worldZ) + ROAD_SURFACE_Y;

        if (obj.type === "horse" || obj.type === "camel") {
          animateJointedAnimal(obj, t);
        } else if (obj.type === "cart") {
          if (obj.wheels) {
            for (let w = 0; w < obj.wheels.length; w++) obj.wheels[w].rotation.x += (cv.speed * dt) / 3.2;
          }
          if (obj.worker) animateHumanWalk(obj.worker, t * 1.15);
        } else if (obj.leftLeg && obj.rightLeg) {
          animateHumanWalk(obj, t * 1.15);
        }
      }
    }

    for (let w = roadWalkers.length - 1; w >= 0; w--) {
      const rw = roadWalkers[w];
      rw.x += rw.dir * rw.speed * dt;
      const gy = terrainHeightFn(rw.x, rw.z) + ROAD_SURFACE_Y;
      rw.human.mesh.position.set(rw.x, gy, rw.z);
      animateHumanWalk(rw.human, nowSec * (rw.speed * 0.48) + rw.phase);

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
