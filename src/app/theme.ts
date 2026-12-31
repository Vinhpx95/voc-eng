// Kiểu sáng tối. Chưa chọn thì web theo máy. Chọn ở tấm Tài khoản (me.ts), nhớ trên máy này.
// Kiểu đã được đặt từ trước khi trang hiện ra, bởi đoạn script trong _Page.astro. File này lo các thay đổi về sau.
export type Choice = 'light' | 'dark' | 'auto';
const KEY = 'noi.theme', root = document.documentElement, night = matchMedia('(prefers-color-scheme:dark)');
const read = (): 'light' | 'dark' | null => { try { const v = localStorage.getItem(KEY); return v === 'light' || v === 'dark' ? v : null; } catch { return null; } };
let own: 'light' | 'dark' | null = read();
const apply = () => { root.dataset.theme = own ?? (night.matches ? 'dark' : 'light'); };
const again = () => { own = read(); apply(); };
export const choice = (): Choice => own ?? 'auto';
export function choose(v: Choice) {
  own = v === 'auto' ? null : v;
  try { own ? localStorage.setItem(KEY, own) : localStorage.removeItem(KEY); } catch { /* trình duyệt chặn lưu thì chỉ đổi cho lần này */ }
  apply();
}
night.addEventListener('change', apply);
addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) again(); }); // tab khác vừa đổi
addEventListener('pageshow', (e) => { if (e.persisted) again(); });                    // bấm Quay lại, trình duyệt dựng lại trang cũ
