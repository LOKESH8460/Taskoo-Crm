// TASKOO CRM v11.167.0 — Offline & Push Notification Service Worker (Web / iPhone PWA)
const CACHE_NAME = 'taskoo-crm-v11.167.0-app';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './vendor/tailwind.css',
  './vendor/lucide.min.js',
  './vendor/chart.umd.js',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(
        CORE_ASSETS.map((url) => cache.add(url).catch(() => {}))
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_NAME && /-app$/.test(k)).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Never intercept cross-origin API calls (Google Apps Script, Drive, etc.)
  if (url.origin !== self.location.origin) return;

  // Network-first for HTML documents so updates arrive immediately, offline cache fallback
  if (req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname === '/') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put('./index.html', copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  // Cache-first with background refresh for static assets (vendor JS/CSS, icons, manifest)
  event.respondWith(
    caches.match(req).then((cached) => {
      const net = fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => cached);
      return cached || net;
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const moduleId = (event.notification && event.notification.data && event.notification.data.moduleId) || 'home';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.focus();
          try { client.postMessage({ type: 'NAVIGATE', moduleId }); } catch (_) {}
          return;
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow('./index.html');
    })
  );
});
