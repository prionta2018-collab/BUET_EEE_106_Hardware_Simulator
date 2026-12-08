/* EEE 106 Virtual Bench: service worker.
   Makes the installed app work offline. Pages are fetched NETWORK-FIRST, so whenever the device is
   online it gets the newest version (after a `firebase deploy` or a GitHub Pages update); the saved
   copy is used only when there is no connection. Icons, the manual and fonts are cache-first. */
const VERSION = 'bench-v1.3.0'; // change this with every release so old offline copies are replaced
const CORE = [
  './',
  'index.html',
  'manifest.webmanifest',
  'favicon.svg',
  'favicon-32.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const isFont = (url) => url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  if (!sameOrigin && !isFont(url)) return; // leave other sites alone

  // Pages: network first, fall back to the saved lab when offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          // save only the lab page itself (not the old-address forwarding page or a 404 page)
          const isLab = url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
          if (res.ok && isLab) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put('index.html', copy)); }
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('index.html')))
    );
    return;
  }

  // Everything else (icons, manual PDF, fonts): cache first, then network, saving what we fetch.
  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
      return res;
    }))
  );
});
