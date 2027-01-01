import { dayIds, toDays, toPeople, toSales } from '../lib/admin-data';
import { firebase } from '../firebase';
import { demo, vnd } from '../lib/shop';
import { bar, body, findHint, first, gate, packOf, PEOPLE, reading, shown, updated, type Data, type Gate, type View } from './admin-view';
import { ask } from './ask';
import { icons } from './html';

/** Trang quản trị. Ai được xem do quy tắc Firestore quyết định (firestore.rules), không phải do trang này: người khác mở thì máy chủ từ chối. */
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const main = $('#so-lieu'), nav = $('.adm-tabs'), find = $<HTMLInputElement>('#tim'), stamp = $('#luc'), renew = $<HTMLButtonElement>('#moi');
let data: Data | null = null, v: View = first(), sayTimer = 0;
function draw() {
  if (!data) return;
  nav.hidden = renew.hidden = false;
  nav.innerHTML = String(bar(data, v)); main.innerHTML = String(body(data, v)); stamp.textContent = updated(data);
  $('.adm-find').hidden = v.tab === 'tong-quan'; find.placeholder = findHint(v); find.setAttribute('aria-label', findHint(v));
}
function say(t: string) { const p = $('.adm-say'); p.textContent = t; p.hidden = false; clearTimeout(sayTimer); sayTimer = window.setTimeout(() => { p.hidden = true; }, 5000); }
function keep(sel: string) { draw(); main.querySelector<HTMLElement>(sel)?.focus({ preventScroll: true }); }

document.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLButtonElement>('.adm button'); if (!b) return;
  const d = b.dataset;
  if (d.gate) { void enter(d.gate); return; }
  if (b === renew) { void load(); return; }
  if (d.go) { $('.adm-say').hidden = true; v = { ...v, tab: d.go as View['tab'], find: '', more: 30, ...(b.classList.contains('todo') && { filter: 'todo' }) }; find.value = ''; draw(); scrollTo(0, 0); nav.querySelector<HTMLElement>('[aria-current=page]')?.focus({ preventScroll: true }); }
  else if (d.span) { v.span = Number(d.span) as View['span']; v.pick = -1; keep(`[data-span="${d.span}"]`); }
  else if (d.filter) { v.filter = d.filter; v.find = find.value = ''; v.more = 30; keep(`[data-filter="${d.filter}"]`); }
  else if (d.sort) { v.sort = d.sort as View['sort']; keep(`[data-sort="${d.sort}"]`); }
  else if ('more' in d) { v.more += 30; draw(); }
  else if (d.do) void act(d.do, d.id!);
});
find.addEventListener('input', () => { v.find = find.value; v.more = 30; draw(); });

async function act(what: string, id: string) {
  const o = data!.orders.find((x) => x.id === id)!, back = `[data-id="${id}"]`, again = o.status === 'sent';
  const ok = await ask(what === 'send'
    ? { icon: icons.check, calm: true, name: again ? 'Gửi lại link mới?' : `Đã thấy ${vnd(o.price)}?`, why: again ? `Link gói ${packOf(o.pack)} sẽ gửi lại tới ${o.email}.` : `Nội dung chuyển khoản phải là ${o.transfer}. Link gói ${packOf(o.pack)} sẽ gửi tới ${o.email}.`, no: 'Khoan đã', yes: 'Gửi link', back }
    : what === 'unpaid' ? { icon: icons.undo, calm: true, name: 'Ghi là chưa thấy tiền?', why: 'Người mua mở lại gói này trên web sẽ thấy lời nhắc xem lại chuyển khoản.', no: 'Thôi', yes: 'Ghi lại', back }
      : { icon: icons.close, name: 'Hủy đơn này?', why: `Đơn ${vnd(o.price)} của ${o.email} sẽ bị hủy. Người mua vẫn đặt lại được.`, no: 'Giữ đơn', yes: 'Hủy đơn', back });
  if (!ok) return;
  const to = what === 'send' ? 'approved' : what === 'unpaid' ? 'unpaid' : 'cancelled';
  if (!demo) {
    try {
      const O = await import('./orders'), now = await O.read(id);
      // Người quản trị kia, hoặc người mua, vừa đổi đơn này: xem lại rồi hãy bấm, để không gửi hai lần.
      if (now?.status !== o.status) { await load(); say('Đơn này vừa đổi trạng thái. Bạn xem lại rồi hãy bấm.'); return; }
      await O.write(id, { status: to }, ['updatedAt'], true);
    } catch { say('Chưa ghi được. Bạn kiểm tra mạng rồi bấm lại nhé.'); return; }
  }
  // Bảng có thể đã tải lại trong lúc hỏi, nên tìm lại đơn.
  const live = data!.orders.find((x) => x.id === id); if (live) { live.status = to; live.note = ''; } draw();
  say(what === 'send' ? `Sẽ gửi link tới ${o.email} trong khoảng 5 phút.` : what === 'unpaid' ? 'Đã ghi là chưa thấy tiền.' : 'Đã hủy đơn.');
}

/* ---------- Chọn cột: chạm, kéo ngang, hoặc phím mũi tên ---------- */
function pick(i: number) {
  const plot = main.querySelector<HTMLElement>('.plot')!, a = shown(data!, v), at = Math.max(0, Math.min(a.length - 1, i)), line = reading(a[at]);
  v.pick = at; plot.querySelectorAll('.bars span').forEach((x, k) => x.classList.toggle('now', k === at));
  main.querySelector('#doc')!.innerHTML = String(line); plot.setAttribute('aria-valuenow', String(at + 1)); plot.setAttribute('aria-valuetext', String(line).replace(/<[^>]+>/g, ''));
}
function point(e: PointerEvent) {
  const bars = (e.target as Element).closest?.('.plot')?.querySelector('.bars'); if (!bars || (e.type === 'pointermove' && e.pointerType === 'touch' && !e.buttons)) return;
  const r = bars.getBoundingClientRect(); pick(Math.floor(((e.clientX - r.left) / r.width) * bars.children.length));
}
main.addEventListener('pointerdown', point); main.addEventListener('pointermove', point);
main.addEventListener('keydown', (e) => {
  if (!(e.target as Element).classList.contains('plot')) return;
  const n = shown(data!, v).length, at = v.pick < 0 ? n - 1 : v.pick, to = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: 0, End: n - 1 }[e.key];
  if (to !== undefined) { e.preventDefault(); pick(to); }
});

/* ---------- Đăng nhập và tải số liệu ---------- */
type Cloud = typeof import('./cloud');
class Denied extends Error {}
function stop(g: Gate, email = '', wrong = '') { data = null; nav.hidden = renew.hidden = $('.adm-find').hidden = true; stamp.textContent = '\u00a0'; main.innerHTML = String(gate(g, email, wrong)); }
const root = `projects/${firebase?.projectId}/databases/(default)/documents`, api = `https://firestore.googleapis.com/v1/${root}`;
async function post(cloud: Cloud, what: string, payload: unknown) {
  const r = await cloud.call(`${api}:${what}`, { method: 'POST', body: JSON.stringify(payload) });
  if (r.status === 403) throw new Denied();
  if (!r.ok) throw new Error(`${what} ${r.status}`);
  return r.json();
}
const latest = (cloud: Cloud, collectionId: string, fieldPath: string, limit: number) => post(cloud, 'runQuery', { structuredQuery: { from: [{ collectionId }], orderBy: [{ field: { fieldPath }, direction: 'DESCENDING' }], limit } });
let loading = false, tried = 0;
/** part: chỉ tải lại đơn, lúc đang chờ script gửi thư. */
async function load(part = false) {
  if (loading || demo) return;
  loading = true; renew.disabled = true; if (!data) stop('wait');
  let email = '';
  try {
    const cloud = await import('./cloud'), me = await cloud.account();
    if (!me) { stop(cloud.inAppBrowser ? 'app' : 'login'); return; }
    email = me.email;
    const at = Date.now(), ids = dayIds(at), orders = latest(cloud, 'orders', 'updatedAt', 300).then(toSales);
    if (part && data) data = { ...data, orders: await orders, at };
    else {
      const [days, sales, people] = await Promise.all([post(cloud, 'batchGet', { documents: ids.map((d) => `${root}/visits/${d}`) }), orders, latest(cloud, 'people', 'last', PEOPLE)]);
      data = { days: toDays(ids, days), orders: sales, people: toPeople(people), at }; tried = 0;
    }
    try { localStorage.setItem('noi.chu', '1'); } catch { /* máy chủ trang vẫn bị đếm, không sao */ }
    draw();
  } catch (e) {
    if (e instanceof Denied) stop('no', email); else if (data) say('Chưa tải được số liệu mới. Bạn kiểm tra mạng nhé.'); else stop('fail');
  } finally { loading = false; renew.disabled = false; }
}
async function enter(what: string) {
  if (what === 'again') { void load(); return; }
  const b = main.querySelector<HTMLButtonElement>(`[data-gate=${what}]`); if (b) b.disabled = true;
  try {
    const cloud = await import('./cloud');
    if (what === 'login') { await cloud.signIn(); dispatchEvent(new StorageEvent('storage', { key: 'noi.user' })); void load(); }
    else if (await cloud.signOut()) { dispatchEvent(new StorageEvent('storage', { key: 'noi.user' })); stop('login'); }
    else stop('no', cloud.user()?.email, 'Chưa lưu được tiến độ học lên mạng nên chưa đăng xuất. Bạn thử lại nhé.');
  } catch { stop('login', '', 'Chưa đăng nhập được. Nếu cửa sổ Google không hiện, bạn cho phép trang mở cửa sổ mới rồi thử lại.'); }
}
/** Nút trong thư báo đơn mở trang với #tim=mã đơn. */
function fromHash() { const q = /^#tim=(.+)$/.exec(location.hash)?.[1]; if (!q) return; try { v = { ...v, tab: 'don-hang', find: decodeURIComponent(q), more: 30 }; find.value = v.find; } catch { /* địa chỉ hỏng */ } draw(); }
addEventListener('hashchange', fromHash);
addEventListener('noi:me', () => { data = null; void load(); }); // vừa đăng nhập hoặc đăng xuất ở tấm Tài khoản
const idle = () => !document.hidden && !document.querySelector('dialog[open]');
document.addEventListener('visibilitychange', () => { if (data && idle() && Date.now() - data.at > 6e4) void load(); });
setInterval(() => { if (data && idle() && tried < 10 && data.orders.some((o) => o.status === 'approved')) { tried++; void load(true); } }, 6e4);
fromHash();
if (demo) void import('./admin-demo').then((m) => { data = m.demoData(); draw(); });
else { void load(); void import('./cloud').then((c) => c.prepare()).catch(() => {}); } // tải sẵn phần đăng nhập, vì Safari chặn cửa sổ Google nếu bấm rồi mới tải
