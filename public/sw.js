/*
 * Academy service worker.
 * - Pages / HTML (navigations, '/', index.html): ALWAYS network-first (no-store); the cached copy is used only
 *   when the network fails (offline). A new deploy therefore shows up on the next open — never stale HTML.
 * - Hashed build files (/assets/*): cache-first (their names change on every deploy, so they never go stale).
 * - Everything else: network-first with a cache fallback.
 * Bump CACHE_NAME whenever this file's strategy changes: old caches are deleted on activate.
 */
const CACHE_NAME = 'alkhalil-academy-v4';
const ASSETS_TO_CACHE = ['/', '/manifest.json', '/icon-192.png', '/icon-512.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(ASSETS_TO_CACHE.map((u) => new Request(u, { cache: 'reload' }))))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

const isHtmlRequest = (request, url) =>
  request.mode === 'navigate' ||
  (request.headers.get('accept') || '').includes('text/html') ||
  url.pathname === '/' || url.pathname === '/index.html';

const putInCache = (request, response) => {
  if (response && response.status === 200 && response.type === 'basic') {
    const copy = response.clone();
    caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => undefined);
  }
  return response;
};

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname === '/sw.js') return;

  if (isHtmlRequest(request, url)) {
    // network-first for HTML; fall back to the cached shell only when offline
    event.respondWith(
      fetch(new Request(request, { cache: 'no-store' }))
        .then((response) => {
          if (response && response.ok) putInCache('/', response);
          return response;
        })
        .catch(() => caches.match(request).then((hit) => hit || caches.match('/')))
    );
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    // hashed, immutable build files: cache-first
    event.respondWith(
      caches.match(request).then((hit) => hit || fetch(request).then((response) => putInCache(request, response)))
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => putInCache(request, response))
      .catch(() => caches.match(request))
  );
});
