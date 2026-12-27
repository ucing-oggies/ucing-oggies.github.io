// VERSION and FILES are written by build.mjs.
const VERSION = '338e77e589';
const FILES = ["./","privasi/","style.css","app.js","brain.js","manifest.webmanifest","cat/sheets.json","cat/icon-192.png","cat/oyen.webp","cat/head-oyen.svg","cat/mujair.webp","cat/head-mujair.svg","cat/telon.webp","cat/head-telon.svg","shots/elus.webp","shots/mandi.webp","shots/warung.webp"];
const CACHE = 'kucing-' + VERSION;
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('kucing-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
