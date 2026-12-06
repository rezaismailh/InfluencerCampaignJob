// Optional shell. No fetch handler: a registered worker must not block navigation
// in older WebViews. Activation drops caches left by earlier versions of Tali.
self.addEventListener('install', function () {
  self.skipWaiting();
});
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) { return caches.delete(key); }));
    }).then(function () { return self.clients.claim(); })
  );
});
