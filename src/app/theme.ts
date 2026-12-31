// Nút sáng tối. Chưa chạm thì web theo máy. Chạm thì đổi và nhớ trên máy này; đổi về đúng kiểu máy đang dùng thì web lại theo máy.
// Kiểu đã được đặt từ trước khi trang hiện ra, bởi đoạn script trong _Page.astro. File này lo phần bấm và các thay đổi về sau.
type Theme = 'light' | 'dark';
const KEY = 'noi.theme', root = document.documentElement, night = matchMedia('(prefers-color-scheme:dark)');
const device = (): Theme => (night.matches ? 'dark' : 'light');
const read = () => { try { return localStorage.getItem(KEY) as Theme | null; } catch { return null; } };
let own = read();
const apply = () => { root.dataset.theme = own ?? device(); };
const again = () => { own = read(); apply(); };

document.addEventListener('click', (e) => {
  if (!(e.target as Element).closest('.theme')) return;
  const next: Theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  own = next === device() ? null : next;
  try { own ? localStorage.setItem(KEY, own) : localStorage.removeItem(KEY); } catch { /* trình duyệt chặn lưu thì chỉ đổi cho lần này */ }
  apply();
});
night.addEventListener('change', apply);
addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) again(); }); // tab khác vừa đổi
addEventListener('pageshow', (e) => { if (e.persisted) again(); });                    // bấm Quay lại, trình duyệt dựng lại trang cũ
