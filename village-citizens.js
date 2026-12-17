/* =========================================================
   آبادینو | ماژول کاروان‌ها، آدم‌ها، اسب‌های Low-Poly، شترهای Low-Poly و گاری‌ها (village-citizens.js)
   - شتر Low-Poly چندوجهی (~۲۴۰ وجه) با رنگ‌بندی شنی، طلایی و قهوه‌ای مطابق تصویر مرجع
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
      depth,
      bevelEnabled: true,
      bevelThickness: bevelThick,
      bevelSize,
      bevelSegments: 1
    });
    geo.translate(0, 0, -depth * 0.5);
    geo.rotateY(-Math.PI * 0.5);
    geo.computeVertexNormals();
    return geo;
  }

  // ساخت هندسه غیر-ایندکس‌شده با رنگ‌دهی مجزا برای هر وجه (مثلث/چهارضلعی/پنج‌ضلعی)
  function buildPerFaceColoredGeo(THREE, rawFaces, colorHexes, scaleVec = [1, 1, 1]) {
    const positions = [];
    const colors = [];
    const tmpColor = new THREE.Color();

    for (let f = 0; f < rawFaces.length; f++) {
      const poly = rawFaces[f];
      if (!poly || poly.length < 3) continue;
      const hex = colorHexes[f % colorHexes.length];
      tmpColor.setHex(hex);

      // تبدیل چندضلعی (۳، ۴ یا ۵ ضلعی) به مثلث‌های مجزا با فن ساده‌تر از رأس اول
      for (let i = 1; i < poly.length - 1; i++) {
        const tri = [poly[0], poly[i], poly[i + 1]];
        for (let v = 0; v < 3; v++) {
          positions.push(
            tri[v][0] * scaleVec[0],
            tri[v][1] * scaleVec[1],
            tri[v][2] * scaleVec[2]
          );
          colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
        }
      }
    }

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

    const horsePalettes = [
      {
        main: lpMat(THREE, 0x3b3836, { roughness: 0.74 }),
        dark: lpMat(THREE, 0x242220, { roughness: 0.78 }),
        mane: lpMat(THREE, 0x1a1918, { roughness: 0.82 }),
        sock: lpMat(THREE, 0xe2dfd9, { roughness: 0.76 }),
        hoof: lpMat(THREE, 0x9e9a93, { roughness: 0.68 })
      },
      {
        main: lpMat(THREE, 0xebe8e1, { roughness: 0.74 }),
        dark: lpMat(THREE, 0xcfcac0, { roughness: 0.78 }),
        mane: lpMat(THREE, 0xd9d4ca, { roughness: 0.82 }),
        sock: lpMat(THREE, 0xffffff, { roughness: 0.76 }),
        hoof: lpMat(THREE, 0x4a453f, { roughness: 0.68 })
      },
      {
        main: lpMat(THREE, 0x7a4426, { roughness: 0.74 }),
        dark: lpMat(THREE, 0x522c17, { roughness: 0.78 }),
        mane: lpMat(THREE, 0x26140b, { roughness: 0.82 }),
        sock: lpMat(THREE, 0xebe4d8, { roughness: 0.76 }),
        hoof: lpMat(THREE, 0x36241a, { roughness: 0.68 })
      }
    ];

    // متریال Vertex-Color مخصوص شتر با Flat Shading برای شکستگی واضح وجه‌های مجاور
    const camelFacetMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.82,
      metalness: 0.04,
      flatShading: true,
      side: THREE.DoubleSide
    });

    const camelPalette = {
      facetMat: camelFacetMat,
      sandLight: 0xd99b52,
      goldenBrown: 0xc4833b,
      mediumBrown: 0xa86928,
      warmTan: 0xcf8e46,
      darkBrown: 0x7a4919,
      chocolateHoof: 0x382110,
      eyeDark: 0x24170d
    };

    const horseBodyGeo = buildFacetedProfileGeo(THREE, [
      [-0.78, 0.22], [-0.46, 0.38], [0.06, 0.30], [0.46, 0.44],
      [0.74, 0.14], [0.66, -0.22], [0.22, -0.24], [-0.36, -0.20], [-0.74, -0.10]
    ], 0.28, 0.09, 0.11);

    const horseNeckGeo = buildFacetedProfileGeo(THREE, [
      [-0.14, 0.0], [0.22, -0.10], [0.44, 0.56], [0.26, 0.86], [0.02, 0.76], [-0.10, 0.36]
    ], 0.14, 0.055, 0.075);

    const horseManeGeo = buildFacetedProfileGeo(THREE, [
      [-0.18, 0.24], [-0.04, 0.74], [0.22, 0.90], [0.34, 0.86], [0.16, 0.72], [-0.04, 0.32]
    ], 0.05, 0.025, 0.03);

    const horseHeadGeo = buildFacetedProfileGeo(THREE, [
      [-0.08, 0.18], [0.10, 0.22], [0.42, -0.18], [0.34, -0.34], [0.18, -0.32], [-0.06, -0.08]
    ], 0.11, 0.045, 0.06);

    const horseTailGeo = buildFacetedProfileGeo(THREE, [
      [0.0, 0.04], [-0.14, -0.06], [-0.26, -0.44], [-0.18, -0.84], [-0.02, -0.94], [-0.06, -0.48], [0.04, -0.12]
    ], 0.06, 0.03, 0.04);

    // ساخت هندسه‌های چندوجهی شتر (~۲۴۰ وجه روی مدل کامل)
    const camelTorsoAndHumpGeo = buildCamelTorsoHumpGeo(THREE, camelPalette);
    const camelNeckGeo = buildCamelNeckGeo(THREE, camelPalette);
    const camelHeadGeo = buildCamelHeadGeo(THREE, camelPalette);
    const camelUpperLegGeo = buildCamelUpperLegGeo(THREE, camelPalette);
    const camelLowerLegAndFootGeo = buildCamelLowerLegFootGeo(THREE, camelPalette);
    const camelTailGeo = buildCamelTailGeo(THREE, camelPalette);

    shared = {
      icoGeo: new THREE.IcosahedronGeometry(1, 0),
      sphereGeo: new THREE.SphereGeometry(1, 8, 6),
      sphereHeadGeo: new THREE.SphereGeometry(1, 10, 8),
      mats: {
        tunicMats, turbanMats, skinPairs, vestMat, guardVestMat, trimMat,
        trousersMat, sashMat, hairMat, bootMat, metalMat, eyeMat, eyeWhiteMat,
        shadowMat, leatherMat, woodMat, darkWoodMat, crateMat, crateTrimMat,
        ironMat, steelMat, goldTrimMat, guardArmorMat, guardCapeMat, sackMat,
        clayMat, lanternGlowMat, carpetMats, silkMats, horsePalettes, camelPalette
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

        horseBodyGeo, horseNeckGeo, horseManeGeo, horseHeadGeo, horseTailGeo,
        horseUpperLeg: new THREE.CylinderGeometry(0.115, 0.065, 0.56, 5),
        horseLowerLeg: new THREE.CylinderGeometry(0.058, 0.045, 0.44, 5),
        horseSock: new THREE.CylinderGeometry(0.048, 0.062, 0.14, 5),
        horseHoof: new THREE.CylinderGeometry(0.062, 0.082, 0.09, 5),
        horseEar: new THREE.ConeGeometry(0.045, 0.20, 4),

        camelTorsoAndHumpGeo, camelNeckGeo, camelHeadGeo,
        camelUpperLegGeo, camelLowerLegAndFootGeo, camelTailGeo,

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

  // تنه بزرگ و کوهان کوهستانی زاویه‌دار (~۷۶ وجه چندضلعی شامل مثلث و چهارضلعی)
  function buildCamelTorsoHumpGeo(THREE, pal) {
    // محور +Z رو به جلو (سمت گردن و سر) و -Z به سمت عقب و دم
    const faces = [];
    const addSide = (sign) => {
      const x0 = sign * 0.24, x1 = sign * 0.34, x2 = sign * 0.30, x3 = sign * 0.18;
      // کوهان کوهستانی مثلثی برجسته در بخش عقب-وسط
      faces.push(
        [[x2, 1.82, -0.36], [x3, 2.48, -0.14], [x2, 1.84, 0.08]],
        [[x3, 2.48, -0.14], [x1, 1.78, 0.14], [x2, 1.84, 0.08]],
        [[x2, 1.82, -0.36], [x1, 1.62, -0.58], [x3, 2.48, -0.14]],
        [[x1, 1.62, -0.58], [x0, 1.50, -0.84], [x3, 2.48, -0.14]],
        // سطح پشت و کفل و سینه
        [[x3, 2.48, -0.14], [x0, 1.50, -0.84], [x1, 1.32, -0.78]],
        [[x3, 2.48, -0.14], [x1, 1.32, -0.78], [x2, 1.46, -0.24]],
        [[x3, 2.48, -0.14], [x2, 1.46, -0.24], [x1, 1.78, 0.14]],
        [[x1, 1.78, 0.14], [x2, 1.46, -0.24], [x2, 1.44, 0.28]],
        [[x1, 1.78, 0.14], [x2, 1.44, 0.28], [x1, 1.62, 0.56]],
        [[x1, 1.62, 0.56], [x2, 1.44, 0.28], [x1, 1.34, 0.64]],
        // شکم و پهلوی میانی
        [[x1, 1.32, -0.78], [x0, 1.12, -0.66], [x2, 1.46, -0.24]],
        [[x0, 1.12, -0.66], [x1, 1.14, -0.18], [x2, 1.46, -0.24]],
        [[x1, 1.14, -0.18], [x2, 1.44, 0.28], [x2, 1.46, -0.24]],
        [[x1, 1.14, -0.18], [x0, 1.16, 0.24], [x2, 1.44, 0.28]],
        [[x0, 1.16, 0.24], [x1, 1.34, 0.64], [x2, 1.44, 0.28]],
        // سینه جلویی
        [[x0, 1.16, 0.24], [x0, 1.24, 0.72], [x1, 1.34, 0.64]],
        [[x1, 1.62, 0.56], [x1, 1.34, 0.64], [x0, 1.48, 0.78]],
        [[x0, 1.16, 0.24], [x1, 1.34, 0.64], [x0, 1.48, 0.78]]
      );
    };

    addSide(1);
    addSide(-1);

    // تیغه میانی کوهان و پشت و زیر شکم (چهارضلعی و مثلث)
    faces.push(
      [[-0.18, 2.48, -0.14], [0.18, 2.48, -0.14], [0.22, 1.78, 0.14], [-0.22, 1.78, 0.14]],
      [[-0.18, 2.48, -0.14], [0, 1.50, -0.84], [0.18, 2.48, -0.14]],
      [[-0.22, 1.78, 0.14], [0.22, 1.78, 0.14], [0.16, 1.62, 0.56], [-0.16, 1.62, 0.56]],
      [[-0.16, 1.62, 0.56], [0.16, 1.62, 0.56], [0, 1.48, 0.78]],
      [[-0.16, 1.12, -0.66], [0.16, 1.12, -0.66], [0.18, 1.16, 0.24], [-0.18, 1.16, 0.24]],
      [[-0.18, 1.16, 0.24], [0.18, 1.16, 0.24], [0, 1.24, 0.72]]
    );

    const palette = [
      pal.sandLight, pal.goldenBrown, pal.mediumBrown, pal.warmTan, pal.darkBrown
    ];
    return buildPerFaceColoredGeo(THREE, faces, palette, [7.8, 7.8, 7.8]);
  }

  // گردن کشیده و کمی خمیده (باریک در بالا، پهن در پایین نزدیک سینه) (~۳۶ وجه)
  function buildCamelNeckGeo(THREE, pal) {
    // مبدا در (0, 1.48, 0.66) روی سینه شتر
    const pts = [
      // ریشه گردن (پهن‌تر)
      { y: 0.00, z: 0.00, w: 0.22, d: 0.28 },
      // پایین گردن با انحنای ملایم به جلو
      { y: 0.34, z: 0.14, w: 0.18, d: 0.22 },
      // میانه گردن
      { y: 0.68, z: 0.28, w: 0.15, d: 0.18 },
      // بالای گردن (باریک‌تر)
      { y: 1.00, z: 0.36, w: 0.125, d: 0.15 }
    ];

    const faces = [];
    for (let s = 0; s < pts.length - 1; s++) {
      const a = pts[s];
      const b = pts[s + 1];
      const aL = [-a.w, a.y, a.z - a.d * 0.5], aR = [a.w, a.y, a.z - a.d * 0.5];
      const aFL = [-a.w * 0.85, a.y + 0.04, a.z + a.d * 0.5], aFR = [a.w * 0.85, a.y + 0.04, a.z + a.d * 0.5];
      const bL = [-b.w, b.y, b.z - b.d * 0.5], bR = [b.w, b.y, b.z - b.d * 0.5];
      const bFL = [-b.w * 0.85, b.y + 0.04, b.z + b.d * 0.5], bFR = [b.w * 0.85, b.y + 0.04, b.z + b.d * 0.5];

      // هر بخش جانبی به دو مثلث شکسته می‌شود تا وجه‌های مثلثی کشیده واضح باشند
      faces.push(
        [aR, bR, bFR], [aR, bFR, aFR],
        [aL, aFL, bFL], [aL, bFL, bL],
        [aFR, bFR, bFL], [aFR, bFL, aFL],
        [aL, bL, bR], [aL, bR, aR]
      );
    }

    const palette = [pal.goldenBrown, pal.sandLight, pal.mediumBrown, pal.warmTan, pal.darkBrown];
    return buildPerFaceColoredGeo(THREE, faces, palette, [7.8, 7.8, 7.8]);
  }

  // سر زاویه‌دار شتر: پوزه کشیده و کمی پهن، گونه چندوجهی، چشم تیره، گوش تیز و بینی/دهان هندسی (~۳۸ وجه)
  function buildCamelHeadGeo(THREE, pal) {
    // مبدا در بالای گردن
    const faces = [
      // جمجمه و پیشانی زاویه‌دار
      [[-0.12, 0.02, -0.06], [0.12, 0.02, -0.06], [0.10, 0.18, 0.08], [-0.10, 0.18, 0.08]],
      [[-0.10, 0.18, 0.08], [0.10, 0.18, 0.08], [0.08, 0.14, 0.24], [-0.08, 0.14, 0.24]],
      [[-0.12, 0.02, -0.06], [-0.10, 0.18, 0.08], [-0.13, 0.04, 0.12]],
      [[0.12, 0.02, -0.06], [0.13, 0.04, 0.12], [0.10, 0.18, 0.08]],

      // چشم‌های کوچک و تیره در دو طرف سر
      [[-0.125, 0.07, 0.10], [-0.095, 0.09, 0.14], [-0.115, 0.05, 0.15]],
      [[0.125, 0.07, 0.10], [0.115, 0.05, 0.15], [0.095, 0.09, 0.14]],

      // گونه‌های چندوجهی و پوزه کشیده شتر
      [[-0.13, 0.04, 0.12], [-0.10, 0.18, 0.08], [-0.08, 0.14, 0.24], [-0.11, 0.02, 0.26]],
      [[0.13, 0.04, 0.12], [0.11, 0.02, 0.26], [0.08, 0.14, 0.24], [0.10, 0.18, 0.08]],
      [[-0.11, 0.02, 0.26], [-0.08, 0.14, 0.24], [-0.075, 0.03, 0.44]],
      [[0.11, 0.02, 0.26], [0.075, 0.03, 0.44], [0.08, 0.14, 0.24]],

      // پل بینی و جلوی پوزه شتر
      [[-0.08, 0.14, 0.24], [0.08, 0.14, 0.24], [0.075, 0.03, 0.44], [-0.075, 0.03, 0.44]],
      [[-0.075, 0.03, 0.44], [0.075, 0.03, 0.44], [0.09, -0.04, 0.50], [-0.09, -0.04, 0.50]],

      // لب و دهان و فک پایین هندسی
      [[-0.11, 0.02, 0.26], [-0.075, 0.03, 0.44], [-0.09, -0.04, 0.50], [-0.10, -0.07, 0.24]],
      [[0.11, 0.02, 0.26], [0.10, -0.07, 0.24], [0.09, -0.04, 0.50], [0.075, 0.03, 0.44]],
      [[-0.10, -0.07, 0.24], [-0.09, -0.04, 0.50], [0.09, -0.04, 0.50], [0.10, -0.07, 0.24]],
      [[-0.10, -0.07, 0.24], [0.10, -0.07, 0.24], [0.07, -0.13, 0.44], [-0.07, -0.13, 0.44]],
      [[-0.12, 0.02, -0.06], [-0.10, -0.07, 0.24], [-0.07, -0.13, 0.44], [-0.09, -0.14, 0.02]],
      [[0.12, 0.02, -0.06], [0.09, -0.14, 0.02], [0.07, -0.13, 0.44], [0.10, -0.07, 0.24]],
      [[-0.09, -0.14, 0.02], [-0.07, -0.13, 0.44], [0.07, -0.13, 0.44], [0.09, -0.14, 0.02]],

      // دو گوش نوک‌تیز هندسی (چپ و راست)
      [[-0.10, 0.16, 0.02], [-0.21, 0.22, -0.02], [-0.12, 0.11, -0.04]],
      [[-0.10, 0.16, 0.02], [-0.12, 0.11, -0.04], [-0.21, 0.22, -0.02]],
      [[0.10, 0.16, 0.02], [0.12, 0.11, -0.04], [0.21, 0.22, -0.02]],
      [[0.10, 0.16, 0.02], [0.21, 0.22, -0.02], [0.12, 0.11, -0.04]]
    ];

    const colors = faces.map((poly, idx) => {
      // چشم‌ها تیره و بقیه طیف شنی و قهوه‌ای
      if (idx === 4 || idx === 5) return pal.eyeDark;
      const ring = [pal.goldenBrown, pal.sandLight, pal.mediumBrown, pal.warmTan, pal.darkBrown];
      return ring[idx % ring.length];
    });

    return buildPerFaceColoredGeo(THREE, faces, colors, [7.8, 7.8, 7.8]);
  }

  // بخش بالایی پای شتر (ران ضخیم‌تر و مفصل زاویه‌دار) (~۱۲ وجه)
  function buildCamelUpperLegGeo(THREE, pal) {
    const faces = [
      // چهار وجه بدنه ران (پهن‌تر در بالا، جمع‌تر به سمت زانو)
      [[-0.11, 0.00, -0.11], [0.11, 0.00, -0.11], [0.075, -0.58, -0.06], [-0.075, -0.58, -0.06]],
      [[0.11, 0.00, -0.11], [0.11, 0.00, 0.11], [0.075, -0.58, 0.06], [0.075, -0.58, -0.06]],
      [[0.11, 0.00, 0.11], [-0.11, 0.00, 0.11], [-0.075, -0.58, 0.06], [0.075, -0.58, 0.06]],
      [[-0.11, 0.00, 0.11], [-0.11, 0.00, -0.11], [-0.075, -0.58, -0.06], [-0.075, -0.58, 0.06]],
      // شکستگی مثلثی روی مفصل زانو
      [[-0.075, -0.58, -0.06], [0.075, -0.58, -0.06], [0, -0.64, 0.04]],
      [[-0.075, -0.58, 0.06], [0, -0.64, 0.04], [0.075, -0.58, 0.06]]
    ];
    const palette = [pal.sandLight, pal.goldenBrown, pal.mediumBrown, pal.warmTan, pal.darkBrown];
    return buildPerFaceColoredGeo(THREE, faces, palette, [7.8, 7.8, 7.8]);
  }

  // بخش پایینی پای شتر (ساق باریک‌تر و کف پای پهن و قهوه‌ای شکلاتی تیره) (~۱۶ وجه)
  function buildCamelLowerLegFootGeo(THREE, pal) {
    const faces = [
      // ساق باریک شتر
      [[-0.062, 0.00, -0.055], [0.062, 0.00, -0.055], [0.045, -0.54, -0.04], [-0.045, -0.54, -0.04]],
      [[0.062, 0.00, -0.055], [0.062, 0.00, 0.055], [0.045, -0.54, 0.04], [0.045, -0.54, -0.04]],
      [[0.062, 0.00, 0.055], [-0.062, 0.00, 0.055], [-0.045, -0.54, 0.04], [0.045, -0.54, 0.04]],
      [[-0.062, 0.00, 0.055], [-0.062, 0.00, -0.055], [-0.045, -0.54, -0.04], [-0.045, -0.54, 0.04]],

      // کف پای پهن، صاف و قهوه‌ای تیره
      [[-0.045, -0.54, -0.04], [0.045, -0.54, -0.04], [0.115, -0.64, -0.09], [-0.115, -0.64, -0.09]],
      [[0.045, -0.54, -0.04], [0.045, -0.54, 0.04], [0.115, -0.64, 0.14], [0.115, -0.64, -0.09]],
      [[0.045, -0.54, 0.04], [-0.045, -0.54, 0.04], [-0.115, -0.64, 0.14], [0.115, -0.64, 0.14]],
      [[-0.045, -0.54, 0.04], [-0.045, -0.54, -0.04], [-0.115, -0.64, -0.09], [-0.115, -0.64, 0.14]],
      [[-0.115, -0.64, -0.09], [0.115, -0.64, -0.09], [0.115, -0.64, 0.14], [-0.115, -0.64, 0.14]]
    ];

    const colors = faces.map((_, idx) => {
      if (idx < 4) return [pal.goldenBrown, pal.mediumBrown, pal.warmTan, pal.darkBrown][idx];
      return idx % 2 === 0 ? pal.chocolateHoof : pal.darkBrown;
    });
    return buildPerFaceColoredGeo(THREE, faces, colors, [7.8, 7.8, 7.8]);
  }

  // دم باریک و کمی خمیده با نوک تیره (~۸ وجه)
  function buildCamelTailGeo(THREE, pal) {
    const faces = [
      [[-0.035, 0.00, -0.035], [0.035, 0.00, -0.035], [0.025, -0.26, -0.08], [-0.025, -0.26, -0.08]],
      [[-0.025, -0.26, -0.08], [0.025, -0.26, -0.08], [0.015, -0.50, -0.14], [-0.015, -0.50, -0.14]],
      [[-0.015, -0.50, -0.14], [0.015, -0.50, -0.14], [0.00, -0.62, -0.17]]
    ];
    const colors = [pal.mediumBrown, pal.darkBrown, pal.chocolateHoof];
    return buildPerFaceColoredGeo(THREE, faces, colors, [7.8, 7.8, 7.8]);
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

  function createDetailedHorseWithRider(THREE, hasRider = true, isGuardRider = false) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;
    const pal = mats.horsePalettes[Math.floor(Math.random() * mats.horsePalettes.length)];

    const root = new THREE.Group();
    const horse = new THREE.Group();
    const S = 7.4;
    horse.scale.setScalar(S);
    horse.position.y = 0.04 * S;
    root.add(horse);

    addShared(geos.horseBodyGeo, pal.main, horse, 0, 1.32, 0);

    const neck = new THREE.Group();
    neck.position.set(0, 1.48, 0.46);
    horse.add(neck);
    addShared(geos.horseNeckGeo, pal.main, neck, 0, 0, 0);
    addShared(geos.horseManeGeo, pal.mane, neck, 0, 0, 0);

    const head = new THREE.Group();
    head.position.set(0, 0.78, 0.34);
    neck.add(head);
    addShared(geos.horseHeadGeo, pal.dark, head, 0, 0, 0);
    addShared(geos.horseEar, pal.dark, head, 0.075, 0.26, -0.02, -0.18, 0, -0.14);
    addShared(geos.horseEar, pal.dark, head, -0.075, 0.26, -0.02, -0.18, 0, 0.14);

    const blanket = new THREE.Mesh(geos.saddle, mats.carpetMats[Math.floor(Math.random() * mats.carpetMats.length)]);
    blanket.scale.set(0.18, 0.08, 0.24); blanket.position.set(0, 1.66, -0.02);
    const saddle = new THREE.Mesh(geos.saddle, mats.leatherMat);
    saddle.scale.set(0.16, 0.10, 0.19); saddle.position.set(0, 1.72, -0.02);
    horse.add(blanket, saddle);

    const legs = [];
    [[0.16, 1.14, 0.48], [-0.16, 1.14, 0.48], [0.16, 1.14, -0.52], [-0.16, 1.14, -0.52]].forEach((p, i) => {
      const hipPivot = new THREE.Group(); hipPivot.position.set(p[0], p[1], p[2]); horse.add(hipPivot);
      addShared(geos.horseUpperLeg, i < 2 ? pal.main : pal.dark, hipPivot, 0, -0.28, 0);

      const kneePivot = new THREE.Group(); kneePivot.position.set(0, -0.54, 0); hipPivot.add(kneePivot);
      addShared(geos.horseLowerLeg, pal.dark, kneePivot, 0, -0.22, 0);
      addShared(geos.horseSock, pal.sock, kneePivot, 0, -0.47, 0);
      addShared(geos.horseHoof, pal.hoof, kneePivot, 0, -0.56, 0.015);

      legs.push({ hipPivot, kneePivot, phase: (i === 0 || i === 3) ? 0 : Math.PI });
    });

    const tail = new THREE.Group();
    tail.position.set(0, 1.56, -0.78);
    horse.add(tail);
    addShared(geos.horseTailGeo, pal.mane, tail, 0, 0, 0);

    if (hasRider) {
      const rider = createDetailedHuman(THREE, isGuardRider ? "guard" : "rider");
      rider.mesh.position.set(0, 7.8, -0.1);
      root.add(rider.mesh);
    }

    return { mesh: root, bodyPivot: horse, baseY: 0.04 * S, neck, head, tail, legs, type: "horse" };
  }

  // مدل شتر چندوجهی Low-Poly (~۲۴۰ وجه) مطابق تصویر مرجع
  function createDetailedCamel(THREE, hasRider = true, hasCargo = true) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;
    const pal = mats.camelPalette;

    const root = new THREE.Group();
    const camel = new THREE.Group();
    root.add(camel);

    // بدنه و کوهان کوهستانی زاویه‌دار (~۷۶ وجه)
    const torsoMesh = new THREE.Mesh(geos.camelTorsoAndHumpGeo, pal.facetMat);
    torsoMesh.castShadow = true;
    camel.add(torsoMesh);

    // گردن کشیده و کمی خمیده (~۳۶ وجه)
    const neck = new THREE.Group();
    neck.position.set(0, 1.48 * 7.8, 0.66 * 7.8);
    camel.add(neck);
    const neckMesh = new THREE.Mesh(geos.camelNeckGeo, pal.facetMat);
    neckMesh.castShadow = true;
    neck.add(neckMesh);

    // سر، پوزه، گونه‌ها، چشم‌های تیره و گوش‌های نوک‌تیز (~۳۸ وجه)
    const head = new THREE.Group();
    head.position.set(0, 1.00 * 7.8, 0.36 * 7.8);
    neck.add(head);
    const headMesh = new THREE.Mesh(geos.camelHeadGeo, pal.facetMat);
    headMesh.castShadow = true;
    head.add(headMesh);

    // بار یا زین کاروان در صورت فعال بودن
    if (hasCargo) {
      [-0.44 * 7.8, 0.44 * 7.8].forEach(sideX => {
        const pack = new THREE.Mesh(geos.cargoPack, mats.sackMat);
        pack.scale.set(0.78, 0.72, 0.78);
        pack.position.set(sideX, 1.62 * 7.8, -0.25 * 7.8);
        pack.castShadow = true;
        camel.add(pack);
      });
    }

    // چهار پای شتر (~۲۸ وجه در هر پا = ۱۱۲ وجه)
    const legs = [];
    const legCoords = [
      [0.20 * 7.8, 1.24 * 7.8, 0.56 * 7.8],
      [-0.20 * 7.8, 1.24 * 7.8, 0.56 * 7.8],
      [0.20 * 7.8, 1.24 * 7.8, -0.58 * 7.8],
      [-0.20 * 7.8, 1.24 * 7.8, -0.58 * 7.8]
    ];

    legCoords.forEach((p, i) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(p[0], p[1], p[2]);
      camel.add(hipPivot);

      const upperMesh = new THREE.Mesh(geos.camelUpperLegGeo, pal.facetMat);
      upperMesh.castShadow = true;
      hipPivot.add(upperMesh);

      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.60 * 7.8, 0);
      hipPivot.add(kneePivot);

      const lowerMesh = new THREE.Mesh(geos.camelLowerLegAndFootGeo, pal.facetMat);
      lowerMesh.castShadow = true;
      kneePivot.add(lowerMesh);

      legs.push({ hipPivot, kneePivot, phase: (i === 0 || i === 3) ? 0 : Math.PI });
    });

    // دم باریک و خمیده (~۸ وجه)
    const tail = new THREE.Group();
    tail.position.set(0, 1.44 * 7.8, -0.80 * 7.8);
    camel.add(tail);
    const tailMesh = new THREE.Mesh(geos.camelTailGeo, pal.facetMat);
    tailMesh.castShadow = true;
    tail.add(tailMesh);

    if (hasRider) {
      const rider = createDetailedHuman(THREE, "rider");
      rider.mesh.position.set(0, 11.4, -0.15 * 7.8);
      root.add(rider.mesh);
    }

    return { mesh: root, bodyPivot: camel, baseY: 0, neck, head, tail, legs, type: "camel" };
  }

  function createWorkerWithCart(THREE) {
    const s = initShared
