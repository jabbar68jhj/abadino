/* =========================================================
   آبادینو | رابط کاربری سه‌بعدی سبک کلش، چرخش افقی، کشوی سقفی و تقویم ۱۲۸۰ (village-hud.js)
   ========================================================= */

window.ABADINO_VILLAGE_HUD = (() => {
  const WELCOME_TEXT =
    "خوش آمدی کدخدایِ جوان! این دشتِ پهناور از امروز زیرِ سایه‌ی دست‌های تو جان می‌گیرد؛ اول از همه باید «دارالحکومه» را در مرکز آبادی بنا کنی تا کار آغاز شود.";

  let hudRoot = null;
  let styleEl = null;
  let overlayEl = null;
  let rotateGuardEl = null;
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
  let forceLandscapeBypass = false;

  const toFa = s => String(s).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);

  const SVG_ICONS = {
    level: `<svg viewBox="0 0 36 36"><defs><linearGradient id="gLvl" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#7dd3fc"/><stop offset="50%" stop-color="#0284c7"/><stop offset="100%" stop-color="#0c4a6e"/></linearGradient></defs><polygon points="18,2 23,12 34,13 26,21 28,32 18,26 8,32 10,21 2,13 13,12" fill="url(#gLvl)" stroke="#e0f2fe" stroke-width="2"/></svg>`,
    coin: `<svg viewBox="0 0 36 36"><defs><linearGradient id="gCoin" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#eab308"/><stop offset="100%" stop-color="#a16207"/></linearGradient></defs><circle cx="18" cy="18" r="15" fill="url(#gCoin)" stroke="#fffbeb" stroke-width="2"/><circle cx="18" cy="18" r="10" fill="none" stroke="#854d0e" stroke-width="1.5" stroke-dasharray="3 2"/><circle cx="18" cy="18" r="4" fill="#fef9c3"/></svg>`,
    water: `<svg viewBox="0 0 36 36"><defs><linearGradient id="gWat" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#bae6fd"/><stop offset="55%" stop-color="#0ea5e9"/><stop offset="100%" stop-color="#0369a1"/></linearGradient></defs><path d="M18 3 C18 3 6 16 6 23 A12 12 0 0 0 30 23 C30 16 18 3 18 3 Z" fill="url(#gWat)" stroke="#e0f2fe" stroke-width="2"/><ellipse cx="14" cy="21" rx="2.5" ry="4.5" fill="rgba(255,255,255,0.55)" transform="rotate(-18 14 21)"/></svg>`,
    oil: `<svg viewBox="0 0 36 36"><defs><linearGradient id="gOil" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fdba74"/><stop offset="45%" stop-color="#c2410c"/><stop offset="100%" stop-color="#431407"/></linearGradient></defs><rect x="8" y="6" width="20" height="24" rx="4" fill="url(#gOil)" stroke="#ffedd5" stroke-width="2"/><line x1="7" y1="13" x2="29" y2="13" stroke="#fed7aa" stroke-width="2"/><line x1="7" y1="23" x2="29" y2="23" stroke="#fed7aa" stroke-width="2"/></svg>`,
    turquoise: `<svg viewBox="0 0 36 36"><defs><linearGradient id="gTurq" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#99f6e4"/><stop offset="50%" stop-color="#14b8a6"/><stop offset="100%" stop-color="#0f766e"/></linearGradient></defs><polygon points="18,3 31,13 26,31 10,31 5,13" fill="url(#gTurq)" stroke="#ccfbf1" stroke-width="2"/><polygon points="18,7 25,14 22,25 14,25 11,14" fill="rgba(255,255,255,0.28)"/></svg>`,
    pop: `<svg viewBox="0 0 28 28"><circle cx="14" cy="9" r="5" fill="#fde68a" stroke="#92400e" stroke-width="1.5"/><path d="M5 24 C5 17 23 17 23 24 Z" fill="#f59e0b" stroke="#fef3c7" stroke-width="1.5"/></svg>`,
    worker: `<svg viewBox="0 0 28 28"><path d="M6 16 A8 8 0 0 1 22 16 Z" fill="#fbbf24" stroke="#fffbeb" stroke-width="1.5"/><rect x="4" y="15" width="20" height="3.5" rx="1.5" fill="#d97706"/><circle cx="14" cy="21" r="4" fill="#fde68a"/></svg>`,
    happy: `<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="11" fill="#4ade80" stroke="#dcfce7" stroke-width="1.8"/><circle cx="10" cy="11.5" r="1.5" fill="#14532d"/><circle cx="18" cy="11.5" r="1.5" fill="#14532d"/><path d="M9.5 16.5 Q14 21 18.5 16.5" fill="none" stroke="#14532d" stroke-width="2" stroke-linecap="round"/></svg>`,
    season: `<svg viewBox="0 0 28 28"><circle cx="14" cy="14" r="7" fill="#fde047" stroke="#fffbeb" stroke-width="1.5"/><g stroke="#facc15" stroke-width="2" stroke-linecap="round"><line x1="14" y1="2" x2="14" y2="5"/><line x1="14" y1="23" x2="14" y2="26"/><line x1="2" y1="14" x2="5" y2="14"/><line x1="23" y1="14" x2="26" y2="14"/></g></svg>`
  };

  function getVoiceVolume() {
    try {
      const s = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null");
      if (s && s.muted) return 0;
      const master = s ? (Number(s.masterVol) || 85) / 100 : 0.85;
      const voice = s ? (Number(s.narratorVol ?? s.voiceVol) || 100) / 100 : 1.0;
      return Math.max(0, Math.min(1, master * voice));
    } catch (e) { return 0.9; }
  }

  function getOrCreateAudio() {
    if (!welcomeAudio) {
      welcomeAudio = document.getElementById("haji-welcome-audio");
      if (!welcomeAudio) { welcomeAudio = new Audio("haji_welcome.mp3"); welcomeAudio.preload = "auto"; }
    }
    return welcomeAudio;
  }

  function prepareAudioOnGesture() {
    try {
      const a = getOrCreateAudio();
      a.volume = 0;
      const p = a.play();
      if (p && typeof p.then === "function") p.then(() => { a.pause(); a.currentTime = 0; }).catch(() => {});
    } catch (e) {}
  }

  async function requestLandscapeLock() {
    try {
      if (screen.orientation && typeof screen.orientation.lock === "function") {
        await screen.orientation.lock("landscape");
      }
    } catch (e) {}
  }

  function unlockOrientationLock() {
    try {
      if (screen.orientation && typeof screen.orientation.unlock === "function") {
        screen.orientation.unlock();
      }
    } catch (e) {}
  }

  function isPortraitDevice() {
    if (forceLandscapeBypass) return false;
    return window.innerHeight > window.innerWidth * 1.05;
  }

  function updateRotateGuard() {
    if (!rotateGuardEl) return;
    if (isPortraitDevice()) {
      rotateGuardEl.classList.remove("ab-hidden");
    } else {
      rotateGuardEl.classList.add("ab-hidden");
      requestAnimationFrame(syncDrawerPosition);
    }
  }

  function ensureRotateGuard() {
    if (rotateGuardEl) return;
    const stage = document.getElementById("stage-village") || document.body;
    rotateGuardEl = document.createElement("div");
    rotateGuardEl.id = "ab-rotate-guard";
    rotateGuardEl.dir = "rtl";
    rotateGuardEl.className = "ab-hidden";
    rotateGuardEl.innerHTML = `
      <div class="ab-rot-card">
        <div class="ab-rot-anim-wrap">
          <div class="ab-rot-phone">
            <span class="ab-rot-notch"></span>
            <span class="ab-rot-mini-hud"></span>
          </div>
          <div class="ab-rot-badge">↻</div>
        </div>
        <div class="ab-rot-title">موبایل را بچرخانید</div>
        <div class="ab-rot-sub">برای دید کامل آبادی و جلوگیری از هم‌پوشانی منوها، گوشی را به‌صورت <strong>افقی</strong> بگیرید.</div>
        <button type="button" class="ab-rot-bypass" id="ab-rot-bypass-btn">ادامه در همین حالت</button>
      </div>
    `;
    stage.appendChild(rotateGuardEl);
    rotateGuardEl.querySelector("#ab-rot-bypass-btn").addEventListener("click", () => {
      forceLandscapeBypass = true;
      updateRotateGuard();
    });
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

      /* اعلان چرخش گوشی از عمودی به افقی */
      #ab-rotate-guard {
        position:fixed; inset:0; z-index:99990;
        background:radial-gradient(circle at 50% 40%, rgba(36,24,13,0.96), rgba(10,7,4,0.99));
        display:flex; align-items:center; justify-content:center; padding:20px;
        font-family:Vazirmatn,sans-serif; pointer-events:auto;
      }
      .ab-rot-card {
        width:100%; max-width:340px; padding:24px 20px; border-radius:22px;
        background:linear-gradient(180deg, #2d1e12, #170f09);
        border:2px solid #f5b942; box-shadow:0 20px 50px rgba(0,0,0,0.85);
        display:flex; flex-direction:column; align-items:center; text-align:center; gap:12px; color:#fff8e7;
      }
      .ab-rot-anim-wrap { position:relative; width:108px; height:96px; display:flex; align-items:center; justify-content:center; }
      .ab-rot-phone {
        width:44px; height:76px; border-radius:10px;
        border:2.5px solid #fde68a;
        background:linear-gradient(180deg, #1e3a5f, #0f172a);
        box-shadow:0 0 18px rgba(245,185,66,0.35);
        position:relative;
        animation:abPhoneTilt 2.2s ease-in-out infinite;
      }
      .ab-rot-notch { position:absolute; top:5px; left:50%; transform:translateX(-50%); width:14px; height:3px; border-radius:99px; background:rgba(255,255,255,0.45); }
      .ab-rot-mini-hud { position:absolute; inset:13px 6px; border-radius:5px; border:1px dashed rgba(153,246,228,0.5); }
      .ab-rot-badge {
        position:absolute; top:2px; right:4px; width:30px; height:30px; border-radius:999px;
        background:linear-gradient(180deg, #f5b942, #b45309); color:#fff;
        font-size:18px; font-weight:900; display:flex; align-items:center; justify-content:center;
        box-shadow:0 4px 12px rgba(0,0,0,0.6);
        animation:abSpinBadge 2.2s ease-in-out infinite;
      }
      @keyframes abPhoneTilt {
        0%, 20% { transform:rotate(0deg) scale(1); }
        55%, 85% { transform:rotate(-90deg) scale(1.06); }
        100% { transform:rotate(0deg) scale(1); }
      }
      @keyframes abSpinBadge {
        0%, 20% { transform:rotate(0deg); }
        60%, 100% { transform:rotate(180deg); }
      }
      .ab-rot-title { font-size:18px; font-weight:900; color:#ffd97d; }
      .ab-rot-sub { font-size:12.5px; line-height:1.8; color:#e7dcc8; }
      .ab-rot-bypass {
        margin-top:4px; padding:7px 14px; border-radius:11px;
        border:1px solid rgba(245,185,66,0.4); background:rgba(255,255,255,0.06);
        color:#fde68a; font-family:inherit; font-size:11.5px; font-weight:700; cursor:pointer;
      }

      /* بالا سمت راست: ۵ ردیف عمودی سه‌بعدی سبک کلش */
      .ab-right-stack {
        position:fixed; top:10px; right:16px;
        display:flex; flex-direction:column; gap:6px; align-items:flex-end;
      }
      .ab-clash-bar {
        position:relative; width:132px; height:22px;
        background:linear-gradient(180deg, #1b140d 0%, #2c2117 100%);
        border:2px solid #5c4328; border-radius:9px;
        box-shadow:0 4px 10px rgba(0,0,0,0.65), inset 0 2px 5px rgba(0,0,0,0.85);
        padding:2px; display:flex; align-items:center;
      }
      .ab-clash-fill {
        position:relative; height:100%; border-radius:6px;
        transition:width 0.35s ease;
        box-shadow:inset 0 -2px 4px rgba(0,0,0,0.35), 0 0 6px rgba(255,255,255,0.2);
      }
      .ab-clash-fill::after {
        content:""; position:absolute; top:1px; left:2px; right:2px; height:44%;
        border-radius:4px;
        background:linear-gradient(180deg, rgba(255,255,255,0.58), rgba(255,255,255,0.05));
      }
      .ab-fill-lvl { background:linear-gradient(180deg, #38bdf8, #0284c7); }
      .ab-fill-coin { background:linear-gradient(180deg, #fde047, #ca8a04); }
      .ab-fill-water { background:linear-gradient(180deg, #67e8f9, #0284c7); }
      .ab-fill-oil { background:linear-gradient(180deg, #fb923c, #9a3412); }

      .ab-clash-val {
        position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
        padding-right:14px; font-size:11px; font-weight:900; color:#fff;
        text-shadow:0 1.5px 2px #000, 0 0 4px rgba(0,0,0,0.9); z-index:2;
      }
      .ab-clash-ico {
        position:absolute; right:-10px; top:50%; transform:translateY(-50%);
        width:26px; height:26px; z-index:3;
        filter:drop-shadow(0 3px 4px rgba(0,0,0,0.7));
      }
      .ab-turq-badge {
        position:relative; min-width:84px; height:22px; padding:0 22px 0 10px;
        background:linear-gradient(180deg, #102a29, #081818);
        border:2px solid #14b8a6; border-radius:9px;
        box-shadow:0 4px 10px rgba(0,0,0,0.6), inset 0 1px 2px rgba(153,246,228,0.25);
        display:flex; align-items:center; justify-content:center;
        font-size:11.5px; font-weight:900; color:#ccfbf1;
        text-shadow:0 1.5px 2px #000;
      }

      /* نوار بالا وسط */
      .ab-top-center {
        position:fixed; top:6px; left:50%; transform:translateX(-50%);
        display:flex; align-items:center; gap:8px;
        padding:4px 12px; border-radius:14px;
        background:linear-gradient(180deg, rgba(40,28,18,0.95), rgba(20,14,9,0.98));
        border:2px solid #c99234;
        box-shadow:0 6px 18px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,240,190,0.3);
        color:#fff8e7; font-size:11px; font-weight:800; white-space:nowrap;
      }
      .ab-stat-chip { display:flex; align-items:center; gap:4px; }
      .ab-stat-chip svg { width:16px; height:16px; filter:drop-shadow(0 2px 2px rgba(0,0,0,0.6)); }
      .ab-sep { width:1px; height:14px; background:rgba(245,185,66,0.3); }

      /* کشوی افقی چسبیده به سقف با گیره متصل */
      .ab-ceiling-drawer {
        position:fixed; top:0; left:14px; z-index:60;
        display:flex; flex-direction:column; align-items:flex-start;
        transition:transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .ab-ceiling-tray {
        display:flex; align-items:center; gap:6px;
        padding:7px 10px;
        background:linear-gradient(180deg, #2d1e12, #181009);
        border:2px solid #d49b38; border-top:none;
        border-radius:0 0 16px 16px;
        box-shadow:0 10px 26px rgba(0,0,0,0.72);
      }
      .ab-tray-btn {
        display:flex; flex-direction:column; align-items:center; gap:2px;
        min-width:46px; padding:4px 6px; border-radius:10px;
        background:linear-gradient(180deg, rgba(255,255,255,0.1), rgba(255,255,255,0.03));
        border:1.5px solid rgba(245,185,66,0.45);
        color:#fff6dc; font-family:inherit; font-size:9.5px; font-weight:800;
        cursor:pointer; box-shadow:0 3px 6px rgba(0,0,0,0.4);
      }
      .ab-tray-btn span.ico { font-size:15px; line-height:1.1; }
      .ab-tray-btn:active { transform:scale(0.94); }

      .ab-ceiling-handle {
        margin-left:14px;
        padding:3px 16px 5px;
        background:linear-gradient(180deg, #d98c24, #8f4e0a);
        border:2px solid #fde68a; border-top:none;
        border-radius:0 0 12px 12px;
        color:#fffbeb; font-family:inherit; font-size:12px; font-weight:900;
        cursor:pointer; box-shadow:0 5px 14px rgba(0,0,0,0.55);
        display:flex; align-items:center; gap:4px;
      }

      /* دکمه‌های پایین صفحه و مودال‌ها */
      .ab-bot-right { position:fixed; bottom:14px; right:14px; display:flex; align-items:flex-end; gap:8px; }
      .ab-build-main-btn { display:flex; align-items:center; gap:7px; padding:10px 16px; border-radius:15px; border:2px solid #fde68a; background:linear-gradient(180deg, #d98c24, #9a550c); color:#fffbeb; font-family:inherit; font-size:13px; font-weight:900; cursor:pointer; box-shadow:0 8px 22px rgba(0,0,0,0.55); }
      .ab-mini-act-btn { padding:9px 11px; border-radius:13px; border:1.5px solid rgba(245,185,66,0.55); background:rgba(28,20,14,0.92); color:#fde68a; font-family:inherit; font-size:11.5px; font-weight:800; cursor:pointer; box-shadow:0 6px 16px rgba(0,0,0,0.45); }
      .ab-bot-left { position:fixed; bottom:14px; left:64px; display:flex; gap:8px; }

      .ab-tut-bar { position:fixed; top:46px; left:50%; transform:translateX(-50%); max-width:62vw; padding:5px 14px; border-radius:12px; background:rgba(36,22,11,0.95); border:1.5px solid #f5b942; color:#fff6dc; font-size:11px; font-weight:700; box-shadow:0 6px 18px rgba(0,0,0,0.5); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }

      .ab-build-sheet { position:fixed; left:0; right:0; bottom:0; background:linear-gradient(180deg, rgba(28,21,15,0.98), rgba(16,12,9,0.99)); border-top:2px solid #d49b38; border-radius:20px 20px 0 0; padding:10px 14px 14px; box-shadow:0 -12px 35px rgba(0,0,0,0.75); }
      .ab-cat-row { display:flex; gap:6px; overflow-x:auto; padding-bottom:6px; margin-bottom:6px; }
      .ab-cat-btn { padding:4px 10px; border-radius:999px; border:1px solid rgba(245,185,66,0.35); background:rgba(255,255,255,0.05); color:#e7dcc8; font-family:inherit; font-size:11px; font-weight:700; cursor:pointer; white-space:nowrap; }
      .ab-cat-btn.active { background:#d98c24; color:#fff; border-color:#fde68a; }
      .ab-card-row { display:flex; gap:10px; overflow-x:auto; padding-bottom:4px; }
      .ab-bcard { min-width:136px; max-width:136px; padding:8px 10px; border-radius:13px; background:rgba(255,255,255,0.06); border:1.5px solid rgba(245,185,66,0.35); color:#fff6e5; display:flex; flex-direction:column; gap:4px; cursor:pointer; }
      .ab-bcard.locked { opacity:0.45; }
      .ab-bcard-title { font-size:12px; font-weight:900; color:#ffd97d; }
      .ab-bcard-cost { font-size:10.5px; color:#d6cbb8; line-height:1.4; }

      .ab-inspect-card { position:fixed; bottom:14px; left:50%; transform:translateX(-50%); width:calc(100% - 28px); max-width:440px; background:linear-gradient(180deg, rgba(32,23,15,0.97), rgba(18,13,9,0.99)); border:2px solid #f5b942; border-radius:18px; padding:12px 14px; color:#fdf5e6; box-shadow:0 14px 36px rgba(0,0,0,0.72); }
      .ab-inspect-actions { display:flex; gap:8px; margin-top:8px; }
      .ab-btn-gold { flex:1; padding:8px 10px; border-radius:11px; border:1px solid #fde68a; background:linear-gradient(180deg, #d98c24, #9a550c); color:#fff; font-family:inherit; font-size:12px; font-weight:800; cursor:pointer; }
      .ab-btn-dark { flex:1; padding:8px 10px; border-radius:11px; border:1px solid rgba(245,185,66,0.45); background:rgba(255,255,255,0.08); color:#fde68a; font-family:inherit; font-size:12px; font-weight:800; cursor:pointer; }

      .ab-modal-bg { position:fixed; inset:0; background:rgba(8,6,4,0.72); display:flex; align-items:center; justify-content:center; padding:14px; z-index:90; }
      .ab-modal-box { width:100%; max-width:480px; max-height:82vh; overflow-y:auto; background:linear-gradient(180deg, #251b12, #15100b); border:2px solid #d49b38; border-radius:18px; padding:14px 16px; color:#fdf5e6; box-shadow:0 18px 46px rgba(0,0,0,0.8); }
      .ab-modal-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:10px; border-bottom:1px solid rgba(245,185,66,0.25); padding-bottom:8px; }
      .ab-modal-title { font-size:15px; font-weight:900; color:#ffd97d; margin:0; }
      .ab-close-x { width:30px; height:30px; border-radius:10px; border:1px solid rgba(245,185,66,0.4); background:rgba(255,255,255,0.06); color:#fff; cursor:pointer; font-size:14px; }
      .ab-row-item { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 10px; border-radius:12px; background:rgba(255,255,255,0.05); margin-bottom:6px; font-size:12px; }
      .ab-grid-2 { display:grid; grid-template-columns:1fr 1fr; gap:8px; }
      .ab-toast { position:fixed; top:82px; left:50%; transform:translateX(-50%); z-index:99; padding:7px 15px; border-radius:12px; background:rgba(20,83,45,0.95); border:1px solid #4ade80; color:#fff; font-size:12px; font-weight:800; box-shadow:0 8px 24px rgba(0,0,0,0.5); }
      .ab-toast.err { background:rgba(127,29,29,0.96); border-color:#f87171; }
    `;
    document.head.appendChild(styleEl);
  }

  function toast(msg, isError = false) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.className = "ab-toast ab-ptr" + (isError ? " err" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { if (toastEl) toastEl.classList.add("ab-hidden"); }, 2800);
  }

  function syncDrawerPosition() {
    const wrap = hudRoot && hudRoot.querySelector("#ab-ceiling-drawer");
    const tray = hudRoot && hudRoot.querySelector("#ab-ceiling-tray");
    const arrow = hudRoot && hudRoot.querySelector("#ab-handle-arrow");
    if (!wrap || !tray || !arrow) return;
    const h = tray.offsetHeight || 58;
    wrap.style.transform = isDrawerOpen ? "translateY(0px)" : `translateY(-${h}px)`;
    arrow.textContent = isDrawerOpen ? "▲" : "▼";
  }

  function buildHUD() {
    if (hudRoot) return;
    injectStyles();
    ensureRotateGuard();
    const stage = document.getElementById("stage-village") || document.body;

    hudRoot = document.createElement("div");
    hudRoot.id = "ab-hud-root";
    hudRoot.innerHTML = `
      <div class="ab-right-stack ab-ptr" id="ab-right-stack">
        <div class="ab-clash-bar" title="سطح و تجربه">
          <div class="ab-clash-ico">${SVG_ICONS.level}</div>
          <div class="ab-clash-fill ab-fill-lvl" id="ab-bar-lvl" style="width:20%;"></div>
          <div class="ab-clash-val" id="ab-val-lvl">سطح ۱</div>
        </div>
        <div class="ab-clash-bar" title="سکه خزانه">
          <div class="ab-clash-ico">${SVG_ICONS.coin}</div>
          <div class="ab-clash-fill ab-fill-coin" id="ab-bar-coin" style="width:50%;"></div>
          <div class="ab-clash-val" id="ab-val-coin">۱۵۰۰</div>
        </div>
        <div class="ab-clash-bar" title="آب آبادی">
          <div class="ab-clash-ico">${SVG_ICONS.water}</div>
          <div class="ab-clash-fill ab-fill-water" id="ab-bar-water" style="width:40%;"></div>
          <div class="ab-clash-val" id="ab-val-water">۲۰۰</div>
        </div>
        <div class="ab-clash-bar" title="نفت و سوخت">
          <div class="ab-clash-ico">${SVG_ICONS.oil}</div>
          <div class="ab-clash-fill ab-fill-oil" id="ab-bar-oil" style="width:33%;"></div>
          <div class="ab-clash-val" id="ab-val-oil">۱۰۰</div>
        </div>
        <div class="ab-turq-badge" title="فیروزه (ارز ویژه)">
          <div class="ab-clash-ico">${SVG_ICONS.turquoise}</div>
          <span id="ab-val-turq">۲۵</span>
        </div>
      </div>

      <div class="ab-top-center ab-ptr" id="ab-top-center">
        <div class="ab-stat-chip" title="جمعیت">${SVG_ICONS.pop}<span id="ab-st-pop">۰/۰</span></div>
        <div class="ab-sep"></div>
        <div class="ab-stat-chip" title="کارگر آزاد">${SVG_ICONS.worker}<span id="ab-st-wrk">۲/۲</span></div>
        <div class="ab-sep"></div>
        <div class="ab-stat-chip" title="رضایت مردم">${SVG_ICONS.happy}<span id="ab-st-sat">۷۸٪</span></div>
        <div class="ab-sep"></div>
        <div class="ab-stat-chip" title="فصل و تاریخ شمسی">${SVG_ICONS.season}<span id="ab-st-date">بهار • ۱ فروردین ۱۲۸۰</span></div>
      </div>

      <div class="ab-ceiling-drawer ab-ptr" id="ab-ceiling-drawer">
        <div class="ab-ceiling-tray" id="ab-ceiling-tray">
          <button class="ab-tray-btn" data-act="menu12"><span class="ico">⚙️</span><span>منو</span></button>
          <button class="ab-tray-btn" data-act="treasury"><span class="ico">⚖️</span><span>خزانه</span></button>
          <button class="ab-tray-btn" data-act="market"><span class="ico">🏪</span><span>بازارچه</span></button>
          <button class="ab-tray-btn" data-act="land"><span class="ico">🗺️</span><span>زمین</span></button>
          <button class="ab-tray-btn" data-act="voices"><span class="ico">🗣️</span><span>مردم</span></button>
          <button class="ab-tray-btn" data-act="darol"><span class="ico">🏛️</span><span>حکومه</span></button>
          <button class="ab-tray-btn" data-act="photo"><span class="ico">📷</span><span>عکاسی</span></button>
        </div>
        <button class="ab-ceiling-handle" id="ab-ceiling-handle" title="باز و بسته کردن کشوی دیوان">
          <span id="ab-handle-arrow">▼</span>
        </button>
      </div>

      <div class="ab-tut-bar ab-ptr ab-hidden" id="ab-tut-bar"></div>

      <div class="ab-bot-left ab-ptr" id="ab-bot-left">
        <button class="ab-mini-act-btn" id="ab-btn-neighbors">🤝 همسایه‌ها</button>
        <button class="ab-mini-act-btn" id="ab-btn-caravan">🐪 کاروان</button>
      </div>

      <div class="ab-bot-right ab-ptr" id="ab-bot-right">
        <button class="ab-mini-act-btn" id="ab-btn-layout">📐 چیدمان</button>
        <button class="ab-build-main-btn" id="ab-btn-build">🔨 ساخت‌وساز</button>
      </div>

      <button class="ab-mini-act-btn ab-ptr ab-hidden" id="ab-exit-photo" style="position:fixed;top:14px;left:14px;z-index:85;">✕ خروج از عکاسی</button>
      <div class="ab-build-sheet ab-ptr ab-hidden" id="ab-build-sheet"></div>
      <div class="ab-inspect-card ab-ptr ab-hidden" id="ab-inspect-card"></div>
      <div class="ab-modal-bg ab-ptr ab-hidden" id="ab-modal-bg"><div class="ab-modal-box" id="ab-modal-box"></div></div>
      <div class="ab-toast ab-ptr ab-hidden" id="ab-toast"></div>
    `;

    stage.appendChild(hudRoot);
    buildDrawerEl = hudRoot.querySelector("#ab-build-sheet");
    inspectCardEl = hudRoot.querySelector("#ab-inspect-card");
    modalEl = hudRoot.querySelector("#ab-modal-bg");
    tutorialBannerEl = hudRoot.querySelector("#ab-tut-bar");
    toastEl = hudRoot.querySelector("#ab-toast");

    requestAnimationFrame(syncDrawerPosition);
    updateRotateGuard();

    hudRoot.querySelector("#ab-ceiling-handle").addEventListener("click", () => {
      isDrawerOpen = !isDrawerOpen;
      syncDrawerPosition();
    });

    hudRoot.querySelectorAll(".ab-tray-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        isDrawerOpen = false;
        syncDrawerPosition();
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
    hudRoot.querySelector("#ab-btn-layout").addEventListener("click", () => toast("روی هر سازه‌ای ضربه بزنید و دکمه «جابه‌جایی» را بزنید."));
    hudRoot.querySelector("#ab-btn-neighbors").addEventListener("click", () => openNeighborsModal());
    hudRoot.querySelector("#ab-btn-caravan").addEventListener("click", () => openMarketModal());
    modalEl.addEventListener("click", e => { if (e.target === modalEl) closeModal(); });

    if (window.ABADINO_ECONOMY) {
      unsubEco = window.ABADINO_ECONOMY.subscribe(renderHUD);
      renderHUD(window.ABADINO_ECONOMY.getState());
    }
  }

  function togglePhotoMode(on) {
    isPhotoMode = on;
    ["#ab-right-stack", "#ab-top-center", "#ab-ceiling-drawer", "#ab-bot-left", "#ab-bot-right", "#ab-tut-bar"].forEach(sel => {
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
    const xpPct = Math.min(100, Math.round((st.xp / Math.max(1, st.xpNext)) * 100));
    const coinPct = Math.min(100, Math.round((st.coins / Math.max(1, st.coinsCap)) * 100));
    const waterPct = Math.min(100, Math.round((st.water / Math.max(1, st.waterCap)) * 100));
    const fuelPct = Math.min(100, Math.round((st.fuel / Math.max(1, st.fuelCap)) * 100));
    const season = eco.SEASONS[st.seasonIndex] || eco.SEASONS[0];

    hudRoot.querySelector("#ab-bar-lvl").style.width = `${Math.max(8, xpPct)}%`;
    hudRoot.querySelector("#ab-val-lvl").textContent = `سطح ${toFa(st.level)}`;

    hudRoot.querySelector("#ab-bar-coin").style.width = `${Math.max(6, coinPct)}%`;
    hudRoot.querySelector("#ab-val-coin").textContent = toFa(st.coins);

    hudRoot.querySelector("#ab-bar-water").style.width = `${Math.max(6, waterPct)}%`;
    hudRoot.querySelector("#ab-val-water").textContent = toFa(st.water);

    hudRoot.querySelector("#ab-bar-oil").style.width = `${Math.max(6, fuelPct)}%`;
    hudRoot.querySelector("#ab-val-oil").textContent = toFa(st.fuel);

    hudRoot.querySelector("#ab-val-turq").textContent = toFa(st.turquoise);

    const freeBuilders = Math.max(0, st.buildersTotal - st.buildersBusy);
    hudRoot.querySelector("#ab-st-pop").textContent = `${toFa(st.population)}/${toFa(st.populationCap)}`;
    hudRoot.querySelector("#ab-st-wrk").textContent = `${toFa(freeBuilders)}/${toFa(st.buildersTotal)}`;
    hudRoot.querySelector("#ab-st-sat").textContent = `${toFa(st.satisfaction)}٪`;
    hudRoot.querySelector("#ab-st-date").textContent = `${season.name} • ${toFa(eco.getDateString())}`;

    if (!isPhotoMode && st.tutorialStep >= 1 && st.tutorialStep <= 3) {
      let msg = "";
      if (st.tutorialStep === 1) msg = "حاج‌کریم (قدم ۱): دکمه «ساخت‌وساز» را بزن و «دارالحکومه» را در مرکز شمال جاده بنا کن.";
      else if (st.tutorialStep === 2) msg = "حاج‌کریم (قدم ۲): آفرین! حالا یک «خانه کاه‌گلی» بساز تا مسافران کاروان‌ها ساکن شوند.";
      else if (st.tutorialStep === 3) msg = "حاج‌کریم (قدم ۳): یک «چاه آب»، یک «مزرعه گندم» و یک «انبار» بساز.";
      tutorialBannerEl.textContent = msg;
      tutorialBannerEl.classList.remove("ab-hidden");
    } else {
      tutorialBannerEl.classList.add("ab-hidden");
    }
  }

  function toggleBuildSheet(forceState) {
    const show = typeof forceState === "boolean" ? forceState : buildDrawerEl.classList.contains("ab-hidden");
    buildDrawerEl.classList.toggle("ab-hidden", !show);
    if (show) { inspectCardEl.classList.add("ab-hidden"); renderBuildSheet(); }
  }

  function renderBuildSheet() {
    if (!window.ABADINO_ECONOMY) return;
    const eco = window.ABADINO_ECONOMY;
    const darolLvl = eco.getDarolLevel();
    const cats = [
      { id: "all", name: "همه" }, { id: "command", name: "فرماندهی" }, { id: "housing", name: "مسکونی" },
      { id: "water", name: "آب" }, { id: "food", name: "خوراک" }, { id: "storage", name: "انبار و صنعت" },
      { id: "services", name: "معنویت" }, { id: "defense", name: "حصار و امنیت" }, { id: "decor", name: "تزیین" }
    ];
    const list = Object.values(eco.BUILDING_CATALOG).filter(b => {
      if (activeBuildCategory === "all") return true;
      if (activeBuildCategory === "storage") return b.category === "storage" || b.category === "industry";
      return b.category === activeBuildCategory;
    });

    buildDrawerEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <strong style="color:#ffd97d;font-size:13.5px;">🔨 ساخت‌وساز آبادی</strong>
        <button class="ab-close-x" id="ab-close-build">✕</button>
      </div>
      <div class="ab-cat-row">${cats.map(c => `<button class="ab-cat-btn ${c.id === activeBuildCategory ? "active" : ""}" data-cat="${c.id}">${c.name}</button>`).join("")}</div>
      <div class="ab-card-row">
        ${list.map(b => {
          const locked = b.id !== "darolhokoumeh" && darolLvl < b.reqDarolLevel;
          return `<div class="ab-bcard ${locked ? "locked" : ""}" data-btype="${b.id}">
            <div class="ab-bcard-title">${b.name}</div>
            <div class="ab-bcard-cost">🪙 ${toFa(b.cost.coins)} | 🪵 ${toFa(b.cost.wood)} | 🧱 ${toFa(b.cost.brick)}</div>
            <div style="font-size:10px;color:#99f6e4;">${locked ? "🔒 نیازمند دارالحکومه" : "✓ آماده ساخت"}</div>
          </div>`;
        }).join("")}
      </div>
    `;
    buildDrawerEl.querySelector("#ab-close-build").addEventListener("click", () => toggleBuildSheet(false));
    buildDrawerEl.querySelectorAll(".ab-cat-btn").forEach(btn => btn.addEventListener("click", () => { activeBuildCategory = btn.dataset.cat; renderBuildSheet(); }));
    buildDrawerEl.querySelectorAll(".ab-bcard").forEach(card => {
      card.addEventListener("click", () => {
        const type = card.dataset.btype;
        const def = eco.BUILDING_CATALOG[type];
        if (type !== "darolhokoumeh" && darolLvl < def.reqDarolLevel) return toast("ابتدا باید دارالحکومه را بنا کنید!", true);
        if (!eco.canAfford(def.cost)) return toast("سکه یا مصالح کافی ندارید.", true);
        toggleBuildSheet(false);
        if (window.ABADINO_BUILDINGS) {
          window.ABADINO_BUILDINGS.startPlacement(type, { mode: "new" });
          toast(def.fixedPos ? "تیک سبز روی دارالحکومه را بزنید تا ساخته شود." : "با انگشت یا ۴ فلش جایش را تنظیم کنید و تیک سبز را بزنید.");
        }
      });
    });
  }

  function showBuildingInspectCard(building) {
    if (!inspectCardEl) return;
    if (!building || !window.ABADINO_ECONOMY) { inspectCardEl.classList.add("ab-hidden"); return; }
    buildDrawerEl.classList.add("ab-hidden");
    const eco = window.ABADINO_ECONOMY;
    const def = eco.BUILDING_CATALOG[building.type];
    const upgCost = eco.getUpgradeCost(building);

    inspectCardEl.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <div><strong style="font-size:14.5px;color:#ffd97d;">${def.name}</strong><span style="font-size:11px;color:#99f6e4;margin-right:8px;">سطح ${toFa(building.level)}</span></div>
        <button class="ab-close-x" id="ab-close-ins">✕</button>
      </div>
      <p style="margin:5px 0 7px;font-size:11.5px;color:#e7dcc8;line-height:1.6;">${def.desc}</p>
      <div class="ab-inspect-actions">
        ${upgCost ? `<button class="ab-btn-gold" id="ab-ins-upg">⬆️ ارتقا (🪙${toFa(upgCost.coins)} 🪵${toFa(upgCost.wood)} 🧱${toFa(upgCost.brick)})</button>` : `<button class="ab-btn-dark" disabled>✓ حداکثر سطح</button>`}
        ${building.type !== "darolhokoumeh" ? `<button class="ab-btn-dark" id="ab-ins-move">✥ جابه‌جایی</button>` : ""}
      </div>
    `;
    inspectCardEl.classList.remove("ab-hidden");
    inspectCardEl.querySelector("#ab-close-ins").addEventListener("click", () => { inspectCardEl.classList.add("ab-hidden"); if (window.ABADINO_BUILDINGS) window.ABADINO_BUILDINGS.clearSelection(); });
    const upgBtn = inspectCardEl.querySelector("#ab-ins-upg");
    if (upgBtn) upgBtn.addEventListener("click", () => {
      const res = eco.upgradeBuilding(building.uid);
      if (res.ok) { if (window.ABADINO_BUILDINGS) window.ABADINO_BUILDINGS.syncAllFromEconomy(); toast(`${def.name} به سطح ${toFa(res.building.level)} ارتقا یافت!`); showBuildingInspectCard(res.building); }
      else toast(res.reason || "امکان ارتقا نیست.", true);
    });
    const moveBtn = inspectCardEl.querySelector("#ab-ins-move");
    if (moveBtn) moveBtn.addEventListener("click", () => {
      inspectCardEl.classList.add("ab-hidden");
      if (window.ABADINO_BUILDINGS) { window.ABADINO_BUILDINGS.startPlacement(building.type, { mode: "move", buildingUid: building.uid, level: building.level, x: building.x, z: building.z }); toast("محل جدید را انتخاب کرده و تیک سبز را بزنید."); }
    });
  }

  function openModal(title, bodyHtml) {
    const box = hudRoot.querySelector("#ab-modal-box");
    box.innerHTML = `<div class="ab-modal-head"><h3 class="ab-modal-title">${title}</h3><button class="ab-close-x" id="ab-modal-close">✕</button></div><div>${bodyHtml}</div>`;
    box.querySelector("#ab-modal-close").addEventListener("click", closeModal);
    modalEl.classList.remove("ab-hidden");
    return box;
  }
  function closeModal() { if (modalEl) modalEl.classList.add("ab-hidden"); }

  function openTreasuryModal() {
    const eco = window.ABADINO_ECONOMY, st = eco.getState(), rates = eco.getProductionRates();
    const box = openModal("⚖️ دیوان خزانه و احوال مردم", `
      <div class="ab-row-item"><span>درآمد مالیات در دقیقه</span><strong>🪙 ${toFa(rates.coinsPerMin)}+</strong></div>
      <div class="ab-row-item"><span>تراز آب در دقیقه</span><strong>💧 ${toFa(rates.waterNet)}</strong></div>
      <div class="ab-row-item"><span>تراز گندم و نان در دقیقه</span><strong>🌾 ${toFa(rates.foodNet)}</strong></div>
      <div class="ab-row-item"><span>تراز سوخت (نفت) در دقیقه</span><strong>🛢️ ${toFa(rates.fuelNet)}</strong></div>
      <div class="ab-row-item" style="flex-direction:column;align-items:stretch;">
        <div style="display:flex;justify-content:space-between;"><span>نرخ مالیات مردم</span><strong id="ab-tax-val">${toFa(st.taxRate)}٪</strong></div>
        <input type="range" id="ab-tax-range" min="0" max="25" value="${st.taxRate}" style="width:100%;accent-color:#f5b942;" />
      </div>
      <div class="ab-row-item"><span>انبار: چوب ${toFa(st.storage.wood)} | خشت ${toFa(st.storage.brick)} | نان ${toFa(st.storage.food)} (از ${toFa(st.storageCap)})</span></div>
    `);
    const range = box.querySelector("#ab-tax-range");
    range.addEventListener("input", () => { eco.setTaxRate(Number(range.value)); box.querySelector("#ab-tax-val").textContent = `${toFa(range.value)}٪`; });
  }

  function openMarketModal() {
    const eco = window.ABADINO_ECONOMY, st = eco.getState();
    const rows = eco.MARKET_ITEMS.map(item => `
      <div class="ab-row-item">
        <div><strong>${item.icon} ${item.name}</strong><div style="font-size:11px;color:#d6cbb8;">خرید: ${toFa(item.buyPrice * 10)} 🪙 | فروش: ${toFa(item.sellPrice * 10)} 🪙</div></div>
        <div style="display:flex;gap:5px;"><button class="ab-btn-gold" style="padding:5px 10px;" data-buy="${item.key}">خرید ۱۰</button><button class="ab-btn-dark" style="padding:5px 10px;" data-sell="${item.key}">فروش ۱۰</button></div>
      </div>`).join("");
    const box = openModal(`🏪 بازارچه آبادی (سکه: ${toFa(st.coins)})`, rows);
    box.querySelectorAll("[data-buy]").forEach(btn => btn.addEventListener("click", () => { const r = eco.buyMarketItem(btn.dataset.buy, 10); r.ok ? (toast("خرید انجام شد ✓"), openMarketModal()) : toast(r.reason, true); }));
    box.querySelectorAll("[data-sell]").forEach(btn => btn.addEventListener("click", () => { const r = eco.sellMarketItem(btn.dataset.sell, 10); r.ok ? (toast("فروش انجام شد ✓"), openMarketModal()) : toast(r.reason, true); }));
  }

  function openLandModal() {
    const st = window.ABADINO_ECONOMY.getState();
    openModal("🗺️ سند زمین و قلمرو", `
      <p style="font-size:12px;color:#e7dcc8;line-height:1.8;">قطعات آزادشده: <strong>${toFa(st.unlockedPlots)} از ${toFa(st.totalPlots)}</strong> قطعه.</p>
      <div class="ab-row-item"><span>جاده اصلی کاروان‌ها</span><strong style="color:#f87171;">ساخت ممنوع</strong></div>
      <div class="ab-row-item"><span>کوهپایه شمال</span><strong style="color:#99f6e4;">مناسب قنات، سد و معدن</strong></div>
      <div class="ab-row-item"><span>حاشیه رودخانه جنوب</span><strong style="color:#86efac;">مناسب مزرعه و نهر آب</strong></div>
    `);
  }

  function openVoicesModal() {
    openModal("🗣️ صدای مردم آبادی", window.ABADINO_ECONOMY.getPeopleVoices().map(v => `<div class="ab-row-item" style="flex-direction:column;align-items:flex-start;"><strong style="color:#ffd97d;">${v.speaker}:</strong><span>${v.text}</span></div>`).join(""));
  }

  function openDarolModal() {
    const darol = window.ABADINO_ECONOMY.getState().buildings.find(b => b.type === "darolhokoumeh");
    if (!darol) return openModal("🏛️ دارالحکومه", `<p style="font-size:12.5px;">دارالحکومه هنوز بنا نشده است! از دکمه «ساخت‌وساز» آن را بسازید.</p>`);
    closeModal(); showBuildingInspectCard(darol);
  }

  function openNeighborsModal() {
    const msgs = ["سلام همسایه! آبادی باصفایی ساختی 🌿", "نیاز به گندم و سوخت دارم 🌾", "پیشنهاد پیمان دوستی می‌دهم 🤝", "کاروان کمکی فرستادم 🐪"];
    const box = openModal("🤝 همسایه‌ها و پیمان دوستی", `${msgs.map(m => `<button class="ab-btn-dark" style="width:100%;margin-bottom:6px;text-align:right;" data-qmsg="${m}">${m}</button>`).join("")}<button class="ab-btn-gold" id="ab-go-iran-map" style="width:100%;margin-top:6px;">🗺️ نقشه ایران</button>`);
    box.querySelectorAll("[data-qmsg]").forEach(btn => btn.addEventListener("click", () => toast("پیام همسایگی ثبت شد ✓")));
    box.querySelector("#ab-go-iran-map").addEventListener("click", () => { closeModal(); if (callbacks.onBackToWorld) callbacks.onBackToWorld(); });
  }

  function openMenu12Modal() {
    const box = openModal("⚙️ منوی اصلی آبادی", `<div class="ab-grid-2">
      <button class="ab-btn-gold" data-m="resume">▶️ ادامه بازی</button>
      <button class="ab-btn-dark" data-m="save">💾 ذخیره فوری</button>
      <button class="ab-btn-dark" data-m="tutorial">🎓 راهنمای حاج‌کریم</button>
      <button class="ab-btn-dark" data-m="photo">📷 حالت عکاسی</button>
      <button class="ab-btn-dark" data-m="map">🗺️ نقشه ایران</button>
      <button class="ab-btn-dark" data-m="exit">🚪 خروج به نقشه</button>
    </div>`);
    box.querySelectorAll("[data-m]").forEach(btn => btn.addEventListener("click", () => {
      const m = btn.dataset.m; closeModal();
      if (m === "save") { window.ABADINO_ECONOMY.save(); toast("آبادی ذخیره شد ✓"); }
      else if (m === "tutorial") showFirstTimeWelcome(currentPlayer, true);
      else if (m === "photo") togglePhotoMode(true);
      else if ((m === "map" || m === "exit") && callbacks.onBackToWorld) callbacks.onBackToWorld();
    }));
  }

  function stopWelcomeMedia() {
    if (typeInterval) { clearInterval(typeInterval); typeInterval = null; }
    if (welcomeAudio) { try { welcomeAudio.pause(); welcomeAudio.currentTime = 0; } catch (e) {} }
  }

  function closeWelcome() {
    stopWelcomeMedia();
    if (window.ABADINO_ECONOMY && window.ABADINO_ECONOMY.getState().tutorialStep === 0) window.ABADINO_ECONOMY.setTutorialStep(1);
    if (overlayEl) { overlayEl.style.opacity = "0"; setTimeout(() => { if (overlayEl && overlayEl.parentElement) overlayEl.parentElement.removeChild(overlayEl); overlayEl = null; }, 220); }
  }

  function showFirstTimeWelcome(playerData, forceShow = false) {
    currentPlayer = playerData || currentPlayer;
    buildHUD();
    updateRotateGuard();

    const eco = window.ABADINO_ECONOMY;
    if (!forceShow && eco && eco.getState().tutorialStep > 0) return;
    if (overlayEl) return;

    const stage = document.getElementById("stage-village") || document.body;
    overlayEl = document.createElement("div");
    overlayEl.dir = "rtl";
    overlayEl.style.cssText = "position:fixed;inset:0;z-index:99990;display:flex;align-items:flex-end;justify-content:center;padding:14px;background:rgba(10,6,3,0.48);transition:opacity 0.25s ease;";
    overlayEl.innerHTML = `<div style="width:100%;max-width:520px;display:flex;gap:12px;align-items:flex-end;background:linear-gradient(180deg, rgba(44,28,15,0.97), rgba(24,15,8,0.99));border:2px solid #d49b38;border-radius:18px;padding:12px 14px;box-shadow:0 16px 40px rgba(0,0,0,0.75);">
      <div style="flex-shrink:0;width:64px;height:64px;border-radius:13px;overflow:hidden;border:2px solid #f5b942;background:#1e130a;"><img src="haji.png" alt="حاج‌کریم" style="width:100%;height:100%;object-fit:cover;object-position:top;" onerror="this.style.display='none'" /></div>
      <div style="flex:1;min-width:0;"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;"><span style="font-size:12.5px;font-weight:900;color:#ffd97d;">حاج‌کریم</span><button id="ab-haji-skip" style="font-family:inherit;font-size:11.5px;font-weight:800;color:#fff6dc;background:#9a550c;border:1px solid #f5b942;border-radius:9px;padding:3px 10px;cursor:pointer;">شروع کار ✓</button></div><p id="ab-haji-txt" style="margin:0;font-size:12px;line-height:1.7;color:#fdf6e7;"></p></div>
    </div>`;
    stage.appendChild(overlayEl);

    const txtEl = overlayEl.querySelector("#ab-haji-txt");
    overlayEl.querySelector("#ab-haji-skip").addEventListener("click", e => { e.stopPropagation(); closeWelcome(); });
    let idx = 0;
    typeInterval = setInterval(() => {
      idx += 2;
      if (idx >= WELCOME_TEXT.length) { txtEl.textContent = WELCOME_TEXT; clearInterval(typeInterval); typeInterval = null; }
      else txtEl.textContent = WELCOME_TEXT.slice(0, idx);
    }, 28);

    const vol = getVoiceVolume();
    if (vol > 0.01) { try { const a = getOrCreateAudio(); a.currentTime = 0; a.volume = vol; a.play().catch(() => {}); } catch (e) {} }
  }

  function onViewportChange() {
    updateRotateGuard();
    requestAnimationFrame(syncDrawerPosition);
  }

  function init(opts = {}) {
    callbacks = opts;
    forceLandscapeBypass = false;
    buildHUD();
    requestLandscapeLock();
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("orientationchange", onViewportChange);
  }

  function close() {
    window.removeEventListener("resize", onViewportChange);
    window.removeEventListener("orientationchange", onViewportChange);
    unlockOrientationLock();
    stopWelcomeMedia();
    if (unsubEco) { unsubEco(); unsubEco = null; }
    if (rotateGuardEl && rotateGuardEl.parentElement) rotateGuardEl.parentElement.removeChild(rotateGuardEl);
    rotateGuardEl = null;
    if (overlayEl && overlayEl.parentElement) overlayEl.parentElement.removeChild(overlayEl);
    overlayEl = null;
    if (hudRoot && hudRoot.parentElement) hudRoot.parentElement.removeChild(hudRoot);
    hudRoot = null;
  }

  return { init, prepareAudioOnGesture, showFirstTimeWelcome, showBuildingInspectCard, toast, close };
})();
