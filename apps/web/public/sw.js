const CACHE_VERSION = 'v3';
const CACHE_NAME = `vault-scanner-cache-${CACHE_VERSION}`;

// Only pre-cache the shell HTML pages — NOT JS chunks (those must always be fresh)
const PRECACHE_URLS = [
  '/',
  '/scanner',
  '/dashboard',
  '/checkout',
];

// Never cache these — always network
function shouldBypassCache(url) {
  return (
    url.includes('/_next/')          || // Next.js JS/CSS chunks — always fresh
    url.includes('/credentials/')    || // Scan/batch API calls
    url.includes('/socket.io')       || // WebSockets
    url.includes('/tickets/')        || // Ticket data
    url.includes('/events/')         || // Event data
    url.includes('/auth/')              // Auth tokens
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS))
  );
  // Immediately take control without waiting for old SW to release
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // Delete all old caches
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Always hit network for bypassed URLs
  if (shouldBypassCache(request.url)) {
    return;
  }

  // Network-first for navigation (HTML pages) so code changes reflect immediately
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const clone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return networkResponse;
        })
        .catch(() => caches.match(request).then((r) => r || caches.match('/')))
    );
    return;
  }

  // Cache-first for everything else (fonts, images, static shell assets)
  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return networkResponse;
      }).catch(() => {
        if (request.mode === 'navigate') return caches.match('/');
      });
    })
  );
});
