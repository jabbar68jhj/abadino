/* =========================================================
   آبادینو | موتور زمین بی‌نهایت، طبیعت و خرابه‌های آبادی (village.js)
   ========================================================= */

window.ABADINO_VILLAGE = (() => {
  let api = null;
  let playerData = null;
  let canvas = null;
  let ctx = null;
  let animId = null;

  // مختصات دوربین در زمین بی‌نهایت (px)
  let camX = 0;
  let camY = 0;
  let zoom = 1;
  let isDragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let pinchStartDist = 0;
  let pinchStartZoom = 1;
  let selectedRuinId = null;

  // خرابه‌های قدیمی به جا مانده از آبادی پیشین (مختصات جهانی حول مرکز 0,0)
  const RUINS = [
    { id: "ruin_qanat", title: "دهانه فروریخته قنات کهن", note: "سنگ‌چین‌های قدیمی پیداست؛ رگه‌های آب هنوز در عمق جریان دارند.", x: -165, y: 20, w: 66, h: 42, kind: "qanat" },
    { id: "ruin_granary", title: "دیواره‌های انبار سوخته", note: "خشت‌های خام و ستون‌های نیمه‌کاره از روزگار رونق پیشین.", x: 145, y: -35, w: 78, h: 50, kind: "granary" },
    { id: "ruin_mill", title: "خرابه آسیاب کنار رود", note: "چرخ سنگ‌تراشی شکسته در حاشیه جریان آب.", x: -60, y: 125, w: 72, h: 46, kind: "mill" },
    { id: "ruin_caravanserai", title: "طاق فرو ریخته کاروان‌سرا", note: "جای پای کاروان‌های قدیمی هنوز روی خاک مانده است.", x: 185, y: 95, w: 86, h: 54, kind: "caravan" }
  ];

  // تولید شبه‌تصادفی قطعی برای سنگ‌ها، بوته‌ها و درختچه‌های پراکنده در زمین بی‌نهایت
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

  // معادله مسیر رودخانه در مختصات جهانی (wy بر حسب wx)
  function riverCenterY(wx) {
    return 65 + Math.sin(wx * 0.0045) * 85 + Math.cos(wx * 0.0018) * 45;
  }

  function drawInfiniteTerrain(time) {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // ۱. زمینه دشت و کوهپایه با عمق سه‌بعدی
    const groundGrad = ctx.createLinearGradient(0, 0, 0, h);
    groundGrad.addColorStop(0, "#1d2923");
    groundGrad.addColorStop(0.26, "#28362a");
    groundGrad.addColorStop(0.68, "#2c2820");
    groundGrad.addColorStop(1, "#171511");
    ctx.fillStyle = groundGrad;
    ctx.fillRect(0, 0, w, h);

    // ۲. نوار کوهستان و کوهپایه در افق شمالی زمین (حرکت پارالاکس ملایم)
    const [topLeftWx, topLeftWy] = screenToWorld(0, 0);
    const [botRightWx, botRightWy] = screenToWorld(w, h);

    ctx.save();
    for (let layer = 0; layer < 2; layer++) {
      const baseWy = layer === 0 ? -360 : -260;
      const amp = layer === 0 ? 75 : 52;
      ctx.beginPath();
      const step = 45;
      const startX = Math.floor(topLeftWx / step) * step - step;
      const endX = Math.ceil(botRightWx / step) * step + step;
      for (let wx = startX; wx <= endX; wx += step) {
        const ridge =
          Math.sin(wx * 0.004 + layer * 1.7) * amp +
          Math.cos(wx * 0.011 - layer) * (amp * 0.42);
        const [sx, sy] = worldToScreen(wx, baseWy + ridge);
        if (wx === startX) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.lineTo(w + 60, h + 60);
      ctx.lineTo(-60, h + 60);
      ctx.closePath();

      const mGrad = ctx.createLinearGradient(0, 0, 0, h * 0.65);
      if (layer === 0) {
        mGrad.addColorStop(0, "#334155");
        mGrad.addColorStop(1, "#1e293b");
      } else {
        mGrad.addColorStop(0, "#3f4d36");
        mGrad.addColorStop(1, "#273222");
      }
      ctx.fillStyle = mGrad;
      ctx.globalAlpha = layer === 0 ? 0.52 : 0.68;
      ctx.fill();
    }
    ctx.restore();

    // ۳. رودخانه جاری در زمین با سایه بستر و موج‌های متحرک
    ctx.save();
    const riverStep = 24;
    const rStart = Math.floor(topLeftWx / riverStep) * riverStep - riverStep;
    const rEnd = Math.ceil(botRightWx / riverStep) * riverStep + riverStep;
    const riverWidth = 54 * zoom;

    // حاشیه مرطوب و سنگی کنار رود
    ctx.beginPath();
    for (let wx = rStart; wx <= rEnd; wx += riverStep) {
      const [sx, sy] = worldToScreen(wx, riverCenterY(wx));
      if (wx === rStart) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(15, 23, 42, 0.55)";
    ctx.lineWidth = riverWidth + 14 * zoom;
    ctx.stroke();

    // بدنه آب رودخانه
    ctx.strokeStyle = "#1d6f8a";
    ctx.lineWidth = riverWidth;
    ctx.stroke();

    // درخشش و جریان آب
    ctx.strokeStyle = "rgba(94, 234, 212, 0.36)";
    ctx.lineWidth = Math.max(2, 10 * zoom);
    ctx.setLineDash([22 * zoom, 18 * zoom]);
    ctx.lineDashOffset = -time * 28 * zoom;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // ۴. سنگ‌ها و بوته‌های پراکنده در زمین بی‌نهایت (چانک‌بندی)
    const chunkSize = 180;
    const cMinX = Math.floor(topLeftWx / chunkSize);
    const cMaxX = Math.floor(botRightWx / chunkSize);
    const cMinY = Math.floor(topLeftWy / chunkSize);
    const cMaxY = Math.floor(botRightWy / chunkSize);

    for (let cy = cMinY; cy <= cMaxY; cy++) {
      for (let cx = cMinX; cx <= cMaxX; cx++) {
        const h1 = hash2D(cx, cy);
        const h2 = hash2D(cx + 19, cy + 73);
        const wx = (cx + 0.2 + h1 * 0.6) * chunkSize;
        const wy = (cy + 0.2 + h2 * 0.6) * chunkSize;

        // روی رودخانه قرار نگیرد
        if (Math.abs(wy - riverCenterY(wx)) < 45) continue;

        const [sx, sy] = worldToScreen(wx, wy);
        const r = (5 + h1 * 7) * zoom;

        // سایه سه‌بعدی
        ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
        ctx.beginPath();
        ctx.ellipse(sx + 3 * zoom, sy + 4 * zoom, r * 1.15, r * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();

        if (h2 > 0.55) {
          // سنگ کوهپایه‌ای با هایلایت بالایی
          ctx.fillStyle = "#57534e";
          ctx.beginPath();
          ctx.arc(sx, sy, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#a8a29e";
          ctx.beginPath();
          ctx.arc(sx - r * 0.22, sy - r * 0.22, r * 0.45, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // بوته خشک/دشتی
          ctx.fillStyle = "#3f6212";
          ctx.beginPath();
          ctx.arc(sx, sy, r * 0.95, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // ۵. خرابه‌های قدیمیِ باقی‌مانده از آبادی پیشین (سه‌بعدی با سایه و لبه‌های شکسته)
    RUINS.forEach(ruin => {
      const [sx, sy] = worldToScreen(ruin.x, ruin.y);
      const rw = ruin.w * zoom;
      const rh = ruin.h * zoom;
      const isSel = selectedRuinId === ruin.id;

      ctx.save();
      // سایه روی زمین
      ctx.fillStyle = "rgba(0, 0, 0, 0.48)";
      ctx.fillRect(sx - rw * 0.5 + 6 * zoom, sy - rh * 0.5 + 8 * zoom, rw, rh);

      // بدنه خشت و سنگ فرسوده
      ctx.fillStyle = isSel ? "#4a3b28" : "#3a3126";
      ctx.strokeStyle = isSel ? "#f5b942" : "rgba(214, 195, 165, 0.35)";
      ctx.lineWidth = isSel ? 2.5 : 1.5;
      ctx.fillRect(sx - rw * 0.5, sy - rh * 0.5, rw, rh);
      ctx.strokeRect(sx - rw * 0.5, sy - rh * 0.5, rw, rh);

      // لبه بالایی روشن‌تر برای حس حجم سه‌بعدی
      ctx.fillStyle = "rgba(255, 246, 196, 0.14)";
      ctx.fillRect(sx - rw * 0.5 + 2, sy - rh * 0.5 + 2, rw - 4, 6 * zoom);

      // ترک‌ها و فروریختگی دیوار
      ctx.strokeStyle = "#17130e";
      ctx.lineWidth = 2 * zoom;
      ctx.beginPath();
      ctx.moveTo(sx - rw * 0.2, sy - rh * 0.5);
      ctx.lineTo(sx - rw * 0.05, sy + rh * 0.1);
      ctx.lineTo(sx + rw * 0.15, sy + rh * 0.35);
      ctx.stroke();

      // برچسب کوچک زیر خرابه
      ctx.fillStyle = isSel ? "#fff6c4" : "#d6d3d1";
      ctx.font = `700 ${Math.max(10, Math.round(11 * zoom))}px Vazirmatn, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("🏚️ خرابه قدیمی", sx, sy + rh * 0.5 + 15 * zoom);
      ctx.restore();
    });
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

  function loop(now) {
    drawInfiniteTerrain(now * 0.001);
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
      zoom = Math.max(0.6, Math.min(2.2, zoom + (e.deltaY < 0 ? 0.12 : -0.12)));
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
        zoom = Math.max(0.6, Math.min(2.2, pinchStartZoom * (dist / pinchStartDist)));
      }
    }, { passive: true });

    canvas.addEventListener("touchend", () => { isDragging = false; pinchStartDist = 0; });

    document.getElementById("btn-village-center").addEventListener("click", () => {
      camX = 0; camY = 0; zoom = 1;
      hideRuinInfo();
      if (api && api.playChime) api.playChime(523.25, 0.1);
    });
    document.getElementById("btn-village-zoom-in").addEventListener("click", () => {
      zoom = Math.min(2.2, zoom + 0.2);
      if (api && api.playChime) api.playChime(622, 0.08);
    });
    document.getElementById("btn-village-zoom-out").addEventListener("click", () => {
      zoom = Math.max(0.6, zoom - 0.2);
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
      camX = 0; camY = 0; zoom = 1;
      document.getElementById("village-hud-title").textContent =
        `${playerData.abadiName || "آبادی"} • ${playerData.city || ""}`;
      if (animId) cancelAnimationFrame(animId);
      animId = requestAnimationFrame(loop);
    },
    close
  };
})();
