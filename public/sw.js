const CACHE_NAME = 'ff-tourney-passthrough-v1';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  // Purge ALL existing caches to free up storage and guarantee all stale files are wiped out.
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  // Do NOT intercept and do NOT cache any requests.
  // This lets Vite, Firebase, dynamic modules, and hot reloads run exactly as they should.
  return;
});

