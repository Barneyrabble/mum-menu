// Offline support. Shell (HTML/JS/CSS/manifest): network first so updates always show
// when online, precached copy when offline. data/: network first, cache fallback.
// images/: stale-while-revalidate. data/index.json and every week and recipe it lists (~0.7 MB) are cached,
// so any finder result opens offline; recipes added later are fetched when a new index arrives.
// Bump VERSION to drop every old cache (shell, data and images) on activate.
const VERSION = 'v9';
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
  'match.js',
  'mine.js',
  'menu.js',
  'manifest.webmanifest',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'images/placeholder.svg',
];

const DATA_FILES = ['data/index.json'];

self.addEventListener('install', (e) => {
  const reload = (f) => new Request(f, { cache: 'reload' });
  e.waitUntil(
    Promise.all([
      caches.open(SHELL).then((c) => c.addAll(SHELL_FILES.map(reload))),
      // best effort: a missing index must never block the install
      caches.open(DATA).then((c) => c.addAll(DATA_FILES.map(reload))).catch(() => {}),
    ]).then(() => self.skipWaiting())
  );
});

/** Cache every recipe and week in the index that isn't cached yet. Best effort, never throws. */
async function cacheRecipes(index) {
  try {
    const cache = await caches.open(DATA);
    const urls = [
      ...(index?.weeks || []).map((w) => `data/weeks/${encodeURIComponent(w)}.json`),
      ...(index?.recipes || []).map((r) => `data/recipes/${encodeURIComponent(r.id)}.json`),
    ];
    const missing = [];
    for (const u of urls) if (!(await cache.match(u))) missing.push(u);
    await Promise.allSettled(missing.map((u) => cache.add(new Request(u, { cache: 'reload' }))));
  } catch {
    /* offline or storage full: recipes still cache as she opens them */
  }
}

async function cachedIndex() {
  const hit = await (await caches.open(DATA)).match('data/index.json');
  return hit ? hit.json() : null;
}

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('kg-') && !CURRENT.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => cachedIndex().then(cacheRecipes).catch(() => {}))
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

async function shell(req) {
  const cache = await caches.open(SHELL);
  const nav = req.mode === 'navigate';
  const key = nav ? 'index.html' : req;
  try {
    // A navigate Request can't be re-initialised, so fetch its URL instead.
    const res = await (nav ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(req, { cache: 'no-cache' }));
    if (res.ok) await cache.put(key, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(key, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const path = url.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (path === 'data/index.json') {
    const res = networkFirst(req);
    e.respondWith(res.then((r) => r.clone()));
    e.waitUntil(res.then((r) => r.json()).then(cacheRecipes).catch(() => {}));
  } else if (path.startsWith('data/')) e.respondWith(networkFirst(req));
  else if (path.startsWith('images/')) e.respondWith(staleWhileRevalidate(req, e));
  else e.respondWith(shell(req));
});
