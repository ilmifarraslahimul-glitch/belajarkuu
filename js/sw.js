/**
 * belajarku-app-v5.0.1 — Service Worker
 * Offline caching, PWA support, and native notification handler.
 * Note: Never touches IndexedDB or localStorage during updates.
 */

const CACHE_NAME = 'belajarku-app-v5.0.0';
const RUNTIME_CACHE = 'belajarku-runtime-v5.0.0';

const APP_SHELL = [
  './',
  './index.html',
  './manifest.json',
  './assets/icon-192.svg',
  './assets/icon-512.svg',
  './css/styles.css',
  './js/app.js',
  './js/db.js',
  './js/stats.js',
  './js/ui.js',
  './js/notifications.js',
  './js/pwa.js',
  './js/backup.js',
  './js/pages/home.js',
  './js/pages/calendar.js',
  './js/pages/daily.js',
  './js/pages/mistakes.js',
  './js/pages/tryout.js',
  './js/pages/progress.js',
  './js/pages/achievements.js',
  './js/pages/settings.js',
  './js/pages/about.js'
];

const EXTERNAL_ASSETS = [
  'https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      // Cache internal app shell safely
      await Promise.allSettled(
        APP_SHELL.map((url) =>
          cache.add(new Request(url, { cache: 'reload' })).catch(() => null)
        )
      );
      // Cache external CDN assets if online
      const runtime = await caches.open(RUNTIME_CACHE);
      await Promise.allSettled(
        EXTERNAL_ASSETS.map((url) =>
          fetch(url, { mode: 'cors' })
            .then((res) => (res && res.ok ? runtime.put(url, res) : null))
            .catch(() => null)
        )
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME && key !== RUNTIME_CACHE)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Skip chrome-extension or non-http(s) requests
  if (!url.protocol.startsWith('http')) return;

  // Navigation requests: serve cached index.html offline
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const networkRes = await fetch(request);
          if (networkRes && networkRes.ok) {
            const cache = await caches.open(CACHE_NAME);
            cache.put('./index.html', networkRes.clone()).catch(() => {});
            return networkRes;
          }
          throw new Error('Bad status');
        } catch {
          const cached =
            (await caches.match(request)) ||
            (await caches.match('./index.html')) ||
            (await caches.match('./'));
          if (cached) return cached;
          return new Response(
            '<!doctype html><html lang="id"><meta charset="utf-8"><title>Belajarku Offline</title><body style="font-family:sans-serif;padding:2rem;text-align:center"><h1>BELAJARKU</h1><p>Aplikasi sedang offline dan halaman belum tersedia di cache.</p></body></html>',
            { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        }
      })()
    );
    return;
  }

  // Same-origin static assets: Cache-first + background refresh
  if (url.origin === self.location.origin) {
    event.respondWith(
      (async () => {
        const cached = await caches.match(request);
        const networkPromise = fetch(request)
          .then(async (res) => {
            if (res && res.ok) {
              const cache = await caches.open(CACHE_NAME);
              cache.put(request, res.clone()).catch(() => {});
            }
            return res;
          })
          .catch(() => null);

        if (cached) {
          event.waitUntil(networkPromise);
          return cached;
        }
        const net = await networkPromise;
        if (net) return net;
        return new Response('', { status: 503, statusText: 'Offline' });
      })()
    );
    return;
  }

  // Cross-origin (e.g., Chart.js CDN, Google Fonts): Cache-first with runtime store
  event.respondWith(
    (async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      try {
        const netRes = await fetch(request);
        if (netRes && (netRes.ok || netRes.type === 'opaque')) {
          const runtime = await caches.open(RUNTIME_CACHE);
          runtime.put(request, netRes.clone()).catch(() => {});
        }
        return netRes;
      } catch {
        return new Response('', { status: 504, statusText: 'Offline' });
      }
    })()
  );
});

// Handle notification requests from the main app
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data) return;

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'SHOW_NOTIFICATION') {
    const title = data.title || 'BELAJARKU — Pengingat Belajar';
    const options = {
      body: data.body || 'Waktunya belajar & catat progres UTBK kamu hari ini!',
      icon: './assets/icon-192.svg',
      badge: './assets/icon-192.svg',
      tag: data.tag || 'belajarku-reminder',
      renotify: true,
      requireInteraction: Boolean(data.requireInteraction),
      vibrate: data.vibrate ? [180, 90, 180] : undefined,
      data: {
        url: data.url || './index.html#belajar-harian'
      }
    };
    event.waitUntil(self.registration.showNotification(title, options));
  }
});

// Focus or open app when notification is clicked
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || './index.html';

  event.waitUntil(
    (async () => {
      const allClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true
      });
      for (const client of allClients) {
        if ('focus' in client) {
          await client.focus();
          client.postMessage({ type: 'NAVIGATE_FROM_NOTIFICATION', url: targetUrl });
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })()
  );
});
