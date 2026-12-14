/* =========================================================
   آبادینو | رابط کاربری باکیفیت، گیره گوشه چپ و راهنمای راه (village-hud.js)
   ========================================================= */

window.ABADINO_VILLAGE_HUD = (() => {
  let hudRoot = null;
  let styleEl = null;
  let modalEl = null;
  let toastEl = null;
  let toastTimer = null;
  let unsubEco = null;
  let isDrawerOpen = false;
  let callbacks = {};

  const toFa = s => String(s).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);

  const SVG_ICONS = {
    starLevel: `
      <svg viewBox="0 0 40 40">
        <defs>
          <linearGradient id="abStarGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#fff9c4"/>
            <stop offset="45%" stop-color="#f59e0b"/>
            <stop offset="100%" stop-color="#78350f"/>
          </linearGradient>
        </defs>
        <polygon points="20,2.5 25.4,13.5 37.2,15.2 28.6,23.6 30.7,35.4 20,29.8 9.3,35.4 11.4,23.6 2.8,15.2 14.6,13.5"
          fill="url(#abStarGrad)" stroke="#fef3c7" stroke-width="2" stroke-linejoin="round"/>
        <polygon points="20,8 23.2,14.8 30.6,15.8 25.2,21 26.5,28.4 20,24.9 13.5,28.4 14.8,21 9.4,15.8 16.8,14.8"
          fill="rgba(255,255,255,0.32)"/>
      </svg>`,
    coin: `
      <svg viewBox="0 0 40 40">
        <defs>
          <linearGradient id="abCoinGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fef9c3"/>
            <stop offset="48%" stop-color="#eab308"/>
            <stop offset="100%" stop-color="#713f12"/>
          </linearGradient>
        </defs>
        <circle cx="20" cy="20" r="16" fill="url(#abCoinGrad)" stroke="#fffbeb" stroke-width="2.2"/>
        <circle cx="20" cy="20" r="11" fill="none" stroke="#713f12" stroke-width="1.6" stroke-dasharray="3.5 2.5"/>
        <rect x="18" y="13" width="4" height="14" rx="1.5" fill="#fefce8" opacity="0.92"/>
      </svg>`,
    waterDrop: `
      <svg viewBox="0 0 40 40">
        <defs>
          <linearGradient id="abWaterGrad" x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stop-color="#e0f2fe"/>
            <stop offset="45%" stop-color="#0ea5e9"/>
            <stop offset="100%" stop-color="#075985"/>
          </linearGradient>
        </defs>
        <path d="M20 3.5 C20 3.5 6.5 18.5 6.5 25.5 A13.5 13.5 0 0 0 33.5 25.5 C33.5 18.5 20 3.5 20 3.5 Z"
          fill="url(#abWaterGrad)" stroke="#f0f9ff" stroke-width="2" stroke-linejoin="round"/>
        <ellipse cx="15.2" cy="23.5" rx="2.7" ry="5.2" fill="rgba(255,255,255,0.7)" transform="rotate(-16 15.2 23.5)"/>
      </svg>`,
    oilDrop: `
      <svg viewBox="0 0 40 40">
        <defs>
          <linearGradient id="abOilGrad" x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stop-color="#a8a29e"/>
            <stop offset="45%" stop-color="#292524"/>
            <stop offset="100%" stop-color="#0c0a09"/>
          </linearGradient>
        </defs>
        <path d="M20 3.5 C20 3.5 7 18.5 7 25.5 A13 13 0 0 0 33 25.5 C33 18.5 20 3.5 20 3.5 Z"
          fill="url(#abOilGrad)" stroke="#e7e5e4" stroke-width="2" stroke-linejoin="round"/>
        <ellipse cx="15.2" cy="23.5" rx="2.5" ry="4.8" fill="rgba(255,255,255,0.32)" transform="rotate(-16 15.2 23.5)"/>
      </svg>`,
    turquoiseGem: `
      <svg viewBox="0 0 40 40">
        <defs>
          <linearGradient id="abTurqGem" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#ccfbf1"/>
            <stop offset="50%" stop-color="#14b8a6"/>
            <stop offset="100%" stop-color="#115e59"/>
          </linearGradient>
        </defs>
        <polygon points="20,3.5 34.5,14 28.5,35.5 11.5,35.5 5.5,14" fill="url(#abTurqGem)" stroke="#f0fdfa" stroke-width="2" stroke-linejoin="round"/>
        <polygon points="20,9 28,15 24,29 16,29 12,15" fill="rgba(255,255,255,0.28)"/>
      </svg>`,
    pop: `<svg viewBox="0 0 28 28"><circle cx="14" cy="9" r="5" fill="#fde68a" stroke="#92400e" stroke-width="1.5"/><path d="M5 24 C5 17 23 17 23 24 Z" fill="#f59e0b" stroke="#fef3c7" stroke-width="1.5"/></svg>`,
    worker: `<svg viewBox="0 0 28 28"><path d="M6 16 A8 8 0 0 1 22 16 Z" fill="#fbbf24" stroke="#fffbeb" stroke-width="1.5"/><rect x="4" y="15" width="20" height="3.5" rx="1.5" fill="#d97706"/><circle cx="14" cy="21" r="4" fill="#fde68a"/></svg>`,
    happy: `<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="11" fill="#4ade80" stroke="#dcfce7" stroke-width="1.8"/><circle cx="10" cy="11.5" r="1.5" fill="#14532d"/><circle cx="18" cy="11.5" r="1.5" fill="#14532d"/><path d="M9.5 16.5 Q14 21 18.5 16.5" fill="none" stroke="#14532d" stroke-width="2" stroke-linecap="round"/></svg>`,
    calendar: `<svg viewBox="0 0 28 28"><rect x="4" y="6" width="20" height="18" rx="4" fill="#fef3c7" stroke="#b45309" stroke-width="1.8"/><rect x="4" y="6" width="20" height="6" rx="3" fill="#d97706"/><circle cx="10" cy="17" r="1.5" fill="#78350f"/><circle cx="14" cy="17" r="1.5" fill="#78350f"/><circle cx="18" cy="17" r="1.5" fill="#78350f"/></svg>`
  };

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

      /* دکمه‌های ناوبری پایین چپ: باکیفیت و برجسته */
      #stage-village .map-ctrl-btn {
        width:35px !important; height:35px !important; border-radius:12px !important;
        font-size:14px !important;
        background:linear-gradient(180deg, #422b16 0%, #1a1008 100%) !important;
        border:1.8px solid #f0b849 !important;
        box-shadow:0 6px 15px rgba(0,0,0,0.72), inset 0 1.5px 0 rgba(255,248,215,0.42) !important;
        transition:transform 0.14s ease, box-shadow 0.14s ease !important;
      }
      #stage-village .map-ctrl-btn:active {
        transform:scale(0.92) !important;
        box-shadow:0 2px 6px rgba(0,0,0,0.6) !important;
      }

      /* نوار وضعیت دقیقاً بالا وسط */
      .ab-top-center {
        position:fixed; top:7px; left:50%; transform:translateX(-50%);
        display:flex; align-items:center; gap:6.5px;
        padding:4px 11px; border-radius:14px;
        background:linear-gradient(180deg, rgba(46,31,18,0.96), rgba(18,12,7,0.99));
        border:1.8px solid #dfa43b;
        box-shadow:0 7px 20px rgba(0,0,0,0.72), inset 0 1.5px 0 rgba(255,245,205,0.34);
        color:#fff8e7; font-size:10.5px; font-weight:800; white-space:nowrap;
        z-index:52;
      }
      .ab-stat-chip { display:flex; align-items:center; gap:3.5px; }
      .ab-stat-chip svg { width:15px; height:15px; filter:drop-shadow(0 2px 2px rgba(0,0,0,0.65)); }
      .ab-sep { width:1px; height:13px; background:rgba(245,185,66,0.32); }

      /* نوارهای سه‌بعدی سمت راست زیر نوار وسط */
      .ab-right-stack {
        position:fixed; top:45px; right:10px;
        display:flex; flex-direction:column; gap:5.5px; align-items:flex-end;
        z-index:50;
      }
      .ab-clash-bar {
        position:relative; width:114px; height:20px;
        background:linear-gradient(180deg, #171009 0%, #2b1e14 100%);
        border:1.8px solid #75532e; border-radius:9px;
        box-shadow:0 5px 12px rgba(0,0,0,0.72), inset 0 2px 5px rgba(0,0,0,0.88);
        padding:2px; display:flex; align-items:center;
      }
      .ab-clash-fill {
        position:relative; height:100%; border-radius:6px;
        transition:width 0.3s ease;
        box-shadow:inset 0 -1.5px 3px rgba(0,0,0,0.35), 0 0 8px rgba(255,255,255,0.12);
      }
      .ab-clash-fill::after {
        content:""; position:absolute; top:1px; left:2px; right:2px; height:45%;
        border-radius:4px;
        background:linear-gradient(180deg, rgba(255,255,255,0.66), rgba(255,255,255,0.06));
      }
      .ab-fill-lvl { background:linear-gradient(180deg, #38bdf8, #0284c7); }
      .ab-fill-coin { background:linear-gradient(180deg, #fde047, #ca8a04); }
      .ab-fill-water { background:linear-gradient(180deg, #67e8f9, #0284c7); }
      .ab-fill-oil { background:linear-gradient(180deg, #a8a29e, #292524); }

      .ab-clash-val {
        position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
        padding-right:12px; font-size:10px; font-weight:900; color:#fff;
        text-shadow:0 1.5px 2px #000, 0 0 4px rgba(0,0,0,0.95); z-index:2;
      }
      .ab-clash-ico {
        position:absolute; right:-9px; top:50%; transform:translateY(-50%);
        width:24px; height:24px; z-index:3;
        filter:drop-shadow(0 3px 4px rgba(0,0,0,0.8));
      }
      .ab-gem-only {
        position:relative; min-width:74px; height:20px; padding:0 18px 0 8px;
        background:linear-gradient(180deg, #102b2a, #071717);
        border:1.8px solid #14b8a6; border-radius:9px;
        box-shadow:0 5px 12px rgba(0,0,0,0.68), inset 0 1px 2px rgba(153,246,228,0.3);
        display:flex; align-items:center; justify-content:center;
        font-size:10.5px; font-weight:900; color:#ccfbf1;
        text-shadow:0 1.5px 2px #000;
      }

      /* کشوی سقفی کاملاً گوشه بالا سمت چپ */
      .ab-drawer-corner {
        position:fixed; top:0; left:4px; z-index:60;
        display:flex; flex-direction:column; align-items:flex-start;
        transition:transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .ab-drawer-panel {
        display:flex; flex-direction:column; gap:5px;
        padding:8px;
        background:linear-gradient(180deg, #2d1e12, #160e08);
        border:2px solid #dfa43b; border-top:none;
        border-radius:0 0 14px 14px;
        box-shadow:0 12px 28px rgba(0,0,0,0.78), inset 0 1px 0 rgba(255,245,205,0.25);
      }
      .ab-drawer-item {
        padding:6px 11px; border-radius:9px;
        background:linear-gradient(180deg, rgba(255,255,255,0.11), rgba(255,255,255,0.03));
        border:1px solid rgba(245,185,66,0.42);
        color:#fff7e6; font-family:inherit; font-size:11px; font-weight:800;
        cursor:pointer; text-align:right; white-space:nowrap;
        box-shadow:0 2px 6px rgba(0,0,0,0.35);
      }
      .ab-drawer-item:active { background:rgba(245,185,66,0.24); }
      .ab-drawer-knob {
        margin-left:0;
        padding:2px 8px 3px;
        background:linear-gradient(180deg, #e59a2c, #874708);
        border:1.8px solid #fde68a; border-top:none;
        border-radius:0 0 9px 9px;
        color:#fffbeb; font-family:inherit; font-size:10px; font-weight:900;
        line-height:1.1; cursor:pointer;
        box-shadow:0 5px 12px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.4);
      }

      /* مودال ساده و باکیفیت */
      .ab-modal-bg { position:fixed; inset:0; background:rgba(8,6,4,0.72); display:flex; align-items:center; justify-content:center; padding:14px; z-index:90; }
      .ab-modal-box { width:100%; max-width:440px; max-height:80vh; overflow-y:auto; background:linear-gradient(180deg, #291d13, #150f0a); border:2px solid #dfa43b; border-radius:18px; padding:14px 16px; color:#fdf5e6; box-shadow:0 18px 46px rgba(0,0,0,0.82), inset 0 1px 0 rgba(255,242,195,0.2); }
      .ab-modal-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:10px; border-bottom:1px solid rgba(245,185,66,0.25); padding-bottom:8px; }
      .ab-modal-title { font-size:15px; font-weight:900; color:#ffd97d; margin:0; }
      .ab-close-x { width:30px; height:30px; border-radius:10px; border:1px solid rgba(245,185,66,0.45); background:rgba(255,255,255,0.07); color:#fff; cursor:pointer; font-size:14px; }
      .ab-row-item { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 10px; border-radius:12px; background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.05); margin-bottom:6px; font-size:12px; }
      .ab-btn-gold { padding:6px 11px; border-radius:10px; border:1px solid #fde68a; background:linear-gradient(180deg, #e09226, #96520b); color:#fff; font-family:inherit; font-size:11.5px; font-weight:800; cursor:pointer; box-shadow:0 3px 8px rgba(0,0,0,0.45); }
      .ab-btn-dark { padding:6px 11px; border-radius:10px; border:1px solid rgba(245,185,66,0.45); background:rgba(255,255,255,0.08); color:#fde68a; font-family:inherit; font-size:11.5px; font-weight:800; cursor:pointer; }
      .ab-toast { position:fixed; top:44px; left:50%; transform:translateX(-50%); z-index:99; padding:6px 14px; border-radius:11px; background:rgba(20,83,45,0.95); border:1px solid #4ade80; color:#fff; font-size:11.5px; font-weight:800; box-shadow:0 8px 20px rgba(0,0,0,0.5); }
      .ab-toast.err { background:rgba(127,29,29,0.96); border-color:#f87171; }
    `;
    document.head.appendChild(styleEl);
  }

  function toast(msg, isError = false) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.className = "ab-toast ab-ptr" + (isError ? " err" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { if (toastEl) toastEl.classList.add("ab-hidden"); }, 2500);
  }

  function syncDrawer() {
    const corner = hudRoot && hudRoot.querySelector("#ab-drawer-corner");
    const panel = hudRoot && hudRoot.querySelector("#ab-drawer-panel");
    const arrow = hudRoot && hudRoot.querySelector("#ab-drawer-arrow");
    if (!corner || !panel || !arrow) return;
    const h = panel.offsetHeight || 150;
    corner.style.transform = isDrawerOpen ? "translateY(0px)" : `translateY(-${h}px)`;
    arrow.textContent = isDrawerOpen ? "▲" : "▼";
  }

  function buildHUD() {
    if (hudRoot) return;
    injectStyles();
    const stage = document.getElementById("stage-village") || document.body;

    hudRoot = document.createElement("div");
    hudRoot.id = "ab-hud-root";
    hudRoot.innerHTML = `
      <div class="ab-top-center ab-ptr" id="ab-top-center">
        <div class="ab-stat-chip" title="جمعیت">${SVG_ICONS.pop}<span id="ab-st-pop">۰/۰</span></div>
        <div class="ab-sep"></div>
        <div class="ab-stat-chip" title="کارگر">${SVG_ICONS.worker}<span id="ab-st-wrk">۲/۲</span></div>
        <div class="ab-sep"></div>
        <div class="ab-stat-chip" title="رضایت">${SVG_ICONS.happy}<span id="ab-st-sat">۷۸٪</span></div>
        <div class="ab-sep"></div>
        <div class="ab-stat-chip" title="فصل و تاریخ">${SVG_ICONS.calendar}<span id="ab-st-date">بهار • ۱ فروردین ۱۲۸۰</span></div>
      </div>

      <div class="ab-right-stack ab-ptr" id="ab-right-stack">
        <div class="ab-clash-bar" title="سطح">
          <div class="ab-clash-ico">${SVG_ICONS.starLevel}</div>
          <div class="ab-clash-fill ab-fill-lvl" id="ab-bar-lvl" style="width:20%;"></div>
          <div class="ab-clash-val" id="ab-val-lvl">سطح ۱</div>
        </div>
        <div class="ab-clash-bar" title="سکه">
          <div class="ab-clash-ico">${SVG_ICONS.coin}</div>
          <div class="ab-clash-fill ab-fill-coin" id="ab-bar-coin" style="width:50%;"></div>
          <div class="ab-clash-val" id="ab-val-coin">۱۵۰۰</div>
        </div>
        <div class="ab-clash-bar" title="آب">
          <div class="ab-clash-ico">${SVG_ICONS.waterDrop}</div>
          <div class="ab-clash-fill ab-fill-water" id="ab-bar-water" style="width:40%;"></div>
          <div class="ab-clash-val" id="ab-val-water">۲۰۰</div>
        </div>
        <div class="ab-clash-bar" title="نفت">
          <div class="ab-clash-ico">${SVG_ICONS.oilDrop}</div>
          <div class="ab-clash-fill ab-fill-oil" id="ab-bar-oil" style="width:33%;"></div>
          <div class="ab-clash-val" id="ab-val-oil">۱۰۰</div>
        </div>
        <div class="ab-gem-only" title="فیروزه">
          <div class="ab-clash-ico">${SVG_ICONS.turquoiseGem}</div>
          <span id="ab-val-gem">۲۵</span>
        </div>
      </div>

      <div class="ab-drawer-corner ab-ptr" id="ab-drawer-corner">
        <div class="ab-drawer-panel" id="ab-drawer-panel">
          <button class="ab-drawer-item" data-act="settings">⚙️ تنظیمات و منو</button>
          <button class="ab-drawer-item" data-act="market">🏪 بازارچه</button>
          <button class="ab-drawer-item" data-act="treasury">⚖️ خزانه و انبار</button>
          <button class="ab-drawer-item" data-act="map">🗺️ نقشه ایران</button>
        </div>
        <button class="ab-drawer-knob" id="ab-drawer-knob" title="کشوی بالا">
          <span id="ab-drawer-arrow">▼</span>
        </button>
      </div>

      <div class="ab-modal-bg ab-ptr ab-hidden" id="ab-modal-bg">
        <div class="ab-modal-box" id="ab-modal-box"></div>
      </div>
      <div class="ab-toast ab-ptr ab-hidden" id="ab-toast"></div>
    `;

    stage.appendChild(hudRoot);
    modalEl = hudRoot.querySelector("#ab-modal-bg");
    toastEl = hudRoot.querySelector("#ab-toast");

    requestAnimationFrame(syncDrawer);

    hudRoot.querySelector("#ab-drawer-knob").addEventListener("click", () => {
      isDrawerOpen = !isDrawerOpen;
      syncDrawer();
    });

    hudRoot.querySelectorAll(".ab-drawer-item").forEach(btn => {
      btn.addEventListener("click", () => {
        isDrawerOpen = false;
        syncDrawer();
        const act = btn.dataset.act;
        if (act === "market") openMarket();
        else if (act === "treasury") openTreasury();
        else if (act === "map") { if (callbacks.onBackToWorld) callbacks.onBackToWorld(); }
        else if (act === "settings") openQuickMenu();
      });
    });

    modalEl.addEventListener("click", e => { if (e.target === modalEl) closeModal(); });

    if (window.ABADINO_ECONOMY) {
      unsubEco = window.ABADINO_ECONOMY.subscribe(renderHUD);
      renderHUD(window.ABADINO_ECONOMY.getState());
    }
  }

  function renderHUD(st) {
    if (!hudRoot || !st || !window.ABADINO_ECONOMY) return;
    const eco = window.ABADINO_ECONOMY;
    const xpPct = Math.min(100, Math.round((st.xp / Math.max(1, st.xpNext)) * 100));
    const coinPct = Math.min(100, Math.round((st.coins / Math.max(1, st.coinsCap)) * 100));
    const waterPct = Math.min(100, Math.round((st.water / Math.max(1, st.waterCap)) * 100));
    const fuelPct = Math.min(100, Math.round((st.fuel / Math.max(1, st.fuelCap)) * 100));
    const season = eco.SEASONS[st.seasonIndex] || eco.SEASONS[0];

    hudRoot.querySelector("#ab-bar-lvl").style.width = `${Math.max(10, xpPct)}%`;
    hudRoot.querySelector("#ab-val-lvl").textContent = `سطح ${toFa(st.level)}`;

    hudRoot.querySelector("#ab-bar-coin").style.width = `${Math.max(8, coinPct)}%`;
    hudRoot.querySelector("#ab-val-coin").textContent = toFa(st.coins);

    hudRoot.querySelector("#ab-bar-water").style.width = `${Math.max(8, waterPct)}%`;
    hudRoot.querySelector("#ab-val-water").textContent = toFa(st.water);

    hudRoot.querySelector("#ab-bar-oil").style.width = `${Math.max(8, fuelPct)}%`;
    hudRoot.querySelector("#ab-val-oil").textContent = toFa(st.fuel);

    hudRoot.querySelector("#ab-val-gem").textContent = toFa(st.turquoise);

    const freeBuilders = Math.max(0, st.buildersTotal - st.buildersBusy);
    hudRoot.querySelector("#ab-st-pop").textContent = `${toFa(st.population)}/${toFa(st.populationCap)}`;
    hudRoot.querySelector("#ab-st-wrk").textContent = `${toFa(freeBuilders)}/${toFa(st.buildersTotal)}`;
    hudRoot.querySelector("#ab-st-sat").textContent = `${toFa(st.satisfaction)}٪`;
    hudRoot.querySelector("#ab-st-date").textContent = `${season.name} • ${toFa(eco.getDateString())}`;
  }

  function openModal(title, html) {
    const box = hudRoot.querySelector("#ab-modal-box");
    box.innerHTML = `<div class="ab-modal-head"><h3 class="ab-modal-title">${title}</h3><button class="ab-close-x" id="ab-m-close">✕</button></div><div>${html}</div>`;
    box.querySelector("#ab-m-close").addEventListener("click", closeModal);
    modalEl.classList.remove("ab-hidden");
    return box;
  }
  function closeModal() { if (modalEl) modalEl.classList.add("ab-hidden"); }

  function openMarket() {
    const eco = window.ABADINO_ECONOMY, st = eco.getState();
    const rows = eco.MARKET_ITEMS.map(item => `
      <div class="ab-row-item">
        <div><strong>${item.name}</strong><div style="font-size:10.5px;color:#d6cbb8;">خرید: ${toFa(item.buyPrice * 10)} | فروش: ${toFa(item.sellPrice * 10)}</div></div>
        <div style="display:flex;gap:5px;">
          <button class="ab-btn-gold" data-b="${item.key}">خرید ۱۰</button>
          <button class="ab-btn-dark" data-s="${item.key}">فروش ۱۰</button>
        </div>
      </div>`).join("");
    const box = openModal(`بازارچه (سکه: ${toFa(st.coins)})`, rows);
    box.querySelectorAll("[data-b]").forEach(b => b.addEventListener("click", () => { const r = eco.buyMarketItem(b.dataset.b, 10); r.ok ? (toast("خرید انجام شد"), openMarket()) : toast(r.reason, true); }));
    box.querySelectorAll("[data-s]").forEach(b => b.addEventListener("click", () => { const r = eco.sellMarketItem(b.dataset.s, 10); r.ok ? (toast("فروش انجام شد"), openMarket()) : toast(r.reason, true); }));
  }

  function openTreasury() {
    const eco = window.ABADINO_ECONOMY, st = eco.getState();
    openModal("خزانه و انبار", `
      <div class="ab-row-item"><span>چوب: ${toFa(st.storage.wood)} | خشت: ${toFa(st.storage.brick)} | نان: ${toFa(st.storage.food)}</span></div>
      <div class="ab-row-item"><span>ظرفیت کل انبار</span><strong>${toFa(eco.getStorageUsed())} / ${toFa(st.storageCap)}</strong></div>
      <div class="ab-row-item"><span>نرخ مالیات</span><strong>${toFa(st.taxRate)}٪</strong></div>
    `);
  }

  function openQuickMenu() {
    const box = openModal("منوی آبادی", `
      <div class="ab-row-item"><span>ذخیره وضعیت آبادی</span><button class="ab-btn-gold" id="ab-q-save">ذخیره</button></div>
      <div class="ab-row-item"><span>بازگشت به نقشه ایران</span><button class="ab-btn-dark" id="ab-q-map">نقشه</button></div>
    `);
    box.querySelector("#ab-q-save").addEventListener("click", () => { window.ABADINO_ECONOMY.save(); toast("ذخیره شد"); });
    box.querySelector("#ab-q-map").addEventListener("click", () => { closeModal(); if (callbacks.onBackToWorld) callbacks.onBackToWorld(); });
  }

  function init(opts = {}) { callbacks = opts; buildHUD(); }
  function showFirstTimeWelcome() { buildHUD(); }
  function showBuildingInspectCard() {}
  function close() {
    if (unsubEco) { unsubEco(); unsubEco = null; }
    if (hudRoot && hudRoot.parentElement) hudRoot.parentElement.removeChild(hudRoot);
    hudRoot = null;
  }

  return { init, showFirstTimeWelcome, showBuildingInspectCard, toast, close };
})();
