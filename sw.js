// App-shell cache so the app opens fast and installs on phones. Market data is never cached here.
const CACHE = 'qimto-v22';
const SHELL = ['./', 'index.html', 'css/style.css', 'js/indicators.js', 'js/data.js', 'js/daytrade.js', 'js/scenario.js', 'js/app.js', 'manifest.webmanifest', 'assets/fonts/geist-latin.woff2', 'assets/branding/favicon.svg', 'assets/branding/favicon.ico', 'assets/branding/icon-192.png', 'assets/branding/qimto-symbol-black.svg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first for our own files (so updates show up), cache as offline fallback.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/data/')) return; // price data: always from the network
  e.respondWith(
    fetch(e.request).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('index.html')))
  );
});
