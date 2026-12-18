/* D-238: minimal service worker so the game can be installed as an app. No offline cache.
   D-260: GitHub Pages sends max-age=600, so same-origin GETs are re-checked with the server (cache:'no-cache' = ETag 304 when unchanged):
   a plain reload (or reopening the app) gets the newest files, no query string needed. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;          // non-GET and media Range requests: straight to the browser
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;                       // cross-origin: pass through
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }));
    return;
  }
  e.respondWith(fetch(req, { cache: 'no-cache' }));
});
