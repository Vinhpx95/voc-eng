// Ô tra từ: chạm vào từ gạch chấm thì hiện nghĩa, cách đọc, ví dụ. Chỉ có một ô, nằm ngoài #app,
// dùng chung cho trang luyện nói và trang đọc. Điện thoại: tấm trượt lên từ đáy. Từ 900px: thẻ nhỏ cạnh từ.
import { wordSays, type Say } from '../lib/clip';
import { hush, ready, speak } from '../lib/speech';
import type { LessonWord } from '../lib/words';
import { html, icons, stress } from './html';

interface Options {
  /** Mục từ theo khóa ghi ở data-w. */
  word(key: string): LessonWord | undefined;
  /** Đường dẫn tới bài khác có cùng từ. */
  href(lesson: string): string;
  /** Chạy ngay trước khi mở: dừng câu đang đọc. Trả về false thì mở mà không đọc từ. */
  before?(): boolean | void;
}
let opt: Options;
let word: LessonWord;
let shown = false;
let shut = 0;                // lúc ô vừa đóng
let at = '';                 // id của từ đang mở
let hand = false;            // thao tác gần nhất là chạm hoặc bấm chuột, không phải phím Tab
let outside = false;         // lần chạm này bắt đầu ở ngoài ô đang mở
let tap: { x: number; y: number } | null = null; // điểm chạm thật, trước khi trình duyệt chỉnh
let back: { from: number; to: number } | null = null; // chỗ cuộn trước khi đẩy câu lên
let tidy = 0;

const GAP = 4, EDGE = 12, SENTENCE = '.bub,.en,h3';
const ENOUGH = 330; // đủ thấy từ, phiên âm, nghĩa và ví dụ đầu
const wide = matchMedia('(min-width:900px)'), calm = matchMedia('(prefers-reduced-motion:reduce)');
const pop = document.createElement('div');
pop.className = 'dict'; pop.popover = 'auto'; pop.tabIndex = -1;
pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-labelledby', 'tra-tu');
if (!pop.showPopover) { // iPhone dừng ở iOS 16 trở xuống chưa có popover: tự hiện, tự ẩn, còn lại chạy như nhau
  pop.classList.add('old');
  pop.showPopover = () => pop.classList.add('open');
  pop.hidePopover = () => { pop.dispatchEvent(Object.assign(new Event('beforetoggle'), { newState: 'closed' })); pop.classList.remove('open'); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
}

/** Vừa chạm hoặc bấm chuột: nút vừa bấm vẫn giữ tiêu điểm, nhưng phím gõ sau đó là dành cho bài học. */
export const byHand = () => hand;
export const isOpen = () => shown;
export const close = () => { if (shown) pop.hidePopover(); };
const target = () => document.getElementById(at);

const ear = (n: number, en: string) => html`<button type="button" class="ear" data-d="ex" data-v="${n}" aria-label="Nghe: ${en}">${icons.sound}</button>`;
const entry = (w: LessonWord) => html`<header><h2 id="tra-tu" class="en" lang="en">${stress(w.say)}</h2><button type="button" class="icon" data-d="close" aria-label="Đóng">${icons.close}</button></header>
<div class="in"><div class="how"><p><span class="ipa">${w.ipa}</span> <span>${w.pos}</span></p><span class="voice"><button type="button" data-d="say">${icons.sound}Nghe</button><button type="button" data-d="slow">${icons.slow}Chậm</button></span></div>
<p class="mean">${w.vi}</p><p class="note" role="status" hidden>Máy này chưa phát được giọng đọc. Hãy mở trang bằng Chrome hoặc Safari.</p>
<h3>Ví dụ</h3><ul>${w.ex.map(([en, vi], i) => html`<li>${ear(i, en)}<div><p lang="en">${en}</p><p class="mute">${vi}</p></div></li>`)}</ul>
<h3>Hay đi cùng</h3><ul class="with" lang="en">${w.with.map((x) => html`<li>${x}</li>`)}</ul>
${w.note && html`<div class="tip"><p><b>Lưu ý:</b> ${w.note}</p></div>`}
${w.more?.length && html`<p class="more-in">Gặp lại trong bài: ${w.more.map((l, i) => html`${i > 0 && ', '}${opt.href(l.id) ? html`<a href="${opt.href(l.id)}">${l.name}</a>` : l.name}`)}</p>`}</div>`;

/** Đọc một câu trong ô, nút đang đọc sáng lên. Không có giọng đọc thì báo ngay trong ô. */
async function read(say: Say, from?: HTMLElement) {
  pop.querySelector('.now')?.classList.remove('now');
  from?.classList.add('now');
  try { await speak([say]); }
  catch { if (from) pop.querySelector<HTMLElement>('.note')!.hidden = false; }
  from?.classList.remove('now');
}

function open(el: HTMLElement) {
  const w = opt.word(el.dataset.w!);
  if (!w) return;
  clearTimeout(tidy);
  at = el.id; word = w;
  const loud = opt.before?.() !== false; // có thể vẽ lại trang, từ đây trở đi tìm từ theo id
  pop.innerHTML = String(entry(w));
  // Chạm thẳng sang từ khác thì ô đổi nội dung tại chỗ, không trượt lên lại từ đầu.
  pop.classList.toggle('swap', shown || performance.now() - shut < 400);
  if (!shown) { pop.showPopover(); shown = true; }
  place();
  pop.focus({ preventScroll: true });
  if (loud) void read(w);
  void ready(wordSays(w));
}

/** Đặt ô đúng chỗ và tô từ đang tra. Gọi lại khi cuộn, đổi cỡ màn, hoặc sau khi trang vẽ lại. */
function place() {
  document.querySelectorAll('[data-w].on').forEach((x) => x.classList.remove('on'));
  const el = target();
  if (!el) return close();
  el.classList.add('on');
  pop.removeAttribute('style');
  if (wide.matches) beside(el); else above(el);
}
/** Máy tính: đặt thẻ dưới, trên, hoặc cạnh câu, chỗ nào đủ cho cả thẻ mà vẫn đọc được câu. Không đâu đủ thì chọn phía rộng hơn, thẻ tự cuộn. */
function beside(el: HTMLElement) {
  const rows = el.getClientRects(), first = rows[0], last = rows[rows.length - 1];
  if (!first) return close();
  const view = area().box === document.documentElement ? { top: 0, bottom: innerHeight } : area().box.getBoundingClientRect();
  if (last.bottom < view.top || first.top > view.bottom) return close(); // từ đã cuộn khỏi màn
  const word = { top: first.top, bottom: last.bottom }, s = el.closest(SENTENCE)?.getBoundingClientRect() ?? el.getBoundingClientRect();
  const w = pop.offsetWidth, h = pop.offsetHeight, W = document.documentElement.clientWidth, H = innerHeight;
  const keep = (v: number, size: number, all: number) => Math.max(EDGE, Math.min(v, all - size - EDGE));
  const under = (r: DOMRect) => keep(r.left + r.width / 2 - w / 2, w, W), level = keep((word.top + word.bottom - h) / 2, h, H);
  const below = (r: { bottom: number }) => H - r.bottom - GAP - EDGE, over = (r: { top: number }) => r.top - GAP - EDGE;
  let [x, y, tall] = below(s) >= h ? [under(last), s.bottom + GAP, h] : over(s) >= h ? [under(first), s.top - GAP - h, h]
    : W - s.right - GAP - EDGE >= w ? [s.right + GAP, level, h] : s.left - GAP - EDGE >= w ? [s.left - GAP - w, level, h] : [0, 0, 0];
  if (!tall) {
    const down = below(word) >= over(word), r = (down ? below(s) : over(s)) >= ENOUGH ? s : word;
    tall = Math.min(h, down ? below(r) : over(r));
    [x, y] = down ? [under(last), r.bottom + GAP] : [under(first), r.top - GAP - tall];
  }
  Object.assign(pop.style, { left: `${x}px`, top: `${y}px`, maxHeight: `${tall}px` });
}
/** Phần cuộn được: thân màn học, hoặc cả trang. Trang vẽ lại thì phần tử này là phần tử mới. */
function area() {
  const body = document.querySelector<HTMLElement>('.playing .body');
  return body ? { box: body, pad: body, top: body.getBoundingClientRect().top } : { box: document.documentElement, pad: document.body, top: 0 };
}
/** Điện thoại: nếu tấm che mất câu vừa chạm thì cuộn câu đó lên trên tấm. */
function above(el: HTMLElement) {
  const { box, pad, top } = area(), limit = innerHeight - pop.offsetHeight - EDGE;
  if (back && Math.abs(box.scrollTop - back.to) >= 4) back = null; // người học đã tự cuộn sang chỗ khác
  const s = (el.closest(SENTENCE) ?? el).getBoundingClientRect(), w = el.getBoundingClientRect();
  // Câu quá dài thì ưu tiên giữ chính từ đó trong tầm mắt.
  const by = Math.min(s.bottom - limit, w.top - top - EDGE);
  if (by <= 0) return;
  const from = box.scrollTop, room = () => box.scrollHeight - box.clientHeight - from;
  // Cuối trang không còn chỗ cuộn thì đệm thêm. Trang ngắn hơn màn hình phải đệm hai lần mới đủ.
  for (let i = 0; i < 2 && room() < by; i++) pad.style.paddingBottom = `${parseFloat(getComputedStyle(pad).paddingBottom) + Math.ceil(by - room())}px`;
  back = { from: back?.from ?? from, to: from + by };
  box.scrollTo({ top: back.to, behavior: calm.matches ? 'auto' : 'smooth' });
}
/** Đóng rồi thì trả trang về chỗ cũ, trừ khi người học đã tự cuộn đi. */
function settle() {
  const { box, pad } = area();
  if (back && Math.abs(box.scrollTop - back.to) < 4) box.scrollTo({ top: back.from, behavior: calm.matches ? 'auto' : 'smooth' });
  back = null;
  tidy = window.setTimeout(() => { pad.style.paddingBottom = ''; }, 350);
}

pop.addEventListener('beforetoggle', (e) => {
  if ((e as ToggleEvent).newState !== 'closed') return;
  shown = false; shut = performance.now();
  hush();
  const el = target();
  el?.classList.remove('on');
  // Dùng chuột thì phím cách để dành cho việc lật thẻ, nên từ chỉ giữ chỗ chứ không hiện viền chọn.
  if (hand) { el?.classList.add('soft'); el?.addEventListener('blur', () => el.classList.remove('soft'), { once: true }); }
  el?.focus({ preventScroll: true });
  // Chạm thẳng sang từ khác thì ô mở lại ngay, khỏi cuộn về rồi cuộn lên.
  clearTimeout(tidy); tidy = window.setTimeout(settle, 120);
});
pop.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-d]');
  if (b?.dataset.d === 'close') close();
  else if (b?.dataset.d === 'ex') void read({ ...word, en: word.ex[+b.dataset.v!][0] }, b);
  else if (b) void read({ ...word, slow: b.dataset.d === 'slow' }, b);
});

/** Gọi sau mỗi lần vẽ lại: phần tử của từ đang tra đã được thay. */
export const redrawn = () => { if (isOpen()) place(); };

/** Từ mà người học định chạm. Dòng chữ chỉ cao 27px, vùng chạm của từ thì cao hơn nên chồng sang dòng bên, và điện thoại
 *  hay tự kéo lần chạm sang nút ở gần. Vì vậy xét lại theo điểm chạm thật: chỉ nhận từ trên dòng chữ gần ngón tay nhất. */
function aim(e: MouseEvent): HTMLElement | null {
  const el = (e.target as Element).closest<HTMLElement>('[data-w]'), p = tap, block = el?.closest('p,h3');
  tap = null;
  if (!el || !p || !block) return el; // thẻ từ là nút thường; bàn phím và trình đọc màn hình không có điểm chạm
  const box = block.getBoundingClientRect(), half = parseFloat(getComputedStyle(el).lineHeight) / 2;
  const hit = (w: HTMLElement) => [...w.getClientRects()].some((r) => {
    const mid = (r.top + r.bottom) / 2, up = mid - half, down = mid + half;
    // Dòng đầu và dòng cuối không có dòng khác liền kề nên được rộng thêm.
    return p.x > r.left - 8 && p.x < r.right + 8 && p.y > (up < box.top + 4 ? up - 10 : up) && p.y < (down > box.bottom - 4 ? down + 10 : down);
  });
  return hit(el) ? el : [...block.querySelectorAll<HTMLElement>('.w')].find(hit) ?? null;
}

export function setup(o: Options) {
  opt = o;
  document.body.append(pop);
  document.addEventListener('pointerdown', (e) => { hand = true; tap = { x: e.clientX, y: e.clientY }; outside = isOpen() && !pop.contains(e.target as Node); }, true);
  document.addEventListener('pointercancel', () => { tap = null; outside = false; }, true);
  // Trình duyệt tự đóng khi chạm ra ngoài; iPhone đời cũ thì không, nên đóng thêm ở đây.
  document.addEventListener('pointerup', (e) => { if (outside && !pop.contains(e.target as Node)) close(); }, true);
  document.addEventListener('mousedown', (e) => { if (outside) e.preventDefault(); }, true);
  document.addEventListener('click', (e) => {
    const el = aim(e), out = outside;
    outside = false;
    if (!el && !out) return;
    // Lần chạm chỉ để đóng ô thì không được bấm trúng thứ nằm dưới. Chạm lại đúng từ đó cũng là đóng.
    e.preventDefault(); e.stopPropagation();
    if (el && !(out && el.id === at)) open(el);
  }, true);
  document.addEventListener('keydown', (e) => {
    outside = false;
    if (e.key === 'Tab') hand = false;
    const el = (e.target as Element).closest?.<HTMLElement>('span[data-w]');
    if (!el || hand || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault(); e.stopPropagation();
    if (!e.repeat) open(el);
  }, true);
  const follow = (e: Event) => { if (isOpen() && wide.matches && !pop.contains(e.target as Node)) place(); };
  document.addEventListener('scroll', follow, { capture: true, passive: true });
  addEventListener('resize', () => { if (isOpen()) place(); });
}
