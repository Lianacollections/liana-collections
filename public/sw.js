/*
 * Service worker for the owner app (scope /admin).
 * It makes the owner area installable, shows a short note when the phone is offline,
 * and turns pushes from the notify-owner function into phone alerts.
 */
// v5: the yellow app icon, so phones drop the cached periwinkle one.
const CACHE = 'liana-owner-v5';
// Cloudflare serves pages without the .html ending, so the offline page is cached at its final address.
const OFFLINE_URL = '/offline';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll([OFFLINE_URL, '/icons/owner-192.png', '/icons/badge-96.png'])));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

// Pages always come from the network so she sees today's orders; only when there is no connection does the offline note show.
self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE_URL)));
});

// A new order or chat message. The payload is { title, body, url, tag }.
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(data.title || 'Liana Collections', {
        body: data.body || '',
        icon: '/icons/owner-192.png',
        badge: '/icons/badge-96.png',
        tag: data.tag, // the same tag replaces an older alert instead of stacking
        renotify: !!data.tag, // ...but still rings and buzzes again
        vibrate: [180, 80, 180], // two short buzzes (Android)
        data: { url: data.url || '/admin' },
      }),
      // A dot on the app icon until she opens the app, where the dot becomes the count of things waiting.
      self.navigator.setAppBadge ? self.navigator.setAppBadge().catch(() => undefined) : undefined,
    ]),
  );
});

// Tapping an alert opens the owner app on the right page, reusing an open window if there is one.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/admin', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if (new URL(w.url).pathname.startsWith('/admin') && 'focus' in w) {
          w.navigate(url);
          return w.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
