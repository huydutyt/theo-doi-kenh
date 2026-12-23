/* Chỉ giữ vỏ app (mã, chữ, hình) để mở nhanh và mở được khi mất mạng. Số liệu không đi qua đây. */
const BAN = 'tdk-e691e6513a', TEP = ["./", "vo.css", "vo.js", "manifest.webmanifest", "icon-192.png", "icon-180.png", "chu-latin.woff2", "chu-vietnamese.woff2"];
self.addEventListener('install', e => e.waitUntil(caches.open(BAN).then(c => c.addAll(TEP.map(t => new Request(t, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ds => Promise.all(ds.filter(k => k.startsWith('tdk-') && k !== BAN).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(BAN).then(async c => (await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
