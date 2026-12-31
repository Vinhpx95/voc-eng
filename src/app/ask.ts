import { html, icons, Safe } from './html';

/** Hộp hỏi lại trước việc khó quay lại. Nằm ngoài phần trang tự vẽ, để trang vẽ lại không làm mất hộp. */
interface Question { icon: Safe; name: string; why: string; no: string; yes: string; calm?: boolean; back: string }
const box = document.createElement('dialog');
box.className = 'ask';
box.setAttribute('aria-labelledby', 'hoi-ten'); box.setAttribute('aria-describedby', 'hoi-ro');
document.body.append(box);
let answer = (_: boolean) => {}, back = '';

/** Đúng khi người dùng bấm nút đồng ý. Chạm ra ngoài, Esc, Back hay sang trang khác đều là thôi. `back`: nút nhận lại tiêu điểm. */
export function ask(q: Question): Promise<boolean> {
  if (!box.showModal) return Promise.resolve(confirm(`${q.name} ${q.why}`)); // iPhone dừng ở iOS 15.3 trở xuống
  box.innerHTML = String(html`<div class="in"><span class="mark ${q.calm && 'calm'}">${q.icon}</span><h2 id="hoi-ten">${q.name}</h2><p id="hoi-ro">${q.why}</p>
  <div class="pair"><button type="button" class="btn quiet" data-q="no" autofocus>${q.no}</button><button type="button" class="btn ${q.calm ? 'go' : 'no'}" data-q="yes">${q.yes}</button></div></div>`);
  back = q.back; box.showModal();
  return new Promise((done) => { answer = done; });
}
export const stopAsk = () => { if (box.open) box.close(); };
export const askLogout = (from: string) => ask({ icon: icons.leave, calm: true, name: 'Đăng xuất?', why: 'Tiến độ được lưu vào tài khoản trước khi thoát. Lần sau đăng nhập lại là học tiếp.', no: 'Ở lại', yes: 'Đăng xuất', back: from });

box.addEventListener('click', (e) => {
  const q = (e.target as Element).closest<HTMLElement>('[data-q]')?.dataset.q;
  if (!q && e.target !== box) return; // chạm ra ngoài hộp cũng là thôi
  if (q === 'yes') answer(true);
  box.close();
});
// Trang có thể đã vẽ lại trong lúc hỏi, nên tự đưa tiêu điểm về nút.
box.addEventListener('close', () => { answer(false); document.querySelector<HTMLElement>(back)?.focus({ preventScroll: true }); });
addEventListener('popstate', stopAsk);
