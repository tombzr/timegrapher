const cacheName = "timegrapher-4";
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
      ),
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
      ),
  ),
);
self.addEventListener("fetch", (e) =>
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request))),
);
