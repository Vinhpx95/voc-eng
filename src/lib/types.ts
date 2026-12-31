export type Track = 'hoc' | 'lam' | 'ca';
export type Group = 'chung' | 'hoc' | 'lam';

export interface Phrase {
  id: string; cue: string; en: string; vi: string; bad?: string; tip: string;
  word: { en: string; ipa: string; vi: string };
  /** Giọng đọc, và đã có bản thu chưa. Ghi thêm lúc tải bài, xem clip.ts. */
  by?: string; clip?: boolean;
}
export type Line = { phrase: string } | { en: string; vi: string; by?: string; clip?: boolean };
export interface Lesson {
  id: string; order: number; level?: number; pack?: string; group: Group;
  name: string; place: string; who: string; phrases: Phrase[]; talk: Line[];
  /** Cùng các câu của người học, nhưng người kia nói khác đi. */
  talk2?: Line[];
  /** Bài nói tự do khoảng một phút ở cuối bài, từ cấp 4. Không chấm điểm. */
  free?: string;
}
/** Bản rút gọn của bài, đóng gói sẵn trong trang. Nội dung đầy đủ tải khi mở bài. */
export interface LessonMeta {
  id: string; level?: number; pack?: string; group: Group; name: string; place: string; phrases: string[];
  /** Bảng phân vai của bài, và đã thu đủ giọng chưa. */
  voice: string; clip?: boolean;
  /** Câu linh vật nói ở trang chính trước khi vào bài, và câu đáp lại là câu thứ mấy trong phrases. */
  hi: { en: string; vi: string; by?: string; to: number };
}
/** 1 đang học, 2 đã qua, 3 nhớ chắc (nhớ lại được ở một buổi ôn sau). */
export type Status = 1 | 2 | 3;
export interface Item {
  s: Status;
  /** Thẻ FSRS, ngày ở dạng chuỗi ISO. */
  c: { due: string; [k: string]: unknown };
  /** Lần đổi gần nhất: khi đồng bộ nhiều máy, bản mới hơn thắng. */
  t: number;
  /** Đã từng qua, để không đếm hai lần vào "câu mới hôm nay". */
  got?: 1;
}
export interface State {
  v: 1;
  track: Track | null;
  open: number;
  items: Record<string, Item>;
  done: Record<string, number>;
  days: Record<string, { n: number; r: number }>;
  /** Lần chọn nhánh gần nhất. */
  trackAt?: number;
  /** Lần bấm "Xóa tiến độ" gần nhất: mọi thứ cũ hơn đều bỏ, ở mọi máy. */
  wiped?: number;
}
