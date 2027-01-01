import { shop, vnd } from '../lib/shop';
import { html, icons, Safe } from './html';
import type { Status } from './orders';

/** Phần nhìn của trang quản trị. Chỉ nhận số liệu rồi vẽ, không tự đọc mạng, để bản mẫu và bản thật dùng chung. */
/** Một ngày. Mỗi máy tính một lượt một ngày. fresh: lần đầu tới. learn: học xong ít nhất một bài trong ngày. */
export type Day = { day: string; visits: number; fresh: number; learn: number; from: Record<string, number> };
export type Sale = { id: string; pack: string; price: number; email: string; name: string; transfer: string; status: Status; made: number; reported?: number; sent?: number; paid?: number; note?: string };
export type Person = { email: string; name: string; from: string; joined: number; last: number; lessons: number };
export type Data = { days: Day[]; orders: Sale[]; people: Person[]; at: number };

const DAY = 864e5, num = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, '.'), two = (n: number) => String(n).padStart(2, '0');
const from: Record<string, string> = { tiktok: 'TikTok', facebook: 'Facebook', youtube: 'YouTube', instagram: 'Instagram', threads: 'Threads', zalo: 'Zalo', google: 'Google', direct: 'Vào thẳng', other: 'Nơi khác' };
const packName = (id: string) => shop.find((p) => p.id === id)?.name ?? id, packPrice = (id: string) => shop.find((p) => p.id === id)?.price;
const state: Record<Status, [string, string]> = { reported: ['Chờ bạn xem tiền', 'wait'], approved: ['Đang gửi link', 'info'], unpaid: ['Chưa thấy tiền', 'bad'], pending: ['Chưa báo chuyển', 'calm'], sent: ['Đã gửi link', 'ok'], cancelled: ['Đã hủy', 'calm'] };
const filters: [string, string, Status[]][] = [['todo', 'Chờ xem tiền', ['reported', 'approved']], ['open', 'Chưa trả', ['pending', 'unpaid']], ['sent', 'Đã gửi', ['sent']], ['off', 'Đã hủy', ['cancelled']], ['all', 'Tất cả', Object.keys(state) as Status[]]];
const startOf = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const date = (t: number) => { const d = new Date(t); return `${two(d.getDate())}/${two(d.getMonth() + 1)}`; };
const clock = (t: number) => { const d = new Date(t); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
function ago(t: number, now: number) {
  const m = Math.round((now - t) / 6e4), days = Math.round((startOf(now) - startOf(t)) / DAY);
  return m < 1 ? 'vừa xong' : m < 60 ? `${m} phút trước` : days === 0 ? `${Math.round(m / 60)} giờ trước` : days === 1 ? `hôm qua, ${clock(t)}` : days < 30 ? `${days} ngày trước` : date(t);
}
const local = (day: string) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d); };
const week = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'], weekLong = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const sum = (a: Day[], k: 'visits' | 'fresh' | 'learn') => a.reduce((n, d) => n + d[k], 0);

export type View = { tab: 'tong-quan' | 'don-hang' | 'nguoi-hoc'; span: 1 | 7 | 30; pick: number; filter: string; find: string; sort: 'last' | 'lessons'; more: number };
export const first = (): View => ({ tab: 'tong-quan', span: 7, pick: -1, filter: 'todo', find: '', sort: 'last', more: 30 });

/** So với kỳ liền trước. Hôm nay chưa hết ngày nên chỉ ghi số hôm qua, không tính phần trăm. */
function versus(now: number, was: number, span: number, show = num) {
  if (span === 1) return html`<small>Hôm qua ${show(was)}</small>`;
  if (!was) return html`<small>Kỳ trước chưa có</small>`;
  const p = Math.round((100 * (now - was)) / was);
  return html`<small>${p === 0 ? 'Bằng kỳ trước' : html`<b class="${p > 0 ? 'up' : 'down'}">${p > 0 ? 'Tăng' : 'Giảm'} ${Math.abs(p)}%</b> so với ${span} ngày trước đó`}</small>`;
}
/** Dòng đọc số của cột đang chọn. */
export function reading(d: Day) { const t = local(d.day); return html`<b>${weekLong[t.getDay()]} ${date(t.getTime())}</b> ${num(d.visits)} lượt, ${num(d.fresh)} khách mới`; }
export const shown = (data: Data, v: View) => data.days.slice(v.span === 30 ? -30 : -7);
function plot(data: Data, v: View) {
  const a = shown(data, v), at = v.pick < 0 || v.pick >= a.length ? a.length - 1 : v.pick, top = Math.max(...a.map((d) => d.visits), 1);
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1e3, 2e3, 5e3, 1e4, 2e4, 5e4].find((s) => s * 2 >= top) ?? top, max = step * 2;
  return html`<p class="read" id="doc">${reading(a[at])}</p>
  <div class="plot n${a.length}" tabindex="0" role="slider" aria-label="Lượt truy cập theo ngày" aria-valuemin="1" aria-valuemax="${a.length}" aria-valuenow="${at + 1}" aria-valuetext="${reading(a[at]).s.replace(/<[^>]+>/g, '')}">
    <i class="grid" data-n="${num(max)}"></i><i class="grid half" data-n="${num(step)}"></i>
    <div class="bars">${a.map((d, i) => html`<span class="${i === at && 'now'}"><i style="height:${((100 * d.visits) / max).toFixed(1)}%"></i></span>`)}</div></div>
  <div class="days n${a.length}" aria-hidden="true">${a.map((d, i) => { const t = local(d.day); return html`<span>${a.length === 7 ? (i === 6 ? 'Nay' : week[t.getDay()]) : i % 7 === 1 ? date(t.getTime()) : ''}</span>`; })}</div>`;
}
const rows = (list: [string, number, string?][], unit: string) => { const top = Math.max(...list.map((x) => x[1]), 1); return html`<ul class="rows">${list.map(([name, n, extra]) => html`<li><span>${name}</span><b>${extra ?? num(n)}</b><i><i style="width:${((100 * n) / top).toFixed(1)}%"></i></i></li>`)}</ul>${!list.length && html`<p class="mute">Chưa có ${unit} trong thời gian này.</p>`}`; };

function overview(data: Data, v: View) {
  const n = v.span, cur = data.days.slice(-n), was = data.days.slice(-2 * n, -n), now = data.at, start = startOf(now) - (n - 1) * DAY, before = start - n * DAY;
  const between = (t: number | undefined, a: number, b: number) => !!t && t >= a && t < b;
  // Tính theo lúc nhận tiền, nên gửi lại link không làm tiền nhảy sang ngày khác.
  const sale = (a: number, b: number) => data.orders.filter((o) => (o.status === 'sent' || o.status === 'approved') && between(o.paid ?? (o.status === 'sent' ? o.sent : undefined), a, b)), sold = sale(start, Infinity), soldWas = sale(before, start);
  const money = (a: Sale[]) => a.reduce((x, o) => x + o.price, 0), joined = (a: number, b: number) => data.people.filter((p) => between(p.joined, a, b)).length;
  const src: Record<string, number> = {}; for (const d of cur) for (const k in d.from) src[k] = (src[k] ?? 0) + d.from[k];
  const todo = data.orders.filter((o) => o.status === 'reported');
  const tile = (name: string, value: string, under: Safe) => html`<div class="tile"><span>${name}</span><strong>${value}</strong>${under}</div>`;
  return html`${todo.length > 0 && html`<button type="button" class="todo" data-go="don-hang"><span class="dot">${todo.length}</span><span><b>${todo.length} đơn chờ bạn xem tiền</b><small>Tổng ${vnd(money(todo))}</small></span>${icons.down}</button>`}
  <div class="seg" role="group" aria-label="Khoảng thời gian">${([[1, 'Hôm nay'], [7, '7 ngày'], [30, '30 ngày']] as const).map(([k, t]) => html`<button type="button" data-span="${k}" aria-pressed="${k === n}">${t}</button>`)}</div>
  <div class="board"><section class="panel traffic"><h2>Lượt truy cập</h2><div class="big"><strong>${num(sum(cur, 'visits'))}</strong>${versus(sum(cur, 'visits'), sum(was, 'visits'), n)}</div>${plot(data, v)}
    <p class="mute fine">Một máy vào nhiều lần trong ngày vẫn tính một lượt.</p></section>
  <div class="tiles">${tile('Khách mới', num(sum(cur, 'fresh')), versus(sum(cur, 'fresh'), sum(was, 'fresh'), n))}${tile('Học xong bài', num(sum(cur, 'learn')), versus(sum(cur, 'learn'), sum(was, 'learn'), n))}
    ${tile('Đăng nhập mới', num(joined(start, Infinity)), versus(joined(start, Infinity), joined(before, start), n))}${tile('Tiền bán tài liệu', vnd(money(sold)), versus(money(sold), money(soldWas), n, vnd))}</div>
  <section class="panel"><h2>Khách đến từ đâu</h2>${rows(Object.entries(src).sort((a, b) => b[1] - a[1]).map(([k, x]) => [from[k] ?? k, x]), 'lượt nào')}</section>
  <section class="panel"><h2>Gói bán được</h2>${rows(shop.map((p) => [p.name, sold.filter((o) => o.pack === p.id)] as const).filter((x) => x[1].length).sort((a, b) => b[1].length - a[1].length).map(([name, a]) => [name, a.length, `${a.length} đơn, ${vnd(money(a))}`]), 'đơn nào')}</section></div>
  <details class="table"><summary>Xem số từng ngày${icons.down}</summary><table><thead><tr><th>Ngày</th><th>Lượt</th><th>Mới</th><th>Học xong</th></tr></thead><tbody>${[...shown(data, v)].reverse().map((d) => html`<tr><td>${date(local(d.day).getTime())}</td><td>${num(d.visits)}</td><td>${num(d.fresh)}</td><td>${num(d.learn)}</td></tr>`)}</tbody></table></details>`;
}

const mail = (s: string) => html`${s.split('@').map((x, i) => html`${i > 0 && html`<wbr>@`}${x}`)}`;
function when(o: Sale, now: number) {
  const [word, t] = o.status === 'sent' ? ['Gửi', o.sent] : o.status === 'reported' || o.status === 'approved' || o.status === 'unpaid' ? ['Báo chuyển', o.reported] : ['Tạo', o.made];
  return `${word} ${ago(t ?? o.made, now)}`;
}
/** Tìm theo email, tên, hoặc dán nguyên dòng nội dung trong app ngân hàng: trong đó có mã sáu ký tự của đơn. */
export function match(o: Sale, q: string) {
  const code = o.transfer.split(' ').pop()!, tight = q.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return `${o.email} ${o.name}`.toLowerCase().includes(q.toLowerCase()) || tight.includes(code) || (tight.length >= 3 && o.transfer.replace(/ /g, '').includes(tight));
}
function orders(data: Data, v: View) {
  const q = v.find.trim(), f = filters.find((x) => x[0] === v.filter)!, list = data.orders.filter((o) => (q ? match(o, q) : f[2].includes(o.status))).sort((a, b) => (b.sent ?? b.reported ?? b.made) - (a.sent ?? a.reported ?? a.made));
  return html`<div class="picks" role="group" aria-label="Lọc đơn">${filters.map(([k, t, s]) => html`<button type="button" data-filter="${k}" aria-pressed="${!q && k === v.filter}">${t} <b>${data.orders.filter((o) => s.includes(o.status)).length}</b></button>`)}</div>
  ${q && html`<p class="mute adm-found" role="status">${list.length} đơn khớp trong tất cả các mục</p>`}
  <ul class="orders">${list.slice(0, v.more).map((o) => { const [label, tone] = state[o.status], right = packPrice(o.pack), live = o.status === 'reported' || o.status === 'pending' || o.status === 'unpaid'; return html`<li class="panel order">
    <div class="what"><strong>${vnd(o.price)}</strong><span>Gói ${packName(o.pack)}</span></div><span class="chip ${tone}">${label}</span>
    <p class="code"><span class="mute">Nội dung</span> <b>${o.transfer}</b></p>
    <p class="buyer"><b>${o.name}</b><span>${mail(o.email)}</span></p><p class="mute time">${when(o, data.at)}</p>
    ${o.status === 'approved' && html`<p class="${o.note ? 'warn' : 'mute time'}">${o.note ? `Chưa gửi được thư: ${o.note} Máy sẽ tự thử lại.` : 'Khách nhận thư trong khoảng 5 phút.'}</p>`}
    ${right !== undefined && right !== o.price && html`<p class="warn">Gói này đang bán ${vnd(right)}, bạn xem kỹ số tiền nhận được.</p>`}
    ${live && html`<div class="acts"><button type="button" class="btn go" data-do="send" data-id="${o.id}">Đã thấy tiền, gửi link</button>${o.status === 'reported' && html`<button type="button" class="btn quiet" data-do="unpaid" data-id="${o.id}">Chưa thấy tiền</button>`}<button type="button" class="btn quiet" data-do="cancel" data-id="${o.id}">Hủy đơn</button></div>`}
    ${o.status === 'sent' && html`<div class="acts one"><button type="button" class="btn quiet" data-do="send" data-id="${o.id}">Gửi lại link mới</button></div>`}</li>`; })}</ul>
  ${!list.length && html`<p class="empty">${q ? 'Không có đơn nào khớp.' : v.filter === 'todo' ? 'Không còn đơn nào chờ bạn.' : 'Mục này chưa có đơn nào.'}</p>`}${more(list.length, v)}`;
}
const more = (n: number, v: View) => n > v.more && html`<button type="button" class="btn quiet wide-btn" data-more>Xem thêm ${Math.min(30, n - v.more)}</button>`;
function people(data: Data, v: View) {
  const q = v.find.trim().toLowerCase(), list = data.people.filter((p) => !q || `${p.email} ${p.name}`.toLowerCase().includes(q)).sort((a, b) => b[v.sort] - a[v.sort]);
  return html`<div class="picks" role="group" aria-label="Xếp theo">${([['last', 'Vào gần đây'], ['lessons', 'Học nhiều nhất']] as const).map(([k, t]) => html`<button type="button" data-sort="${k}" aria-pressed="${k === v.sort}">${t}</button>`)}</div>
  <p class="mute adm-found" role="status">${q ? `${list.length} người khớp` : data.people.length >= PEOPLE ? `${num(PEOPLE)} người vào gần đây nhất` : `${num(list.length)} người đã đăng nhập`}</p>
  <ul class="panel people">${list.slice(0, v.more).map((p) => html`<li><b>${p.name}</b><b class="did">${num(p.lessons)} bài</b><span class="mail">${mail(p.email)}</span><span>${from[p.from] ?? 'Chưa rõ nguồn'}, từ ${date(p.joined)}</span><span class="did">${ago(p.last, data.at)}</span></li>`)}</ul>${!list.length && html`<p class="empty">Không có ai khớp.</p>`}${more(list.length, v)}`;
}

/** Chưa vào được: mời đăng nhập, hoặc nói rõ vì sao. */
export type Gate = 'wait' | 'login' | 'app' | 'no' | 'fail';
export function gate(g: Gate, email = '', wrong = '') {
  const alert = wrong && html`<p role="alert">${wrong}</p>`;
  if (g === 'wait') return html`<p class="empty" role="status">Đang tải số liệu…</p>`;
  if (g === 'login') return html`<section class="panel gate"><h2>Đăng nhập để xem</h2><p>Trang này chỉ dành cho người quản trị.</p><button type="button" class="google" data-gate="login">${icons.google}Tiếp tục với Google</button>${alert}</section>`;
  if (g === 'app') return html`<section class="panel gate"><h2>Bạn mở bằng trình duyệt nhé</h2><p>Google không cho đăng nhập trong ứng dụng này. Bạn mở trang bằng Chrome hoặc Safari.</p></section>`;
  if (g === 'no') return html`<section class="panel gate"><h2>Tài khoản này không xem được</h2><p>${email} không có quyền quản trị. Nếu đúng là tài khoản quản trị, bạn xem lại đã dán quy tắc Firestore mới chưa.</p><button type="button" class="btn go" data-gate="again">Thử lại</button><button type="button" class="btn quiet" data-gate="logout">Đăng xuất để đổi tài khoản</button>${alert}</section>`;
  return html`<section class="panel gate"><h2>Chưa tải được số liệu</h2><p>Bạn kiểm tra mạng rồi thử lại.</p><button type="button" class="btn go" data-gate="again">Thử lại</button></section>`;
}
export const PEOPLE = 1000;
export const tabs: [View['tab'], string][] = [['tong-quan', 'Tổng quan'], ['don-hang', 'Đơn hàng'], ['nguoi-hoc', 'Người học']];
export function bar(data: Data, v: View) { const n = data.orders.filter((o) => o.status === 'reported').length; return html`${tabs.map(([k, t]) => html`<button type="button" data-go="${k}" aria-current="${k === v.tab ? 'page' : 'false'}">${t}${k === 'don-hang' && n > 0 && html`<span class="dot" aria-label="${n} đơn chờ">${n}</span>`}</button>`)}`; }
export const body = (data: Data, v: View) => (v.tab === 'tong-quan' ? overview : v.tab === 'don-hang' ? orders : people)(data, v);
export const findHint = (v: View) => (v.tab === 'don-hang' ? 'Mã chuyển khoản, email, tên' : 'Tìm email hoặc tên');
export const updated = (data: Data) => `Cập nhật lúc ${clock(data.at)}`;
export const packOf = packName;
