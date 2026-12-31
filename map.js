/* =========================================================
   آبادینو | موتور نقشه رایگان و دقیق ایران + سیستم گفت‌وگو (map.js)
   بدون نیاز به API Key، بدون متن روی پین‌ها، با درخواست چت دوطرفه
   ========================================================= */

window.ABADINO_MAP = (() => {
  let map = null;
  let markersLayer = null;
  let api = null;
  let allAbadis = [];
  let inspectedAbadi = null;
  let selectedUid = null;
  let initialized = false;

  const IRAN_CENTER = [32.4279, 53.6880];
  const IRAN_BOUNDS = [[23.0, 42.0], [41.5, 65.5]];

  function initLeaflet() {
    if (map) {
      setTimeout(() => map.invalidateSize(), 120);
      return;
    }
    const mapEl = document.getElementById("iran-leaflet-map");
    if (typeof L === "undefined") {
      if (mapEl && !mapEl.querySelector(".map-offline-fallback")) {
        mapEl.innerHTML = `<div class="map-offline-fallback" style="height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center;color:#fde68a;font-size:0.86rem;line-height:1.8;">
          <div style="font-size:2rem;margin-bottom:6px;">🗺️</div>
          <strong>نقشه آنلاین در دسترس نیست</strong>
          <span style="color:#9ca3af;font-size:0.78rem;">ارتباط با سرویس نقشه برقرار نشد، اما فهرست آبادی‌ها و ورود به آبادی شما کاملاً فعال است.</span>
        </div>`;
      }
      return;
    }

    map = L.map("iran-leaflet-map", {
      center: IRAN_CENTER,
      zoom: 5,
      minZoom: 4.5,
      maxZoom: 13,
      maxBounds: IRAN_BOUNDS,
      maxBoundsViscosity: 0.85,
      zoomControl: false,
      attributionControl: false
    });

    // لایه نقشه کاملاً رایگان و بدون API Key (OpenStreetMap) با مدیریت خطای قطع اینترنت
    let tileErrCount = 0;
    const osmLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 14
    }).addTo(map);
    osmLayer.on("tileerror", () => {
      tileErrCount++;
      if (tileErrCount === 4 && mapEl && !mapEl.querySelector(".map-tile-warn")) {
        const warn = document.createElement("div");
        warn.className = "map-tile-warn";
        warn.style.cssText = "position:absolute;top:52px;left:50%;transform:translateX(-50%);z-index:510;background:rgba(15,18,25,0.9);border:1px solid rgba(245,185,66,0.5);color:#fde68a;padding:5px 12px;border-radius:999px;font-size:0.74rem;pointer-events:none;white-space:nowrap;";
        warn.textContent = "⚠️ بارگذاری کاشی‌های نقشه کند یا قطع است (آبادی شما فعال است)";
        mapEl.appendChild(warn);
      }
    });

    if (window.ABADINO_DATA && window.ABADINO_DATA.SILK_ROAD_COORDS) {
      L.polyline(window.ABADINO_DATA.SILK_ROAD_COORDS, {
        color: "#f5b942",
        weight: 2.5,
        opacity: 0.85,
        dashArray: "7 7"
      }).addTo(map);
    }

    markersLayer = L.layerGroup().addTo(map);
    map.on("zoomend", renderMarkers);
    map.on("moveend", () => { if (map && map.getZoom() >= 7) renderMarkers(); });
    setTimeout(() => map.invalidateSize(), 160);
  }

  function flyToCoords(lat, lng, zoom = 10) {
    if (!map) return;
    map.flyTo([lat, lng], zoom, { duration: 0.85 });
  }

  function resetView() {
    if (!map) return;
    selectedUid = null;
    map.flyTo(IRAN_CENTER, 5, { duration: 0.75 });
  }

  function renderMarkers() {
    if (!map || !markersLayer || !window.ABADINO_DATA) return;
    markersLayer.clearLayers();
    if (!allAbadis.length) return;

    const zoom = map.getZoom();
    const curUser = api.getCurrentUser();
    const { PROVINCES, getCityCoords } = window.ABADINO_DATA;

    if (zoom < 7) {
      const byProv = {};
      allAbadis.forEach(a => {
        if (!PROVINCES[a.province]) return;
        if (!byProv[a.province]) byProv[a.province] = [];
        byProv[a.province].push(a);
      });

      Object.entries(byProv).forEach(([provName, list]) => {
        const prov = PROVINCES[provName];
        const hasMine = !!(curUser && list.some(x => x.uid === curUser.uid));
        const size = Math.min(52, 30 + list.length * 4);
        const fontSize = Math.max(14, Math.round(size * 0.44));

        const icon = L.divIcon({
          className: "abadi-cluster-icon",
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
          html: `<div class="abadi-cluster-bubble ${hasMine ? "has-mine" : ""}" style="font-size:${fontSize}px">${api.toFa(list.length)}</div>`
        });

        const marker = L.marker(prov.center, { icon }).addTo(markersLayer);
        marker.on("click", () => {
          api.playChime(587, 0.1);
          if (list.length === 1) {
            const [lat, lng] = getCityCoords(list[0].province, list[0].city);
            selectedUid = list[0].uid;
            flyToCoords(lat, lng, 9);
            openInspectModal(list[0]);
          } else {
            flyToCoords(prov.center[0], prov.center[1], 8);
          }
        });
      });
    } else {
      const cityBuckets = {};
      allAbadis.forEach(a => {
        const key = `${a.province}|${a.city}`;
        if (!cityBuckets[key]) cityBuckets[key] = [];
        cityBuckets[key].push(a);
      });

      const viewBounds = map.getBounds ? map.getBounds().pad(0.15) : null;
      Object.values(cityBuckets).forEach(group => {
        group.forEach((ab, idx) => {
          let [lat, lng] = getCityCoords(ab.province, ab.city);
          if (group.length > 1) {
            const angle = (idx / group.length) * Math.PI * 2;
            lat += Math.cos(angle) * 0.035;
            lng += Math.sin(angle) * 0.035;
          }
          if (viewBounds && !viewBounds.contains([lat, lng])) return;

          const isMine = !!(curUser && ab.uid === curUser.uid);
          const isSelected = selectedUid === ab.uid;
          const badgeSymbol = isMine ? "👑" : "🏡";
          const classes = ["abadi-node"];
          if (isMine) classes.push("is-mine");
          if (isSelected) classes.push("is-selected");

          const icon = L.divIcon({
            className: "abadi-pin-icon",
            iconSize: [0, 0],
            html: `<div class="${classes.join(" ")}">${badgeSymbol}</div>`
          });

          const marker = L.marker([lat, lng], { icon }).addTo(markersLayer);
          marker.on("click", () => {
            api.playChime(622, 0.1);
            selectedUid = ab.uid;
            renderMarkers();
            openInspectModal(ab);
          });
        });
      });
    }
  }

  function getInviteCode() {
    const u = api.getCurrentUser();
    const raw = (u && u.uid ? u.uid : "ABADINO").replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
    return (raw.slice(0, 6) || "AB7X9K").padEnd(6, "7");
  }

  function renderWorldUI() {
    const curUser = api.getCurrentUser();
    const curPlayer = api.getCurrentPlayer();
    const hasAbadi = !!(curPlayer && curPlayer.abadiName);

    document.getElementById("my-invite-code").textContent = getInviteCode();
    document.getElementById("world-no-abadi-card").classList.toggle("hidden", hasAbadi);
    document.getElementById("world-my-abadi-card").classList.toggle("hidden", !hasAbadi);
    document.getElementById("btn-map-gps").classList.toggle("hidden", !hasAbadi);

    const hudCount = document.getElementById("map-hud-count");
    if (hudCount) hudCount.textContent = `${api.toFa(allAbadis.length)} آبادی فعال در ایران`;

    if (hasAbadi) {
      const [lat, lng] = window.ABADINO_DATA.getCityCoords(curPlayer.province, curPlayer.city);
      const silkKm = window.ABADINO_DATA.getDistanceToSilkRoad(lat, lng);
      document.getElementById("my-abadi-title").textContent = curPlayer.abadiName;
      document.getElementById("my-abadi-loc").textContent = `${curPlayer.city} • ${curPlayer.province}`;
      document.getElementById("my-abadi-silk").textContent = `${api.toFa(silkKm)} کیلومتر`;
      document.getElementById("my-abadi-mayor").textContent = curPlayer.username;
      const myIdx = allAbadis.findIndex(x => curUser && x.uid === curUser.uid);
      document.getElementById("my-abadi-rank-badge").textContent = `رتبه ${api.toFa(myIdx >= 0 ? myIdx + 1 : 1)} از ${api.toFa(Math.max(1, allAbadis.length))}`;
    }

    document.getElementById("total-abadis-count").textContent = `${api.toFa(allAbadis.length)} آبادی`;
    renderDirectory(document.getElementById("input-search-abadi").value);
    renderMarkers();
  }

  function renderDirectory(query = "") {
    const curUser = api.getCurrentUser();
    const q = query.trim().toLowerCase();
    const listEl = document.getElementById("world-abadi-list");

    if (!allAbadis.length) {
      listEl.innerHTML = `<div class="empty-state-box">هنوز هیچ آبادی در سرزمین آبادینو بنیان‌گذاری نشده است.<br/>اولین کدخدایی باش که خشت اول را روی نقشه ایران می‌گذارد! ✨</div>`;
      return;
    }

    const filtered = allAbadis.filter(a =>
      !q ||
      (a.abadiName || "").toLowerCase().includes(q) ||
      (a.username || "").toLowerCase().includes(q) ||
      (a.province || "").toLowerCase().includes(q) ||
      (a.city || "").toLowerCase().includes(q)
    );

    if (!filtered.length) {
      listEl.innerHTML = `<div class="empty-state-box">آبادی با عبارت «${api.esc(query)}» پیدا نشد.</div>`;
      return;
    }

    listEl.innerHTML = filtered.map((a, i) => {
      const isMine = !!(curUser && a.uid === curUser.uid);
      const rep = (a.endorsedBy && a.endorsedBy.length) || 0;
      return `
        <div class="abadi-row ${isMine ? "mine" : ""}" data-uid="${api.esc(a.uid)}">
          <div>
            <span class="abadi-row-rank">${api.toFa(i + 1)}.</span>
            <span class="abadi-row-name">${api.esc(a.abadiName)} ${isMine ? "👑" : ""}</span>
          </div>
          <div class="abadi-row-loc">${api.esc(a.username)} • ${api.esc(a.city)} ${rep > 0 ? `• 🏅${api.toFa(rep)}` : ""}</div>
        </div>`;
    }).join("");

    listEl.querySelectorAll(".abadi-row").forEach(row => {
      row.addEventListener("click", () => {
        const ab = allAbadis.find(x => x.uid === row.dataset.uid);
        if (!ab) return;
        api.playChime(587, 0.1);
        selectedUid = ab.uid;
        renderMarkers();
        const [lat, lng] = window.ABADINO_DATA.getCityCoords(ab.province, ab.city);
        flyToCoords(lat, lng, 10);
        openInspectModal(ab);
      });
    });
  }

  function updateProvinceIntel(provName, cityName) {
    const box = document.getElementById("province-intel-box");
    const prov = window.ABADINO_DATA.PROVINCES[provName];
    if (!prov) { box.classList.add("hidden"); return; }

    const [lat, lng] = window.ABADINO_DATA.getCityCoords(provName, cityName);
    const silkKm = window.ABADINO_DATA.getDistanceToSilkRoad(lat, lng);
    const locLabel = cityName ? `فاصله ${cityName} تا راه ابریشم` : `فاصله تا راه ابریشم`;
    const clim = window.ABADINO_DATA.getProvinceClimate ? window.ABADINO_DATA.getProvinceClimate(provName) : null;

    const climateHtml = clim ? `
      <div style="margin:8px 0;padding:8px 10px;border-radius:10px;background:rgba(15,23,42,0.62);border:1px solid ${clim.color}55;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:5px;">
          <strong style="color:${clim.color};font-size:0.86rem;">${clim.icon} اقلیم منطقه: ${clim.name}</strong>
          <span style="font-size:0.74rem;padding:2px 8px;border-radius:999px;background:rgba(255,255,255,0.08);color:#fde68a;">دشواری شروع: ${clim.difficulty}</span>
        </div>
        <div style="font-size:0.77rem;color:#cbd5e1;margin-bottom:5px;">💧 <b>وضعیت آب:</b> ${clim.waterStatus}</div>
        <div style="font-size:0.75rem;color:#86efac;margin-bottom:4px;">
          <b>✓ مزایا:</b> ${clim.pros.map(p => `• ${p}`).join(" &nbsp; ")}
        </div>
        <div style="font-size:0.75rem;color:#fca5a5;margin-bottom:4px;">
          <b>⚠ چالش‌ها:</b> ${clim.cons.map(c => `• ${c}`).join(" &nbsp; ")}
        </div>
        <div style="font-size:0.74rem;color:#fef08a;font-style:italic;">💡 ${clim.summary}</div>
      </div>` : "";

    box.innerHTML = `
      <div class="province-intel-top">
        <strong>🏔️ جغرافیا: ${prov.terrain}</strong>
        <span>✦ ${locLabel}: ${api.toFa(silkKm)} کیلومتر</span>
      </div>
      ${climateHtml}
      <div><b>صنایع دستی:</b> ${prov.crafts}</div>
      <div><b>سوغات بومی:</b> ${prov.souvenirs}</div>
      <div><b>آثار تاریخی:</b> ${prov.landmarks}</div>
      <div><b>محصولات بومی:</b> ${prov.products}</div>`;
    box.classList.remove("hidden");
  }

  function runFoundingAnimation(abadiName, onDone) {
    const stage = document.getElementById("stage-founding");
    const fill = document.getElementById("founding-bar-fill");
    const pctEl = document.getElementById("founding-pct");
    const factEl = document.getElementById("founding-fact");
    const facts = window.ABADINO_DATA.FOUNDING_FACTS;

    document.getElementById("founding-title").textContent = `در حال بنیان‌گذاری «${abadiName}»...`;
    factEl.textContent = facts[Math.floor(Math.random() * facts.length)];
    fill.style.width = "0%";
    pctEl.textContent = "۰٪";
    stage.classList.remove("hidden");

    let p = 0;
    const timer = setInterval(() => {
      p += Math.floor(Math.random() * 14) + 9;
      if (p >= 100) {
        p = 100;
        fill.style.width = "100%";
        pctEl.textContent = "۱۰۰٪";
        clearInterval(timer);
        setTimeout(() => {
          stage.classList.add("hidden");
          if (onDone) onDone();
        }, 420);
      } else {
        fill.style.width = `${p}%`;
        pctEl.textContent = `${api.toFa(p)}٪`;
      }
    }, 150);
  }

  function switchInspectTab(tab) {
    document.querySelectorAll(".inspect-tab-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
    ["info", "diplomacy", "report"].forEach(t => {
      document.getElementById(`inspect-tab-${t}`).classList.toggle("hidden", t !== tab);
    });
    if (tab === "diplomacy" && inspectedAbadi) {
      renderChatPanel(inspectedAbadi);
    }
  }

  async function renderChatPanel(targetAbadi) {
    const curUser = api.getCurrentUser();
    const area = document.getElementById("chat-request-area");
    if (!curUser || targetAbadi.uid === curUser.uid) {
      area.innerHTML = `<div style="font-size:0.8rem;color:var(--text-muted);text-align:center;padding:8px;">این آبادی متعلق به خودتان است.</div>`;
      return;
    }

    const thread = await api.onGetChatThread(targetAbadi.uid);
    const status = thread ? thread.status : "none";
    const messages = (thread && Array.isArray(thread.messages)) ? thread.messages : [];

    if (status === "none") {
      area.innerHTML = `
        <div style="font-size:0.8rem;color:#d1d5db;margin-bottom:8px;">برای شروع گفت‌وگوی آزاد، درخواست تعامل بفرستید؛ پس از پذیرش کدخدای مقابل، گفت‌وگو باز می‌شود.</div>
        <button id="btn-send-chat-req" class="btn btn-gold shimmer-btn">🤝 ارسال درخواست گفت‌وگو و تعامل</button>`;
      document.getElementById("btn-send-chat-req").addEventListener("click", async () => {
        api.playChime(659, 0.12);
        await api.onRequestChat(targetAbadi.uid);
        api.showStatus(document.getElementById("inspect-status"), "درخواست گفت‌وگو ارسال شد ✓", false);
        renderChatPanel(targetAbadi);
      });
    } else if (status === "pending") {
      const isIncoming = thread.toUid === curUser.uid;
      if (isIncoming) {
        area.innerHTML = `
          <div style="font-size:0.82rem;color:var(--gold-light);margin-bottom:8px;">کدخدا «${api.esc(targetAbadi.username)}» درخواست گفت‌وگو و تعامل فرستاده است:</div>
          <div class="row-2">
            <button id="btn-accept-chat" class="btn btn-gold">✓ پذیرش گفت‌وگو</button>
            <button id="btn-reject-chat" class="btn btn-outline">✕ رد کردن</button>
          </div>`;
        document.getElementById("btn-accept-chat").addEventListener("click", async () => {
          api.playChime(659, 0.13);
          await api.onRespondChat(targetAbadi.uid, "accepted");
          renderChatPanel(targetAbadi);
        });
        document.getElementById("btn-reject-chat").addEventListener("click", async () => {
          api.playChime(440, 0.1);
          await api.onRespondChat(targetAbadi.uid, "rejected");
          renderChatPanel(targetAbadi);
        });
      } else {
        area.innerHTML = `
          <div style="font-size:0.82rem;color:var(--gold-light);margin-bottom:8px;">⏳ درخواست گفت‌وگو ارسال شده و در انتظار تأیید کدخدای مقابل است.</div>
          <button id="btn-demo-accept-chat" class="btn btn-outline" style="font-size:0.78rem;padding:8px 12px;">تست: شبیه‌سازی پذیرش درخواست توسط طرف مقابل</button>`;
        document.getElementById("btn-demo-accept-chat").addEventListener("click", async () => {
          api.playChime(659, 0.12);
          await api.onRespondChat(targetAbadi.uid, "accepted");
          renderChatPanel(targetAbadi);
        });
      }
    } else if (status === "rejected") {
      area.innerHTML = `<div style="font-size:0.8rem;color:#fca5a5;">درخواست گفت‌وگو رد شده است.</div>`;
    } else if (status === "accepted") {
      const bubblesHtml = messages.length
        ? messages.map(m => `<div class="chat-bubble ${m.senderUid === curUser.uid ? "me" : "them"}">${api.esc(m.text)}</div>`).join("")
        : `<div style="font-size:0.76rem;color:var(--text-muted);text-align:center;">درخواست پذیرفته شد؛ پیام خود را بنویسید.</div>`;

      area.innerHTML = `
        <div style="font-size:0.8rem;color:var(--turquoise-bright);font-weight:700;margin-bottom:6px;">💬 گفت‌وگوی فعال با کدخدا ${api.esc(targetAbadi.username)}</div>
        <div id="chat-bubbles-box" class="chat-box-messages">${bubblesHtml}</div>
        <div class="chat-send-row">
          <input type="text" id="input-chat-msg" maxlength="220" placeholder="پیام خود را بنویسید..." />
          <button id="btn-send-chat-msg" class="btn-mini-save">ارسال</button>
        </div>`;

      const sendFn = async () => {
        const inp = document.getElementById("input-chat-msg");
        const txt = inp.value.trim();
        if (!txt) return;
        inp.value = "";
        api.playChime(587, 0.1);
        await api.onSendChatMessage(targetAbadi.uid, txt);
        renderChatPanel(targetAbadi);
      };
      document.getElementById("btn-send-chat-msg").addEventListener("click", sendFn);
      document.getElementById("input-chat-msg").addEventListener("keydown", e => { if (e.key === "Enter") sendFn(); });
    }
  }

  function openInspectModal(ab) {
    inspectedAbadi = ab;
    selectedUid = ab.uid;
    renderMarkers();

    const curUser = api.getCurrentUser();
    const prov = window.ABADINO_DATA.PROVINCES[ab.province] || { landmarks: "-", crafts: "-", products: "-" };
    const [lat, lng] = window.ABADINO_DATA.getCityCoords(ab.province, ab.city);
    const silkKm = window.ABADINO_DATA.getDistanceToSilkRoad(lat, lng);
    const idx = allAbadis.findIndex(x => x.uid === ab.uid);
    const endorsedList = Array.isArray(ab.endorsedBy) ? ab.endorsedBy : [];
    const isMine = !!(curUser && ab.uid === curUser.uid);
    const alreadyEndorsed = !!(curUser && endorsedList.includes(curUser.uid));

    document.getElementById("inspect-name").textContent = ab.abadiName;
    document.getElementById("inspect-sub").textContent = `کدخدا: ${ab.username} • ${ab.city} (${ab.province})`;
    document.getElementById("ins-rank").textContent = `${api.toFa(idx >= 0 ? idx + 1 : 1)} از ${api.toFa(allAbadis.length)}`;
    document.getElementById("ins-reputation").textContent = `${api.toFa(endorsedList.length)} نشان`;
    document.getElementById("ins-mood").textContent = `${ab.size || "روستای نوپا"} • ${ab.mood || "شاد"}`;
    document.getElementById("ins-silk").textContent = `${api.toFa(silkKm)} کیلومتر`;
    const climAb = window.ABADINO_DATA.getProvinceClimate ? window.ABADINO_DATA.getProvinceClimate(ab.province) : null;
    document.getElementById("ins-heritage-box").innerHTML = `
      ${climAb ? `<div style="margin-bottom:4px;color:${climAb.color};"><b>${climAb.icon} اقلیم:</b> ${climAb.name} (${climAb.difficulty})</div>` : ""}
      <div><b>آثار تاریخی:</b> ${prov.landmarks}</div>
      <div><b>صنایع دستی:</b> ${prov.crafts}</div>
      <div><b>محصولات بومی:</b> ${prov.products}</div>`;

    const btnEndorse = document.getElementById("btn-give-endorse");
    if (isMine) {
      btnEndorse.textContent = "👑 آبادی خودت";
      btnEndorse.disabled = true;
    } else if (alreadyEndorsed) {
      btnEndorse.textContent = "🏅 نشان ثبت شد ✓";
      btnEndorse.disabled = true;
    } else {
      btnEndorse.textContent = "🏅 اهدای نشان اعتبار";
      btnEndorse.disabled = false;
    }

    document.getElementById("inspect-status").className = "status-msg";
    switchInspectTab("info");
    document.getElementById("modal-inspect-abadi").classList.remove("hidden");
  }

  function bindEvents() {
    const selectProv = document.getElementById("select-province");
    const selectCity = document.getElementById("select-city");
    const modalFound = document.getElementById("modal-found-abadi");
    const modalInspect = document.getElementById("modal-inspect-abadi");
    const setupStatus = document.getElementById("setup-status");
    const inspectStatus = document.getElementById("inspect-status");
    const inviteStatus = document.getElementById("invite-status");

    Object.keys(window.ABADINO_DATA.PROVINCES)
      .sort((a, b) => a.localeCompare(b, "fa"))
      .forEach(p => {
        const o = document.createElement("option");
        o.value = o.textContent = p;
        selectProv.appendChild(o);
      });

    selectProv.addEventListener("change", () => {
      const p = selectProv.value;
      selectCity.innerHTML = "";
      if (!p) {
        selectCity.disabled = true;
        selectCity.innerHTML = '<option value="">ابتدا استان...</option>';
        updateProvinceIntel("", "");
        return;
      }
      selectCity.disabled = false;
      selectCity.innerHTML = '<option value="">انتخاب شهر...</option>';
      Object.keys(window.ABADINO_DATA.PROVINCES[p].cities)
        .sort((a, b) => a.localeCompare(b, "fa"))
        .forEach(c => {
          const o = document.createElement("option");
          o.value = o.textContent = c;
          selectCity.appendChild(o);
        });
      updateProvinceIntel(p, "");
    });

    selectCity.addEventListener("change", () => {
      if (selectProv.value) updateProvinceIntel(selectProv.value, selectCity.value);
    });

    document.getElementById("btn-map-zoom-in").addEventListener("click", () => { api.playChime(622, 0.08); if (map) map.zoomIn(); });
    document.getElementById("btn-map-zoom-out").addEventListener("click", () => { api.playChime(440, 0.08); if (map) map.zoomOut(); });
    document.getElementById("btn-map-reset").addEventListener("click", () => { api.playChime(523, 0.09); resetView(); });
    document.getElementById("btn-map-gps").addEventListener("click", () => {
      const cp = api.getCurrentPlayer();
      if (!cp || !cp.province) return;
      api.playChime(659, 0.11);
      selectedUid = cp.uid;
      renderMarkers();
      const [lat, lng] = window.ABADINO_DATA.getCityCoords(cp.province, cp.city);
      flyToCoords(lat, lng, 10);
    });

    document.getElementById("btn-world-back").addEventListener("click", () => { api.playChime(440, 0.09); api.onBackToMenu(); });
    document.getElementById("input-search-abadi").addEventListener("input", e => renderDirectory(e.target.value));

    document.getElementById("btn-open-found-modal").addEventListener("click", () => {
      api.playChime(587, 0.11);
      const u = api.getCurrentUser();
      const inputUser = document.getElementById("input-username");
      if (u && u.displayName && !inputUser.value) inputUser.value = u.displayName;
      setupStatus.className = "status-msg";
      document.getElementById("btn-save-abadi").disabled = false;
      modalFound.classList.remove("hidden");
    });

    const closeFound = () => { api.playChime(440, 0.09); modalFound.classList.add("hidden"); };
    document.getElementById("btn-close-found").addEventListener("click", closeFound);
    document.getElementById("btn-cancel-found").addEventListener("click", closeFound);

    document.getElementById("btn-save-abadi").addEventListener("click", async () => {
      const username = document.getElementById("input-username").value.trim();
      const abadiName = document.getElementById("input-abadi").value.trim();
      const province = selectProv.value;
      const city = selectCity.value;
      const referralCode = document.getElementById("input-referral").value.trim();

      if (username.length < 2) return api.showStatus(setupStatus, "لطفاً نام کدخدا را حداقل ۲ حرف وارد کنید.", true);
      if (abadiName.length < 2) return api.showStatus(setupStatus, "لطفاً نام آبادی را حداقل ۲ حرف وارد کنید.", true);
      if (!province || !city) return api.showStatus(setupStatus, "لطفاً استان و شهر را دقیق انتخاب کنید.", true);

      const btn = document.getElementById("btn-save-abadi");
      btn.disabled = true;
      api.showStatus(setupStatus, "در حال ثبت سند رسمی آبادی...", false);

      const ok = await api.onSaveAbadi({ username, abadiName, province, city, referralCode: referralCode || null });
      if (!ok) {
        api.showStatus(setupStatus, "خطا در ذخیره اطلاعات! لطفاً اتصال اینترنت را بررسی کنید.", true);
        btn.disabled = false;
        return;
      }

      modalFound.classList.add("hidden");
      api.playChime(659.25, 0.14);
      runFoundingAnimation(abadiName, () => {
        const curUser = api.getCurrentUser();
        if (curUser) selectedUid = curUser.uid;
        renderWorldUI();
        const [lat, lng] = window.ABADINO_DATA.getCityCoords(province, city);
        flyToCoords(lat, lng, 10);
      });
    });

    document.getElementById("btn-enter-my-village").addEventListener("click", () => {
      api.playChime(659, 0.13);
      api.onEnterVillage();
    });

    document.getElementById("btn-rename-abadi").addEventListener("click", async () => {
      const cp = api.getCurrentPlayer();
      if (!cp) return;
      const newName = prompt("نام جدید آبادی خود را وارد کنید:", cp.abadiName);
      if (!newName || newName.trim().length < 2) return;
      await api.onRenameAbadi(newName.trim());
    });

    document.getElementById("btn-copy-invite").addEventListener("click", async () => {
      api.playChime(587, 0.1);
      const code = getInviteCode();
      try { await navigator.clipboard.writeText(code); api.showStatus(inviteStatus, "کد دعوت کپی شد ✓", false); }
      catch (e) { api.showStatus(inviteStatus, `کد دعوت شما: ${code}`, false); }
    });

    document.getElementById("btn-share-invite").addEventListener("click", async () => {
      api.playChime(659, 0.11);
      const code = getInviteCode();
      const text = `بیا توی بازی ایرانی آبادینو آبادی خودت رو بساز! با کد دعوت من (${code}) هر دو ۱٬۰۰۰ سکه هدیه می‌گیریم:\nhttps://jabbar68jhj.github.io/abadino/`;
      if (navigator.share) { try { await navigator.share({ title: "دعوت به آبادینو", text }); return; } catch (e) {} }
      try { await navigator.clipboard.writeText(text); api.showStatus(inviteStatus, "متن دعوت کپی شد! برای دوستانت بفرست ✓", false); } catch (e) {}
    });

    const msgContainer = document.getElementById("inspect-quick-msgs");
    msgContainer.innerHTML = window.ABADINO_DATA.QUICK_MESSAGES.map(m =>
      `<button class="quick-msg-btn" data-msg="${api.esc(m)}">${api.esc(m)}</button>`
    ).join("");
    msgContainer.querySelectorAll(".quick-msg-btn").forEach(b => {
      b.addEventListener("click", async () => {
        if (!inspectedAbadi) return;
        api.playChime(587, 0.1);
        await api.onSendQuickMessage(inspectedAbadi.uid, b.dataset.msg);
        api.showStatus(inspectStatus, `پیام کوتاه برای کدخدا «${inspectedAbadi.username}» ارسال شد ✓`, false);
      });
    });

    document.querySelectorAll(".inspect-tab-btn").forEach(b => {
      b.addEventListener("click", () => { api.playChime(523, 0.08); switchInspectTab(b.dataset.tab); });
    });
    document.getElementById("btn-close-inspect").addEventListener("click", () => {
      api.playChime(440, 0.09);
      selectedUid = null;
      renderMarkers();
      modalInspect.classList.add("hidden");
    });

    document.getElementById("btn-give-endorse").addEventListener("click", async () => {
      if (!inspectedAbadi) return;
      const btn = document.getElementById("btn-give-endorse");
      btn.disabled = true;
      const newCount = await api.onEndorseAbadi(inspectedAbadi.uid);
      if (newCount !== null) {
        document.getElementById("ins-reputation").textContent = `${api.toFa(newCount)} نشان`;
        btn.textContent = "🏅 نشان ثبت شد ✓";
        api.playChime(659, 0.13);
        api.showStatus(inspectStatus, `نشان اعتبار شما برای آبادی «${inspectedAbadi.abadiName}» ثبت شد 🏅`, false);
        renderDirectory(document.getElementById("input-search-abadi").value);
      } else {
        btn.disabled = false;
      }
    });

    document.getElementById("btn-visit-abadi").addEventListener("click", () => {
      if (!inspectedAbadi) return;
      api.playChime(622, 0.11);
      api.showStatus(inspectStatus, `نمای ساخت‌وساز داخل آبادی «${inspectedAbadi.abadiName}» در مرحله بعدی فعال می‌شود ✨`, false);
    });

    document.getElementById("btn-send-report").addEventListener("click", async () => {
      if (!inspectedAbadi) return;
      const txtEl = document.getElementById("inspect-report-text");
      const txt = txtEl.value.trim();
      if (txt.length < 10) return api.showStatus(inspectStatus, "لطفاً توضیح تخلف را حداقل ۱۰ حرف بنویسید.", true);
      await api.onReportAbadi(inspectedAbadi.uid, txt);
      txtEl.value = "";
      api.showStatus(inspectStatus, "گزارش شما با کد پیگیری ثبت شد و بررسی می‌شود ✓", false);
    });
  }

  return {
    init(callbacks) {
      api = callbacks;
      if (!initialized) {
        bindEvents();
        initialized = true;
      }
    },
    open(abadiList) {
      allAbadis = Array.isArray(abadiList) ? abadiList : [];
      initLeaflet();
      renderWorldUI();
    },
    setAbadis(abadiList) {
      allAbadis = Array.isArray(abadiList) ? abadiList : [];
      renderWorldUI();
    }
  };
})();
