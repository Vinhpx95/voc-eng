import { pay, sample, vnd } from '../lib/shop';
import { html, icons, Safe } from './html';

/** Phần chuyển khoản, dùng chung cho mua gói và mời cà phê: mã QR, số tài khoản, lưu ảnh, sao chép. */
export type Bill = { title: string; price: number; message: string };
/** Đầu tấm trượt. back: có nút quay lại bước trước. */
export const head = (title: string, back = false) => html`<header>${back && html`<button type="button" class="icon prev" data-do="back" aria-label="Quay lại">${icons.down}</button>`}<h2 id="hop-ten">${title}</h2><button type="button" class="icon" data-do="close" aria-label="Đóng">${icons.close}</button></header>`;
/** Hình giống mã QR để xem bố cục, không quét được. */
function fake() {
  let r = 7, d = ''; const n = 25, eye = (x: number, y: number) => [[0, 0], [n - 7, 0], [0, n - 7]].some(([a, b]) => x >= a - 1 && x <= a + 7 && y >= b - 1 && y <= b + 7);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { r = (r * 16807) % 2147483647; if (r % 2 && !eye(x, y)) d += `M${x} ${y}h1v1h-1z`; }
  for (const [a, b] of [[0, 0], [n - 7, 0], [0, n - 7]]) d += `M${a} ${b}h7v7h-7zM${a + 1} ${b + 1}v5h5v-5zM${a + 2} ${b + 2}h3v3h-3z`;
  return new Safe(`<svg viewBox="-2 -2 29 29" role="img" aria-label="Mã QR mẫu"><path fill="#fff" d="M-2-2h29v29h-29z"/><path fill="#1f2937" d="${d}"/><g transform="rotate(-18 12.500 12.500)"><path fill="#b4232c" d="M-8 9h41v7h-41z"/><text x="12.500" y="14.300" text-anchor="middle" font-size="5" font-weight="700" fill="#fff" font-family="sans-serif">MẪU</text></g></svg>`);
}
const qrUrl = (kind: 'png' | 'svg', bill: Bill) => `https://img.vietqr.io/image/${encodeURIComponent(pay.bankId)}-${encodeURIComponent(pay.accountNo)}-qr_only.${kind}?${new URLSearchParams({ amount: String(bill.price), addInfo: bill.message, accountName: pay.accountName })}`;
const copyIcon = new Safe('<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="8.500" y="8.500" width="11.500" height="11.500" rx="2.500"/><path d="M15.500 5.500V5A1.500 1.500 0 0 0 14 3.500H5A1.500 1.500 0 0 0 3.500 5v9A1.500 1.500 0 0 0 5 15.500h.5"/></svg>');
const row = (name: string, value: string, copy = '') => html`<div><dt>${name}</dt><dd>${value}</dd>${copy && html`<button type="button" class="icon" data-do="copy" data-v="${copy}" aria-label="Sao chép ${name.toLowerCase()}">${copyIcon}</button>`}</div>`;
export const transfer = (bill: Bill) => html`${sample && html`<p class="note"><strong>Đây là thông tin mẫu.</strong> Trang chưa nhận tiền, bạn đừng chuyển khoản nhé.</p>`}
    <div class="qr">${sample ? fake() : html`<img src="${qrUrl('png', bill)}" width="240" height="240" alt="Mã QR chuyển ${vnd(bill.price)}" referrerpolicy="no-referrer">`}</div>
    <button type="button" class="btn quiet" data-do="save">Lưu ảnh QR về máy</button>
    <p class="mute">Đang dùng điện thoại? Lưu ảnh rồi mở app ngân hàng, chọn quét mã từ ảnh.</p>
    <dl>${row('Ngân hàng', pay.bankName)}${row('Số tài khoản', pay.accountNo, sample ? '' : pay.accountNo)}${row('Chủ tài khoản', pay.accountName)}${row('Nội dung', bill.message, bill.message)}</dl>`;
async function save(b: HTMLButtonElement, bill: Bill) {
  if (sample) { b.textContent = 'Mã mẫu, chưa lưu được'; return; }
  const old = b.textContent; b.disabled = true; b.textContent = 'Đang tạo ảnh…';
  try {
    // Link .png của VietQR chuyển hướng không cho trang khác đọc, nên lấy bản .svg rồi tự vẽ ra PNG.
    const r = await fetch(qrUrl('svg', bill)); if (!r.ok) throw 0;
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
/** Các nút có sẵn trong phần chuyển khoản. */
export function tool(b: HTMLButtonElement, bill: Bill) { if (b.dataset.do === 'save') void save(b, bill); else if (b.dataset.do === 'copy') void copy(b); }
