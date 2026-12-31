import { base } from '../site';
import { askLogout } from './ask';
import { html, icons, meButton, who, type Me } from './html';
import { choice, choose, type Choice } from './theme';
import { head, tool, type Bill } from './pay';

/** Nút tròn ở góc phải mọi trang, và tấm Tài khoản: người đang học, cài đặt, mời cà phê. Điện thoại trượt từ dưới lên, máy tính thả xuống dưới nút. */
type Cloud = typeof import('./cloud');
type Cafe = typeof import('./cafe');
let cloud: Cloud | null = null, cafe: Cafe | null = null, bill: Bill, at: 'home' | 'choose' | 'pay' | 'thanks' = 'home', busy = '', wrong = '';
const saved = (): Me | null => { try { return JSON.parse(localStorage.getItem('noi.user') ?? 'null'); } catch { return null; } };
const box = document.createElement('dialog');
box.className = 'ask sheet-pay sheet-me'; box.setAttribute('aria-labelledby', 'hop-ten'); box.innerHTML = '<div class="in"></div>';
document.body.append(box);
const body = box.firstElementChild as HTMLElement;

const STATE = { idle: 'Tiến độ được lưu vào tài khoản này.', busy: 'Đang lưu…', ok: 'Đã lưu tiến độ.', fail: 'Chưa lưu được lên mạng. Tiến độ vẫn còn trên máy này.' };
function person() {
  const u = cloud ? cloud.user() : saved();
  if (cloud && !cloud.enabled) return html`<p class="mute">Tiến độ chỉ lưu trên máy này. Xóa dữ liệu trình duyệt là mất.</p>`;
  if (u) return html`${who(u, STATE[cloud?.status ?? 'idle'])}${cloud?.status === 'fail' && html`<button type="button" class="btn go" data-do="sync">Thử lưu lại</button>`}`;
  return html`<p>Đăng nhập để giữ tiến độ và học tiếp trên máy khác. Hiện tiến độ chỉ có ở máy này.</p>
    ${cloud?.inAppBrowser ? html`<p class="note">Google không cho đăng nhập trong ứng dụng này. Bạn mở trang bằng Chrome hoặc Safari nhé.</p>` : html`<button type="button" class="google" data-do="login">${icons.google}<span>${busy || 'Tiếp tục với Google'}</span></button>`}`;
}
const THEMES: [Choice, string][] = [['light', 'Sáng'], ['dark', 'Tối'], ['auto', 'Theo máy']];
const home = () => html`${head('Tài khoản')}<div class="person">${person()}${wrong && html`<p role="alert">${wrong}</p>`}</div>
  <h3 id="kieu">Giao diện</h3><div class="seg" role="radiogroup" aria-labelledby="kieu">${THEMES.map(([v, name]) => html`<label><input type="radio" name="kieu" value="${v}"><span>${{ light: icons.sun, dark: icons.moon, auto: icons.device }[v]}${name}</span></label>`)}</div>
  <button type="button" class="treat" data-do="coffee"><span class="cup">${icons.cup}</span><span><strong>Mời tác giả tách cà phê</strong><small>Giúp web chạy tiếp và có thêm bài mới</small></span>${icons.down}</button>
  ${(cloud ? cloud.user() : saved()) && html`<button type="button" class="leave" data-do="logout">${icons.leave}<span>${busy || 'Đăng xuất'}</span></button>`}`;
function show(to: typeof at) {
  at = to; body.className = `in at-${to}`;
  body.innerHTML = String(to === 'home' ? home() : to === 'choose' ? cafe!.choose() : to === 'pay' ? cafe!.payment(bill) : cafe!.thanks());
  if (to === 'home') { const now = body.querySelector<HTMLInputElement>(`[name=kieu][value=${choice()}]`); if (now) now.checked = true; }
  if (to === 'choose') cafe!.wire(body, (price) => { bill = cafe!.bill(price); show('pay'); });
  box.scrollTop = 0;
}
/** Vẽ lại tờ đầu mà không cướp chỗ đang chọn của người dùng bàn phím. */
function again() {
  if (!box.open || at !== 'home') return;
  const f = document.activeElement as HTMLElement | null, key = f?.dataset.do ? `[data-do=${f.dataset.do}]` : f instanceof HTMLInputElement ? `[value=${f.value}]` : '';
  show('home'); if (key) body.querySelector<HTMLElement>(key)?.focus({ preventScroll: true });
}
/** Vẽ lại các nút tròn có sẵn trong trang. Nút trong phần luyện nói do main.ts vẽ. */
function paint() { document.querySelectorAll('.me-btn').forEach((b) => { b.outerHTML = String(meButton(saved())); }); }
const changed = () => { paint(); again(); dispatchEvent(new Event('noi:me')); };

async function open() {
  if (!box.showModal) { location.href = `${base}#tien-do`; return; } // iPhone dừng ở iOS 15.3 trở xuống
  wrong = ''; show('home'); box.showModal(); body.querySelector<HTMLElement>('header button')!.focus({ preventScroll: true });
  void import('./cafe').then((m) => { cafe = m; }, () => {});
  try { cloud = await import('./cloud'); } catch { return; }
  again();
  // Khách: tải sẵn phần đăng nhập, vì Safari chặn cửa sổ Google nếu bấm rồi mới tải.
  if (cloud.enabled) { if (!cloud.user()) cloud.prepare().catch(() => {}); else if (cloud.status !== 'ok') void cloud.sync(); }
}
async function login() {
  if (busy) return;
  busy = 'Đang đăng nhập…'; again();
  try { cloud ??= await import('./cloud'); await cloud.signIn(); }
  catch (e) { const c = (e as { code?: string }).code ?? ''; if (!/popup-closed|cancelled-popup|user-cancelled/.test(c)) wrong = c === 'auth/popup-blocked' ? 'Trình duyệt chặn cửa sổ đăng nhập. Bạn cho phép rồi bấm lại nhé.' : 'Chưa đăng nhập được. Bạn kiểm tra mạng rồi thử lại nhé.'; }
  busy = ''; changed();
}
async function logout() {
  if (busy || !(await askLogout('.sheet-me [data-do=logout]'))) return;
  busy = 'Đang lưu rồi đăng xuất…'; again(); let ok = false;
  try { cloud ??= await import('./cloud'); ok = await cloud.signOut(); } catch { /* báo ở dưới */ }
  if (!ok) wrong = 'Chưa lưu được tiến độ lên mạng nên chưa đăng xuất. Bạn thử lại khi có mạng nhé.';
  busy = ''; changed();
}
document.addEventListener('click', (e) => { if ((e.target as Element).closest('.me-btn')) void open(); });
box.addEventListener('change', (e) => { const t = e.target as HTMLInputElement; if (t.name === 'kieu') choose(t.value as Choice); });
box.addEventListener('click', async (e) => {
  if (e.target === box) { box.close(); return; }
  const b = (e.target as Element).closest<HTMLButtonElement>('[data-do]'), d = b?.dataset.do;
  if (!b || !d) return;
  wrong = '';
  if (d === 'close') box.close(); else if (d === 'login') void login(); else if (d === 'logout') void logout(); else if (d === 'sync') void cloud?.sync();
  else if (d === 'coffee') { try { cafe ??= await import('./cafe'); show('choose'); } catch { wrong = 'Chưa mở được. Bạn kiểm tra mạng rồi thử lại nhé.'; again(); } }
  else if (d === 'back') show(at === 'pay' ? 'choose' : 'home'); else if (d === 'thanks') show('thanks'); else tool(b, bill);
  if (box.open && !box.contains(document.activeElement)) body.querySelector<HTMLElement>('header button')?.focus({ preventScroll: true });
});
box.addEventListener('close', () => { if (document.activeElement === document.body) [...document.querySelectorAll<HTMLElement>('.me-btn')].find((x) => x.offsetParent)?.focus({ preventScroll: true }); });
addEventListener('noi:sync', again);
addEventListener('storage', (e) => { if (e.key === 'noi.user' || e.key === null) paint(); if (e.key === 'noi.user' || e.key === 'noi.theme' || e.key === null) again(); });
addEventListener('popstate', () => box.close()); // nút Back của máy: đóng tấm này rồi mới tới trang
paint();
