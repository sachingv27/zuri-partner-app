const STATIC_CACHE = "zuri-static-v3";
const DYNAMIC_CACHE = "zuri-dynamic-v3";

// Core files
const STATIC_ASSETS = [
  "/",
  "/index.html",
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png"
];

// 🔥 INSTALL
self.addEventListener("install", (event) => {
  self.skipWaiting();

  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
});

// 🔥 ACTIVATE (clean old caches)
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== STATIC_CACHE && key !== DYNAMIC_CACHE) {
            return caches.delete(key);
          }
        })
      )
    )
  );
  self.clients.claim();
});

// 🔥 FETCH
self.addEventListener("fetch", (event) => {
  const request = event.request;

  // Only handle GET
  if (request.method !== "GET") return;

  // API calls (Supabase)
  if (request.url.includes("supabase")) {
    event.respondWith(networkFirst(request));
    return;
  }

  // Everything else
  event.respondWith(cacheFirst(request));
});

// ⚡ CACHE FIRST (fast UI)
async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    const cache = await caches.open(DYNAMIC_CACHE);
    cache.put(request, response.clone());
    return response;
  } catch (error) {
    return new Response("Offline", { status: 503 });
  }
}

// ⚡ NETWORK FIRST (for API)
async function networkFirst(request) {
  const cache = await caches.open(DYNAMIC_CACHE);

  try {
    const response = await fetch(request);
    cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(request);
    return (
      cached ||
      new Response(JSON.stringify({ error: "Offline" }), {
        headers: { "Content-Type": "application/json" }
      })
    );
  }
}
