// Cache only the public offline notice. Account pages and API data stay network-only.
const offlineCache = 'onlyfachos-offline-v1';
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(offlineCache)
      .then((cache) => cache.add('/ios/offline.html'))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('onlyfachos-offline-') && key !== offlineCache)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (event) => {
  if (event.request.mode === 'navigate' && /^\/ios\/?$/.test(new URL(event.request.url).pathname))
    event.respondWith(fetch(event.request).catch(() => caches.match('/ios/offline.html')));
});
self.addEventListener('push', (event) => {
  let payload;
  try {
    payload = event.data.json();
  } catch {
    payload = {};
  }
  event.waitUntil(
    self.registration.showNotification('OnlyFachos', {
      body: typeof payload.body === 'string' ? payload.body : 'Tienes novedades en OnlyFachos.',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: ['onlyfachos-messages', 'onlyfachos-dates'].includes(payload.tag)
        ? payload.tag
        : 'onlyfachos',
      data: {
        url: '/ios/?open=chats',
        testId: typeof payload.data?.testId === 'string' ? payload.data.testId : undefined,
      },
    }),
  );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of windows)
        if (new URL(client.url).origin === self.location.origin) {
          const url = new URL(client.url);
          // The promotional one-page site has no app message listener. Open
          // the application before focusing it instead of silently dropping
          // notification clicks on a landing-page tab.
          if (!/^\/ios\/?$/.test(url.pathname)) {
            if (/^\/demo\/?$/.test(url.pathname)) continue;
            await client.navigate('/ios/?open=chats');
          }
          await client.focus();
          client.postMessage({ type: 'onlyfachos:open-chats' });
          return;
        }
      await self.clients.openWindow('/ios/?open=chats');
    })(),
  );
});
