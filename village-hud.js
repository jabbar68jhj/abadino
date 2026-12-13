/* =========================================================
   آبادینو | ماژول رابط کاربری، منوها و خوش‌آمدگویی حاج‌کریم (village-hud.js)
   ========================================================= */

window.ABADINO_VILLAGE_HUD = (() => {
  const WELCOME_SEEN_KEY = "abadino_haji_village_welcome_v2";
  const WELCOME_TEXT =
    "خوش آمدی کدخدایِ جوان! این دشتِ پهناور از امروز زیرِ سایه‌ی دست‌های تو جان می‌گیرد؛ زمین چشم‌به‌راهِ اراده‌ی توست تا از این دیارِ خاموش، آبادی‌ای بنا کنی که نامش زبانزدِ روزگار شود.";

  let overlayEl = null;
  let typeInterval = null;
  let welcomeAudio = null;

  function getVoiceVolume() {
    try {
      const s = JSON.parse(localStorage.getItem("abadino_settings_v2") || "null");
      if (s && s.muted) return 0;
      const master = s ? (Number(s.masterVol) || 85) / 100 : 0.85;
      const voice = s ? (Number(s.narratorVol ?? s.voiceVol) || 100) / 100 : 1.0;
      return Math.max(0, Math.min(1, master * voice));
    } catch (e) {
      return 0.85;
    }
  }

  // آماده‌سازی فایل صوتی در لحظه لمس دکمه ورود تا مرورگر موبایل پخش را مسدود نکند
  function prepareAudioOnGesture() {
    if (hasSeenWelcome()) return;
    try {
      if (!welcomeAudio) {
        welcomeAudio = new Audio("haji_welcome.mp3?v=" + Date.now());
        welcomeAudio.preload = "auto";
      }
      welcomeAudio.volume = 0;
      const p = welcomeAudio.play();
      if (p && typeof p.then === "function") {
        p.then(() => {
          welcomeAudio.pause();
          welcomeAudio.currentTime = 0;
        }).catch(() => {});
      }
    } catch (e) {}
  }

  function stopWelcomeMedia() {
    if (typeInterval) {
      clearInterval(typeInterval);
      typeInterval = null;
    }
    if (welcomeAudio) {
      try {
        welcomeAudio.pause();
        welcomeAudio.currentTime = 0;
      } catch (e) {}
      welcomeAudio = null;
    }
  }

  function closeWelcome() {
    stopWelcomeMedia();
    try {
      localStorage.setItem(WELCOME_SEEN_KEY, "1");
    } catch (e) {}

    if (overlayEl) {
      overlayEl.style.opacity = "0";
      overlayEl.style.transform = "translateY(14px)";
      setTimeout(() => {
        if (overlayEl && overlayEl.parentElement) {
          overlayEl.parentElement.removeChild(overlayEl);
        }
        overlayEl = null;
      }, 240);
    }
  }

  function hasSeenWelcome() {
    try {
      return localStorage.getItem(WELCOME_SEEN_KEY) === "1";
    } catch (e) {
      return false;
    }
  }

  function resetWelcomeForTest() {
    try {
      localStorage.removeItem(WELCOME_SEEN_KEY);
    } catch (e) {}
  }

  function showFirstTimeWelcome() {
    if (hasSeenWelcome() || overlayEl) return;

    const stage = document.getElementById("stage-village") || document.body;

    overlayEl = document.createElement("div");
    overlayEl.id = "village-haji-welcome-box";
    overlayEl.dir = "rtl";
    overlayEl.style.cssText = [
      "position:fixed",
      "inset:0",
      "z-index:9500",
      "display:flex",
      "flex-direction:column",
      "justify-content:flex-end",
      "align-items:center",
      "padding:16px 14px 26px",
      "background:radial-gradient(circle at 50% 45%, rgba(15,10,5,0.12), rgba(10,6,3,0.52))",
      "opacity:0",
      "transform:translateY(14px)",
      "transition:opacity 0.28s ease, transform 0.28s ease",
      "pointer-events:auto"
    ].join(";");

    const card = document.createElement("div");
    card.style.cssText = [
      "position:relative",
      "width:100%",
      "max-width:560px",
      "display:flex",
      "align-items:flex-end",
      "gap:12px",
      "background:linear-gradient(180deg, rgba(44,28,15,0.96), rgba(26,16,8,0.98))",
      "border:2px solid #d49b38",
      "border-radius:18px",
      "padding:14px 16px",
      "box-shadow:0 16px 40px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,232,175,0.28)"
    ].join(";");

    const avatarWrap = document.createElement("div");
    avatarWrap.style.cssText = [
      "flex-shrink:0",
      "width:74px",
      "height:74px",
      "border-radius:14px",
      "overflow:hidden",
      "border:2px solid #f5b942",
      "background:#1e130a",
      "box-shadow:0 6px 16px rgba(0,0,0,0.45)"
    ].join(";");

    const avatarImg = document.createElement("img");
    avatarImg.src = "haji.png";
    avatarImg.alt = "حاج‌کریم";
    avatarImg.style.cssText = "width:100%;height:100%;object-fit:cover;object-position:top center;display:block;";
    avatarImg.onerror = () => {
      avatarImg.style.display = "none";
    };
    avatarWrap.appendChild(avatarImg);

    const contentCol = document.createElement("div");
    contentCol.style.cssText = "flex:1;min-width:0;display:flex;flex-direction:column;gap:6px;";

    const headerRow = document.createElement("div");
    headerRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;";

    const nameBadge = document.createElement("span");
    nameBadge.textContent = "حاج‌کریم";
    nameBadge.style.cssText = [
      "font-family:Vazirmatn,sans-serif",
      "font-size:13px",
      "font-weight:900",
      "color:#ffd97d",
      "background:rgba(212,155,56,0.18)",
      "border:1px solid rgba(245,185,66,0.45)",
      "padding:2px 10px",
      "border-radius:999px"
    ].join(";");

    const skipBtn = document.createElement("button");
    skipBtn.type = "button";
    skipBtn.textContent = "رد کردن ✕";
    skipBtn.style.cssText = [
      "font-family:Vazirmatn,sans-serif",
      "font-size:12px",
      "font-weight:800",
      "color:#fff6dc",
      "background:linear-gradient(180deg, #b87424, #874e12)",
      "border:1px solid #f5b942",
      "border-radius:10px",
      "padding:4px 12px",
      "cursor:pointer",
      "box-shadow:0 3px 10px rgba(0,0,0,0.35)"
    ].join(";");
    skipBtn.addEventListener("click", e => {
      e.stopPropagation();
      closeWelcome();
    });

    headerRow.appendChild(nameBadge);
    headerRow.appendChild(skipBtn);

    const textEl = document.createElement("p");
    textEl.style.cssText = [
      "margin:0",
      "font-family:Vazirmatn,sans-serif",
      "font-size:13.5px",
      "line-height:1.8",
      "font-weight:600",
      "color:#fdf6e7",
      "text-align:justify"
    ].join(";");

    contentCol.appendChild(headerRow);
    contentCol.appendChild(textEl);

    card.appendChild(avatarWrap);
    card.appendChild(contentCol);
    overlayEl.appendChild(card);
    stage.appendChild(overlayEl);

    requestAnimationFrame(() => {
      if (overlayEl) {
        overlayEl.style.opacity = "1";
        overlayEl.style.transform = "translateY(0)";
      }
    });

    let idx = 0;
    let isDone = false;
    typeInterval = setInterval(() => {
      idx += 2;
      if (idx >= WELCOME_TEXT.length) {
        textEl.textContent = WELCOME_TEXT;
        isDone = true;
        clearInterval(typeInterval);
        typeInterval = null;
        skipBtn.textContent = "شروع کار ✓";
      } else {
        textEl.textContent = WELCOME_TEXT.slice(0, idx);
      }
    }, 28);

    card.addEventListener("click", () => {
      if (!isDone) {
        if (typeInterval) {
          clearInterval(typeInterval);
          typeInterval = null;
        }
        textEl.textContent = WELCOME_TEXT;
        isDone = true;
        skipBtn.textContent = "شروع کار ✓";
      } else {
        closeWelcome();
      }
    });

    const vol = getVoiceVolume();
    if (vol > 0.01) {
      try {
        if (!welcomeAudio) {
          welcomeAudio = new Audio("haji_welcome.mp3?v=" + Date.now());
        }
        welcomeAudio.currentTime = 0;
        welcomeAudio.volume = vol;
        welcomeAudio.play().catch(() => {});
      } catch (e) {}
    }
  }

  function close() {
    stopWelcomeMedia();
    if (overlayEl && overlayEl.parentElement) {
      overlayEl.parentElement.removeChild(overlayEl);
    }
    overlayEl = null;
  }

  return {
    prepareAudioOnGesture,
    showFirstTimeWelcome,
    resetWelcomeForTest,
    closeWelcome,
    close
  };
})();
