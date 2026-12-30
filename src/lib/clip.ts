// Giọng của từng câu: phân vai và tên file bản thu. scripts/check-content.mjs chạy thẳng file này bằng Node nên không import
// gì lúc chạy. scripts/audio-web.py chọn câu và đặt tên file y hệt, sửa thì sửa cả hai.
import type { Lesson, Line } from './types';

/** Một câu đọc thành tiếng. Câu của bài và mục từ điển dùng thẳng được. */
export interface Say {
  en: string; slow?: boolean;
  /** Giọng: e Emma và a Ava là nữ, s Steffan và r Ryan là nam. Xem content/voices.json. */
  by?: string;
  /** Đã có bản thu. Chưa có thì giọng của máy đọc, cũng nam hay nữ theo by. */
  clip?: boolean;
}
export const plain = (s: string) => s.replaceAll('*', '');

/** Tên file của bản thu (cyrb53): tính từ giọng và chữ của câu, nên sửa chữ là đổi tên. */
export function clipName({ en, by, slow }: Say) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (const c of by + (slow ? '-' : '+') + plain(en)) { const n = c.codePointAt(0)!; a = Math.imul(a ^ n, 2654435761); b = Math.imul(b ^ n, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

/** Ghi giọng vào từng câu của bài. voice: "<người học> <người kia ở talk> <ở talk2>"; một chữ là cả đoạn cùng giọng, nhiều chữ là từng câu. */
export function cast(l: Lesson, voice: string, clip?: boolean): Lesson {
  const [me, one, two] = voice.split(' ');
  const give = (talk: Line[], by: string) => { let n = 0; return talk.map((t) => ('phrase' in t ? t : { ...t, by: by[n++] ?? by[0], clip })); };
  return { ...l, phrases: l.phrases.map((p) => ({ ...p, by: me, clip })), talk: give(l.talk, one), ...(l.talk2 && { talk2: give(l.talk2, two) }) };
}
/** Mọi câu của một bài đã phân vai cần có bản thu. Câu của người học có thêm bản chậm. */
export const lessonSays = (l: Lesson): Say[] => [...l.phrases.flatMap((p) => [p, { ...p, slow: true }]), ...[...l.talk, ...(l.talk2 ?? [])].filter((t) => 'en' in t)];
/** Mọi thứ đọc thành tiếng trong ô tra từ. */
export const wordSays = (w: Say & { ex: [string, string][] }): Say[] => [w, { ...w, slow: true }, ...w.ex.map(([en]) => ({ ...w, en }))];
