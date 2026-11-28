/* summerskin service worker.
   - Pages (HTML) always come from the network, so prices, stock, orders and the
     admin are never stale; when offline, a friendly offline page is shown.
   - Build assets (/_next/static, hashed) are cached forever; images and fonts are
     served from cache and refreshed in the background.
   - API calls, payments and non-GET requests are never touched. */
const VERSION = "v1";
const STATIC = `static-${VERSION}`, MEDIA = `media-${VERSION}`, PAGES = `pages-${VERSION}`;
const OFFLINE = "/offline";

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.addAll([OFFLINE, "/icons/icon-192.png", "/favicon.svg"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => !k.endsWith(VERSION)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

async function trim(name, max) {
  const c = await caches.open(name), keys = await c.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - max))) await c.delete(k);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const p = url.pathname;
  if (p.startsWith("/api/") || p.startsWith("/pay/") || p.startsWith("/torob_api") || p.startsWith("/feeds/") || p === "/sw.js") return;

  // pages: network only, offline page as fallback
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).catch(() => caches.match(OFFLINE)));
    return;
  }
  // hashed build files: cache first
  if (p.startsWith("/_next/static/")) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(STATIC).then((c) => c.put(req, copy)); }
      return res;
    })));
    return;
  }
  // images & fonts: stale-while-revalidate
  if (/^\/(products|media|fonts|icons)\//.test(p) || p === "/favicon.svg") {
    e.respondWith(caches.open(MEDIA).then(async (c) => {
      const hit = await c.match(req);
      const net = fetch(req).then((res) => { if (res.ok) { c.put(req, res.clone()); trim(MEDIA, 150); } return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});
