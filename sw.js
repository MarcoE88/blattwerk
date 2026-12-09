/* Blattwerk Service Worker: App-Dateien offline verfügbar machen */
const CACHE = 'blattwerk-v16';
const SHELL = [
  './', 'index.html', 'styles.css', 'app.js', 'manifest.webmanifest', 'vendor/Readability.js',
  'icons/icon.svg', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/favicon-32.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* ---------- Push-Mitteilungen & Badge ---------- */
function countUnread() {
  return new Promise((res) => {
    const r = indexedDB.open('blattwerk', 1);
    r.onerror = () => res(0);
    r.onsuccess = () => {
      try {
        let n = 0;
        const c = r.result.transaction('items').objectStore('items').openCursor();
        c.onsuccess = () => { const cur = c.result; if (cur) { if (!cur.value.read) n++; cur.continue(); } else res(n); };
        c.onerror = () => res(0);
      } catch { res(0); }
    };
  });
}

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data && e.data.text() }; }
  e.waitUntil(Promise.all([
    self.registration.showNotification(d.title || 'Blattwerk', {
      body: d.body || 'Neue Artikel sind da.', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
      tag: 'blattwerk-neu', renotify: true, data: { url: d.url || './' },
    }),
    (self.navigator && self.navigator.setAppBadge)
      ? countUnread().then((n) => self.navigator.setAppBadge(n + (d.count || 0))).catch(() => {})
      : null,
  ]));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) if ('focus' in c) return c.focus();
    return self.clients.openWindow(e.notification.data && e.notification.data.url || './');
  }));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.includes('/data/')) return; // Feeds & Bilder gehen direkt ins Netz
  // Netz zuerst (damit Updates ankommen), sonst Cache
  e.respondWith(
    fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html')))
  );
});
