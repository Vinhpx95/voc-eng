import { coffee, demo, pay, shop, vnd } from '../lib/shop';
import { base, preview } from '../site';
import { html, icons, Safe } from './html';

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

/* ---------- Hộp trả tiền, dùng chung cho mua gói và mời cà phê ---------- */
const box = document.querySelector<HTMLDialogElement>('.sheet-pay')!, body = box.querySelector<HTMLElement>('.in')!;
const to = demo ? { bankId: '', bankName: 'Ngân hàng của bạn', accountNo: '0000 0000 0000', accountName: 'TEN CHU TAI KHOAN' } : pay;
type Bill = { title: string; price: number; message: string; pack: boolean };
let bill: Bill;
/** Hình giống mã QR để xem bố cục, không quét được. */
function fake() {
  let r = 7, d = ''; const n = 25, eye = (x: number, y: number) => [[0, 0], [n - 7, 0], [0, n - 7]].some(([a, b]) => x >= a - 1 && x <= a + 7 && y >= b - 1 && y <= b + 7);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { r = (r * 16807) % 2147483647; if (r % 2 && !eye(x, y)) d += `M${x} ${y}h1v1h-1z`; }
  for (const [a, b] of [[0, 0], [n - 7, 0], [0, n - 7]]) d += `M${a} ${b}h7v7h-7zM${a + 1} ${b + 1}v5h5v-5zM${a + 2} ${b + 2}h3v3h-3z`;
  return new Safe(`<svg viewBox="-2 -2 29 29" role="img" aria-label="Mã QR mẫu"><path fill="#fff" d="M-2-2h29v29h-29z"/><path fill="#1f2937" d="${d}"/><g transform="rotate(-18 12.500 12.500)"><path fill="#b4232c" d="M-8 9h41v7h-41z"/><text x="12.500" y="14.300" text-anchor="middle" font-size="5" font-weight="700" fill="#fff" font-family="sans-serif">MẪU</text></g></svg>`);
}
const qrUrl = (kind: 'png' | 'svg') => `https://img.vietqr.io/image/${encodeURIComponent(to.bankId)}-${encodeURIComponent(to.accountNo)}-qr_only.${kind}?${new URLSearchParams({ amount: String(bill.price), addInfo: bill.message, accountName: to.accountName })}`;
const head = (title: string) => html`<header><h2 id="hop-ten">${title}</h2><button type="button" class="icon" data-do="close" aria-label="Đóng">${icons.close}</button></header>`;
const copyIcon = new Safe('<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="8.500" y="8.500" width="11.500" height="11.500" rx="2.500"/><path d="M15.500 5.500V5A1.500 1.500 0 0 0 14 3.500H5A1.500 1.500 0 0 0 3.500 5v9A1.500 1.500 0 0 0 5 15.500h.5"/></svg>');
const row = (name: string, value: string, copy = '') => html`<div><dt>${name}</dt><dd>${value}</dd>${copy && html`<button type="button" class="icon" data-do="copy" data-v="${copy}" aria-label="Sao chép ${name.toLowerCase()}">${copyIcon}</button>`}</div>`;
const views = {
  login: () => html`${head(bill.title)}<p class="sum">${vnd(bill.price)}</p>
    <p>Đăng nhập để bên mình biết gửi tài liệu về email nào.</p>
    <button type="button" class="google" data-do="login">${icons.google}Đăng nhập Google</button>
    <p class="mute">Link tải sẽ gửi tới email Google của bạn.</p>`,
  pay: () => html`${head(bill.title)}<p class="sum">${vnd(bill.price)}</p>
    <div class="qr">${demo ? fake() : html`<img src="${qrUrl('png')}" width="240" height="240" alt="Mã QR chuyển ${vnd(bill.price)}" referrerpolicy="no-referrer">`}</div>
    <button type="button" class="btn quiet" data-do="save">Lưu ảnh QR về máy</button>
    <p class="mute">Đang dùng điện thoại? Lưu ảnh rồi mở app ngân hàng, chọn quét mã từ ảnh.</p>
    <dl>${row('Ngân hàng', to.bankName)}${row('Số tài khoản', to.accountNo, to.accountNo)}${row('Chủ tài khoản', to.accountName)}${row('Nội dung', bill.message, bill.message)}</dl>
    ${bill.pack && html`<p class="mute">Giữ nguyên nội dung chuyển khoản, để bên mình tìm ra đơn của bạn.</p>`}
    <div class="foot"><button type="button" class="btn me" data-do="paid">${bill.pack ? 'Tôi đã chuyển khoản' : 'Xong rồi'}</button></div>`,
  done: () => html`${head(bill.pack ? 'Đã báo chuyển khoản' : 'Cảm ơn bạn nhiều!')}<div class="mark">${icons.check}</div>
    ${bill.pack ? html`<p>Bên mình kiểm tra thanh toán rồi gửi link tải tới <strong>email Google của bạn</strong> trong vòng 24 giờ.</p><p class="note">Không thấy thư? Xem mục Thư rác và Quảng cáo. Link tải dùng được 24 giờ, bạn nhớ lưu về máy.</p>` : html`<p>Ly cà phê này giúp web chạy tiếp và có thêm bài mới. Chúc bạn nói tiếng Anh ngày càng tự nhiên.</p>`}
    <button type="button" class="btn go" data-do="close">${bill.pack ? 'Đã hiểu' : 'Đóng'}</button>`,
};
function show(v: keyof typeof views) { body.innerHTML = String(views[v]()); box.scrollTop = 0; if (!box.open) box.showModal(); body.querySelector<HTMLElement>('header button')?.focus({ preventScroll: true }); }

async function save(b: HTMLButtonElement) {
  if (demo) { b.textContent = 'Bản mẫu chưa có mã thật'; return; }
  const old = b.textContent; b.disabled = true; b.textContent = 'Đang tạo ảnh…';
  try {
    // Link .png của VietQR chuyển hướng không cho trang khác đọc, nên lấy bản .svg rồi tự vẽ ra PNG.
    const r = await fetch(qrUrl('svg')); if (!r.ok) throw 0;
    const url = URL.createObjectURL(await r.blob()), img = new Image(); img.src = url; await img.decode();
    const c = document.createElement('canvas'); c.width = c.height = 900; const g = c.getContext('2d')!;
    g.fillStyle = '#fff'; g.fillRect(0, 0, 900, 900); g.drawImage(img, 40, 40, 820, 820); URL.revokeObjectURL(url);
    const png = await new Promise<Blob>((ok, no) => c.toBlob((x) => (x ? ok(x) : no(0)), 'image/png')), file = new File([png], 'voc-lang-eng-qr.png', { type: 'image/png' });
    // iPhone cất file tải về ở chỗ app ngân hàng không thấy, nên mở bảng chia sẻ để lưu vào Ảnh.
    if (/iPad|iPhone|iPod/.test(navigator.userAgent) && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] }).catch(() => {});
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(png); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
    b.textContent = old;
  } catch { b.textContent = 'Chưa lưu được, bạn chụp màn hình giúp mình'; } finally { b.disabled = false; }
}
async function copy(b: HTMLButtonElement) {
  const v = b.dataset.v!;
  try { await navigator.clipboard.writeText(v); }
  catch { const t = document.createElement('textarea'); t.value = v; b.after(t); t.select(); const ok = document.execCommand('copy'); t.remove(); if (!ok) return; }
  const old = b.innerHTML; b.innerHTML = String(icons.check); setTimeout(() => { b.innerHTML = old; }, 1500);
}
box.addEventListener('click', (e) => {
  if (e.target === box) { box.close(); return; }
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-do]');
  if (!b) return;
  const d = b.dataset.do;
  if (d === 'close') box.close(); else if (d === 'login') show('pay'); else if (d === 'paid') show('done'); else if (d === 'save') void save(b); else if (d === 'copy') void copy(b);
});
document.querySelectorAll<HTMLButtonElement>('[data-buy]').forEach((b) => { b.onclick = () => {
  const p = shop.find((x) => x.id === b.dataset.buy)!;
  bill = { title: `Gói ${p.name}`, price: p.price, message: `VLE ${p.code} K7M2QX`, pack: true }; show('login');
}; });

/* ---------- Mời cà phê ---------- */
const form = document.querySelector<HTMLFormElement>('.cafe form');
if (form) {
  const other = form.querySelector<HTMLElement>('.other')!, input = other.querySelector('input')!, error = other.querySelector('small')!;
  const digits = () => Number(input.value.replace(/\D/g, '').slice(0, 8));
  form.addEventListener('change', () => { const own = !(new FormData(form).get('muc')); if (other.hidden === own) { other.hidden = !own; if (own) input.focus(); } });
  input.addEventListener('input', () => { const n = digits(); input.value = n ? vnd(n).slice(0, -2) : ''; error.textContent = ''; });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const price = Number(new FormData(form).get('muc')) || digits();
    if (price < coffee.min) { error.textContent = `Từ ${vnd(coffee.min)} trở lên bạn nhé.`; input.focus(); return; }
    bill = { title: 'Mời tác giả cà phê', price, message: coffee.message, pack: false }; show('pay');
  });
}
