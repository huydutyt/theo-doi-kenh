/* Chỉ giữ vỏ app (mã, chữ, hình) để mở nhanh và mở được khi mất mạng. Số liệu không đi qua đây. */
const BAN = 'tdk-33c23cc586', TEP = ["./", "vo.css", "vo.js", "manifest.webmanifest", "icon-192.png", "icon-180.png", "chu-latin-400.woff2", "chu-latin-500.woff2", "chu-latin-600.woff2", "chu-latin-700.woff2", "chu-latin-800.woff2", "chu-vietnamese-400.woff2", "chu-vietnamese-500.woff2", "chu-vietnamese-600.woff2", "chu-vietnamese-700.woff2", "chu-vietnamese-800.woff2"];
self.addEventListener('install', e => e.waitUntil(caches.open(BAN).then(c => c.addAll(TEP.map(t => new Request(t, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ds => Promise.all(ds.filter(k => k.startsWith('tdk-') && k !== BAN).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(BAN).then(async c => (await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })) || fetch(e.request)));
});
