const version = "krikbuzz-shell-4";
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
self.addEventListener("push", (e) => {
  const data = e.data.json();
  e.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      tag: "wicket-" + data.seq,
      icon: "/icon.svg",
    }),
  );
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow("/"));
});
