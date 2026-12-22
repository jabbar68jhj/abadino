/* =========================================================
   آبادینو | ماژول مستقل سازه‌های اقلیمی، کشاورزی و بناهای اختصاصی (village-structures-ext.js)
   - بادگیر سنتی ایرانی (۳ سطح متمایز برگرفته از معماری اصیل یزد، کاشان و باغ دولت‌آباد)
   - خرمنگاه سنتی (۳ سطح با کف کوبیده و صاف، بافه‌ها و انیمیشن چرخش چوم خرمن‌کوب)
   - مزرعه شیک و پرجزئیات با ابعاد دلخواه (۳ سطح + ۷ مرحله انیمیشن رشد و درو با InstancedMesh)
   - رفع کامل مشکل تشخیص اتصال آب و راه مزرعه (اتصال زنجیره‌ای راه، راه مزرعه و جوی آب)
   - بازطراحی کامل و پرجزئیات ۵ سازه جدید با بافت‌های اصلی بازی و شتر/اسب واقعی کاروان‌ها:
     سرای بناها، داروغه‌خانه، قلعه آبادی، کاروانسرای چهارایوانی و چاپارخانه تاریخی
   ========================================================= */

window.ABADINO_STRUCTURES_EXT = (() => {
  const isMobileDevice = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");
  const GRID_SIZE = 36;

  let cachedPlowedSoilCanvas = null;
  const cachedPlowedSoilMap = new Map();
  let cachedThreshingFloorTex = null;
  let cachedFarmRoadTex = null;
  let sharedIrrigationStoneMat = null;

  function eng() { return window.ABADINO_VILLAGE_ENGINE || null; }

  function applyTexQuality(tex) {
    if (!tex) return tex;
    tex.anisotropy = isMobileDevice ? 2 : 4;
    return tex;
  }

  function getPlowedSoilTexture(THREE, repeatX = 1, repeatY = 1) {
    const key = `${repeatX}_${repeatY}`;
    if (cachedPlowedSoilMap.has(key)) return cachedPlowedSoilMap.get(key);
    if (!cachedPlowedSoilCanvas) {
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
      cachedPlowedSoilCanvas = c;
    }
    const tex = applyTexQuality(new THREE.CanvasTexture(cachedPlowedSoilCanvas));
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    cachedPlowedSoilMap.set(key, tex);
    return tex;
  }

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

  function boxesTouchCoords(ax, az, awTiles, adTiles, bx, bz, bwTiles, bdTiles, tol = 18) {
    const aw = (awTiles * GRID_SIZE) * 0.5, ad = (adTiles * GRID_SIZE) * 0.5;
    const bw = (bwTiles * GRID_SIZE) * 0.5, bd = (bdTiles * GRID_SIZE) * 0.5;
    return Math.abs(ax - bx) <= (aw + bw + tol) && Math.abs(az - bz) <= (ad + bd + tol);
  }

  // اتصال زنجیره‌ای مزارع به شبکه راه (رفع کامل باگ عدم تشخیص اتصال)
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
      if (Math.abs(b.z) - hd <= MAIN_ROAD_HALF_W + 28) return true;
      if (hasPlaza && Math.hypot(b.x, b.z) - Math.max(hw, hd) <= PLAZA_OUTER_R + 40) return true;
      return false;
    };

    const pathNodes = list.filter(b =>
      b.type === "road_small" ||
      b.type === "road_big" ||
      b.type === "farm_road" ||
      b.type === "small_plaza" ||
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
        if (boxesTouchCoords(cur.x, cur.z, cur.tilesW || 1, cur.tilesD || 1, other.x, other.z, other.tilesW || 1, other.tilesD || 1, 22)) {
          visited.add(other.id);
          queue.push(other);
        }
      }
    }

    return visited.has(farmId);
  }

  function isFarmRoadPositionValid(x, z, listInput = null) {
    const e = eng();
    const list = listInput || (e ? e.getSavedBuildings() : []);
    return list.some(b => {
      if (b.type !== "farm" && b.type !== "farm_road" && b.type !== "threshing_floor") return false;
      return boxesTouchCoords(x, z, 1, 1, b.x, b.z, b.tilesW || 1, b.tilesD || 1, 18);
    });
  }

  // بررسی دقیق اتصال آب به مزرعه (از جوی آب، رودخانه، قنات، راه مزرعه زنجیره‌ای یا مزرعه آبیاری‌شده)
  function canIrrigateFarm(farmObj, listInput = null) {
    const e = eng();
    if (!farmObj || farmObj.type !== "farm") return { ok: false, reason: "ابتدا یک مزرعه انتخاب کنید" };
    const list = listInput || (e ? e.getSavedBuildings() : []);
    const net = e?.computeWateredChannelNetwork ? e.computeWateredChannelNetwork(list) : { wateredKeys: new Set(), activeOutlets: [] };
    const mainBlocks = e?.getMainRoadChannels ? e.getMainRoadChannels() : [];
    const ringCh = e?.getPlazaRingChannels ? e.getPlazaRingChannels() : [];
    const MAIN_ROAD_HALF_W = e ? e.MAIN_ROAD_HALF_W : 108;
    const PLAZA_OUTER_R = e ? e.PLAZA_OUTER_R : 684;

    const wateredRoads = list.filter(b =>
      (b.type === "road_small" || b.type === "road_big") &&
      b.hasChannel &&
      (net.wateredKeys.size === 0 || net.wateredKeys.has("road:" + b.id))
    );
    const activeOutlets = net.activeOutlets && net.activeOutlets.length
      ? net.activeOutlets
      : list.filter(b => b.type === "qanat_outlet");

    const nodeTouchesDirectWater = (n) => {
      const tw = n.tilesW || 1, td = n.tilesD || 1;
      const hw = (tw * GRID_SIZE) * 0.5, hd = (td * GRID_SIZE) * 0.5;

      if (e?.isBoxNearRiver && e.isBoxNearRiver(n.x, n.z, hd, 240)) return true;
      if (activeOutlets.some(out => boxesTouchCoords(n.x, n.z, tw, td, out.x, out.z, out.tilesW || 1, out.tilesD || 1, 26))) return true;
      if (wateredRoads.some(r => boxesTouchCoords(n.x, n.z, tw, td, r.x, r.z, r.tilesW || 1, r.tilesD || 1, 24))) return true;

      if (mainBlocks.length > 0 && Math.abs(n.z) - hd <= MAIN_ROAD_HALF_W + 30 && e?.getMainRoadBlockIndex) {
        const minIdx = e.getMainRoadBlockIndex(n.x - hw - 22);
        const maxIdx = e.getMainRoadBlockIndex(n.x + hw + 22);
        for (let bIdx = minIdx; bIdx <= maxIdx; bIdx++) {
          if (mainBlocks.includes(bIdx) && (net.wateredKeys.size === 0 || net.wateredKeys.has("main:" + bIdx))) return true;
        }
      }

      if (ringCh.length > 0 && (net.wateredKeys.size === 0 || net.wateredKeys.has("plaza:ring")) && Math.hypot(n.x, n.z) - Math.max(hw, hd) <= PLAZA_OUTER_R + 36) return true;
      return false;
    };

    const waterNodes = list.filter(b =>
      b.type === "farm_road" ||
      (b.type === "farm" && (b.hasIrrigation || b.id === farmObj.id))
    );
    if (!waterNodes.some(n => n.id === farmObj.id)) waterNodes.push(farmObj);

    const visited = new Set();
    const queue = [];
    for (const n of waterNodes) {
      if (nodeTouchesDirectWater(n)) {
        visited.add(n.id);
        queue.push(n);
      }
    }

    while (queue.length > 0) {
      const cur = queue.shift();
      if (cur.id === farmObj.id) return { ok: true };
      for (const other of waterNodes) {
        if (!visited.has(other.id) && boxesTouchCoords(cur.x, cur.z, cur.tilesW || 1, cur.tilesD || 1, other.x, other.z, other.tilesW || 1, other.tilesD || 1, 24)) {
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
     ۱. بادگیر سنتی ایرانی (مربع، ۳ سطح با تحول ساختاری کامل)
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
      if (!isPreview && (!opts || opts.emissive === undefined) && e?.getSharedMat) {
        return e.getSharedMat(THREE, color, Object.assign({ roughness: 0.88, metalness: 0.04 }, opts));
      }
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

    addBox(36, 3.2, 36, 0, 1.6, 0, matStone, false);
    addBox(32, 1.4, 32, 0, 3.9, 0, matKahgelDark, false);

    if (lvl === 1) {
      addBox(24, 10, 24, 0, 9.5, 0, matKahgel, true);
      addBox(12, 2.2, 7.5, 0, 5.2, 13.5, matBrick, false);
      addBox(9.6, 1.2, 5.4, 0, 6.2, 13.5, matWater, false);

      const shaftH = 38;
      addBox(18, shaftH, 16, 0, 14.5 + shaftH * 0.5, 0, matKahgel, true);
      addBox(19.4, 2.5, 17.4, 0, 33, 0, matBrick, false);

      [22, 30, 38].forEach(py => {
        const pX = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 23, 5), matWood);
        pX.rotation.z = Math.PI * 0.5; pX.position.set(0, py, 0);
        const pZ = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 21, 5), matWood);
        pZ.rotation.x = Math.PI * 0.5; pZ.position.set(0, py, 0);
        body.add(pX, pZ);
      });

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

      addBox(21.5, 2.4, 19.5, 0, 54.6, 0, matBrick, true);
      addBox(18.5, 2.2, 16.5, 0, 56.8, 0, matKahgelDark, false);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(13.5, 5.5, 4), matKahgel);
      roof.rotation.y = Math.PI * 0.25;
      roof.position.set(0, 60.5, 0);
      body.add(roof);

    } else if (lvl === 2) {
      addBox(28, 14, 28, 0, 11.5, 0, matBrick, true);
      addBox(30, 2.4, 30, 0, 19.5, 0, matTurquoise, false);
      [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5].forEach(ang => {
        const w = new THREE.Mesh(new THREE.BoxGeometry(9.5, 7.5, 1.8), matWin);
        w.position.set(Math.sin(ang) * 14.2, 11.5, Math.cos(ang) * 14.2);
        w.rotation.y = ang;
        body.add(w);
      });
      addBox(14, 2.6, 7, 0, 5.6, 14.6, matTurquoise, false);
      addBox(11.6, 1.4, 5, 0, 6.8, 14.6, matWater, false);

      const shaftH = 44;
      addBox(20, shaftH, 18, 0, 20.5 + shaftH * 0.5, 0, matKahgel, true);
      [[-10, -9], [10, -9], [-10, 9], [10, 9]].forEach(([px, pz]) => {
        addBox(2.6, shaftH + 2, 2.6, px, 20.5 + shaftH * 0.5, pz, matBrick, false);
      });
      addBox(21.6, 2.8, 19.6, 0, 44, 0, matTurquoise, false);

      [27, 34, 41, 49].forEach(py => {
        const pX = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 26, 5), matWood);
        pX.rotation.z = Math.PI * 0.5; pX.position.set(0, py, 0);
        const pZ = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 24, 5), matWood);
        pZ.rotation.x = Math.PI * 0.5; pZ.position.set(0, py, 0);
        body.add(pX, pZ);
      });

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

      addBox(24, 2.8, 22, 0, 70.4, 0, matBrick, true);
      addBox(22, 2.2, 20, 0, 72.8, 0, matTurquoise, false);
      const ridge = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 13.5, 6.5, 4), matBrick);
      ridge.rotation.y = Math.PI * 0.25;
      ridge.position.set(0, 77, 0);
      const finial = new THREE.Mesh(new THREE.ConeGeometry(1.6, 5.5, 6), matGold);
      finial.position.set(0, 82.8, 0);
      body.add(ridge, finial);

    } else {
      const octBase = new THREE.Mesh(new THREE.CylinderGeometry(15.2, 16.5, 16, 8), matBrick);
      octBase.position.set(0, 12.5, 0);
      if (!isPreview) { octBase.castShadow = true; octBase.receiveShadow = true; }
      const baseCollar = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 2.8, 8), matTurquoise);
      baseCollar.position.set(0, 21.5, 0);
      body.add(octBase, baseCollar);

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

      const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 13.0, 28, 8), matKahgel);
      tier1.position.set(0, 36.5, 0);
      if (!isPreview) { tier1.castShadow = true; tier1.receiveShadow = true; }
      body.add(tier1);

      const midBand = new THREE.Mesh(new THREE.CylinderGeometry(13.8, 13.2, 3.4, 8), matBrick);
      midBand.position.set(0, 51.5, 0);
      const midTile = new THREE.Mesh(new THREE.CylinderGeometry(13.4, 13.4, 2.0, 8), matTurquoise);
      midTile.position.set(0, 54.0, 0);
      body.add(midBand, midTile);

      const tier2Core = new THREE.Mesh(new THREE.CylinderGeometry(9.8, 10.6, 28, 8), matVoid);
      tier2Core.position.set(0, 69, 0);
      body.add(tier2Core);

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

        if (i % 2 === 0) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 25, 5), matWood);
          pole.rotation.z = Math.PI * 0.5;
          pole.rotation.y = ang;
          pole.position.set(0, 36, 0);
          body.add(pole);
        }
      }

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
     ۲. خرمنگاه سنتی (۳ سطح + انیمیشن چرخش چوم خرمن‌کوب)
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
      if (!isPreview && (!opts || opts.emissive === undefined) && e?.getSharedMat) {
        return e.getSharedMat(THREE, color, Object.assign({ roughness: 0.9, metalness: 0.03 }, opts));
      }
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

    const pad = new THREE.Mesh(new THREE.BoxGeometry(72, 2.8, 72), matGround);
    pad.position.set(0, 1.4, 0);
    if (!isPreview) pad.receiveShadow = true;
    body.add(pad);

    const ringRadius = lvl === 3 ? 25.5 : 24.5;
    const floorCenterZ = lvl >= 2 ? 6.5 : 0;
    const circleFloor = new THREE.Mesh(new THREE.CylinderGeometry(ringRadius, ringRadius + 1.5, 1.4, 24), matFloor);
    circleFloor.position.set(0, 3.2, floorCenterZ);
    if (!isPreview) circleFloor.receiveShadow = true;
    body.add(circleFloor);

    const rimMat = lvl === 3 ? matBrick : (lvl === 2 ? matStone : matKahgel);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(ringRadius + 0.6, 1.8, 6, 24), rimMat);
    rim.rotation.x = Math.PI * 0.5;
    rim.position.set(0, 4.2, floorCenterZ);
    body.add(rim);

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

    const sledge = new THREE.Mesh(new THREE.BoxGeometry(9.5, 2.2, 6.4), matWood);
    sledge.position.set(ringRadius * 0.68, -0.6, 0);
    const roller = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 7.2, 8), matStone);
    roller.rotation.x = Math.PI * 0.5;
    roller.position.set(ringRadius * 0.68, -1.6, 0);
    threshingRig.add(sledge, roller);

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

    const isActiveThreshing = Boolean(buildingData && buildingData.threshingEndAt && buildingData.threshingEndAt > Date.now());
    const grainRing = new THREE.Mesh(new THREE.TorusGeometry(ringRadius * 0.65, isActiveThreshing ? 3.2 : 1.7, 6, 18), matStraw);
    grainRing.rotation.x = Math.PI * 0.5;
    grainRing.scale.set(1, 1, 0.45);
    grainRing.position.set(0, 4.1, floorCenterZ);
    body.add(grainRing);

    [[-27, 25], [-21, 28], [26, 26]].forEach(([sx, sz]) => {
      const sack = new THREE.Mesh(new THREE.SphereGeometry(3.5, 7, 6), matSack);
      sack.scale.set(1.0, 0.78, 1.0);
      sack.position.set(sx, 5.2, sz);
      body.add(sack);
    });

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
     ۳. راه مخصوص مزارع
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
     ۴. مزرعه سنتی شیک و پرجزئیات با ابعاد دلخواه (۳ سطح + ۷ مرحله رشد)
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
      if (!isPreview && (!opts || opts.emissive === undefined) && e?.getSharedMat) {
        return e.getSharedMat(THREE, color, Object.assign({ roughness: 0.92, metalness: 0.02 }, opts));
      }
      const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.92, metalness: 0.02, transparent, opacity }, opts));
      if (isPreview) previewMats.push(m);
      return m;
    };

    const soilTex = getPlowedSoilTexture(THREE, tw, td);
    const matSoil = mkMat(0xffffff, { map: soilTex, roughness: 0.95 });
    const matGrassTrim = mkMat(0x5d8233, { roughness: 0.92 });
    const matBund = lvl === 3
      ? mkMat(0xc07b48, e?.getFiredBrickTexture ? { map: e.getFiredBrickTexture(THREE) } : {})
      : (lvl === 2 ? mkMat(0xa59d90, e?.getDressedStoneTexture ? { map: e.getDressedStoneTexture(THREE) } : {}) : mkMat(0x9a7846));
    const matWood = mkMat(0x613a1c, { roughness: 0.85 });
    const matWoodLight = mkMat(0x8a5a32, { roughness: 0.85 });
    const matKahgel = mkMat(0xdfb882, e?.getKahgelTexture ? { map: e.getKahgelTexture(THREE) } : {});
    const matTurquoise = mkMat(0x0ea5e9, { roughness: 0.25, metalness: 0.2 });

    // حاشیه سبز طبیعی دور مزرعه
    const outerRim = new THREE.Mesh(new THREE.BoxGeometry(w, 1.8, d), matGrassTrim);
    outerRim.position.set(0, 0.9, 0);
    if (!isPreview) outerRim.receiveShadow = true;
    body.add(outerRim);

    const soilSlab = new THREE.Mesh(new THREE.BoxGeometry(w - 5, 2.6, d - 5), matSoil);
    soilSlab.position.set(0, 1.4, 0);
    if (!isPreview) soilSlab.receiveShadow = true;
    body.add(soilSlab);

    const bundW = lvl === 3 ? 3.8 : 3.0;
    const bundH = lvl === 3 ? 4.2 : (lvl === 2 ? 3.4 : 2.6);
    const bN = new THREE.Mesh(new THREE.BoxGeometry(w - 1, bundH, bundW), matBund); bN.position.set(0, 1.4 + bundH * 0.5, -hd + bundW * 0.5 + 0.5);
    const bS = new THREE.Mesh(new THREE.BoxGeometry(w - 1, bundH, bundW), matBund); bS.position.set(0, 1.4 + bundH * 0.5, hd - bundW * 0.5 - 0.5);
    const bW = new THREE.Mesh(new THREE.BoxGeometry(bundW, bundH, d - 1), matBund); bW.position.set(-hw + bundW * 0.5 + 0.5, 1.4 + bundH * 0.5, 0);
    const bE = new THREE.Mesh(new THREE.BoxGeometry(bundW, bundH, d - 1), matBund); bE.position.set(hw - bundW * 0.5 - 0.5, 1.4 + bundH * 0.5, 0);
    body.add(bN, bS, bW, bE);

    // نرده چوبی ظریف و مرتب در چهار گوشه و دروازه ورودی مزرعه
    [[-hw + 3, -hd + 3], [hw - 3, -hd + 3], [-hw + 3, hd - 3], [hw - 3, hd - 3]].forEach(([cx, cz]) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(3.2, lvl >= 2 ? 8.2 : 6.2, 3.2), lvl >= 2 ? matBund : matWood);
      p.position.set(cx, 1.4 + (lvl >= 2 ? 4.1 : 3.1), cz);
      body.add(p);
    });
    // دروازه چوبی کوچک در ضلع جنوبی
    const gL = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 10, 6), matWood); gL.position.set(-8, 6.2, hd - 2);
    const gR = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 10, 6), matWood); gR.position.set(8, 6.2, hd - 2);
    const gTop = new THREE.Mesh(new THREE.BoxGeometry(19, 1.6, 1.8), matWoodLight); gTop.position.set(0, 10.6, hd - 2);
    body.add(gL, gR, gTop);

    if (lvl === 1) {
      const scPole = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 16, 5), matWood);
      scPole.position.set(-hw + 12, 9.5, -hd + 12);
      const scArm = new THREE.Mesh(new THREE.BoxGeometry(10, 1.0, 1.0), matWood);
      scArm.position.set(-hw + 12, 13.5, -hd + 12);
      const scHead = new THREE.Mesh(new THREE.SphereGeometry(2.0, 6, 6), mkMat(0xeab308));
      scHead.position.set(-hw + 12, 17.8, -hd + 12);
      body.add(scPole, scArm, scHead);
    } else if (lvl === 2) {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(15, 11, 7), matWoodLight);
      rack.position.set(-hw + 14, 7.5, -hd + 10);
      const rackRoof = new THREE.Mesh(new THREE.BoxGeometry(17, 1.6, 9), matBund);
      rackRoof.position.set(-hw + 14, 13.5, -hd + 10);
      body.add(rack, rackRoof);
    } else {
      const hut = new THREE.Mesh(new THREE.BoxGeometry(18, 13, 15), matKahgel);
      hut.position.set(-hw + 15, 8.8, -hd + 13);
      if (!isPreview) hut.castShadow = true;
      const hutRoof = new THREE.Mesh(new THREE.BoxGeometry(20, 2.2, 17), matBund);
      hutRoof.position.set(-hw + 15, 16.2, -hd + 13);
      const sluice = new THREE.Mesh(new THREE.BoxGeometry(10, 5.2, 4.4), matTurquoise);
      sluice.position.set(0, 4.6, hd - 2);
      body.add(hut, hutRoof, sluice);
    }

    const hasIrrigation = Boolean(buildingData && buildingData.hasIrrigation);
    if (hasIrrigation && !isPreview) {
      const chStoneMat = getSharedIrrigationStoneMat(THREE);
      const chWaterMat = e?.getSharedChannelWaterMaterial
        ? e.getSharedChannelWaterMaterial(THREE)
        : new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.18, metalness: 0.15 });

      const chW = 4.2;
      const inOffW = hw - bundW - chW * 0.5 - 1.0;
      const inOffD = hd - bundW - chW * 0.5 - 1.0;
      const innerLenX = Math.max(8, w - (bundW + 1.0) * 2);
      const innerLenZ = Math.max(8, d - (bundW + 1.0) * 2);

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

    const cropId = isPreview ? "wheat" : (buildingData?.cropType || null);
    const cropDef = (cropId && farmMod?.CROPS?.[cropId]) || null;
    const stageIdx = isPreview ? 4 : (farmMod ? farmMod.getFarmVisualStageIndex(buildingData) : 0);

    if (cropDef && stageIdx > 0) {
      const margin = hasIrrigation ? 11 : 7;
      const usableW = Math.max(14, w - margin * 2);
      const usableD = Math.max(14, d - margin * 2);

      if (cropDef.style === "rice" && stageIdx >= 1 && stageIdx <= 4 && !isPreview) {
        const paddyMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.38, roughness: 0.14, metalness: 0.15 });
        const paddy = new THREE.Mesh(new THREE.PlaneGeometry(usableW, usableD), paddyMat);
        paddy.rotation.x = -Math.PI * 0.5;
        paddy.position.set(0, 2.85, 0);
        body.add(paddy);
      }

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
        const cropGrowGroup = new THREE.Group();
        cropGrowGroup.position.set(0, 2.6, 0);
        body.add(cropGrowGroup);

        let geo, mat, heightY, sx = 1, sy = 1, sz = 1;
        let crownGeo = null, crownMat = null, crownOffsetY = 0, crownTilt = 0;

        const isRipe = stageIdx >= 4;
        const prog = isPreview ? 1.0 : Math.max(0.08, Math.min(1.0, Number(buildingData?.cropProgress) || (stageIdx / 4)));

        if (stageIdx === 1) {
          geo = new THREE.SphereGeometry(0.95, 5, 4);
          mat = mkMat(0xd4a96a);
          heightY = 0.5;
        } else if (stageIdx === 2) {
          geo = new THREE.CylinderGeometry(0.32, 0.55, 6.2, 5);
          mat = mkMat(cropDef.colorSprout || 0x65a30d);
          heightY = 3.1;
        } else {
          if (cropDef.style === "palm") {
            geo = new THREE.CylinderGeometry(1.3, 2.2, 20, 7);
            mat = mkMat(0x7c4d25);
            heightY = 10;
            crownGeo = new THREE.ConeGeometry(9.2, 6.2, 8);
            crownMat = mkMat(isRipe ? 0x2f6b24 : 0x3f7d32);
            crownOffsetY = 19.5;
          } else if (cropDef.style === "tree") {
            geo = new THREE.CylinderGeometry(1.1, 1.7, 11, 6);
            mat = mkMat(0x6b401e);
            heightY = 5.5;
            crownGeo = new THREE.IcosahedronGeometry(7.2, 1);
            crownMat = mkMat(isRipe ? cropDef.colorRipe : cropDef.colorGrowing);
            crownOffsetY = 12.2;
          } else if (cropDef.style === "cane") {
            geo = new THREE.CylinderGeometry(0.65, 0.95, 19.5, 6);
            mat = mkMat(isRipe ? (cropDef.colorRipe || 0x84cc16) : (cropDef.colorGrowing || 0x4d7c0f));
            heightY = 9.75;
            crownGeo = new THREE.ConeGeometry(2.0, 4.5, 5);
            crownMat = mkMat(0x3f6212);
            crownOffsetY = 19.8;
          } else if (cropDef.style === "saffron") {
            geo = new THREE.CylinderGeometry(0.38, 0.72, 7.2, 5);
            mat = mkMat(0x3f7d32);
            heightY = 3.6;
            crownGeo = new THREE.ConeGeometry(1.85, 3.0, 6);
            crownMat = mkMat(isRipe ? (cropDef.colorRipe || 0x9333ea) : 0x65a30d);
            crownOffsetY = 7.4;
          } else if (cropDef.style === "bush" || cropDef.style === "vine") {
            geo = new THREE.DodecahedronGeometry(4.2, 1);
            mat = mkMat(cropDef.colorGrowing || 0x3f7d32);
            heightY = 3.6;
            if (isRipe) {
              crownGeo = new THREE.SphereGeometry(2.0, 6, 5);
              crownMat = mkMat(cropDef.colorRipe || 0xf8fafc);
              crownOffsetY = 6.6;
            }
          } else {
            // گندم، جو، برنج و غلات: ساقه‌های بلند و باریک + خوشه‌های طلایی روی سر ساقه
            const stalkH = cropDef.style === "rice" ? 13.5 : 17.5;
            geo = new THREE.CylinderGeometry(0.42, 0.68, stalkH, 5);
            mat = mkMat(isRipe ? 0xeab308 : (cropDef.colorGrowing || 0x65a30d));
            heightY = stalkH * 0.5;
            crownGeo = new THREE.CylinderGeometry(0.55, 1.15, 5.4, 6);
            crownMat = mkMat(isRipe ? 0xf59e0b : 0x84cc16);
            crownOffsetY = stalkH + 1.6;
            crownTilt = isRipe ? 0.28 : 0.10;
          }
        }

        const isGrain = !["palm", "tree", "cane", "saffron", "bush", "vine"].includes(cropDef.style) && stageIdx >= 3;
        const multPerCluster = isGrain ? 2 : 1;
        const inst = new THREE.InstancedMesh(geo, mat, totalCount * multPerCluster);
        const crownInst = (crownGeo && crownMat) ? new THREE.InstancedMesh(crownGeo, crownMat, totalCount * multPerCluster) : null;

        let idx = 0;
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const px = -usableW * 0.46 + (cols > 1 ? (c / (cols - 1)) * usableW * 0.92 : usableW * 0.46);
            const pz = -usableD * 0.46 + (rows > 1 ? (r / (rows - 1)) * usableD * 0.92 : usableD * 0.46);
            for (let k = 0; k < multPerCluster; k++) {
              const jx = (((r * 13 + c * 7 + k * 5) % 7) - 3) * 0.85;
              const jz = (((r * 5 + c * 11 + k * 9) % 7) - 3) * 0.85;
              const scaleVar = 0.86 + ((r * 3 + c * 7 + k * 2) % 5) * 0.07;

              dummy.position.set(px + jx, heightY * scaleVar, pz + jz);
              dummy.rotation.set(0, ((r + c + k) * 1.1), 0);
              dummy.scale.set(sx * scaleVar, sy * scaleVar, sz * scaleVar);
              dummy.updateMatrix();
              inst.setMatrixAt(idx, dummy.matrix);

              if (crownInst) {
                dummy.position.set(px + jx, crownOffsetY * scaleVar, pz + jz);
                dummy.rotation.set(crownTilt, ((r + c + k) * 1.1), 0);
                dummy.scale.set(scaleVar, scaleVar, scaleVar);
                dummy.updateMatrix();
                crownInst.setMatrixAt(idx, dummy.matrix);
              }
              idx++;
            }
          }
        }
        inst.instanceMatrix.needsUpdate = true;
        cropGrowGroup.add(inst);
        if (crownInst) {
          crownInst.instanceMatrix.needsUpdate = true;
          cropGrowGroup.add(crownInst);
        }

        const initScaleY = isPreview ? 1.0 : (stageIdx >= 4 ? 1.0 : (0.16 + prog * 0.84));
        cropGrowGroup.scale.set(1, initScaleY, 1);
        if (!isPreview) {
          root.userData.cropGrowGroup = cropGrowGroup;
          root.userData.targetGrowScale = initScaleY;
        }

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

  /* =========================================================
     ۵. ابزار مشترک معماری اصیل ایرانی برای سازه‌های بازطراحی‌شده
     ========================================================= */
  function createRichArchHelpers(THREE, body, isPreview, previewMats, animList) {
    const e = eng();
    const opacity = isPreview ? 0.74 : 1.0, transparent = isPreview;
    const mkMat = (color, opts = {}) => {
      if (!isPreview && (!opts || opts.emissive === undefined) && e?.getSharedMat) {
        return e.getSharedMat(THREE, color, Object.assign({ roughness: 0.86, metalness: 0.05 }, opts));
      }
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
      cobalt: mkMat(0x1e3a8a, { roughness: 0.28, metalness: 0.22 }),
      water: mkMat(0x38bdf8, { roughness: 0.14, metalness: 0.2, emissive: 0x0284c7, emissiveIntensity: 0.25 }),
      gold: mkMat(0xfacc15, { roughness: 0.24, metalness: 0.76 }),
      iron: mkMat(0x27303f, { roughness: 0.42, metalness: 0.72 }),
      win: mkMat(0xffffff, winTex ? { map: winTex } : { color: 0xb48a3c }),
      glow: mkMat(0xffe082, { emissive: 0xffb300, emissiveIntensity: 0.7 }),
      redFlag: mkMat(0x991b1b, { roughness: 0.85 }),
      blueFlag: mkMat(0x1d4ed8, { roughness: 0.85 }),
      amberFlag: mkMat(0xd97706, { roughness: 0.85 }),
      carpetRed: mkMat(0xa82525, { roughness: 0.9 }),
      carpetTeal: mkMat(0x1f676e, { roughness: 0.9 }),
      cypress: mkMat(0x2d5a27, { roughness: 0.9 })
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
    const addFlag = (x, y, z, h, flagMat) => {
      addCyl(0.45, 0.55, h, 6, x, y + h * 0.5, z, mats.wood, false);
      addBox(7.5, 4.0, 0.4, x + 3.8, y + h - 2.3, z, flagMat, false);
    };
    const addBattlements = (halfW, halfD, y, mat, step = 12) => {
      for (let x = -halfW + 4; x <= halfW - 4; x += step) {
        addBox(5.0, 3.6, 3.0, x, y, halfD - 1.5, mat, false);
        addBox(5.0, 3.6, 3.0, x, y, -halfD + 1.5, mat, false);
      }
      for (let z = -halfD + 4; z <= halfD - 4; z += step) {
        addBox(3.0, 3.6, 5.0, -halfW + 1.5, y, z, mat, false);
        addBox(3.0, 3.6, 5.0, halfW - 1.5, y, z, mat, false);
      }
    };
    const addLantern = (x, y, z) => {
      addCyl(0.8, 1.0, 9.5, 6, x, y + 4.75, z, mats.stoneDark, false);
      const b = new THREE.Mesh(new THREE.SphereGeometry(1.6, 6, 6), mats.glow);
      b.position.set(x, y + 10.2, z);
      body.add(b);
    };
    const addCypress = (x, y, z, h = 24) => {
      addCyl(0.9, 1.2, 5, 5, x, y + 2.5, z, mats.wood, false);
      const c = new THREE.Mesh(new THREE.ConeGeometry(4.2, h, 7), mats.cypress);
      c.position.set(x, y + 5 + h * 0.45, z);
      if (!isPreview) c.castShadow = true;
      body.add(c);
    };
    // افزودن شتر واقعی با قابلیت انیمیشن حرکت سر و گردن و دم
    const addCaravanCamel = (x, y, z, rotY = 0, scale = 0.86) => {
      if (isPreview) return;
      const builder = window.ABADINO_CITIZENS?.builders?.createDetailedCamel;
      if (typeof builder === "function") {
        const obj = builder(THREE, false, true);
        if (obj?.mesh) {
          obj.mesh.position.set(x, y, z);
          obj.mesh.rotation.y = rotY;
          obj.mesh.scale.setScalar(scale);
          body.add(obj.mesh);
          if (animList) animList.push({ kind: "animal", obj, phase: Math.random() * 6.28 });
        }
      }
    };
    // افزودن اسب واقعی با قابلیت انیمیشن حرکت سر و دم
    const addCaravanHorse = (x, y, z, rotY = 0, scale = 0.88) => {
      if (isPreview) return;
      const builder = window.ABADINO_CITIZENS?.builders?.createDetailedHorseWithRider;
      if (typeof builder === "function") {
        const obj = builder(THREE, false, false);
        if (obj?.mesh) {
          obj.mesh.position.set(x, y, z);
          obj.mesh.rotation.y = rotY;
          obj.mesh.scale.setScalar(scale);
          body.add(obj.mesh);
          if (animList) animList.push({ kind: "animal", obj, phase: Math.random() * 6.28 });
        }
      }
    };
    // افزودن آدم واقعی (نگهبان، تاجر یا کارگر) با انیمیشن ایستاده/حرکت دست
    const addPerson = (x, y, z, rotY = 0, role = "merchant") => {
      if (isPreview) return;
      const builder = window.ABADINO_CITIZENS?.builders?.createDetailedHuman;
      if (typeof builder === "function") {
        const h = builder(THREE, role);
        if (h?.mesh) {
          h.mesh.position.set(x, y, z);
          h.mesh.rotation.y = rotY;
          body.add(h.mesh);
          if (animList) animList.push({ kind: "human", obj: h, phase: Math.random() * 6.28 });
        }
      }
    };

    return { mats, addBox, addCyl, addDome, addFlag, addBattlements, addLantern, addCypress, addCaravanCamel, addCaravanHorse, addPerson };
  }

  /* =========================================================
     ۵-الف. سرای بناها (عمارت و کارگاه یکپارچه بدون سکوی سفید + ۳ سطح ظاهری متمایز)
     ========================================================= */
  function createBuildersHallMesh(THREE, level = 1, isPreview = false) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), body = new THREE.Group(); body.name = "buildingBody"; root.add(body);
    const previewMats = [], animList = [];
    const { mats, addBox, addCyl, addDome, addFlag, addLantern, addPerson } = createRichArchHelpers(THREE, body, isPreview, previewMats, animList);

    const w = 96, d = 96;
    const h = lvl === 1 ? 22 : (lvl === 2 ? 28 : 34);
    const wallMat = lvl === 1 ? mats.kahgel : mats.brick;

    // بدنه یکپارچه ساختمان کل فضای ۳×۳ را پر می‌کند (بدون سکوی زیرین سفید)
    addBox(w - 6, h, d - 12, 0, h * 0.5, -4, wallMat);
    // پیش‌آمدگی سردر ورودی طاق‌دار در ضلع جنوبی
    addBox(36, h + 6, 14, 0, (h + 6) * 0.5, d * 0.5 - 6, mats.brickDark);
    addBox(16, 16, 16, 0, 8, d * 0.5 - 6, mats.voidArch, false);
    addBox(38, 2.8, 16, 0, h + 7.2, d * 0.5 - 6, lvl >= 2 ? mats.turquoise : mats.brick);

    // طاق‌آهنگ و گنبد سقف کارگاه معماری (تفاوت واضح در هر سطح)
    const vault = new THREE.Mesh(new THREE.CylinderGeometry(20, 20, w - 12, 12, 1, false, 0, Math.PI), mats.kahgelDark);
    vault.rotation.z = Math.PI * 0.5;
    vault.position.set(0, h, -16);
    if (!isPreview) vault.castShadow = true;
    body.add(vault);

    // پنجره‌های مشبک در دو طرف سردر
    [-28, 28].forEach(wx => {
      addBox(12, 9, 2.5, wx, 12, d * 0.5 - 9.5, mats.win, false);
      if (lvl >= 2) addBox(12, 8, 2.5, wx, 24, d * 0.5 - 9.5, mats.win, false);
    });

    // جرثقیل چوبی چرخان روی بام و ابزار معماری
    addCyl(1.5, 1.8, 22, 6, 32, h + 10, 12, mats.wood);
    const jib = addBox(24, 2.0, 2.0, 24, h + 19, 18, mats.woodLight);
    jib.rotation.y = 0.48;
    addCyl(0.35, 0.35, 12, 5, 16, h + 12, 23, mats.iron, false);

    // مصالح مرتب کنار ورودی
    addBox(12, 6, 8, -32, 3, d * 0.5 - 2, mats.brickDark);
    addBox(14, 4, 7, 32, 2, d * 0.5 - 2, mats.woodLight);
    addPerson(-14, 0.2, d * 0.5 + 3, 0.3, "worker");

    if (lvl >= 2) {
      addDome(18, 0, h + 4, -14, mats.kahgel);
      addLantern(-22, 0.2, d * 0.5 + 4);
      addLantern(22, 0.2, d * 0.5 + 4);
    }
    if (lvl === 3) {
      addDome(20, 0, h + 4, -14, mats.turquoise);
      addCyl(0.9, 1.5, 8, 6, 0, h + 24, -14, mats.gold, false);
      addBox(w - 2, 2.6, d - 8, 0, h + 1.2, -4, mats.gold, false);
      addFlag(32, h + 21, 12, 16, mats.amberFlag);
    }

    root.userData.animActors = animList;
    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  /* =========================================================
     ۵-ب. داروغه‌خانه باابهت (پادگان و عمارت سنگی-آجری دیوانی با برج دیده‌بانی مرتفع و دروازه آهنین)
     ========================================================= */
  function createDarughehMesh(THREE, level = 1, isPreview = false) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), body = new THREE.Group(); body.name = "buildingBody"; root.add(body);
    const previewMats = [], animList = [];
    const { mats, addBox, addCyl, addDome, addFlag, addBattlements, addLantern, addPerson } = createRichArchHelpers(THREE, body, isPreview, previewMats, animList);

    const s = 204;
    const wallH = lvl === 1 ? 22 : (lvl === 2 ? 27 : 32);

    // سکوی سنگی ضخیم و محکم
    addBox(s + 12, 4.2, s + 12, 0, 2.1, 0, mats.stoneDark, false);
    addBox(s - 4, 1.2, s - 4, 0, 4.6, 0, mats.stone, false);

    // حصار سنگی-آجری بلند با کنگره (بسیار مستحکم و باهیبت)
    addBox(s, wallH, 13, 0, 4.6 + wallH * 0.5, -s * 0.5 + 6.5, mats.stone);
    addBox(s * 0.35, wallH, 13, -s * 0.325, 4.6 + wallH * 0.5, s * 0.5 - 6.5, mats.stone);
    addBox(s * 0.35, wallH, 13, s * 0.325, 4.6 + wallH * 0.5, s * 0.5 - 6.5, mats.stone);
    addBox(13, wallH, s - 22, -s * 0.5 + 6.5, 4.6 + wallH * 0.5, 0, mats.stone);
    addBox(13, wallH, s - 22, s * 0.5 - 6.5, 4.6 + wallH * 0.5, 0, mats.stone);
    addBattlements(s * 0.5 - 2, s * 0.5 - 2, 4.6 + wallH + 1.8, mats.stoneDark, 12);

    // دروازه آهنین با دو ستون مستحکم و سردر بلند حکومتی
    const gateH = wallH + 16;
    addBox(56, gateH, 20, 0, 4.6 + gateH * 0.5, s * 0.5 - 6, mats.brickDark);
    addBox(28, 22, 22, 0, 15.6, s * 0.5 - 6, mats.iron, false);
    addBox(24, 19, 23, 0, 14.2, s * 0.5 - 6, mats.voidArch, false);
    addBox(60, 3.6, 22, 0, 4.6 + gateH + 1.8, s * 0.5 - 6, lvl >= 2 ? mats.cobalt : mats.stoneDark);
    addLantern(-34, 4.8, s * 0.5 + 8);
    addLantern(34, 4.8, s * 0.5 + 8);

    // عمارت اصلی داروغه (سنگین و ابهت‌دار، نه شبیه مدرسه) + برج دیده‌بانی مرتفع مرکزی در پشت
    const mainH = lvl === 1 ? 30 : (lvl === 2 ? 38 : 46);
    addBox(118, mainH, 54, 0, 4.8 + mainH * 0.5, -36, mats.brickDark);
    addBox(124, 3.4, 58, 0, 4.8 + mainH + 1.7, -36, mats.stoneDark);
    // ایوان ستون‌دار سنگی مرتفع در جلو
    [-42, -20, 20, 42].forEach(px => addCyl(2.4, 2.8, 24, 8, px, 16.8, -6, mats.stone));
    addBox(104, 3.0, 16, 0, 29.8, -6, mats.stoneDark);
    addBox(22, 22, 4, 0, 15.8, -9.5, mats.voidArch, false);

    // برج دیده‌بانی مرتفع هشت‌ضلعی در شمال-شرق صحن (نشان اختصاصی داروغه‌خانه)
    const watchH = mainH + 28;
    addCyl(15, 18, watchH, 8, 62, 4.8 + watchH * 0.5, -52, mats.stone);
    addCyl(18, 16, 4.2, 8, 62, 4.8 + watchH + 2, -52, mats.brickDark);
    addDome(14, 62, 4.8 + watchH + 3.5, -52, lvl === 3 ? mats.gold : mats.cobalt);
    addFlag(62, 4.8 + watchH + 16, -52, 22, mats.blueFlag);

    // سکوی سان و تمرین گزمه‌ها در وسط حیاط + نگهبانان مسلح
    addBox(46, 2.2, 34, 0, 5.8, 26, mats.stoneDark, false);
    addPerson(-18, 5.0, 58, 0.0, "guard");
    addPerson(18, 5.0, 58, 0.0, "guard");
    addPerson(0, 7.0, 26, 0.0, "guard");

    if (lvl >= 2) {
      addFlag(0, 4.6 + gateH + 3.6, s * 0.5 - 6, 20, mats.blueFlag);
    }
    if (lvl === 3) {
      addDome(22, 0, 4.8 + mainH + 3, -36, mats.cobalt);
      addCyl(1.1, 1.8, 10, 6, 0, 4.8 + mainH + 24, -36, mats.gold, false);
    }

    root.userData.animActors = animList;
    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  /* =========================================================
     ۵-ج. قلعه آبادی (ارگ تاریخی ایرانی شبیه ارگ راین و بم با دیوارهای شیب‌دار و ارگ پلکانی)
     ========================================================= */
  function createFortressMesh(THREE, level = 1, isPreview = false) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), body = new THREE.Group(); body.name = "buildingBody"; root.add(body);
    const previewMats = [], animList = [];
    const { mats, addBox, addCyl, addDome, addFlag, addBattlements, addLantern, addPerson } = createRichArchHelpers(THREE, body, isPreview, previewMats, animList);

    const s = 268;
    const wallH = lvl === 1 ? 32 : (lvl === 2 ? 40 : 48);
    const wallMat = lvl >= 2 ? mats.kahgel : mats.kahgelDark;

    // خندق و سکوی سنگی پایه
    addBox(s + 20, 4.8, s + 20, 0, 2.4, 0, mats.stoneDark, false);
    addBox(s - 6, 1.4, s - 6, 0, 5.2, 0, mats.kahgelDark, false);

    // باروهای ضخیم پلکانی (شبیه ارگ تاریخی بم و راین)
    addBox(s, wallH, 18, 0, 4.8 + wallH * 0.5, -s * 0.5 + 9, wallMat);
    addBox(s * 0.34, wallH, 18, -s * 0.33, 4.8 + wallH * 0.5, s * 0.5 - 9, wallMat);
    addBox(s * 0.34, wallH, 18, s * 0.33, 4.8 + wallH * 0.5, s * 0.5 - 9, wallMat);
    addBox(18, wallH, s - 28, -s * 0.5 + 9, 4.8 + wallH * 0.5, 0, wallMat);
    addBox(18, wallH, s - 28, s * 0.5 - 9, 4.8 + wallH * 0.5, 0, wallMat);

    // دروازه دوقلوی مستحکم با پل چوبی ورودی
    addCyl(14, 18, wallH + 14, 10, -28, 4.8 + (wallH + 14) * 0.5, s * 0.5 - 4, mats.brickDark);
    addCyl(14, 18, wallH + 14, 10, 28, 4.8 + (wallH + 14) * 0.5, s * 0.5 - 4, mats.brickDark);
    addBox(56, wallH + 8, 20, 0, 4.8 + (wallH + 8) * 0.5, s * 0.5 - 8, mats.brick);
    addBox(26, 22, 24, 0, 15.8, s * 0.5 - 8, mats.voidArch, false);
    addBox(30, 2.0, 22, 0, 5.8, s * 0.5 + 8, mats.wood, false);

    // ۴ برج مخروطی‌شکل تاریخی گوشه‌ها (پایین پهن، بالا باریک)
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
      const tx = sx * (s * 0.5 - 6), tz = sz * (s * 0.5 - 6);
      const tH = wallH + 22;
      addCyl(16, 24, tH, 12, tx, 4.8 + tH * 0.5, tz, wallMat);
      addCyl(19, 17, 4.2, 12, tx, 4.8 + tH + 2, tz, mats.brickDark);
      if (lvl === 3) addDome(15, tx, 4.8 + tH + 3.5, tz, mats.turquoise);
    });

    // ارگ مرکزی سه‌طبقه پلکانی (حاکم‌نشین قلعه)
    const keepH = wallH + 20;
    addBox(126, keepH, 112, 0, 5.2 + keepH * 0.5, -18, mats.brick);
    addBox(130, 3.2, 116, 0, 5.2 + keepH + 1.6, -18, mats.stoneDark);
    if (lvl >= 2) {
      addBox(86, 24, 76, 0, 5.2 + keepH + 14, -18, mats.kahgel);
      addBox(90, 3.0, 80, 0, 5.2 + keepH + 26, -18, mats.brickDark);
    }
    if (lvl === 3) {
      addBox(52, 18, 48, 0, 5.2 + keepH + 36, -18, mats.brick);
      addDome(20, 0, 5.2 + keepH + 45, -18, mats.gold);
    }

    addBattlements(s * 0.5 - 4, s * 0.5 - 4, 4.8 + wallH + 1.8, mats.brickDark, 14);
    addFlag(0, 5.2 + keepH + (lvl === 3 ? 64 : (lvl === 2 ? 28 : 4)), -18, 26, mats.redFlag);
    addPerson(-18, 5.2, s * 0.5 - 24, 0, "guard");
    addPerson(18, 5.2, s * 0.5 - 24, 0, "guard");
    addLantern(-44, 5.2, s * 0.5 + 10);
    addLantern(44, 5.2, s * 0.5 + 10);

    root.userData.animActors = animList;
    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  /* =========================================================
     ۵-د. کاروانسرای چهارایوانی اصیل (بدون برج تکراری چهارگوشه + حجره‌های دورتادور + شترهای متحرک + آدم‌ها)
     ========================================================= */
  function createCaravanseraiMesh(THREE, level = 1, isPreview = false) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), body = new THREE.Group(); body.name = "buildingBody"; root.add(body);
    const previewMats = [], animList = [];
    const { mats, addBox, addCyl, addDome, addFlag, addLantern, addCaravanCamel, addPerson } = createRichArchHelpers(THREE, body, isPreview, previewMats, animList);

    const s = 272;
    const h = lvl === 1 ? 20 : (lvl === 2 ? 26 : 32);
    const wingDepth = 36;
    const wallMat = lvl >= 2 ? mats.brick : mats.kahgel;

    addBox(s + 14, 3.4, s + 14, 0, 1.7, 0, mats.stoneDark, false);
    addBox(s - 6, 1.0, s - 6, 0, 3.8, 0, mats.kahgelDark, false);

    // دیوارهای بیرونی آجری کشیده و یکپارچه (بدون برج‌های تکراری چهارگوشه!)
    addBox(s, h, wingDepth, 0, 4.0 + h * 0.5, -s * 0.5 + wingDepth * 0.5, wallMat);
    addBox(s * 0.35, h, wingDepth, -s * 0.325, 4.0 + h * 0.5, s * 0.5 - wingDepth * 0.5, wallMat);
    addBox(s * 0.35, h, wingDepth, s * 0.325, 4.0 + h * 0.5, s * 0.5 - wingDepth * 0.5, wallMat);
    addBox(wingDepth, h, s - wingDepth * 2, -s * 0.5 + wingDepth * 0.5, 4.0 + h * 0.5, 0, wallMat);
    addBox(wingDepth, h, s - wingDepth * 2, s * 0.5 - wingDepth * 0.5, 4.0 + h * 0.5, 0, wallMat);

    // گنبدک‌های کم‌ارتفاع پشت‌بام حجره‌ها (امضای واقعی کاروانسراهای ایران مثل شاه‌عباسی و زین‌الدین)
    [-88, -54, -20, 20, 54, 88].forEach(p => {
      addDome(11, p, 4.0 + h, -s * 0.5 + wingDepth * 0.5, mats.kahgel);
      addDome(11, -s * 0.5 + wingDepth * 0.5, 4.0 + h, p, mats.kahgel);
      addDome(11, s * 0.5 - wingDepth * 0.5, 4.0 + h, p, mats.kahgel);
    });

    // غرفه‌ها و اتاق‌های منظم دورتادور صحن
    const innerEdge = s * 0.5 - wingDepth;
    [-76, -50, -24, 24, 50, 76].forEach(pos => {
      addBox(18, 13, 4, pos, 10.8, -innerEdge + 1, mats.voidArch, false);
      addBox(20, 1.8, 5, pos, 18.0, -innerEdge + 1.5, mats.brickDark, false);
      addBox(4, 13, 18, -innerEdge + 1, 10.8, pos, mats.voidArch, false);
      addBox(5, 1.8, 20, -innerEdge + 1.5, 18.0, pos, mats.brickDark, false);
      addBox(4, 13, 18, innerEdge - 1, 10.8, pos, mats.voidArch, false);
      addBox(5, 1.8, 20, innerEdge - 1.5, 18.0, pos, mats.brickDark, false);
    });
    [-76, -50, 50, 76].forEach(pos => {
      addBox(18, 13, 4, pos, 10.8, innerEdge - 1, mats.voidArch, false);
      addBox(20, 1.8, 5, pos, 18.0, innerEdge - 1.5, mats.brickDark, false);
    });

    // سردر پیش‌آمده و باشکوه کاروانسرا (متمایز با طاق بلند و هشتی ورودی)
    const iwanH = h + 18;
    addBox(68, iwanH, wingDepth + 14, 0, 4.0 + iwanH * 0.5, s * 0.5 - wingDepth * 0.5 + 4, mats.brickDark);
    addBox(30, 24, wingDepth + 18, 0, 16, s * 0.5 - wingDepth * 0.5 + 4, mats.voidArch, false);
    addBox(72, 3.6, wingDepth + 16, 0, 4.0 + iwanH + 1.8, s * 0.5 - wingDepth * 0.5 + 4, lvl >= 2 ? mats.turquoise : mats.brick);
    // ایوان شمالی مقابل سردر
    addBox(44, h + 10, 12, 0, 4.0 + (h + 10) * 0.5, -innerEdge - 4, mats.brickDark);
    addBox(24, 18, 14, 0, 13, -innerEdge - 4, mats.voidArch, false);

    // فقط یک حوض هشت‌ضلعی زیبا در وسط صحن
    addCyl(24, 26, 3.2, 8, 0, 5.4, 0, mats.stone, false);
    addCyl(20, 20, 2.0, 8, 0, 6.2, 0, mats.water, false);
    if (lvl >= 2) addCyl(2.2, 3.2, 6.5, 8, 0, 8.8, 0, mats.turquoise, false);

    // شترهای واقعی متحرک از جنس کاروان‌ها + تاجران و ساربان‌ها داخل صحن
    addCaravanCamel(-52, 4.2, -30, 0.55, 0.88);
    addCaravanCamel(50, 4.2, -26, -0.75, 0.85);
    addCaravanCamel(-46, 4.2, 38, 1.25, 0.86);
    if (lvl >= 2) addCaravanCamel(48, 4.2, 34, -2.35, 0.84);

    addPerson(-32, 4.2, -20, 0.9, "merchant");
    addPerson(34, 4.2, 18, -1.4, "merchant");
    addPerson(14, 4.2, 46, 0.2, "worker");

    addBox(12, 8, 10, -76, 8.2, 18, mats.woodLight);
    addBox(10, 7, 9, -76, 15.2, 18, mats.carpetRed);
    addBox(12, 8, 10, 74, 8.2, -16, mats.wood);
    addBox(10, 6, 8, 74, 14.5, -16, mats.carpetTeal);

    addLantern(-38, 4.2, s * 0.5 + 12);
    addLantern(38, 4.2, s * 0.5 + 12);
    if (lvl === 3) addFlag(0, 4.0 + iwanH + 3.6, s * 0.5 - wingDepth * 0.5 + 4, 22, mats.amberFlag);

    if (!isPreview) {
      // شترها و مسافران کاروانسرا فقط زمانی که واقعاً کاروانی در آبادی حضور دارد نمایش داده می‌شوند
      animList.forEach(a => { if (a.obj && a.obj.mesh) a.obj.mesh.visible = false; });
      root.userData.caravanGuests = true;
    }
    root.userData.animActors = animList;
    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  /* =========================================================
     ۵-ه. چاپارخانه تاریخی (فرم L-شکل کاملاً متمایز، بدون برج تکراری، دروازه چوبی، اسب‌های متحرک و پیک‌ها)
     ========================================================= */
  function createChaparMesh(THREE, level = 1, isPreview = false) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), body = new THREE.Group(); body.name = "buildingBody"; root.add(body);
    const previewMats = [], animList = [];
    const { mats, addBox, addCyl, addFlag, addLantern, addCaravanHorse, addPerson } = createRichArchHelpers(THREE, body, isPreview, previewMats, animList);

    const s = 172;
    const h = lvl === 1 ? 20 : (lvl === 2 ? 25 : 30);
    const wallMat = lvl >= 2 ? mats.brick : mats.kahgel;

    addBox(s + 10, 3.0, s + 10, 0, 1.5, 0, mats.stoneDark, false);
    addBox(s - 6, 1.0, s - 6, 0, 3.4, 0, mats.kahgelDark, false);

    // حصار کوتاه آجری-چوبی دور حیاط با دروازه چوبی عریض (کاملاً متفاوت از کاروانسرا و داروغه‌خانه)
    addBox(s * 0.34, 12, 8, -s * 0.33, 9.8, s * 0.5 - 4, mats.brickDark);
    addBox(s * 0.34, 12, 8, s * 0.33, 9.8, s * 0.5 - 4, mats.brickDark);
    addBox(8, 12, s - 16, -s * 0.5 + 4, 9.8, 0, mats.brickDark);
    addBox(8, 12, s - 16, s * 0.5 - 4, 9.8, 0, mats.brickDark);

    // دروازه چوبی سرپوشیده چاپارخانه با تیرهای افقی
    addCyl(2.2, 2.5, 22, 6, -24, 14.8, s * 0.5 - 4, mats.wood);
    addCyl(2.2, 2.5, 22, 6, 24, 14.8, s * 0.5 - 4, mats.wood);
    addBox(56, 3.5, 10, 0, 26.5, s * 0.5 - 4, mats.woodLight);
    addBox(58, 2.0, 12, 0, 29.0, s * 0.5 - 4, mats.brick);

    // عمارت اصلی پیک‌ها در شمال با ایوان چوبی بلند
    addBox(s - 20, h, 36, 0, 3.8 + h * 0.5, -s * 0.5 + 22, wallMat);
    addBox(s - 14, 2.4, 40, 0, 3.8 + h + 1.2, -s * 0.5 + 22, lvl >= 2 ? mats.turquoise : mats.brickDark);
    [-54, -27, 0, 27, 54].forEach(px => addCyl(1.3, 1.5, 16, 6, px, 11.8, -s * 0.5 + 44, mats.wood));
    addBox(122, 2.0, 14, 0, 20.2, -s * 0.5 + 44, mats.woodLight);
    [-40, -14, 14, 40].forEach(wx => addBox(10, 8, 2, wx, 13.5, -s * 0.5 + 40.5, mats.win, false));

    // اصطبل سرپوشیده شیب‌دار در ضلع شرقی
    [-20, 4, 28].forEach(pz => addCyl(1.2, 1.4, 15, 6, s * 0.5 - 32, 11.3, pz, mats.wood));
    const stRoof = addBox(28, 2.0, 74, s * 0.5 - 20, 18.8, 4, mats.woodLight);
    stRoof.rotation.z = 0.14;
    addBox(6, 4.2, 54, s * 0.5 - 12, 5.8, 4, mats.stone, false);

    // آبشخور سنگی اسب‌ها در غرب حیاط
    addBox(28, 3.4, 13, -34, 5.4, 12, mats.stone, false);
    addBox(24, 1.4, 9, -34, 6.6, 12, mats.water, false);

    // اسب‌های واقعی متحرک از جنس کاروان‌ها + چاپار و مهتر
    addCaravanHorse(-28, 3.8, 34, 0.5, 0.88);
    addCaravanHorse(26, 3.8, 16, -0.7, 0.88);
    if (lvl >= 2) addCaravanHorse(14, 3.8, -14, 2.4, 0.86);

    addPerson(-10, 3.8, 28, -0.4, "worker");
    addPerson(10, 3.8, -30, 0.3, "merchant");

    addFlag(0, 3.8 + h + 2.4, -s * 0.5 + 22, 22, mats.amberFlag);
    addLantern(-30, 3.8, s * 0.5 + 4);
    addLantern(30, 3.8, s * 0.5 + 4);

    root.userData.animActors = animList;
    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  /* =========================================================
     ۵-و. عمارت اعیانی مربعی (۴×۴ — ۱۴۴×۱۴۴، عمارت اصیل ایرانی شبیه خانه طباطبایی‌ها با ۳ سطح باشکوه)
     ========================================================= */
  function createNobleHouseMesh(THREE, level = 1, isPreview = false) {
    const lvl = Math.max(1, Math.min(3, Number(level) || 1));
    const root = new THREE.Group(), body = new THREE.Group(); body.name = "buildingBody"; root.add(body);
    const previewMats = [], animList = [];
    const { mats, addBox, addCyl, addDome, addLantern, addCypress } = createRichArchHelpers(THREE, body, isPreview, previewMats, animList);

    const s = 140; // مربع کامل ۴×۴
    const wallH = lvl === 1 ? 14 : (lvl === 2 ? 17 : 20);
    const wallMat = lvl >= 2 ? mats.brick : mats.kahgel;

    // کف سنگفرش گرم و حصار محصور عمارت (دیوارهای چهارطرف با سردر هشتی)
    addBox(s, 2.2, s, 0, 1.1, 0, mats.kahgelDark, false);
    addBox(s * 0.36, wallH, 7, -s * 0.32, 2.2 + wallH * 0.5, s * 0.5 - 3.5, wallMat);
    addBox(s * 0.36, wallH, 7, s * 0.32, 2.2 + wallH * 0.5, s * 0.5 - 3.5, wallMat);
    addBox(7, wallH, s - 12, -s * 0.5 + 3.5, 2.2 + wallH * 0.5, 0, wallMat);
    addBox(7, wallH, s - 12, s * 0.5 - 3.5, 2.2 + wallH * 0.5, 0, wallMat);

    // سردر هشتی با کاشی فیروزه‌ای
    addBox(34, wallH + 10, 12, 0, 2.2 + (wallH + 10) * 0.5, s * 0.5 - 4, mats.brickDark);
    addBox(16, 14, 14, 0, 9.2, s * 0.5 - 4, mats.voidArch, false);
    addBox(38, 2.8, 14, 0, 2.2 + wallH + 11.4, s * 0.5 - 4, mats.turquoise);

    // حوض فیروزه‌ای هشت‌ضلعی وسط باغچه حیاط + سروهای قرینه
    addCyl(20, 22, 2.6, 8, 0, 3.4, 24, mats.stone, false);
    addCyl(16.5, 16.5, 1.6, 8, 0, 4.2, 24, mats.water, false);
    if (lvl >= 2) addCyl(1.8, 2.6, 6, 8, 0, 6.8, 24, mats.turquoise, false);
    addCypress(-48, 2.2, 42, 20);
    addCypress(48, 2.2, 42, 20);
    if (lvl >= 2) { addCypress(-48, 2.2, 12, 24); addCypress(48, 2.2, 12, 24); }

    // تالار اصلی عمارت اعیانی در نیمه شمالی (مربعی، باشکوه و دوطبقه در سطح ۲ و ۳)
    const mainH = lvl === 1 ? 26 : (lvl === 2 ? 36 : 44);
    addBox(s - 12, mainH, 54, 0, 2.2 + mainH * 0.5, -38, mats.kahgel);
    addBox(s - 8, 3.0, 58, 0, 2.2 + mainH + 1.5, -38, mats.brick);

    // ایوان باشکوه ۶ ستونه با سقف قوسی و پنجره‌های ارسی رنگارنگ
    const colMat = lvl >= 2 ? mats.gold : mats.wood;
    [-46, -28, -10, 10, 28, 46].forEach(cx => addCyl(1.5, 1.9, 22, 8, cx, 13.2, -6, colMat));
    addBox(114, 2.8, 16, 0, 25.2, -6, mats.brickDark);
    [-38, -18, 0, 18, 38].forEach(wx => {
      addBox(12, 11, 2.4, wx, 14, -10.5, mats.win, false);
      if (lvl >= 2) addBox(12, 10, 2.4, wx, 30, -10.5, mats.win, false);
    });

    if (lvl >= 2) {
      addLantern(-24, 2.2, s * 0.5 + 4);
      addLantern(24, 2.2, s * 0.5 + 4);
      addDome(18, 0, 2.2 + mainH + 2.5, -38, mats.kahgel);
    }
    if (lvl === 3) {
      // شاه‌نشین مرتفع با گنبد فیروزه‌ای، تاج طلایی و دو بادگیر قرینه
      addBox(68, 16, 36, 0, 2.2 + mainH + 10, -38, mats.brick);
      addDome(22, 0, 2.2 + mainH + 18, -38, mats.turquoise);
      addCyl(0.9, 1.6, 8, 6, 0, 2.2 + mainH + 40, -38, mats.gold, false);
      [-50, 50].forEach(bx => {
        addBox(12, 24, 12, bx, 2.2 + mainH + 12, -46, mats.kahgel);
        addBox(14, 2.4, 14, bx, 2.2 + mainH + 25, -46, mats.turquoise);
      });
    }

    if (isPreview) root.userData.previewMats = previewMats;
    return root;
  }

  function createBuildingMesh(THREE, type, level, isPreview, tilesW, tilesD, buildingData = null) {
    if (type === "windcatcher") return createWindcatcherMesh(THREE, level, isPreview);
    if (type === "threshing_floor") return createThreshingFloorMesh(THREE, level, isPreview, buildingData);
    if (type === "farm") return createFarmMesh(THREE, level, isPreview, tilesW, tilesD, buildingData);
    if (type === "farm_road") return createFarmRoadMesh(THREE, isPreview);
    if (type === "farm_irrigation") return createFarmMesh(THREE, 1, false, 2, 2, { hasIrrigation: true, cropType: null });
    if (type === "builders_hall") return createBuildersHallMesh(THREE, level, isPreview);
    if (type === "darugheh") return createDarughehMesh(THREE, level, isPreview);
    if (type === "fortress") return createFortressMesh(THREE, level, isPreview);
    if (type === "caravanserai") return createCaravanseraiMesh(THREE, level, isPreview);
    if (type === "chapar") return createChaparMesh(THREE, level, isPreview);
    if (type === "noble_house") return createNobleHouseMesh(THREE, level, isPreview);
    return null;
  }

  function updateAnimations(dt, nowSec, placedMeshes, hasCaravanInVillage) {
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

      // رشد آرام و پیوسته محصولات مزرعه (بدون تکان موج مکزیکی)
      if (m.userData.cropGrowGroup && typeof m.userData.targetGrowScale === "number") {
        const curY = m.userData.cropGrowGroup.scale.y;
        const tgtY = m.userData.targetGrowScale;
        if (Math.abs(tgtY - curY) > 0.002) {
          m.userData.cropGrowGroup.scale.y = curY + (tgtY - curY) * Math.min(1, dt * 1.8);
        }
      }

      // انیمیشن حرکت سر، گردن و دم حیوانات و دست آدم‌های داخل سازه‌ها (کاروانسرا، چاپارخانه، داروغه‌خانه و ...)
      const actors = m.userData.animActors;
      if (m.userData.caravanGuests && typeof hasCaravanInVillage === "boolean" && Array.isArray(actors)) {
        for (let a = 0; a < actors.length; a++) {
          if (actors[a].obj && actors[a].obj.mesh) actors[a].obj.mesh.visible = hasCaravanInVillage;
        }
        if (!hasCaravanInVillage) continue;
      }
      if (Array.isArray(actors) && actors.length) {
        for (let a = 0; a < actors.length; a++) {
          const item = actors[a];
          const t = nowSec * 2.2 + item.phase;
          if (item.kind === "animal" && item.obj) {
            if (item.obj.neck) item.obj.neck.rotation.x = Math.sin(t * 0.7) * 0.14;
            if (item.obj.head) item.obj.head.rotation.y = Math.cos(t * 0.55) * 0.18;
            if (item.obj.tail) item.obj.tail.rotation.z = Math.sin(t * 1.6) * 0.22;
          } else if (item.kind === "human" && item.obj) {
            if (item.obj.head) item.obj.head.rotation.y = Math.sin(t * 0.6) * 0.22;
            if (item.obj.rightArm) item.obj.rightArm.rotation.x = -0.25 + Math.sin(t * 1.2) * 0.18;
          }
        }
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
