/* =========================================================
   آبادینو | ماژول مستقل حیات‌وحش، حیوانات اهلی و کاروان‌های جاده (village-wildlife.js)
   - کاروان‌های تجاری منظم روی وسط جاده رفت‌وآمد با پاهای کاملاً روی سطح جاده
   - عدم ورود گله‌های دشت به روی خط جاده
   ========================================================= */

window.ABADINO_WILDLIFE = (() => {
  let rootGroup = null;
  let wildlifeList = [];
  let caravanCamels = [];
  let birdsList = [];
  let butterfliesList = [];

  function buildAll(THREE, opts) {
    const {
      scene,
      valleyCenterX = 0,
      valleyCenterZ = 0,
      valleyHalf = 50000,
      habitableHalfSize = 4500,
      getTerrainHeight,
      riverCenterZ,
      riverHalfWidth,
      squareDistFromCenter
    } = opts;

    if (rootGroup && scene) {
      scene.remove(rootGroup);
    }
    rootGroup = new THREE.Group();
    scene.add(rootGroup);

    wildlifeList = [];
    caravanCamels = [];
    birdsList = [];
    butterfliesList = [];

    const darkEyeMat = new THREE.MeshStandardMaterial({ color: 0x120d09, roughness: 0.12, metalness: 0.25 });
    const hoofMat = new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 0.34, metalness: 0.12 });
    const muzzleDarkMat = new THREE.MeshStandardMaterial({ color: 0x261c16, roughness: 0.5 });
    const nostrilMat = new THREE.MeshStandardMaterial({ color: 0x110b08, roughness: 0.6 });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0x2a221c, roughness: 0.48, metalness: 0.08 });

    const maxRiverX = valleyHalf - 2500;
    const minValleyZ = -34000;
    const maxValleyZ = 44000;

    function pickInPlain() {
      let x = (Math.random() - 0.5) * (valleyHalf * 1.72);
      let z = minValleyZ + Math.random() * (maxValleyZ - minValleyZ);
      // دوری از محدوده آبادی
      if (squareDistFromCenter(x, z) < habitableHalfSize + 1100) {
        if (Math.random() > 0.5) x += (x >= 0 ? 1 : -1) * (habitableHalfSize + 1800);
        else z += (z >= valleyCenterZ ? 1 : -1) * (habitableHalfSize + 1800);
      }
      // دوری از حریم جاده اصلی (z = 0)
      if (Math.abs(z - valleyCenterZ) < 1200) {
        z += (z >= valleyCenterZ ? 1 : -1) * 1400;
      }
      return { x, z };
    }

    // =====================================================
    // ۱. ماهی‌های بزرگ و واضح در رودخانه جنوب (۱۴۰ قطعه)
    // =====================================================
    const fishBaseGeo = new THREE.SphereGeometry(2.4, 16, 12);
    const fishFinGeo = new THREE.ConeGeometry(1.45, 3.2, 6);
    const fishSpotGeo = new THREE.SphereGeometry(0.28, 6, 6);
    const fishEyeGeo = new THREE.SphereGeometry(0.34, 8, 8);

    const fishSpecies = [
      {
        bodyMat: new THREE.MeshStandardMaterial({ color: 0x4f7d60, roughness: 0.2, metalness: 0.45 }),
        bellyMat: new THREE.MeshStandardMaterial({ color: 0xe2ece5, roughness: 0.26 }),
        finMat: new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.28, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
        spotMat: new THREE.MeshBasicMaterial({ color: 0xdc2626 }),
        spots: true,
        scale: [0.58, 0.88, 2.55]
      },
      {
        bodyMat: new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.2, metalness: 0.45 }),
        bellyMat: new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.26 }),
        finMat: new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.28, transparent: true, opacity: 0.9, side: THREE.DoubleSide }),
        spotMat: null,
        spots: false,
        scale: [0.72, 1.04, 2.3]
      },
      {
        bodyMat: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.18, metalness: 0.5 }),
        bellyMat: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22 }),
        finMat: new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.28, transparent: true, opacity: 0.88, side: THREE.DoubleSide }),
        spotMat: null,
        spots: false,
        scale: [0.54, 0.84, 2.65]
      }
    ];

    for (let i = 0; i < 140; i++) {
      const sp = fishSpecies[i % fishSpecies.length];
      const fGrp = new THREE.Group();

      const body = new THREE.Mesh(fishBaseGeo, sp.bodyMat);
      body.scale.set(sp.scale[0], sp.scale[1], sp.scale[2]);
      fGrp.add(body);

      const belly = new THREE.Mesh(fishBaseGeo, sp.bellyMat);
      belly.scale.set(sp.scale[0] * 0.85, sp.scale[1] * 0.52, sp.scale[2] * 0.88);
      belly.position.set(0, -0.65, 0.12);
      fGrp.add(belly);

      if (sp.spots && sp.spotMat) {
        for (let s = 0; s < 4; s++) {
          [-1, 1].forEach(side => {
            const spot = new THREE.Mesh(fishSpotGeo, sp.spotMat);
            spot.position.set(side * sp.scale[0] * 2.32, 0.35 + (s % 2) * 0.4, -1.7 + s * 1.3);
            fGrp.add(spot);
          });
        }
      }

      [-1, 1].forEach(ex => {
        const eye = new THREE.Mesh(fishEyeGeo, darkEyeMat);
        eye.position.set(ex * sp.scale[0] * 1.85, 0.45, sp.scale[2] * 1.15);
        fGrp.add(eye);
      });

      const dorsal = new THREE.Mesh(fishFinGeo, sp.finMat);
      dorsal.scale.set(0.18, 1.05, 1.3);
      dorsal.position.set(0, 2.2, -0.3);
      dorsal.rotation.x = -0.55;
      fGrp.add(dorsal);

      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 0, -sp.scale[2] * 2.25);
      [-1, 1].forEach(up => {
        const lobe = new THREE.Mesh(fishFinGeo, sp.finMat);
        lobe.scale.set(0.14, 1.12, 0.82);
        lobe.position.set(0, up * 0.75, -1.25);
        lobe.rotation.x = up > 0 ? -1.15 : -2.0;
        tailPivot.add(lobe);
      });
      fGrp.add(tailPivot);

      const x = (Math.random() - 0.5) * (maxRiverX * 1.9);
      const rw = typeof riverHalfWidth === "function" ? riverHalfWidth(x) : 1100;
      const z = riverCenterZ(x) + (Math.random() - 0.5) * (rw * 1.4);
      fGrp.position.set(x, -7.8 + Math.random() * 2.0, z);
      fGrp.scale.setScalar(2.4 + Math.random() * 1.2);
      rootGroup.add(fGrp);

      wildlifeList.push({
        type: "fish",
        mesh: fGrp,
        tailPivot,
        speed: 22 + Math.random() * 24,
        dir: Math.random() > 0.5 ? 1 : -1,
        phase: Math.random() * 10
      });
    }

    // =====================================================
    // ۲. اسب‌های اهلی (۲۰۰ رأس)
    // =====================================================
    const horseTorsoCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 6.75, -3.55),
      new THREE.Vector3(0, 6.45, -1.1),
      new THREE.Vector3(0, 6.55, 1.45),
      new THREE.Vector3(0, 7.05, 3.25)
    ]);
    const horseTorsoGeo = new THREE.TubeGeometry(horseTorsoCurve, 16, 2.05, 14, false);
    const horseCapGeo = new THREE.SphereGeometry(2.04, 14, 12);

    const horseNeckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 7.45, 2.85),
      new THREE.Vector3(0, 9.15, 4.35),
      new THREE.Vector3(0, 10.75, 5.45)
    ]);
    const horseNeckGeo = new THREE.TubeGeometry(horseNeckCurve, 14, 1.26, 12, false);
    const nPos = horseNeckGeo.attributes.position;
    for (let i = 0; i < nPos.count; i++) {
      const ny = nPos.getY(i);
      const t = Math.max(0, Math.min(1, (ny - 7.4) / 3.5));
      nPos.setX(i, nPos.getX(i) * (1.10 - t * 0.48) * 0.76);
    }
    horseNeckGeo.computeVertexNormals();

    const horseManeTuftGeo = new THREE.ConeGeometry(0.18, 1.65, 6);
    const horseJawGeo = new THREE.SphereGeometry(0.95, 12, 10);
    const horseBridgeGeo = new THREE.CylinderGeometry(0.42, 0.82, 2.85, 12);
    const horseMuzzleGeo = new THREE.SphereGeometry(0.46, 10, 10);
    const horseNostrilGeo = new THREE.SphereGeometry(0.11, 8, 8);
    const horseEyeGeo = new THREE.SphereGeometry(0.17, 10, 10);
    const horseEarGeo = new THREE.ConeGeometry(0.20, 1.12, 8);
    const horseForelockGeo = new THREE.ConeGeometry(0.16, 1.15, 6);

    const horseTailStrandGeos = [];
    for (let s = 0; s < 10; s++) {
      const angle = (s / 10) * Math.PI * 2;
      const spread = s === 0 ? 0 : 0.24;
      const len = 4.2 + (s % 3) * 0.55;
      const tCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(Math.cos(angle) * spread * 0.75, -0.85, -0.7),
        new THREE.Vector3(Math.cos(angle) * spread * 1.45, -len * 0.55, -1.0 - Math.sin(angle) * spread),
        new THREE.Vector3(Math.cos(angle) * spread * 1.85, -len, -0.78 - Math.sin(angle) * spread * 1.2)
      ]);
      horseTailStrandGeos.push(new THREE.TubeGeometry(tCurve, 8, 0.13, 6, false));
    }

    const horseFrontUpperGeo = new THREE.CylinderGeometry(0.56, 0.34, 2.75, 10);
    const horseBackUpperGeo = new THREE.CylinderGeometry(0.72, 0.35, 2.75, 10);
    const horseKneeGeo = new THREE.SphereGeometry(0.35, 10, 8);
    const horseCannonGeo = new THREE.CylinderGeometry(0.26, 0.20, 2.65, 10);
    const horsePasternGeo = new THREE.CylinderGeometry(0.19, 0.24, 0.65, 8);
    const horseHoofGeo = new THREE.CylinderGeometry(0.26, 0.42, 0.54, 10);

    const horseCoatMats = [
      { body: new THREE.MeshStandardMaterial({ color: 0x6b381e, roughness: 0.60 }), mane: new THREE.MeshStandardMaterial({ color: 0x160e0a, roughness: 0.90 }), sock: new THREE.MeshStandardMaterial({ color: 0x24160f, roughness: 0.75 }) },
      { body: new THREE.MeshStandardMaterial({ color: 0xebe5da, roughness: 0.60 }), mane: new THREE.MeshStandardMaterial({ color: 0xc9c2b6, roughness: 0.90 }), sock: new THREE.MeshStandardMaterial({ color: 0xd4cec2, roughness: 0.75 }) },
      { body: new THREE.MeshStandardMaterial({ color: 0x995224, roughness: 0.60 }), mane: new THREE.MeshStandardMaterial({ color: 0x3b1c0b, roughness: 0.90 }), sock: new THREE.MeshStandardMaterial({ color: 0x5c3016, roughness: 0.75 }) },
      { body: new THREE.MeshStandardMaterial({ color: 0x241f1c, roughness: 0.56 }), mane: new THREE.MeshStandardMaterial({ color: 0x0e0c0b, roughness: 0.90 }), sock: new THREE.MeshStandardMaterial({ color: 0x161311, roughness: 0.75 }) },
      { body: new THREE.MeshStandardMaterial({ color: 0x825738, roughness: 0.60 }), mane: new THREE.MeshStandardMaterial({ color: 0x1c130d, roughness: 0.90 }), sock: new THREE.MeshStandardMaterial({ color: 0xe3dcd0, roughness: 0.75 }) }
    ];

    function createRealisticHorse(coat) {
      const g = new THREE.Group();
      const bodyPivot = new THREE.Group();
      g.add(bodyPivot);

      const torsoTube = new THREE.Mesh(horseTorsoGeo, coat.body);
      torsoTube.scale.set(0.86, 1.06, 1.0);
      torsoTube.castShadow = true;
      bodyPivot.add(torsoTube);

      const chestCap = new THREE.Mesh(horseCapGeo, coat.body);
      chestCap.scale.set(0.84, 1.08, 1.05);
      chestCap.position.set(0, 6.85, 3.15);
      chestCap.castShadow = true;
      bodyPivot.add(chestCap);

      const croupCap = new THREE.Mesh(horseCapGeo, coat.body);
      croupCap.scale.set(0.86, 1.06, 1.15);
      croupCap.position.set(0, 6.82, -3.45);
      croupCap.castShadow = true;
      bodyPivot.add(croupCap);

      const neckGroup = new THREE.Group();
      neckGroup.position.set(0, 7.45, 2.85);
      bodyPivot.add(neckGroup);

      const neckMesh = new THREE.Mesh(horseNeckGeo, coat.body);
      neckMesh.position.set(0, -7.45, -2.85);
      neckMesh.castShadow = true;
      neckGroup.add(neckMesh);

      for (let m = 0; m < 10; m++) {
        const pt = horseNeckCurve.getPoint(m / 9);
        const maneStrand = new THREE.Mesh(horseManeTuftGeo, coat.mane);
        maneStrand.position.set(0.28 + (m % 2) * 0.06, pt.y - 7.1, pt.z - 3.4);
        maneStrand.rotation.set(-0.38, 0, -0.52);
        neckGroup.add(maneStrand);
      }

      const headGroup = new THREE.Group();
      headGroup.position.set(0, 3.3, 2.8);
      headGroup.rotation.x = 0.56;

      const jaw = new THREE.Mesh(horseJawGeo, coat.body);
      jaw.scale.set(0.76, 0.92, 1.05);
      jaw.position.set(0, 0.05, 0.2);
      headGroup.add(jaw);

      const bridge = new THREE.Mesh(horseBridgeGeo, coat.body);
      bridge.rotation.x = Math.PI * 0.5;
      bridge.scale.set(0.76, 1.0, 0.92);
      bridge.position.set(0, -0.05, 1.58);
      bridge.castShadow = true;
      headGroup.add(bridge);

      const muzzle = new THREE.Mesh(horseMuzzleGeo, muzzleDarkMat);
      muzzle.scale.set(0.82, 0.90, 1.0);
      muzzle.position.set(0, -0.1, 3.02);
      headGroup.add(muzzle);

      [-0.24, 0.24].forEach(nx => {
        const nostril = new THREE.Mesh(horseNostrilGeo, nostrilMat);
        nostril.position.set(nx, -0.02, 3.42);
        headGroup.add(nostril);
      });

      [-0.56, 0.56].forEach(ex => {
        const eye = new THREE.Mesh(horseEyeGeo, darkEyeMat);
        eye.scale.set(0.65, 0.9, 1.15);
        eye.position.set(ex, 0.34, 0.88);
        headGroup.add(eye);

        const ear = new THREE.Mesh(horseEarGeo, coat.body);
        ear.position.set(ex * 0.76, 1.18, -0.15);
        ear.rotation.set(-0.35, 0, -Math.sign(ex) * 0.18);
        headGroup.add(ear);
      });

      const forelock = new THREE.Mesh(horseForelockGeo, coat.mane);
      forelock.position.set(0, 0.98, 0.52);
      forelock.rotation.x = 0.85;
      headGroup.add(forelock);
      neckGroup.add(headGroup);

      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 7.38, -5.25);
      for (let s = 0; s < horseTailStrandGeos.length; s++) {
        tailPivot.add(new THREE.Mesh(horseTailStrandGeos[s], coat.mane));
      }
      bodyPivot.add(tailPivot);

      const legs = [];
      const legConfigs = [
        [-1.12, 3.1, 0.0, true],
        [1.12, 3.1, 1.57, true],
        [-1.12, -3.35, 3.14, false],
        [1.12, -3.35, 4.71, false]
      ];
      legConfigs.forEach(([lx, lz, phaseOffset, isFront]) => {
        const pivot = new THREE.Group();
        pivot.position.set(lx, 6.2, lz);

        const upper = new THREE.Mesh(isFront ? horseFrontUpperGeo : horseBackUpperGeo, coat.body);
        upper.position.set(0, -1.25, isFront ? 0 : -0.15);
        upper.rotation.x = isFront ? 0.05 : -0.16;
        upper.castShadow = true;
        pivot.add(upper);

        const knee = new THREE.Mesh(horseKneeGeo, coat.body);
        knee.position.set(0, -2.6, isFront ? 0.06 : -0.36);
        pivot.add(knee);

        const lowerGroup = new THREE.Group();
        lowerGroup.position.set(0, -2.6, isFront ? 0.06 : -0.36);
        pivot.add(lowerGroup);

        const cannon = new THREE.Mesh(horseCannonGeo, coat.sock);
        cannon.position.set(0, -1.35, isFront ? -0.02 : 0.14);
        cannon.rotation.x = isFront ? 0 : 0.1;
        cannon.castShadow = true;
        lowerGroup.add(cannon);

        const pastern = new THREE.Mesh(horsePasternGeo, coat.sock);
        pastern.position.set(0, -2.85, isFront ? 0.10 : 0.34);
        pastern.rotation.x = -0.35;
        lowerGroup.add(pastern);

        const hoof = new THREE.Mesh(horseHoofGeo, hoofMat);
        hoof.position.set(0, -3.32, isFront ? 0.22 : 0.46);
        lowerGroup.add(hoof);

        bodyPivot.add(pivot);
        legs.push({ pivot, lowerGroup, phaseOffset });
      });

      g.scale.setScalar(1.78);
      return { mesh: g, bodyPivot, neckGroup, legs, tailPivot };
    }

    for (let i = 0; i < 200; i++) {
      const hObj = createRealisticHorse(horseCoatMats[i % horseCoatMats.length]);
      const { x, z } = pickInPlain();
      hObj.mesh.position.set(x, getTerrainHeight(x, z), z);
      rootGroup.add(hObj.mesh);
      wildlifeList.push({
        type: "valley_animal",
        species: "horse",
        mesh: hObj.mesh,
        bodyPivot: hObj.bodyPivot,
        neckGroup: hObj.neckGroup,
        legs: hObj.legs,
        tailPivot: hObj.tailPivot,
        homeX: x,
        homeZ: z,
        angle: Math.random() * 6,
        speed: 24 + Math.random() * 14,
        radius: 550,
        phase: Math.random() * 10
      });
    }

    // =====================================================
    // ۳. آهو (۱۰۰ رأس) و کل و بز کوهی (۷۰ رأس در کوهپایه شمال)
    // =====================================================
    const hTorsoGeo = new THREE.CylinderGeometry(1.42, 1.5, 5.2, 12);
    const hCapGeo = new THREE.SphereGeometry(1.46, 12, 10);
    const hBellyGeo = new THREE.CylinderGeometry(1.15, 1.2, 4.6, 10);
    const hNeckGeo = new THREE.CylinderGeometry(0.56, 1.05, 3.45, 10);
    const hSkullGeo = new THREE.SphereGeometry(0.76, 10, 10);
    const hSnoutGeo = new THREE.CylinderGeometry(0.30, 0.62, 1.68, 10);
    const hNoseGeo = new THREE.SphereGeometry(0.26, 8, 8);
    const hEyeGeo = new THREE.SphereGeometry(0.14, 8, 8);
    const hEarGeo = new THREE.ConeGeometry(0.20, 1.18, 7);
    const hTailGeo = new THREE.ConeGeometry(0.24, 1.25, 7);
    const hUpperLegGeo = new THREE.CylinderGeometry(0.38, 0.24, 2.5, 8);
    const hLowerLegGeo = new THREE.CylinderGeometry(0.20, 0.16, 2.3, 8);
    const hHoofGeo = new THREE.CylinderGeometry(0.16, 0.26, 0.42, 8);

    const gazelleHornL = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.2, 0.65, 0.1), new THREE.Vector3(-0.32, 2.0, -0.4), new THREE.Vector3(-0.24, 3.05, -0.15)]), 10, 0.11, 6, false);
    const gazelleHornR = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.2, 0.65, 0.1), new THREE.Vector3(0.32, 2.0, -0.4), new THREE.Vector3(0.24, 3.05, -0.15)]), 10, 0.11, 6, false);
    const ibexHornL = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.22, 0.65, 0.1), new THREE.Vector3(-0.44, 2.45, -0.8), new THREE.Vector3(-0.58, 3.15, -2.5), new THREE.Vector3(-0.60, 2.0, -3.65)]), 10, 0.16, 6, false);
    const ibexHornR = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.22, 0.65, 0.1), new THREE.Vector3(0.44, 2.45, -0.8), new THREE.Vector3(0.58, 3.15, -2.5), new THREE.Vector3(0.60, 2.0, -3.65)]), 10, 0.16, 6, false);

    const gazelleBodyMat = new THREE.MeshStandardMaterial({ color: 0xc99652, roughness: 0.72 });
    const gazelleBellyMat = new THREE.MeshStandardMaterial({ color: 0xf5ebd6, roughness: 0.82 });
    const ibexBodyMat = new THREE.MeshStandardMaterial({ color: 0x857e75, roughness: 0.76 });
    const ibexBellyMat = new THREE.MeshStandardMaterial({ color: 0xd4cec4, roughness: 0.84 });

    function createRealisticHornedAnimal(mat, bellyMat, scale, isIbex) {
      const g = new THREE.Group();
      const bodyPivot = new THREE.Group();
      g.add(bodyPivot);

      const torso = new THREE.Mesh(hTorsoGeo, mat);
      torso.rotation.x = Math.PI * 0.5;
      torso.scale.set(0.76, 1.0, 0.94);
      torso.position.set(0, 5.3, 0);
      torso.castShadow = true;
      bodyPivot.add(torso);

      const frontCap = new THREE.Mesh(hCapGeo, mat);
      frontCap.scale.set(0.76, 0.94, 0.95);
      frontCap.position.set(0, 5.35, 2.45);
      const backCap = new THREE.Mesh(hCapGeo, mat);
      backCap.scale.set(0.76, 0.95, 1.0);
      backCap.position.set(0, 5.32, -2.45);
      bodyPivot.add(frontCap, backCap);

      const belly = new THREE.Mesh(hBellyGeo, bellyMat);
      belly.rotation.x = Math.PI * 0.5;
      belly.scale.set(0.72, 1, 0.55);
      belly.position.set(0, 4.55, 0);
      bodyPivot.add(belly);

      const neckGroup = new THREE.Group();
      neckGroup.position.set(0, 7.25, 3.15);
      bodyPivot.add(neckGroup);

      const neck = new THREE.Mesh(hNeckGeo, mat);
      neck.position.set(0, 1.45, 0.72);
      neck.rotation.x = 0.42;
      neckGroup.add(neck);

      const headGrp = new THREE.Group();
      headGrp.position.set(0, 2.95, 1.65);
      headGrp.rotation.x = 0.44;

      const skull = new THREE.Mesh(hSkullGeo, mat);
      skull.scale.set(0.78, 0.88, 1.05);
      headGrp.add(skull);

      const snout = new THREE.Mesh(hSnoutGeo, mat);
      snout.rotation.x = Math.PI * 0.5;
      snout.position.set(0, -0.08, 1.06);
      headGrp.add(snout);

      const nose = new THREE.Mesh(hNoseGeo, muzzleDarkMat);
      nose.position.set(0, -0.1, 1.9);
      headGrp.add(nose);

      [-0.48, 0.48].forEach(ex => {
        const eye = new THREE.Mesh(hEyeGeo, darkEyeMat);
        eye.position.set(ex, 0.22, 0.55);
        headGrp.add(eye);

        const ear = new THREE.Mesh(hEarGeo, mat);
        ear.position.set(ex * 1.1, 0.85, -0.2);
        ear.rotation.z = -Math.sign(ex) * 0.42;
        headGrp.add(ear);
      });

      headGrp.add(new THREE.Mesh(isIbex ? ibexHornL : gazelleHornL, hornMat));
      headGrp.add(new THREE.Mesh(isIbex ? ibexHornR : gazelleHornR, hornMat));
      neckGroup.add(headGrp);

      const tailPivot = new THREE.Group();
      tailPivot.position.set(0, 5.4, -3.95);
      const tail = new THREE.Mesh(hTailGeo, bellyMat);
      tail.position.set(0, -0.3, -0.25);
      tail.rotation.x = Math.PI - 0.35;
      tailPivot.add(tail);
      bodyPivot.add(tailPivot);

      const legs = [];
      const legConfigs = [
        [-0.88, 2.35, 0.0],
        [0.88, 2.35, 1.57],
        [-0.88, -2.45, 3.14],
        [0.88, -2.45, 4.71]
      ];
      legConfigs.forEach(([lx, lz, phaseOffset]) => {
        const pivot = new THREE.Group();
        pivot.position.set(lx, 5.1, lz);
        const upper = new THREE.Mesh(hUpperLegGeo, mat);
        upper.position.y = -1.25;
        upper.castShadow = true;
        const lower = new THREE.Mesh(hLowerLegGeo, mat);
        lower.position.y = -3.65;
        const hoof = new THREE.Mesh(hHoofGeo, hoofMat);
        hoof.position.set(0, -4.95, 0.06);
        pivot.add(upper, lower, hoof);
        bodyPivot.add(pivot);
        legs.push({ pivot, lowerGroup: null, phaseOffset });
      });

      g.scale.setScalar(scale);
      return { mesh: g, bodyPivot, neckGroup, legs, tailPivot };
    }

    for (let i = 0; i < 100; i++) {
      const a = createRealisticHornedAnimal(gazelleBodyMat, gazelleBellyMat, 1.52, false);
      const { x, z } = pickInPlain();
      a.mesh.position.set(x, getTerrainHeight(x, z), z);
      rootGroup.add(a.mesh);
      wildlifeList.push({
        type: "valley_animal",
        species: "gazelle",
        mesh: a.mesh,
        bodyPivot: a.bodyPivot,
        neckGroup: a.neckGroup,
        legs: a.legs,
        tailPivot: a.tailPivot,
        homeX: x,
        homeZ: z,
        angle: Math.random() * 6,
        speed: 19 + Math.random() * 11,
        radius: 440,
        phase: Math.random() * 10
      });
    }

    for (let i = 0; i < 70; i++) {
      const a = createRealisticHornedAnimal(ibexBodyMat, ibexBellyMat, 1.62, true);
      const x = (Math.random() - 0.5) * (valleyHalf * 1.78);
      const z = -50000 + 6500 + Math.random() * 7500;
      a.mesh.position.set(x, getTerrainHeight(x, z), z);
      rootGroup.add(a.mesh);
      wildlifeList.push({
        type: "mountain_animal",
        species: "ibex",
        mesh: a.mesh,
        bodyPivot: a.bodyPivot,
        neckGroup: a.neckGroup,
        legs: a.legs,
        tailPivot: a.tailPivot,
        homeX: x,
        homeZ: z,
        angle: Math.random() * 6,
        speed: 12 + Math.random() * 8,
        radius: 300,
        phase: Math.random() * 10
      });
    }

    // =====================================================
    // ۴. حیوانات اهلی: گوسفند (۲۴۰ رأس)، گاو (۱۶۰ رأس) و شتر دشت (۹۰ رأس)
    // =====================================================
    const sheepWoolMat = new THREE.MeshStandardMaterial({ color: 0xf4f0e6, roughness: 0.95 });
    const sheepFaceMat = new THREE.MeshStandardMaterial({ color: 0x2b241e, roughness: 0.78 });
    const sheepBodyGeo = new THREE.SphereGeometry(1.75, 12, 10);
    const sheepHeadGeo = new THREE.SphereGeometry(0.78, 10, 8);
    const sheepLegGeo = new THREE.CylinderGeometry(0.22, 0.18, 2.2, 8);

    function createRealisticSheep() {
      const g = new THREE.Group();
      const bodyPivot = new THREE.Group();
      g.add(bodyPivot);

      const wool = new THREE.Mesh(sheepBodyGeo, sheepWoolMat);
      wool.scale.set(0.95, 0.92, 1.38);
      wool.position.set(0, 3.1, 0);
      wool.castShadow = true;
      bodyPivot.add(wool);

      const neckGroup = new THREE.Group();
      neckGroup.position.set(0, 3.3, 2.1);
      const head = new THREE.Mesh(sheepHeadGeo, sheepFaceMat);
      head.scale.set(0.85, 0.85, 1.25);
      head.position.set(0, 0.25, 0.65);
      neckGroup.add(head);
      [-0.58, 0.58].forEach(ex => {
        const ear = new THREE.Mesh(hEarGeo, sheepFaceMat);
        ear.scale.setScalar(0.55);
        ear.position.set(ex, 0.4, 0.35);
        ear.rotation.z = -Math.sign(ex) * 1.1;
        neckGroup.add(ear);
      });
      bodyPivot.add(neckGroup);

      const legs = [];
      [[-0.75, 1.35, 0], [0.75, 1.35, 1.57], [-0.75, -1.35, 3.14], [0.75, -1.35, 4.71]].forEach(([lx, lz, phaseOffset]) => {
        const pivot = new THREE.Group();
        pivot.position.set(lx, 2.4, lz);
        const leg = new THREE.Mesh(sheepLegGeo, sheepFaceMat);
        leg.position.y = -1.1;
        pivot.add(leg);
        bodyPivot.add(pivot);
        legs.push({ pivot, lowerGroup: null, phaseOffset });
      });

      g.scale.setScalar(1.38);
      return { mesh: g, bodyPivot, neckGroup, legs, tailPivot: null };
    }

    for (let i = 0; i < 240; i++) {
      const sObj = createRealisticSheep();
      const { x, z } = pickInPlain();
      sObj.mesh.position.set(x, getTerrainHeight(x, z), z);
      rootGroup.add(sObj.mesh);
      wildlifeList.push({
        type: "valley_animal",
        species: "sheep",
        mesh: sObj.mesh,
        bodyPivot: sObj.bodyPivot,
        neckGroup: sObj.neckGroup,
        legs: sObj.legs,
        tailPivot: null,
        homeX: x,
        homeZ: z,
        angle: Math.random() * 6,
        speed: 9 + Math.random() * 5,
        radius: 260,
        phase: Math.random() * 10
      });
    }

    const cowMats = [
      new THREE.MeshStandardMaterial({ color: 0x5c361d, roughness: 0.72 }),
      new THREE.MeshStandardMaterial({ color: 0x26211e, roughness: 0.70 }),
      new THREE.MeshStandardMaterial({ color: 0xeae4d8, roughness: 0.72 })
    ];
    const cowBodyGeo = new THREE.CylinderGeometry(1.95, 2.05, 5.4, 12);
    const cowLegGeo = new THREE.CylinderGeometry(0.42, 0.28, 3.8, 8);

    function createRealisticCow(mat) {
      const g = new THREE.Group();
      const bodyPivot = new THREE.Group();
      g.add(bodyPivot);

      const torso = new THREE.Mesh(cowBodyGeo, mat);
      torso.rotation.x = Math.PI * 0.5;
      torso.position.set(0, 5.2, 0);
      torso.castShadow = true;
      bodyPivot.add(torso);

      const capF = new THREE.Mesh(horseCapGeo, mat);
      capF.position.set(0, 5.2, 2.6);
      const capB = new THREE.Mesh(horseCapGeo, mat);
      capB.position.set(0, 5.2, -2.6);
      bodyPivot.add(capF, capB);

      const neckGroup = new THREE.Group();
      neckGroup.position.set(0, 5.6, 3.6);
      const head = new THREE.Mesh(horseJawGeo, mat);
      head.scale.set(1.15, 1.05, 1.65);
      head.position.set(0, 0.35, 1.2);
      neckGroup.add(head);
      [-0.75, 0.75].forEach(hx => {
        const horn = new THREE.Mesh(hEarGeo, hornMat);
        horn.scale.set(0.7, 0.9, 0.7);
        horn.position.set(hx, 1.15, 0.6);
        horn.rotation.z = -Math.sign(hx) * 0.75;
        neckGroup.add(horn);
      });
      bodyPivot.add(neckGroup);

      const legs = [];
      [[-1.15, 2.2, 0], [1.15, 2.2, 1.57], [-1.15, -2.2, 3.14], [1.15, -2.2, 4.71]].forEach(([lx, lz, phaseOffset]) => {
        const pivot = new THREE.Group();
        pivot.position.set(lx, 4.2, lz);
        const leg = new THREE.Mesh(cowLegGeo, mat);
        leg.position.y = -1.9;
        const hoof = new THREE.Mesh(horseHoofGeo, hoofMat);
        hoof.position.y = -3.9;
        pivot.add(leg, hoof);
        bodyPivot.add(pivot);
        legs.push({ pivot, lowerGroup: null, phaseOffset });
      });

      g.scale.setScalar(1.65);
      return { mesh: g, bodyPivot, neckGroup, legs, tailPivot: null };
    }

    for (let i = 0; i < 160; i++) {
      const cObj = createRealisticCow(cowMats[i % cowMats.length]);
      const { x, z } = pickInPlain();
      cObj.mesh.position.set(x, getTerrainHeight(x, z), z);
      rootGroup.add(cObj.mesh);
      wildlifeList.push({
        type: "valley_animal",
        species: "cow",
        mesh: cObj.mesh,
        bodyPivot: cObj.bodyPivot,
        neckGroup: cObj.neckGroup,
        legs: cObj.legs,
        tailPivot: null,
        homeX: x,
        homeZ: z,
        angle: Math.random() * 6,
        speed: 10 + Math.random() * 5,
        radius: 300,
        phase: Math.random() * 10
      });
    }

    const camelMat = new THREE.MeshStandardMaterial({ color: 0xc9a36a, roughness: 0.78 });
    const cargoMat = new THREE.MeshStandardMaterial({ color: 0x7c3f1d, roughness: 0.85 });
    const cargoClothMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.8 });
    const camelHumpGeo = new THREE.SphereGeometry(1.7, 10, 10);
    const cargoBagGeo = new THREE.BoxGeometry(1.5, 2.2, 2.6);
    const camelNeckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 7.2, 2.8),
      new THREE.Vector3(0, 6.4, 4.8),
      new THREE.Vector3(0, 9.8, 6.2)
    ]);
    const camelNeckGeo = new THREE.TubeGeometry(camelNeckCurve, 12, 0.88, 10, false);

    function createRealisticCamel(withCargo = false) {
      const g = new THREE.Group();
      const bodyPivot = new THREE.Group();
      g.add(bodyPivot);

      const torso = new THREE.Mesh(horseTorsoGeo, camelMat);
      torso.scale.set(0.82, 1.02, 1.0);
      torso.castShadow = true;
      bodyPivot.add(torso);

      const hump = new THREE.Mesh(camelHumpGeo, camelMat);
      hump.scale.set(0.85, 1.25, 1.35);
      hump.position.set(0, 8.9, -0.2);
      hump.castShadow = true;
      bodyPivot.add(hump);

      if (withCargo) {
        const blanket = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.4, 3.6), cargoClothMat);
        blanket.position.set(0, 8.4, -0.2);
        bodyPivot.add(blanket);

        [-1.85, 1.85].forEach(sideX => {
          const bag = new THREE.Mesh(cargoBagGeo, cargoMat);
          bag.position.set(sideX, 7.2, -0.2);
          bag.castShadow = true;
          bodyPivot.add(bag);
        });
      }

      const neckGroup = new THREE.Group();
      neckGroup.position.set(0, 7.2, 2.8);
      const neckMesh = new THREE.Mesh(camelNeckGeo, camelMat);
      neckMesh.position.set(0, -7.2, -2.8);
      neckGroup.add(neckMesh);

      const head = new THREE.Mesh(horseJawGeo, camelMat);
      head.scale.set(0.75, 0.8, 1.65);
      head.position.set(0, 2.8, 4.2);
      neckGroup.add(head);
      bodyPivot.add(neckGroup);

      const legs = [];
      [[-1.05, 2.9, 0], [1.05, 2.9, 1.57], [-1.05, -3.1, 3.14], [1.05, -3.1, 4.71]].forEach(([lx, lz, phaseOffset]) => {
        const pivot = new THREE.Group();
        pivot.position.set(lx, 6.2, lz);
        const upper = new THREE.Mesh(horseFrontUpperGeo, camelMat);
        upper.scale.set(0.82, 1.15, 0.82);
        upper.position.y = -1.6;
        const lower = new THREE.Mesh(horseCannonGeo, camelMat);
        lower.scale.set(0.85, 1.15, 0.85);
        lower.position.y = -4.6;
        pivot.add(upper, lower);
        bodyPivot.add(pivot);
        legs.push({ pivot, lowerGroup: null, phaseOffset });
      });

      g.scale.setScalar(1.92);
      return { mesh: g, bodyPivot, neckGroup, legs, tailPivot: null };
    }

    // شترهای دشت (۹۰ رأس)
    for (let i = 0; i < 90; i++) {
      const cmObj = createRealisticCamel(false);
      const { x, z } = pickInPlain();
      cmObj.mesh.position.set(x, getTerrainHeight(x, z), z);
      rootGroup.add(cmObj.mesh);
      wildlifeList.push({
        type: "valley_animal",
        species: "camel",
        mesh: cmObj.mesh,
        bodyPivot: cmObj.bodyPivot,
        neckGroup: cmObj.neckGroup,
        legs: cmObj.legs,
        tailPivot: null,
        homeX: x,
        homeZ: z,
        angle: Math.random() * 6,
        speed: 14 + Math.random() * 7,
        radius: 520,
        phase: Math.random() * 10
      });
    }

    // =====================================================
    // ۵. کاروان‌های تجاری منظم روی خودِ جاده (۱۰ کاروان ۳تایی)
    // =====================================================
    for (let c = 0; c < 10; c++) {
      const dir = c % 2 === 0 ? 1 : -1;
      const laneZ = valleyCenterZ + (dir > 0 ? -42 : 42);
      const baseStartX = -42000 + c * 8800;
      const groupSpeed = 24 + (c % 3) * 3;

      for (let k = 0; k < 3; k++) {
        const cmObj = createRealisticCamel(true);
        const startX = baseStartX - dir * (k * 34);
        const gy = getTerrainHeight(startX, laneZ) + 0.35;
        cmObj.mesh.position.set(startX, gy, laneZ);
        cmObj.mesh.rotation.y = dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        rootGroup.add(cmObj.mesh);

        caravanCamels.push({
          mesh: cmObj.mesh,
          bodyPivot: cmObj.bodyPivot,
          neckGroup: cmObj.neckGroup,
          legs: cmObj.legs,
          dir,
          laneZ,
          speed: groupSpeed,
          phase: c * 1.7 + k * 0.9
        });
      }
    }

    // =====================================================
    // ۶. پرندگان آسمان (۲۴۰ قطعه) و پروانه‌ها (۹۰ قطعه)
    // =====================================================
    const birdMats = [
      new THREE.MeshStandardMaterial({ color: 0x3b2f26, roughness: 0.7 }),
      new THREE.MeshStandardMaterial({ color: 0x5c4a3d, roughness: 0.72 }),
      new THREE.MeshStandardMaterial({ color: 0xd9d4cc, roughness: 0.68 })
    ];
    const birdBodyGeo = new THREE.SphereGeometry(1.7, 10, 8);
    const wingGeo = new THREE.BoxGeometry(11, 0.32, 3.8);
    wingGeo.translate(5.5, 0, 0);
    for (let i = 0; i < 240; i++) {
      const bMat = birdMats[i % birdMats.length];
      const bGrp = new THREE.Group();
      const body = new THREE.Mesh(birdBodyGeo, bMat);
      body.scale.set(0.8, 0.7, 2.4);
      bGrp.add(body);

      const leftWingPivot = new THREE.Group();
      const lw = new THREE.Mesh(wingGeo, bMat);
      lw.scale.x = -1;
      leftWingPivot.add(lw);

      const rightWingPivot = new THREE.Group();
      rightWingPivot.add(new THREE.Mesh(wingGeo, bMat));

      bGrp.add(leftWingPivot, rightWingPivot);
      const bx = (Math.random() - 0.5) * (valleyHalf * 1.9);
      const bz = -46000 + Math.random() * 112000;
      const by = 450 + Math.random() * 1600;
      bGrp.position.set(bx, by, bz);
      bGrp.scale.setScalar(2.4 + Math.random() * 1.6);
      rootGroup.add(bGrp);

      birdsList.push({
        mesh: bGrp,
        leftWingPivot,
        rightWingPivot,
        centerX: bx,
        centerZ: bz,
        alt: by,
        radius: 900 + Math.random() * 1900,
        angle: Math.random() * Math.PI * 2,
        speed: 0.14 + Math.random() * 0.14,
        flapSpeed: 5.5 + Math.random() * 3.8,
        phase: Math.random() * 10
      });
    }

    const bfMats = [0xfacc15, 0xf472b6, 0x38bdf8, 0xfb923c].map(c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
    const bfWingGeo = new THREE.PlaneGeometry(3.8, 2.8);
    bfWingGeo.translate(1.9, 0, 0);
    for (let i = 0; i < 90; i++) {
      const bfGrp = new THREE.Group();
      const bfMat = bfMats[i % bfMats.length];
      const lw = new THREE.Mesh(bfWingGeo, bfMat);
      lw.scale.x = -1;
      const rw = new THREE.Mesh(bfWingGeo, bfMat);
      bfGrp.add(lw, rw);

      const bx = (Math.random() - 0.5) * (valleyHalf * 1.75);
      const bz = riverCenterZ(bx) + (Math.random() > 0.5 ? 1 : -1) * (riverHalfWidth(bx) + 320 + Math.random() * 900);
      const by = getTerrainHeight(bx, bz) + 14 + Math.random() * 20;
      bfGrp.position.set(bx, by, bz);
      rootGroup.add(bfGrp);

      butterfliesList.push({
        mesh: bfGrp,
        lw,
        rw,
        homeX: bx,
        homeZ: bz,
        baseY: by,
        angle: Math.random() * 6,
        phase: Math.random() * 10
      });
    }
  }

  function update(dt, nowSec, opts) {
    const {
      camDist,
      targetX,
      targetZ,
      valleyCenterX = 0,
      valleyCenterZ = 0,
      valleyHalf = 50000,
      habitableHalfSize = 4500,
      villageBuiltRadius = 0,
      getTerrainHeight,
      riverCenterZ,
      riverHalfWidth,
      squareDistFromCenter
    } = opts;

    const showWildlife = camDist < 22000;
    if (rootGroup) rootGroup.visible = showWildlife;
    if (!showWildlife) return;

    const cullRange = Math.max(7500, camDist * 2.3);
    const cullRangeSq = cullRange * cullRange;
    const maxRiverX = valleyHalf - 2500;
    const safeAvoidDist = Math.max(habitableHalfSize, villageBuiltRadius) + 1200;

    // به‌روزرسانی کاروان‌های تجاری روی وسط جاده
    for (let i = 0; i < caravanCamels.length; i++) {
      const c = caravanCamels[i];
      let nx = c.mesh.position.x + c.dir * c.speed * dt;
      if (nx > 47500) nx = -47500;
      else if (nx < -47500) nx = 47500;

      const dx = nx - targetX;
      const dz = c.laneZ - targetZ;
      const inRange = (dx * dx + dz * dz) < cullRangeSq;
      c.mesh.visible = inRange;

      const yCenter = getTerrainHeight(nx, c.laneZ);
      const yFront = getTerrainHeight(nx + c.dir * 8, c.laneZ);
      const yBack = getTerrainHeight(nx - c.dir * 8, c.laneZ);
      const slopePitch = Math.atan2(yFront - yBack, 16);
      // قرارگیری دقیق پاها روی سطح جاده (+0.4)
      const groundY = Math.max(yCenter, (yFront + yBack) * 0.5) + 0.4;

      c.mesh.position.set(nx, groundY, c.laneZ);
      c.mesh.rotation.y = c.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;

      if (inRange) {
        const strideFreq = nowSec * (c.speed * 0.34) + c.phase;
        if (c.bodyPivot) {
          c.bodyPivot.position.y = Math.abs(Math.sin(strideFreq)) * 0.22;
          c.bodyPivot.rotation.x = Math.max(-0.35, Math.min(0.35, -slopePitch));
          c.bodyPivot.rotation.z = Math.sin(strideFreq) * 0.03;
        }
        if (c.neckGroup) {
          c.neckGroup.rotation.x = Math.sin(strideFreq * 2) * 0.05;
        }
        if (c.legs) {
          for (let l = 0; l < c.legs.length; l++) {
            c.legs[l].pivot.rotation.x = Math.sin(strideFreq + c.legs[l].phaseOffset) * 0.42;
          }
        }
      }
    }

    for (let i = 0; i < wildlifeList.length; i++) {
      const w = wildlifeList[i];
      const dx = w.mesh.position.x - targetX;
      const dz = w.mesh.position.z - targetZ;
      const inRange = (dx * dx + dz * dz) < cullRangeSq;
      w.mesh.visible = inRange;
      if (!inRange) continue;

      if (w.type === "fish") {
        w.mesh.position.x += w.dir * w.speed * dt;
        if (w.mesh.position.x > maxRiverX) w.dir = -1;
        if (w.mesh.position.x < -maxRiverX) w.dir = 1;
        const rw = typeof riverHalfWidth === "function" ? riverHalfWidth(w.mesh.position.x) : 1100;
        w.mesh.position.z = riverCenterZ(w.mesh.position.x) + Math.sin(nowSec * 1.2 + w.phase) * (rw * 0.45);
        w.mesh.rotation.y = w.dir > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        w.mesh.rotation.z = Math.sin(nowSec * 8 + w.phase) * 0.08;
        if (w.tailPivot) w.tailPivot.rotation.y = Math.sin(nowSec * 12 + w.phase) * 0.52;
      } else {
        if (w.type === "valley_animal") {
          const distCenter = squareDistFromCenter(w.homeX, w.homeZ);
          if (distCenter < safeAvoidDist) {
            const pushAngle = Math.atan2(w.homeZ - valleyCenterZ, w.homeX - valleyCenterX);
            w.homeX = valleyCenterX + Math.cos(pushAngle) * (safeAvoidDist + 1500);
            w.homeZ = valleyCenterZ + Math.sin(pushAngle) * (safeAvoidDist + 1500);
          }
          // جلوگیری از ورود حیوانات دشت به روی خط جاده
          if (Math.abs(w.homeZ - valleyCenterZ) < w.radius + 350) {
            w.homeZ = valleyCenterZ + (w.homeZ >= valleyCenterZ ? 1 : -1) * (w.radius + 450);
          }
        }

        w.angle += (w.speed / w.radius) * dt;
        const nx = w.homeX + Math.cos(w.angle) * w.radius;
        const nz = w.homeZ + Math.sin(w.angle) * w.radius;

        const moveYaw = Math.atan2(nx - w.mesh.position.x, nz - w.mesh.position.z);
        const stepSample = 6.5;
        const sinY = Math.sin(moveYaw);
        const cosY = Math.cos(moveYaw);
        const yCenter = getTerrainHeight(nx, nz);
        const yFront = getTerrainHeight(nx + sinY * stepSample, nz + cosY * stepSample);
        const yBack = getTerrainHeight(nx - sinY * stepSample, nz - cosY * stepSample);
        const slopePitch = Math.atan2(yFront - yBack, stepSample * 2);
        const groundY = Math.max(yCenter, (yFront + yBack) * 0.5) + Math.abs(yFront - yBack) * 0.25 + 0.35;

        w.mesh.rotation.y = moveYaw;
        w.mesh.position.set(nx, groundY, nz);

        const strideFreq = nowSec * (w.speed * 0.34) + w.phase;
        if (w.bodyPivot) {
          w.bodyPivot.position.y = Math.abs(Math.sin(strideFreq)) * 0.24;
          w.bodyPivot.rotation.x = Math.max(-0.45, Math.min(0.45, -slopePitch));
          w.bodyPivot.rotation.z = Math.sin(strideFreq) * 0.035;
        }
        if (w.neckGroup) {
          w.neckGroup.rotation.x = Math.sin(strideFreq * 2) * 0.06;
          w.neckGroup.rotation.y = Math.sin(strideFreq * 0.5) * 0.05;
        }
        if (w.legs) {
          for (let l = 0; l < w.legs.length; l++) {
            const leg = w.legs[l];
            const ang = Math.sin(strideFreq + leg.phaseOffset) * 0.44;
            leg.pivot.rotation.x = ang;
            if (leg.lowerGroup) {
              leg.lowerGroup.rotation.x = Math.max(0, -Math.cos(strideFreq + leg.phaseOffset)) * 0.35;
            }
          }
        }
        if (w.tailPivot) {
          w.tailPivot.rotation.z = Math.sin(nowSec * 3.4 + w.phase) * 0.18;
          w.tailPivot.rotation.x = Math.sin(nowSec * 2.1 + w.phase) * 0.08;
        }
      }
    }

    for (let i = 0; i < birdsList.length; i++) {
      const b = birdsList[i];
      const dx = b.centerX - targetX;
      const dz = b.centerZ - targetZ;
      const inRange = (dx * dx + dz * dz) < cullRangeSq * 2.2;
      b.mesh.visible = inRange;
      if (!inRange) continue;

      b.angle += b.speed * dt;
      const nx = b.centerX + Math.cos(b.angle) * b.radius;
      const nz = b.centerZ + Math.sin(b.angle) * b.radius;
      const ny = b.alt + Math.sin(nowSec * 0.9 + b.phase) * 45;
      b.mesh.rotation.y = Math.atan2(nx - b.mesh.position.x, nz - b.mesh.position.z);
      b.mesh.position.set(nx, ny, nz);
      const flap = Math.sin(nowSec * b.flapSpeed + b.phase) * 0.55;
      b.leftWingPivot.rotation.z = -flap;
      b.rightWingPivot.rotation.z = flap;
    }

    for (let i = 0; i < butterfliesList.length; i++) {
      const bf = butterfliesList[i];
      const dx = bf.homeX - targetX;
      const dz = bf.homeZ - targetZ;
      const inRange = (dx * dx + dz * dz) < 5500 * 5500;
      bf.mesh.visible = inRange;
      if (!inRange) continue;

      bf.angle += dt * 0.9;
      bf.mesh.position.set(
        bf.homeX + Math.cos(bf.angle) * 52,
        bf.baseY + Math.sin(nowSec * 4 + bf.phase) * 7,
        bf.homeZ + Math.sin(bf.angle) * 52
      );
      const flap = Math.sin(nowSec * 16 + bf.phase) * 0.95;
      bf.lw.rotation.y = flap;
      bf.rw.rotation.y = -flap;
    }
  }

  return {
    buildAll,
    update
  };
})();
