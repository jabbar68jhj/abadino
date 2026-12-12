/* =========================================================
   آبادینو | موتور سه‌بعدی واقع‌گرایانه زمین بی‌نهایت و خرابه‌های خشتی (village.js)
   گذر ابرهای سینمایی، زوم عمیق تا سطح خشت و گل، کوه و کوهپایه و دشت و رود
   ========================================================= */

window.ABADINO_VILLAGE = (() => {
  let api = null;
  let playerData = null;
  let canvas = null;
  let ctx = null;
  let animId = null;

  // دوربین و زوم عمیق (از 0.28 دورنما تا 4.2 نمای نزدیک خشت و گل)
  let camX = 0;
  let camY = 35;
  let zoom = 1.05;
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let pinchStartDist = 0;
  let pinchStartZoom = 1;
  let selectedRuinId = null;

  // وضعیت انیمیشن گذار ابرها هنگام ورود
  let cloudActive = false;
  let cloudPhase = "in"; // "in" -> "out" -> done
  let cloudProgress = 0; // 0 تا 1
  let cloudPuffs = [];

  // خرابه‌های واقعیِ خشتی و گلی با خشت‌های مشخص و توده‌های گل ریخته‌شده
  const RUINS = [
    {
      id: "ruin_qanat_tower",
      title: "برج و دهانه خشتی قنات کهن",
      note: "دیواره‌های خشتی در اثر فرسایش ترک خورده و توده‌های گل و خاک در پای پی ریخته‌اند؛ چاه قنات در مرکز نیمه‌مسدود است.",
      x: -170, y: -15, w: 92, h: 64,
      bricks: [
        { dx: -32, dy: -22, bw: 13, bh: 7, tilt: -0.06 },
        { dx: -17, dy: -24, bw: 13, bh: 7, tilt: 0.04 },
        { dx: 18, dy: -21, bw: 13, bh: 7, tilt: 0.08 },
        { dx: -36, dy: -6, bw: 13, bh: 7, tilt: -0.12 },
        { dx: 24, dy: -4, bw: 13, bh: 7, tilt: 0.1 },
        { dx: -22, dy: 14, bw: 12, bh: 7, tilt: 0.18 },
        { dx: 12, dy: 18, bw: 13, bh: 7, tilt: -0.09 }
      ],
      mudPiles: [
        { dx: -26, dy: 24, rx: 22, ry: 10 },
        { dx: 22, dy: 22, rx: 26, ry: 11 },
        { dx: -38, dy: 8, rx: 14, ry: 16 }
      ]
    },
    {
      id: "ruin_mud_granary",
      title: "انبار غله خشتی و گلی فروریخته",
      note: "سقف و طاق گلی فرو ریخته است؛ ردیف‌های خشت خام در بخش سالم‌تر دیوار دیده می‌شوند و گلِ نرم دور تا دورش را گرفته.",
      x: 155, y: -45, w: 108, h: 72,
      bricks: [
        { dx: -40, dy: -26, bw: 14, bh: 7, tilt: 0.03 },
        { dx: -24, dy: -26, bw: 14, bh: 7, tilt: -0.02 },
        { dx: -8, dy: -25, bw: 14, bh: 7, tilt: 0.05 },
        { dx: 26, dy: -18, bw: 13, bh: 7, tilt: 0.16 },
        { dx: -42, dy: 4, bw: 14, bh: 7, tilt: -0.08 },
        { dx: 30, dy: 8, bw: 13, bh: 7, tilt: -0.14 },
        { dx: -14, dy: 22, bw: 14, bh: 7, tilt: 0.22 },
        { dx: 4, dy: 25, bw: 13, bh: 7, tilt: -0.11 }
      ],
      mudPiles: [
        { dx: -18, dy: 28, rx: 32, ry: 12 },
        { dx: 24, dy: 26, rx: 28, ry: 12 },
        { dx: 44, dy: -4, rx: 16, ry: 18 }
      ]
    },
    {
      id: "ruin_river_mill",
      title: "آسیاب گلی حاشیه رود",
      note: "دیوارهای گلی کنار جریان آب شسته و فرسوده شده‌اند؛ تکه‌های خشت و گلِ خیس در حاشیه غربی تلنبار شده‌اند.",
      x: -75, y: 145, w: 98, h: 66,
      bricks: [
        { dx: -34, dy: -20, bw: 13, bh: 7, tilt: -0.07 },
        { dx: -19, dy: -21, bw: 13, bh: 7, tilt: 0.02 },
        { dx: 16, dy: -16, bw: 13, bh: 7, tilt: 0.19 },
        { dx: -35, dy: 6, bw: 13, bh: 7, tilt: 0.11 },
        { dx: 22, dy: 14, bw: 13, bh: 7, tilt: -0.16 }
      ],
      mudPiles: [
        { dx: -30, dy: 22, rx: 24, ry: 11 },
        { dx: 15, dy: 25, rx: 25, ry: 10 }
      ]
    },
    {
      id: "ruin_caravan_gate",
      title: "دروازه و باروی خشتی کاروان‌سرا",
      note: "بقایای یک باروی قدیمی با خشت‌های آفتاب‌خشک و توده‌های گلِ فروریخته از طاقِ شکسته.",
      x: 185, y: 110, w: 114, h: 74,
      bricks: [
        { dx: -44, dy: -25, bw: 14, bh: 7, tilt: 0.04 },
        { dx: -28, dy: -25, bw: 14, bh: 7, tilt: -0.03 },
        { dx: 18, dy: -22, bw: 14, bh: 7, tilt: 0.14 },
        { dx: 34, dy: -16, bw: 13, bh: 7, tilt: 0.24 },
        { dx: -44, dy: 2, bw: 14, bh: 7, tilt: -0.06 },
        { dx: -10, dy: 20, bw: 14, bh: 7, tilt: 0.15 },
        { dx: 26, dy: 21, bw: 14, bh: 7, tilt: -0.12 }
      ],
      mudPiles: [
        { dx: -24, dy: 28, rx: 28, ry: 12 },
        { dx: 22, dy: 27, rx: 32, ry: 12 }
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

  function worldToScreen(wx, wy) {
    return [
      (wx - camX) * zoom + canvas.width * 0.5,
      (wy - camY) * zoom + canvas.height * 0.5
    ];
  }

  function screenToWorld(sx, sy) {
    return [
      (sx - canvas.width * 0.5) / zoom + camX,
      (sy - canvas.height * 0.5) / zoom + camY
    ];
  }

  function riverCenterY(wx) {
    return 75 + Math.sin(wx * 0.0038) * 95 + Math.cos(wx * 0.0014) * 55;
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
          rad: 150 + Math.random() * 90,
          speed: 0.75 + Math.random() * 0.45,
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
        cy += (cy < h * 0.5 ? -offset * 0.45 : offset * 0.45);
        alpha = Math.min(0.98, ease * 1.15);
      } else {
        const ease = Math.pow(cloudProgress, 2.2);
        const spread = ease * diag * 0.82 * p.speed;
        cx += (cx < w * 0.5 ? -spread : spread);
        cy += (cy < h * 0.5 ? -spread * 0.35 : spread * 0.35);
        alpha = Math.max(0, 1 - ease * 1.05);
      }

      const r = p.rad * Math.max(w, h) / 620;
      const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
      if (p.shade > 0.5) {
        g.addColorStop(0, `rgba(248, 250, 252, ${alpha})`);
        g.addColorStop(0.55, `rgba(203, 213, 225, ${alpha * 0.85})`);
        g.addColorStop(1, "rgba(148, 163, 184, 0)");
      } else {
        g.addColorStop(0, `rgba(226, 232, 240, ${alpha * 0.95})`);
        g.addColorStop(0.6, `rgba(148, 163, 184, ${alpha * 0.72})`);
        g.addColorStop(1, "rgba(100, 116, 139, 0)");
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
    ctx.clearRect(0, 0, w, h);

    const [topLeftWx, topLeftWy] = screenToWorld(0, 0);
    const [botRightWx, botRightWy] = screenToWorld(w, h);

    // ۱. دشت واقعی با بافت خاک و علفزارهای سایه‌دار
    const groundGrad = ctx.createLinearGradient(0, 0, 0, h);
    groundGrad.addColorStop(0, "#243329");
    groundGrad.addColorStop(0.32, "#2f3d2b");
    groundGrad.addColorStop(0.72, "#352e22");
    groundGrad.addColorStop(1, "#1e1a14");
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, 0, w, h);

    // بافت دانه‌ای ظریف خاک و علف در زمین بی‌نهایت
    const grainStep = 48;
    const gStartX = Math.floor(topLeftWx / grainStep) * grainStep;
    const gEndX = Math.ceil(botRightWx / grainStep) * grainStep;
    const gStartY = Math.floor(topLeftWy / grainStep) * grainStep;
    const gEndY = Math.ceil(botRightWy / grainStep) * grainStep;

    ctx.save();
    for (let gy = gStartY; gy <= gEndY; gy += grainStep) {
      for (let gx = gStartX; gx <= gEndX; gx += grainStep) {
        const hv = hash2D(gx / grainStep, gy / grainStep);
        const [sx, sy] = worldToScreen(gx, gy);
        if (hv > 0.62) {
          ctx.fillStyle = "rgba(132, 169, 92, 0.14)";
          ctx.beginPath();
          ctx.ellipse(sx, sy, 14 * zoom, 7 * zoom, 0.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (hv < 0.25) {
          ctx.fillStyle = "rgba(120, 92, 58, 0.16)";
          ctx.beginPath();
          ctx.ellipse(sx, sy, 12 * zoom, 6 * zoom, -0.15, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();

    // ۲. کوهستان بلند و کوهپایه در افق شمالی (چندلایه با یال‌ها و سایه‌های کوهستانی)
    ctx.save();
    const mountainLayers = [
      { baseWy: -440, amp: 105, c1: "#475569", c2: "#1e293b", alpha: 0.72 },
      { baseWy: -335, amp: 78,  c1: "#576554", c2: "#293527", alpha: 0.82 },
      { baseWy: -245, amp: 52,  c1: "#4d5c3b", c2: "#28331e", alpha: 0.9 }
    ];

    mountainLayers.forEach((m, idx) => {
      ctx.beginPath();
      const step = 36;
      const startX = Math.floor(topLeftWx / step) * step - step;
      const endX = Math.ceil(botRightWx / step) * step + step;
      for (let wx = startX; wx <= endX; wx += step) {
        const peak =
          Math.sin(wx * 0.0032 + idx * 2.1) * m.amp +
          Math.cos(wx * 0.0085 - idx * 1.4) * (m.amp * 0.45) +
          Math.abs(Math.sin(wx * 0.017 + idx)) * (m.amp * 0.22);
        const [sx, sy] = worldToScreen(wx, m.baseWy - peak * 0.55);
        if (wx === startX) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.lineTo(w + 80, h + 80);
      ctx.lineTo(-80, h + 80);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, 0, 0, h * 0.55);
      grad.addColorStop(0, m.c1);
      grad.addColorStop(1, m.c2);
      ctx.fillStyle = grad;
      ctx.globalAlpha = m.alpha;
      ctx.fill();

      // خط‌الرأس روشن‌تر برای حجم کوهستان
      ctx.strokeStyle = "rgba(226, 232, 240, 0.16)";
      ctx.lineWidth = 1.5 * zoom;
      ctx.stroke();
    });
    ctx.restore();

    // ۳. رودخانه طبیعی با بستر شنی، آب عمیق و بازتاب نور خورشید
    ctx.save();
    const rStep = 20;
    const rStart = Math.floor(topLeftWx / rStep) * rStep - rStep;
    const rEnd = Math.ceil(botRightWx / rStep) * rStep + rStep;
    const rw = 58 * zoom;

    ctx.beginPath();
    for (let wx = rStart; wx <= rEnd; wx += rStep) {
      const [sx, sy] = worldToScreen(wx, riverCenterY(wx));
      if (wx === rStart) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // کرانه گلی و شنی
    ctx.strokeStyle = "rgba(146, 114, 76, 0.55)";
    ctx.lineWidth = rw + 18 * zoom;
    ctx.stroke();

    // بدنه آب رودخانه
    ctx.strokeStyle = "#1b6b85";
    ctx.lineWidth = rw;
    ctx.stroke();

    // جریان میانی عمیق‌تر
    ctx.strokeStyle = "#134e63";
    ctx.lineWidth = rw * 0.52;
    ctx.stroke();

    // موج‌های متحرک آب
    ctx.strokeStyle = "rgba(186, 230, 253, 0.34)";
    ctx.lineWidth = Math.max(1.5, 4 * zoom);
    ctx.setLineDash([26 * zoom, 22 * zoom]);
    ctx.lineDashOffset = -time * 32 * zoom;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // ۴. سنگ‌های کوهپایه‌ای و بوته‌های دشتی در چانک‌های بی‌نهایت
    const chunkSize = 150;
    const cMinX = Math.floor(topLeftWx / chunkSize);
    const cMaxX = Math.floor(botRightWx / chunkSize);
    const cMinY = Math.floor(topLeftWy / chunkSize);
    const cMaxY = Math.floor(botRightWy / chunkSize);

    for (let cy = cMinY; cy <= cMaxY; cy++) {
      for (let cx = cMinX; cx <= cMaxX; cx++) {
        const h1 = hash2D(cx, cy);
        const h2 = hash2D(cx + 31, cy + 59);
        const wx = (cx + 0.2 + h1 * 0.6) * chunkSize;
        const wy = (cy + 0.2 + h2 * 0.6) * chunkSize;

        if (Math.abs(wy - riverCenterY(wx)) < 48) continue;

        const [sx, sy] = worldToScreen(wx, wy);
        const r = (5 + h1 * 6.5) * zoom;

        ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
        ctx.beginPath();
        ctx.ellipse(sx + 4 * zoom, sy + 5 * zoom, r * 1.2, r * 0.58, 0, 0, Math.PI * 2);
        ctx.fill();

        if (h2 > 0.52) {
          ctx.fillStyle = "#64748b";
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#cbd5e1";
          ctx.beginPath();
          ctx.arc(sx - r * 0.25, sy - r * 0.25, r * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = "#4d7c0f";
          ctx.beginPath();
          ctx.arc(sx, sy, r * 0.9, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // ۵. خرابه‌های خشتی و گلی با جزئیات دقیق خشت و گل ریخته‌شده هنگام زوم
    RUINS.forEach(ruin => {
      const [sx, sy] = worldToScreen(ruin.x, ruin.y);
      const rw = ruin.w * zoom;
      const rh = ruin.h * zoom;
      const isSel = selectedRuinId === ruin.id;

      ctx.save();

      // سایه عمیق روی زمین
      ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
      ctx.beginPath();
      ctx.ellipse(sx + 6 * zoom, sy + rh * 0.35 + 6 * zoom, rw * 0.62, rh * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      // توده‌های گل ریخته‌شده روی زمین در اطراف خرابه
      ruin.mudPiles.forEach(mp => {
        const mx = sx + mp.dx * zoom;
        const my = sy + mp.dy * zoom;
        const mrx = mp.rx * zoom;
        const mry = mp.ry * zoom;

        ctx.fillStyle = "#5c4028";
        ctx.beginPath();
        ctx.ellipse(mx, my, mrx, mry, 0.12, 0, Math.PI * 2);
        ctx.fill();

        if (zoom >= 1.25) {
          // برجستگی و ترک سطح گل هنگام زوم نزدیک
          ctx.fillStyle = "#785536";
          ctx.beginPath();
          ctx.ellipse(mx - 2 * zoom, my - 2 * zoom, mrx * 0.68, mry * 0.62, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = "#3b2716";
          ctx.lineWidth = Math.max(1, 1.3 * zoom);
          ctx.beginPath();
          ctx.moveTo(mx - mrx * 0.4, my);
          ctx.lineTo(mx + mrx * 0.3, my + mry * 0.3);
          ctx.stroke();
        }
      });

      // بدنه اصلی دیوار خشتی و گلی فرسوده
      ctx.fillStyle = "#6e4c2e";
      ctx.strokeStyle = isSel ? "#f5b942" : "#3f2a18";
      ctx.lineWidth = isSel ? 2.6 : 1.8;
      ctx.beginPath();
      ctx.roundRect(sx - rw * 0.45, sy - rh * 0.42, rw * 0.9, rh * 0.78, 5 * zoom);
      ctx.fill();
      ctx.stroke();

      // بخش‌های فروریخته و نامرتب دیوار با رنگ گل تیره‌تر
      ctx.fillStyle = "#4b331e";
      ctx.beginPath();
      ctx.moveTo(sx - rw * 0.45, sy - rh * 0.42);
      ctx.lineTo(sx - rw * 0.12, sy - rh * 0.42);
      ctx.lineTo(sx - rw * 0.04, sy - rh * 0.05);
      ctx.lineTo(sx - rw * 0.45, sy + rh * 0.08);
      ctx.closePath();
      ctx.fill();

      // تکه‌های خشت چیده‌شده و ریخته‌شده (در زوم بالاتر کاملاً واضح و لبه‌دار)
      ruin.bricks.forEach(b => {
        const bx = sx + b.dx * zoom;
        const by = sy + b.dy * zoom;
        const bw = b.bw * zoom;
        const bh = b.bh * zoom;

        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(b.tilt);

        // سایه زیر خشت
        ctx.fillStyle = "rgba(20, 12, 6, 0.55)";
        ctx.fillRect(-bw * 0.5 + 1.2 * zoom, -bh * 0.5 + 1.5 * zoom, bw, bh);

        // بدنه خشت خام
        ctx.fillStyle = "#b8864b";
        ctx.fillRect(-bw * 0.5, -bh * 0.5, bw, bh);

        if (zoom >= 1.15) {
          // لبه بالایی روشن و مرز خشت برای دید دقیق هنگام زوم
          ctx.fillStyle = "#deb075";
          ctx.fillRect(-bw * 0.5, -bh * 0.5, bw, Math.max(1.2, bh * 0.32));
          ctx.strokeStyle = "#4a2e14";
          ctx.lineWidth = Math.max(0.8, 1.1 * zoom);
          ctx.strokeRect(-bw * 0.5, -bh * 0.5, bw, bh);
        }
        ctx.restore();
      });

      // برچسب کوچک خرابه
      if (zoom >= 0.65) {
        ctx.fillStyle = isSel ? "#fff6c4" : "#e7e5e4";
        ctx.font = `700 ${Math.max(10, Math.round(11 * Math.min(1.4, zoom)))}px Vazirmatn, sans-serif`;
        ctx.textAlign = "center";
        ctx.fillText("🏚️ خرابه قدیمی", sx, sy + rh * 0.52 + 14 * zoom);
      }

      ctx.restore();
    });

    // ۶. انیمیشن گذار ابرها هنگام ورود به آبادی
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
      camX -= (e.clientX - dragStartX) / zoom;
      camY -= (e.clientY - dragStartY) / zoom;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
    });
    window.addEventListener("mouseup", () => { isDragging = false; });

    canvas.addEventListener("click", e => {
      if (cloudActive) return;
      const [wx, wy] = screenToWorld(e.clientX, e.clientY);
      const hit = RUINS.find(r =>
        Math.abs(wx - r.x) <= r.w * 0.65 &&
        Math.abs(wy - r.y) <= r.h * 0.65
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
      zoom = Math.max(0.28, Math.min(4.2, zoom + (e.deltaY < 0 ? 0.18 : -0.18)));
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
        camX -= (e.touches[0].clientX - dragStartX) / zoom;
        camY -= (e.touches[0].clientY - dragStartY) / zoom;
        dragStartX = e.touches[0].clientX;
        dragStartY = e.touches[0].clientY;
      } else if (e.touches.length === 2 && pinchStartDist > 0) {
        const dist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        zoom = Math.max(0.28, Math.min(4.2, pinchStartZoom * (dist / pinchStartDist)));
      }
    }, { passive: true });

    canvas.addEventListener("touchend", () => { isDragging = false; pinchStartDist = 0; });

    document.getElementById("btn-village-center").addEventListener("click", () => {
      camX = 0; camY = 35; zoom = 1.05;
      hideRuinInfo();
      if (api && api.playChime) api.playChime(523.25, 0.1);
    });
    document.getElementById("btn-village-zoom-in").addEventListener("click", () => {
      zoom = Math.min(4.2, zoom * 1.35);
      if (api && api.playChime) api.playChime(622, 0.08);
    });
    document.getElementById("btn-village-zoom-out").addEventListener("click", () => {
      zoom = Math.max(0.28, zoom / 1.35);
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
      camX = 0; camY = 35; zoom = 1.05;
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
