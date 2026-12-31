import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { checkSay, checkVoices } from '../scripts/check-content.mjs';
import { lessons, loadLesson } from '../src/lib/catalog';
import { cast, clipName, lessonSays, wordSays } from '../src/lib/clip';

const voices = JSON.parse(readFileSync('content/voices.json', 'utf8'));
const lesson = (): any => ({
  id: 'a', phrases: [{ id: 'a1', en: 'I *missed* it.' }],
  talk: [{ en: 'Hello!' }, { phrase: 'a1' }, { en: 'Bye!' }], talk2: [{ phrase: 'a1' }, { en: 'Oh no.' }],
});

it('tên file giống hệt bên scripts/audio-web.py', () => {
  expect(clipName({ by: 'e', en: "Hi, I'm *Linh*. Nice to meet you." })).toBe('2chrq14ztpa');
  expect(clipName({ by: 'r', slow: true, en: 'What does “check-out” mean?' })).toBe('20bmeme7w9t');
  expect(clipName({ by: 's', en: "Let's meet at the café, OK?" })).toBe('faybj0vu57');
  expect(clipName({ by: 'a', slow: true, en: 'résumé' })).toBe('15enaxnbawl');
});
describe('phân vai', () => {
  it('một chữ là cả đoạn, nhiều chữ là từng câu của người kia', () => {
    const l = cast(lesson(), 'e rs a', true);
    expect(l.phrases[0]).toMatchObject({ by: 'e', clip: true });
    expect(l.talk).toEqual([{ en: 'Hello!', by: 'r', clip: true }, { phrase: 'a1' }, { en: 'Bye!', by: 's', clip: true }]);
    expect(l.talk2![1]).toMatchObject({ by: 'a' });
    expect(lessonSays(l).map((x) => x.by + (x.slow ? '-' : '+') + x.en)).toEqual(['e+I *missed* it.', 'e-I *missed* it.', 'r+Hello!', 's+Bye!', 'a+Oh no.']);
  });
  it('không sửa vào bài gốc, vì các màn dùng chung một bản', () => {
    const l = lesson();
    cast(l, 'e r a', true);
    expect(l).toEqual(lesson());
  });
  it('ô tra từ đọc từ, bản chậm và các ví dụ', () => {
    expect(wordSays({ en: 'miss', by: 'a', ex: [['Miss it.', '']] }).map((x) => (x.slow ? '-' : '+') + x.en)).toEqual(['+miss', '-miss', '+Miss it.']);
  });
  const check = (roles?: string) => checkVoices({ voices: voices.voices, word: 'a', cast: roles === undefined ? {} : { a: roles } }, [{ data: lesson() }]);
  it('bảng đúng thì không báo gì', () => { expect(check('e r a')).toEqual([]); expect(check('e rs a')).toEqual([]); });
  it.each([['thiếu bài', undefined], ['thiếu một đoạn', 'e r'], ['sai số câu', 'e rsa a'], ['chữ lạ', 'e x a'], ['trùng giọng người học', 'e re a']])('bắt lỗi: %s', (_n, roles) => expect(check(roles)).toHaveLength(1));
  it('bắt lỗi: ghi thừa bài', () => expect(checkVoices(voices, [{ data: { ...lesson(), id: 'chao-hoi', talk: [], talk2: [] } }]).length).toBe(Object.keys(voices.cast).length - 1));
});
it.each([
  ['đúng', { 'We read it.': ['read', 'ɹɛd'], pho: ['pho', 'fʌ', 0.9] }, 0],
  ['câu đã sửa, bảng còn chữ cũ', { 'We read this.': ['read', 'ɹɛd'] }, 1],
  ['từ không nằm trong đoạn', { pho: ['phở', 'fʌ'] }, 1],
  ['thiếu phiên âm', { pho: ['pho', ''] }, 1],
  ['chậm quá mức', { pho: ['pho', 'fʌ', 0.5] }, 1],
])('bảng phiên âm: %s', (_n, say, n) => expect(checkSay(say, 'We read it. I like pho.')).toHaveLength(n as number));
it('mọi bài đều có giọng cho từng câu', async () => {
  for (const l of await Promise.all(lessons.map((m) => loadLesson(m.id)))) for (const x of lessonSays(l)) expect(voices.voices, `${l.id}: ${x.en}`).toHaveProperty(x.by!);
});
