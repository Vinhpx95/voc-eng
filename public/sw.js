// Trang: lấy bản mới từ mạng, mất mạng mới dùng bản đã lưu. File trong /_astro/ và /audio/ đổi nội dung là đổi tên nên lưu lâu dài.
const CACHE = 'noi-1';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('noi-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// Thẻ audio xin từng khúc của file. Kho lưu chỉ giữ được cả file, nên lấy cả file rồi tự cắt khúc: iPhone bắt buộc phải vậy.
async function sound(e) {
  const url = e.request.url, range = /bytes=(\d+)-(\d*)/.exec(e.request.headers.get('range') ?? '');
  let res = await caches.match(url);
  if (!res) {
    res = await fetch(url);
    if (!res.ok) return res;
    const copy = res.clone();
    e.waitUntil(caches.open(CACHE).then((c) => c.put(url, copy)));
  }
  if (!range) return res;
  const all = await res.arrayBuffer(), size = all.byteLength, from = +range[1], to = Math.min(range[2] ? +range[2] : size, size - 1);
  return new Response(all.slice(from, to + 1), { status: 206, headers: { 'Content-Type': 'audio/mpeg', 'Content-Range': `bytes ${from}-${to}/${size}` } });
}
self.addEventListener('fetch', (e) => {
  const { request: r } = e, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.includes('/audio/')) return e.respondWith(sound(e));
  const keep = (res) => { if (res.ok) { const c = res.clone(); e.waitUntil(caches.open(CACHE).then((x) => x.put(r, c))); } return res; };
  e.respondWith(u.pathname.includes('/_astro/')
    ? caches.match(r).then((hit) => hit || fetch(r).then(keep))
    : fetch(r).then(keep).catch(() => caches.match(r).then((hit) => hit || Response.error())));
});
