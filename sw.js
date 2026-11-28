const CACHE_VERSION = 'v4';
const CACHE_PREFIX = `sodayhoc:${self.registration.scope}:`;
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;
const APP_FILES = [
  './',
  './index.html',
  './css/style.css',
  './images/notebook.svg',
  './js/app.js',
  './js/pwa.js',
  './js/ui.js',
  './js/store.js',
  './js/logic.js',
  './js/views/calendar.js',
  './js/views/salary.js',
  './js/views/prep.js',
  './js/views/scores.js',
  './js/views/settings.js',
  './manifest.json',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];
const APP_URLS = new Set(APP_FILES.map(file => new URL(file, self.registration.scope).href));
const INDEX_URL = new URL('./index.html', self.registration.scope).href;

self.addEventListener('install', event => {
  // A partial download must never replace a complete working version.
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll([...APP_URLS].map(url => new Request(url, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  url.hash = '';
  // Only cache this app's static files, never other sites or sibling apps.
  if (!APP_URLS.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(url.href);
    if (cached) return cached;
    if (event.request.mode === 'navigate') {
      const shell = await cache.match(INDEX_URL);
      if (shell) return shell;
    }
    const response = await fetch(event.request);
    if (response.ok) {
      try { await cache.put(url.href, response.clone()); }
      catch { /* A full cache must not prevent an online response from displaying. */ }
    }
    return response;
  })());
});
