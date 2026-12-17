/* =========================================================
   آبادینو | ماژول کاروان‌ها، آدم‌ها، اسب‌های Low-Poly، شترهای Low-Poly و گاری‌ها (village-citizens.js)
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

  function buildPerFaceColoredGeo(THREE, rawFaces, colorHexes, scaleVec = [1, 1, 1]) {
    const positions = [];
    const colors = [];
    const tmpColor = new THREE.Color();

    for (let f = 0; f < rawFaces.length; f++) {
      const poly = rawFaces[f];
      if (!poly || poly.length < 3) continue;
      tmpColor.setHex(colorHexes[f % colorHexes.length]);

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
    geo.computeBoundingSphere();
    return geo;
  }

  function buildCamelTorsoHumpGeo(THREE, pal) {
    const faces = [];
    const addSide = (sign) => {
      const x0 = sign * 0.24, x1 = sign * 0.34, x2 = sign * 0.30, x3 = sign * 0.18;
      faces.push(
        [[x2, 1.82, -0.36], [x3, 2.48, -0.14], [x2, 1.84, 0.08]],
        [[x3, 2.48, -0.14], [x1, 1.78, 0.14], [x2, 1.84, 0.08]],
        [[x2, 1.82, -0.36], [x1, 1.62, -0.58], [x3, 2.48, -0.14]],
        [[x1, 1.62, -0.58], [x0, 1.50, -0.84], [x3, 2.48, -0.14]],
        [[x3, 2.48, -0.14], [x0, 1.50, -0.84], [x1, 1.32, -0.78]],
        [[x3, 2.48, -0.14], [x1, 1.32, -0.78], [x2, 1.46, -0.24]],
        [[x3, 2.48, -0.14], [x2, 1.46, -0.24], [x1, 1.78, 0.14]],
        [[x1, 1.78, 0.14], [x2, 1.46, -0.24], [x2, 1.44, 0.28]],
        [[x1, 1.78, 0.14], [x2, 1.44, 0.28], [x1, 1.62, 0.56]],
        [[x1, 1.62, 0.56], [x2, 1.44, 0.28], [x1, 1.34, 0.64]],
        [[x1, 1.32, -0.78], [x0, 1.12, -0.66], [x2, 1.46, -0.24]],
        [[x0, 1.12, -0.66], [x1, 1.14, -0.18], [x2, 1.46, -0.24]],
        [[x1, 1.14, -0.18], [x2, 1.44, 0.28], [x2, 1.46, -0.24]],
        [[x1, 1.14, -0.18], [x0, 1.16, 0.24], [x2, 1.44, 0.28]],
        [[x0, 1.16, 0.24], [x1, 1.34, 0.64], [x2, 1.44, 0.28]],
        [[x0, 1.16, 0.24], [x0, 1.24, 0.72], [x1, 1.34, 0.64]],
        [[x1, 1.62, 0.56], [x1, 1.34, 0.64], [x0, 1.48, 0.78]],
        [[x0, 1.16, 0.24], [x1, 1.34, 0.64], [x0, 1.48, 0.78]]
      );
    };
    addSide(1);
    addSide(-1);
    faces.push(
      [[-0.18, 2.48, -0.14], [0.18, 2.48, -0.14], [0.22, 1.78, 0.14], [-0.22, 1.78, 0.14]],
      [[-0.18, 2.48, -0.14], [0, 1.50, -0.84], [0.18, 2.48, -0.14]],
      [[-0.22, 1.78, 0.14], [0.22, 1.78, 0.14], [0.16, 1.62, 0.56], [-0.16, 1.62, 0.56]],
      [[-0.16, 1.62, 0.56], [0.16, 1.62, 0.56], [0, 1.48, 0.78]],
      [[-0.16, 1.12, -0.66], [0.16, 1.12, -0.66], [0.18, 1.16, 0.24], [-0.18, 1.16, 0.24]],
      [[-0.18, 1.16, 0.24], [0.18, 1.16, 0.24], [0, 1.24, 0.72]]
    );
    const palette = [pal.sandLight, pal.goldenBrown, pal.mediumBrown, pal.warmTan, pal.darkBrown];
    return buildPerFaceColoredGeo(THREE, faces, palette, [7.8, 7.8, 7.8]);
  }

  function buildCamelNeckGeo(THREE, pal) {
    const pts = [
      { y: 0.00, z: 0.00, w: 0.22, d: 0.28 },
      { y: 0.34, z: 0.14, w: 0.18, d: 0.22 },
      { y: 0.68, z: 0.28, w: 0.15, d: 0.18 },
      { y: 1.00, z: 0.36, w: 0.125, d: 0.15 }
    ];
    const faces = [];
    for (let s = 0; s < pts.length - 1; s++) {
      const a = pts[s], b = pts[s + 1];
      const aL = [-a.w, a.y, a.z - a.d * 0.5], aR = [a.w, a.y, a.z - a.d * 0.5];
      const aFL = [-a.w * 0.85, a.y + 0.04, a.z + a.d * 0.5], aFR = [a.w * 0.85, a.y + 0.04, a.z + a.d * 0.5];
      const bL = [-b.w, b.y, b.z - b.d * 0.5], bR = [b.w, b.y, b.z - b.d * 0.5];
      const bFL = [-b.w * 0.85, b.y + 0.04, b.z + b.d * 0.5], bFR = [b.w * 0.85, b.y + 0.04, b.z + b.d * 0.5];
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

  function buildCamelHeadGeo(THREE, pal) {
    const faces = [
      [[-0.12, 0.02, -0.06], [0.12, 0.02, -0.06], [0.10, 0.18, 0.08], [-0.10, 0.18, 0.08]],
      [[-0.10, 0.18, 0.08], [0.10, 0.18, 0.08], [0.08, 0.14, 0.24], [-0.08, 0.14, 0.24]],
      [[-0.12, 0.02, -0.06], [-0.10, 0.18, 0.08], [-0.13, 0.04, 0.12]],
      [[0.12, 0.02, -0.06], [0.13, 0.04, 0.12], [0.10, 0.18, 0.08]],
      [[-0.125, 0.07, 0.10], [-0.095, 0.09, 0.14], [-0.115, 0.05, 0.15]],
      [[0.125, 0.07, 0.10], [0.115, 0.05, 0.15], [0.095, 0.09, 0.14]],
      [[-0.13, 0.04, 0.12], [-0.10, 0.18, 0.08], [-0.08, 0.14, 0.24], [-0.11, 0.02, 0.26]],
      [[0.13, 0.04, 0.12], [0.11, 0.02, 0.26], [0.08, 0.14, 0.24], [0.10, 0.18, 0.08]],
      [[-0.11, 0.02, 0.26], [-0.08, 0.14, 0.24], [-0.075, 0.03, 0.44]],
      [[0.11, 0.02, 0.26], [0.075, 0.03, 0.44], [0.08, 0.14, 0.24]],
      [[-0.08, 0.14, 0.24], [0.08, 0.14, 0.24], [0.075, 0.03, 0.44], [-0.075, 0.03, 0.44]],
      [[-0.075, 0.03, 0.44], [0.075, 0.03, 0.44], [0.09, -0.04, 0.50], [-0.09, -0.04, 0.50]],
      [[-0.11, 0.02, 0.26], [-0.075, 0.03, 0.44], [-0.09, -0.04, 0.50], [-0.10, -0.07, 0.24]],
      [[0.11, 0.02, 0.26], [0.10, -0.07, 0.24], [0.09, -0.04, 0.50], [0.075, 0.03, 0.44]],
      [[-0.10, -0.07, 0.24], [-0.09, -0.04, 0.50], [0.09, -0.04, 0.50], [0.10, -0.07, 0.24]],
      [[-0.10, -0.07, 0.24], [0.10, -0.07, 0.24], [0.07, -0.13, 0.44], [-0.07, -0.13, 0.44]],
      [[-0.12, 0.02, -0.06], [-0.10, -0.07, 0.24], [-0.07, -0.13, 0.44], [-0.09, -0.14, 0.02]],
      [[0.12, 0.02, -0.06], [0.09, -0.14, 0.02], [0.07, -0.13, 0.44], [0.10, -0.07, 0.24]],
      [[-0.09, -0.14, 0.02], [-0.07, -0.13, 0.44], [0.07, -0.13, 0.44], [0.09, -0.14, 0.02]],
      [[-0.10, 0.16, 0.02], [-0.21, 0.22, -0.02], [-0.12, 0.11, -0.04]],
      [[-0.10, 0.16, 0.02], [-0.12, 0.11, -0.04], [-0.21, 0.22, -0.02]],
      [[0.10, 0.16, 0.02], [0.12, 0.11, -0.04], [0.21, 0.22, -0.02]],
      [[0.10, 0.16, 0.02], [0.21, 0.22, -0.02], [0.12, 0.11, -0.04]]
    ];
    const colors = faces.map((_, idx) => {
      if (idx === 4 || idx === 5) return pal.eyeDark;
      return [pal.goldenBrown, pal.sandLight, pal.mediumBrown, pal.warmTan, pal.darkBrown][idx % 5];
    });
    return buildPerFaceColoredGeo(THREE, faces, colors, [7.8, 7.8, 7.8]);
  }

  function buildCamelUpperLegGeo(THREE, pal) {
    const faces = [
      [[-0.11, 0.00, -0.11], [0.11, 0.00, -0.11], [0.075, -0.58, -0.06], [-0.075, -0.58, -0.06]],
      [[0.11, 0.00, -0.11], [0.11, 0.00, 0.11], [0.075, -0.58, 0.06], [0.075, -0.58, -0.06]],
      [[0.11, 0.00, 0.11], [-0.11, 0.00, 0.11], [-0.075, -0.58, 0.06], [0.075, -0.58, 0.06]],
      [[-0.11, 0.00, 0.11], [-0.11, 0.00, -0.11], [-0.075, -0.58, -0.06], [-0.075, -0.58, 0.06]],
      [[-0.075, -0.58, -0.06], [0.075, -0.58, -0.06], [0, -0.64, 0.04]],
      [[-0.075, -0.58, 0.06], [0, -0.64, 0.04], [0.075, -0.58, 0.06]]
    ];
    const palette = [pal.sandLight, pal.goldenBrown, pal.mediumBrown, pal.warmTan, pal.darkBrown];
    return buildPerFaceColoredGeo(THREE, faces, palette, [7.8, 7.8, 7.8]);
  }

  function buildCamelLowerLegFootGeo(THREE, pal) {
    const faces = [
      [[-0.062, 0.00, -0.055], [0.062, 0.00, -0.055], [0.045, -0.54, -0.04], [-0.045, -0.54, -0.04]],
      [[0.062, 0.00, -0.055], [0.062, 0.00, 0.055], [0.045, -0.54, 0.04], [0.045, -0.54, -0.04]],
      [[0.062, 0.00, 0.055], [-0.062, 0.00, 0.055], [-0.045, -0.54, 0.04], [0.045, -0.54, 0.04]],
      [[-0.062, 0.00, 0.055], [-0.062, 0.00, -0.055], [-0.045, -0.54, -0.04], [-0.045, -0.54, 0.04]],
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

  function buildCamelTailGeo(THREE, pal) {
    const faces = [
      [[-0.035, 0.00, -0.035], [0.035, 0.00, -0.035], [0.025, -0.26, -0.08], [-0.025, -0.26, -0.08]],
      [[-0.025, -0.26, -0.08], [0.025, -0.26, -0.08], [0.015, -0.50, -0.14], [-0.015, -0.50, -0.14]],
      [[-0.015, -0.50, -0.14], [0.015, -0.50, -0.14], [0.00, -0.62, -0.17]]
    ];
    return buildPerFaceColoredGeo(THREE, faces, [pal.mediumBrown, pal.darkBrown, pal.chocolateHoof], [7.8, 7.8, 7.8]);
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
        camelTorsoAndHumpGeo: buildCamelTorsoHumpGeo(THREE, camelPalette),
        camelNeckGeo: buildCamelNeckGeo(THREE, camelPalette),
        camelHeadGeo: buildCamelHeadGeo(THREE, camelPalette),
        camelUpperLegGeo: buildCamelUpperLegGeo(THREE, camelPalette),
        camelLowerLegAndFootGeo: buildCamelLowerLegFootGeo(THREE, camelPalette),
        camelTailGeo: buildCamelTailGeo(THREE, camelPalette),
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

  function createDetailedCamel(THREE, hasRider = true, hasCargo = true) {
    const s = initSharedAssets(THREE);
    const { mats, geos } = s;
    const pal = mats.camelPalette;

    const root = new THREE.Group();
    const camel = new THREE.Group();
    root.add(camel);

    const torsoMesh = new THREE.Mesh(geos.camelTorsoAndHumpGeo, pal.facetMat);
    torsoMesh.castShadow = true;
    torsoMesh.frustumCulled = false;
    camel.add(torsoMesh);

    const neck = new THREE.Group();
    neck.position.set(0, 1.48 * 7.8, 0.66 * 7.8);
    camel.add(neck);
    const neckMesh = new THREE.Mesh(geos.camelNeckGeo, pal.facetMat);
    neckMesh.castShadow = true;
    neckMesh.frustumCulled = false;
    neck.add(neckMesh);

    const head = new THREE.Group();
    head.position.set(0, 1.00 * 7.8, 0.36 * 7.8);
    neck.add(head);
    const headMesh = new THREE.Mesh(geos.camelHeadGeo, pal.facetMat);
    headMesh.castShadow = true;
    headMesh.frustumCulled = false;
    head.add(headMesh);

    if (hasCargo) {
      [-0.44 * 7.8, 0.44 * 7.8].forEach(sideX => {
        const pack = new THREE.Mesh(geos.cargoPack, mats.sackMat);
        pack.scale.set(0.78, 0.72, 0.78);
        pack.position.set(sideX, 1.62 * 7.8, -0.25 * 7.8);
        pack.castShadow = true;
        camel.add(pack);
      });
    }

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
      upperMesh.frustumCulled = false;
      hipPivot.add(upperMesh);

      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.60 * 7.8, 0);
      hipPivot.add(kneePivot);

      const lowerMesh = new THREE.Mesh(geos.camelLowerLegAndFootGeo, pal.facetMat);
      lowerMesh.castShadow = true;
      lowerMesh.frustumCulled = false;
      kneePivot.add(lowerMesh);

      legs.push({ hipPivot, kneePivot, phase: (i === 0 || i === 3) ? 0 : Math.PI });
    });

    const tail = new THREE.Group();
    tail.position.set(0, 1.44 * 7.8, -0.80 * 7.8);
    camel.add(tail);
    const tailMesh = new THREE.Mesh(geos.camelTailGeo, pal.facetMat);
    tailMesh.castShadow = true;
    tailMesh.frustumCulled = false;
    tail.add(tailMesh);

    if (hasRider) {
      const rider = createDetailedHuman(THREE, "rider");
      rider.mesh.position.set(0, 11.4, -0.15 * 7.8);
      root.add(rider.mesh);
    }

    return { mesh: root, bodyPivot: camel, baseY: 0, neck, head, tail, legs, type: "camel" };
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
      if (!unitObj || !unitObj.mesh) return;
      unitObj.mesh.position.set(xOff, 0, zCursor);
      caravanGroup.add(unitObj.mesh);
      units.push({ obj: unitObj, localX: xOff, localZ: zCursor, phase: Math.random() * 10 });
      zCursor -= zGap;
    };

    addUnit(createDetailedHorseWithRider(THREE, true, true), 0, 30);

    const camelCount = size === "large" ? 4 : 2;
    for (let i = 0; i < camelCount; i++) {
      try {
        addUnit(createDetailedCamel(THREE, i % 2 === 0, true), i % 2 === 0 ? -8 : 8, 34);
      } catch (e) {}
    }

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

    spawnCaravan(THREE, -220, 1, "large");
    spawnCaravan(THREE, 220, -1, "large");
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
