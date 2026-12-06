// The site's service worker (since 2026-12-06), registered by topbar.js on the website only.
//
// It's there so the site can be installed on a phone (with manifest.webmanifest) and so pages
// you've already opened still show when there's no signal. It never gets in the way of an
// update: every request goes to the network first, and the saved copy is used only when the
// network fails. Big files (videos, 3D models, the games in play/) and other sites are left alone.
//
// Change CACHE's name to throw every saved copy away (say, after a big restructure).
const CACHE = "parth-site-v1";
const MAX_ENTRIES = 120;
const SKIP = /\.(mp4|webm|glb|gltf|vrm|stl|ply|fbx|zip|apk)$/i;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(n => n !== CACHE).map(n => caches.delete(n)));
    await self.clients.claim();
  })());
});

async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_ENTRIES; i++) await cache.delete(keys[i]);
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("range")) return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || SKIP.test(url.pathname) || url.pathname.startsWith("/play/")) return;

  event.respondWith((async () => {
    try {
      const response = await fetch(request);
      if (response.ok && response.type === "basic") {
        const copy = response.clone();
        caches.open(CACHE).then(cache => cache.put(request, copy).then(() => trim(cache))).catch(() => {});
      }
      return response;
    } catch (error) {
      const saved = await caches.match(request, { ignoreSearch: request.mode !== "navigate" });
      if (saved) return saved;
      if (request.mode === "navigate") {
        const home = await caches.match("/") || await caches.match("/index.html");
        if (home) return home;
        return new Response(
          "<!DOCTYPE html><meta charset='utf-8'><meta name='viewport' content='width=device-width'>" +
          "<title>Offline | Parth</title><body style='font-family:system-ui;padding:2rem;max-width:32rem;margin:auto'>" +
          "<h1>You're offline</h1><p>This page hasn't been opened on this device before, so there's no saved copy. " +
          "It'll load once you're back online.</p></body>",
          { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
      }
      throw error;
    }
  })());
});
