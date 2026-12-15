// Offline cache for the installed web app. Code is fetched fresh when online; big assets are kept.
const V = 'harrow-0171f52b19';
const CODE = /(\/|index\.html|game\.js|style\.css|manifest\w*\.json|sw\.js|icon-\d+\.png)$/;
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET' || new URL(req.url).origin !== location.origin || req.headers.has('range')) return;
  const path = new URL(req.url).pathname;
  const put = (res) => { if (res && res.ok && res.status === 200) { const c = res.clone(); caches.open(V).then((cache) => cache.put(req, c)).catch(() => {}); } return res; };
  if (CODE.test(path)) e.respondWith(fetch(req).then(put).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || Response.error())));
  else e.respondWith(caches.match(req).then((r) => r || fetch(req).then(put)));
});
