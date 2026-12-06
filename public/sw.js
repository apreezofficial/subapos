// PastaPOS service worker: offline app shell, Pusher Beams push notifications and notification clicks.
importScripts("https://js.pusher.com/beams/service-worker.js");
const CACHE = "pastapos-v1";
const SHELL = ["/", "/dashboard", "/dashboard/kitchen", "/manifest.webmanifest", "/icons/icon.svg"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Network first for pages and assets, falling back to the cache when offline. API calls are never cached.
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok) caches.open(CACHE).then((c) => c.put(e.request, res.clone()));
        return res;
      })
      .catch(() => caches.match(e.request).then((hit) => hit || caches.match("/dashboard"))),
  );
});

self.addEventListener("notificationclick", (e) => {
  if (e.notification.data?.pusher) return; // Beams opens its own deep link
  e.notification.close();
  const target = e.notification.data?.url || "/dashboard/kitchen";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => c.url.includes("/dashboard"));
      if (open) { open.navigate?.(target); return open.focus(); }
      return self.clients.openWindow(target);
    }),
  );
});
