/* =========================================================
   آبادینو | رابط کاربری سه‌بعدی، کشوی بالا، پنل‌ها و آموزش حاج‌کریم (village-hud.js)
   ========================================================= */

window.ABADINO_VILLAGE_HUD = (() => {
  const WELCOME_TEXT =
    "خوش آمدی کدخدایِ جوان! این دشتِ پهناور از امروز زیرِ سایه‌ی دست‌های تو جان می‌گیرد؛ اول از همه باید «دارالحکومه» را در مرکز آبادی بنا کنی تا کار آغاز شود.";

  let hudRoot = null;
  let styleEl = null;
  let overlayEl = null;
  let modalEl = null;
  let inspectCardEl = null;
  let buildDrawerEl = null;
  let tutorialBannerEl = null;
  let toastEl = null;
  let toastTimer = null;
  let typeInterval = null;
  let welcomeAudio = null;
  let unsubEco = null;
  let isDrawerOpen = false;
  let isPhotoMode = false;
  let activeBuildCategory = "all";
  let currentPlayer = null;
  let callbacks = {};

  const toFa = s => String(s).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);

  function getVoiceVolume() {
    try {
      const s = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null");
      if (s && s.muted) return 0;
      const master = s ? (Number(s.masterVol) || 85) / 100 : 0.85;
      const voice = s ? (Number(s.narratorVol ?? s.voiceVol) || 100) / 100 : 1.0;
      return Math.max(0, Math.min(1, master * voice));
    } catch (e) {
      return 0.9;
    }
  }

  function getOrCreateAudio() {
    if (!welcomeAudio) {
      welcomeAudio = document.getElementById("haji-welcome-audio");
      if (!welcomeAudio) {
        welcomeAudio = new Audio("haji_welcome.mp3");
        welcomeAudio.preload = "auto";
      }
    }
    return welcomeAudio;
  }

  function prepareAudioOnGesture() {
    try {
      const a = getOrCreateAudio();
      a.volume = 0;
      const p = a.play();
      if (p && typeof p.then === "function") {
        p.then(() => { a.pause(); a.currentTime = 0; }).catch(() => {});
      }
    } catch (e) {}
  }

  function injectStyles() {
    if (styleEl) return;
    styleEl = document.createElement("style");
    styleEl.id = "abadino-hud-styles";
    styleEl.textContent = `
      #ab-hud-root { position:fixed; inset:0; z-index:48; pointer-events:none; font-family:Vazirmatn,sans-serif; direction:rtl; user-select:none; }
      #ab-hud-root * { box-sizing:border-box; }
      .ab-ptr { pointer-events:auto; }
      .ab-hidden { display:none !important; }

      /* بالا سمت راست: منابع اصلی */
      .ab-res-bar { position:fixed; top:10px; right:10px; display:flex; flex-wrap:wrap; gap:6px; max-width:54vw; justify-content:flex-start; }
      .ab-res-pill { display:flex; align-items:center; gap:5px; padding:4px 9px; border-radius:12px; background:linear-gradient(180deg, rgba(32,24,16,0.92), rgba(18,13,9,0.96)); border:1.5px solid rgba(245,185,66,0.55); box-shadow:0 4px 12px rgba(0,0,0,0.45); color:#fff6dc; font-size:11.5px; font-weight:800; }
      .ab-res-pill.turq { border-color:rgba(20,184,166,0.75); color:#99f6e4; }
      .ab-res-prog { width:34px; height:5px; background:rgba(255,255,255,0.14); border-radius:99px; overflow:hidden; }
      .ab-res-prog > i { display:block; height:100%; background:linear-gradient(90deg, #f5b942, #fde68a); }

      /* بالا وسط: وضعیت آبادی */
      .ab-mid-bar { position:fixed; top:10px; left:50%; transform:translateX(-50%); display:flex; align-items:center; gap:8px; padding:5px 12px; border-radius:999px; background:rgba(20,16,12,0.88); border:1.5px solid rgba(245,185,66,0.4); color:#f8ebd0; font-size:11px; font-weight:700; box-shadow:0 4px 14px rgba(0,0,0,0.4); white-space:nowrap; }
      .ab-xp-chip { display:flex; align-items:center; gap:4px; color:#ffd97d; }
      .ab-xp-track { width:38px; height:5px; background:rgba(255,255,255,0.15); border-radius:99px; overflow:hidden; }
      .ab-xp-track > i { display:block; height:100%; background:#14b8a6; }

      /* بالا سمت چپ: کشوی مدیریتی */
      .ab-drawer-wrap { position:fixed; top:10px; left:10px; display:flex; flex-direction:column; align-items:flex-end; gap:6px; }
      .ab-drawer-toggle { width:42px; height:42px; border-radius:14px; border:1.5px solid #f5b942; background:linear-gradient(180deg, #3a2614, #1e130a); color:#ffd97d; font-size:18px; cursor:pointer; box-shadow:0 5px 15px rgba(0,0,0,0.5); display:flex; align-items:center; justify-content:center; }
      .ab-drawer-list { display:flex; flex-direction:column; gap:6px; padding:8px; border-radius:16px; background:rgba(20,15,11,0.95); border:1.5px solid rgba(245,185,66,0.45); box-shadow:0 10px 28px rgba(0,0,0,0.65); }
      .ab-drawer-btn { display:flex; align-items:center; gap:8px; padding:7px 12px; border-radius:11px; border:1px solid rgba(245,185,66,0.25); background:rgba(255,255,255,0.05); color:#fdf5e6; font-family:inherit; font-size:12px; font-weight:700; cursor:pointer; white-space:nowrap; text-align:right; }
      .ab-drawer-btn:active { transform:scale(0.97); background:rgba(245,185,66,0.18); }

      /* دکمه‌های پایین صفحه */
      .ab-bot-right { position:fixed; bottom:16px; right:14px; display:flex; align-items:flex-end; gap:8px; }
      .ab-build-main-btn { display:flex; align-items:center; gap:7px; padding:12px 18px; border-radius:16px; border:2px solid #fde68a; background:linear-gradient(180deg, #d98c24, #9a550c); color:#fffbeb; font-family:inherit; font-size:14px; font-weight:900; cursor:pointer; box-shadow:0 8px 22px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.35); }
      .ab-mini-act-btn { padding:10px 12px; border-radius:14px; border:1.5px solid rgba(245,185,66,0.55); background:rgba(28,20,14,0.92); color:#fde68a; font-family:inherit; font-size:12px; font-weight:800; cursor:pointer; box-shadow:0 6px 16px rgba(0,0,0,0.45); }

      .ab-bot-left { position:fixed; bottom:16px; left:64px; display:flex; gap:8px; }

      /* نوار راهنمای آموزش حاج‌کریم */
      .ab-tut-bar { position:fixed; top:58px; left:50%; transform:translateX(-50%); max-width:92vw; display:flex; align-items:center; gap:8px; padding:7px 14px; border-radius:14px; background:linear-gradient(180deg, rgba(44,28,15,0.96), rgba(24,15,8,0.98)); border:1.5px solid #f5b942; color:#fff6dc; font-size:12px; font-weight:700; box-shadow:0 8px 20px rgba(0,0,0,0.5); }

      /* پنل ساخت‌وساز پایین */
      .ab-build-sheet { position:fixed; left:0; right:0; bottom:0; background:linear-gradient(180deg, rgba(28,21,15,0.98), rgba(16,12,9,0.99)); border-top:2px solid #d49b38; border-radius:20px 20px 0 0; padding:12px 14px 18px; box-shadow:0 -12px 35px rgba(0,0,0,0.75); }
      .ab-cat-row { display:flex; gap:6px; overflow-x:auto; padding-bottom:8px; margin-bottom:8px; }
      .ab-cat-btn { padding:5px 11px; border-radius:999px; border:1px solid rgba(245,185,66,0.35); background:rgba(255,255,255,0.05); color:#e7dcc8; font-family:inherit; font-size:11.5px; font-weight:700; cursor:pointer; white-space:nowrap; }
      .ab-cat-btn.active { background:#d98c24; color:#fff; border-color:#fde68a; }
      .ab-card-row { display:flex; gap:10px; overflow-x:auto; padding-bottom:4px; }
      .ab-bcard { min-width:138px; max-width:138px; padding:10px; border-radius:14px; background:rgba(255,255,255,0.06); border:1.5px solid rgba(245,185,66,0.35); color:#fff6e5; display:flex; flex-direction:column; gap:5px; cursor:pointer; }
      .ab-bcard.locked { opacity:0.45; }
      .ab-bcard-title { font-size:12.5px; font-weight:900; color:#ffd97d; }
      .ab-bcard-cost { font-size:11px; color:#d6cbb8; line-height:1.5; }

      /* کارت کلشی انتخاب سازه */
      .ab-inspect-card { position:fixed; bottom:18px; left:50%; transform:translateX(-50%); width:calc(100% - 28px); max-width:430px; background:linear-gradient(180deg, rgba(32,23,15,0.97), rgba(18,13,9,0.99)); border:2px solid #f5b942; border-radius:18px; padding:13px 15px; color:#fdf5e6; box-shadow:0 14px 36px rgba(0,0,0,0.72); }
      .ab-inspect-actions { display:flex; gap:8px; margin-top:10px; }
      .ab-btn-gold { flex:1; padding:9px 10px; border-radius:12px; border:1px solid #fde68a; background:linear-gradient(180deg, #d98c24, #9a550c); color:#fff; font-family:inherit; font-size:12.5px; font-weight:800; cursor:pointer; }
      .ab-btn-dark { flex:1; padding:9px 10px; border-radius:12px; border:1px solid rgba(245,185,66,0.45); background:rgba(255,255,255,0.08); color:#fde68a; font-family:inherit; font-size:12.5px; font-weight:800; cursor:pointer; }

      /* پنجره‌های مودال (دیوان خزانه، بازارچه، سند زمین، منو...) */
      .ab-modal-bg { position:fixed; inset:0; background:rgba(8,6,4,0.72); display:flex; align-items:center; justify-content:center; padding:14px; z-index:90; }
      .ab-modal-box { width:100%; max-width:480px; max-height:84vh; overflow-y:auto; background:linear-gradient(180deg, #251b12, #15100b); border:2px solid #d49b38; border-radius:18px; padding:16px; color:#fdf5e6; box-shadow:0 18px 46px rgba(0,0,0,0.8); }
      .ab-modal-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; border-bottom:1px solid rgba(245,185,66,0.25); padding-bottom:8px; }
      .ab-modal-title { font-size:16px; font-weight:900; color:#ffd97d; margin:0; }
      .ab-close-x { width:32px; height:32px; border-radius:10px; border:1px solid rgba(245,185,66,0.4); background:rgba(255,255,255,0.06); color:#fff; cursor:pointer; font-size:15px; }
      .ab-row-item { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:9px 10px; border-radius:12px; background:rgba(255,255,255,0.05); margin-bottom:7px; font-size:12.5px; }
      .ab-grid-2 { display:grid; grid-template-columns:1fr 1fr; gap:8px; }

      /* توست پیام سریع */
      .ab-toast { position:fixed; top:104px; left:50%; transform:translateX(-50%); z-index:99; padding:8px 16px; border-radius:12px; background:rgba(20,83,45,0.95); border:1px solid #4ade80; color:#fff; font-size:12.5px; font-weight:800; box-shadow:0 8px 24px rgba(0,0,0,0.5); }
      .ab-toast.err { background:rgba(127,29,29,0.96); border-color:#f87171; }

      @media (max-width: 640px) {
        .ab-mid-bar { top:54px; }
        .ab-tut-bar { top:92px; }
        .ab-res-bar { max-width:74vw; }
      }
    `;
    document.head.appendChild(styleEl);
  }

  function toast(msg, isError = false) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.className = "ab-toast ab-ptr" + (isError ? " err" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (toastEl) toastEl.classList.add("ab-hidden");
    }, 2800);
  }

  function buildHUD() {
    if (hudRoot) return;
    injectStyles();
    const stage = document.getElementById("stage-village") || document.body;

    hudRoot = document.createElement("div");
    hudRoot.id = "ab-hud-root";
    hudRoot.innerHTML = `
      <!-- بالا سمت راست: منابع -->
      <div class="ab-res-bar ab-ptr" id="ab-res-bar"></div>

      <!-- بالا وسط: وضعیت کلیدی -->
      <div class="ab-mid-bar ab-ptr" id="ab-mid-bar"></div>

      <!-- بالا سمت چپ: کشوی مدیریتی -->
      <div class="ab-drawer-wrap ab-ptr" id="ab-drawer-wrap">
        <button class="ab-drawer-toggle" id="ab-drawer-toggle" title="منوها و دیوان">☰</button>
        <div class="ab-drawer-list ab-hidden" id="ab-drawer-list">
          <button class="ab-drawer-btn" data-act="menu12">📜 منوی اصلی آبادی (۱۲ گزینه)</button>
          <button class="ab-drawer-btn" data-act="treasury">⚖️ دیوان خزانه و مالیات</button>
          <button class="ab-drawer-btn" data-act="market">🏪 بازارچه و دادوستد</button>
          <button class="ab-drawer-btn" data-act="land">🗺️ سند زمین و قلمرو</button>
          <button class="ab-drawer-btn" data-act="voices">🗣️ صدای مردم آبادی</button>
          <button class="ab-drawer-btn" data-act="darol">🏛️ وضعیت دارالحکومه</button>
          <button class="ab-drawer-btn" data-act="photo">📷 حالت عکاسی تمام‌صفحه</button>
        </div>
      </div>

      <!-- نوار آموزش حاج‌کریم -->
      <div class="ab-tut-bar ab-ptr ab-hidden" id="ab-tut-bar"></div>

      <!-- پایین سمت چپ -->
      <div class="ab-bot-left ab-ptr" id="ab-bot-left">
        <button class="ab-mini-act-btn" id="ab-btn-neighbors">🤝 همسایه‌ها</button>
        <button class="ab-mini-act-btn" id="ab-btn-caravan">🐪 کاروان</button>
      </div>

      <!-- پایین سمت راست -->
      <div class="ab-bot-right ab-ptr" id="ab-bot-right">
        <button class="ab-mini-act-btn" id="ab-btn-layout">📐 چیدمان</button>
        <button class="ab-build-main-btn" id="ab-btn-build">🔨 ساخت‌وساز</button>
      </div>

      <!-- دکمه خروج از حالت عکاسی -->
      <button class="ab-mini-act-btn ab-ptr ab-hidden" id="ab-exit-photo" style="position:fixed;top:14px;left:14px;z-index:85;">✕ خروج از عکاسی</button>

      <!-- کشوی ساخت‌وساز -->
      <div class="ab-build-sheet ab-ptr ab-hidden" id="ab-build-sheet"></div>

      <!-- کارت کلشی انتخاب سازه -->
      <div class="ab-inspect-card ab-ptr ab-hidden" id="ab-inspect-card"></div>

      <!-- پنجره مودال -->
      <div class="ab-modal-bg ab-ptr ab-hidden" id="ab-modal-bg">
        <div class="ab-modal-box" id="ab-modal-box"></div>
      </div>

      <!-- توست -->
      <div class="ab-toast ab-ptr ab-hidden" id="ab-toast"></div>
    `;

    stage.appendChild(hudRoot);
    buildDrawerEl = hudRoot.querySelector("#ab-build-sheet");
    inspectCardEl = hudRoot.querySelector("#ab-inspect-card");
    modalEl = hudRoot.querySelector("#ab-modal-bg");
    tutorialBannerEl = hudRoot.querySelector("#ab-tut-bar");
    toastEl = hudRoot.querySelector("#ab-toast");

    // رویدادهای کشوی بالا چپ
    hudRoot.querySelector("#ab-drawer-toggle").addEventListener("click", () => {
      isDrawerOpen = !isDrawerOpen;
      hudRoot.querySelector("#ab-drawer-list").classList.toggle("ab-hidden", !isDrawerOpen);
    });

    hudRoot.querySelectorAll(".ab-drawer-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        isDrawerOpen = false;
        hudRoot.querySelector("#ab-drawer-list").classList.add("ab-hidden");
        const act = btn.dataset.act;
        if (act === "menu12") openMenu12Modal();
        else if (act === "treasury") openTreasuryModal();
        else if (act === "market") openMarketModal();
        else if (act === "land") openLandModal();
        else if (act === "voices") openVoicesModal();
        else if (act === "darol") openDarolModal();
        else if (act === "photo") togglePhotoMode(true);
      });
    });

    hudRoot.querySelector("#ab-exit-photo").addEventListener("click", () => togglePhotoMode(false));
    hudRoot.querySelector("#ab-btn-build").addEventListener("click", () => toggleBuildSheet());
    hudRoot.querySelector("#ab-btn-layout").addEventListener("click", () => {
      toast("روی هر سازه‌ای در آبادی ضربه بزنید و دکمه «جابه‌جایی» را بزنید.");
    });
    hudRoot.querySelector("#ab-btn-neighbors").addEventListener("click", () => openNeighborsModal());
    hudRoot.querySelector("#ab-btn-caravan").addEventListener("click", () => openMarketModal());

    modalEl.addEventListener("click", e => {
      if (e.target === modalEl) closeModal();
    });

    if (window.ABADINO_ECONOMY) {
      unsubEco = window.ABADINO_ECONOMY.subscribe(renderHUD);
      renderHUD(window.ABADINO_ECONOMY.getState());
    }
  }

  function togglePhotoMode(on) {
    isPhotoMode = on;
    ["#ab-res-bar", "#ab-mid-bar", "#ab-drawer-wrap", "#ab-bot-left", "#ab-bot-right", "#ab-tut-bar"].forEach(sel => {
      const el = hudRoot.querySelector(sel);
      if (el) el.classList.toggle("ab-hidden", on);
    });
    hudRoot.querySelector("#ab-exit-photo").classList.toggle("ab-hidden", !on);
    buildDrawerEl.classList.add("ab-hidden");
    inspectCardEl.classList.add("ab-hidden");
  }

  function renderHUD(st) {
    if (!hudRoot || !st || !window.ABADINO_ECONOMY) return;
    const eco = window.ABADINO_ECONOMY;
    const storeUsed = eco.getStorageUsed();
    const storePct = Math.min(100, Math.round((storeUsed / Math.max(1, st.storageCap)) * 100));
    const waterPct = Math.min(100, Math.round((st.water / Math.max(1, st.waterCap)) * 100));
    const fuelPct = Math.min(100, Math.round((st.fuel / Math.max(1, st.fuelCap)) * 100));
    const xpPct = Math.min(100, Math.round((st.xp / Math.max(1, st.xpNext)) * 100));
    const season = eco.SEASONS[st.seasonIndex] || eco.SEASONS[0];

    hudRoot.querySelector("#ab-res-bar").innerHTML = `
      <div class="ab-res-pill" title="سکه">🪙 <span>${toFa(st.coins)}</span></div>
      <div class="ab-res-pill turq" title="فیروزه (ارز ویژه)">💎 <span>${toFa(st.turquoise)}</span></div>
      <div class="ab-res-pill" title="آب">💧 <span>${toFa(st.water)}</span><div class="ab-res-prog"><i style="width:${waterPct}%;background:#38bdf8;"></i></div></div>
      <div class="ab-res-pill" title="سوخت (نفت)">🛢️ <span>${toFa(st.fuel)}</span><div class="ab-res-prog"><i style="width:${fuelPct}%;background:#fb923c;"></i></div></div>
      <div class="ab-res-pill" title="انبار یکپارچه غذا و مصالح">📦 <span>${toFa(storeUsed)}/${toFa(st.storageCap)}</span><div class="ab-res-prog"><i style="width:${storePct}%;"></i></div></div>
    `;

    const freeBuilders = Math.max(0, st.buildersTotal - st.buildersBusy);
    hudRoot.querySelector("#ab-mid-bar").innerHTML = `
      <div class="ab-xp-chip">⭐ سطح ${toFa(st.level)} <div class="ab-xp-track"><i style="width:${xpPct}%;"></i></div></div>
      <span>👷 ${toFa(freeBuilders)}/${toFa(st.buildersTotal)}</span>
      <span>👥 ${toFa(st.population)}/${toFa(st.populationCap)}</span>
      <span>😊 ${toFa(st.satisfaction)}٪</span>
      <span>${season.icon} ${season.name}</span>
    `;

    // نوار راهنمای آموزش حاج‌کریم
    if (!isPhotoMode && st.tutorialStep >= 1 && st.tutorialStep <= 3) {
      let msg = "";
      if (st.tutorialStep === 1) msg = "👴🏻 حاج‌کریم (قدم ۱): دکمه «ساخت‌وساز» را بزن و «دارالحکومه» را در مرکز شمال جاده بنا کن.";
      else if (st.tutorialStep === 2) msg = "👴🏻 حاج‌کریم (قدم ۲): آفرین! حالا یک «خانه کاه‌گلی» بساز تا مسافران کاروان‌ها ساکن شوند.";
      else if (st.tutorialStep === 3) msg = "👴🏻 حاج‌کریم (قدم ۳): برای ماندگاری مردم، یک «چاه آب»، یک «مزرعه گندم» و یک «انبار» بساز.";
      tutorialBannerEl.textContent = msg;
      tutorialBannerEl.classList.remove("ab-hidden");
    } else {
      tutorialBannerEl.classList.add("ab-hidden");
    }
  }

  /* =========================================================
     پنل ساخت‌وساز پایین صفحه
     ========================================================= */
  function toggleBuildSheet(forceState) {
    const show = typeof forceState === "boolean" ? forceState : buildDrawerEl.classList.contains("ab-hidden");
    buildDrawerEl.classList.toggle("ab-hidden", !show);
    if (show) {
      inspectCardEl.classList.add("ab-hidden");
      renderBuildSheet();
    }
  }

  function renderBuildSheet() {
    if (!window.ABADINO_ECONOMY) return;
    const eco = window.ABADINO_ECONOMY;
    const darolLvl = eco.getDarolLevel();
    const cats = [
      { id: "all", name: "همه" },
      { id: "command", name: "فرماندهی" },
      { id: "housing", name: "مسکونی" },
      { id: "water", name: "آب" },
      { id: "food", name: "خوراک" },
      { id: "storage", name: "انبار و صنعت" },
      { id: "services", name: "معنویت" },
      { id: "defense", name: "حصار و امنیت" },
      { id: "decor", name: "تزیین" }
    ];

    const list = Object.values(eco.BUILDING_CATALOG).filter(b => {
      if (activeBuildCategory === "all") return true;
      if (activeBuildCategory === "storage") return b.category === "storage" || b.category === "industry";
      return b.category === activeBuildCategory;
    });

    buildDrawerEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <strong style="color:#ffd97d;font-size:14px;">🔨 ساخت‌وساز آبادی</strong>
        <button class="ab-close-x" id="ab-close-build">✕</button>
      </div>
      <div class="ab-cat-row">
        ${cats.map(c => `<button class="ab-cat-btn ${c.id === activeBuildCategory ? "active" : ""}" data-cat="${c.id}">${c.name}</button>`).join("")}
      </div>
      <div class="ab-card-row">
        ${list.map(b => {
          const locked = b.id !== "darolhokoumeh" && darolLvl < b.reqDarolLevel;
          return `
            <div class="ab-bcard ${locked ? "locked" : ""}" data-btype="${b.id}">
              <div class="ab-bcard-title">${b.name}</div>
              <div class="ab-bcard-cost">
                🪙 ${toFa(b.cost.coins)} | 🪵 ${toFa(b.cost.wood)} | 🧱 ${toFa(b.cost.brick)}
              </div>
              <div style="font-size:10.5px;color:#99f6e4;">${locked ? "🔒 نیازمند دارالحکومه" : "✓ آماده ساخت"}</div>
            </div>
          `;
        }).join("")}
      </div>
    `;

    buildDrawerEl.querySelector("#ab-close-build").addEventListener("click", () => toggleBuildSheet(false));
    buildDrawerEl.querySelectorAll(".ab-cat-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        activeBuildCategory = btn.dataset.cat;
        renderBuildSheet();
      });
    });
    buildDrawerEl.querySelectorAll(".ab-bcard").forEach(card => {
      card.addEventListener("click", () => {
        const type = card.dataset.btype;
        const def = eco.BUILDING_CATALOG[type];
        if (type !== "darolhokoumeh" && darolLvl < def.reqDarolLevel) {
          toast("ابتدا باید دارالحکومه را بنا کنید!", true);
          return;
        }
        if (!eco.canAfford(def.cost)) {
          toast("سکه یا مصالح کافی ندارید.", true);
          return;
        }
        toggleBuildSheet(false);
        if (window.ABADINO_BUILDINGS) {
          window.ABADINO_BUILDINGS.startPlacement(type, { mode: "new" });
          toast(def.fixedPos ? "تیک سبز روی دارالحکومه را بزنید تا ساخته شود." : "با انگشت یا ۴ فلش جایش را تنظیم کنید و تیک سبز را بزنید.");
        }
      });
    });
  }

  /* =========================================================
     کارت کلشی هنگام ضربه روی هر سازه
     ========================================================= */
  function showBuildingInspectCard(building) {
    if (!inspectCardEl) return;
    if (!building || !window.ABADINO_ECONOMY) {
      inspectCardEl.classList.add("ab-hidden");
      return;
    }
    buildDrawerEl.classList.add("ab-hidden");
    const eco = window.ABADINO_ECONOMY;
    const def = eco.BUILDING_CATALOG[building.type];
    const upgCost = eco.getUpgradeCost(building);

    inspectCardEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <div>
          <strong style="font-size:15px;color:#ffd97d;">${def.name}</strong>
          <span style="font-size:11.5px;color:#99f6e4;margin-right:8px;">سطح ${toFa(building.level)}</span>
        </div>
        <button class="ab-close-x" id="ab-close-ins">✕</button>
      </div>
      <p style="margin:6px 0 8px;font-size:12px;color:#e7dcc8;line-height:1.7;">${def.desc}</p>
      <div class="ab-inspect-actions">
        ${upgCost ? `<button class="ab-btn-gold" id="ab-ins-upg">⬆️ ارتقا (🪙${toFa(upgCost.coins)} 🪵${toFa(upgCost.wood)} 🧱${toFa(upgCost.brick)})</button>` : `<button class="ab-btn-dark" disabled>✓ حداکثر سطح</button>`}
        ${building.type !== "darolhokoumeh" ? `<button class="ab-btn-dark" id="ab-ins-move">✥ جابه‌جایی</button>` : ""}
      </div>
    `;
    inspectCardEl.classList.remove("ab-hidden");

    inspectCardEl.querySelector("#ab-close-ins").addEventListener("click", () => {
      inspectCardEl.classList.add("ab-hidden");
      if (window.ABADINO_BUILDINGS) window.ABADINO_BUILDINGS.clearSelection();
    });

    const upgBtn = inspectCardEl.querySelector("#ab-ins-upg");
    if (upgBtn) {
      upgBtn.addEventListener("click", () => {
        const res = eco.upgradeBuilding(building.uid);
        if (res.ok) {
          if (window.ABADINO_BUILDINGS) window.ABADINO_BUILDINGS.syncAllFromEconomy();
          toast(`${def.name} به سطح ${toFa(res.building.level)} ارتقا یافت!`);
          showBuildingInspectCard(res.building);
        } else {
          toast(res.reason || "امکان ارتقا نیست.", true);
        }
      });
    }

    const moveBtn = inspectCardEl.querySelector("#ab-ins-move");
    if (moveBtn) {
      moveBtn.addEventListener("click", () => {
        inspectCardEl.classList.add("ab-hidden");
        if (window.ABADINO_BUILDINGS) {
          window.ABADINO_BUILDINGS.startPlacement(building.type, {
            mode: "move",
            buildingUid: building.uid,
            level: building.level,
            x: building.x,
            z: building.z
          });
          toast("محل جدید را انتخاب کرده و تیک سبز را بزنید.");
        }
      });
    }
  }

  /* =========================================================
     مودال‌های مدیریتی کشوی بالا
     ========================================================= */
  function openModal(title, bodyHtml) {
    const box = hudRoot.querySelector("#ab-modal-box");
    box.innerHTML = `
      <div class="ab-modal-head">
        <h3 class="ab-modal-title">${title}</h3>
        <button class="ab-close-x" id="ab-modal-close">✕</button>
      </div>
      <div>${bodyHtml}</div>
    `;
    box.querySelector("#ab-modal-close").addEventListener("click", closeModal);
    modalEl.classList.remove("ab-hidden");
    return box;
  }

  function closeModal() {
    if (modalEl) modalEl.classList.add("ab-hidden");
  }

  function openTreasuryModal() {
    const eco = window.ABADINO_ECONOMY;
    const st = eco.getState();
    const rates = eco.getProductionRates();
    const box = openModal("⚖️ دیوان خزانه و احوال مردم", `
      <div class="ab-row-item"><span>درآمد مالیات در دقیقه</span><strong>🪙 ${toFa(rates.coinsPerMin)}+</strong></div>
      <div class="ab-row-item"><span>تراز آب در دقیقه</span><strong>💧 ${toFa(rates.waterNet)}</strong></div>
      <div class="ab-row-item"><span>تراز گندم و نان در دقیقه</span><strong>🌾 ${toFa(rates.foodNet)}</strong></div>
      <div class="ab-row-item"><span>تراز سوخت (نفت) در دقیقه</span><strong>🛢️ ${toFa(rates.fuelNet)}</strong></div>
      <div class="ab-row-item" style="flex-direction:column;align-items:stretch;">
        <div style="display:flex;justify-content:space-between;"><span>نرخ مالیات مردم</span><strong id="ab-tax-val">${toFa(st.taxRate)}٪</strong></div>
        <input type="range" id="ab-tax-range" min="0" max="25" value="${st.taxRate}" style="width:100%;accent-color:#f5b942;" />
        <small style="color:#d6cbb8;">مالیات بیشتر = سکه بیشتر اما کاهش رضایت مردم</small>
      </div>
      <div class="ab-row-item"><span>موجودی انبار: چوب ${toFa(st.storage.wood)} | خشت ${toFa(st.storage.brick)} | نان ${toFa(st.storage.food)}</span></div>
    `);
    const range = box.querySelector("#ab-tax-range");
    range.addEventListener("input", () => {
      eco.setTaxRate(Number(range.value));
      box.querySelector("#ab-tax-val").textContent = `${toFa(range.value)}٪`;
    });
  }

  function openMarketModal() {
    const eco = window.ABADINO_ECONOMY;
    const st = eco.getState();
    const rows = eco.MARKET_ITEMS.map(item => `
      <div class="ab-row-item">
        <div><strong>${item.icon} ${item.name}</strong><div style="font-size:11px;color:#d6cbb8;">خرید: ${toFa(item.buyPrice * 10)} 🪙 | فروش: ${toFa(item.sellPrice * 10)} 🪙 (بسته ۱۰تایی)</div></div>
        <div style="display:flex;gap:5px;">
          <button class="ab-btn-gold" style="padding:5px 10px;" data-buy="${item.key}">خرید ۱۰</button>
          <button class="ab-btn-dark" style="padding:5px 10px;" data-sell="${item.key}">فروش ۱۰</button>
        </div>
      </div>
    `).join("");

    const box = openModal(`🏪 بازارچه آبادی (سکه: ${toFa(st.coins)} 🪙)`, rows);
    box.querySelectorAll("[data-buy]").forEach(btn => {
      btn.addEventListener("click", () => {
        const res = eco.buyMarketItem(btn.dataset.buy, 10);
        if (res.ok) { toast("خرید با موفقیت انجام شد ✓"); openMarketModal(); }
        else toast(res.reason, true);
      });
    });
    box.querySelectorAll("[data-sell]").forEach(btn => {
      btn.addEventListener("click", () => {
        const res = eco.sellMarketItem(btn.dataset.sell, 10);
        if (res.ok) { toast("فروش انجام شد و سکه به خزانه واریز شد ✓"); openMarketModal(); }
        else toast(res.reason, true);
      });
    });
  }

  function openLandModal() {
    const st = window.ABADINO_ECONOMY.getState();
    openModal("🗺️ سند زمین و قلمرو", `
      <p style="font-size:12.5px;color:#e7dcc8;line-height:1.8;">
        قطعات آزادشده فعلی: <strong>${toFa(st.unlockedPlots)} از ${toFa(st.totalPlots)}</strong> قطعه.<br/>
        با ارتقای دارالحکومه و آباد کردن زمین‌های مرکزی، می‌توانید زمین‌های چپ، راست، کوهپایه شمال و حاشیه رودخانه جنوب را آزاد کنید.
      </p>
      <div class="ab-row-item"><span>جاده اصلی کاروان‌ها</span><strong style="color:#f87171;">حریم عمومی (ساخت ممنوع)</strong></div>
      <div class="ab-row-item"><span>کوهپایه شمال</span><strong style="color:#99f6e4;">مناسب قنات، سد و معدن</strong></div>
      <div class="ab-row-item"><span>حاشیه رودخانه جنوب</span><strong style="color:#86efac;">مناسب مزرعه و نهر آب</strong></div>
    `);
  }

  function openVoicesModal() {
    const voices = window.ABADINO_ECONOMY.getPeopleVoices();
    openModal("🗣️ صدای مردم آبادی", voices.map(v => `
      <div class="ab-row-item" style="flex-direction:column;align-items:flex-start;">
        <strong style="color:#ffd97d;">${v.speaker}:</strong>
        <span style="line-height:1.7;">${v.text}</span>
      </div>
    `).join(""));
  }

  function openDarolModal() {
    const eco = window.ABADINO_ECONOMY;
    const darol = eco.getState().buildings.find(b => b.type === "darolhokoumeh");
    if (!darol) {
      openModal("🏛️ دارالحکومه", `<p style="font-size:13px;line-height:1.8;">دارالحکومه هنوز بنا نشده است! از دکمه «ساخت‌وساز» پایین صفحه، دارالحکومه را در مرکز آبادی بسازید.</p>`);
      return;
    }
    closeModal();
    showBuildingInspectCard(darol);
  }

  function openNeighborsModal() {
    const quickMsgs = [
      "سلام همسایه! آبادی باصفایی ساختی 🌿",
      "نیاز به گندم و سوخت دارم، کاروان می‌فرستی؟ 🌾",
      "پیشنهاد پیمان دوستی و تجارت می‌دهم 🤝",
      "کاروان کمکی برایت راهی کردم 🐪"
    ];
    const box = openModal("🤝 همسایه‌ها و پیمان دوستی", `
      <p style="font-size:12px;color:#d6cbb8;margin-top:0;">پیام‌های آماده همسایگی برای ارسال به کدخداهای نقشه ایران:</p>
      ${quickMsgs.map(m => `<button class="ab-drawer-btn" style="width:100%;margin-bottom:6px;" data-qmsg="${m}">${m}</button>`).join("")}
      <button class="ab-btn-gold" id="ab-go-iran-map" style="width:100%;margin-top:8px;">🗺️ باز کردن نقشه ایران و لیست همسایه‌ها</button>
    `);
    box.querySelectorAll("[data-qmsg]").forEach(btn => {
      btn.addEventListener("click", () => toast("پیام همسایگی ثبت شد ✓"));
    });
    box.querySelector("#ab-go-iran-map").addEventListener("click", () => {
      closeModal();
      if (callbacks.onBackToWorld) callbacks.onBackToWorld();
    });
  }

  function openMenu12Modal() {
    const box = openModal("📜 منوی اصلی آبادی", `
      <div class="ab-grid-2">
        <button class="ab-btn-gold" data-m="resume">▶️ ادامه بازی</button>
        <button class="ab-btn-dark" data-m="save">💾 ذخیره فوری</button>
        <button class="ab-btn-dark" data-m="tutorial">🎓 راهنمای حاج‌کریم</button>
        <button class="ab-btn-dark" data-m="photo">📷 حالت عکاسی</button>
        <button class="ab-btn-dark" data-m="map">🗺️ نقشه ایران</button>
        <button class="ab-btn-dark" data-m="exit">🚪 خروج به نقشه</button>
      </div>
    `);
    box.querySelectorAll("[data-m]").forEach(btn => {
      btn.addEventListener("click", () => {
        const m = btn.dataset.m;
        closeModal();
        if (m === "save") { window.ABADINO_ECONOMY.save(); toast("آبادی با موفقیت ذخیره شد ✓"); }
        else if (m === "tutorial") { showFirstTimeWelcome(currentPlayer, true); }
        else if (m === "photo") { togglePhotoMode(true); }
        else if (m === "map" || m === "exit") { if (callbacks.onBackToWorld) callbacks.onBackToWorld(); }
      });
    });
  }

  /* =========================================================
     خوش‌آمدگویی حاج‌کریم و شروع آموزش
     ========================================================= */
  function stopWelcomeMedia() {
    if (typeInterval) { clearInterval(typeInterval); typeInterval = null; }
    if (welcomeAudio) { try { welcomeAudio.pause(); welcomeAudio.currentTime = 0; } catch (e) {} }
  }

  function closeWelcome() {
    stopWelcomeMedia();
    if (window.ABADINO_ECONOMY && window.ABADINO_ECONOMY.getState().tutorialStep === 0) {
      window.ABADINO_ECONOMY.setTutorialStep(1);
    }
    if (overlayEl) {
      overlayEl.style.opacity = "0";
      setTimeout(() => {
        if (overlayEl && overlayEl.parentElement) overlayEl.parentElement.removeChild(overlayEl);
        overlayEl = null;
      }, 220);
    }
  }

  function showFirstTimeWelcome(playerData, forceShow = false) {
    currentPlayer = playerData || currentPlayer;
    buildHUD();

    const eco = window.ABADINO_ECONOMY;
    if (!forceShow && eco && eco.getState().tutorialStep > 0) return;
    if (overlayEl) return;

    const stage = document.getElementById("stage-village") || document.body;
    overlayEl = document.createElement("div");
    overlayEl.dir = "rtl";
    overlayEl.style.cssText = "position:fixed;inset:0;z-index:99999;display:flex;align-items:flex-end;justify-content:center;padding:16px 14px 28px;background:rgba(10,6,3,0.48);transition:opacity 0.25s ease;";
    overlayEl.innerHTML = `
      <div id="ab-haji-card" style="width:100%;max-width:540px;display:flex;gap:12px;align-items:flex-end;background:linear-gradient(180deg, rgba(44,28,15,0.97), rgba(24,15,8,0.99));border:2px solid #d49b38;border-radius:18px;padding:14px 16px;box-shadow:0 16px 40px rgba(0,0,0,0.75);">
        <div style="flex-shrink:0;width:72px;height:72px;border-radius:14px;overflow:hidden;border:2px solid #f5b942;background:#1e130a;">
          <img src="haji.png" alt="حاج‌کریم" style="width:100%;height:100%;object-fit:cover;object-position:top;" onerror="this.style.display='none'" />
        </div>
        <div style="flex:1;min-width:0;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
            <span style="font-size:13px;font-weight:900;color:#ffd97d;">حاج‌کریم</span>
            <button id="ab-haji-skip" style="font-family:inherit;font-size:12px;font-weight:800;color:#fff6dc;background:#9a550c;border:1px solid #f5b942;border-radius:10px;padding:4px 12px;cursor:pointer;">شروع کار ✓</button>
          </div>
          <p id="ab-haji-txt" style="margin:0;font-size:13px;line-height:1.8;color:#fdf6e7;"></p>
        </div>
      </div>
    `;
    stage.appendChild(overlayEl);

    const txtEl = overlayEl.querySelector("#ab-haji-txt");
    const skipBtn = overlayEl.querySelector("#ab-haji-skip");
    skipBtn.addEventListener("click", e => { e.stopPropagation(); closeWelcome(); });

    let idx = 0;
    typeInterval = setInterval(() => {
      idx += 2;
      if (idx >= WELCOME_TEXT.length) {
        txtEl.textContent = WELCOME_TEXT;
        clearInterval(typeInterval);
        typeInterval = null;
      } else {
        txtEl.textContent = WELCOME_TEXT.slice(0, idx);
      }
    }, 28);

    const vol = getVoiceVolume();
    if (vol > 0.01) {
      try {
        const a = getOrCreateAudio();
        a.currentTime = 0;
        a.volume = vol;
        a.play().catch(() => {});
      } catch (e) {}
    }
  }

  function init(opts = {}) {
    callbacks = opts;
    buildHUD();
  }

  function close() {
    stopWelcomeMedia();
    if (unsubEco) { unsubEco(); unsubEco = null; }
    if (overlayEl && overlayEl.parentElement) overlayEl.parentElement.removeChild(overlayEl);
    overlayEl = null;
    if (hudRoot && hudRoot.parentElement) hudRoot.parentElement.removeChild(hudRoot);
    hudRoot = null;
  }

  return {
    init,
    prepareAudioOnGesture,
    showFirstTimeWelcome,
    showBuildingInspectCard,
    toast,
    close
  };
})();
