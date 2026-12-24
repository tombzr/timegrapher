const cacheName = "timegrapher-5";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((c) =>
        c.addAll([
          "/",
          "/style.css",
          "/app.mjs",
          "/engine.mjs",
          "/input.js",
          "/manifest.webmanifest",
          "/192.png",
          "/512.png",
        ]),
      )
      // Activate only after the complete offline bundle is available.
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("timegrapher-") && k !== cacheName)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) =>
  e.respondWith(
    caches
      .match(e.request, { cacheName })
      .then((hit) => hit || fetch(e.request)),
  ),
);
