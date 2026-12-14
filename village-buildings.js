/* =========================================================
   آبادینو | موتور سازه‌های سه‌بعدی، جایگذاری سبز/قرمز و قفل راه اصلی (village-buildings.js)
   ========================================================= */

window.ABADINO_BUILDINGS = (() => {
  let THREE = null;
  let scene = null;
  let camera = null;
  let getTerrainHeight = () => 0;
  let isPointBuildable = () => true;
  let onBuildingSelected = null;
  let onPlacementDone = null;

  let rootGroup = null;
  let placedMeshes = new Map(); // uid -> { group, data, ring }

  // حالت جایگذاری / جابه‌جایی
  let placement = null; // { mode: 'new'|'move', type, buildingUid, x, z, valid, group, padMesh, radiusMesh, controlsGroup, arrowHits, confirmHit, cancelHit }
  let selectedUid = null;
  let selectionRing = null;
  let selectionRadiusRing = null;

  let shared = null;
  const GRID_STEP = 60;

  function initShared(T) {
    if (shared) return shared;
    shared = {
      mats: {
        adobe: new T.MeshStandardMaterial({ color: 0xd8b88a, roughness: 0.88 }),
        adobeDark: new T.MeshStandardMaterial({ color: 0xb89362, roughness: 0.9 }),
        brick: new T.MeshStandardMaterial({ color: 0xb56945, roughness: 0.84 }),
        stone: new T.MeshStandardMaterial({ color: 0x8b8e94, roughness: 0.82 }),
        wood: new T.MeshStandardMaterial({ color: 0x6b4223, roughness: 0.86 }),
        darkWood: new T.MeshStandardMaterial({ color: 0x3e2412, roughness: 0.9 }),
        turquoise: new T.MeshStandardMaterial({ color: 0x149c94, roughness: 0.32, metalness: 0.25 }),
        gold: new T.MeshStandardMaterial({ color: 0xe6b43c, roughness: 0.28, metalness: 0.78 }),
        water: new T.MeshStandardMaterial({ color: 0x2692b8, roughness: 0.15, metalness: 0.2 }),
        wheat: new T.MeshStandardMaterial({ color: 0xd9a838, roughness: 0.92 }),
        soil: new T.MeshStandardMaterial({ color: 0x6e4c2e, roughness: 0.96 }),
        oil: new T.MeshStandardMaterial({ color: 0x1c1d21, roughness: 0.35, metalness: 0.5 }),
        banner: new T.MeshStandardMaterial({ color: 0x9e2424, roughness: 0.8, side: T.DoubleSide }),
        validPad: new T.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.38, side: T.DoubleSide, depthWrite: false }),
        invalidPad: new T.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.45, side: T.DoubleSide, depthWrite: false }),
        radiusValid: new T.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.22, side: T.DoubleSide, depthWrite: false }),
        radiusBorder: new T.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65, side: T.DoubleSide, depthWrite: false }),
        selectGlow: new T.MeshBasicMaterial({ color: 0xf5b942, transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false }),
        arrowMat: new T.MeshStandardMaterial({ color: 0xf5b942, emissive: 0x8a5a08, roughness: 0.35, metalness: 0.4 })
      }
    };
    return shared;
  }

  function makeCircleButtonSprite(symbol, bgHex, borderHex) {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");

    ctx.beginPath();
    ctx.arc(64, 64, 54, 0, Math.PI * 2);
    ctx.fillStyle = bgHex;
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = borderHex;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 68px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(symbol, 64, 68);

    const tex = new THREE.CanvasTexture(c);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(78, 78, 1);
    sp.renderOrder = 999;
    return sp;
  }

  /* =========================================================
     سازنده مدل سه‌بعدی هر ساختمان بر اساس نوع و سطح
     ========================================================= */
  function buildModel(type, level = 1) {
    const { mats } = initShared(THREE);
    const g = new THREE.Group();
    const lvlScale = 1 + Math.min(level - 1, 5) * 0.05;

    if (type === "darolhokoumeh") {
      // سکوی سنگی و حیاط مرکزی
      const base = new THREE.Mesh(new THREE.BoxGeometry(210, 14, 190), mats.stone);
      base.position.y = 7;
      base.receiveShadow = true;
      base.castShadow = true;
      g.add(base);

      // بدنه اصلی عمارت
      const mainHall = new THREE.Mesh(new THREE.BoxGeometry(160, 68, 130), mats.adobe);
      mainHall.position.set(0, 48, -10);
      mainHall.castShadow = true;
      mainHall.receiveShadow = true;
      g.add(mainHall);

      // ایوان ورودی رو به جنوب (سمت جاده)
      const iwan = new THREE.Mesh(new THREE.BoxGeometry(76, 78, 36), mats.adobeDark);
      iwan.position.set(0, 53, 66);
      iwan.castShadow = true;
      g.add(iwan);

      const arch = new THREE.Mesh(new THREE.BoxGeometry(44, 52, 40), mats.darkWood);
      arch.position.set(0, 40, 66);
      g.add(arch);

      // گنبد فیروزه‌ای و کلاهک طلایی
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(36, 40, 22, 16), mats.adobeDark);
      drum.position.set(0, 92, -10);
      g.add(drum);

      const dome = new THREE.Mesh(new THREE.SphereGeometry(38, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), mats.turquoise);
      dome.position.set(0, 100, -10);
      dome.castShadow = true;
      g.add(dome);

      const finial = new THREE.Mesh(new THREE.ConeGeometry(5, 22, 8), mats.gold);
      finial.position.set(0, 144, -10);
      g.add(finial);

      // دو برجک گوشه
      [-74, 74].forEach(bx => {
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(14, 16, 84, 12), mats.brick);
        tower.position.set(bx, 56, 52);
        tower.castShadow = true;
        g.add(tower);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(14, 10, 8), mats.turquoise);
        cap.position.set(bx, 98, 52);
        g.add(cap);
      });
    } else if (type === "house") {
      const wallMat = level >= 3 ? mats.brick : mats.adobe;
      const body = new THREE.Mesh(new THREE.BoxGeometry(92, 46, 82), wallMat);
      body.position.y = 23;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(98, 8, 88), mats.adobeDark);
      roof.position.y = 50;
      g.add(roof);

      const door = new THREE.Mesh(new THREE.BoxGeometry(20, 28, 6), mats.wood);
      door.position.set(0, 14, 41);
      g.add(door);

      // بادگیر برای سطوح بالاتر
      if (level >= 2) {
        const badgir = new THREE.Mesh(new THREE.BoxGeometry(24, 34, 24), mats.adobeDark);
        badgir.position.set(22, 68, -14);
        badgir.castShadow = true;
        g.add(badgir);
      }
    } else if (type === "well") {
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(28, 32, 22, 16), mats.stone);
      rim.position.y = 11;
      rim.castShadow = true;
      g.add(rim);

      const water = new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 2, 14), mats.water);
      water.position.y = 18;
      g.add(water);

      [-26, 26].forEach(px => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 4, 52, 8), mats.wood);
        post.position.set(px, 34, 0);
        g.add(post);
      });
      const beam = new THREE.Mesh(new THREE.BoxGeometry(62, 6, 8), mats.darkWood);
      beam.position.set(0, 58, 0);
      g.add(beam);
    } else if (type === "farm") {
      const plot = new THREE.Mesh(new THREE.BoxGeometry(142, 6, 132), mats.soil);
      plot.position.y = 3;
      plot.receiveShadow = true;
      g.add(plot);

      for (let r = -2; r <= 2; r++) {
        const row = new THREE.Mesh(new THREE.BoxGeometry(124, 14, 14), mats.wheat);
        row.position.set(0, 12, r * 24);
        row.castShadow = true;
        g.add(row);
      }
    } else if (type === "barn") {
      const body = new THREE.Mesh(new THREE.BoxGeometry(118, 52, 96), mats.adobeDark);
      body.position.y = 26;
      body.castShadow = true;
      g.add(body);

      const domeRoof = new THREE.Mesh(new THREE.CylinderGeometry(48, 48, 118, 12, 1, false, 0, Math.PI), mats.adobe);
      domeRoof.rotation.z = Math.PI * 0.5;
      domeRoof.position.y = 52;
      domeRoof.castShadow = true;
      g.add(domeRoof);

      const door = new THREE.Mesh(new THREE.BoxGeometry(36, 36, 6), mats.darkWood);
      door.position.set(0, 18, 48);
      g.add(door);
    } else if (type === "oil_well") {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(96, 8, 96), mats.stone);
      pad.position.y = 4;
      g.add(pad);

      const derrick = new THREE.Mesh(new THREE.ConeGeometry(28, 92, 4), mats.darkWood);
      derrick.position.y = 50;
      derrick.castShadow = true;
      g.add(derrick);

      [-28, 28].forEach(bx => {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 22, 10), mats.oil);
        barrel.position.set(bx, 18, 24);
        g.add(barrel);
      });
    } else if (type === "mosque") {
      const base = new THREE.Mesh(new THREE.BoxGeometry(148, 10, 140), mats.stone);
      base.position.y = 5;
      g.add(base);

      const hall = new THREE.Mesh(new THREE.BoxGeometry(118, 54, 104), mats.adobe);
      hall.position.y = 37;
      hall.castShadow = true;
      g.add(hall);

      const dome = new THREE.Mesh(new THREE.SphereGeometry(34, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), mats.turquoise);
      dome.position.y = 64;
      dome.castShadow = true;
      g.add(dome);

      [-58, 58].forEach(mx => {
        const min = new THREE.Mesh(new THREE.CylinderGeometry(8, 10, 104, 10), mats.adobeDark);
        min.position.set(mx, 56, 46);
        min.castShadow = true;
        g.add(min);
        const top = new THREE.Mesh(new THREE.ConeGeometry(9, 18, 10), mats.turquoise);
        top.position.set(mx, 114, 46);
        g.add(top);
      });
    } else if (type === "watchtower") {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(24, 30, 96, 10), mats.stone);
      tower.position.y = 48;
      tower.castShadow = true;
      g.add(tower);

      const topDeck = new THREE.Mesh(new THREE.BoxGeometry(62, 14, 62), mats.wood);
      topDeck.position.y = 98;
      g.add(topDeck);

      const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 34, 6), mats.darkWood);
      flagPole.position.set(20, 118, 0);
      g.add(flagPole);

      const flag = new THREE.Mesh(new THREE.PlaneGeometry(24, 14), mats.banner);
      flag.position.set(32, 126, 0);
      g.add(flag);
    } else if (type === "wall") {
      const mat = level >= 3 ? mats.stone : (level === 2 ? mats.brick : mats.adobeDark);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(78, 38, 26), mat);
      wall.position.y = 19;
      wall.castShadow = true;
      g.add(wall);
    } else {
      // سنگ‌فرش تزیینی
      const tile = new THREE.Mesh(new THREE.BoxGeometry(82, 4, 82), mats.stone);
      tile.position.y = 2;
      tile.receiveShadow = true;
      g.add(tile);
    }

    g.scale.setScalar(lvlScale);
    return g;
  }

  /* =========================================================
     بررسی مجاز یا غیرمجاز بودن محل سازه (سبز / قرمز)
     ========================================================= */
  function validatePosition(type, x, z, ignoreUid = null) {
    const eco = window.ABADINO_ECONOMY;
    if (!eco) return true;
    const def = eco.BUILDING_CATALOG[type];
    if (!def) return false;

    const halfFoot = (def.footprint || 100) * 0.5;

    // ۱. قفل کامل جاده اصلی کاروان‌ها: هیچ سازه‌ای حق ساخت روی راه ندارد
    if (Math.abs(z) < eco.ROAD_FORBIDDEN_HALF_Z + halfFoot) {
      return false;
    }

    // ۲. محدوده قابل ساخت زمین
    if (!isPointBuildable(x, z)) {
      return false;
    }

    // ۳. عدم تداخل با سازه‌های ساخته‌شده دیگر
    const list = eco.getState().buildings || [];
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (ignoreUid && b.uid === ignoreUid) continue;
      const bDef = eco.BUILDING_CATALOG[b.type];
      const minDist = halfFoot + ((bDef && bDef.footprint) ? bDef.footprint * 0.5 : 60) + 16;
      if (Math.hypot(x - b.x, z - b.z) < minDist) {
        return false;
      }
    }

    return true;
  }

  function syncAllFromEconomy() {
    if (!THREE || !rootGroup || !window.ABADINO_ECONOMY) return;
    const list = window.ABADINO_ECONOMY.getState().buildings || [];
    const seen = new Set();

    list.forEach(b => {
      seen.add(b.uid);
      const existing = placedMeshes.get(b.uid);
      const y = getTerrainHeight(b.x, b.z);

      if (!existing || existing.level !== b.level) {
        if (existing) rootGroup.remove(existing.group);
        const model = buildModel(b.type, b.level);
        model.position.set(b.x, y, b.z);
        model.userData = { buildingUid: b.uid, type: b.type };
        model.traverse(ch => {
          ch.userData.buildingUid = b.uid;
        });
        rootGroup.add(model);
        placedMeshes.set(b.uid, { group: model, data: b, level: b.level });
      } else {
        existing.group.position.set(b.x, y, b.z);
        existing.data = b;
      }
    });

    for (const [uid, item] of placedMeshes.entries()) {
      if (!seen.has(uid)) {
        rootGroup.remove(item.group);
        placedMeshes.delete(uid);
      }
    }

    // به‌روزرسانی لیست سازه‌ها برای صدای محیطی (مثل اذان مسجد)
    if (window.ABADINO_VILLAGE && window.ABADINO_VILLAGE.setBuildings) {
      window.ABADINO_VILLAGE.setBuildings(list.map(b => ({ id: b.uid, type: b.type, x: b.x, z: b.z })));
    }
  }

  /* =========================================================
     شروع حالت جایگذاری (ساخت جدید یا جابه‌جایی)
     ========================================================= */
  function startPlacement(type, opts = {}) {
    cancelPlacement();
    clearSelection();
    if (!THREE || !rootGroup || !window.ABADINO_ECONOMY) return false;

    const eco = window.ABADINO_ECONOMY;
    const def = eco.BUILDING_CATALOG[type];
    if (!def) return false;

    const mode = opts.mode || "new";
    const buildingUid = opts.buildingUid || null;
    const level = opts.level || 1;
    const isFixed = Boolean(def.fixedPos);

    const startX = isFixed ? def.fixedPos.x : Math.round((opts.x ?? 0) / GRID_STEP) * GRID_STEP;
    const startZ = isFixed ? def.fixedPos.z : Math.round((opts.z ?? -520) / GRID_STEP) * GRID_STEP;

    const group = new THREE.Group();
    const model = buildModel(type, level);
    group.add(model);

    const { mats } = initShared(THREE);
    const foot = def.footprint || 110;

    // کادر سبز/قرمز زیر سازه
    const padGeo = new THREE.PlaneGeometry(foot + 26, foot + 26);
    const padMesh = new THREE.Mesh(padGeo, mats.validPad);
    padMesh.rotation.x = -Math.PI * 0.5;
    padMesh.position.y = 3;
    group.add(padMesh);

    // دایره شعاع پوشش (مثل کلش)
    let radiusMesh = null;
    if (def.radius && def.radius > 0) {
      const r = def.radius * (1 + (level - 1) * 0.12);
      const rGeo = new THREE.RingGeometry(r - 18, r, 48);
      radiusMesh = new THREE.Mesh(rGeo, mats.radiusBorder);
      radiusMesh.rotation.x = -Math.PI * 0.5;
      radiusMesh.position.y = 4;
      group.add(radiusMesh);
    }

    // ۴ فلش سه‌بعدی حرکتی (فقط برای سازه‌های آزاد، نه دارالحکومه ثابت)
    const arrowHits = [];
    if (!isFixed) {
      const arrowDist = foot * 0.72 + 42;
      const dirs = [
        { dx: 0, dz: -GRID_STEP, px: 0, pz: -arrowDist, rotY: 0 },
        { dx: 0, dz: GRID_STEP, px: 0, pz: arrowDist, rotY: Math.PI },
        { dx: GRID_STEP, dz: 0, px: arrowDist, pz: 0, rotY: -Math.PI * 0.5 },
        { dx: -GRID_STEP, dz: 0, px: -arrowDist, pz: 0, rotY: Math.PI * 0.5 }
      ];
      const arrowGeo = new THREE.ConeGeometry(18, 42, 6);
      dirs.forEach(d => {
        const a = new THREE.Mesh(arrowGeo, mats.arrowMat);
        a.rotation.x = -Math.PI * 0.5;
        a.rotation.z = d.rotY;
        a.position.set(d.px, 16, d.pz);
        a.userData = { placementAction: "nudge", dx: d.dx, dz: d.dz };
        group.add(a);
        arrowHits.push(a);
      });
    }

    // دکمه‌های تیک سبز و ضربدر قرمز سه‌بعدی
    const confirmHit = makeCircleButtonSprite("✓", "#16a34a", "#dcfce7");
    confirmHit.position.set(foot * 0.55 + 48, 64, foot * 0.45);
    confirmHit.userData = { placementAction: "confirm" };
    group.add(confirmHit);

    const cancelHit = makeCircleButtonSprite("✕", "#dc2626", "#fee2e2");
    cancelHit.position.set(-(foot * 0.55 + 48), 64, foot * 0.45);
    cancelHit.userData = { placementAction: "cancel" };
    group.add(cancelHit);

    rootGroup.add(group);
    placement = {
      mode,
      type,
      buildingUid,
      level,
      isFixed,
      x: startX,
      z: startZ,
      valid: true,
      group,
      padMesh,
      radiusMesh,
      arrowHits,
      confirmHit,
      cancelHit
    };

    updatePlacementPos(startX, startZ);
    return true;
  }

  function updatePlacementPos(x, z) {
    if (!placement) return;
    if (!placement.isFixed) {
      placement.x = Math.round(x / GRID_STEP) * GRID_STEP;
      placement.z = Math.round(z / GRID_STEP) * GRID_STEP;
    }
    const y = getTerrainHeight(placement.x, placement.z);
    placement.group.position.set(placement.x, y, placement.z);

    placement.valid = placement.isFixed
      ? true
      : validatePosition(placement.type, placement.x, placement.z, placement.buildingUid);

    const { mats } = initShared(THREE);
    placement.padMesh.material = placement.valid ? mats.validPad : mats.invalidPad;
    placement.confirmHit.material.opacity = placement.valid ? 1.0 : 0.35;
  }

  function confirmPlacement() {
    if (!placement || !window.ABADINO_ECONOMY) return { ok: false };
    if (!placement.valid) {
      return { ok: false, reason: "این محل مجاز نیست (روی جاده اصلی یا نزدیک سازه دیگر است)." };
    }

    let res;
    if (placement.mode === "move" && placement.buildingUid) {
      const ok = window.ABADINO_ECONOMY.moveBuilding(placement.buildingUid, placement.x, placement.z);
      res = { ok };
    } else {
      res = window.ABADINO_ECONOMY.placeBuilding(placement.type, placement.x, placement.z);
    }

    if (res.ok) {
      const doneType = placement.type;
      cancelPlacement();
      syncAllFromEconomy();
      if (onPlacementDone) onPlacementDone(doneType);
    }
    return res;
  }

  function cancelPlacement() {
    if (!placement) return;
    if (rootGroup && placement.group) rootGroup.remove(placement.group);
    placement = null;
  }

  /* =========================================================
     انتخاب سازه ساخته‌شده (نمایش هاله و دایره پوشش کلشی)
     ========================================================= */
  function selectBuilding(uid) {
    clearSelection();
    if (!uid || !placedMeshes.has(uid) || !window.ABADINO_ECONOMY) return;
    selectedUid = uid;

    const item = placedMeshes.get(uid);
    const b = item.data;
    const def = window.ABADINO_ECONOMY.BUILDING_CATALOG[b.type];
    const { mats } = initShared(THREE);
    const y = getTerrainHeight(b.x, b.z);

    const foot = (def && def.footprint) ? def.footprint : 110;
    selectionRing = new THREE.Mesh(new THREE.RingGeometry(foot * 0.56, foot * 0.68, 36), mats.selectGlow);
    selectionRing.rotation.x = -Math.PI * 0.5;
    selectionRing.position.set(b.x, y + 4, b.z);
    rootGroup.add(selectionRing);

    if (def && def.radius > 0) {
      const r = def.radius * (1 + (b.level - 1) * 0.12);
      selectionRadiusRing = new THREE.Mesh(new THREE.RingGeometry(r - 16, r, 56), mats.radiusBorder);
      selectionRadiusRing.rotation.x = -Math.PI * 0.5;
      selectionRadiusRing.position.set(b.x, y + 3, b.z);
      rootGroup.add(selectionRadiusRing);
    }

    if (onBuildingSelected) onBuildingSelected(b);
  }

  function clearSelection() {
    selectedUid = null;
    if (selectionRing && rootGroup) { rootGroup.remove(selectionRing); selectionRing = null; }
    if (selectionRadiusRing && rootGroup) { rootGroup.remove(selectionRadiusRing); selectionRadiusRing = null; }
  }

  /* =========================================================
     مدیریت لمس و کلیک روی صحنه سه‌بعدی (Raycasting)
     ========================================================= */
  function raycastGround(clientX, clientY, canvas) {
    if (!THREE || !camera || !canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);

    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    return ray.ray.intersectPlane(plane, hit) ? hit : null;
  }

  function handleTap(clientX, clientY, canvas) {
    if (!THREE || !camera || !canvas || !rootGroup) return false;
    const rect = canvas.getBoundingClientRect();
    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);

    // اگر در حالت جایگذاری هستیم، اول دکمه‌های سه‌بعدی (تیک، ضربدر، ۴ فلش) بررسی شوند
    if (placement) {
      const targets = [placement.confirmHit, placement.cancelHit, ...placement.arrowHits];
      const hits = ray.intersectObjects(targets, false);
      if (hits.length > 0) {
        const act = hits[0].object.userData;
        if (act.placementAction === "confirm") {
          const res = confirmPlacement();
          if (!res.ok && res.reason && window.ABADINO_VILLAGE_HUD && window.ABADINO_VILLAGE_HUD.toast) {
            window.ABADINO_VILLAGE_HUD.toast(res.reason, true);
          }
          return true;
        }
        if (act.placementAction === "cancel") {
          cancelPlacement();
          return true;
        }
        if (act.placementAction === "nudge") {
          updatePlacementPos(placement.x + act.dx, placement.z + act.dz);
          return true;
        }
      }

      // لمس روی زمین در حالت جایگذاری => انتقال سازه به آن نقطه
      if (!placement.isFixed) {
        const pt = raycastGround(clientX, clientY, canvas);
        if (pt) {
          updatePlacementPos(pt.x, pt.z);
          return true;
        }
      }
      return true;
    }

    // بررسی انتخاب یکی از سازه‌های ساخته‌شده
    const groups = Array.from(placedMeshes.values()).map(i => i.group);
    const hits = ray.intersectObjects(groups, true);
    if (hits.length > 0) {
      const uid = hits[0].object.userData.buildingUid;
      if (uid) {
        selectBuilding(uid);
        return true;
      }
    }

    clearSelection();
    if (onBuildingSelected) onBuildingSelected(null);
    return false;
  }

  function handleDragMove(clientX, clientY, canvas) {
    if (!placement || placement.isFixed) return false;
    const pt = raycastGround(clientX, clientY, canvas);
    if (pt) {
      updatePlacementPos(pt.x, pt.z);
      return true;
    }
    return false;
  }

  function init(T, opts = {}) {
    THREE = T;
    scene = opts.scene;
    camera = opts.camera;
    if (typeof opts.getTerrainHeight === "function") getTerrainHeight = opts.getTerrainHeight;
    if (typeof opts.isPointBuildable === "function") isPointBuildable = opts.isPointBuildable;
    onBuildingSelected = opts.onBuildingSelected || null;
    onPlacementDone = opts.onPlacementDone || null;

    if (rootGroup && scene) scene.remove(rootGroup);
    rootGroup = new THREE.Group();
    scene.add(rootGroup);
    placedMeshes.clear();

    syncAllFromEconomy();
  }

  return {
    init,
    syncAllFromEconomy,
    startPlacement,
    confirmPlacement,
    cancelPlacement,
    isPlacing: () => Boolean(placement),
    selectBuilding,
    clearSelection,
    handleTap,
    handleDragMove
  };
})();

