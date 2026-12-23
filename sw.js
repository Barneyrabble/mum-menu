// Offline support. Shell: precached, served from cache and refreshed in the
// background. data/: network first, cache fallback. images/: stale-while-revalidate.
// Bump VERSION to drop every old cache (shell, data and images) on activate.
const VERSION = 'v3';
const SHELL = `kg-shell-${VERSION}`;
const DATA = `kg-data-${VERSION}`;
const IMG = `kg-img-${VERSION}`;
const CURRENT = [SHELL, DATA, IMG];
const SHELL_FILES = [
  './',
  'index.html',
  'styles.css',
  'app.js',
  'strings.js',
  'store.js',
  'router.js',
  'manifest.webmanifest',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'images/placeholder.svg',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('kg-') && !CURRENT.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(req) {
  const cache = await caches.open(DATA);
  try {
    const res = await fetch(req, { cache: 'no-cache' });
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}

/** Serve the cached photo at once, refresh it in the background (replaced photos update next time). */
async function staleWhileRevalidate(req, event) {
  const cache = await caches.open(IMG);
  const hit = await cache.match(req);
  const refresh = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    })
    .catch(() => null);
  if (hit) {
    event.waitUntil(refresh);
    return hit;
  }
  return (await refresh) || Response.error();
}

async function shell(req, event) {
  const cache = await caches.open(SHELL);
  const key = req.mode === 'navigate' ? 'index.html' : req;
  const hit = await cache.match(key, { ignoreSearch: true });
  const refresh = fetch(req)
    .then((res) => {
      if (res.ok) cache.put(key, res.clone());
      return res;
    })
    .catch(() => null);
  if (hit) {
    event.waitUntil(refresh);
    return hit;
  }
  return (await refresh) || Response.error();
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const path = url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (path.startsWith('data/')) e.respondWith(networkFirst(req));
  else if (path.startsWith('images/')) e.respondWith(staleWhileRevalidate(req, e));
  else e.respondWith(shell(req, e));
});
