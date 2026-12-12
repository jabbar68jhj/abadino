/* =========================================================
   آبادینو | موتور پرسپکتیو سه‌بعدی کویر، کوهستان، رود و خرابه‌های خشتی (village.js)
   زاویه دید: Elevated Front View with a Slight Downward Angle
   ========================================================= */

window.ABADINO_VILLAGE = (() => {
  let api = null;
  let playerData = null;
  let canvas = null;
  let ctx = null;
  let animId = null;

  // دوربین در فضای سه‌بعدی زمین (camX: چپ/راست، camZ: عمق جلو/عقب)
  let camX = 0;
  let camZ = 180;
  // زوم بسیار باز برای دورنمایی وسیع (0.22) تا زوم نزدیک خشت‌ها (3.6)
  let zoom = 0.72;

  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let pinchStartDist = 0;
  let pinchStartZoom = 1;
  let selectedRuinId = null;

  // انیمیشن گذار ابرها هنگام ورود
  let cloudActive = false;
  let cloudPhase = "in";
  let cloudProgress = 0;
  let cloudPuffs = [];

  // خرابه‌های سه‌بعدی خشتی و گلی در مختصات (x, z)
  const RUINS = [
    {
      id: "ruin_qanat_tower",
      title: "برج و دهانه خشتی قنات کهن",
      note: "دیواره‌های خشتی در اثر فرسایش کویر ترک خورده و توده‌های گل در پای پی ریخته‌اند؛ چاه قنات در مرکز نیمه‌مسدود است.",
      x: -260, z: 320, w: 128, d: 88, h: 68,
      damageSide: "right",
      bricks: [
        { rx: -0.35, ry: 0.25 }, { rx: -0.18, ry: 0.25 }, { rx: 0.02, ry: 0.28 },
        { rx: -0.38, ry: 0.52 }, { rx: -0.15, ry: 0.52 }, { rx: 0.12, ry: 0.58 },
        { rx: -0.32, ry: 0.78 }, { rx: 0.22, ry: 0.82 }
      ],
      fallenBricks: [
        { dx: 58, dz: 24, ang: 0.25 }, { dx: 74, dz: 10, ang: -0.18 }, { dx: 64, dz: -12, ang: 0.4 }
      ],
      mudPiles: [
        { dx: 62, dz: 18, rx: 38, rz: 18 },
        { dx: -48, dz: 44, rx: 30, rz: 14 }
      ]
    },
    {
      id: "ruin_mud_granary",
      title: "انبار غله خشتی و گلی فروریخته",
      note: "سقف گنبدیِ خشتی فرو ریخته است؛ ردیف‌های خشت خام در دیواره سالم‌تر دیده می‌شوند و گلِ نرم دور تا دورش را گرفته.",
      x: 240, z: 360, w: 150, d: 96, h: 62,
      damageSide: "left",
      bricks: [
        { rx: 0.05, ry: 0.22 }, { rx: 0.24, ry: 0.22 }, { rx: 0.38, ry: 0.26 },
        { rx: -0.08, ry: 0.48 }, { rx: 0.16, ry: 0.48 }, { rx: 0.35, ry: 0.5 },
        { rx: -0.22, ry: 0.76 }, { rx: 0.08, ry: 0.76 }, { rx: 0.32, ry: 0.76 }
      ],
      fallenBricks: [
        { dx: -72, dz: 28, ang: -0.3 }, { dx: -86, dz: 8, ang: 0.22 }, { dx: -64, dz: -8, ang: -0.15 }
      ],
      mudPiles: [
        { dx: -74, dz: 22, rx: 44, rz: 20 },
        { dx: 55, dz: 48, rx: 34, rz: 15 }
      ]
    },
    {
      id: "ruin_river_mill",
      title: "آسیاب خشتی حاشیه رود",
      note: "دیوارهای گلی کنار نوار سبزِ رودخانه فرسوده شده‌اند؛ تکه‌های خشت و گلِ خیس در حاشیه تلنبار شده‌اند.",
      x: -110, z: 540, w: 136, d: 90, h: 58,
      damageSide: "right",
      bricks: [
        { rx: -0.36, ry: 0.24 }, { rx: -0.16, ry: 0.26 },
        { rx: -0.34, ry: 0.54 }, { rx: -0.05, ry: 0.58 },
        { rx: -0.28, ry: 0.8 }, { rx: 0.14, ry: 0.82 }
      ],
      fallenBricks: [
        { dx: 64, dz: 26, ang: 0.32 }, { dx: 78, dz: 6, ang: -0.24 }
      ],
      mudPiles: [
        { dx: 68, dz: 20, rx: 40, rz: 18 },
        { dx: -52, dz: 42, rx: 28, rz: 13 }
      ]
    },
    {
      id: "ruin_caravan_gate",
      title: "دروازه و باروی خشتی کاروان‌سرا",
      note: "بقایای یک کاروان‌سرای کویری با خشت‌های آفتاب‌خشک و توده‌های گلِ فروریخته از طاقِ شکسته.",
      x: 310, z: 580, w: 162, d: 102, h: 74,
      damageSide: "right",
      bricks: [
        { rx: -0.38, ry: 0.2 }, { rx: -0.2, ry: 0.2 }, { rx: -0.02, ry: 0.24 },
        { rx: -0.36, ry: 0.46 }, { rx: -0.14, ry: 0.46 }, { rx: 0.1, ry: 0.52 },
        { rx: -0.35, ry: 0.74 }, { rx: -0.1, ry: 0.74 }, { rx: 0.2, ry: 0.78 }
      ],
      fallenBricks: [
        { dx: 76, dz: 30, ang: 0.28 }, { dx: 92, dz: 12, ang: -0.2 }, { dx: 82, dz: -10, ang: 0.36 }
      ],
      mudPiles: [
        { dx: 78, dz: 24, rx: 46, rz: 20 },
        { dx: -60, dz: 50, rx: 35, rz: 16 }
      ]
    }
  ];

  function hash2D(ix, iy) {
    const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }

  function resizeCanvas() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  // خط افق در بالای صفحه (نمای روبرو از ارتفاع با شیب ملایم رو به پایین)
  function getHorizonY() {
    return canvas.height * 0.24;
  }

  // تبدیل مختصات سه‌بعدی زمین (wx, wz, wyHeight) به مختصات صفحه با پرسپکتیو واقعی
  function project(wx, wz, wyHeight = 0) {
    const horizonY = getHorizonY();
    const relX = wx - camX;
    const relZ = wz - camZ;

    // عمق مؤثر از دوربین (هر چه دورتر، مقیاس کوچک‌تر و نزدیک‌تر به خط افق)
    const focal = 520 * zoom;
    const depth = Math.max(85, relZ + 460);
    const scale = focal / depth;

    const sx = canvas.width * 0.5 + relX * scale;
    const sy = horizonY + (depth * 0.56 - wyHeight) * scale;
    return { sx, sy, scale, depth };
  }

  // تبدیل لمس/کلیک صفحه به مختصات زمین (wx, wz)
  function screenToGround(sx, sy) {
    const horizonY = getHorizonY();
    const focal = 520 * zoom;
    const clampedSy = Math.max(horizonY + 12, sy);
    const depth = (focal * 0.56) / ((clampedSy - horizonY) / focal);
    const scale = focal / depth;
    const wx = camX + (sx - canvas.width * 0.5) / scale;
    const wz = camZ + depth - 460;
    return [wx, wz];
  }

  // مسیر پیچ‌وخم رودخانه در دشت کویری (wz بر حسب wx)
  function riverCenterZ(wx) {
    return 440 + Math.sin(wx * 0.0024) * 145 + Math.cos(wx * 0.0009) * 80;
  }

  function initClouds() {
    cloudPuffs = [];
    const cols = 7;
    const rows = 5;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        cloudPuffs.push({
          nx: (c + 0.5) / cols + (Math.random() - 0.5) * 0.08,
          ny: (r + 0.5) / rows + (Math.random() - 0.5) * 0.08,
          rad: 155 + Math.random() * 90,
          speed: 0.78 + Math.random() * 0.45,
          shade: Math.random()
        });
      }
    }
    cloudActive = true;
    cloudPhase = "in";
    cloudProgress = 0;
  }

  function drawClouds(dt) {
    if (!cloudActive) return;
    const w = canvas.width;
    const h = canvas.height;
    const diag = Math.hypot(w, h);

    if (cloudPhase === "in") {
      cloudProgress = Math.min(1, cloudProgress + dt * 1.45);
      if (cloudProgress >= 1) {
        cloudPhase = "out";
        cloudProgress = 0;
      }
    } else if (cloudPhase === "out") {
      cloudProgress = Math.min(1, cloudProgress + dt * 1.15);
      if (cloudProgress >= 1) {
        cloudActive = false;
        return;
      }
    }

    ctx.save();
    for (const p of cloudPuffs) {
      let cx = p.nx * w;
      let cy = p.ny * h;
      let alpha = 0.96;

      if (cloudPhase === "in") {
        const ease = 1 - Math.pow(1 - cloudProgress, 3);
        const offset = (1 - ease) * diag * 0.65 * p.speed;
        cx += (cx < w * 0.5 ? -offset : offset);
        cy += (cy < h * 0.5 ? -offset * 0.42 : offset * 0.42);
        alpha = Math.min(0.98, ease * 1.15);
      } else {
        const ease = Math.pow(cloudProgress, 2.2);
        const spread = ease * diag * 0.85 * p.speed;
        cx += (cx < w * 0.5 ? -spread : spread);
        cy += (cy < h * 0.5 ? -spread * 0.35 : spread * 0.35);
        alpha = Math.max(0, 1 - ease * 1.05);
      }

      const r = p.rad * Math.max(w, h) / 600;
      const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
      if (p.shade > 0.5) {
        g.addColorStop(0, `rgba(255, 251, 240, ${alpha})`);
        g.addColorStop(0.55, `rgba(226, 218, 204, ${alpha * 0.85})`);
        g.addColorStop(1, "rgba(180, 168, 148, 0)");
      } else {
        g.addColorStop(0, `rgba(241, 236, 226, ${alpha * 0.95})`);
        g.addColorStop(0.6, `rgba(186, 175, 158, ${alpha * 0.72})`);
        g.addColorStop(1, "rgba(140, 128, 112, 0)");
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawScene(time, dt) {
    const w = canvas.width;
    const h = canvas.height;
    const horizonY = getHorizonY();
    ctx.clearRect(0, 0, w, h);

    // ۱. آسمان گرم و روشن کویری بالای خط افق
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY + 25);
    skyGrad.addColorStop(0, "#3b6e8c");
    skyGrad.addColorStop(0.55, "#87b5c9");
    skyGrad.addColorStop(0.88, "#e6cfa8");
    skyGrad.addColorStop(1, "#f2dfb8");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, horizonY + 30);

    // هاله خورشید ملایم در آسمان کویر
    const sunX = w * 0.74 - camX * 0.02;
    const sunY = horizonY * 0.42;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 130);
    sunGlow.addColorStop(0, "rgba(255, 251, 235, 0.95)");
    sunGlow.addColorStop(0.28, "rgba(253, 230, 138, 0.42)");
    sunGlow.addColorStop(1, "rgba(253, 230, 138, 0)");
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 130, 0, Math.PI * 2);
    ctx.fill();

    // ۲. کوهستان سنگی و کوهپایه در افق (با پارالاکس واقعی و دامنه‌های خاکی-سنگی)
    const mountainRanges = [
      { parallax: 0.14, baseH: 92, freq: 0.0028, cTop: "#8c7a6b", cBot: "#bfa78a", ridgeCol: "rgba(255, 244, 224, 0.35)" },
      { parallax: 0.26, baseH: 64, freq: 0.0046, cTop: "#9e8363", cBot: "#cfa978", ridgeCol: "rgba(255, 238, 205, 0.28)" },
      { parallax: 0.40, baseH: 36, freq: 0.0072, cTop: "#b89262", cBot: "#dbb67e", ridgeCol: "rgba(255, 232, 190, 0.22)" }
    ];

    mountainRanges.forEach((m, idx) => {
      ctx.save();
      ctx.beginPath();
      const step = 18;
      for (let sx = -20; sx <= w + 20; sx += step) {
        const wx = sx + camX * m.parallax;
        const hPeak =
          (Math.sin(wx * m.freq + idx * 1.9) * 0.5 + 0.5) * m.baseH +
          (Math.cos(wx * m.freq * 2.3 - idx) * 0.5 + 0.5) * (m.baseH * 0.42) +
          Math.abs(Math.sin(wx * m.freq * 4.1)) * (m.baseH * 0.18);
        const y = horizonY + 8 - hPeak * Math.max(0.55, Math.min(1.25, zoom * 0.95));
        if (sx === -20) ctx.moveTo(sx, y);
        else ctx.lineTo(sx, y);
      }
      ctx.lineTo(w + 30, horizonY + 28);
      ctx.lineTo(-30, horizonY + 28);
      ctx.closePath();

      const mGrad = ctx.createLinearGradient(0, horizonY - m.baseH * 1.3, 0, horizonY + 24);
      mGrad.addColorStop(0, m.cTop);
      mGrad.addColorStop(1, m.cBot);
      ctx.fillStyle = mGrad;
      ctx.fill();

      ctx.strokeStyle = m.ridgeCol;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    });

    // ۳. زمین زرد و کویریِ گسترده از خط افق تا جلوی تصویر
    const desertGrad = ctx.createLinearGradient(0, horizonY, 0, h);
    desertGrad.addColorStop(0, "#e6c78e");
    desertGrad.addColorStop(0.22, "#ddb573");
    desertGrad.addColorStop(0.62, "#cfa058");
    desertGrad.addColorStop(1, "#b8863e");
    ctx.fillStyle = desertGrad;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // تپه‌ماهورها و موج‌های شنِ کویری با پرسپکتیو
    const spanX = (w / Math.max(0.22, zoom)) * 1.35;
    const minWx = camX - spanX;
    const maxWx = camX + spanX;
    const minWz = Math.max(-280, camZ - 340);
    const maxWz = camZ + 1150;

    const duneStepX = 140;
    const duneStepZ = 130;
    const dStartX = Math.floor(minWx / duneStepX) * duneStepX;
    const dEndX = Math.ceil(maxWx / duneStepX) * duneStepX;
    const dStartZ = Math.floor(minWz / duneStepZ) * duneStepZ;
    const dEndZ = Math.ceil(maxWz / duneStepZ) * duneStepZ;

    ctx.save();
    for (let wz = dStartZ; wz <= dEndZ; wz += duneStepZ) {
      for (let wx = dStartX; wx <= dEndX; wx += duneStepX) {
        const hv = hash2D(wx / duneStepX, wz / duneStepZ);
        const p = project(wx + (hv - 0.5) * 60, wz, 0);
        if (p.sy < horizonY + 3 || p.sy > h + 40) continue;

        const rx = (52 + hv * 44) * p.scale;
        const rz = (14 + hv * 12) * p.scale;

        ctx.fillStyle = hv > 0.5 ? "rgba(255, 241, 204, 0.22)" : "rgba(154, 103, 38, 0.16)";
        ctx.beginPath();
        ctx.ellipse(p.sx, p.sy, rx, rz, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // ۴. رودخانه آبی در دل کویر + نوار باریک سبزه فقط در کنار رود
    ctx.save();
    const rStep = 28;
    const rStart = Math.floor(minWx / rStep) * rStep;
    const rEnd = Math.ceil(maxWx / rStep) * rStep;

    // رسم قطعات پرسپکتیو رودخانه و حاشیه سبز باریک کنار آن
    for (let wx = rStart; wx < rEnd; wx += rStep) {
      const wx2 = wx + rStep;
      const wz1 = riverCenterZ(wx);
      const wz2 = riverCenterZ(wx2);

      const p1 = project(wx, wz1, 0);
      const p2 = project(wx2, wz2, 0);
      if ((p1.sy < horizonY && p2.sy < horizonY) || (p1.sy > h + 60 && p2.sy > h + 60)) continue;

      const avgScale = (p1.scale + p2.scale) * 0.5;
      const riverW = 54 * avgScale;
      const greenBankW = riverW + 28 * avgScale; // فقط یک نوار باریک سبز کنار رود

      // نوار باریک سبزه و پوشش گیاهی حاشیه رود
      ctx.strokeStyle = "#5c8a3c";
      ctx.lineWidth = greenBankW;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p1.sx, p1.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.stroke();

      // حاشیه شنی مرطوب
      ctx.strokeStyle = "#9c7c4c";
      ctx.lineWidth = riverW + 8 * avgScale;
      ctx.beginPath();
      ctx.moveTo(p1.sx, p1.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.stroke();

      // آب رودخانه
      ctx.strokeStyle = "#1d7a96";
      ctx.lineWidth = riverW;
      ctx.beginPath();
      ctx.moveTo(p1.sx, p1.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.stroke();

      // خط جریان آب
      ctx.strokeStyle = "rgba(186, 230, 253, 0.42)";
      ctx.lineWidth = Math.max(1, 3.2 * avgScale);
      ctx.beginPath();
      ctx.moveTo(p1.sx, p1.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.stroke();
    }
    ctx.restore();

    // ۵. بوته‌های سبز کوچک فقط در حاشیه نزدیک رودخانه + سنگ‌های کویری پراکنده
    const propStep = 120;
    const pStartX = Math.floor(minWx / propStep) * propStep;
    const pEndX = Math.ceil(maxWx / propStep) * propStep;
    const pStartZ = Math.floor(minWz / propStep) * propStep;
    const pEndZ = Math.ceil(maxWz / propStep) * propStep;

    for (let wz = pStartZ; wz <= pEndZ; wz += propStep) {
      for (let wx = pStartX; wx <= pEndX; wx += propStep) {
        const h1 = hash2D(wx / propStep, wz / propStep);
        const h2 = hash2D(wx / propStep + 17, wz / propStep + 43);
        const px = wx + (h1 - 0.5) * 85;
        const pz = wz + (h2 - 0.5) * 85;
        const distRiver = Math.abs(pz - riverCenterZ(px));

        // وسط آب رودخانه نباشد
        if (distRiver < 34) continue;

        const pt = project(px, pz, 0);
        if (pt.sy < horizonY + 4 || pt.sy > h + 30) continue;

        const r = (5.5 + h1 * 6) * pt.scale;

        // سایه روی شن کویر
        ctx.fillStyle = "rgba(92, 58, 18, 0.35)";
        ctx.beginPath();
        ctx.ellipse(pt.sx + 4 * pt.scale, pt.sy + 2 * pt.scale, r * 1.25, r * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();

        if (distRiver < 72) {
          // فقط کنار رود: بوته و نیزار سبز
          ctx.fillStyle = "#4d7c2b";
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy - r * 0.4, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#7cb342";
          ctx.beginPath();
          ctx.arc(pt.sx - r * 0.25, pt.sy - r * 0.65, r * 0.52, 0, Math.PI * 2);
          ctx.fill();
        } else if (h2 > 0.62) {
          // در دشت کویری: سنگ‌های اخرایی و خاکی
          ctx.fillStyle = "#8c6943";
          ctx.beginPath();
          ctx.arc(pt.sx, pt.sy - r * 0.3, r * 0.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#b89265";
          ctx.beginPath();
          ctx.arc(pt.sx - r * 0.22, pt.sy - r * 0.48, r * 0.42, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // ۶. مرتب‌سازی خرابه‌ها بر اساس عمق (Z) برای رسم سه‌بعدی درست از دور به نزدیک
    const sortedRuins = [...RUINS].sort((a, b) => a.z - b.z);

    sortedRuins.forEach(ruin => {
      const base = project(ruin.x, ruin.z, 0);
      if (base.sy < horizonY - 10 || base.sy > h + 140) return;

      const s = base.scale;
      const rw = ruin.w * s;
      const rh = ruin.h * s;
      const sideDepth = ruin.d * 0.34 * s;
      const isSel = selectedRuinId === ruin.id;

      ctx.save();

      // الف) سایه سه‌بعدی کشیده روی شن‌های کویر
      ctx.fillStyle = "rgba(84, 52, 16, 0.44)";
      ctx.beginPath();
      ctx.ellipse(base.sx + rw * 0.14, base.sy + 4 * s, rw * 0.68, sideDepth * 0.72, 0.06, 0, Math.PI * 2);
      ctx.fill();

      // ب) توده‌های گل ریخته‌شده روی زمین در پای دیوار خرابه
      ruin.mudPiles.forEach(mp => {
        const mpProj = project(ruin.x + mp.dx, ruin.z + mp.dz, 0);
        const mrx = mp.rx * mpProj.scale;
        const mry = mp.rz * mpProj.scale * 0.65;

        ctx.fillStyle = "#9c6b3b";
        ctx.beginPath();
        ctx.ellipse(mpProj.sx, mpProj.sy, mrx, mry, 0.08, 0, Math.PI * 2);
        ctx.fill();

        if (s >= 0.75) {
          ctx.fillStyle = "#bd8852";
          ctx.beginPath();
          ctx.ellipse(mpProj.sx - 2 * s, mpProj.sy - 1.5 * s, mrx * 0.66, mry * 0.58, 0, 0, Math.PI * 2);
          ctx.fill();

          // ترک‌های گل خشک‌شده هنگام زوم
          ctx.strokeStyle = "#5c3b1c";
          ctx.lineWidth = Math.max(0.9, 1.2 * s);
          ctx.beginPath();
          ctx.moveTo(mpProj.sx - mrx * 0.45, mpProj.sy);
          ctx.lineTo(mpProj.sx + mrx * 0.35, mpProj.sy + mry * 0.25);
          ctx.stroke();
        }
      });

      // ج) بدنه سه‌بعدی ساختمان خشتی با ارتفاع عمودی و بخش فروریخته
      const leftX = base.sx - rw * 0.5;
      const rightX = base.sx + rw * 0.5;
      const groundY = base.sy;
      const topY = groundY - rh;

      // نمای جلویی دیوار خشتی (با لبه شکسته و نامرتب در سمت فروریخته)
      ctx.beginPath();
      if (ruin.damageSide === "right") {
        ctx.moveTo(leftX, groundY);
        ctx.lineTo(leftX, topY);
        ctx.lineTo(leftX + rw * 0.42, topY);
        ctx.lineTo(leftX + rw * 0.56, topY + rh * 0.38);
        ctx.lineTo(leftX + rw * 0.76, topY + rh * 0.52);
        ctx.lineTo(rightX, topY + rh * 0.72);
        ctx.lineTo(rightX, groundY);
      } else {
        ctx.moveTo(leftX, groundY);
        ctx.lineTo(leftX, topY + rh * 0.68);
        ctx.lineTo(leftX + rw * 0.28, topY + rh * 0.46);
        ctx.lineTo(leftX + rw * 0.48, topY + rh * 0.32);
        ctx.lineTo(leftX + rw * 0.62, topY);
        ctx.lineTo(rightX, topY);
        ctx.lineTo(rightX, groundY);
      }
      ctx.closePath();

      const wallGrad = ctx.createLinearGradient(0, topY, 0, groundY);
      wallGrad.addColorStop(0, "#c8965a");
      wallGrad.addColorStop(1, "#9a6b38");
      ctx.fillStyle = wallGrad;
      ctx.fill();
      ctx.strokeStyle = isSel ? "#fff6c4" : "#5e3d1c";
      ctx.lineWidth = isSel ? 2.4 : 1.4;
      ctx.stroke();

      // دیواره کناری سه‌بعدی (برای عمق پرسپکتیو)
      ctx.beginPath();
      ctx.moveTo(rightX, groundY);
      ctx.lineTo(rightX + sideDepth, groundY - sideDepth * 0.45);
      const rightTopY = ruin.damageSide === "right" ? topY + rh * 0.72 : topY;
      ctx.lineTo(rightX + sideDepth, rightTopY - sideDepth * 0.45);
      ctx.lineTo(rightX, rightTopY);
      ctx.closePath();
      ctx.fillStyle = "#7a5127";
      ctx.fill();
      ctx.stroke();

      // بخش داخلی و سایه‌دارِ فضای فروریخته
      ctx.fillStyle = "#4d3116";
      ctx.beginPath();
      ctx.ellipse(base.sx + (ruin.damageSide === "right" ? rw * 0.22 : -rw * 0.22), groundY - 3 * s, rw * 0.24, 7 * s, 0, 0, Math.PI * 2);
      ctx.fill();

      // د) تکه‌های خشت چیده‌شده روی دیوار (در زوم بالاتر کاملاً برجسته و دقیق)
      ruin.bricks.forEach(b => {
        const bx = base.sx + b.rx * rw;
        const by = topY + b.ry * rh;
        const bw = 15 * s;
        const bh = 7.5 * s;

        ctx.fillStyle = "#dfb074";
        ctx.fillRect(bx - bw * 0.5, by - bh * 0.5, bw, bh);
        if (s >= 0.65) {
          ctx.strokeStyle = "#5c3a18";
          ctx.lineWidth = Math.max(0.8, 1.1 * s);
          ctx.strokeRect(bx - bw * 0.5, by - bh * 0.5, bw, bh);
        }
      });

      // هـ) خشت‌های جداشده و افتاده روی گل در پای خرابه
      ruin.fallenBricks.forEach(fb => {
        const fp = project(ruin.x + fb.dx, ruin.z + fb.dz, 0);
        const bw = 14 * fp.scale;
        const bh = 7 * fp.scale;
        ctx.save();
        ctx.translate(fp.sx, fp.sy);
        ctx.rotate(fb.ang);
        ctx.fillStyle = "rgba(60, 36, 12, 0.45)";
        ctx.fillRect(-bw * 0.5 + 1.5 * fp.scale, -bh * 0.5 + 1.5 * fp.scale, bw, bh);
        ctx.fillStyle = "#d49f61";
        ctx.fillRect(-bw * 0.5, -bh * 0.5, bw, bh);
        if (fp.scale >= 0.7) {
          ctx.strokeStyle = "#4d2f12";
          ctx.lineWidth = 1;
          ctx.strokeRect(-bw * 0.5, -bh * 0.5, bw, bh);
        }
        ctx.restore();
      });

      // برچسب زیر خرابه
      if (s >= 0.45) {
        ctx.fillStyle = isSel ? "#fff6c4" : "#291a0a";
        ctx.font = `800 ${Math.max(10, Math.round(11.5 * Math.min(1.35, s)))}px Vazirmatn, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText("🏚️ خرابه خشتی", base.sx, groundY + 16 * s);
      }

      ctx.restore();
    });

    // ۷. ابرهای گذار هنگام ورود
    drawClouds(dt);
  }

  function showRuinInfo(ruin) {
    const card = document.getElementById("village-ruin-card");
    if (!card) return;
    document.getElementById("ruin-card-title").textContent = `🏚️ ${ruin.title}`;
    document.getElementById("ruin-card-desc").textContent = ruin.note;
    card.classList.remove("hidden");
  }

  function hideRuinInfo() {
    selectedRuinId = null;
    const card = document.getElementById("village-ruin-card");
    if (card) card.classList.add("hidden");
  }

  let lastNow = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastNow) * 0.001);
    lastNow = now;
    drawScene(now * 0.001, dt);
    animId = requestAnimationFrame(loop);
  }

  function bindCanvasControls() {
    canvas.addEventListener("mousedown", e => {
      isDragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
    });
    window.addEventListener("mousemove", e => {
      if (!isDragging) return;
      camX -= (e.clientX - dragStartX) / Math.max(0.35, zoom);
      camZ -= (e.clientY - dragStartY) / Math.max(0.35, zoom * 0.7);
      camZ = Math.max(-220, Math.min(950, camZ));
      dragStartX = e.clientX;
      dragStartY = e.clientY;
    });
    window.addEventListener("mouseup", () => { isDragging = false; });

    canvas.addEventListener("click", e => {
      if (cloudActive) return;
      const [wx, wz] = screenToGround(e.clientX, e.clientY);
      const hit = RUINS.find(r =>
        Math.abs(wx - r.x) <= r.w * 0.7 &&
        Math.abs(wz - r.z) <= r.d * 0.85
      );
      if (hit) {
        selectedRuinId = hit.id;
        if (api && api.playChime) api.playChime(587.33, 0.1);
        showRuinInfo(hit);
      } else {
        hideRuinInfo();
      }
    });

    canvas.addEventListener("wheel", e => {
      e.preventDefault();
      zoom = Math.max(0.22, Math.min(3.6, zoom + (e.deltaY < 0 ? 0.14 : -0.14)));
    }, { passive: false });

    canvas.addEventListener("touchstart", e => {
      if (e.touches.length === 1) {
        isDragging = true;
        dragStartX = e.touches[0].clientX;
        dragStartY = e.touches[0].clientY;
      } else if (e.touches.length === 2) {
        isDragging = false;
        pinchStartDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        pinchStartZoom = zoom;
      }
    }, { passive: true });

    canvas.addEventListener("touchmove", e => {
      if (e.touches.length === 1 && isDragging) {
        camX -= (e.touches[0].clientX - dragStartX) / Math.max(0.35, zoom);
        camZ -= (e.touches[0].clientY - dragStartY) / Math.max(0.35, zoom * 0.7);
        camZ = Math.max(-220, Math.min(950, camZ));
        dragStartX = e.touches[0].clientX;
        dragStartY = e.touches[0].clientY;
      } else if (e.touches.length === 2 && pinchStartDist > 0) {
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        zoom = Math.max(0.22, Math.min(3.6, pinchStartZoom * (dist / pinchStartDist)));
      }
    }, { passive: true });

    canvas.addEventListener("touchend", () => { isDragging = false; pinchStartDist = 0; });

    document.getElementById("btn-village-center").addEventListener("click", () => {
      camX = 0; camZ = 180; zoom = 0.72;
      hideRuinInfo();
      if (api && api.playChime) api.playChime(523.25, 0.1);
    });
    document.getElementById("btn-village-zoom-in").addEventListener("click", () => {
      zoom = Math.min(3.6, zoom * 1.32);
      if (api && api.playChime) api.playChime(622, 0.08);
    });
    document.getElementById("btn-village-zoom-out").addEventListener("click", () => {
      zoom = Math.max(0.22, zoom / 1.32);
      if (api && api.playChime) api.playChime(440, 0.08);
    });
    document.getElementById("btn-village-back").addEventListener("click", () => {
      if (api && api.playChime) api.playChime(440, 0.09);
      close();
      if (api && api.onBackToWorld) api.onBackToWorld();
    });
    document.getElementById("btn-close-ruin-card").addEventListener("click", hideRuinInfo);
  }

  function close() {
    if (animId) cancelAnimationFrame(animId);
    animId = null;
    cloudActive = false;
    hideRuinInfo();
    const stage = document.getElementById("stage-village");
    if (stage) stage.classList.add("hidden");
  }

  return {
    init(callbacks) {
      api = callbacks;
      canvas = document.getElementById("village-canvas");
      if (!canvas) return;
      ctx = canvas.getContext("2d");
      window.addEventListener("resize", resizeCanvas);
      bindCanvasControls();
    },
    open(data) {
      playerData = data || {};
      const stage = document.getElementById("stage-village");
      if (!stage) return;
      stage.classList.remove("hidden");
      resizeCanvas();
      camX = 0; camZ = 180; zoom = 0.72;
      lastNow = performance.now();
      initClouds();
      document.getElementById("village-hud-title").textContent =
        `${playerData.abadiName || "آبادی"} • ${playerData.city || ""}`;
      if (animId) cancelAnimationFrame(animId);
      animId = requestAnimationFrame(loop);
    },
    close
  };
})();
