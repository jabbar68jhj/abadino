/* =========================================================
   آبادینو | ماژول مستقل سازه‌های اقلیمی و کشاورزی (village-structures-ext.js)
   - بادگیر سنتی ایرانی (۳ سطح متمایز برگرفته از معماری اصیل یزد و کاشان)
   - خرمنگاه سنتی (۳ سطح با کف کوبیده، بافه‌ها و انیمیشن چرخش چوم خرمن‌کوب)
   - مزرعه با ابعاد دلخواه (۳ سطح + ۷ مرحله انیمیشن شخم، بذر، جوانه، رشد، رسیدگی، درو و بافه با InstancedMesh فوق‌سبک)
   - راه مخصوص مزارع + جوی آبیاری دور مزرعه + اتصال زنجیره‌ای مزارع به راه و آب
   ========================================================= */

window.ABADINO_STRUCTURES_EXT = (() => {
  const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
  const GRID_SIZE = 36;

  let cachedPlowedSoilTex = null;
  let cachedThreshingFloorTex = null;
  let cachedFarmRoadTex = null;
  let sharedPlowedMat = null;
  let sharedIrrigationStoneMat = null;

  function eng() { return window.ABADINO_VILLAGE_ENGINE || null; }

  function applyTexQuality(tex) {
    if (!tex) return tex;
    tex.anisotropy = isMobileDevice ? 2 : 4;
    return tex;
  }

  // بافت خاک شخم‌خورده سنتی (شیارهای منظم کشاورزی)
  function getPlowedSoilTexture(THREE, repeatX = 1, repeatY = 1) {
    if (!cachedPlowedSoilTex) {
      const c = document.createElement("canvas");
      c.width = 128; c.height = 128;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#5c3f26";
      ctx.fillRect(0, 0, 128, 128);
      for (let row = 0; row < 8; row++) {
        const y = row * 16;
        ctx.fillStyle = "#472f1b";
        ctx.fillRect(0, y, 128, 5);
        ctx.fillStyle = "#704d30";
        ctx.fillRect(0, y + 5, 128, 7);
        ctx.fillStyle = "#855e3c";
        ctx.fillRect(0, y + 12, 128, 4);
      }
      for (let i = 0; i < 240; i++) {
        ctx.fillStyle = i % 2 === 0 ? "rgba(38, 22, 10, 0.28)" : "rgba(170, 125, 76, 0.2)";
        ctx.fillRect(Math.random() * 128, Math.random() * 128, 2.5, 2);
      }
      cachedPlowedSoilTex = applyTexQuality(new THREE.CanvasTexture(c));
      cachedPlowedSoilTex.wrapS = cachedPlowedSoilTex.wrapT = THREE.RepeatWrapping;
    }
    const tex = cachedPlowedSoilTex.clone();
    tex.needsUpdate = true;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    return tex;
  }

  // بافت کف کوبیده و صاف خرمنگاه با ذرات کاه طلایی
  function getThreshingFloorTexture(THREE) {
    if (cachedThreshingFloorTex) return cachedThreshingFloorTex;
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#c8a368";
    ctx.fillRect(0, 0, 256, 256);
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 126);
    grad.addColorStop(0, "#dfbe82");
    grad.addColorStop(0.65, "#cba56a");
    grad.addColorStop(1, "#a68049");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // رد دایره‌ای چرخش چوم خرمن‌کوب روی کف کوبیده
    ctx.strokeStyle = "rgba(130, 92, 42, 0.26)";
    ctx.lineWidth = 3;
    [34, 54, 74, 94, 110].forEach(r => {
      ctx.beginPath(); ctx.arc(128, 128, r, 0, Math.PI * 2); ctx.stroke();
    });
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 3 === 0 ? "rgba(250, 212, 92, 0.65)" : "rgba(122, 86, 40, 0.25)";
      ctx.save();
      ctx.translate(Math.random() * 256, Math.random() * 256);
      ctx.rotate(Math.random() * Math.PI);
      ctx.fillRect(-3, -0.7, 6, 1.4);
      ctx.restore();
    }
    cachedThreshingFloorTex = applyTexQuality(new THREE.CanvasTexture(c));
    return cachedThreshingFloorTex;
  }

  // بافت راه خاکی روستایی مخصوص مزارع (با رگه‌های سبز چمنی در لبه‌ها)
  function getFarmRoadTexture(THREE) {
    if (cachedFarmRoadTex) return cachedFarmRoadTex;
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#b8955c";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "rgba(85, 118, 52, 0.32)";
    ctx.fillRect(0, 0, 128, 14);
    ctx.fillRect(0, 114, 128, 14);
    ctx.fillRect(0, 0, 14, 128);
    ctx.fillRect(114, 0, 14, 128);
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = i % 2 === 0 ? "rgba(110, 78, 40, 0.3)" : "rgba(230, 206, 155, 0.26)";
      ctx.fillRect(12 + Math.random() * 104, 12 + Math.random() * 104, 5, 3);
    }
    cachedFarmRoadTex = applyTexQuality(new THREE.CanvasTexture(c));
    return cachedFarmRoadTex;
  }

  function getSharedIrrigationStoneMat(THREE) {
    if (!sharedIrrigationStoneMat) {
      sharedIrrigationStoneMat = new THREE.MeshStandardMaterial({ color: 0x766d60, roughness: 0.92, metalness: 0.02 });
      sharedIrrigationStoneMat.userData = { isShared: true };
    }
    return sharedIrrigationStoneMat;
  }

  function getWindcatcherRadiusCells(level = 1) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    if (lvl === 1) return 5.5;
    if (lvl === 2) return 8.5;
    return 12.5;
  }

  function boxesTouchCoords(ax, az, awTiles, adTiles, bx, bz, bwTiles, bdTiles, tol = 10) {
    const aw = (awTiles * GRID_SIZE) * 0.5, ad = (adTiles * GRID_SIZE) * 0.5;
    const bw = (bwTiles * GRID_SIZE) * 0.5, bd = (bdTiles * GRID_SIZE) * 0.5;
    return Math.abs(ax - bx) <= (aw + bw + tol) && Math.abs(az - bz) <= (ad + bd + tol);
  }

  // بررسی اتصال زنجیره‌ای مزرعه به راه:
  // اگر یک مزرعه به راه یا راه مزرعه متصل باشد، مزارع متصل به آن نیز تأیید می‌شوند
  function isFarmConnectedToRoad(farmId, listInput = null) {
    const e = eng();
    const list = listInput || (e ? e.getSavedBuildings() : []);
    const target = list.find(b => b.id === farmId);
    if (!target) return false;

    const MAIN_ROAD_HALF_W = e ? e.MAIN_ROAD_HALF_W : 108;
    const PLAZA_OUTER_R = e ? e.PLAZA_OUTER_R : 684;
    const hasPlaza = list.some(b => b.type === "central_plaza");

    const isDirectRoadAnchor = (b) => {
      const hd = ((b.tilesD || 1) * GRID_SIZE) * 0.5;
      const hw = ((b.tilesW || 1) * GRID_SIZE) * 0.5;
      if (Math.abs(b.z) - hd <= MAIN_ROAD_HALF_W + 10) return true;
      if (hasPlaza && Math.hypot(b.x, b.z) - Math.max(hw, hd) <= PLAZA_OUTER_R + 20) return true;
      return false;
    };

    // گره‌های شبکه دسترسی: تمام راه‌های شهر، راه‌های مزرعه، مظهر قنات و خود مزارع
    const pathNodes = list.filter(b =>
      b.type === "road_small" ||
      b.type === "road_big" ||
      b.type === "farm_road" ||
      b.type === "qanat_outlet" ||
      b.type === "qanat_channel" ||
      b.type === "farm"
    );

    const visited = new Set();
    const queue = [];
    for (const node of pathNodes) {
      if (isDirectRoadAnchor(node)) {
        visited.add(node.id);
        queue.push(node);
      }
    }

    while (queue.length > 0) {
      const cur = queue.shift();
      if (cur.id === farmId) return true;
      for (const other of pathNodes) {
        if (visited.has(other.id)) continue;
        if (boxesTouchCoords(cur.x, cur.z, cur.tilesW || 1, cur.tilesD || 1, other.x, other.z, other.tilesW || 1, other.tilesD || 1, 14)) {
          visited.add(other.id);
          queue.push(other);
        }
      }
    }

    return visited.has(farmId);
  }

  // آیا یک قطعه راه مزرعه مجاز به ساخت در (x, z) است؟ (فقط در محدوده مزارع یا متصل به راه مزرعه)
  function isFarmRoadPositionValid(x, z, listInput = null) {
    const e = eng();
    const list = listInput || (e ? e.getSavedBuildings() : []);
    return list.some(b => {
      if (b.type !== "farm" && b.type !== "farm_road" && b.type !== "threshing_floor") return false;
      return boxesTouchCoords(x, z, 1, 1, b.x, b.z, b.tilesW || 1, b.tilesD || 1, 14);
    });
  }

  // آیا یک مزرعه (به‌طور مستقیم یا از طریق مزرعه آبیاری‌شده مجاور) به شبکه جوی آب آبادی، رودخانه یا مظهر قنات وصل است؟
  function canIrrigateFarm(farmObj, listInput = null) {
    const e = eng();
    if (!farmObj || farmObj.type !== "farm") return { ok: false, reason: "ابتدا یک مزرعه انتخاب کنید" };
    const list = listInput || (e ? e.getSavedBuildings() : []);
    const net = e?.computeWateredChannelNetwork ? e.computeWateredChannelNetwork(list) : { wateredKeys: new Set(), activeOutlets: [] };
    const mainBlocks = e?.getMainRoadChannels ? e.getMainRoadChannels() : [];
    const ringCh = e?.getPlazaRingChannels ? e.getPlazaRingChannels() : [];
    const MAIN_ROAD_HALF_W = e ? e.MAIN_ROAD_HALF_W : 108;
    const PLAZA_OUTER_R = e ? e.PLAZA_OUTER_R : 684;

    const wateredRoads = list.filter(b => (b.type === "road_small" || b.type === "road_big") && b.hasChannel && net.wateredKeys.has("road:" + b.id));
    const farmRoads = list.filter(b => b.type === "farm_road");
    const activeOutlets = net.activeOutlets || [];

    const farmDirectlyTouchesWater = (f) => {
      const hw = ((f.tilesW || 2) * GRID_SIZE) * 0.5;
      const hd = ((f.tilesD || 2) * GRID_SIZE) * 0.5;

      // ۱. تماس مستقیم با رودخانه
      if (e?.isBoxNearRiver && e.isBoxNearRiver(f.x, f.z, hd, 220)) return true;

      // ۲. تماس مستقیم با مظهر قنات فعال
      if (activeOutlets.some(out => boxesTouchCoords(f.x, f.z, f.tilesW || 2, f.tilesD || 2, out.x, out.z, out.tilesW || 1, out.tilesD || 1, 20))) return true;

      // ۳. تماس مستقیم با جوی آب روی راه‌های شهر
      if (wateredRoads.some(r => boxesTouchCoords(f.x, f.z, f.tilesW || 2, f.tilesD || 2, r.x, r.z, r.tilesW || 1, r.tilesD || 1, 18))) return true;

      // ۴. تماس با بلوک جوی آب روی راه اصلی
      if (mainBlocks.length > 0 && Math.abs(f.z) - hd <= MAIN_ROAD_HALF_W + 24 && e?.getMainRoadBlockIndex) {
        const minIdx = e.getMainRoadBlockIndex(f.x - hw - 16);
        const maxIdx = e.getMainRoadBlockIndex(f.x + hw + 16);
        for (let bIdx = minIdx; bIdx <= maxIdx; bIdx++) {
          if (mainBlocks.includes(bIdx) && net.wateredKeys.has("main:" + bIdx)) return true;
        }
      }

      // ۵. تماس با جوی دور میدان مرکزی
      if (ringCh.length > 0 && net.wateredKeys.has("plaza:ring") && Math.hypot(f.x, f.z) - Math.max(hw, hd) <= PLAZA_OUTER_R + 28) return true;

      // ۶. تماس از طریق راه مزرعه که خود آن به جوی آب‌دار وصل باشد
      const touchingFarmRoads = farmRoads.filter(fr => boxesTouchCoords(f.x, f.z, f.tilesW || 2, f.tilesD || 2, fr.x, fr.z, 1, 1, 16));
      for (const fr of touchingFarmRoads) {
        if (wateredRoads.some(r => boxesTouchCoords(fr.x, fr.z, 1, 1, r.x, r.z, r.tilesW || 1, r.tilesD || 1, 18))) return true;
        if (activeOutlets.some(out => boxesTouchCoords(fr.x, fr.z, 1, 1, out.x, out.z, out.tilesW || 1, out.tilesD || 1, 20))) return true;
      }
      return false;
    };

    // BFS روی مزارع آبیاری‌شده + مزرعه هدف
    const candidateFarms = list.filter(b => b.type === "farm" && (b.hasIrrigation || b.id === farmObj.id));
    if (!candidateFarms.some(f => f.id === farmObj.id)) candidateFarms.push(farmObj);

    const visited = new Set();
    const queue = [];
    for (const f of candidateFarms) {
      if (farmDirectlyTouchesWater(f)) {
        visited.add(f.id);
        queue.push(f);
      }
    }

    while (queue.length > 0) {
      const cur = queue.shift();
      if (cur.id === farmObj.id) return { ok: true };
      for (const other of candidateFarms) {
        if (!visited.has(other.id) && boxesTouchCoords(cur.x, cur.z, cur.tilesW || 2, cur.tilesD || 2, other.x, other.z, other.tilesW || 2, other.tilesD || 2, 18)) {
          visited.add(other.id);
          queue.push(other);
        }
      }
    }

    return {
      ok: false,
      reason: "برای فعال‌سازی جوی آبیاری، مزرعه باید به جوی آب آبادی، رودخانه، مظهر قنات یا یک مزرعه آبیاری‌شده متصل باشد."
    };
  }

  /* =========================================================
     ۱. بادگیر سنتی ایرانی (مربع ۱×۱، ۳ سطح ارتقا با تحول ساختاری کامل)
     بر اساس نمونه‌های اصیل بادگیرهای یزد، کاشان و باغ دولت‌آباد
     ========================================================= */
  function createWindcatcherMesh(THREE, level = 1, isPreview = false) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group();
    const body = new THREE.Group();
    body.name = "buildingBody";
    root.add(body);

    const e = eng();
    const opacity = isPreview ? 0.72 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => {
      const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.88, metalness: 0.04, transparent, opacity }, opts));
      if (isPreview) previewMats.push(m);
      return m;
    };

    const kahgelTex = e?.getKahgelTexture ? e.getKahgelTexture(THREE) : null;
    const kahgelDarkTex = e?.getKahgelDarkTexture ? e.getKahgelDarkTexture(THREE) : null;
    const brickTex = e?.getFiredBrickTexture ? e.getFiredBrickTexture(THREE) : null;
    const stoneTex = e?.getDressedStoneTexture ? e.getDressedStoneTexture(THREE) : null;
    const winTex = e?.getLatticeWindowTexture ? e.getLatticeWindowTexture(THREE) : null;

    const matStone = mkMat(0xc4bbb0, stoneTex ? { map: stoneTex } : {});
    const matKahgel = mkMat(0xdfb880, kahgelTex ? { map: kahgelTex } : {});
    const matKahgelDark = mkMat(0xbc915a, kahgelDarkTex ? { map: kahgelDarkTex } : {});
    const matBrick = mkMat(0xc37b46, brickTex ? { map: brickTex } : {});
    const matWood = mkMat(0x5c381c, { roughness: 0.84 });
    const matVoid = mkMat(0x1b120b, { roughness: 0.98 });
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.24, metalness: 0.22, emissive: 0x0369a1, emissiveIntensity: 0.22 });
    const matWater = mkMat(0x38bdf8, { roughness: 0.16, metalness: 0.18, emissive: 0x0284c7, emissiveIntensity: 0.28 });
    const matGold = mkMat(0xfacc15, { roughness: 0.26, metalness: 0.74 });
    const matWin = mkMat(0xffffff, winTex ? { map: winTex, emissive: 0xf59e0b, emissiveIntensity: 0.0 } : { color: 0xb48a3c });
    const matGlow = mkMat(0xffe082, { emissive: 0xffb300, emissiveIntensity: 0.65 });

    const addBox = (w, h, d, x, y, z, mat, cast = false) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      if (!isPreview && cast) { m.castShadow = true; m.receiveShadow = true; }
      else if (!isPreview) m.receiveShadow = true;
      body.add(m);
      return m;
    };

    // سکوی پایه مربع ۱×۱ (۳۶×۳۶)
    addBox(36, 3.2, 36, 0, 1.6, 0, matStone, false);
    addBox(32, 1.4, 32, 0, 3.9, 0, matKahgelDark, false);

    if (lvl === 1) {
      // سطح ۱: بادگیر خشتی-کاه‌گلی اصیل چهارطرفه روستایی با حوضچه کوچک خنک‌سازی در پایه
      addBox(24, 10, 24, 0, 9.5, 0, matKahgel, true);
      // حوضچه کوچک سرداب جلوی پایه
      addBox(12, 2.2, 7.5, 0, 5.2, 13.5, matBrick, false);
      addBox(9.6, 1.2, 5.4, 0, 6.2, 13.5, matWater, false);

      // بدنه تنوره بادگیر
      const shaftH = 38;
      addBox(18, shaftH, 16, 0, 14.5 + shaftH * 0.5, 0, matKahgel, true);
      // طوقه آجری میانه
      addBox(19.4, 2.5, 17.4, 0, 33, 0, matBrick, false);

      // چوب‌بست‌های سنتی بیرون‌زده از بدنه (ویژگی شاخص بادگیرهای یزد)
      [22, 30, 38].forEach(py => {
        const pX = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 23, 5), matWood);
        pX.rotation.z = Math.PI * 0.5; pX.position.set(0, py, 0);
        const pZ = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 21, 5), matWood);
        pZ.rotation.x = Math.PI * 0.5; pZ.position.set(0, py, 0);
        body.add(pX, pZ);
      });

      // قفسه بالایی دهانه‌های بادگیر (۳ دهانه عمودی باریک در جلو/عقب و ۲ دهانه در طرفین)
      const headY = 47.5, headH = 12;
      addBox(18.5, headH, 16.5, 0, headY, 0, matVoid, false);
      [-6.8, -2.3, 2.3, 6.8].forEach(vx => {
        addBox(1.8, headH + 0.8, 2.6, vx, headY, 7.8, matBrick, false);
        addBox(1.8, headH + 0.8, 2.6, vx, headY, -7.8, matBrick, false);
      });
      [-5.6, 0, 5.6].forEach(vz => {
        addBox(2.6, headH + 0.8, 1.8, -8.8, headY, vz, matBrick, false);
        addBox(2.6, headH + 0.8, 1.8, 8.8, headY, vz, matBrick, false);
      });

      // قرنیز دندان‌موشی و سقف چپیله/خرپشته
      addBox(21.5, 2.4, 19.5, 0, 54.6, 0, matBrick, true);
      addBox(18.5, 2.2, 16.5, 0, 56.8, 0, matKahgelDark, false);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(13.5, 5.5, 4), matKahgel);
      roof.rotation.y = Math.PI * 0.25;
      roof.position.set(0, 60.5, 0);
      body.add(roof);

    } else if (lvl === 2) {
      // سطح ۲: بادگیر بلند آجری-کاه‌گلی شهری (سبک کاشان/یزد) با تالار قوسی سرداب، کاشی فیروزه‌ای و ۴ دهانه بلند
      addBox(28, 14, 28, 0, 11.5, 0, matBrick, true);
      addBox(30, 2.4, 30, 0, 19.5, 0, matTurquoise, false);
      // پنجره‌های مشبک ارسی در تالار خنک‌سازی پایین
      [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].forEach(ang => {
        const w = new THREE.Mesh(new THREE.BoxGeometry(9.5, 7.5, 1.8), matWin);
        w.position.set(Math.sin(ang) * 14.2, 11.5, Math.cos(ang) * 14.2);
        w.rotation.y = ang;
        body.add(w);
      });
      // حوضچه فیروزه‌ای جلو
      addBox(14, 2.6, 7, 0, 5.6, 14.6, matTurquoise, false);
      addBox(11.6, 1.4, 5, 0, 6.8, 14.6, matWater, false);

      // تنوره کشیده با ستونک‌های عمودی گوشه
      const shaftH = 44;
      addBox(20, shaftH, 18, 0, 20.5 + shaftH * 0.5, 0, matKahgel, true);
      [[-10, -9], [10, -9], [-10, 9], [10, 9]].forEach(([px, pz]) => {
        addBox(2.6, shaftH + 2, 2.6, px, 20.5 + shaftH * 0.5, pz, matBrick, false);
      });
      addBox(21.6, 2.8, 19.6, 0, 44, 0, matTurquoise, false);

      // چوب‌بست‌های متعدد معماری اصیل
      [27, 34, 41, 49].forEach(py => {
        const pX = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 26, 5), matWood);
        pX.rotation.z = Math.PI * 0.5; pX.position.set(0, py, 0);
        const pZ = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 24, 5), matWood);
        pZ.rotation.x = Math.PI * 0.5; pZ.position.set(0, py, 0);
        body.add(pX, pZ);
      });

      // قفسه دهانه‌های عمودی بلند (۴ دهانه باریک در عرض و ۳ در عمق)
      const headY = 61, headH = 16;
      addBox(20.6, headH, 18.6, 0, headY, 0, matVoid, false);
      [-8.8, -4.4, 0, 4.4, 8.8].forEach(vx => {
        addBox(1.8, headH + 1, 2.8, vx, headY, 8.8, matBrick, false);
        addBox(1.8, headH + 1, 2.8, vx, headY, -8.8, matBrick, false);
      });
      [-7.2, -2.4, 2.4, 7.2].forEach(vz => {
        addBox(2.8, headH + 1, 1.8, -9.8, headY, vz, matBrick, false);
        addBox(2.8, headH + 1, 1.8, 9.8, headY, vz, matBrick, false);
      });

      // قرنیز کاشی‌کاری و سقف خرپشته دوشیب
      addBox(24, 2.8, 22, 0, 70.4, 0, matBrick, true);
      addBox(22, 2.2, 20, 0, 72.8, 0, matTurquoise, false);
      const ridge = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 13.5, 6.5, 4), matBrick);
      ridge.rotation.y = Math.PI * 0.25;
      ridge.position.set(0, 77, 0);
      const finial = new THREE.Mesh(new THREE.ConeGeometry(1.6, 5.5, 6), matGold);
      finial.position.set(0, 82.8, 0);
      body.add(ridge, finial);

    } else {
      // سطح ۳: بادگیر باشکوه هشت‌وجهی دوطبقه (الهام‌گرفته از بادگیر باغ دولت‌آباد یزد)
      const octBase = new THREE.Mesh(new THREE.CylinderGeometry(15.2, 16.5, 16, 8), matBrick);
      octBase.position.set(0, 12.5, 0);
      if (!isPreview) { octBase.castShadow = true; octBase.receiveShadow = true; }
      const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 2.8, 8), matTurquoise);
      baseCollar.position.set(0, 21.5, 0);
      body.add(octBase, baseCollar);

      // حوضچه هشت‌ضلعی و فانوس‌های ۴ گوشه در حیاط خنک‌سازی
      const poolRim = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.8, 2.4, 8), matTurquoise);
      poolRim.position.set(0, 5.5, 13.2);
      const poolW = new THREE.Mesh(new THREE.CylinderGeometry(5.0, 5.0, 1.4, 8), matWater);
      poolW.position.set(0, 6.5, 13.2);
      body.add(poolRim, poolW);

      [[-13.5, -13.5], [13.5, -13.5], [-13.5, 13.5], [13.5, 13.5]].forEach(([lx, lz]) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 8, 6), matStone);
        post.position.set(lx, 8.5, lz);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(1.5, 7, 7), matGlow);
        bulb.position.set(lx, 13.4, lz);
        body.add(post, bulb);
      });

      // طبقه اول هشت‌وجهی با ۸ پنجره ارسی و بادگیر میانی
      const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 13.0, 28, 8), matKahgel);
      tier1.position.set(0, 36.5, 0);
      if (!isPreview) { tier1.castShadow = true; tier1.receiveShadow = true; }
      body.add(tier1);

      // بالکن و کتیبه میانی فیروزه‌ای-طلایی
      const midBand = new THREE.Mesh(new THREE.CylinderGeometry(13.8, 13.2, 3.4, 8), matBrick);
      midBand.position.set(0, 51.5, 0);
      const midTile = new THREE.Mesh(new THREE.CylinderGeometry(13.4, 13.4, 2.0, 8), matTurquoise);
      midTile.position.set(0, 54.0, 0);
      body.add(midBand, midTile);

      // طبقه دوم بلند هشت‌وجهی (قفسه ۸ وجهی دهانه‌های بادگیر)
      const tier2Core = new THREE.Mesh(new THREE.CylinderGeometry(9.8, 10.6, 28, 8), matVoid);
      tier2Core.position.set(0, 69, 0);
      body.add(tier2Core);

      // ۸ ستون عمودی و تیغه‌های جداکننده دهانه‌های بادگیر در هر ۸ جهت باد
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const rib = new THREE.Mesh(new THREE.BoxGeometry(2.2, 30, 2.8), matBrick);
        rib.position.set(Math.cos(ang) * 10.4, 69, Math.sin(ang) * 10.4);
        rib.rotation.y = -ang;
        body.add(rib);

        const subAng = ang + Math.PI / 8;
        const subFin = new THREE.Mesh(new THREE.BoxGeometry(1.2, 26, 2.0), matKahgelDark);
        subFin.position.set(Math.cos(subAng) * 10.0, 69, Math.sin(subAng) * 10.0);
        subFin.rotation.y = -subAng;
        body.add(subFin);

        // چوب‌بست‌های تزئینی در ۸ جهت
        if (i % 2 === 0) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 25, 5), matWood);
          pole.rotation.z = Math.PI * 0.5;
          pole.rotation.y = ang;
          pole.position.set(0, 36, 0);
          body.add(pole);
        }
      }

      // تاج طلایی، قرنیز هشت‌ضلعی و گنبدک فیروزه‌ای بر فراز بادگیر
      const topCornice = new THREE.Mesh(new THREE.CylinderGeometry(13.2, 11.4, 3.6, 8), matBrick);
      topCornice.position.set(0, 84.5, 0);
      const goldBand = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 12.2, 2.0, 8), matGold);
      goldBand.position.set(0, 87.2, 0);
      const topDome = new THREE.Mesh(new THREE.SphereGeometry(9.6, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), matTurquoise);
      topDome.position.set(0, 87.5, 0);
      const finial = new THREE.Mesh(new THREE.ConeGeometry(1.8, 7.5, 6), matGold);
      finial.position.set(0, 99.5, 0);
      body.add(topCornice, goldBand, topDome, finial);
    }

    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  /* =========================================================
     ۲. خرمنگاه سنتی (۲×۲ = ۷۲×۷۲، ۳ سطح + انیمیشن چرخش چوم خرمن‌کوب)
     ========================================================= */
  function createThreshingFloorMesh(THREE, level = 1, isPreview = false, buildingData = null) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group();
    const body = new THREE.Group();
    body.name = "buildingBody";
    root.add(body);

    const e = eng();
    const opacity = isPreview ? 0.72 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => {
      const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.9, metalness: 0.03, transparent, opacity }, opts));
      if (isPreview) previewMats.push(m);
      return m;
    };

    const kahgelTex = e?.getKahgelTexture ? e.getKahgelTexture(THREE) : null;
    const kahgelDarkTex = e?.getKahgelDarkTexture ? e.getKahgelDarkTexture(THREE) : null;
    const brickTex = e?.getFiredBrickTexture ? e.getFiredBrickTexture(THREE) : null;
    const stoneTex = e?.getDressedStoneTexture ? e.getDressedStoneTexture(THREE) : null;

    const matGround = mkMat(0xc4a16c, kahgelDarkTex ? { map: kahgelDarkTex } : {});
    const matFloor = mkMat(0xffffff, { map: getThreshingFloorTexture(THREE), roughness: 0.88 });
    const matKahgel = mkMat(0xdfb882, kahgelTex ? { map: kahgelTex } : {});
    const matBrick = mkMat(0xc07944, brickTex ? { map: brickTex } : {});
    const matStone = mkMat(0xaca498, stoneTex ? { map: stoneTex } : {});
    const matWood = mkMat(0x633c1e, { roughness: 0.84 });
    const matStraw = mkMat(0xeab308, { roughness: 0.94 });
    const matSack = mkMat(0xd6c29b, { roughness: 0.95 });
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.26, metalness: 0.22 });
    const matGold = mkMat(0xfacc15, { roughness: 0.28, metalness: 0.7 });

    // محوطه پایه ۲×۲ (۷۲×۷۲)
    const pad = new THREE.Mesh(new THREE.BoxGeometry(72, 2.8, 72), matGround);
    pad.position.set(0, 1.4, 0);
    if (!isPreview) pad.receiveShadow = true;
    body.add(pad);

    // کف دایره‌ای کوبیده و صاف خرمنگاه
    const ringRadius = lvl === 3 ? 25.5 : 24.5;
    const floorCenterZ = lvl >= 2 ? 6.5 : 0;
    const circleFloor = new THREE.Mesh(new THREE.CylinderGeometry(ringRadius, ringRadius + 1.5, 1.4, 24), matFloor);
    circleFloor.position.set(0, 3.2, floorCenterZ);
    if (!isPreview) circleFloor.receiveShadow = true;
    body.add(circleFloor);

    // دیوارک کوتاه گرداگرد خرمنگاه برای مهار خوشه‌ها و کاه
    const rimMat = lvl === 3 ? matBrick : (lvl === 2 ? matStone : matKahgel);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(ringRadius + 0.6, 1.8, 6, 24), rimMat);
    rim.rotation.x = Math.PI * 0.5;
    rim.position.set(0, 4.2, floorCenterZ);
    body.add(rim);

    // تیرک مرکزی + بازوی چرخان چوم/گردونه خرمن‌کوب (برای انیمیشن جداسازی دانه از خوشه)
    const pivotPole = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.1, 16, 8), matWood);
    pivotPole.position.set(0, 11.5, floorCenterZ);
    if (!isPreview) pivotPole.castShadow = true;
    body.add(pivotPole);

    const threshingRig = new THREE.Group();
    threshingRig.name = "threshingRig";
    threshingRig.position.set(0, 6.2, floorCenterZ);

    const beam = new THREE.Mesh(new THREE.BoxGeometry(ringRadius * 0.85, 1.5, 1.8), matWood);
    beam.position.set(ringRadius * 0.42, 3.0, 0);
    threshingRig.add(beam);

    // گردونه چوبی خرمن‌کوب (چوم)
    const sledge = new THREE.Mesh(new THREE.BoxGeometry(9.5, 2.2, 6.4), matWood);
    sledge.position.set(ringRadius * 0.68, -0.6, 0);
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 7.2, 8), matStone);
    roller.rotation.x = Math.PI * 0.5;
    roller.position.set(ringRadius * 0.68, -1.6, 0);
    threshingRig.add(sledge, roller);

    // در سطح ۳ یک بازوی دوم متقارن هم اضافه می‌شود (سرعت و زیبایی بیشتر)
    if (lvl >= 3) {
      const beam2 = new THREE.Mesh(new THREE.BoxGeometry(ringRadius * 0.82, 1.5, 1.8), matWood);
      beam2.position.set(-ringRadius * 0.41, 3.0, 0);
      const sledge2 = new THREE.Mesh(new THREE.BoxGeometry(9.2, 2.2, 6.2), matWood);
      sledge2.position.set(-ringRadius * 0.66, -0.6, 0);
      const roller2 = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 7.0, 8), matStone);
      roller2.rotation.x = Math.PI * 0.5;
      roller2.position.set(-ringRadius * 0.66, -1.6, 0);
      threshingRig.add(beam2, sledge2, roller2);
    }

    body.add(threshingRig);

    // انبوه خوشه‌ها و کاه طلایی روی کف خرمنگاه (هنگام فعال بودن عملیات خرمن‌کوبی پرتر می‌شود)
    const isActiveThreshing = Boolean(buildingData && buildingData.threshingEndAt && buildingData.threshingEndAt > Date.now());
    const grainRing = new THREE.Mesh(new THREE.TorusGeometry(ringRadius * 0.65, isActiveThreshing ? 3.2 : 1.7, 6, 18), matStraw);
    grainRing.rotation.x = Math.PI * 0.5;
    grainRing.scale.set(1, 1, 0.45);
    grainRing.position.set(0, 4.1, floorCenterZ);
    body.add(grainRing);

    // کیسه‌های گندم و بافه‌های گوشه محوطه
    [[-27, 25], [-21, 28], [26, 26]].forEach(([sx, sz]) => {
      const sack = new THREE.Mesh(new THREE.SphereGeometry(3.5, 7, 6), matSack);
      sack.scale.set(1.0, 0.78, 1.0);
      sack.position.set(sx, 5.2, sz);
      body.add(sack);
    });

    // سطح ۲: سایه‌بان چوبی-کاه‌گلی در ضلع شمالی برای حفاظت از غلات کوبیده‌شده + چنگک بادافشان
    if (lvl === 2) {
      [-22, 0, 22].forEach(px => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 17, 6), matWood);
        post.position.set(px, 11.2, -26);
        body.add(post);
      });
      const shadeRoof = new THREE.Mesh(new THREE.BoxGeometry(56, 2.4, 16), matKahgel);
      shadeRoof.position.set(0, 20.5, -26);
      shadeRoof.rotation.x = 0.14;
      if (!isPreview) shadeRoof.castShadow = true;
      body.add(shadeRoof);

      const grainHeap = new THREE.Mesh(new THREE.ConeGeometry(8.5, 7.5, 10), matStraw);
      grainHeap.position.set(-14, 6.5, -25);
      body.add(grainHeap);
    }

    // سطح ۳: انبارک طاق‌دار آجری-خشتی در ضلع شمالی با تزیین فیروزه‌ای و کپه غله طلایی
    if (lvl >= 3) {
      const shed = new THREE.Mesh(new THREE.BoxGeometry(62, 18, 17), matBrick);
      shed.position.set(0, 11.8, -26);
      if (!isPreview) { shed.castShadow = true; shed.receiveShadow = true; }
      const trim = new THREE.Mesh(new THREE.BoxGeometry(64, 2.2, 18.5), matTurquoise);
      trim.position.set(0, 21.6, -26);
      const vault = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.2, 60, 10, 1, false, 0, Math.PI), matKahgel);
      vault.rotation.z = Math.PI * 0.5;
      vault.position.set(0, 22.5, -26);
      const topFinial = new THREE.Mesh(new THREE.ConeGeometry(1.6, 5.5, 6), matGold);
      topFinial.position.set(0, 22.5, floorCenterZ);
      body.add(shed, trim, vault, topFinial);
    }

    root.userData.threshingRig = threshingRig;
    root.userData.isThreshingActive = isActiveThreshing;
    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  /* =========================================================
     ۳. راه مخصوص مزارع (۱×۱)
     ========================================================= */
  function createFarmRoadMesh(THREE, isPreview = false) {
    const root = new THREE.Group();
    const body = new THREE.Group();
    body.name = "buildingBody";
    root.add(body);

    const opacity = isPreview ? 0.76 : 1.0, transparent = isPreview;
    const topMat = new THREE.MeshStandardMaterial({
      map: getFarmRoadTexture(THREE),
      roughness: 0.92,
      metalness: 0.0,
      transparent,
      opacity,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1
    });
    const edgeMat = new THREE.MeshStandardMaterial({ color: 0x6b7c3e, roughness: 0.94, transparent, opacity });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(GRID_SIZE, 2.2, GRID_SIZE), [edgeMat, edgeMat, topMat, edgeMat, edgeMat, edgeMat]);
    slab.position.set(0, 1.1, 0);
    if (!isPreview) slab.receiveShadow = true;
    body.add(slab);

    if (isPreview) root.userData.previewMats = [topMat, edgeMat];
    return root;
  }

  /* =========================================================
     ۴. مزرعه سنتی با ابعاد کاملاً دلخواه (۲×۲ تا ۱۶×۱۶ و بزرگ‌تر)
     - ۳ سطح ارتقای ظاهری + ۷ مرحله انیمیشن رشد و برداشت با InstancedMesh
     - نوار آبی جوی آبیاری سنتی دور کل محدوده مزرعه
     ========================================================= */
  function createFarmMesh(THREE, level = 1, isPreview = false, tilesW = 3, tilesD = 3, buildingData = null) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const tw = Math.max(1, Number(tilesW) || 3);
    const td = Math.max(1, Number(tilesD) || 3);
    const w = tw * GRID_SIZE;
    const d = td * GRID_SIZE;
    const hw = w * 0.5, hd = d * 0.5;

    const root = new THREE.Group();
    const body = new THREE.Group();
    body.name = "buildingBody";
    root.add(body);

    const e = eng();
    const farmMod = window.ABADINO_FARMING || null;
    const opacity = isPreview ? 0.7 : 1.0, transparent = isPreview, previewMats = [];
    const mkMat = (color, opts = {}) => {
      const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.92, metalness: 0.02, transparent, opacity }, opts));
      if (isPreview) previewMats.push(m);
      return m;
    };

    // بستر خاک شخم‌خورده
    const soilTex = getPlowedSoilTexture(THREE, tw, td);
    const matSoil = mkMat(0xffffff, { map: soilTex, roughness: 0.95 });
    const matBund = lvl === 3
      ? mkMat(0xc07b48, e?.getFiredBrickTexture ? { map: e.getFiredBrickTexture(THREE) } : {})
      : (lvl === 2 ? mkMat(0xa59d90, e?.getDressedStoneTexture ? { map: e.getDressedStoneTexture(THREE) } : {}) : mkMat(0x9a7846));
    const matWood = mkMat(0x613a1c, { roughness: 0.85 });
    const matKahgel = mkMat(0xdfb882, e?.getKahgelTexture ? { map: e.getKahgelTexture(THREE) } : {});
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.25, metalness: 0.2 });

    const soilSlab = new THREE.Mesh(new THREE.BoxGeometry(w - 2, 2.6, d - 2), matSoil);
    soilSlab.position.set(0, 1.3, 0);
    if (!isPreview) soilSlab.receiveShadow = true;
    body.add(soilSlab);

    // مرزبندی سنتی دور مزرعه (۴ ضلع)
    const bundW = lvl === 3 ? 3.4 : 2.6;
    const bundH = lvl === 3 ? 3.8 : (lvl === 2 ? 3.0 : 2.4);
    const bN = new THREE.Mesh(new THREE.BoxGeometry(w, bundH, bundW), matBund); bN.position.set(0, 1.3 + bundH * 0.5, -hd + bundW * 0.5);
    const bS = new THREE.Mesh(new THREE.BoxGeometry(w, bundH, bundW), matBund); bS.position.set(0, 1.3 + bundH * 0.5, hd - bundW * 0.5);
    const bW = new THREE.Mesh(new THREE.BoxGeometry(bundW, bundH, d), matBund); bW.position.set(-hw + bundW * 0.5, 1.3 + bundH * 0.5, 0);
    const bE = new THREE.Mesh(new THREE.BoxGeometry(bundW, bundH, d), matBund); bE.position.set(hw - bundW * 0.5, 1.3 + bundH * 0.5, 0);
    body.add(bN, bS, bW, bE);

    // ارتقای ظاهری سطح ۲ و ۳ مزرعه
    if (lvl === 1) {
      // مترسک چوبی سنتی در گوشه مزرعه
      const scPole = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 16, 5), matWood);
      scPole.position.set(-hw + 10, 9.5, -hd + 10);
      const scArm = new THREE.Mesh(new THREE.BoxGeometry(10, 1.0, 1.0), matWood);
      scArm.position.set(-hw + 10, 13.5, -hd + 10);
      const scHead = new THREE.Mesh(new THREE.SphereGeometry(2.0, 6, 6), mkMat(0xeab308));
      scHead.position.set(-hw + 10, 17.8, -hd + 10);
      body.add(scPole, scArm, scHead);
    } else if (lvl === 2) {
      // تیرک‌های گوشه و دریچه‌های چوبی آبیاری
      [[-hw + 4, -hd + 4], [hw - 4, -hd + 4], [-hw + 4, hd - 4], [hw - 4, hd - 4]].forEach(([cx, cz]) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(4.2, 8.5, 4.2), matBund);
        post.position.set(cx, 5.5, cz);
        body.add(post);
      });
      const rack = new THREE.Mesh(new THREE.BoxGeometry(14, 11, 6), matWood);
      rack.position.set(-hw + 13, 7.5, -hd + 9);
      body.add(rack);
    } else {
      // سطح ۳: کپر/اتاقک کاه‌گلی نگهبان و ابزارآلات کشاورزی در گوشه + دریچه‌های فیروزه‌ای آبیاری
      const hut = new THREE.Mesh(new THREE.BoxGeometry(18, 13, 15), matKahgel);
      hut.position.set(-hw + 14, 8.8, -hd + 12);
      if (!isPreview) hut.castShadow = true;
      const hutRoof = new THREE.Mesh(new THREE.BoxGeometry(20, 2.2, 17), matBund);
      hutRoof.position.set(-hw + 14, 16.2, -hd + 12);
      const sluice = new THREE.Mesh(new THREE.BoxGeometry(8, 5, 4.2), matTurquoise);
      sluice.position.set(0, 4.5, hd - 2);
      body.add(hut, hutRoof, sluice);
    }

    // نوار آبی جوی آبیاری سنتی دور کامل محدوده مزرعه (وقتی آبیاری فعال شده باشد)
    const hasIrrigation = Boolean(buildingData && buildingData.hasIrrigation);
    if (hasIrrigation && !isPreview) {
      const chStoneMat = getSharedIrrigationStoneMat(THREE);
      const chWaterMat = e?.getSharedChannelWaterMaterial
        ? e.getSharedChannelWaterMaterial(THREE)
        : new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.18, metalness: 0.15 });

      const chW = 4.2;
      const inOffW = hw - bundW - chW * 0.5 - 0.6;
      const inOffD = hd - bundW - chW * 0.5 - 0.6;
      const innerLenX = Math.max(8, w - (bundW + 0.6) * 2);
      const innerLenZ = Math.max(8, d - (bundW + 0.6) * 2);

      const addWaterEdge = (sx, sz, px, pz) => {
        const bed = new THREE.Mesh(new THREE.BoxGeometry(sx + 1, 0.9, sz + 1), chStoneMat);
        bed.position.set(px, 2.9, pz);
        const wat = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.55, sz), chWaterMat);
        wat.position.set(px, 3.45, pz);
        body.add(bed, wat);
      };

      addWaterEdge(innerLenX, chW, 0, -inOffD);
      addWaterEdge(innerLenX, chW, 0, inOffD);
      addWaterEdge(chW, innerLenZ, -inOffW, 0);
      addWaterEdge(chW, innerLenZ, inOffW, 0);
    }

    // اگر در حالت پیش‌نمایش ساخت هستیم، نمونه زیبایی از ردیف گندم طلایی نشان می‌دهیم
    const cropId = isPreview ? "wheat" : (buildingData?.cropType || null);
    const cropDef = (cropId && farmMod?.CROPS?.[cropId]) || null;
    const stageIdx = isPreview ? 4 : (farmMod ? farmMod.getFarmVisualStageIndex(buildingData) : 0);

    if (cropDef && stageIdx > 0) {
      const margin = hasIrrigation ? 10 : 6;
      const usableW = Math.max(14, w - margin * 2);
      const usableD = Math.max(14, d - margin * 2);

      // شالیزار برنج در مراحل رشد روی سطح آب کم‌عمق قرار می‌گیرد
      if (cropDef.style === "rice" && stageIdx >= 1 && stageIdx <= 4 && !isPreview) {
        const paddyMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.38, roughness: 0.14, metalness: 0.15 });
        const paddy = new THREE.Mesh(new THREE.PlaneGeometry(usableW, usableD), paddyMat);
        paddy.rotation.x = -Math.PI * 0.5;
        paddy.position.set(0, 2.85, 0);
        body.add(paddy);
      }

      // تعیین تراکم بهینه برای موبایل (حتی در مزارع بسیار بزرگ، سقف کل نمونه‌ها کنترل می‌شود تا FPS ثابت بماند)
      const isTreeLike = cropDef.style === "palm" || cropDef.style === "tree";
      const baseSpacing = isTreeLike ? 30 : (isMobileDevice ? 14 : 11);
      let cols = Math.max(2, Math.floor(usableW / baseSpacing));
      let rows = Math.max(2, Math.floor(usableD / baseSpacing));
      const maxInstances = isMobileDevice ? 220 : 420;
      if (cols * rows > maxInstances) {
        const scaleDown = Math.sqrt(maxInstances / (cols * rows));
        cols = Math.max(2, Math.floor(cols * scaleDown));
        rows = Math.max(2, Math.floor(rows * scaleDown));
      }
      const totalCount = cols * rows;
      const dummy = new THREE.Object3D();

      if (stageIdx === 6) {
        // مرحله ۶: بافه‌های طلایی (دسته‌های خوشه درو‌شده آماده انتقال به خرمنگاه)
        const sheafCols = Math.max(1, Math.min(8, Math.floor(tw)));
        const sheafRows = Math.max(1, Math.min(8, Math.floor(td)));
        const sCount = sheafCols * sheafRows;
        const sheafGeo = new THREE.CylinderGeometry(2.8, 4.2, 8.5, 7);
        const sheafMat = mkMat(0xeab308, { roughness: 0.9 });
        const sheaves = new THREE.InstancedMesh(sheafGeo, sheafMat, sCount);
        let idx = 0;
        for (let r = 0; r < sheafRows; r++) {
          for (let c = 0; c < sheafCols; c++) {
            const px = -usableW * 0.42 + (sheafCols > 1 ? (c / (sheafCols - 1)) * usableW * 0.84 : usableW * 0.42);
            const pz = -usableD * 0.42 + (sheafRows > 1 ? (r / (sheafRows - 1)) * usableD * 0.84 : usableD * 0.42);
            dummy.position.set(px, 6.8, pz);
            dummy.rotation.set(0.18, (r * 1.7 + c * 2.3), 0.12);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            sheaves.setMatrixAt(idx++, dummy.matrix);
          }
        }
        sheaves.instanceMatrix.needsUpdate = true;
        body.add(sheaves);
      } else {
        // مراحل ۱ تا ۵ (بذرپاشی، جوانه، رشد، رسیدگی پُرپشت و درو)
        let geo, mat, heightY, sx = 1, sy = 1, sz = 1;
        let crownGeo = null, crownMat = null, crownOffsetY = 0;

        if (stageIdx === 1) {
          // بذرپاشی‌شده
          geo = new THREE.SphereGeometry(1.1, 5, 4);
          mat = mkMat(0xd4a96a);
          heightY = 2.9;
        } else if (stageIdx === 2) {
          // جوانه‌های کوچک سبز
          geo = new THREE.ConeGeometry(1.8, 5.2, 5);
          mat = mkMat(cropDef.colorSprout || 0x65a30d);
          heightY = 5.0;
        } else {
          // مرحله ۳ (رشد)، ۴ (رسیده پُرپشت) یا ۵ (در حال درو)
          const isRipe = stageIdx >= 4;
          const growthScale = stageIdx === 3 ? 0.68 : (stageIdx === 5 ? 0.85 : 1.0);

          if (cropDef.style === "palm") {
            geo = new THREE.CylinderGeometry(1.4, 2.2, 18 * growthScale, 6);
            mat = mkMat(0x7c4d25);
            heightY = 2.6 + 9 * growthScale;
            crownGeo = new THREE.ConeGeometry(8.5 * growthScale, 6.5 * growthScale, 7);
            crownMat = mkMat(isRipe ? 0x2f6b24 : 0x3f7d32);
            crownOffsetY = 17.5 * growthScale;
          } else if (cropDef.style === "tree") {
            geo = new THREE.CylinderGeometry(1.2, 1.7, 10 * growthScale, 5);
            mat = mkMat(0x6b401e);
            heightY = 2.6 + 5 * growthScale;
            crownGeo = new THREE.IcosahedronGeometry(6.8 * growthScale, 0);
            crownMat = mkMat(isRipe ? cropDef.colorRipe : cropDef.colorGrowing);
            crownOffsetY = 11.5 * growthScale;
          } else if (cropDef.style === "cane") {
            geo = new THREE.CylinderGeometry(0.9, 1.2, 18 * growthScale, 5);
            mat = mkMat(isRipe ? cropDef.colorRipe : cropDef.colorGrowing);
            heightY = 2.6 + 9 * growthScale;
          } else if (cropDef.style === "saffron") {
            geo = new THREE.ConeGeometry(2.6 * growthScale, 7.5 * growthScale, 5);
            mat = mkMat(isRipe ? cropDef.colorRipe : cropDef.colorGrowing);
            heightY = 2.6 + 3.8 * growthScale;
          } else if (cropDef.style === "bush" || cropDef.style === "vine") {
            geo = new THREE.DodecahedronGeometry(4.0 * growthScale, 0);
            mat = mkMat(cropDef.colorGrowing);
            heightY = 2.6 + 3.6 * growthScale;
            if (isRipe) {
              crownGeo = new THREE.SphereGeometry(2.2, 5, 5);
              crownMat = mkMat(cropDef.colorRipe);
              crownOffsetY = 6.2 * growthScale;
            }
          } else {
            // گندم، جو و برنج: خوشه‌های بلند و پُرپشت طلایی در مرحله نهایی
            geo = new THREE.CylinderGeometry(2.6 * growthScale, 3.4 * growthScale, 13.5 * growthScale, 5);
            mat = mkMat(isRipe ? cropDef.colorRipe : cropDef.colorGrowing);
            heightY = 2.6 + 6.7 * growthScale;
          }
        }

        const inst = new THREE.InstancedMesh(geo, mat, totalCount);
        const crownInst = (crownGeo && crownMat) ? new THREE.InstancedMesh(crownGeo, crownMat, totalCount) : null;

        let idx = 0;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const px = -usableW * 0.46 + (cols > 1 ? (c / (cols - 1)) * usableW * 0.92 : usableW * 0.46);
            const pz = -usableD * 0.46 + (rows > 1 ? (r / (rows - 1)) * usableD * 0.92 : usableD * 0.46);
            const jitterX = ((r * 13 + c * 7) % 5 - 2) * 0.7;
            const jitterZ = ((r * 5 + c * 11) % 5 - 2) * 0.7;
            const scaleVar = 0.88 + ((r * 3 + c * 7) % 5) * 0.06;

            dummy.position.set(px + jitterX, heightY, pz + jitterZ);
            dummy.rotation.set(0, ((r + c) * 0.9), 0);
            dummy.scale.set(sx * scaleVar, sy * scaleVar, sz * scaleVar);
            dummy.updateMatrix();
            inst.setMatrixAt(idx, dummy.matrix);

            if (crownInst) {
              dummy.position.set(px + jitterX, 2.6 + crownOffsetY * scaleVar, pz + jitterZ);
              dummy.scale.set(scaleVar, scaleVar, scaleVar);
              dummy.updateMatrix();
              crownInst.setMatrixAt(idx, dummy.matrix);
            }
            idx++;
          }
        }
        inst.instanceMatrix.needsUpdate = true;
        body.add(inst);
        if (crownInst) {
          crownInst.instanceMatrix.needsUpdate = true;
          body.add(crownInst);
        }

        // ذخیره مرجع برای انیمیشن تکان خوردن ملایم محصول در باد
        if (stageIdx >= 3 && stageIdx <= 4 && !isPreview) {
          root.userData.cropSwayMesh = inst;
        }

        // انیمیشن درو کردن محصول (مرحله ۵: کشاورز و داس در حال حرکت روی ردیف‌ها)
        if (stageIdx === 5 && !isPreview) {
          const harvestRig = new THREE.Group();
          harvestRig.name = "harvestRig";
          const reaperBody = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 11, 6), mkMat(0x2563eb));
          reaperBody.position.y = 8.5;
          const reaperHead = new THREE.Mesh(new THREE.SphereGeometry(2.3, 6, 6), mkMat(0xf1c27d));
          reaperHead.position.y = 16;
          const reaperHat = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 1.8, 7), mkMat(0xfde68a));
          reaperHat.position.y = 18.2;
          const sickle = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.55, 5, 10, Math.PI * 1.15), mkMat(0xe2e8f0, { metalness: 0.75, roughness: 0.25 }));
          sickle.rotation.x = Math.PI * 0.5;
          sickle.position.set(4.5, 7.5, 3.5);
          harvestRig.add(reaperBody, reaperHead, reaperHat, sickle);
          harvestRig.userData = { spanX: usableW * 0.4, spanZ: usableD * 0.4, sickle };
          body.add(harvestRig);
          root.userData.harvestRig = harvestRig;
        }
      }
    }

    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  function createBuildingMesh(THREE, type, level, isPreview, tilesW, tilesD, buildingData = null) {
    if (type === "windcatcher") return createWindcatcherMesh(THREE, level, isPreview);
    if (type === "threshing_floor") return createThreshingFloorMesh(THREE, level, isPreview, buildingData);
    if (type === "farm") return createFarmMesh(THREE, level, isPreview, tilesW, tilesD, buildingData);
    if (type === "farm_road") return createFarmRoadMesh(THREE, isPreview);
    if (type === "farm_irrigation") return createFarmMesh(THREE, 1, true, 2, 2, { hasIrrigation: true });
    return null;
  }

  // به‌روزرسانی فوق‌سبک انیمیشن‌های زنده کشاورزی (تکان باد روی خوشه‌ها، درو کردن، و چرخش چوم خرمنگاه)
  function updateAnimations(dt, nowSec, placedMeshes) {
    if (!Array.isArray(placedMeshes)) return;
    for (let i = 0; i < placedMeshes.length; i++) {
      const m = placedMeshes[i];
      if (!m || !m.userData) continue;

      if (m.userData.threshingRig) {
        const speed = m.userData.isThreshingActive ? 2.4 : 0.35;
        m.userData.threshingRig.rotation.y -= dt * speed;
      }

      if (m.userData.harvestRig) {
        const rig = m.userData.harvestRig;
        const spanX = rig.userData.spanX || 20;
        const spanZ = rig.userData.spanZ || 20;
        const t = nowSec * 1.35 + i;
        rig.position.x = Math.sin(t) * spanX;
        rig.position.z = Math.cos(t * 0.45) * spanZ;
        rig.rotation.y = Math.cos(t) >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        if (rig.userData.sickle) {
          rig.userData.sickle.rotation.z = Math.sin(nowSec * 9.5) * 0.65;
        }
      }

      if (m.userData.cropSwayMesh) {
        m.userData.cropSwayMesh.rotation.z = Math.sin(nowSec * 1.9 + i * 0.7) * 0.025;
      }
    }
  }

  return {
    getWindcatcherRadiusCells,
    isFarmConnectedToRoad,
    isFarmRoadPositionValid,
    canIrrigateFarm,
    createBuildingMesh,
    updateAnimations
  };
})();
