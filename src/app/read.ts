// Trang đọc từng bài (bai/[id]). Chữ và bản dịch có sẵn trong HTML; file này thêm loa, nút xem bản dịch và tra từ.
// Trước khi file chạy xong thì các nút đó chưa hiện (xem .one:not(.js) trong global.css).
import { hush, speak } from '../lib/speech';
import type { LessonWord } from '../lib/words';
import { base } from '../site';
import * as dict from './dict';
import { allLabel, viLabel } from './line';

const main = document.querySelector<HTMLElement>('.one')!;
const words: LessonWord[] = JSON.parse(document.getElementById('tu')?.textContent ?? '[]');
const note = Object.assign(document.createElement('p'), { className: 'note', textContent: 'Máy này chưa phát được giọng đọc. Hãy mở trang bằng Chrome hoặc Safari.' });
note.setAttribute('role', 'status');
const english = (row: Element) => row.querySelector('[lang=en]')!.textContent!;

let now: HTMLElement | null = null; // dòng đang đọc
const mark = (row: HTMLElement | null) => { now?.classList.remove('now'); now = row; row?.classList.add('now'); };
async function read(row: HTMLElement) {
  note.remove(); mark(row);
  try { if (await speak([{ en: english(row), by: row.dataset.by, clip: 'clip' in row.dataset }])) mark(null); }
  catch { mark(null); row.after(note); }
}
const open = (row: Element) => !row.querySelector<HTMLElement>('.vi')!.hidden;
function show(row: Element, on: boolean) {
  const b = row.querySelector('.dich')!;
  row.querySelector<HTMLElement>('.vi')!.hidden = !on;
  b.setAttribute('aria-expanded', String(on)); b.setAttribute('aria-label', `${viLabel(on)}: ${english(row)}`); b.setAttribute('title', viLabel(on));
}
main.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-a]');
  if (!b) return;
  const row = b.closest<HTMLElement>('.bub,li')!, talk = b.closest('section')!, rows = [...talk.querySelectorAll('.bub')];
  if (b.dataset.a === 'line') return void read(row);
  if (b.dataset.a === 'vi') show(row, !open(row));
  else { const on = !rows.every(open); rows.forEach((r) => show(r, on)); }
  talk.querySelector('.all-vi span')!.textContent = allLabel(rows.every(open));
});
dict.setup({
  word: (key) => words[+key.split('.')[1]],
  href: (id) => `${base}bai/${id}/`,
  before: () => { hush(); mark(null); },
});
for (const w of main.querySelectorAll('.w')) { w.setAttribute('role', 'button'); w.setAttribute('tabindex', '0'); w.setAttribute('aria-haspopup', 'dialog'); }
main.classList.add('js');
addEventListener('pagehide', hush);
