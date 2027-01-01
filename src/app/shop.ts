import { demo, sample, shop, vnd, type Pack } from '../lib/shop';
import { base, preview } from '../site';
import { html, icons } from './html';
import type { Order } from './orders';
import { head, tool, transfer, type Bill } from './pay';

/* ---------- Nút Back của máy: về Bài học như mọi trang khác, xem main.ts ---------- */
if (!preview) {
  const HOME = `${base}#bai-hoc`;
  let below = false; try { below = !!sessionStorage.getItem('noi.home'); sessionStorage.removeItem('noi.home'); } catch { /* bị chặn lưu */ }
  if (!history.state?.home) {
    // Từ web sang thì Bài học đã nằm sẵn bên dưới. Vào thẳng từ ngoài thì chèn thêm.
    if (below) history.replaceState({ home: true }, '');
    else { const here = location.href; history.replaceState(null, '', HOME); history.pushState({ home: true }, '', here); }
  }
  addEventListener('popstate', () => { if (location.pathname === base) location.reload(); });
  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href]');
    if (!a || a.pathname !== base || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (a.hash === '#bai-hoc') history.back(); else { history.replaceState({ home: true }, '', a.href); location.reload(); }
  });
}
// Nhảy trong trang thì không thêm vào lịch sử.
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="#"]');
  const to = a && document.getElementById(a.hash.slice(1));
  if (to) { e.preventDefault(); to.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
});

/* ---------- Nghe thử ---------- */
const play = document.querySelector<HTMLButtonElement>('.play')!, sound = document.querySelector('audio')!, bar = document.querySelector<HTMLElement>('.try .bar i')!;
play.onclick = () => { if (sound.paused) sound.play().catch(() => {}); else sound.pause(); };
for (const ev of ['play', 'pause', 'ended']) sound.addEventListener(ev, () => play.setAttribute('aria-pressed', String(!sound.paused && !sound.ended)));
sound.ontimeupdate = () => { bar.style.width = `${sound.ended ? 0 : (100 * sound.currentTime) / (sound.duration || 1)}%`; };

/* ---------- Xem to một trang ---------- */
const big = document.querySelector<HTMLDialogElement>('.big-page')!, thumbs = [...document.querySelectorAll<HTMLButtonElement>('[data-page]')];
let page = 0;
function turn(i: number) {
  page = (i + thumbs.length) % thumbs.length;
  const from = thumbs[page].querySelector('img')!, img = big.querySelector('img')!, cap = thumbs[page].nextElementSibling!.textContent!;
  img.src = from.src; img.alt = cap; img.width = from.width; big.querySelector('p')!.textContent = `${page + 1}/${thumbs.length} · ${cap}`;
}
thumbs.forEach((b, i) => { b.onclick = () => { turn(i); big.showModal(); }; });
big.addEventListener('click', (e) => { const s = (e.target as Element).closest<HTMLElement>('[data-step]'); if (s) turn(page + Number(s.dataset.step)); else if (!(e.target as Element).closest('img')) big.close(); });
big.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') turn(page + 1); if (e.key === 'ArrowLeft') turn(page - 1); });
let x0 = 0;
big.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
big.addEventListener('touchend', (e) => { const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 50) turn(page + (d < 0 ? 1 : -1)); });

/* ---------- Hộp mua gói ---------- */
const box = document.querySelector<HTMLDialogElement>('.sheet-pay')!, body = box.querySelector<HTMLElement>('.in')!;
let bill: Bill;
/** Gói đang chọn và đơn của nó. */
let pack: Pack | null = null, order: Order | null = null, wrong = '';
/** Không còn gì để báo: đơn đã báo rồi, hoặc trang đang hiện tài khoản mẫu. */
const told = () => order?.status === 'reported' || order?.status === 'approved';
const shut = () => told() || (sample && !demo);
const mail = () => html`<strong>${order?.email || 'email Google của bạn'}</strong>`;
const spam = html`<p class="note">Không thấy thư? Xem mục Thư rác và Quảng cáo. Link tải dùng được 24 giờ, bạn nhớ lưu về máy.</p>`;
const views = {
  wait: () => html`${head(bill.title)}<p class="sum">${vnd(bill.price)}</p><p class="mute" role="status">Đang mở đơn của bạn…</p>`,
  error: () => html`${head(bill.title)}<p role="alert">${wrong}</p><button type="button" class="btn go" data-do="again">Thử lại</button>`,
  app: () => html`${head(bill.title)}<p class="sum">${vnd(bill.price)}</p><p>Google không cho đăng nhập trong ứng dụng này. Bạn mở trang bằng Chrome hoặc Safari để mua nhé.</p>
    <button type="button" class="btn go" data-do="copy" data-v="${location.href}">Sao chép địa chỉ trang</button>`,
  login: () => html`${head(bill.title)}<p class="sum">${vnd(bill.price)}</p>
    <p>Đăng nhập để bên mình biết gửi tài liệu về email nào.</p>
    <button type="button" class="google" data-do="login">${icons.google}Đăng nhập Google</button>
    ${wrong ? html`<p role="alert">${wrong}</p>` : html`<p class="mute">Link tải sẽ gửi tới email Google của bạn.</p>`}`,
  pay: () => html`${head(bill.title)}<p class="sum">${vnd(bill.price)}</p>
    ${order?.status === 'unpaid' && html`<p class="note">Bên mình chưa thấy khoản chuyển này. Bạn xem lại giúp số tiền và nội dung. Nếu đã chuyển rồi thì bấm báo lại nhé.</p>`}
    ${transfer(bill)}
    <p class="mute">Giữ nguyên nội dung chuyển khoản, để bên mình tìm ra đơn của bạn.</p>
    <div class="foot">${wrong && html`<p role="alert">${wrong}</p>`}<button type="button" class="btn me" data-do="${shut() ? 'close' : 'paid'}">${shut() ? 'Đóng' : 'Tôi đã chuyển khoản'}</button></div>`,
  done: () => html`${head('Đã báo chuyển khoản')}<div class="mark">${icons.check}</div>
    <p>Bên mình kiểm tra thanh toán rồi gửi link tải tới ${mail()} trong vòng 24 giờ.</p>${spam}
    <button type="button" class="btn go" data-do="close">Đã hiểu</button><button type="button" class="btn quiet" data-do="qr">Xem lại mã chuyển khoản</button>`,
  sent: () => html`${head('Đã gửi tài liệu')}<div class="mark">${icons.check}</div><p>Link tải ${pack?.name ? `gói ${pack.name}` : ''} đã được gửi tới ${mail()}.</p>${spam}
    <p class="mute">Link hết hạn mà bạn chưa kịp tải? Trả lời email đó, bên mình gửi lại link mới.</p><button type="button" class="btn go" data-do="close">Đã hiểu</button>`,
};
const stage = () => (order?.status === 'sent' ? 'sent' : told() ? 'done' : 'pay');
function show(v: keyof typeof views) { body.innerHTML = String(views[v]()); box.scrollTop = 0; if (!box.open) box.showModal(); body.querySelector<HTMLElement>('header button')?.focus({ preventScroll: true }); wrong = ''; }

/* ---------- Đơn hàng: chỉ tải phần đăng nhập khi có người chọn mua ---------- */
let turnNo = 0;
const tools = () => Promise.all([import('./cloud'), import('./orders')]);
/** Mở đơn của gói đang chọn: chưa đăng nhập thì mời đăng nhập, có đơn rồi thì hiện đúng chỗ đang dở. */
async function openOrder() {
  if (demo) { show('login'); return; }
  const me = ++turnNo, here = () => me === turnNo && box.open;
  show('wait');
  try {
    const [cloud, O] = await tools();
    if (cloud.inAppBrowser) { if (here()) show('app'); return; }
    let o: Order;
    try { o = await O.order(pack!); }
    catch (e) { if (!(e instanceof O.SignedOut)) throw e; if (here()) show('login'); return; }
    if (!here()) return;
    order = o; bill = { ...bill, price: o.price, message: o.transfer };
    show(stage());
  } catch { if (here()) { wrong = 'Chưa mở được đơn. Bạn kiểm tra mạng rồi thử lại nhé.'; show('error'); } }
}
async function login(b: HTMLButtonElement) {
  if (demo) { show('pay'); return; }
  b.disabled = true;
  try { const [cloud] = await tools(); await cloud.signIn(); }
  catch { if (box.open) { wrong = 'Chưa đăng nhập được. Nếu cửa sổ Google không hiện, bạn cho phép trang mở cửa sổ mới rồi thử lại.'; show('login'); } return; }
  if (box.open) await openOrder();
}
async function paid(b: HTMLButtonElement) {
  if (!order) { show('done'); return; }
  b.disabled = true;
  try { const [, O] = await tools(); order = await O.report(order); if (box.open) show(stage()); }
  catch { if (box.open) { wrong = 'Chưa báo được. Bạn kiểm tra mạng rồi bấm lại nhé.'; show('pay'); } }
}

box.addEventListener('click', (e) => {
  if (e.target === box) { box.close(); return; }
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-do]');
  if (!b) return;
  const d = b.dataset.do;
  if (d === 'close') box.close(); else if (d === 'login') void login(b); else if (d === 'paid') void paid(b); else if (d === 'qr') show('pay'); else if (d === 'again') void openOrder(); else tool(b, bill);
});
/** Chủ trang mua thử trước khi mở bán: thêm ?mua-thu vào địa chỉ. Đơn và tiền là thật. */
const early = !sample && new URLSearchParams(location.search).has('mua-thu');
document.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((b) => { if (early && b.disabled) { b.disabled = false; b.textContent = 'Mua thử'; } b.onclick = () => {
  pack = shop.find((x) => x.id === b.dataset.buy)!; order = null;
  bill = { title: `Gói ${pack.name}`, price: pack.price, message: `VLE ${pack.code} K7M2QX` }; void openOrder();
}; });
