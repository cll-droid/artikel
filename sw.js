const CACHE_NAME = 'artikel-v29';
const NETWORK_TIMEOUT_MS = 4000;

const LG_LETTERS = 'abcdefghijklmnopqrstuvwxyz'.split('');

const ASSETS = [
  './',
  './index.html',
  './styles.css?v=29',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './data/goethe-b1-b2.js?v=8',
  './data/b1-a-c.js?v=8',
  './data/b1-d-f.js?v=8',
  './data/b1-g-k.js?v=8',
  './data/b1-l-p.js?v=8',
  './data/b1-q-s.js?v=8',
  './data/b1-t-z.js?v=8',
  './data/a1-a2-extra.js?v=15',
  './data/cefr-levels.js?v=15',
  './data/lg/meta.js?v=18',
  ...LG_LETTERS.map((l) => `./data/lg/${l}.js?v=18`),
  './data/samples.js?v=20',
  './data/grammar-games.js?v=26',
  './js/storage.js?v=26',
  './js/speech.js?v=8',
  './js/gemini.js?v=25',
  './js/games.js?v=29',
  './js/app.js?v=26'
];

function fetchWithTimeout(request, timeoutMs) {
  if (typeof AbortController === 'undefined') {
    return fetch(request);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(request, { signal: controller.signal }).finally(() => clearTimeout(timer));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(ASSETS.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  // Never intercept Gemini API or cross-origin requests
  if (url.hostname.includes('googleapis.com') || url.origin !== self.location.origin) {
    return;
  }

  // Network-first with 4s timeout fallback to cache so stale caches never lock up the UI
  // and flaky mobile networks ("lie-fi") never hang indefinitely
  event.respondWith(
    fetchWithTimeout(event.request, NETWORK_TIMEOUT_MS)
      .then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(() =>
        caches.match(event.request).then((cached) => {
          if (cached) return cached;
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html').then((r) => r || caches.match('./'));
          }
          return new Response('', { status: 504, statusText: 'Offline' });
        })
      )
  );
});
