/* Service worker: lets the installed app open and run with no connection.
 * The build (see offlinePlugin in vite.config.ts) fills in the two placeholders below
 * with a hash of the build and the list of every file in dist/. */
const VERSION = __VERSION__;
const PRECACHE = __PRECACHE__;
const CACHE = `speedcubing-${VERSION}`;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((p) => new Request(p, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('speedcubing-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  // The page itself: try the network first so a new version shows up when online,
  // but fall back to the saved copy quickly so the app still opens offline or on bad signal.
  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE);
        try {
          const res = await Promise.race([
            fetch(req),
            new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3000)),
          ]);
          if (res.ok) cache.put('./index.html', res.clone());
          return res;
        } catch {
          return (await cache.match('./index.html')) ?? Response.error();
        }
      })(),
    );
    return;
  }

  // Everything else (hashed JS/CSS, images, PDF): saved copy first, network if missing.
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(
      (hit) =>
        hit ??
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
