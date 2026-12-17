  // راه تکی (۱×۱) و جاده کاروان‌رو (۶×۶) با نوار قهوه‌ای برجسته در دو طرف (دقیقاً سبک کاریز)
  function createRoadMesh(THREE, type, isPreview = false, tilesW = 1, tilesD = 1) {
    const root = new THREE.Group(), buildingGroup = new THREE.Group();
    buildingGroup.name = "buildingBody"; root.add(buildingGroup);
    const w = tilesW * GRID_SIZE, d = tilesD * GRID_SIZE, h = 2.6;

    const topMat = new THREE.MeshStandardMaterial({
      map: getDirtRoadTexture(THREE, tilesW, tilesD),
      roughness: 0.9, metalness: 0.0,
      transparent: isPreview, opacity: isPreview ? 0.78 : 1.0
    });
    const curbMat = new THREE.MeshStandardMaterial({
      color: 0x8e653a,
      roughness: 0.92, metalness: 0.0,
      transparent: isPreview, opacity: isPreview ? 0.78 : 1.0
    });

    const materials = [curbMat, curbMat, topMat, curbMat, curbMat, curbMat];
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), materials);
    slab.position.set(0, h * 0.5, 0);
    slab.receiveShadow = !isPreview;
    slab.castShadow = !isPreview;
    buildingGroup.add(slab);

    // نوار قهوه‌ای برجسته‌تر از کف راه در دو طرف
    const curbW = 2.8, curbH = 1.4;
    const curbTop = new THREE.Mesh(new THREE.BoxGeometry(w, curbH, curbW), curbMat);
    curbTop.position.set(0, h + curbH * 0.5, -(d * 0.5 - curbW * 0.5));
    const curbBot = new THREE.Mesh(new THREE.BoxGeometry(w, curbH, curbW), curbMat);
    curbBot.position.set(0, h + curbH * 0.5, (d * 0.5 - curbW * 0.5));
    buildingGroup.add(curbTop, curbBot);

    if (!isPreview && tilesW === 1 && tilesD === 1) {
      const chipMat = new THREE.MeshStandardMaterial({ color: 0xf2d9aa, roughness: 0.9 });
      [[-8, -7, 0.2], [7, 5, -0.3]].forEach(([cx, cz, rot]) => {
        const chip = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.65, 1.8), chipMat);
        chip.position.set(cx, h + 0.3, cz);
        chip.rotation.y = rot;
        buildingGroup.add(chip);
      });
    }

    if (isPreview) root.userData.previewMats = [topMat, curbMat];
    return root;
  }

  // راه اصلی ۶ کاشی با دو نوار قهوه‌ای برجسته در دو طرف (ارتفاع بیشتر از کف راه)
  function buildTiledMainRoad(THREE, scene, getDirtRoadTexFn) {
    if (!scene) return;
    const roadLen = 100000;
    const roadW = MAIN_ROAD_TILES * GRID_SIZE; // 216
    const h = 2.6;
    const tilesAlongX = Math.round(roadLen / GRID_SIZE);
    const tex = (typeof getDirtRoadTexFn === "function") ? getDirtRoadTexFn(tilesAlongX, MAIN_ROAD_TILES) : getDirtRoadTexture(THREE, tilesAlongX, MAIN_ROAD_TILES);

    const topMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, metalness: 0.0 });
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x8e653a, roughness: 0.92, metalness: 0.0 });

    const roadGroup = new THREE.Group();
    roadGroup.name = "abadinoMainTiledRoad";

    const slab = new THREE.Mesh(new THREE.BoxGeometry(roadLen, h, roadW), [curbMat, curbMat, topMat, curbMat, curbMat, curbMat]);
    slab.position.set(0, h * 0.5, 0);
    slab.receiveShadow = true;
    roadGroup.add(slab);

    // دو نوار قهوه‌ای برجسته در لبه شمالی و جنوبی راه اصلی
    const curbW = 4.2, curbH = 1.8;
    const northCurb = new THREE.Mesh(new THREE.BoxGeometry(roadLen, curbH, curbW), curbMat);
    northCurb.position.set(0, h + curbH * 0.5, -(roadW * 0.5 - curbW * 0.5));
    const southCurb = new THREE.Mesh(new THREE.BoxGeometry(roadLen, curbH, curbW), curbMat);
    southCurb.position.set(0, h + curbH * 0.5, (roadW * 0.5 - curbW * 0.5));
    roadGroup.add(northCurb, southCurb);

    scene.add(roadGroup);
  }
