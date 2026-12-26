/* Atrio Service Worker */
const CACHE_NAME = "atrio-v3";
const STATIC_ASSETS = ["/", "/index.html", "/manifest.json"];

/* Install — cache static shell safely */
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch(() => undefined)
  );
  self.skipWaiting();
});

/* Activate — purge older caches */
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

/* Fetch — network-first for SPA HTML navigations only; let browser handle hashed assets, API, and Socket.io natively */
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  if (!event.request.url.startsWith("http")) return;

  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;
  if (
    requestUrl.pathname.startsWith("/api/") ||
    requestUrl.pathname.startsWith("/socket.io")
  ) {
    return;
  }

  // Only intercept top-level document navigations so hashed Vite assets never fail with undefined cache Responses.
  if (event.request.mode !== "navigate") {
    return;
  }

  event.respondWith(
    (async () => {
      try {
        const networkResponse = await fetch(event.request);
        if (networkResponse && networkResponse.ok) {
          const clone = networkResponse.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put("/index.html", clone))
            .catch(() => undefined);
        }
        return networkResponse;
      } catch {
        const cachedShell =
          (await caches.match("/index.html")) || (await caches.match("/"));
        return cachedShell || Response.error();
      }
    })()
  );
});
