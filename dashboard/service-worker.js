const CACHE_NAME = "gdc-dashboard-v91";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./assets/logo-192.jpg",
  "./assets/logo-tile.png",
  "./assets/logo-512.jpg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-maskable-512.png",
  "./assets/apple-touch-icon.png",
  "./assets/whatsapp.png",
  "./assets/instagram.png",
  "./assets/messenger.png",
  "./assets/meta.svg",
  "./assets/gemini.svg",
  "./assets/telegram.svg",
  "./assets/wy-horizontal.png",
  "./assets/wy-horizontal-white.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS.map((u) => new Request(u, { cache: "reload" })))).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = event.request.url;

  // Never touch live data/action calls to n8n — they must always hit the network fresh.
  if (url.includes("/webhook/")) return;

  // Only handle same-origin GET requests for the app shell; let everything else pass through normally.
  if (event.request.method !== "GET" || !url.startsWith(self.location.origin)) return;

  // Open instantly from the saved copy, and refresh that copy in the background for the next open.
  // A new version still arrives on its own: it installs with a fresh cache and replaces this one.
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const saved = await cache.match(event.request, { ignoreSearch: event.request.mode === "navigate" });
    const fresh = fetch(event.request)
      .then((res) => { if (res && res.ok) cache.put(event.request, res.clone()).catch(() => {}); return res; })
      .catch(() => null);
    if (saved) { event.waitUntil(fresh); return saved; }
    return (await fresh) || Response.error();
  })());
});

// A push arrives with no content (nothing private travels through the push service): show a short note.
self.addEventListener("push", (event) => {
  event.waitUntil(self.registration.showNotification("Guarantee Dental Center", {
    body: "جديد في الـ Dashboard: حجز أو ليد أو محادثة",
    icon: "assets/logo-192.jpg", badge: "assets/logo-192.jpg",
    tag: "gdc-new", renotify: true, lang: "ar", dir: "rtl", vibrate: [120, 60, 120], data: { section: "home" }
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const section = (event.notification.data && event.notification.data.section) || "home";
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) { if (c.url.includes("/dashboard/")) { await c.focus(); c.postMessage({ type: "open-section", section }); return; } }
    await self.clients.openWindow("./#" + section);
  })());
});
