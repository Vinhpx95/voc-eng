import { createEmptyCard, fsrs, Rating, type Card } from 'ts-fsrs';
import type { Item, LessonMeta, State, Track } from './types';

export const DAY = 864e5;
export const GOAL = 5;
/** Qua 80% số câu trong phần đã chọn của một cấp thì mở cấp sau. */
export const UNLOCK = 0.8;
export const REVIEW_MAX = 15;

const algo = fsrs({ enable_short_term: false, enable_fuzz: false, maximum_interval: 365 });

export const emptyState = (): State => ({ v: 1, track: null, open: 1, items: {}, done: {}, days: {} });

/** Đọc dữ liệu đã lưu; thiếu trường hoặc hỏng thì bù bằng giá trị trống. */
export function readState(text: string | null): State {
  try {
    const o = JSON.parse(text ?? 'null');
    if (!o || o.v !== 1) return emptyState();
    const st: State = { ...emptyState(), ...o };
    for (const k of ['items', 'done', 'days'] as const) if (!st[k] || typeof st[k] !== 'object') st[k] = {};
    return st;
  } catch { return emptyState(); }
}

export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function daysUntil(due: string | Date, now: Date) {
  const a = new Date(due), b = new Date(now);
  a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0);
  return Math.round((+a - +b) / DAY);
}

export const passed = (st: State, id: string) => (st.items[id]?.s ?? 0) > 1;
export const countPassed = (st: State, ids: string[]) => ids.filter((i) => passed(st, i)).length;

function schedule(prev: Item['c'] | undefined, ok: boolean, now: Date): Item['c'] {
  const card = (prev ?? createEmptyCard(now)) as unknown as Card;
  const next = JSON.parse(JSON.stringify(algo.next(card, now, ok ? Rating.Good : Rating.Again).card));
  // Câu vừa quên luôn ôn lại ngay hôm sau, dù FSRS có thể hẹn xa hơn.
  if (!ok) { next.due = new Date(+now + DAY).toISOString(); next.scheduled_days = 1; }
  return next;
}

/**
 * Ghi một lần chấm.
 * first: lần chấm đầu của câu trong buổi. Chỉ lần này đổi lịch ôn, để hỏi lại trong buổi không làm sai lịch.
 * review: câu đến hạn ôn, nhớ được thì lên "nhớ chắc".
 */
export function grade(st: State, id: string, ok: boolean, now: Date, { first, review }: { first: boolean; review: boolean }) {
  const old = st.items[id];
  const s = !ok ? 1 : review && first && (old?.s ?? 0) > 1 ? 3 : (Math.max(2, old?.s ?? 0) as 2 | 3);
  const item: Item = { s, c: first || !old ? schedule(old?.c, ok, now) : old.c, t: +now };
  if (old?.got || ok) item.got = 1;
  st.items[id] = item;
  if (!ok) return;
  const day = (st.days[dayKey(now)] ??= { n: 0, r: 0 });
  if (old?.got) day.r++; else day.n++;
}

/** Người học tự bỏ dấu một câu: học lại ngay hôm nay. */
export function unmark(st: State, id: string, now: Date) {
  const it = st.items[id];
  if (it) st.items[id] = { ...it, s: 1, t: +now, c: { ...it.c, due: now.toISOString() } };
}
/** Câu chưa trôi khi đóng vai: ôn lại chậm nhất ngày mai. */
export function reviewSoon(st: State, id: string, now: Date) {
  const it = st.items[id], t = new Date(+now + DAY);
  if (it && new Date(it.c.due) > t) st.items[id] = { ...it, t: +now, c: { ...it.c, due: t.toISOString() } };
}

export const inTrack = (l: LessonMeta, track: Track | null) => !track || track === 'ca' || l.group === 'chung' || l.group === track;
export const levelLessons = (all: LessonMeta[], n: number, track: Track | null) => all.filter((l) => l.level === n && inTrack(l, track));

export function levelProgress(st: State, all: LessonMeta[], n: number) {
  const ids = levelLessons(all, n, st.track).flatMap((l) => l.phrases);
  const need = Math.ceil(ids.length * UNLOCK), got = countPassed(st, ids);
  return { total: ids.length, got, need, left: Math.max(0, need - got) };
}
/** Mở cấp khi đủ mốc. Đã mở thì không khóa lại. Trả về cấp vừa mở, hoặc 0. */
export function unlock(st: State, all: LessonMeta[], max: number) {
  let up = 0;
  while (st.open < max) {
    const p = levelProgress(st, all, st.open);
    if (!p.total || p.left) break;
    up = ++st.open;
  }
  return up;
}

/** Lộ trình chứa bài này: các bài cùng chuyên đề, hoặc cùng cấp theo phần đã chọn, xếp theo thứ tự học. */
export const pathOf = (l: LessonMeta, all: LessonMeta[], track: Track | null) => (l.pack ? all.filter((x) => x.pack === l.pack) : levelLessons(all, l.level!, track));
/** Bài tới lượt trên một lộ trình: bài đầu tiên chưa đi hết. Câu lỡ quên đã có phần ôn lo, không kéo người học lùi lại. */
export const turnOf = (st: State, path: LessonMeta[]) => path.find((l) => !st.done[l.id]);
/** Bài học được: đã xong, đang dở, hoặc vừa tới lượt. Cấp phải mở rồi; chuyên đề thì vào được ngay từ bài đầu. */
export const reached = (st: State, all: LessonMeta[], l: LessonMeta) =>
  !!st.done[l.id] || l.phrases.some((i) => st.items[i]) || ((!!l.pack || l.level! <= st.open) && turnOf(st, pathOf(l, all, st.track)) === l);

/** Còn mấy bài phải học xong mới tới bài này. */
export const ahead = (st: State, all: LessonMeta[], l: LessonMeta) => { const p = pathOf(l, all, st.track); return p.slice(0, p.indexOf(l)).filter((x) => !st.done[x.id]).length; };

/** Người học tự mở một cấp vì đã có nền. Ghi vào done nên được gộp và xóa cùng các bài. */
const jumpKey = (n: number) => `cap-${n}`;
export function jump(st: State, n: number, now: Date) { st.open = Math.max(st.open, n); st.done[jumpKey(n)] = +now; }

/** Câu đến hạn hôm nay, quá hạn lâu nhất trước. Câu đã bị gỡ khỏi kho thì bỏ qua. */
export function due(st: State, all: LessonMeta[], now: Date) {
  const known = new Set(all.flatMap((l) => l.phrases));
  return Object.keys(st.items)
    .filter((i) => known.has(i) && daysUntil(st.items[i].c.due, now) <= 0)
    .sort((a, b) => +new Date(st.items[a].c.due) - +new Date(st.items[b].c.due));
}

export type Next =
  | { kind: 'review'; count: number; minutes: number }
  | { kind: 'lesson'; lesson: LessonMeta; fresh: boolean; minutes: number }
  | { kind: 'rest' };

/** Bài nên học tiếp, nối từ chỗ vừa học: chuyên đề đang học, rồi từ cấp đang học trở lên, rồi các cấp dưới còn sót. */
export function nextLesson(st: State, all: LessonMeta[]): LessonMeta | undefined {
  let level = 1, at = 0, pack = '', atPack = 0;
  for (const l of all) {
    // Lúc đi hết bài. Bài còn dở thì lấy lần chấm gần nhất; câu đã sang phần ôn (chấm từ hai buổi) không tính, để bài bỏ dở từ lâu không chen lên.
    const t = st.done[l.id] ?? Math.max(0, ...l.phrases.map((i) => (st.items[i] && !(Number(st.items[i].c.reps) > 1) ? st.items[i].t : 0)));
    if (l.pack && t > atPack) { pack = l.pack; atPack = t; }
    if (l.level && t > at) { level = l.level; at = t; }
  }
  for (let n = 2; n <= st.open; n++) { const t = st.done[jumpKey(n)] ?? 0; if (t > at) { level = n; at = t; } }
  const order = Array.from({ length: st.open }, (_, i) => i + 1).sort((a, b) => +(a < level) - +(b < level) || a - b);
  const paths = [...(atPack > at ? [all.filter((l) => l.pack === pack)] : []), ...order.map((n) => levelLessons(all, n, st.track))];
  for (const path of paths) { const l = turnOf(st, path); if (l) return l; }
  // Đi hết rồi mà còn câu quên thì học lại bài đó, để đủ 80% mở cấp sau.
  return all.find((l) => l.level && l.level <= st.open && inTrack(l, st.track) && l.phrases.some((i) => !passed(st, i)));
}
/** Nút chính của trang Hôm nay: ôn câu đến hạn trước, rồi mới học tiếp. */
export function nextUp(st: State, all: LessonMeta[], now: Date): Next {
  const n = Math.min(due(st, all, now).length, REVIEW_MAX);
  if (n) return { kind: 'review', count: n, minutes: Math.ceil(n / 4) };
  const lesson = nextLesson(st, all);
  if (!lesson) return { kind: 'rest' };
  const left = lesson.phrases.length - countPassed(st, lesson.phrases);
  return { kind: 'lesson', lesson, fresh: left === lesson.phrases.length, minutes: Math.ceil(left / 2) + 1 };
}

export function streak(st: State, now: Date) {
  const d = new Date(now);
  let n = 0;
  if (!st.days[dayKey(d)]) d.setDate(d.getDate() - 1);
  while (st.days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export function totals(st: State, all: LessonMeta[]) {
  const ids = all.flatMap((l) => l.phrases), c = [0, 0, 0, 0];
  for (const i of ids) c[st.items[i]?.s ?? 0]++;
  return { fresh: c[0], learning: c[1], passed: c[2], firm: c[3], all: ids.length };
}

/** Bài học thử: 3 bài đầu cấp 1 theo nhánh đã chọn, và bài đầu mỗi chuyên đề. */
export const TRIAL = 3;
export const isTrial = (l: LessonMeta, all: LessonMeta[], track: Track | null) =>
  l.pack ? all.find((x) => x.pack === l.pack) === l : levelLessons(all, 1, track).slice(0, TRIAL).includes(l);

/** Gộp tiến độ hai máy. Gộp lại nhiều lần vẫn ra cùng kết quả. */
export function mergeStates(a: State, b: State): State {
  const wiped = Math.max(a.wiped ?? 0, b.wiped ?? 0), day = wiped ? dayKey(new Date(wiped)) : '';
  // Máy chưa biết lần xóa mới nhất thì chỉ giữ phần học sau lần xóa đó.
  const clean = (s: State): State => (s.wiped ?? 0) === wiped ? s : { ...s, open: 1,
    items: Object.fromEntries(Object.entries(s.items).filter(([, i]) => i.t > wiped)),
    done: Object.fromEntries(Object.entries(s.done).filter(([, t]) => t > wiped)),
    days: Object.fromEntries(Object.entries(s.days).filter(([d]) => d > day)) };
  const x = clean(a), y = clean(b), out: State = { ...emptyState(), open: Math.max(x.open, y.open) };
  const newer = (p: Item, q: Item) => (p.t !== q.t ? p.t > q.t : JSON.stringify(p) >= JSON.stringify(q)) ? p : q;
  for (const s of [x, y]) {
    for (const [k, i] of Object.entries(s.items)) { const o = out.items[k], n = o ? newer(o, i) : i; out.items[k] = o?.got || i.got ? { ...n, got: 1 } : n; }
    for (const [k, t] of Object.entries(s.done)) out.done[k] = Math.max(out.done[k] ?? 0, t);
    for (const [k, d] of Object.entries(s.days)) { const o = out.days[k]; out.days[k] = { n: Math.max(o?.n ?? 0, d.n), r: Math.max(o?.r ?? 0, d.r) }; }
  }
  const pick = !a.track ? b : !b.track ? a : (a.trackAt ?? 0) >= (b.trackAt ?? 0) ? a : b;
  out.track = pick.track;
  if (pick.trackAt) out.trackAt = pick.trackAt;
  if (wiped) out.wiped = wiped;
  return out;
}
const sorted = (v: unknown): unknown => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, sorted(x)])) : v;
export const same = (a: State, b: State) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
