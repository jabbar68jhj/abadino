/* =========================================================
   آبادینو | رابط کاربری سه‌بعدی سبک کلش، جزئیات جمعیت/کارگر/رضایت و کشوی گوشه چپ (village-hud.js)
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

  const toFa = s => String(s).replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);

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
    turquoiseGem: `
      <svg viewBox="0 0 42 42">
        <defs>
          <linearGradient id="abTurqG" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#ccfbf1"/>
            <stop offset="48%" stop-color="#14b8a6"/>
            <stop offset="100%" stop-color="#115e59"/>
          </linearGradient>
        </defs>
        <polygon points="21,3 36,14 30,37 12,37 6,14" fill="url(#abTurqG)" stroke="#f0fdfa" stroke-width="2.2" stroke-linejoin="round"/>
        <polygon points="21,8.5 29.5,15.5 25.5,30.5 16.5,30.5 12.5,15.5" fill="rgba(255,255,255,0.3)"/>
      </svg>`,
    pop: `
      <svg viewBox="0 0 30 30">
        <circle cx="11" cy="10" r="4.5" fill="#fde68a" stroke="#78350f" stroke-width="1.5"/>
        <path d="M3.5 24.5 C3.5 18 18.5 18 18.5 24.5 Z" fill="#f59e0b" stroke="#fef3c7" stroke-width="1.5"/>
        <circle cx="20.5" cy="11.5" r="3.6" fill="#fef08a" stroke="#78350f" stroke-width="1.3"/>
        <path d="M15.5 24.5 C15.5 19.5 26.5 19.5 26.5 24.5 Z" fill="#d97706" stroke="#fef3c7" stroke-width="1.3"/>
      </svg>`,
    // آیکون کاملاً واضح کارگر/بنا (چکش بنایی برجسته سبک کلش)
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

      /* دکمه‌های ناوبری پایین چپ با متریال برجسته و براق سبک کلش */
      #stage-village .map-ctrl-btn {
        width:36px !important; height:36px !important; border-radius:12px !important;
        font-size:15px !important; font-weight:900 !important;
        background:linear-gradient(180deg, #52361c 0%, #2a1a0c 52%, #180e06 100%) !important;
        border:2px solid #f5c156 !important;
        box-shadow:0 6px 14px rgba(0,0,0,0.78), inset 0 2px 0 rgba(255,250,220,0.48), inset 0 -2px 4px rgba(0,0,0,0.5) !important;
        transition:transform 0.12s ease !important;
      }
      #stage-village .map-ctrl-btn:active { transform:scale(0.91) !important; }

      /* نوار وضعیت دقیقاً بالا وسط */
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

      /* نوارهای سه‌بعدی سمت راست: همه دقیقاً هم‌راستا از سمت راست */
      .ab-right-stack {
        position:fixed; top:45px; right:12px;
        display:flex; flex-direction:column; gap:6px;
        align-items:flex-start; /* در RTL یعنی چسبیده به لبه راست */
        z-index:50;
      }
      .ab-clash-bar {
        position:relative; width:116px; height:21px;
        background:linear-gradient(180deg, #130c07 0%, #2a1d13 100%);
        border:2px solid #8a6234; border-radius:9px;
        box-shadow:0 5px 12px rgba(0,0,0,0.78), inset 0 2px 6px rgba(0,0,0,0.92), 0 0 0 1px rgba(0,0,0,0.5);
        padding:2px; display:flex; align-items:center;
      }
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

      .ab-clash-val {
        position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
        padding-right:12px; font-size:10.5px; font-weight:900; color:#fff;
        text-shadow:0 1.5px 2px #000, 0 0 4px #000; z-index:2;
      }
      .ab-clash-ico {
        position:absolute; right:-10px; top:50%; transform:translateY(-50%);
        width:25px; height:25px; z-index:3;
        filter:drop-shadow(0 3px 4px rgba(0,0,0,0.85));
      }

      /* فیروزه دقیقاً زیر نفت و هم‌راستا با لبه راست */
      .ab-gem-only {
        position:relative; width:82px; height:21px; padding:0 18px 0 8px;
        background:linear-gradient(180deg, #123634 0%, #071919 100%);
        border:2px solid #2dd4bf; border-radius:9px;
        box-shadow:0 5px 12px rgba(0,0,0,0.75), inset 0 1.5px 0 rgba(204,251,241,0.38);
        display:flex; align-items:center; justify-content:center;
        font-size:11px; font-weight:900; color:#ccfbf1;
        text-shadow:0 1.5px 2px #000;
      }

      /* کشوی سقفی دقیقاً در گوشه بالا سمت چپ (فلش مشکی) */
      .ab-drawer-corner {
        position:fixed; top:0; left:4px; z-index:65;
        direction:ltr; /* قفل کردن گیره دقیقاً در لبه چپ صفحه */
        display:flex; flex-direction:column; align-items:flex-start;
        transition:transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
      }
      .ab-drawer-panel {
        direction:rtl;
        display:flex; flex-direction:column; gap:5px;
        padding:8px;
        background:linear-gradient(180deg, #382515, #180f08);
        border:2px solid #eab346; border-top:none;
        border-radius:0 0 14px 14px;
        box-shadow:0 14px 30px rgba(0,0,0,0.82), inset 0 1px 0 rgba(255,245,205,0.28);
      }
      .ab-drawer-item {
        padding:7px 12px; border-radius:10px;
        background:linear-gradient(180deg, rgba(255,255,255,0.13), rgba(255,255,255,0.03));
        border:1.5px solid rgba(245,185,66,0.48);
        color:#fff8e7; font-family:inherit; font-size:11.5px; font-weight:800;
        cursor:pointer; text-align:right; white-space:nowrap;
        box-shadow:0 3px 7px rgba(0,0,0,0.4);
      }
      .ab-drawer-item:active { background:rgba(245,185,66,0.26); transform:scale(0.97); }
      .ab-drawer-knob {
        margin-left:0;
        padding:3px 10px 4px;
        background:linear-gradient(180deg, #f0a535 0%, #a85a0c 60%, #7c3f06 100%);
        border:2px solid #fef08a; border-top:none;
        border-radius:0 0 11px 11px;
        color:#fffbeb; font-family:inherit; font-size:11px; font-weight:900;
        line-height:1.1; cursor:pointer;
        box-shadow:0 6px 14px rgba(0,0,0,0.72), inset 0 1.5px 0 rgba(255,255,255,0.5);
      }

      /* پنجره توضیحات (جمعیت، کارگر، رضایت) سبک کلش */
      .ab-popover {
        position:fixed; top:46px; left:50%; transform:translateX(-50%);
        width:min(310px, 88vw); z-index:70;
        background:linear-gradient(180deg, #332214 0%, #191009 100%);
        border:2px solid #eab346; border-radius:16px;
        padding:12px 14px; color:#fff8e7;
        box-shadow:0 16px 38px rgba(0,0,0,0.85), inset 0 1.5px 0 rgba(255,245,205,0.3);
      }
      .ab-pop-head {
        display:flex; align-items:center; justify-content:space-between;
        border-bottom:1px solid rgba(245,185,66,0.28); padding-bottom:6px; margin-bottom:8px;
      }
      .ab-pop-title { font-size:13.5px; font-weight:900; color:#fde047; display:flex; align-items:center; gap:6px; }
      .ab-pop-close {
        width:24px; height:24px; border-radius:8px; border:1px solid rgba(245,185,66,0.45);
        background:rgba(255,255,255,0.08); color:#fff; font-size:12px; cursor:pointer;
      }
      .ab-pop-row {
        display:flex; justify-content:space-between; align-items:center;
        font-size:11.5px; padding:4px 0; border-bottom:1px dashed rgba(255,255,255,0.08);
      }
      .ab-pop-row:last-child { border-bottom:none; }
      .ab-tag-pos { color:#86efac; font-weight:800; }
      .ab-tag-neg { color:#fca5a5; font-weight:800; }
      .ab-pop-note { margin-top:7px; font-size:11px; color:#e7dcc8; line-height:1.65; background:rgba(0,0,0,0.25); padding:6px 8px; border-radius:9px; }

      /* مودال‌ها */
      .ab-modal-bg { position:fixed; inset:0; background:rgba(8,6,4,0.74); display:flex; align-items:center; justify-content:center; padding:14px; z-index:90; }
      .ab-modal-box { width:100%; max-width:440px; max-height:80vh; overflow-y:auto; background:linear-gradient(180deg, #2d1f14, #150f0a); border:2px solid #eab346; border-radius:18px; padding:14px 16px; color:#fdf5e6; box-shadow:0 18px 46px rgba(0,0,0,0.85), inset 0 1.5px 0 rgba(255,242,195,0.25); }
      .ab-modal-head { display:flex; align-items:center; justify-content:space-between; margin-bottom:10px; border-bottom:1px solid rgba(245,185,66,0.25); padding-bottom:8px; }
      .ab-modal-title { font-size:15px; font-weight:900; color:#ffd97d; margin:0; }
      .ab-close-x { width:30px; height:30px; border-radius:10px; border:1px solid rgba(245,185,66,0.45); background:rgba(255,255,255,0.08); color:#fff; cursor:pointer; font-size:14px; }
      .ab-row-item { display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 10px; border-radius:12px; background:rgba(255,255,255,0.05); margin-bottom:6px; font-size:12px; }
      .ab-btn-gold { padding:6px 11px; border-radius:10px; border:1px solid #fde68a; background:linear-gradient(180deg, #e59a2c, #96520b); color:#fff; font-family:inherit; font-size:11.5px; font-weight:800; cursor:pointer; box-shadow:0 3px 8px rgba(0,0,0,0.45); }
      .ab-btn-dark { padding:6px 11px; border-radius:10px; border:1px solid rgba(245,185,66,0.45); background:rgba(255,255,255,0.08); color:#fde68a; font-family:inherit; font-size:11.5px; font-weight:800; cursor:pointer; }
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
    toastTimer = setTimeout(() => { if (toastEl) toastEl.classList.add("ab-hidden"); }, 2500);
  }

  function syncDrawer() {
    const corner = hudRoot && hudRoot.querySelector("#ab-drawer-corner");
    const panel = hudRoot && hudRoot.querySelector("#ab-drawer-panel");
    const arrow = hudRoot && hudRoot.querySelector("#ab-drawer-arrow");
    if (!corner || !panel || !arrow) return;
    const h = panel.offsetHeight || 155;
    corner.style.transform = isDrawerOpen ? "translateY(0px)" : `translateY(-${h}px)`;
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
            ? "هنوز خانه‌ای ساخته نشده است. با ساخت خانه کاه‌گلی، مسافران کاروان‌ها در آبادی ساکن می‌شوند."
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
        <div class="ab-pop-note">هر بار که دارالحکومه را ۳ سطح ارتقا دهید، یک کارگر جدید به تیم ساخت‌وساز آبادی اضافه می‌شود.</div>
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

      if (st.populationCap === 0) negList.push("✕ نبود خانه برای سکونت اهالی");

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

  function buildHUD() {
    if (hudRoot) return;
    injectStyles();
    const stage = document.getElementById("stage-village") || document.body;

    hudRoot = document.createElement("div");
    hudRoot.id = "ab-hud-root";
    hudRoot.innerHTML = `
      <!-- نوار وضعیت دقیقاً بالا وسط -->
      <div class="ab-top-center ab-ptr" id="ab-top-center">
        <div class="ab-stat-chip clickable" id="ab-chip-pop" title="جمعیت">${SVG_ICONS.pop}<span id="ab-st-pop">۰/۰</span></div>
        <div class="ab-sep"></div>
        <div class="ab-stat-chip clickable" id="ab-chip-wrk" title="کارگر">${SVG_ICONS.worker}<span id="ab-st-wrk">۲/۲</span></div>
        <div class="ab-sep"></div>
        <div class="ab-stat-chip clickable" id="ab-chip-sat" title="رضایت">${SVG_ICONS.happy}<span id="ab-st-sat">۷۸٪</span></div>
        <div class="ab-sep"></div>
        <div class="ab-stat-chip" title="فصل و تاریخ">${SVG_ICONS.calendar}<span id="ab-st-date">بهار • ۱ فروردین ۱۲۸۰</span></div>
      </div>

      <!-- نوارهای سه‌بعدی سمت راست، همه هم‌راستا از لبه راست -->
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

      <!-- کشوی سقفی گوشه بالا سمت چپ -->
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

      <!-- پنجره توضیحات جمعیت/کارگر/رضایت -->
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

    requestAnimationFrame(syncDrawer);

    hudRoot.querySelector("#ab-chip-pop").addEventListener("click", () => openStatPopover("pop"));
    hudRoot.querySelector("#ab-chip-wrk").addEventListener("click", () => openStatPopover("worker"));
    hudRoot.querySelector("#ab-chip-sat").addEventListener("click", () => openStatPopover("happy"));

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
    closePopover();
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
