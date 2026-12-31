import tra from '../../linh-vat/svg/tra.svg?raw';
import { coffee, sample, vnd } from '../lib/shop';
import { site } from '../site';
import { html, icons, Safe } from './html';
import { head, transfer, type Bill } from './pay';

/** Mời tác giả tách cà phê: chọn mức, chuyển khoản, cảm ơn. Nằm trong tấm Tài khoản (me.ts). */
export const bill = (price: number): Bill => ({ title: 'Mời cà phê', price, message: coffee.message });
const guy = new Safe(tra.replace('<svg ', '<svg aria-hidden="true" '));
export const choose = () => html`${head('Mời tách cà phê', true)}<div class="guy">${guy}</div>
  <p>${site.name} miễn phí, không quảng cáo. Nếu trang giúp bạn nói thêm được vài câu, mời tác giả một tách nhé.</p>
  <form><fieldset><legend class="sr">Chọn mức mời</legend>${coffee.tiers.map((t, i) => html`<label><input type="radio" name="muc" value="${t.price}" ${new Safe(i === 1 ? 'checked' : '')}><span><strong>${vnd(t.price)}</strong>${t.name}</span></label>`)}
    <label><input type="radio" name="muc" value=""><span><strong>Số khác</strong>Tùy bạn</span></label></fieldset>
    <label class="other" hidden>Số tiền bạn muốn mời<span><input type="text" inputmode="numeric" autocomplete="off" placeholder="100.000">đ</span><small role="alert"></small></label>
    <button class="btn me">Mời cà phê</button></form>`;
export const payment = (b: Bill) => html`${head(b.title, true)}<p class="sum">${vnd(b.price)}</p>${transfer(b)}
  <div class="foot"><button type="button" class="btn me" data-do="${sample ? 'close' : 'thanks'}">${sample ? 'Đóng' : 'Xong rồi'}</button></div>`;
export const thanks = () => html`${head('Cảm ơn bạn nhiều!')}<div class="mark">${icons.check}</div><p>Tách cà phê này giúp web chạy tiếp và có thêm bài mới. Chúc bạn nói tiếng Anh ngày càng tự nhiên.</p><button type="button" class="btn go" data-do="close">Đóng</button>`;

const digits = (i: HTMLInputElement) => Number(i.value.replace(/\D/g, '').slice(0, 8));
/** Gắn phần chọn mức cho tờ vừa vẽ. ok: gọi khi đã chọn được số tiền. */
export function wire(root: HTMLElement, ok: (price: number) => void) {
  const form = root.querySelector('form')!, other = form.querySelector<HTMLElement>('.other')!, input = other.querySelector('input')!, error = other.querySelector('small')!;
  form.onchange = () => { const own = !new FormData(form).get('muc'); if (other.hidden === own) { other.hidden = !own; if (own) input.focus(); } };
  input.oninput = () => { const n = digits(input); input.value = n ? vnd(n).slice(0, -2) : ''; error.textContent = ''; };
  form.onsubmit = (e) => {
    e.preventDefault();
    const price = Number(new FormData(form).get('muc')) || digits(input);
    if (price < coffee.min) { error.textContent = `Từ ${vnd(coffee.min)} trở lên bạn nhé.`; input.focus(); } else ok(price);
  };
}
