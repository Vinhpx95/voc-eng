/** Mẫu HTML nhỏ: mọi giá trị chèn vào đều được thoát ký tự, trừ kết quả của html``. */
export class Safe { constructor(readonly s: string) {} toString() { return this.s; } }
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const show = (v: unknown): string =>
  v === null || v === undefined || v === false ? '' : v instanceof Safe ? v.s : Array.isArray(v) ? v.map(show).join('') : esc(String(v));
export const html = (parts: TemplateStringsArray, ...vals: unknown[]) => new Safe(parts.reduce((a, p, i) => a + p + (i < vals.length ? show(vals[i]) : ''), ''));
/** *...* thành gạch chân chỗ cần nhấn. */
export const stress = (s: string) => new Safe(esc(s).replace(/\*(.+?)\*/g, '<u>$1</u>'));

const icon = (d: string) => new Safe(`<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`);
export const icons = {
  close: icon('<path d="M6 6l12 12M18 6L6 18"/>'),
  undo: icon('<path d="M8.500 4.500L4 9l4.500 4.500"/><path d="M4 9h10.500a5.500 5.500 0 0 1 0 11H11"/>'),
  // Làm lại từ đầu: mũi tên vòng tròn, khác mũi tên quay lại một câu ở trên.
  reset: icon('<path d="M4 4.500V9h4.500"/><path d="M4.600 9A8 8 0 1 1 4.400 14.500"/>'),
  sound: icon('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>'),
  slow: icon('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.500 2M9 2.500h6"/>'),
  mic: icon('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>'),
  stop: icon('<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/>'),
  check: icon('<path d="M5 12.500l4.500 4.500L19 7.500"/>'),
  down: icon('<path d="M6 9.500l6 6 6-6"/>'),
  lock: icon('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  today: icon('<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>'),
  list: icon('<path d="M4 5h12a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3H9l-5 4z"/>'),
  book: icon('<path d="M12 6.500C10 5 7 4.500 3.500 4.500v13.500c3.500 0 6.500.5 8.500 2 2-1.500 5-2 8.500-2V4.500C17 4.500 14 5 12 6.500zM12 6.500V20"/>'),
  google: new Safe('<svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>'),
  // Dịch: chữ A tiếng Anh sang chữ ă tiếng Việt. Biểu tượng dịch thường gặp có chữ Hán nên không dùng.
  vi: icon('<path d="M11 12.500L6.600 2.500 2.200 12.500M3.700 9.200h5.800"/><circle cx="16.900" cy="18.200" r="3.100"/><path d="M20 15.100v6.200M14.700 11.600q2.200 2.200 4.400 0"/>'),
  chart: icon('<path d="M5 20v-7M12 20V5M19 20v-10"/>'),
  sun: icon('<circle cx="12" cy="12" r="4"/><path d="M12 3v1.500M12 19.500V21M3 12h1.500M19.500 12H21M5.600 5.600l1.100 1.100M17.300 17.300l1.100 1.100M5.600 18.400l1.100-1.100M17.300 6.700l1.100-1.100"/>'),
  moon: icon('<path d="M20 14.200A8.500 8.500 0 0 1 9.800 4a8.500 8.500 0 1 0 10.200 10.200z"/>'),
  person: icon('<circle cx="12" cy="8.500" r="4"/><path d="M4.500 20a7.500 7.500 0 0 1 15 0"/>'),
  device: icon('<rect x="6.500" y="2.500" width="11" height="19" rx="2.500"/><path d="M10.500 18.500h3"/>'),
  cup: icon('<path d="M4 9.500h13V15a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 11h1.500a2.500 2.500 0 0 1 0 5H17M8 3.500v2.500M12.500 3.500v2.500"/>'),
  leave: icon('<path d="M14 4H6.500A1.500 1.500 0 0 0 5 5.500v13A1.500 1.500 0 0 0 6.500 20H14M10 12h10M16.500 8.500L20 12l-3.500 3.500"/>'),
};
/** Người đang đăng nhập, xem cloud.ts. */
export type Me = { email: string; name?: string; photo?: string };
/** Ảnh đại diện Google. Không có ảnh hoặc không tải được thì hiện chữ cái đầu của tên. */
export function avatar({ name, email, photo }: Me) {
  const [first = '?'] = name || email, letter = first.toUpperCase();
  return html`<span class="avatar" aria-hidden="true">${photo ? html`<img src="${photo}" alt="" decoding="sync" referrerpolicy="no-referrer" data-letter="${letter}" onerror="this.replaceWith(this.dataset.letter)">` : letter}</span>`;
}
/** Ảnh, tên, email và một dòng về tình trạng lưu. */
export function who(u: Me, state: string) {
  const mail = u.email.split('@').map((x, i) => html`${i > 0 && html`<wbr>@`}${x}`); // email dài thì xuống dòng ngay trước dấu @
  return html`<div class="who">${avatar(u)}<p>${u.name ? html`<strong>${u.name}</strong><small>${mail}</small>` : html`<strong>${mail}</strong>`}<small class="mute">${state}</small></p></div>`;
}
/** Nút mở tấm Tài khoản, ở góc phải mọi trang. Phần bấm ở me.ts. */
export const meButton = (u: Me | null = null) => html`<button type="button" class="me-btn" aria-haspopup="dialog" aria-label="Tài khoản và cài đặt" title="Tài khoản và cài đặt">${u ? avatar(u) : html`<span class="avatar">${icons.person}</span>`}</button>`;
