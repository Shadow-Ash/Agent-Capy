self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(FILES))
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
            .filter((k) => k.startsWith("agent-capy-") && k !== CACHE)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (
    r.method !== "GET" ||
    new URL(r.url).pathname.startsWith("/api/") ||
    new URL(r.url).pathname.endsWith("/stats.html") ||
    new URL(r.url).origin !== location.origin ||
    r.headers.has("range")
  )
    return;
  e.respondWith(
    caches
      .open(CACHE)
      .then(
        async (c) =>
          (await c.match(r.mode === "navigate" ? "index.html" : r)) || fetch(r),
      ),
  );
});
