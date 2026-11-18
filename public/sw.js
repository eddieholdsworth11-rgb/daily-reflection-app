// Keeps the app's code and the last Entry screen on the device, so it opens
// quickly and still opens with no signal. Only GET requests are handled.
const ASSETS = "assets-v1";
const PAGES = "pages-v1";
const NETWORK_TIMEOUT_MS = 3000;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => ![ASSETS, PAGES].includes(key)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request));
  } else if (request.mode === "navigate" && url.pathname === "/") {
    event.respondWith(networkFirst(request));
  }
});

// Built files have a content hash in their name, so a cached copy never goes stale.
async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) (await caches.open(ASSETS)).put(request, response.clone());
  return response;
}

// The live page when the network answers in time; otherwise the last one shown.
async function networkFirst(request) {
  const cache = await caches.open(PAGES);
  const fromNetwork = fetch(request).then((response) => {
    // Redirects mean signed out: never keep those.
    if (response.ok && !response.redirected && response.type === "basic") cache.put("/", response.clone());
    return response;
  });
  const timeout = new Promise((resolve) => setTimeout(resolve, NETWORK_TIMEOUT_MS));
  try {
    const response = await Promise.race([fromNetwork, timeout]);
    if (response) return response;
  } catch {}
  const cached = await cache.match("/");
  return cached ?? fromNetwork;
}

// Nightly nudges (ticket 09). Every push must show a notification; iPhones stop delivering otherwise.
self.addEventListener("push", (event) => {
  const message = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification(message.title ?? "How was your Day?", {
      body: message.body ?? "Tap to write today's Entry.",
      // A newer nudge replaces the last one instead of piling up.
      tag: "nudge",
      icon: "/icons/192",
      data: { url: message.url ?? "/" },
    }),
  );
});

// Tapping the nudge opens today's Entry, reusing the app's window if it is already open.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url ?? "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (open) {
        await open.focus();
        if (open.url !== url) await open.navigate(url).catch(() => {});
        return;
      }
      await self.clients.openWindow(url);
    })(),
  );
});
