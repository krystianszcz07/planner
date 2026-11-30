// Service Worker: działanie offline (cache plików aplikacji) i obsługa kliknięć w powiadomienia.
// Przy każdej zmianie plików aplikacji podnieś numer wersji, aby telefony pobrały nową wersję.
const VERSION = 'planner-v1.1.0';
const FILES = [
  './', 'index.html', 'manifest.json', 'css/app.css',
  'js/app.js', 'js/store.js', 'js/util.js', 'js/model.js', 'js/components.js', 'js/forms.js', 'js/notify.js', 'js/voice.js',
  'js/views/today.js', 'js/views/tasks.js', 'js/views/calendar.js', 'js/views/habits.js', 'js/views/stats.js', 'js/views/plan.js', 'js/views/settings.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

// Najpierw cache (szybko i offline), w tle odświeżenie z sieci.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async cache => {
    const cached = await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await cache.match('index.html') : null);
    const net = fetch(req).then(res => { if (res.ok && res.type === 'basic') cache.put(req, res.clone()); return res; }).catch(() => null);
    if (cached) { e.waitUntil(net); return cached; }
    return (await net) || new Response('Brak połączenia', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const c = list.find(x => 'focus' in x);
    return c ? c.focus() : self.clients.openWindow('./');
  }));
});
