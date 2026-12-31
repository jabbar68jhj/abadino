/* =========================================================
   آبادینو | Service Worker (Network-First + کش اولیه امن)
   ========================================================= */
const CACHE_NAME = "abadino-live-v3";
const CORE_SHELL_ASSETS = [
  "./",
  "./index.html",
  "./style.css?v=32",
  "./manifest.json",
  "./data.js?v=32",
  "./story.js?v=32",
  "./map.js?v=32",
  "./vendor/fonts.css",
  "./vendor/leaflet.min.css",
  "./vendor/leaflet.min.js",
  "./vendor/three.min.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        CORE_SHELL_ASSETS.map((url) =>
          fetch(url, { cache: "no-store" })
            .then((res) => (res && res.ok ? cache.put(url, res) : null))
            .catch(() => null)
        )
      )
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || !req.url.startsWith("http")) return;

  // فقط فایل‌های محلی خود سایت را مدیریت کن (مزاحم فایربیس، نقشه و فونت‌ها نشود)
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(req, { cache: "no-store" })
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
