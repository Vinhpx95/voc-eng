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
  undo: icon('<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 0 12" transform="translate(0 -3)"/>'),
  sound: icon('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>'),
  slow: icon('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.500 2M9 2.500h6"/>'),
  mic: icon('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>'),
  stop: icon('<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor"/>'),
  check: icon('<path d="M5 12.500l4.500 4.500L19 7.500"/>'),
  lock: icon('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  today: icon('<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>'),
  list: icon('<path d="M4 5h12a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3H9l-5 4z"/>'),
  chart: icon('<path d="M5 20v-7M12 20V5M19 20v-10"/>'),
};
