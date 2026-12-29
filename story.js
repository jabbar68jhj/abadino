/* =========================================================
   آبادینو | موتور پس‌زمینه زنده و انیمیشن ۶ پرده داستان (story.js)
   ========================================================= */

window.ABADINO_VISUALS = (() => {
  const STORY_TEXTS = [
    "یکی بود، یکی نبود... زیر همین آسمونِ پُرستاره، یه سرزمینِ خاموش بود و یه پیرمرد که هنوز بوی نونِ تازه و صدای کاروان‌هاش رو یادش مونده.",
    "من حاج کریم‌ام؛ ریش‌سفیدِ قدیمیِ این دیار. سال‌ها اینجا پر از برکت بود؛ باغ‌های پُربار، بازارچه‌های شلوغ و مردمی که دست‌به‌دستِ هم، آبادی رو سرپا نگه می‌داشتن.",
    "اما کم‌کم همه‌چیز عوض شد... هر کی فقط به فکرِ سودِ خودش افتاد. رفاقت و همکاری یادشون رفت و هر کدوم بیشتر از حقش از آب و خاکِ مشترک برداشت.",
    "زمین خسته شد، بازارها سوت‌وکور موندن و مردم یکی‌یکی کوچ کردن... تا اینکه از اون همه شکوه، فقط همین سکوت و دشتِ خالی موند.",
    "ولی گوش کن... هنوز توی دلِ این خاک، یه ریشه‌ی زنده نفس می‌کشه. این سرزمین هنوز منتظرِ یه کدخدای باهوش و باهمته.",
    "دستای من دیگه مثل قدیم توان نداره، اما تو جوونی. بسم‌الله بگو و خشتِ اول رو بذار... فقط یادت باشه: آبادی با تدبیر و انصاف زنده می‌مونه. خب، آماده‌ای؟ بریم آبادینو رو از نو بسازیم!"
  ];

  const STORY_WEIGHTS = STORY_TEXTS.map(t => t.length + 18);
  const TOTAL_WEIGHT = STORY_WEIGHTS.reduce((a, b) => a + b, 0);
  const STORY_THRESHOLDS = STORY_WEIGHTS.map((acc => w => (acc += w) / TOTAL_WEIGHT)(0));

  function formatMMSS(sec) {
    if (!isFinite(sec) || sec < 0) return "00:00";
    return `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
  }

  // ۱. موتور پس‌زمینه زنده (با شب و روز واقعی و گرافیک بالا/پایین)
  function initAmbientBackground(getSettings) {
    const canvas = document.getElementById("ambient-bg-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let w, h, stars = [], motes = [], lanterns = [];

    function resize() {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
      stars = Array.from({ length: 85 }, () => ({
        x: Math.random() * w,
        y: Math.random() * h * 0.6,
        r: Math.random() * 1.7 + 0.4,
        phase: Math.random() * Math.PI * 2,
        speed: Math.random() * 0.02 + 0.008
      }));
      motes = Array.from({ length: 46 }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: Math.random() * 2.1 + 0.6,
        vy: -(Math.random() * 0.35 + 0.12),
        vx: (Math.random() - 0.5) * 0.24,
        a: Math.random() * 0.58 + 0.22
      }));
      lanterns = [0.12, 0.26, 0.42, 0.58, 0.74, 0.88].map(p => ({
        x: w * p,
        y: h * (0.79 + Math.random() * 0.045),
        phase: Math.random() * Math.PI * 2
      }));
    }
    window.addEventListener("resize", resize);
    resize();

    function getSkyPalette(realDayNight) {
      if (!realDayNight) {
        return { top: "#090b10", mid: "#131823", low: "#1f2532", bot: "#0b0d11", starAlpha: 1, glow: "rgba(245, 185, 66, 0.2)" };
      }
      const hr = new Date().getHours();
      if (hr >= 6 && hr < 16) {
        return { top: "#1d3a5c", mid: "#396d8c", low: "#c9a679", bot: "#161920", starAlpha: 0.05, glow: "rgba(255, 236, 179, 0.34)" };
      }
      if (hr >= 16 && hr < 19) {
        return { top: "#1e1b2e", mid: "#6d28d9", low: "#d97706", bot: "#13161d", starAlpha: 0.42, glow: "rgba(251, 146, 60, 0.32)" };
      }
      return { top: "#07090e", mid: "#101622", low: "#19202c", bot: "#080a0f", starAlpha: 1, glow: "rgba(245, 185, 66, 0.22)" };
    }

    function draw(t) {
      const cfg = getSettings ? getSettings() : { realDayNight: false, highGraphics: true };
      const time = t * 0.001;
      const pal = getSkyPalette(cfg.realDayNight);

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, pal.top);
      sky.addColorStop(0.45, pal.mid);
      sky.addColorStop(0.76, pal.low);
      sky.addColorStop(1, pal.bot);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      const hg = ctx.createRadialGradient(w * 0.5, h * 0.74, 10, w * 0.5, h * 0.74, Math.max(w, h) * 0.68);
      hg.addColorStop(0, pal.glow);
      hg.addColorStop(0.45, "rgba(20, 184, 166, 0.09)");
      hg.addColorStop(1, "transparent");
      ctx.fillStyle = hg;
      ctx.fillRect(0, 0, w, h);

      if (pal.starAlpha > 0.08) {
        for (const s of stars) {
          const alpha = (0.3 + 0.7 * Math.abs(Math.sin(time * s.speed * 40 + s.phase))) * pal.starAlpha;
          ctx.fillStyle = `rgba(255, 248, 220, ${alpha})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.fillStyle = "#11141c";
      ctx.beginPath();
      ctx.moveTo(0, h * 0.76);
      ctx.quadraticCurveTo(w * 0.22, h * 0.59, w * 0.46, h * 0.72);
      ctx.quadraticCurveTo(w * 0.74, h * 0.57, w, h * 0.74);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      const baseY = h * 0.84;
      ctx.fillStyle = "#0a0c11";
      ctx.fillRect(0, baseY, w, h - baseY);

      const cx = w * 0.5;
      ctx.fillStyle = "rgba(20, 184, 166, 0.24)";
      ctx.beginPath();
      ctx.arc(cx, baseY - 22, 48, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = "#11303a";
      ctx.beginPath();
      ctx.arc(cx, baseY - 18, 40, Math.PI, 0);
      ctx.fill();
      ctx.strokeStyle = "rgba(245, 185, 66, 0.5)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = "#0d1017";
      ctx.fillRect(cx - 114, baseY - 50, 36, 50);
      ctx.fillRect(cx + 78, baseY - 58, 34, 58);
      ctx.fillRect(w * 0.11, baseY - 40, 54, 40);
      ctx.fillRect(w * 0.78, baseY - 44, 58, 44);

      if (cfg.highGraphics) {
        for (const l of lanterns) {
          const glow = 0.62 + 0.38 * Math.sin(time * 2.2 + l.phase);
          const rad = ctx.createRadialGradient(l.x, l.y, 1, l.x, l.y, 28);
          rad.addColorStop(0, `rgba(255, 226, 138, ${0.86 * glow})`);
          rad.addColorStop(0.42, `rgba(245, 158, 11, ${0.34 * glow})`);
          rad.addColorStop(1, "transparent");
          ctx.fillStyle = rad;
          ctx.beginPath();
          ctx.arc(l.x, l.y, 28, 0, Math.PI * 2);
          ctx.fill();
        }
        for (const m of motes) {
          m.y += m.vy;
          m.x += m.vx + Math.sin(time + m.y * 0.01) * 0.16;
          if (m.y < -10) { m.y = h + 10; m.x = Math.random() * w; }
          if (m.x < -10) m.x = w + 10;
          if (m.x > w + 10) m.x = -10;
          ctx.fillStyle = `rgba(253, 230, 138, ${m.a})`;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ambRafId = requestAnimationFrame(draw);
    }
    let ambRafId = null;
    let ambLastDraw = 0;
    const origDraw = draw;
    draw = function(t) {
      if (document.hidden) { ambRafId = null; return; }
      const cfg = getSettings ? getSettings() : { highGraphics: true };
      const minInterval = cfg.highGraphics ? 0 : 66; // ~15fps in low-gfx
      if (minInterval && (t - ambLastDraw) < minInterval) {
        ambRafId = requestAnimationFrame(draw);
        return;
      }
      ambLastDraw = t;
      origDraw(t);
    };
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (ambRafId) { cancelAnimationFrame(ambRafId); ambRafId = null; }
      } else if (!ambRafId) {
        ambRafId = requestAnimationFrame(draw);
      }
    });
    ambRafId = requestAnimationFrame(draw);
  }

  // ۲. موتور انیمیشن ۶ پرده «داستان» هماهنگ با story.mp3
  function createStoryEngine(audioEl) {
    const canvas = document.getElementById("story-canvas");
    const ctx = canvas.getContext("2d");
    const hajiOverlay = document.getElementById("story-haji-overlay");
    const logoOverlay = document.getElementById("story-logo-overlay");
    const subtitleEl = document.getElementById("story-subtitle");
    const progressFill = document.getElementById("story-progress-fill");
    const timeLabel = document.getElementById("story-time-label");

    let active = false;
    let rafId = null;
    let activeSceneIdx = 0;
    let lastRenderedIdx = -1;
    let lastTimeText = "";
    let lastPctText = "";
    let sceneStartTime = 0;
    let particles = [];

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      particles = Array.from({ length: 72 }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 2.2 + 0.6,
        vx: Math.random() * 1.4 + 0.4,
        vy: -(Math.random() * 0.6 + 0.15),
        phase: Math.random() * Math.PI * 2
      }));
    }
    window.addEventListener("resize", resize);
    resize();

    function drawVillager(x, y, t, phase, happy = true) {
      const bob = happy ? Math.abs(Math.sin(t * 4.5 + phase)) * 5 : Math.sin(t * 2 + phase) * 2;
      ctx.beginPath();
      ctx.arc(x, y - 36 - bob, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - 7, y - 27 - bob, 14, 24);
      if (happy) {
        ctx.strokeStyle = ctx.fillStyle;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x - 6, y - 22 - bob);
        ctx.lineTo(x - 14, y - 32 - bob + Math.sin(t * 6 + phase) * 4);
        ctx.moveTo(x + 6, y - 22 - bob);
        ctx.lineTo(x + 14, y - 32 - bob + Math.cos(t * 6 + phase) * 4);
        ctx.stroke();
      }
    }

    function applyScene(idx) {
      if (idx === lastRenderedIdx) return;
      lastRenderedIdx = idx;
      activeSceneIdx = idx;
      sceneStartTime = performance.now();
      subtitleEl.style.opacity = "0";
      setTimeout(() => {
        subtitleEl.textContent = STORY_TEXTS[idx];
        subtitleEl.style.opacity = "1";
      }, 170);
      hajiOverlay.classList.toggle("show", idx === 1);
      logoOverlay.classList.toggle("show", idx === 5);
    }

    function updateSync() {
      const cur = audioEl.currentTime || 0;
      const dur = (audioEl.duration && isFinite(audioEl.duration)) ? audioEl.duration : 0;
      const nextTime = `${formatMMSS(cur)} / ${formatMMSS(dur)}`;
      if (nextTime !== lastTimeText) { lastTimeText = nextTime; timeLabel.textContent = nextTime; }
      if (dur > 0) {
        const p = Math.min(1, cur / dur);
        const nextPct = `${(p * 100).toFixed(1)}%`;
        if (nextPct !== lastPctText) { lastPctText = nextPct; progressFill.style.width = nextPct; }
        const idx = STORY_THRESHOLDS.findIndex(th => p < th);
        applyScene(idx === -1 ? STORY_TEXTS.length - 1 : idx);
      }
    }

    function drawFrame(now) {
      if (!active) return;
      const w = canvas.width, h = canvas.height, t = now * 0.001, st = (now - sceneStartTime) * 0.001;
      ctx.clearRect(0, 0, w, h);

      if (activeSceneIdx === 0) {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#050814"); g.addColorStop(0.55, "#111c33"); g.addColorStop(1, "#080b12");
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        for (const p of particles) {
          ctx.fillStyle = `rgba(255,250,230,${0.3 + 0.7 * Math.abs(Math.sin(t * 1.8 + p.phase))})`;
          ctx.beginPath(); ctx.arc(p.x, p.y * 0.6, p.r * 0.85, 0, Math.PI * 2); ctx.fill();
        }
        const sx = ((t * 150) % (w + 300)) - 150, sy = h * 0.16 + sx * 0.18;
        const sg = ctx.createLinearGradient(sx, sy, sx - 90, sy - 16);
        sg.addColorStop(0, "rgba(255,244,189,0.92)"); sg.addColorStop(1, "transparent");
        ctx.strokeStyle = sg; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx - 90, sy - 16); ctx.stroke();
        const mx = w * 0.78, my = h * 0.2;
        const mg = ctx.createRadialGradient(mx, my, 10, mx, my, 75);
        mg.addColorStop(0, "rgba(253,230,138,0.36)"); mg.addColorStop(1, "transparent");
        ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, 75, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fef3c7"; ctx.beginPath(); ctx.arc(mx, my, 18, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#0b101d";
        ctx.beginPath(); ctx.moveTo(0, h * 0.7); ctx.quadraticCurveTo(w * 0.3, h * 0.62, w * 0.65, h * 0.72);
        ctx.quadraticCurveTo(w * 0.85, h * 0.77, w, h * 0.68); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
      } else if (activeSceneIdx === 1) {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#1c3b57"); g.addColorStop(0.45, "#d97706"); g.addColorStop(0.72, "#fde68a"); g.addColorStop(1, "#14261c");
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        const gy = h * 0.7;
        ctx.fillStyle = "#164e33";
        ctx.beginPath(); ctx.moveTo(0, gy); ctx.quadraticCurveTo(w * 0.3, gy - 45, w * 0.6, gy - 10);
        ctx.quadraticCurveTo(w * 0.85, gy - 35, w, gy); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();

        [0.14, 0.28, 0.74, 0.88].forEach((pos, i) => {
          const tx = w * pos, sway = Math.sin(t * 2 + i) * 3;
          ctx.fillStyle = "#451a03"; ctx.fillRect(tx - 4, gy - 42, 8, 42);
          ctx.fillStyle = "#10b981"; ctx.beginPath(); ctx.arc(tx + sway, gy - 54, 24, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = "#f59e0b";
          ctx.beginPath(); ctx.arc(tx - 8 + sway, gy - 58, 3, 0, Math.PI * 2); ctx.arc(tx + 9 + sway, gy - 50, 3, 0, Math.PI * 2); ctx.fill();
        });

        ctx.fillStyle = "rgba(56, 189, 248, 0.8)";
        ctx.beginPath(); ctx.moveTo(0, gy + 18);
        for (let x = 0; x <= w; x += 24) ctx.lineTo(x, gy + 18 + Math.sin(t * 4 + x * 0.04) * 3);
        ctx.lineTo(w, gy + 36); ctx.lineTo(0, gy + 36); ctx.fill();

        ctx.fillStyle = "#1e1b18";
        [0.2, 0.36, 0.5, 0.64, 0.8].forEach((pos, idx) => {
          const px = w * pos + Math.sin(t * 1.4 + idx * 1.7) * 16;
          drawVillager(px, gy + 12, t, idx, true);
        });
      } else if (activeSceneIdx === 2) {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#7c2d12"); g.addColorStop(0.45, "#ea580c"); g.addColorStop(0.75, "#451a03"); g.addColorStop(1, "#120c08");
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        const sg = ctx.createRadialGradient(w * 0.5, h * 0.34, 15, w * 0.5, h * 0.34, 165);
        sg.addColorStop(0, "#fef3c7"); sg.addColorStop(0.4, "rgba(251,146,60,0.55)"); sg.addColorStop(1, "transparent");
        ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(w * 0.5, h * 0.34, 165, 0, Math.PI * 2); ctx.fill();
        const gy = h * 0.72;
        ctx.fillStyle = "#1a0f08"; ctx.fillRect(0, gy, w, h - gy);
        ctx.fillStyle = "#120a05";
        [0.2, 0.4, 0.6, 0.8].forEach((pos, idx) => drawVillager(w * pos, gy + 4, t, idx, false));
        const sh = Math.max(0.12, 1 - st * 0.08);
        ctx.fillStyle = `rgba(56,189,248,${0.75 * sh})`;
        ctx.fillRect(w * 0.15, gy + 24, w * 0.7 * sh, 8 * sh);
      } else if (activeSceneIdx === 3) {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#3f3830"); g.addColorStop(0.55, "#786855"); g.addColorStop(1, "#18120c");
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        const gy = h * 0.72;
        ctx.fillStyle = "#16100a"; ctx.fillRect(0, gy, w, h - gy);
        [0.2, 0.5, 0.8].forEach((p, idx) => {
          const tx = w * p, sw = Math.sin(t * 2.2 + idx) * 3;
          ctx.strokeStyle = "#16100a"; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.moveTo(tx, gy); ctx.lineTo(tx + sw, gy - 75);
          ctx.moveTo(tx + sw * 0.6, gy - 42); ctx.lineTo(tx - 24 + sw, gy - 66);
          ctx.moveTo(tx + sw * 0.7, gy - 52); ctx.lineTo(tx + 26 + sw, gy - 76); ctx.stroke();
        });
        ctx.fillStyle = "#221810";
        [0.1, 0.35, 0.6].forEach((p, idx) => {
          const mx = (w * p + st * 22) % (w + 60) - 30;
          drawVillager(mx, gy + 4, t, idx, false);
        });
        ctx.fillStyle = "rgba(214,195,165,0.48)";
        for (const p of particles) { p.x += p.vx * 4.2; if (p.x > w) p.x = 0; ctx.fillRect(p.x, p.y, 18, 1.5); }
      } else if (activeSceneIdx === 4) {
        const g = ctx.createRadialGradient(w * 0.5, h * 0.48, 10, w * 0.5, h * 0.48, Math.max(w, h) * 0.65);
        g.addColorStop(0, "#0f3d3e"); g.addColorStop(0.4, "#0d1b22"); g.addColorStop(1, "#090b0f");
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        const cx = w * 0.5, cy = h * 0.46;
        for (let i = 0; i < 3; i++) {
          const r = ((t * 48 + i * 55) % 165) + 20;
          ctx.strokeStyle = `rgba(45,212,191,${Math.max(0, 1 - r / 185) * 0.65})`;
          ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
        }
        const c = ctx.createRadialGradient(cx, cy, 2, cx, cy, 48);
        c.addColorStop(0, "#ffffff"); c.addColorStop(0.35, "#2dd4bf"); c.addColorStop(0.7, "rgba(245,185,66,0.4)"); c.addColorStop(1, "transparent");
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(cx, cy, 48, 0, Math.PI * 2); ctx.fill();
      } else {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#1e3a5f"); g.addColorStop(0.45, "#f59e0b"); g.addColorStop(0.72, "#fde68a"); g.addColorStop(1, "#0c0a08");
        ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
        ctx.save(); ctx.translate(w * 0.5, h * 0.62); ctx.rotate(t * 0.08);
        for (let i = 0; i < 12; i++) {
          ctx.rotate(Math.PI / 6);
          ctx.fillStyle = "rgba(255,248,210,0.12)";
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-28, -h); ctx.lineTo(28, -h); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
        const by = h * (0.82 - Math.min(1, st * 0.45) * 0.08), cx = w * 0.5;
        ctx.fillStyle = "#100c08"; ctx.fillRect(0, by, w, h - by);
        ctx.beginPath(); ctx.arc(cx, by - 25, 48, Math.PI, 0); ctx.fill();
        ctx.fillRect(cx - 95, by - 95, 18, 95); ctx.fillRect(cx + 77, by - 95, 18, 95);
        ctx.fillRect(cx - 165, by - 52, 55, 52); ctx.fillRect(cx + 110, by - 58, 60, 58);
      }

      updateSync();
      if (active && !document.hidden) rafId = requestAnimationFrame(drawFrame);
      else rafId = null;
    }

    document.addEventListener("visibilitychange", () => {
      if (!active) return;
      if (document.hidden) {
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      } else if (!rafId) {
        rafId = requestAnimationFrame(drawFrame);
      }
    });

    return {
      start() {
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
        lastRenderedIdx = -1;
        lastTimeText = "";
        lastPctText = "";
        applyScene(0);
        progressFill.style.width = "0%";
        active = true;
        if (!document.hidden) rafId = requestAnimationFrame(drawFrame);
      },
      stop() {
        active = false;
        if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      }
    };
  }

  return { initAmbientBackground, createStoryEngine };
})();
