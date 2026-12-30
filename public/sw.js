// Trang: lấy bản mới từ mạng, mất mạng mới dùng bản đã lưu. File trong /_astro/ có mã băm nên lưu lâu dài.
const CACHE = 'noi-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('noi-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const { request: r } = e, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  const keep = (res) => { if (res.ok) { const c = res.clone(); e.waitUntil(caches.open(CACHE).then((x) => x.put(r, c))); } return res; };
  e.respondWith(u.pathname.includes('/_astro/')
    ? caches.match(r).then((hit) => hit || fetch(r).then(keep))
    : fetch(r).then(keep).catch(() => caches.match(r).then((hit) => hit || Response.error())));
});
