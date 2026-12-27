const version = "krikbuzz-shell-1";
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      const index = await fetch("/", { cache: "reload" });
      const html = await index.clone().text();
      await cache.addAll(
        [...html.matchAll(/"((?:\/assets\/)[^"]+)"/g)]
          .map((m) => m[1])
          .concat(["/icon.svg", "/manifest.webmanifest"]),
      );
      await cache.put("/", index);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    u.origin !== location.origin ||
    e.request.method !== "GET" ||
    u.pathname.startsWith("/api")
  )
    return;
  e.respondWith(fetch(e.request).catch(() => caches.match(u.pathname)));
});
