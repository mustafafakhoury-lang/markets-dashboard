// App-shell cache so the app opens fast and installs on phones. Market data is never cached here.
const CACHE = 'qimto-v39';
const SHELL = ['./', 'index.html', 'css/style.css', 'js/indicators.js', 'js/data.js', 'js/daytrade.js', 'js/scenario.js', 'js/app.js', 'js/motion.js', 'manifest.webmanifest', 'assets/fonts/geist-latin.woff2', 'assets/branding/favicon.svg', 'assets/branding/favicon.ico', 'assets/branding/icon-192.png', 'assets/branding/qimto-symbol-black.svg',
  'my/', 'my/index.html', 'css/my.css', 'js/my-model.js', 'js/my.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Network first for our own files, cache as offline fallback. 'no-cache' asks GitHub Pages whether each file changed
// (a quick 304 when it has not) instead of trusting the browser's 10-minute copy, so right after a release the new page
// never runs with the previous script.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.includes('/data/')) return; // price data: always from the network
  e.respondWith(
    fetch(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match(u.pathname.includes('/my/') ? 'my/index.html' : 'index.html')))
  );
});
