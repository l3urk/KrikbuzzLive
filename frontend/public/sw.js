const version = "krikbuzz-shell-5";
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
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      // Retain the current shell and remove superseded application caches.
      for (const key of await caches.keys()) {
        if (key.startsWith("krikbuzz-shell-") && key !== version)
          await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    u.origin !== location.origin ||
    e.request.method !== "GET" ||
    u.pathname.startsWith("/api")
  )
    return;
  e.respondWith(
    fetch(e.request).catch(async () => {
      const cache = await caches.open(version);
      return (
        (await cache.match(e.request.mode === "navigate" ? "/" : u.pathname)) ||
        new Response("Offline resource unavailable", { status: 503 })
      );
    }),
  );
});
self.addEventListener("push", (e) => {
  let data;
  try {
    data = e.data?.json();
  } catch {
    return;
  }
  if (
    !data ||
    typeof data.title !== "string" ||
    typeof data.body !== "string" ||
    !Number.isInteger(data.seq)
  )
    return;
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
