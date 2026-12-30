// The POC has no offline cache. Browsers that installed the earlier version fetch this file as its
// update: it clears the old cache and removes itself. It has no fetch handler and never reloads a page.
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((n) => n.startsWith("edge-rewards-")).map((n) => caches.delete(n)))
      )
      .then(() => self.registration.unregister())
  );
});
