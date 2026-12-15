/* =========================================================
   آبادینو | رابط کاربری سه‌بعدی، کشوی گرانیتی-نئونی و مدیریت ریست/منابع (village-hud.js)
   - ریست کامل و واقعی داده‌های اکانت/آبادی (پاکسازی کامل کش و ذخیره‌ها بدون باقی ماندن منابع/جمعیت کهنه)
   - همگام‌سازی تمیز وضعیت اولیه با شروع جدید اکانت
   ========================================================= */

window.ABADINO_VILLAGE_HUD = (() => {
  let hudRoot = null;
  let styleEl = null;
  let modalEl = null;
  let popoverEl = null;
  let toastEl = null;
  let toastTimer = null;
  let unsubEco = null;
  let isDrawerOpen = false;
  let activePopover = null;
  let callbacks = {};
  let lastSavedTimeStr = "";
  let isModalLocked = false;
  let activeAccountKey = null;

  const toFa = s => String(s).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);

  const STORAGE_KEYS_TO_RESET = [
    "abadino_full_save_v1",
    "abadino_lands_v1",
    "abadino_caravans_v1",
    "abadino_neighbors_v1",
    "abadino_tutorial_seen_v1",
    "abadino_bug_reports",
    "abadino_economy_v1",
    "abadino_economy_v2",
    "abadino_economy_state",
    "abadino_village_save"
  ];

  const SVG_ICONS = {
    starLevel: `
      <svg viewBox="0 0 42 42">
        <defs>
          <linearGradient id="abStarG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#e0f2fe"/>
            <stop offset="42%" stop-color="#38bdf8"/>
            <stop offset="100%" stop-color="#0369a1"/>
          </linearGradient>
        </defs>
        <polygon points="21,2 26.8,13.8 39.8,15.7 30.4,24.8 32.6,37.8 21,31.6 9.4,37.8 11.6,24.8 2.2,15.7 15.2,13.8"
          fill="url(#abStarG)" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/>
        <polygon points="21,7.5 24.6,15.2 33,16.4 26.9,22.3 28.4,30.6 21,26.7 13.6,30.6 15.1,22.3 9,16.4 17.4,15.2"
          fill="rgba(255,255,255,0.34)"/>
      </svg>`,
    coin: `
      <svg viewBox="0 0 42 42">
        <defs>
          <linearGradient id="abCoinG" x1="0.1" y1="0" x2="0.9" y2="1">
            <stop offset="0%" stop-color="#fef9c3"/>
            <stop offset="45%" stop-color="#facc15"/>
            <stop offset="100%" stop-color="#a16207"/>
          </linearGradient>
        </defs>
        <circle cx="21" cy="21" r="17" fill="url(#abCoinG)" stroke="#fffbeb" stroke-width="2.4"/>
        <circle cx="21" cy="21" r="12" fill="none" stroke="#854d0e" stroke-width="1.8" stroke-dasharray="4 2.5"/>
        <circle cx="21" cy="21" r="5" fill="#fefce8" opacity="0.9"/>
      </svg>`,
    waterDrop: `
      <svg viewBox="0 0 42 42">
        <defs>
          <linearGradient id="abWaterG" x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stop-color="#f0f9ff"/>
            <stop offset="40%" stop-color="#0ea5e9"/>
            <stop offset="100%" stop-color="#075985"/>
          </linearGradient>
        </defs>
        <path d="M21 3 C21 3 6.5 19 6.5 26.5 A14.5 14.5 0 0 0 35.5 26.5 C35.5 19 21 3 21 3 Z"
          fill="url(#abWaterG)" stroke="#ffffff" stroke-width="2.2" stroke-linejoin="round"/>
        <ellipse cx="15.5" cy="24.5" rx="2.9" ry="5.6" fill="rgba(255,255,255,0.72)" transform="rotate(-16 15.5 24.5)"/>
      </svg>`,
    oilDrop: `
      <svg viewBox="0 0 42 42">
        <defs>
          <linearGradient id="abOilG" x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stop-color="#a8a29e"/>
            <stop offset="42%" stop-color="#292524"/>
            <stop offset="100%" stop-color="#09090b"/>
          </linearGradient>
        </defs>
        <path d="M21 3 C21 3 7 19 7 26.5 A14 14 0 0 0 35 26.5 C35 19 21 3 21 3 Z"
          fill="url(#abOilG)" stroke="#e7e5e4" stroke-width="2.2" stroke-linejoin="round"/>
        <ellipse cx="15.5" cy="24.5" rx="2.6" ry="5" fill="rgba(255,255,255,0.34)" transform="rotate(-16 15.5 24.5)"/>
      </svg>`,
    warehouse: `
      <svg viewBox="0 0 42 42">
        <defs>
          <linearGradient id="abBoxG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#fcd34d"/>
            <stop offset="50%" stop-color="#d97706"/>
            <stop offset="100%" stop-color="#78350f"/>
          </linearGradient>
        </defs>
        <polygon points="21,4 37,12.5 37,29.5 21,38 5,29.5 5,12.5" fill="url(#abBoxG)" stroke="#fef3c7" stroke-width="2.2" stroke-linejoin="round"/>
        <polyline points="5,12.5 21,21 37,12.5" fill="none" stroke="#fef3c7" stroke-width="2"/>
        <line x1="21" y1="21" x2="21" y2="38" stroke="#fef3c7" stroke-width="2"/>
      </svg>`,
    pop: `
      <svg viewBox="0 0 30 30">
        <circle cx="11" cy="10" r="4.5" fill="#fde68a" stroke="#78350f" stroke-width="1.5"/>
        <path d="M3.5 24.5 C3.5 18 18.5 18 18.5 24.5 Z" fill="#f59e0b" stroke="#fef3c7" stroke-width="1.5"/>
        <circle cx="20.5" cy="11.5" r="3.6" fill="#fef08a" stroke="#78350f" stroke-width="1.3"/>
        <path d="M15.5 24.5 C15.5 19.5 26.5 19.5 26.5 24.5 Z" fill="#d97706" stroke="#fef3c7" stroke-width="1.3"/>
      </svg>`,
    worker: `
      <svg viewBox="0 0 32 32">
        <defs>
          <linearGradient id="abHamHead" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#f8fafc"/>
            <stop offset="50%" stop-color="#94a3b8"/>
            <stop offset="100%" stop-color="#334155"/>
          </linearGradient>
          <linearGradient id="abHamHandle" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fcd34d"/>
            <stop offset="100%" stop-color="#92400e"/>
          </linearGradient>
        </defs>
        <rect x="13.5" y="12" width="5" height="16.5" rx="2.2" transform="rotate(-38 16 20)" fill="url(#abHamHandle)" stroke="#451a03" stroke-width="1.4"/>
        <path d="M6 10.5 L15.5 3.5 L21.5 11.5 L12 18.5 Z" fill="url(#abHamHead)" stroke="#ffffff" stroke-width="1.5" stroke-linejoin="round"/>
      </svg>`,
    happy: `
      <svg viewBox="0 0 30 30">
        <defs>
          <linearGradient id="abHapG" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#86efac"/>
            <stop offset="100%" stop-color="#16a34a"/>
          </linearGradient>
        </defs>
        <circle cx="15" cy="15" r="12" fill="url(#abHapG)" stroke="#f0fdf4" stroke-width="2"/>
        <circle cx="10.8" cy="12" r="1.7" fill="#14532d"/>
        <circle cx="19.2" cy="12" r="1.7" fill="#14532d"/>
        <path d="M9.8 17.5 Q15 22.5 20.2 17.5" fill="none" stroke="#14532d" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`,
    calendar: `
      <svg viewBox="0 0 30 30">
        <rect x="4" y="6" width="22" height="19" rx="4.5" fill="#fef3c7" stroke="#92400e" stroke-width="1.8"/>
        <rect x="4" y="6" width="22" height="6.5" rx="3.5" fill="#d97706"/>
        <circle cx="10.5" cy="18" r="1.6" fill="#78350f"/>
        <circle cx="15" cy="18" r="1.6" fill="#78350f"/>
        <circle cx="19.5" cy="18" r="1.6" fill="#78350f"/>
      </svg>`
  };

  function purgeAllStoredProgress() {
    try {
      STORAGE_KEYS_TO_RESET.forEach(k => localStorage.removeItem(k));
      Object.keys(localStorage).forEach(key => {
        if (
          key.startsWith("abadino_eco") ||
          key.startsWith("abadino_economy") ||
          key.startsWith("abadino_save") ||
          key.startsWith("abadino_player_")
        ) {
          localStorage.removeItem(key);
        }
      });
    } catch (e) {}
  }

  // ریست کامل و یکپارچه برای اکانت جدید یا دکمه ریست
  function resetAccountProgress(playerData = null) {
    purgeAllStoredProgress();
    lastSavedTimeStr = "";

    const eco = window.ABADINO_ECONOMY;
    if (eco) {
      if (typeof eco.reset === "function") {
        eco.reset(playerData || {});
      } else if (typeof eco.loadForPlayer === "function") {
        eco.loadForPlayer(Object.assign({}, playerData || {}, { isNewAccount: true, reset: true }));
      }
      const st = eco.getState ? eco.getState() : null;
      if (st) {
        st.buildings = [];
        st.population = 0;
        st.populationCap = 0;
        st.buildersBusy = 0;
        if (st.storage) {
          st.storage.wood = 0;
          st.storage.brick = 0;
          st.storage.food = 0;
        }
        if (typeof eco.save === "function") eco.save();
        renderHUD(st);
      }
    }

    if (window.ABADINO_VILLAGE && typeof window.ABADINO_VILLAGE.setBuildings === "function") {
      window.ABADINO_VILLAGE.setBuildings([]);
    }
  }

  function getCaravanData() {
    try {
      const saved = JSON.parse(localStorage.getItem("abadino_caravans_v1") || "null");
      if (saved && Array.isArray(saved.incoming)) return saved;
    } catch (e) {}
    return {
      incoming: [
        { id: "cv1", from: "آبادی نیشابور", cargo: "۸۰ تخته چوب گردو و ۴۰ خشت پخته", etaMin: 6, status: "در مسیر جاده شرقی" },
        { id: "cv2", from: "کاروان‌سرای سبزوار", cargo: "۶۰ گونی گندم و ۱۵ طاقه ابریشم", etaMin: 14, status: "عبور از گردنه" }
      ],
      outgoing: []
    };
  }

  function saveCaravanData(data) {
    try { localStorage.setItem("abadino_caravans_v1", JSON.stringify(data)); } catch (e) {}
  }

  function getVillagesData() {
    try {
      const saved = JSON.parse(localStorage.getItem("abadino_neighbors_v1") || "null");
      if (saved && Array.isArray(saved.list)) return saved;
    } catch (e) {}
    return {
      list: [
        { id: "v1", name: "فیروزآباد", chief: "کدخدا بهرام", level: 4, pop: 68, status: "هم‌پیمان", online: true, specialty: "چوب و نجاری" },
        { id: "v2", name: "نیشابور کهن", chief: "کدخدا سهراب", level: 6, pop: 112, status: "بی‌طرف", online: true, specialty: "فیروزه و ابریشم" },
        { id: "v3", name: "سبزوار", chief: "کدخدا فرهاد", level: 3, pop: 45, status: "بی‌طرف", online: false, specialty: "گندم و نان" },
        { id: "v4", name: "جاجرم", chief: "کدخدا رستم", level: 5, pop: 84, status: "هم‌پیمان", online: true, specialty: "خشت و سفال" },
        { id: "v5", name: "اسفراین", chief: "کدخدا کاوه", level: 2, pop: 29, status: "بی‌طرف", online: false, specialty: "دام و پشم" }
      ],
      chats: {
        v1: [
          { from: "کدخدا بهرام", text: "درود بر کدخدای آبادینو! اگر چوب نیاز داشتید کاروان بفرستیم.", time: "۱۰:۲۰" }
        ]
      }
    };
  }

  function saveVillagesData(data) {
    try { localStorage.setItem("abadino_neighbors_v1", JSON.stringify(data)); } catch (e) {}
  }

  function getLandOwnership() {
    try {
      const saved = JSON.parse(localStorage.getItem("abadino_lands_v1") || "null");
      if (saved && Array.isArray(saved.unlockedIds)) return saved;
    } catch (e) {}
    return { unlockedIds: ["center_core", "north_plain", "south_plain"] };
  }

  function saveLandOwnership(data) {
    try { localStorage.setItem("abadino_lands_v1", JSON.stringify(data)); } catch (e) {}
  }

  function performFullSave() {
    try {
      if (window.ABADINO_ECONOMY && typeof window.ABADINO_ECONOMY.save === "function") {
        window.ABADINO_ECONOMY.save();
      }
      const now = new Date();
      lastSavedTimeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const snapshot = {
        savedAt: now.toISOString(),
        savedTimeStr: lastSavedTimeStr,
        accountKey: activeAccountKey,
        economy: window.ABADINO_ECONOMY ? window.ABADINO_ECONOMY.getState() : null,
        lands: getLandOwnership(),
        caravans: getCaravanData(),
        neighbors: getVillagesData()
      };
      localStorage.setItem("abadino_full_save_v1", JSON.stringify(snapshot));
      return true;
    } catch (e) {
      return false;
    }
  }

  function loadLastSaveMeta() {
    try {
      const snap = JSON.parse(localStorage.getItem("abadino_full_save_v1") || "null");
      if (snap && snap.savedTimeStr) lastSavedTimeStr = snap.savedTimeStr;
    } catch (e) {}
  }

  function injectStyles() {
    if (styleEl) return;
    styleEl = document.createElement("style");
    styleEl.id = "abadino-hud-styles";
    styleEl.textContent = `
      #ab-hud-root {
        position:fixed; inset:0; z-index:48; pointer-events:none;
        font-family:Vazirmatn,sans-serif; direction:rtl; user-select:none;
      }
      #ab-hud-root * { box-sizing:border-box; }
      .ab-ptr { pointer-events:auto; }
      .ab-hidden { display:none !important; }

      @keyframes abFadeInSlow {
        from { opacity:0; }
        to { opacity:1; }
      }
      @keyframes abPopInSlow {
        0% { opacity:0; transform:scale(0.86) translateY(20px); }
        100% { opacity:1; transform:scale(1) translateY(0); }
      }
      @keyframes abPopoverInSlow {
        0% { opacity:0; transform:translateX(-50%) scale(0.88) translateY(-12px); }
        100% { opacity:1; transform:translateX(-50%) scale(1) translateY(0); }
      }

      #stage-village .map-ctrl-btn {
        width:36px !important; height:36px !important; border-radius:12px !important;
        font-size:15px !important; font-weight:900 !important;
        background:linear-gradient(180deg, #52361c 0%, #2a1a0c 52%, #180e06 100%) !important;
        border:2px solid #f5c156 !important;
        box-shadow:0 6px 14px rgba(0,0,0,0.78), inset 0 2px 0 rgba(255,250,220,0.48), inset 0 -2px 4px rgba(0,0,0,0.5) !important;
        transition:transform 0.12s ease !important;
      }
      #stage-village .map-ctrl-btn:active { transform:scale(0.91) !important; }

      .ab-top-center {
        position:fixed; top:7px; left:50%; transform:translateX(-50%);
        display:flex; align-items:center; gap:5px;
        padding:3.5px 10px; border-radius:14px;
        background:linear-gradient(180deg, #432d19 0%, #24160b 52%, #140c06 100%);
        border:2px solid #eab346;
        box-shadow:0 7px 20px rgba(0,0,0,0.78), inset 0 1.5px 0 rgba(255,248,215,0.42), inset 0 -2px 5px rgba(0,0,0,0.55);
        color:#fff9eb; font-size:10.5px; font-weight:900; white-space:nowrap;
        z-index:52;
      }
      .ab-stat-chip {
        display:flex; align-items:center; gap:3.5px;
        padding:2px 4px; border-radius:8px;
        transition:background 0.15s ease, transform 0.12s ease;
      }
      .ab-stat-chip.clickable { cursor:pointer; }
      .ab-stat-chip.clickable:active { background:rgba(255,235,170,0.2); transform:scale(0.95); }
      .ab-stat-chip svg { width:16px; height:16px; filter:drop-shadow(0 2px 2px rgba(0,0,0,0.75)); }
      .ab-sep { width:1.5px; height:14px; background:linear-gradient(180deg, transparent, rgba(245,185,66,0.55), transparent); }

      .ab-right-stack {
        position:fixed; top:45px; right:12px;
        display:flex; flex-direction:column; gap:6px;
        align-items:flex-start;
        z-index:50;
      }
      .ab-clash-bar {
        position:relative; width:118px; height:21px;
        background:linear-gradient(180deg, #130c07 0%, #2a1d13 100%);
        border:2px solid #8a6234; border-radius:9px;
        box-shadow:0 5px 12px rgba(0,0,0,0.78), inset 0 2px 6px rgba(0,0,0,0.92), 0 0 0 1px rgba(0,0,0,0.5);
        padding:2px; display:flex; align-items:center;
        cursor:pointer; transition:transform 0.12s ease, border-color 0.15s ease;
      }
      .ab-clash-bar:active { transform:scale(0.95); border-color:#fde047; }
      .ab-clash-fill {
        position:relative; height:100%; border-radius:6px;
        transition:width 0.3s ease;
        box-shadow:inset 0 -2px 4px rgba(0,0,0,0.4), 0 0 8px rgba(255,255,255,0.16);
      }
      .ab-clash-fill::after {
        content:""; position:absolute; top:1px; left:2px; right:2px; height:48%;
        border-radius:4px;
        background:linear-gradient(180deg, rgba(255,255,255,0.72), rgba(255,255,255,0.06));
      }
      .ab-fill-lvl { background:linear-gradient(180deg, #38bdf8, #0284c7); }
      .ab-fill-coin { background:linear-gradient(180deg, #fde047, #ca8a04); }
      .ab-fill-water { background:linear-gradient(180deg, #67e8f9, #0284c7); }
      .ab-fill-oil { background:linear-gradient(180deg, #a8a29e, #292524); }
      .ab-fill-storage { background:linear-gradient(180deg, #f59e0b, #92400e); }

      .ab-clash-val {
        position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
        padding-right:12px; font-size:10px; font-weight:900; color:#fff;
        text-shadow:0 1.5px 2px #000, 0 0 4px #000; z-index:2;
      }
      .ab-clash-ico {
        position:absolute; right:-10px; top:50%; transform:translateY(-50%);
        width:25px; height:25px; z-index:3;
        filter:drop-shadow(0 3px 4px rgba(0,0,0,0.85));
      }

      .ab-drawer-corner {
        position:fixed; top:0; left:0; z-index:65;
        direction:ltr;
        display:flex; flex-direction:column; align-items:flex-start;
        transform:translate3d(0, calc(-100% + 24px), 0);
        transition:transform 0.65s cubic-bezier(0.16, 1, 0.3, 1);
        will-change:transform;
        backface-visibility:hidden;
      }
      .ab-drawer-corner.open {
        transform:translate3d(0, 0, 0);
      }

      .ab-drawer-panel {
        direction:rtl;
        position:relative;
        width:224px;
        display:flex; flex-direction:column; gap:7px;
        padding:11px 10px 12px;
        background:
          radial-gradient(circle at 15% 20%, rgba(56, 189, 248, 0.14), transparent 55%),
          radial-gradient(circle at 85% 80%, rgba(245, 158, 11, 0.16), transparent 60%),
          repeating-linear-gradient(135deg, rgba(255,255,255,0.025) 0px, rgba(255,255,255,0.025) 2px, transparent 2px, transparent 6px),
          linear-gradient(180deg, #242124 0%, #151316 55%, #0c0b0d 100%);
        border:2px solid #eab308;
        border-top:none;
        border-left:none;
        border-radius:0 0 18px 0;
        box-shadow:
          0 18px 38px rgba(0, 0, 0, 0.92),
          0 0 18px rgba(234, 179, 8, 0.32),
          0 0 28px rgba(56, 189, 248, 0.22),
          inset 0 0 0 1.5px rgba(56, 189, 248, 0.45),
          inset 0 -8px 18px rgba(0, 0, 0, 0.7);
      }
      .ab-drawer-panel::before {
        content:""; position:absolute; left:14px; right:14px; bottom:3px; height:2px;
        border-radius:999px;
        background:linear-gradient(90deg, transparent, #38bdf8, #fde047, #38bdf8, transparent);
        box-shadow:0 0 8px #38bdf8;
      }

      .ab-drawer-header {
        display:flex; align-items:center; justify-content:space-between;
        padding:2px 4px 6px;
        border-bottom:1px solid rgba(250, 204, 21, 0.28);
        font-size:10.5px; font-weight:900; color:#fde047;
        text-shadow:0 0 8px rgba(250, 204, 21, 0.55);
      }
      .ab-drawer-badge {
        padding:1px 6px; border-radius:6px;
        background:rgba(56, 189, 248, 0.16);
        border:1px solid rgba(56, 189, 248, 0.55);
        color:#7dd3fc; font-size:9px;
        box-shadow:0 0 8px rgba(56, 189, 248, 0.35);
      }

      .ab-drawer-item {
        position:relative;
        display:flex; align-items:center; gap:9px;
        padding:8px 10px 8px 9px;
        border-radius:12px;
        background:
          linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0.015) 50%, rgba(0,0,0,0.35) 100%),
          linear-gradient(180deg, #2d292e 0%, #19171a 100%);
        border:1.5px solid rgba(234, 179, 8, 0.45);
        box-shadow:
          0 5px 12px rgba(0, 0, 0, 0.65),
          inset 0 1px 0 rgba(255, 255, 255, 0.2),
          inset 0 0 10px rgba(0, 0, 0, 0.55);
        color:#fffbeb; font-family:inherit;
        cursor:pointer; text-align:right;
        overflow:hidden;
        transition:transform 0.14s ease, border-color 0.18s ease, box-shadow 0.18s ease;
      }
      .ab-drawer-item::before {
        content:""; position:absolute; top:6px; bottom:6px; right:3px; width:3px;
        border-radius:999px;
        background:var(--neon-col, #38bdf8);
        box-shadow:0 0 8px var(--neon-col, #38bdf8), 0 0 14px var(--neon-col, #38bdf8);
      }
      .ab-drawer-item::after {
        content:""; position:absolute; inset:0;
        background:linear-gradient(115deg, transparent 35%, rgba(255,255,255,0.09) 50%, transparent 65%);
        pointer-events:none;
      }
      .ab-drawer-item:active {
        transform:scale(0.96);
        border-color:var(--neon-col, #fde047);
        box-shadow:0 0 14px var(--neon-col, rgba(250,204,21,0.55)), inset 0 0 12px rgba(255,255,255,0.14);
      }

      .ab-di-ico {
        width:28px; height:28px; flex-shrink:0;
        display:flex; align-items:center; justify-content:center;
        border-radius:9px; font-size:15px;
        background:radial-gradient(circle at 30% 30%, rgba(255,255,255,0.16), rgba(0,0,0,0.55));
        border:1px solid rgba(255,255,255,0.22);
        box-shadow:0 0 10px rgba(0,0,0,0.6), inset 0 0 6px var(--neon-col, rgba(56,189,248,0.35));
      }
      .ab-di-txt { display:flex; flex-direction:column; gap:1px; min-width:0; }
      .ab-di-title { font-size:11.5px; font-weight:900; color:#fff8e7; text-shadow:0 1px 2px #000; white-space:nowrap; }
      .ab-di-sub { font-size:9.3px; font-weight:600; color:#cbd5e1; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }

      .ab-drawer-knob {
        position:relative;
        margin-left:0;
        height:24px;
        padding:0 9px 1px 8px;
        display:flex; align-items:center; justify-content:center; gap:4px;
        background:
          radial-gradient(circle at 50% 0%, rgba(254, 240, 138, 0.32), transparent 70%),
          linear-gradient(180deg, #29252c 0%, #161418 65%, #0b0a0c 100%);
        border:1.8px solid #facc15;
        border-top:none;
        border-left:none;
        border-radius:0 0 11px 0;
        color:#fef08a; font-family:inherit; font-size:10px; font-weight:900;
        line-height:1; cursor:pointer;
        box-shadow:
          0 5px 12px rgba(0, 0, 0, 0.85),
          0 0 10px rgba(250, 204, 21, 0.4),
          inset 0 -2px 4px rgba(56, 189, 248, 0.45);
        transition:transform 0.14s ease, box-shadow 0.18s ease;
      }
      .ab-drawer-knob:active {
        transform:scale(0.94);
        box-shadow:0 3px 10px rgba(0,0,0,0.8), 0 0 16px rgba(56,189,248,0.75);
      }
      .ab-knob-dot {
        width:5px; height:5px; border-radius:50%;
        background:#38bdf8;
        box-shadow:0 0 6px #38bdf8;
      }
      #ab-drawer-arrow {
        color:#fde047;
        text-shadow:0 0 6px rgba(253, 224, 71, 0.8);
      }

      .ab-build-dock {
        position:fixed; bottom:16px; right:14px; z-index:55;
      }
      .ab-build-btn {
        display:flex; align-items:center; gap:8px;
        padding:10px 15px; border-radius:16px;
        background:
          radial-gradient(circle at 20% 20%, rgba(250, 204, 21, 0.22), transparent 60%),
          linear-gradient(180deg, #2b262d 0%, #171418 55%, #0d0b0e 100%);
        border:2px solid #facc15;
        color:#fffbeb; font-family:inherit; cursor:pointer;
        box-shadow:
          0 10px 24px rgba(0, 0, 0, 0.85),
          0 0 16px rgba(250, 204, 21, 0.35),
          inset 0 1.5px 0 rgba(255, 255, 255, 0.32),
          inset 0 -2px 6px rgba(56, 189, 248, 0.35);
        transition:transform 0.15s ease, box-shadow 0.2s ease;
      }
      .ab-build-btn:active {
        transform:scale(0.94);
        box-shadow:0 4px 14px rgba(0,0,0,0.85), 0 0 22px rgba(250,204,21,0.65);
      }
      .ab-build-ico {
        width:28px; height:28px; border-radius:10px;
        display:flex; align-items:center; justify-content:center;
        font-size:16px;
        background:linear-gradient(180deg, #eab308, #a16207);
        border:1px solid #fef08a;
        box-shadow:0 2px 8px rgba(0,0,0,0.5);
      }
      .ab-build-txt { display:flex; flex-direction:column; align-items:flex-start; line-height:1.2; }
      .ab-build-title { font-size:12.5px; font-weight:900; color:#fde68a; }
      .ab-build-sub { font-size:9.5px; color:#cbd5e1; }

      .ab-popover {
        position:fixed; top:46px; left:50%; transform:translateX(-50%);
        width:min(320px, 90vw); z-index:70;
        background:linear-gradient(180deg, #332214 0%, #191009 100%);
        border:2px solid #eab346; border-radius:16px;
        padding:12px 14px; color:#fff8e7;
        box-shadow:0 16px 38px rgba(0,0,0,0.85), inset 0 1.5px 0 rgba(255,245,205,0.3);
        animation:abPopoverInSlow 0.68s cubic-bezier(0.16, 1, 0.3, 1);
      }
      .ab-pop-head {
        display:flex; align-items:center; justify-content:space-between;
        border-bottom:1px solid rgba(245,185,66,0.28); padding-bottom:6px; margin-bottom:8px;
      }
      .ab-pop-title { font-size:13.5px; font-weight:900; color:#fde047; display:flex; align-items:center; gap:6px; }
      .ab-pop-close {
        width:26px; height:26px; border-radius:8px; border:1px solid rgba(245,185,66,0.45);
        background:rgba(255,255,255,0.08); color:#fff; font-size:13px; font-weight:900; cursor:pointer;
      }
      .ab-pop-row {
        display:flex; justify-content:space-between; align-items:center;
        font-size:11.5px; padding:4px 0; border-bottom:1px dashed rgba(255,255,255,0.08);
      }
      .ab-pop-row:last-child { border-bottom:none; }
      .ab-tag-pos { color:#86efac; font-weight:800; }
      .ab-tag-neg { color:#fca5a5; font-weight:800; }
      .ab-pop-note { margin-top:7px; font-size:11px; color:#e7dcc8; line-height:1.65; background:rgba(0,0,0,0.25); padding:6px 8px; border-radius:9px; }

      .ab-modal-bg {
        position:fixed; inset:0; background:rgba(8,6,4,0.76);
        display:flex; align-items:center; justify-content:center; padding:14px; z-index:90;
        backdrop-filter:blur(2px);
        animation:abFadeInSlow 0.68s ease;
      }
      .ab-modal-box {
        width:100%; max-width:450px; max-height:85vh; overflow-y:auto;
        background:linear-gradient(180deg, #322215, #150f0a);
        border:2px solid #eab346; border-radius:18px; padding:14px 16px; color:#fdf5e6;
        box-shadow:0 20px 50px rgba(0,0,0,0.88), inset 0 1.5px 0 rgba(255,242,195,0.28);
        animation:abPopInSlow 0.72s cubic-bezier(0.16, 1, 0.3, 1);
      }
      .ab-modal-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; border-bottom:1px solid rgba(245,185,66,0.28); padding-bottom:9px; }
      .ab-modal-title { font-size:15px; font-weight:900; color:#ffd97d; margin:0; }
      .ab-close-x { width:32px; height:32px; border-radius:10px; border:1.5px solid rgba(245,185,66,0.55); background:linear-gradient(180deg, rgba(255,255,255,0.14), rgba(255,255,255,0.04)); color:#fff8e7; cursor:pointer; font-size:15px; font-weight:900; display:flex; align-items:center; justify-content:center; }
      .ab-close-x:active { transform:scale(0.92); }
      .ab-row-item { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:9px 11px; border-radius:12px; background:rgba(255,255,255,0.055); border:1px solid rgba(245,185,66,0.16); margin-bottom:7px; font-size:12px; }
      .ab-sec-label { font-size:11px; font-weight:800; color:#facc15; margin:6px 2px 6px; opacity:0.9; }
      .ab-tabs { display:flex; gap:6px; margin-bottom:10px; }
      .ab-tab-btn { flex:1; padding:7px 6px; border-radius:10px; border:1px solid rgba(245,185,66,0.35); background:rgba(255,255,255,0.06); color:#e7dcc8; font-family:inherit; font-size:11px; font-weight:800; cursor:pointer; }
      .ab-tab-btn.active { background:linear-gradient(180deg, #eab308, #a16207); color:#fff; border-color:#fef08a; }

      .ab-menu-grid { display:grid; grid-template-columns:1fr 1fr; gap:9px; margin-top:4px; }
      .ab-menu-card {
        display:flex; flex-direction:column; align-items:flex-start; gap:5px;
        padding:12px 11px; border-radius:13px;
        background:linear-gradient(180deg, rgba(255,255,255,0.11), rgba(255,255,255,0.03));
        border:1.5px solid rgba(245,185,66,0.42);
        color:#fff9eb; font-family:inherit; cursor:pointer; text-align:right;
        box-shadow:0 5px 12px rgba(0,0,0,0.42);
        transition:transform 0.14s ease, background 0.16s ease;
      }
      .ab-menu-card:active { transform:scale(0.96); background:rgba(245,185,66,0.2); }
      .ab-menu-card .mc-title { font-size:12.5px; font-weight:900; color:#fde68a; }
      .ab-menu-card .mc-sub { font-size:10px; color:#d6cbb8; line-height:1.45; }
      .ab-menu-card.full-row { grid-column:1 / -1; align-items:center; text-align:center; }
      .ab-menu-card.danger { border-color:rgba(248,113,113,0.52); background:linear-gradient(180deg, rgba(185,28,28,0.28), rgba(127,29,29,0.14)); }
      .ab-menu-card.danger .mc-title { color:#fecaca; }

      .ab-slider-wrap { display:flex; align-items:center; gap:8px; width:56%; }
      .ab-slider { width:100%; accent-color:#eab308; cursor:pointer; }

      .ab-textarea, .ab-select, .ab-input {
        width:100%; padding:8px 10px; border-radius:11px;
        background:rgba(12,8,5,0.78); border:1.5px solid rgba(245,185,66,0.4);
        color:#fff8e7; font-family:inherit; font-size:12px; margin-bottom:8px;
      }
      .ab-btn-gold { padding:7px 12px; border-radius:10px; border:1px solid #fde68a; background:linear-gradient(180deg, #e59a2c, #96520b); color:#fff; font-family:inherit; font-size:11px; font-weight:800; cursor:pointer; box-shadow:0 3px 8px rgba(0,0,0,0.45); }
      .ab-btn-gold:disabled { opacity:0.45; cursor:not-allowed; }
      .ab-btn-dark { padding:7px 12px; border-radius:10px; border:1px solid rgba(245,185,66,0.45); background:rgba(255,255,255,0.08); color:#fde68a; font-family:inherit; font-size:11px; font-weight:800; cursor:pointer; }
      .ab-btn-danger { padding:7px 12px; border-radius:10px; border:1px solid #fca5a5; background:linear-gradient(180deg, #dc2626, #991b1b); color:#fff; font-family:inherit; font-size:11px; font-weight:800; cursor:pointer; }
      .ab-toast { position:fixed; top:48px; left:50%; transform:translateX(-50%); z-index:99; padding:6px 14px; border-radius:11px; background:rgba(20,83,45,0.95); border:1px solid #4ade80; color:#fff; font-size:11.5px; font-weight:800; box-shadow:0 8px 20px rgba(0,0,0,0.5); }
      .ab-toast.err { background:rgba(127,29,29,0.96); border-color:#f87171; }
    `;
    document.head.appendChild(styleEl);
  }

  function toast(msg, isError = false) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.className = "ab-toast ab-ptr" + (isError ? " err" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { if (toastEl) toastEl.classList.add("ab-hidden"); }, 2700);
  }

  function syncDrawer() {
    const corner = hudRoot && hudRoot.querySelector("#ab-drawer-corner");
    const arrow = hudRoot && hudRoot.querySelector("#ab-drawer-arrow");
    if (!corner || !arrow) return;
    corner.classList.toggle("open", isDrawerOpen);
    arrow.textContent = isDrawerOpen ? "▲" : "▼";
  }

  function closePopover() {
    activePopover = null;
    if (popoverEl) popoverEl.classList.add("ab-hidden");
  }

  function openStatPopover(kind) {
    if (!popoverEl || !window.ABADINO_ECONOMY) return;
    if (activePopover === kind) { closePopover(); return; }
    activePopover = kind;

    const eco = window.ABADINO_ECONOMY;
    const st = eco.getState();
    const buildings = st.buildings || [];
    let title = "";
    let body = "";

    if (kind === "pop") {
      const houses = buildings.filter(b => b.type === "house").length;
      const freeBeds = Math.max(0, st.populationCap - st.population);
      title = "👥 وضعیت جمعیت آبادی";
      body = `
        <div class="ab-pop-row"><span>جمعیت فعلی</span><strong>${toFa(st.population)} نفر</strong></div>
        <div class="ab-pop-row"><span>ظرفیت کل سکونت</span><strong>${toFa(st.populationCap)} نفر</strong></div>
        <div class="ab-pop-row"><span>تعداد خانه‌های ساخته‌شده</span><strong>${toFa(houses)} خانه</strong></div>
        <div class="ab-pop-row"><span>جای خالی برای مهاجران</span><strong>${toFa(freeBeds)} نفر</strong></div>
        <div class="ab-pop-note">${
          st.populationCap === 0
            ? "هنوز خانه‌ای ساخته نشده است. با ساخت خانه، جمعیت و ظرفیت سکونت در آبادی شکل می‌گیرد."
            : (st.water > 10 && st.storage.food > 5
                ? "آب و نان کافی است؛ با داشتن جای خالی، جمعیت به‌مرور رشد می‌کند."
                : "کمبود آب یا نان مانع ورود ساکنان جدید شده است.")
        }</div>
      `;
    } else if (kind === "worker") {
      const free = Math.max(0, st.buildersTotal - st.buildersBusy);
      title = "🔨 وضعیت کارگران و بناها";
      body = `
        <div class="ab-pop-row"><span>کارگران آماده به کار</span><strong class="ab-tag-pos">${toFa(free)} نفر</strong></div>
        <div class="ab-pop-row"><span>کارگران مشغول ساخت‌وساز</span><strong>${toFa(st.buildersBusy)} نفر</strong></div>
        <div class="ab-pop-row"><span>کل کارگران آبادی</span><strong>${toFa(st.buildersTotal)} نفر</strong></div>
        <div class="ab-pop-note">تعداد کارگران فعال وابسته به سطح و پیشرفت آبادی است و هنگام ساخت سازه‌ها به کار گرفته می‌شوند.</div>
      `;
    } else if (kind === "happy") {
      const hasMosque = buildings.some(b => b.type === "mosque");
      const hasTower = buildings.some(b => b.type === "watchtower");
      const posList = [];
      const negList = [];

      if (st.water > 15) posList.push("✓ دسترسی مناسب به آب زلال");
      else negList.push("✕ کمبود شدید آب در آبادی");

      if (st.storage.food > 10) posList.push("✓ تأمین گندم و نان اهالی");
      else negList.push("✕ کمبود آذوقه و نان در انبار");

      if (hasMosque) posList.push("✓ آرامش معنوی (وجود مسجد)");
      if (hasTower) posList.push("✓ امنیت محله‌ها (برج داروغه)");

      if (st.taxRate <= 10) posList.push(`✓ مالیات منصفانه (${toFa(st.taxRate)}٪)`);
      else negList.push(`✕ مالیات سنگین (${toFa(st.taxRate)}٪) باعث نارضایتی است`);

      if (st.populationCap === 0) negList.push("✕ هنوز خانه‌ای برای سکونت ساخته نشده است");

      title = `😊 رضایت مردم (${toFa(st.satisfaction)}٪)`;
      body = `
        <div style="font-size:11.5px;margin-bottom:6px;">
          <div style="color:#86efac;font-weight:800;margin-bottom:3px;">دلایل رضایت مردم:</div>
          ${posList.length ? posList.map(x => `<div style="padding:2px 0;">${x}</div>`).join("") : `<div style="color:#cbd5e1;">فعلاً عامل مثبت ویژه‌ای ثبت نشده است.</div>`}
        </div>
        <div style="font-size:11.5px;">
          <div style="color:#fca5a5;font-weight:800;margin-bottom:3px;">دلایل کاهش رضایت:</div>
          ${negList.length ? negList.map(x => `<div style="padding:2px 0;">${x}</div>`).join("") : `<div style="color:#86efac;">هیچ مشکل یا نارضایتی جدی وجود ندارد!</div>`}
        </div>
      `;
    }

    popoverEl.innerHTML = `
      <div class="ab-pop-head">
        <span class="ab-pop-title">${title}</span>
        <button class="ab-pop-close" id="ab-pop-x">✕</button>
      </div>
      <div>${body}</div>
    `;
    popoverEl.querySelector("#ab-pop-x").addEventListener("click", closePopover);
    popoverEl.classList.remove("ab-hidden");
  }

  function openResourceModal(resKey) {
    if (!window.ABADINO_ECONOMY) return;
    const eco = window.ABADINO_ECONOMY;
    const st = eco.getState();

    if (resKey === "storage") {
      openTreasury();
      return;
    }

    if (resKey === "level") {
      openModal(`⭐ سطح آبادی (سطح ${toFa(st.level)})`, `
        <div class="ab-row-item"><span>امتیاز تجربه فعلی</span><strong>${toFa(st.xp)} / ${toFa(st.xpNext)}</strong></div>
        <div class="ab-row-item"><span>تعداد بناهای فعال</span><strong>${toFa((st.buildings || []).length)} سازه</strong></div>
        <div class="ab-row-item"><span>ظرفیت کارگران</span><strong>${toFa(st.buildersTotal)} بنا</strong></div>
        <div class="ab-pop-note">با ساخت سازه‌ها، انجام فعالیت‌های اقتصادی و توسعه آبادی، سطح و تجربه شما ارتقا می‌یابد.</div>
      `);
    } else if (resKey === "coins") {
      const dailyTax = Math.round(st.population * (st.taxRate * 0.45));
      openModal("🪙 خزانه سکه و مالیات", `
        <div class="ab-row-item"><span>موجودی خزانه</span><strong>${toFa(st.coins)} / ${toFa(st.coinsCap)} سکه</strong></div>
        <div class="ab-row-item"><span>درآمد مالیات روزانه</span><strong class="ab-tag-pos">+${toFa(dailyTax)} سکه</strong></div>
        <div class="ab-row-item"><span>نرخ فعلی مالیات</span><strong>${toFa(st.taxRate)}٪</strong></div>
        <div style="display:flex;justify-content:flex-end;margin-top:8px;">
          <button class="ab-btn-gold" id="ab-go-treasury">مدیریت خزانه و تغییر مالیات</button>
        </div>
      `).querySelector("#ab-go-treasury").addEventListener("click", openTreasury);
    } else if (resKey === "water") {
      openModal("💧 ذخایر آب زلال", `
        <div class="ab-row-item"><span>ذخیره فعلی آب</span><strong>${toFa(st.water)} / ${toFa(st.waterCap)} واحد</strong></div>
        <div class="ab-row-item"><span>مصرف روزانه اهالی و مزارع</span><strong class="ab-tag-neg">-${toFa(Math.max(0, Math.round(st.population * 0.4)))} واحد</strong></div>
        <div class="ab-pop-note">آب از قنات و سازه‌های آبی تامین می‌شود و برای رشد آبادی و اهالی ضروری است.</div>
      `);
    } else if (resKey === "oil") {
      openModal("🛢️ ذخایر نفت و سوخت", `
        <div class="ab-row-item"><span>ذخیره فعلی نفت</span><strong>${toFa(st.fuel)} / ${toFa(st.fuelCap)} بشکه</strong></div>
        <div class="ab-row-item"><span>وضعیت مصرف</span><strong>روشنایی شب و کارگاه‌ها</strong></div>
        <div class="ab-pop-note">سوخت برای روشنایی و کارگاه‌ها به کار می‌رود و از مسیر تجارت و تولید تامین می‌شود.</div>
      `);
    }
  }

  function openBuildModal(cat = "residential") {
    const box = openModal("🏛️ ساخت‌وساز و عمران", `
      <div class="ab-tabs">
        <button class="ab-tab-btn ${cat === "residential" ? "active" : ""}" data-c="residential">مسکونی</button>
        <button class="ab-tab-btn ${cat === "production" ? "active" : ""}" data-c="production">تولیدی</button>
        <button class="ab-tab-btn ${cat === "public" ? "active" : ""}" data-c="public">عمومی</button>
        <button class="ab-tab-btn ${cat === "defense" ? "active" : ""}" data-c="defense">دفاعی</button>
      </div>
      <div style="padding:26px 12px;text-align:center;border-radius:14px;background:rgba(0,0,0,0.28);border:1px dashed rgba(245,185,66,0.35);">
        <div style="font-size:26px;margin-bottom:6px;">🏗️</div>
        <div style="font-size:12.5px;font-weight:900;color:#fde68a;margin-bottom:4px;">فهرست سازه‌های این بخش در حال آماده‌سازی است</div>
        <div style="font-size:11px;color:#cbd5e1;line-height:1.6;">به‌زودی سازه‌های سه‌بعدی این دسته یکی‌یکی اضافه می‌شوند.</div>
      </div>
    `);
    box.querySelectorAll(".ab-tab-btn").forEach(b => b.addEventListener("click", () => openBuildModal(b.dataset.c)));
  }

  function buildHUD() {
    if (hudRoot) return;
    injectStyles();
    loadLastSaveMeta();
    const stage = document.getElementById("stage-village") || document.body;

    isDrawerOpen = false;

    hudRoot = document.createElement("div");
    hudRoot.id = "ab-hud-root";
    hudRoot.innerHTML = `
      <div class="ab-top-center ab-ptr" id="ab-top-center">
        <div class="ab-stat-chip clickable" id="ab-chip-pop" title="جمعیت">${SVG_ICONS.pop}<span id="ab-st-pop">۰/۰</span></div>
        <div class="ab-sep"></div>
        <div class="ab-stat-chip clickable" id="ab-chip-wrk" title="کارگر">${SVG_ICONS.worker}<span id="ab-st-wrk">۰/۰</span></div>
        <div class="ab-sep"></div>
        <div class="ab-stat-chip clickable" id="ab-chip-sat" title="رضایت">${SVG_ICONS.happy}<span id="ab-st-sat">۰٪</span></div>
        <div class="ab-sep"></div>
        <div class="ab-stat-chip" title="فصل و تاریخ">${SVG_ICONS.calendar}<span id="ab-st-date">بهار • ۱ فروردین ۱۲۸۰</span></div>
      </div>

      <div class="ab-right-stack ab-ptr" id="ab-right-stack">
        <div class="ab-clash-bar" data-res="level" title="جزئیات سطح">
          <div class="ab-clash-ico">${SVG_ICONS.starLevel}</div>
          <div class="ab-clash-fill ab-fill-lvl" id="ab-bar-lvl" style="width:0%;"></div>
          <div class="ab-clash-val" id="ab-val-lvl">سطح ۱</div>
        </div>
        <div class="ab-clash-bar" data-res="coins" title="جزئیات سکه">
          <div class="ab-clash-ico">${SVG_ICONS.coin}</div>
          <div class="ab-clash-fill ab-fill-coin" id="ab-bar-coin" style="width:0%;"></div>
          <div class="ab-clash-val" id="ab-val-coin">۰</div>
        </div>
        <div class="ab-clash-bar" data-res="water" title="جزئیات آب">
          <div class="ab-clash-ico">${SVG_ICONS.waterDrop}</div>
          <div class="ab-clash-fill ab-fill-water" id="ab-bar-water" style="width:0%;"></div>
          <div class="ab-clash-val" id="ab-val-water">۰</div>
        </div>
        <div class="ab-clash-bar" data-res="oil" title="جزئیات نفت">
          <div class="ab-clash-ico">${SVG_ICONS.oilDrop}</div>
          <div class="ab-clash-fill ab-fill-oil" id="ab-bar-oil" style="width:0%;"></div>
          <div class="ab-clash-val" id="ab-val-oil">۰</div>
        </div>
        <div class="ab-clash-bar" data-res="storage" title="خزانه و انبار">
          <div class="ab-clash-ico">${SVG_ICONS.warehouse}</div>
          <div class="ab-clash-fill ab-fill-storage" id="ab-bar-storage" style="width:0%;"></div>
          <div class="ab-clash-val" id="ab-val-storage">انبار ۰٪</div>
        </div>
      </div>

      <div class="ab-drawer-corner ab-ptr" id="ab-drawer-corner">
        <div class="ab-drawer-panel" id="ab-drawer-panel">
          <div class="ab-drawer-header">
            <span>🏛️ دیوان و فرماندهی</span>
            <span class="ab-drawer-badge">آبادینو</span>
          </div>

          <button class="ab-drawer-item" data-act="settings" style="--neon-col:#38bdf8;">
            <span class="ab-di-ico">⚙️</span>
            <span class="ab-di-txt">
              <span class="ab-di-title">تنظیمات و منو</span>
              <span class="ab-di-sub">ذخیره، آموزش، گزارش و خروج</span>
            </span>
          </button>

          <button class="ab-drawer-item" data-act="divan" style="--neon-col:#facc15;">
            <span class="ab-di-ico">📜</span>
            <span class="ab-di-txt">
              <span class="ab-di-title">دیوان کدخدا</span>
              <span class="ab-di-sub">عریضه مردم، محله‌ها و فرمان‌ها</span>
            </span>
          </button>

          <button class="ab-drawer-item" data-act="caravan" style="--neon-col:#fb923c;">
            <span class="ab-di-ico">🐫</span>
            <span class="ab-di-txt">
              <span class="ab-di-title">کاروان‌سرا و تجارت</span>
              <span class="ab-di-sub">اعزام کاروان، سفارش و بازارچه</span>
            </span>
          </button>

          <button class="ab-drawer-item" data-act="villages" style="--neon-col:#4ade80;">
            <span class="ab-di-ico">🏘️</span>
            <span class="ab-di-txt">
              <span class="ab-di-title">آبادی‌ها و همسایگان</span>
              <span class="ab-di-sub">فهرست آبادی‌ها، پیمان و گفت‌وگو</span>
            </span>
          </button>

          <button class="ab-drawer-item" data-act="territory" style="--neon-col:#c084fc;">
            <span class="ab-di-ico">🗺️</span>
            <span class="ab-di-txt">
              <span class="ab-di-title">نقشه زمین‌های آبادی</span>
              <span class="ab-di-sub">زمین‌های آزاد و قطعات قفل‌شده</span>
            </span>
          </button>
        </div>

        <button class="ab-drawer-knob" id="ab-drawer-knob" title="منوی فرماندهی">
          <span class="ab-knob-dot"></span>
          <span id="ab-drawer-arrow">▼</span>
        </button>
      </div>

      <div class="ab-build-dock ab-ptr" id="ab-build-dock">
        <button class="ab-build-btn" id="ab-btn-build">
          <span class="ab-build-ico">🏛️</span>
          <span class="ab-build-txt">
            <span class="ab-build-title">ساخت‌وساز</span>
            <span class="ab-build-sub">فهرست سازه‌ها</span>
          </span>
        </button>
      </div>

      <div class="ab-popover ab-ptr ab-hidden" id="ab-popover"></div>

      <div class="ab-modal-bg ab-ptr ab-hidden" id="ab-modal-bg">
        <div class="ab-modal-box" id="ab-modal-box"></div>
      </div>
      <div class="ab-toast ab-ptr ab-hidden" id="ab-toast"></div>
    `;

    stage.appendChild(hudRoot);
    modalEl = hudRoot.querySelector("#ab-modal-bg");
    popoverEl = hudRoot.querySelector("#ab-popover");
    toastEl = hudRoot.querySelector("#ab-toast");

    syncDrawer();

    hudRoot.querySelector("#ab-chip-pop").addEventListener("click", () => openStatPopover("pop"));
    hudRoot.querySelector("#ab-chip-wrk").addEventListener("click", () => openStatPopover("worker"));
    hudRoot.querySelector("#ab-chip-sat").addEventListener("click", () => openStatPopover("happy"));
    hudRoot.querySelector("#ab-btn-build").addEventListener("click", () => openBuildModal("residential"));

    hudRoot.querySelectorAll(".ab-clash-bar").forEach(bar => {
      bar.addEventListener("click", () => openResourceModal(bar.dataset.res));
    });

    hudRoot.querySelector("#ab-drawer-knob").addEventListener("click", () => {
      closePopover();
      isDrawerOpen = !isDrawerOpen;
      syncDrawer();
    });

    hudRoot.querySelectorAll(".ab-drawer-item").forEach(btn => {
      btn.addEventListener("click", () => {
        isDrawerOpen = false;
        syncDrawer();
        const act = btn.dataset.act;
        if (act === "settings") openQuickMenu();
        else if (act === "divan") openDivanModal();
        else if (act === "caravan") openCaravanModal("incoming");
        else if (act === "villages") openVillagesModal();
        else if (act === "territory") openTerritoryMapModal();
      });
    });

    modalEl.addEventListener("click", e => {
      if (e.target === modalEl && !isModalLocked) closeModal();
    });

    if (window.ABADINO_ECONOMY) {
      unsubEco = window.ABADINO_ECONOMY.subscribe(renderHUD);
      renderHUD(window.ABADINO_ECONOMY.getState());
    }
  }

  function renderHUD(st) {
    if (!hudRoot || !st || !window.ABADINO_ECONOMY) return;
    const eco = window.ABADINO_ECONOMY;

    const hasAnyHouse = Array.isArray(st.buildings) && st.buildings.some(b => b.type === "house");
    const effectivePopCap = hasAnyHouse ? Math.max(0, Number(st.populationCap) || 0) : 0;
    const effectivePop = hasAnyHouse ? Math.min(effectivePopCap, Math.max(0, Number(st.population) || 0)) : 0;

    const xpPct = Math.min(100, Math.max(0, Math.round(((Number(st.xp) || 0) / Math.max(1, Number(st.xpNext) || 100)) * 100)));
    const coinPct = Math.min(100, Math.max(0, Math.round(((Number(st.coins) || 0) / Math.max(1, Number(st.coinsCap) || 1000)) * 100)));
    const waterPct = Math.min(100, Math.max(0, Math.round(((Number(st.water) || 0) / Math.max(1, Number(st.waterCap) || 100)) * 100)));
    const fuelPct = Math.min(100, Math.max(0, Math.round(((Number(st.fuel) || 0) / Math.max(1, Number(st.fuelCap) || 100)) * 100)));
    const storageUsed = eco.getStorageUsed ? eco.getStorageUsed() : 0;
    const storagePct = Math.min(100, Math.max(0, Math.round((storageUsed / Math.max(1, Number(st.storageCap) || 100)) * 100)));
    const season = eco.SEASONS[st.seasonIndex] || eco.SEASONS[0];

    hudRoot.querySelector("#ab-bar-lvl").style.width = `${xpPct}%`;
    hudRoot.querySelector("#ab-val-lvl").textContent = `سطح ${toFa(st.level || 1)}`;

    hudRoot.querySelector("#ab-bar-coin").style.width = `${coinPct}%`;
    hudRoot.querySelector("#ab-val-coin").textContent = toFa(st.coins || 0);

    hudRoot.querySelector("#ab-bar-water").style.width = `${waterPct}%`;
    hudRoot.querySelector("#ab-val-water").textContent = toFa(st.water || 0);

    hudRoot.querySelector("#ab-bar-oil").style.width = `${fuelPct}%`;
    hudRoot.querySelector("#ab-val-oil").textContent = toFa(st.fuel || 0);

    hudRoot.querySelector("#ab-bar-storage").style.width = `${storagePct}%`;
    hudRoot.querySelector("#ab-val-storage").textContent = `انبار ${toFa(storagePct)}٪`;

    const freeBuilders = Math.max(0, (Number(st.buildersTotal) || 0) - (Number(st.buildersBusy) || 0));
    hudRoot.querySelector("#ab-st-pop").textContent = `${toFa(effectivePop)}/${toFa(effectivePopCap)}`;
    hudRoot.querySelector("#ab-st-wrk").textContent = `${toFa(freeBuilders)}/${toFa(st.buildersTotal || 0)}`;
    hudRoot.querySelector("#ab-st-sat").textContent = `${toFa(st.satisfaction || 0)}٪`;
    hudRoot.querySelector("#ab-st-date").textContent = `${season.name} • ${toFa(eco.getDateString())}`;
  }

  function openModal(title, html, locked = false) {
    closePopover();
    isModalLocked = locked;
    const box = hudRoot.querySelector("#ab-modal-box");
    const closeBtnHtml = locked ? "" : `<button class="ab-close-x" id="ab-m-close" title="بستن و ادامه بازی">✕</button>`;
    box.innerHTML = `<div class="ab-modal-head"><h3 class="ab-modal-title">${title}</h3>${closeBtnHtml}</div><div>${html}</div>`;
    const closeBtn = box.querySelector("#ab-m-close");
    if (closeBtn) closeBtn.addEventListener("click", closeModal);
    modalEl.classList.remove("ab-hidden");
    return box;
  }
  function closeModal() {
    isModalLocked = false;
    if (modalEl) modalEl.classList.add("ab-hidden");
  }

  function openTutorialVideoModal(isMandatory = false) {
    const box = openModal("🎬 آموزش جامع آبادی", `
      <div style="font-size:11.5px;color:#e7dcc8;margin-bottom:8px;line-height:1.6;">
        ${isMandatory
          ? "خوش آمدید! لطفاً این ویدیوی آموزشی کوتاه را تا پایان تماشا کنید تا با تمام بخش‌های آبادی آشنا شوید."
          : "ویدیوی آموزش کامل مدیریت آبادی، منابع و ساخت‌وساز:"}
      </div>
      <div style="position:relative;border-radius:12px;overflow:hidden;border:1.5px solid rgba(245,185,66,0.45);background:#000;margin-bottom:10px;">
        <video id="ab-tut-video" src="tutorial.mp4" controls playsinline style="width:100%;max-height:52vh;display:block;background:#000;"></video>
        <div id="ab-tut-fallback" class="ab-hidden" style="padding:20px 12px;text-align:center;font-size:11.5px;color:#fde68a;line-height:1.7;">
          فایل ویدیوی آموزش (<strong>tutorial.mp4</strong>) هنوز در پوشه بازی قرار داده نشده است.<br>
          <span style="color:#cbd5e1;font-size:10.5px;">هر زمان فایل tutorial.mp4 را اضافه کنید، به صورت خودکار اینجا پخش می‌شود.</span>
        </div>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        ${isMandatory
          ? `<button class="ab-btn-gold" id="ab-tut-done" disabled style="width:100%;">⏳ پس از پایان ویدیو دکمه ورود فعال می‌شود...</button>`
          : `<button class="ab-btn-dark" id="ab-tut-back">بازگشت به منو</button>`}
      </div>
    `, isMandatory);

    const videoEl = box.querySelector("#ab-tut-video");
    const fallbackEl = box.querySelector("#ab-tut-fallback");
    const doneBtn = box.querySelector("#ab-tut-done");
    const backBtn = box.querySelector("#ab-tut-back");

    const unlockMandatory = () => {
      if (!doneBtn) return;
      doneBtn.disabled = false;
      doneBtn.textContent = "✅ متوجه شدم، ورود به آبادی";
      doneBtn.onclick = () => {
        try { localStorage.setItem("abadino_tutorial_seen_v1", "1"); } catch (e) {}
        closeModal();
      };
    };

    if (videoEl) {
      videoEl.addEventListener("ended", unlockMandatory);
      videoEl.addEventListener("error", () => {
        videoEl.classList.add("ab-hidden");
        if (fallbackEl) fallbackEl.classList.remove("ab-hidden");
        unlockMandatory();
      });
      videoEl.play().catch(() => {});
    }

    if (backBtn) backBtn.addEventListener("click", openQuickMenu);
  }

  function openTreasury() {
    const eco = window.ABADINO_ECONOMY, st = eco.getState();
    const used = eco.getStorageUsed ? eco.getStorageUsed() : 0;
    const dailyTax = Math.round((Number(st.population) || 0) * ((Number(st.taxRate) || 0) * 0.45));

    const box = openModal("📦 خزانه، انبار و مالیات", `
      <div class="ab-sec-label">موجودی کالاهای انبار (${toFa(used)} / ${toFa(st.storageCap || 0)})</div>
      <div class="ab-row-item"><span>🪵 چوب و الوار</span><strong>${toFa((st.storage && st.storage.wood) || 0)} واحد</strong></div>
      <div class="ab-row-item"><span>🧱 خشت و آجر</span><strong>${toFa((st.storage && st.storage.brick) || 0)} واحد</strong></div>
      <div class="ab-row-item"><span>🍞 گندم و نان</span><strong>${toFa((st.storage && st.storage.food) || 0)} واحد</strong></div>

      <div class="ab-sec-label" style="margin-top:10px;">مدیریت مالیات آبادی</div>
      <div class="ab-row-item">
        <span>نرخ مالیات: <strong id="ab-tax-lbl">${toFa(st.taxRate || 0)}٪</strong></span>
        <div class="ab-slider-wrap">
          <input type="range" min="0" max="25" value="${st.taxRate || 0}" class="ab-slider" id="ab-tax-slider">
        </div>
      </div>
      <div class="ab-row-item">
        <span>درآمد تخمینی روزانه</span>
        <strong class="ab-tag-pos" id="ab-tax-inc">+${toFa(dailyTax)} سکه</strong>
      </div>
    `);

    const slider = box.querySelector("#ab-tax-slider");
    slider.addEventListener("input", () => {
      const val = Number(slider.value);
      st.taxRate = val;
      box.querySelector("#ab-tax-lbl").textContent = `${toFa(val)}٪`;
      box.querySelector("#ab-tax-inc").textContent = `+${toFa(Math.round((Number(st.population) || 0) * (val * 0.45)))} سکه`;
      performFullSave();
    });
  }

  function openDivanModal(tab = "petitions") {
    const eco = window.ABADINO_ECONOMY, st = eco.getState();
    const box = openModal("📜 دیوان کدخدا و صدای مردم", `
      <div class="ab-tabs">
        <button class="ab-tab-btn ${tab === "petitions" ? "active" : ""}" data-t="petitions">عریضه اهالی</button>
        <button class="ab-tab-btn ${tab === "mood" ? "active" : ""}" data-t="mood">حال‌وهوای محله‌ها</button>
        <button class="ab-tab-btn ${tab === "decrees" ? "active" : ""}" data-t="decrees">فرمان کدخدا</button>
      </div>
      <div id="ab-divan-body"></div>
    `);

    const body = box.querySelector("#ab-divan-body");
    if (tab === "petitions") {
      body.innerHTML = `
        <div class="ab-row-item" style="flex-direction:column;align-items:flex-start;gap:6px;">
          <div style="display:flex;justify-content:space-between;width:100%;">
            <strong style="color:#fde047;">🥖 استاد باقر (نانوای محله)</strong>
            <span style="font-size:10px;color:#86efac;">پاداش: +۸۰ سکه و رضایت</span>
          </div>
          <p style="margin:0;font-size:11px;color:#e7dcc8;line-height:1.6;">«کدخدا به سلامت باد! انبار گندم برای روزهای آینده کمی خلوت است. اگر ذخیره نان را بالای ۵۰ برسانید، دل اهالی قرص می‌شود.»</p>
          <button class="ab-btn-gold" id="ab-pet-1">رسیدگی و تایید</button>
        </div>
        <div class="ab-row-item" style="flex-direction:column;align-items:flex-start;gap:6px;">
          <div style="display:flex;justify-content:space-between;width:100%;">
            <strong style="color:#fde047;">🐫 سرکاروان جاده ابریشم</strong>
            <span style="font-size:10px;color:#86efac;">پاداش: +۱۲۰ سکه</span>
          </div>
          <p style="margin:0;font-size:11px;color:#e7dcc8;line-height:1.6;">«راه دوطرفه آبادی بسیار هموار شده است. اگر از کاروان‌سرا سفارشی ثبت کنید، در دور بعدی بار ویژه می‌آوریم.»</p>
          <button class="ab-btn-dark" id="ab-pet-2">رفتن به کاروان‌سرا</button>
        </div>
      `;
      body.querySelector("#ab-pet-1").addEventListener("click", () => {
        if ((st.storage && st.storage.food) >= 50) {
          st.coins = (Number(st.coins) || 0) + 80;
          performFullSave();
          toast("خواسته نانوا برآورده شد! +۸۰ سکه دریافت کردید");
        } else {
          toast(`ذخیره نان فعلی ${toFa((st.storage && st.storage.food) || 0)} است (حداقل ۵۰ لازم است)`, true);
        }
      });
      body.querySelector("#ab-pet-2").addEventListener("click", () => openCaravanModal("send"));
    } else if (tab === "mood") {
      body.innerHTML = `
        <div class="ab-row-item"><span>🍞 امنیت غذایی و نان</span><strong class="${((st.storage && st.storage.food) || 0) > 15 ? "ab-tag-pos" : "ab-tag-neg"}">${((st.storage && st.storage.food) || 0) > 15 ? "مطلوب" : "نیازمند توجه"}</strong></div>
        <div class="ab-row-item"><span>💧 آب شرب و قنات</span><strong class="${(Number(st.water) || 0) > 20 ? "ab-tag-pos" : "ab-tag-neg"}">${(Number(st.water) || 0) > 20 ? "زلال و کافی" : "کم‌آبی"}</strong></div>
        <div class="ab-row-item"><span>⚖️ عدالت مالیاتی</span><strong class="${(Number(st.taxRate) || 0) <= 10 ? "ab-tag-pos" : "ab-tag-neg"}">${(Number(st.taxRate) || 0) <= 10 ? "منصفانه" : "سنگین"}</strong></div>
        <div class="ab-row-item"><span>😊 رضایت کلی مردم</span><strong>${toFa(st.satisfaction || 0)}٪</strong></div>
      `;
    } else {
      body.innerHTML = `
        <div class="ab-row-item">
          <div><strong>🎉 جشن و اطعام عمومی</strong><div style="font-size:10px;color:#d6cbb8;">هزینه: ۱۵۰ سکه • افزایش چشمگیر رضایت</div></div>
          <button class="ab-btn-gold" id="ab-dec-feast">صدور فرمان</button>
        </div>
        <div class="ab-row-item">
          <div><strong>🕊️ بخشش مالیات امروز</strong><div style="font-size:10px;color:#d6cbb8;">کاهش موقت مالیات به ۰٪ برای محبوبیت</div></div>
          <button class="ab-btn-dark" id="ab-dec-tax">صدور فرمان</button>
        </div>
      `;
      body.querySelector("#ab-dec-feast").addEventListener("click", () => {
        if ((Number(st.coins) || 0) < 150) { toast("سکه کافی برای جشن ندارید", true); return; }
        st.coins -= 150;
        st.satisfaction = Math.min(100, (Number(st.satisfaction) || 0) + 12);
        performFullSave();
        toast("فرمان جشن عمومی صادر شد! رضایت مردم افزایش یافت");
        openDivanModal("decrees");
      });
      body.querySelector("#ab-dec-tax").addEventListener("click", () => {
        st.taxRate = 0;
        st.satisfaction = Math.min(100, (Number(st.satisfaction) || 0) + 6);
        performFullSave();
        toast("مالیات بخشیده شد و مردم دعاگوی کدخدا شدند");
        openDivanModal("decrees");
      });
    }

    box.querySelectorAll(".ab-tab-btn").forEach(b => b.addEventListener("click", () => openDivanModal(b.dataset.t)));
  }

  function openCaravanModal(tab = "incoming") {
    const eco = window.ABADINO_ECONOMY, st = eco.getState();
    const cvData = getCaravanData();
    const vData = getVillagesData();

    const box = openModal("🐫 کاروان‌سرا و تجارت کلان", `
      <div class="ab-tabs">
        <button class="ab-tab-btn ${tab === "incoming" ? "active" : ""}" data-t="incoming">کاروان‌های در راه</button>
        <button class="ab-tab-btn ${tab === "send" ? "active" : ""}" data-t="send">اعزام و سفارش</button>
        <button class="ab-tab-btn ${tab === "market" ? "active" : ""}" data-t="market">بازارچه محلی</button>
      </div>
      <div id="ab-cv-body"></div>
    `);

    const body = box.querySelector("#ab-cv-body");
    if (tab === "incoming") {
      const inList = cvData.incoming.map(c => `
        <div class="ab-row-item" style="flex-direction:column;align-items:flex-start;gap:4px;">
          <div style="display:flex;justify-content:space-between;width:100%;">
            <strong style="color:#fde047;">🐫 کاروان از ${c.from}</strong>
            <span style="font-size:10.5px;color:#38bdf8;">حدود ${toFa(c.etaMin)} دقیقه دیگر</span>
          </div>
          <div style="font-size:11px;color:#e7dcc8;">محموله همراه: <strong>${c.cargo}</strong></div>
          <div style="font-size:10px;color:#94a3b8;">وضعیت مسیر: ${c.status}</div>
        </div>
      `).join("");

      const outList = cvData.outgoing.length
        ? cvData.outgoing.map(o => `
            <div class="ab-row-item" style="flex-direction:column;align-items:flex-start;gap:3px;">
              <strong style="color:#86efac;">📤 کاروان اعزامی به ${o.to}</strong>
              <span style="font-size:11px;color:#e7dcc8;">سفارش
