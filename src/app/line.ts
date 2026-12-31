// Một câu tiếng Anh có từ tra được, và một câu thoại. Chỉ dựng HTML, không đụng tới trang,
// nên trang luyện nói (vẽ trong trình duyệt) và trang đọc (vẽ lúc dựng web) dùng chung.
import { plain } from '../lib/clip';
import { norm, split, type LessonWord } from '../lib/words';
import { html, icons, Safe } from './html';

/** Từ điển của một bài. Mỗi mục có khóa "<id bài>.<số thứ tự>", ghi ở data-w. */
export interface Dict { id: string; words: LessonWord[] }
const none: Dict = { id: '', words: [] };

// Từ nằm giữa câu và phải xuống dòng được, nên là span chứ không là button.
export const BUTTON = 'role="button" tabindex="0" aria-haspopup="dialog"';
const live = new Safe(BUTTON), hidden = new Safe('hidden');

interface Look {
  /** Gạch chân chỗ nhấn. Khi đó từ tra được không gạch chấm nữa, một câu chỉ có một kiểu gạch. */
  stress?: boolean;
  /** Trang tĩnh: chưa có JavaScript thì từ chỉ là chữ thường. */
  still?: boolean;
}
/** at: tên riêng của câu trên trang, để tìm lại đúng từ vừa chạm sau khi vẽ lại. */
export function sentence(en: string, dict: Dict, at: string, { stress, still }: Look = {}) {
  return split(en, dict.words).map((p) => {
    const text = p.parts.map((x) => (x.hit && stress ? html`<u>${x.text}</u>` : x.text));
    return p.w === undefined ? text : html`<span class="w" id="${at}-${p.at}" data-w="${dict.id}.${p.w}" ${!still && live}>${text}</span>`;
  });
}

interface Row extends Look { id: string | number; me: boolean; en: string; vi: string; open: boolean; now?: boolean; who?: string; /** Chỉ trang tĩnh cần ghi giọng lên thẻ, để read.ts biết mà đọc. */ by?: string; clip?: boolean }
/** Câu thoại: loa bên trái, câu ở giữa, biểu tượng xem bản dịch bên phải, luôn ở cùng một chỗ. */
export function line(r: Row, dict = none) {
  const en = plain(r.en);
  // Nút Dịch nằm đầu dòng chữ và trôi sang phải, để câu dài chảy xuống dưới nút thay vì bị ép vào cột hẹp.
  return html`<div class="bub ${r.me ? 'b' : 'a'}${r.now && ' now'}" data-a="line" data-v="${r.id}"${r.by && html` data-by="${r.by}"`}${r.clip && ' data-clip'}>${r.who && html`<span class="sr">${r.who}: </span>`}<button type="button" class="ear" data-a="line" data-v="${r.id}" aria-label="Nghe: ${en}">${icons.sound}</button><div class="txt"><p class="${r.stress && 'hits'}"><button type="button" class="dich" data-a="vi" data-v="${r.id}" aria-expanded="${String(r.open)}" aria-label="${viLabel(r.open)}: ${en}" title="${viLabel(r.open)}">${icons.vi}</button><span lang="en">${sentence(r.en, dict, `c${r.id}`, r)}</span></p><p class="vi" ${!r.open && hidden}>${r.vi}</p></div></div>`;
}
export const viLabel = (open: boolean) => (open ? 'Ẩn bản dịch' : 'Xem bản dịch');
export const allLabel = (open: boolean) => (open ? 'Ẩn hết bản dịch' : 'Hiện hết bản dịch');
export const allVi = (open: boolean) => html`<button type="button" class="all-vi" data-a="allVi">${icons.vi}<span>${allLabel(open)}</span></button>`;

/** Các từ của câu, xếp dưới câu ở mặt sau thẻ. own: từ chính của câu, có khi không nằm trong câu. */
export function chips(en: string, own: string, dict: Dict, at: string) {
  const use = new Set(split(en, dict.words).flatMap((p) => p.w ?? []));
  const extra = dict.words.findIndex((w) => norm(w.en) === norm(own));
  if (extra >= 0) use.add(extra);
  return use.size > 0 && html`<div class="keys">${[...use].map((i) => html`<button type="button" class="key" id="${at}-k${i}" data-w="${dict.id}.${i}" aria-haspopup="dialog"><b lang="en">${dict.words[i].en}</b> ${dict.words[i].vi}</button>`)}</div>`;
}
