// Từ điển trong câu: tìm các từ trọng điểm của bài trong một câu, rồi chia câu thành từng đoạn để vẽ.
// Bộ kiểm tra nội dung (scripts/check-content.mjs) chạy thẳng file này bằng Node, nên chỉ dùng
// cú pháp mà bỏ phần kiểu đi là còn JavaScript, và không import gì lúc chạy.

export interface Word {
  en: string;
  /** Giống en, thêm *...* quanh âm tiết nhấn. Từ chỉ có một âm tiết thì để nguyên. */
  say: string;
  ipa: string;
  /** Từ loại, bằng tiếng Việt. */
  pos: string;
  /** Nghĩa đúng trong các bài đã ghi. Nghĩa khác thì viết thành mục khác, ghi bài khác. */
  vi: string;
  /** Câu ví dụ kèm bản dịch. */
  ex: [string, string][];
  /** Cụm hay đi cùng. */
  with: string[];
  /** Chỗ người Việt hay vấp, chỉ ghi khi có thật. */
  note?: string;
  /** Dạng nằm trong bài khi khác en: "happened", "pick you up". */
  forms?: string[];
}
/** Mục từ ở content/words/*.json. */
export interface Entry extends Word { lessons: string[] }
/** Mục từ ở src/generated/words/<bài>.json, kèm bài khác dùng đúng nghĩa này, và giọng đọc nếu đã có bản thu. */
export interface LessonWord extends Word { more?: { id: string; name: string }[]; by?: string; clip?: boolean }

/** Một chỗ trong câu tra được: vị trí chữ và số thứ tự của mục từ. */
export interface Span { start: number; end: number; w: number }
/** Đoạn liền nhau của câu. Có w là từ tra được; bên trong chia tiếp theo chỗ nhấn. */
export interface Piece { w?: number; at: number; parts: { text: string; hit: boolean }[] }

/** Bỏ dấu * và ghi lại vị trí các chỗ nhấn. */
export function parse(en: string): { text: string; marks: [number, number][] } {
  const marks: [number, number][] = [];
  let text = '', from = -1;
  for (const c of en) {
    if (c !== '*') text += c;
    else if (from < 0) from = text.length;
    else { if (text.length > from) marks.push([from, text.length]); from = -1; }
  }
  return { text, marks };
}

/** Chữ thường, dấu nháy cong thành nháy thẳng. Không đổi độ dài để vị trí vẫn đúng. */
export const norm = (s: string) => s.toLowerCase().replace(/[’‘ʼ]/g, "'");
export const surfaces = (w: Word) => [w.en, ...(w.forms ?? [])];

const LETTER = /[\p{L}\p{N}]/u, JOIN = /['-]/;
const letter = (c: string | undefined) => !!c && LETTER.test(c);
/** Hai đầu phải là ranh giới từ: không lấy "is" trong "this", "can" trong "can't", "year" trong "first-year". */
const whole = (t: string, start: number, end: number) =>
  !letter(t[start - 1]) && !(JOIN.test(t[start - 1] ?? '') && letter(t[start - 2])) &&
  !letter(t[end]) && !(JOIN.test(t[end] ?? '') && letter(t[end + 1]));

/** Các chỗ tra được trong một câu đã bỏ dấu *. Cụm dài hơn được lấy trước, không chồng lên nhau. */
export function find(text: string, words: readonly Word[]): Span[] {
  const t = norm(text), out: Span[] = [];
  const all = words.flatMap((x, w) => surfaces(x).map((s) => ({ s: norm(s), w }))).sort((a, b) => b.s.length - a.s.length);
  for (const { s, w } of all) {
    if (!s) continue;
    for (let start = t.indexOf(s); start >= 0; start = t.indexOf(s, start + 1)) {
      const end = start + s.length;
      if (whole(t, start, end) && !out.some((o) => start < o.end && o.start < end)) out.push({ start, end, w });
    }
  }
  return out.sort((a, b) => a.start - b.start);
}

/** Chia câu theo từ tra được và chỗ nhấn. Hai loại có thể cắt chéo nhau: chỗ nhấn bị chia ở mép từ. */
export function split(en: string, words: readonly Word[] = []): Piece[] {
  const { text, marks } = parse(en), out: Piece[] = [];
  const cut = (from: number, to: number, w?: number) => {
    if (from >= to) return;
    const parts: Piece['parts'] = [];
    let p = from;
    for (const [a, b] of marks) {
      const s = Math.max(a, from), e = Math.min(b, to);
      if (s >= e) continue;
      if (s > p) parts.push({ text: text.slice(p, s), hit: false });
      parts.push({ text: text.slice(s, e), hit: true });
      p = e;
    }
    if (p < to) parts.push({ text: text.slice(p, to), hit: false });
    out.push({ w, at: from, parts });
  };
  let p = 0;
  for (const s of find(text, words)) { cut(p, s.start); cut(s.start, s.end, s.w); p = s.end; }
  cut(p, text.length);
  return out;
}
