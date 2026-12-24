const CACHE = 'gym-v5';
const FILES = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  // Cache each file on its own: one missing file must not break the whole install.
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(FILES.map(f => c.add(f).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// With internet: take the newest file and refresh the saved copy.
// Slow or no internet: after 4 seconds (or on error) use the saved copy.
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== location.origin) return;
  const fromCache = () =>
    caches.match(e.request, { ignoreSearch: true })
      .then(r => r || caches.match('./index.html'))
      .then(r => r || caches.match('./'))
      .then(r => r || new Response('No connection and nothing saved yet. Open the app once with internet.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }));
  const net = fetch(e.request).then(res => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return res;
  });
  const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000));
  e.respondWith(Promise.race([net, timeout]).catch(fromCache));
});

// Water reminder notification: "done" marks the glass, a plain tap opens the app.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const d = e.notification.data || {};
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      if (e.action === 'done') {
        if (list.length) { list.forEach(c => c.postMessage({ type: 'water-done', k: d.k, date: d.date })); return; }
        return clients.openWindow('./?water=' + d.k + '&d=' + d.date + '#today');
      }
      if (list.length) return list[0].focus();
      return clients.openWindow('./#today');
    })
  );
});
