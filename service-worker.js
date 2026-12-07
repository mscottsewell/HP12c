const CACHE_NAME = 'hp12c-calculator-dev';
const urlsToCache = [
  './',
  './index.html',
  './src/styles.css',
  './src/calculator-engine.js',
  './src/calculator.js',
  './src/help.js',
  './src/faq-data.json',
  './manifest.json',
  './Assets/AmyCalc_HP_12c_Background.png',
  './Assets/college-logo.svg',
  './Assets/icon-192.png',
  './Assets/icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(urlsToCache)));
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(event.request).catch(async error => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(event.request);
      if (cached) return cached;
      if (event.request.mode === 'navigate') {
        const page = await cache.match('./index.html');
        if (page) return page;
      }
      throw error;
    })
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(names => Promise.all(
      names.filter(name => name.startsWith('hp12c-calculator-') && name !== CACHE_NAME)
        .map(name => caches.delete(name))
    )).then(() => self.clients.claim())
  );
});
