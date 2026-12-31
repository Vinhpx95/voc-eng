import { describe, expect, it } from 'vitest';
import { ahead, DAY, daysUntil, due, emptyState, grade, isTrial, jump, levelProgress, mergeStates, nextLesson, nextUp, passed, reached, readState, reviewSoon, same, streak, totals, unlock, unmark } from '../src/lib/progress';
import { Session } from '../src/lib/session';
import type { Lesson, LessonMeta, Phrase } from '../src/lib/types';

const T0 = new Date(2027, 0, 4, 20, 0);
const at = (d: number, h = 0) => new Date(+T0 + d * DAY + h * 36e5);
const ids = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i}`);
const all: LessonMeta[] = [
  { id: 'a', level: 1, group: 'chung', name: 'a', place: '', voice: '', phrases: ids('a', 5) },
  { id: 'b', level: 1, group: 'lam', name: 'b', place: '', voice: '', phrases: ids('b', 5) },
  { id: 'c', level: 1, group: 'hoc', name: 'c', place: '', voice: '', phrases: ids('c', 5) },
  { id: 'd', level: 2, group: 'chung', name: 'd', place: '', voice: '', phrases: ids('d', 5) },
  { id: 'p', pack: 'phong-van', group: 'lam', name: 'p', place: '', voice: '', phrases: ids('p', 5) },
  { id: 'q', pack: 'phong-van', group: 'lam', name: 'q', place: '', voice: '', phrases: ids('q', 5) },
];
const learn = (st: ReturnType<typeof emptyState>, list: string[], d = T0) => list.forEach((i) => grade(st, i, true, d, { first: true, review: false }));

describe('lịch ôn', () => {
  it('nhớ thì khoảng cách giãn dần, quên thì ôn lại ngay hôm sau', () => {
    const st = emptyState();
    let now = T0; const gaps: number[] = [];
    for (let i = 0; i < 4; i++) {
      grade(st, 'a0', true, now, { first: true, review: i > 0 });
      gaps.push(daysUntil(st.items.a0.c.due, now)); now = new Date(st.items.a0.c.due);
    }
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeGreaterThan(gaps[i - 1]);
    grade(st, 'a0', false, now, { first: true, review: true });
    expect(daysUntil(st.items.a0.c.due, now)).toBe(1);
    expect(passed(st, 'a0')).toBe(false);
  });
  it('hỏi lại trong buổi không đổi lịch', () => {
    const st = emptyState();
    grade(st, 'a0', false, T0, { first: true, review: false });
    const d = st.items.a0.c.due;
    grade(st, 'a0', true, at(0, 0.1), { first: false, review: false });
    expect(st.items.a0.c.due).toBe(d);
    expect(st.items.a0.s).toBe(2);
  });
  it('chỉ lên "nhớ chắc" ở buổi ôn sau', () => {
    const st = emptyState();
    learn(st, ['a0']); expect(st.items.a0.s).toBe(2);
    grade(st, 'a0', true, at(3), { first: true, review: true }); expect(st.items.a0.s).toBe(3);
  });
  it('đến hạn tính theo ngày, không theo giờ', () => {
    const st = emptyState();
    learn(st, ['a0']);
    const n = daysUntil(st.items.a0.c.due, T0);
    expect(due(st, all, at(n, -12))).toEqual(['a0']);
    expect(due(st, all, at(n - 1))).toEqual([]);
  });
  it('bỏ qua câu không còn trong kho', () => {
    const st = emptyState(); learn(st, ['cau-cu']);
    expect(due(st, all, at(400))).toEqual([]);
  });
  it('chưa trôi thì ôn chậm nhất ngày mai; bỏ dấu thì ôn ngay', () => {
    const st = emptyState(); learn(st, ['a0', 'a1']);
    reviewSoon(st, 'a0', T0); expect(daysUntil(st.items.a0.c.due, T0)).toBe(1);
    unmark(st, 'a1', T0); expect(passed(st, 'a1')).toBe(false); expect(due(st, all, T0)).toEqual(['a1']);
  });
});

describe('mở cấp ở mốc 80%', () => {
  it('tính theo nhánh đã chọn', () => {
    const st = { ...emptyState(), track: 'lam' as const };
    expect(levelProgress(st, all, 1)).toMatchObject({ total: 10, need: 8 });
    learn(st, [...ids('a', 5), 'b0', 'b1']); expect(unlock(st, all, 3)).toBe(0);
    learn(st, ['b2']); expect(unlock(st, all, 3)).toBe(2); expect(st.open).toBe(2);
  });
  it('quên câu cũ không làm khóa lại', () => {
    const st = { ...emptyState(), track: 'lam' as const };
    learn(st, [...ids('a', 5), ...ids('b', 5)]); unlock(st, all, 2);
    ids('a', 5).forEach((i) => grade(st, i, false, at(9), { first: true, review: true }));
    unlock(st, all, 2); expect(st.open).toBe(2);
  });
  it('không tính chuyên đề, không vượt quá cấp cuối, cấp trống không tự mở', () => {
    const st = { ...emptyState(), track: 'ca' as const };
    learn(st, [...ids('p', 5), ...ids('q', 5)]); expect(unlock(st, all, 3)).toBe(0);
    learn(st, [...ids('a', 5), ...ids('b', 5), ...ids('c', 5), ...ids('d', 5)]);
    expect(unlock(st, all, 5)).toBe(3); expect(st.open).toBe(3);
  });
});

describe('nút chính', () => {
  it('ôn trước, rồi bài dở, rồi nghỉ', () => {
    const st = { ...emptyState(), track: 'lam' as const };
    expect(nextUp(st, all, T0)).toMatchObject({ kind: 'lesson', fresh: true, lesson: { id: 'a' } });
    learn(st, ['a0']);
    expect(nextUp(st, all, T0)).toMatchObject({ kind: 'lesson', fresh: false, lesson: { id: 'a' } });
    expect(nextUp(st, all, at(5))).toMatchObject({ kind: 'review', count: 1 });
    learn(st, [...ids('a', 5), ...ids('b', 5)]); st.done = { a: 1, b: 1 };
    expect(nextUp(st, all, T0).kind).toBe('rest');
  });
  it('nghỉ lâu không dồn quá 15 câu một lượt', () => {
    const st = emptyState(); learn(st, all.flatMap((l) => l.phrases));
    expect(nextUp(st, all, at(60))).toMatchObject({ kind: 'review', count: 15 });
  });
});

describe('lộ trình: học xong bài này mới mở bài sau', () => {
  const list: LessonMeta[] = [...all, { id: 'e', level: 2, group: 'chung', name: 'e', place: '', voice: '', phrases: ids('e', 5) }];
  const start = () => ({ ...emptyState(), track: 'lam' as const });
  const opened = (st: ReturnType<typeof emptyState>) => list.filter((l) => reached(st, list, l)).map((l) => l.id).join('');
  const by = (id: string) => list.find((l) => l.id === id)!;
  const finish = (st: ReturnType<typeof emptyState>, id: string, d = T0) => { learn(st, by(id).phrases, d); st.done[id] = +d; };

  it('lúc đầu chỉ mở bài đầu của cấp 1 và của chuyên đề', () => { expect(opened(start())).toBe('ap'); });
  it('nhớ đủ câu chưa đủ, phải đi hết bài thì bài sau mới mở', () => {
    const st = start(); learn(st, ids('a', 5)); expect(opened(st)).toBe('ap');
    st.done.a = +T0; expect(opened(st)).toBe('abp');
    st.done.p = +T0; expect(opened(st)).toBe('abpq');
  });
  it('quên câu cũ thì ôn lại chứ không khóa bài đã mở', () => {
    const st = start(); finish(st, 'a'); grade(st, 'a0', false, at(9), { first: true, review: true });
    expect(opened(st)).toBe('abp');
  });
  it('bài đã học dở từ trước vẫn vào được, các bài khác thì không', () => {
    const st = start(); learn(st, ['q0']); expect(opened(st)).toBe('apq');
  });
  it('cấp mở ra, kể cả tự mở vì đã có nền, thì cũng chỉ mở bài đầu của cấp đó', () => {
    const st = start(); expect(reached(st, list, by('d'))).toBe(false);
    jump(st, 2, T0); expect(opened(st)).toBe('adp');
    finish(st, 'd'); expect(opened(st)).toBe('adpe');
  });
  it('đổi phần đang học thì lộ trình đổi theo, bài đã xong vẫn mở', () => {
    const st = { ...start(), track: 'hoc' as const }; finish(st, 'a'); expect(opened(st)).toBe('acp');
    expect(opened({ ...st, track: 'lam' })).toBe('abp');
  });
  it('đếm đúng số bài còn lại trước khi tới lượt', () => {
    const st = { ...start(), track: 'ca' as const };
    expect(ahead(st, list, by('c'))).toBe(2); finish(st, 'b'); expect(ahead(st, list, by('c'))).toBe(1); expect(ahead(st, list, by('a'))).toBe(0);
  });
  it('bài gợi ý nối từ chỗ vừa học', () => {
    const st = start(), next = () => nextLesson(st, list)?.id;
    expect(next()).toBe('a');
    learn(st, ['p0'], at(0, 1)); expect(next()).toBe('p');       // bài chuyên đề đang dở
    grade(st, 'p0', true, at(3), { first: true, review: true }); // bỏ dở lâu, câu đã sang phần ôn
    expect(next()).toBe('a');
    finish(st, 'p', at(4)); expect(next()).toBe('q');
    finish(st, 'a', at(5)); expect(next()).toBe('b');
    jump(st, 2, at(6)); expect(next()).toBe('d');                // tự mở cấp 2 thì học từ cấp 2
    finish(st, 'd', at(7)); finish(st, 'e', at(8)); expect(next()).toBe('b'); // hết cấp 2 thì quay lại bài còn sót
  });
  it('đi hết mà còn câu quên thì gợi ý học lại đúng bài đó', () => {
    const st = start(); for (const i of ['a', 'b']) finish(st, i);
    expect(nextLesson(st, list)).toBeUndefined();
    grade(st, 'b1', false, at(2), { first: true, review: true }); expect(nextLesson(st, list)?.id).toBe('b');
  });
  it('cấp tự mở còn nguyên khi gộp hai máy, và mất khi xóa tiến độ', () => {
    const a = start(); jump(a, 2, T0);
    expect(nextLesson(mergeStates(a, start()), list)?.id).toBe('d');
    const m = mergeStates(a, { ...emptyState(), wiped: +at(1) }); expect(m.open).toBe(1); expect(nextLesson(m, list)?.id).toBe('a');
  });
});

describe('thống kê và dữ liệu lưu', () => {
  it('chuỗi ngày và câu mới', () => {
    const st = emptyState(); learn(st, ['a0'], T0); learn(st, ['a1', 'a0'], at(1));
    expect(streak(st, at(1))).toBe(2); expect(streak(st, at(2))).toBe(2); expect(streak(st, at(3))).toBe(0);
    expect(Object.values(st.days)[1]).toEqual({ n: 1, r: 1 });
    expect(totals(st, all)).toMatchObject({ passed: 2, all: 30 });
  });
  it('dữ liệu hỏng hoặc thiếu không làm sập trang', () => {
    for (const s of [null, '', '{', '{"v":2}', '{"v":1,"items":null}']) expect(readState(s).items).toEqual({});
  });
});

describe('buổi học', () => {
  const phrase = (id: string): Phrase => ({ id, cue: 'c', en: 'e', vi: 'v', tip: 't', word: { en: 'w', ipa: '/w/', vi: 'v' } });
  const lesson: Lesson = { id: 'a', order: 1, level: 1, group: 'chung', name: 'a', place: '', who: '', phrases: ids('a', 5).map(phrase), talk: [{ en: 'x', vi: 'x' }, { phrase: 'a0' }, { phrase: 'a2' }] };
  const map = new Map(lesson.phrases.map((p) => [p.id, p]));
  it('đi hết bài, câu quên gặp lại sau 4 câu khác', () => {
    const st = emptyState(), s = new Session(st, map, lesson);
    expect(s.step).toBe('listen'); s.startCards();
    s.rate(false, T0); expect(s.queue).toEqual(['a1', 'a2', 'a3', 'a4', 'a0']);
    while (s.step === 'cards') s.rate(true, T0);
    expect(s.forgot).toEqual(['a0']);
    expect(s.step).toBe('role'); s.answer(true, T0); s.answer(false, T0);
    expect(s.step).toBe('done'); expect(st.done.a).toBe(+T0); expect(s.hard).toEqual(['a2']);
  });
  it('quên mãi cũng không kẹt trong buổi', () => {
    const s = new Session(emptyState(), map, lesson); s.startCards();
    let n = 0; while (s.step === 'cards' && n < 99) { s.rate(false, T0); n++; }
    expect(n).toBe(20);
  });
  it('mở lại bài dở vào thẳng câu chưa qua', () => {
    const st = emptyState(); learn(st, ['a0', 'a2']);
    const s = new Session(st, map, lesson);
    expect(s.step).toBe('cards'); expect(s.queue).toEqual(['a1', 'a3', 'a4']);
    learn(st, ids('a', 5)); expect(new Session(st, map, lesson).step).toBe('role');
    st.done.a = 1; expect(new Session(st, map, lesson).step).toBe('listen');
  });
  it('đóng vai bằng phiên bản khác, học lại thì đổi vai trò hai bản', () => {
    const two: Lesson = { ...lesson, talk2: [{ phrase: 'a3' }, { en: 'y', vi: 'y' }, { phrase: 'a4' }, { phrase: 'a1' }] };
    const st = emptyState(), s = new Session(st, map, two);
    expect([s.heard, s.acted]).toEqual([two.talk, two.talk2]); expect(s.turns).toEqual([0, 2, 3]); expect(s.reply.id).toBe('a3');
    learn(st, ids('a', 5)); st.done.a = 1;
    const again = new Session(st, map, two); expect([again.heard, again.acted]).toEqual([two.talk2, two.talk]);
  });
  it('hoàn tác trả lại đúng trạng thái', () => {
    const s = new Session(emptyState(), map, lesson); s.startCards();
    const back = s.snapshot(); s.rate(false, T0); back();
    expect(s.queue).toEqual(ids('a', 5)); expect(s.again).toBe(false);
  });
});

describe('gộp tiến độ nhiều máy', () => {
  const two = () => { const a = emptyState(), b = emptyState(); learn(a, ids('a', 5)); learn(b, [...ids('a', 2), ...ids('d', 3)], at(1)); a.done.a = +T0; b.open = 2; return [a, b]; };
  it('giữ câu của cả hai, câu trùng thì bản mới hơn thắng, gộp lại không đổi', () => {
    const [a, b] = two(), m = mergeStates(a, b);
    expect(Object.keys(m.items)).toHaveLength(8);
    expect(m.items.a0.t).toBe(b.items.a0.t); expect(m.open).toBe(2); expect(m.done.a).toBe(+T0);
    expect(same(mergeStates(m, a), m)).toBe(true); expect(same(mergeStates(b, m), m)).toBe(true);
    expect(same(mergeStates(m, emptyState()), m)).toBe(true);
  });
  it('quên ở máy này sau khi nhớ ở máy kia thì là quên, vẫn nhớ là đã từng qua', () => {
    const [a, b] = two(); grade(a, 'a0', false, at(2), { first: true, review: true });
    const m = mergeStates(a, b); expect(m.items.a0.s).toBe(1); expect(m.items.a0.got).toBe(1);
  });
  it('xóa tiến độ ở một máy thì máy kia không làm sống lại, nhưng giữ phần học sau đó', () => {
    const [, b] = two(), a = { ...emptyState(), wiped: +at(1, 1) };
    expect(Object.keys(mergeStates(a, b).items)).toHaveLength(0); expect(mergeStates(b, a).open).toBe(1);
    learn(b, ['a4'], at(2)); expect(Object.keys(mergeStates(b, a).items)).toEqual(['a4']);
  });
  it('nhánh chọn sau thắng, máy chưa chọn thì theo máy kia', () => {
    const a = { ...emptyState(), track: 'lam' as const, trackAt: 1 }, b = { ...emptyState(), track: 'hoc' as const, trackAt: 2 };
    expect(mergeStates(a, b).track).toBe('hoc'); expect(mergeStates(b, a).track).toBe('hoc'); expect(mergeStates(emptyState(), a).track).toBe('lam');
  });
});
it('bài học thử: đầu cấp 1 theo nhánh và bài đầu mỗi chuyên đề', () => {
  const trial = (t: 'hoc' | 'lam' | null) => all.filter((l) => isTrial(l, all, t)).map((l) => l.id);
  expect(trial('lam')).toEqual(['a', 'b', 'p']); expect(trial('hoc')).toEqual(['a', 'c', 'p']); expect(trial(null)).toEqual(['a', 'b', 'c', 'p']);
});
