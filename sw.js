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
  const url = new URL(r.url);
  const entry = new URL("index.html", self.registration.scope).pathname;
  if (
    r.method !== "GET" ||
    url.pathname.startsWith("/api/") ||
    url.origin !== location.origin ||
    (r.mode === "navigate" &&
      url.pathname !== entry &&
      url.pathname !== new URL(self.registration.scope).pathname) ||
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
