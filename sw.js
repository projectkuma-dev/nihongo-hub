// Service worker — offline app shell.
// Strategy: stale-while-revalidate. Serves from cache instantly (works offline),
// re-fetches in the background so updates arrive on the NEXT launch — no manual
// cache-version bump needed when seed.js/app.js change.
const CACHE = 'nihongo-v2';
const ASSETS = [
  './',
  './index.html',
  './app.js',
  './seed.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(
    caches.open(CACHE).then(cache =>
      cache.match(e.request).then(hit => {
        const refresh = fetch(e.request).then(res => {
          if (res && res.ok) cache.put(e.request, res.clone());
          return res;
        }).catch(() => null);
        if (hit) { e.waitUntil(refresh); return hit; }         // cached: serve now, update in background
        return refresh.then(res => res || cache.match('./index.html')); // not cached: network, else shell
      })
    )
  );
});
