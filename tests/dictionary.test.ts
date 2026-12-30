import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { checkWords, uses } from '../scripts/check-content.mjs';

const lesson = (id = 'a', name = 'Bài A', order = 1) => ({ file: `${id}.json`, data: {
  id, name, order,
  phrases: [{ id: `${id}1`, en: 'Please *have* a *seat*.', word: { en: 'seat', ipa: '/siːt/' } }, { id: `${id}2`, en: 'I *missed* the *bus* again.', word: { en: 'miss', ipa: '/mɪs/' } }],
  talk: [{ en: 'You forgot your umbrella.' }, { phrase: `${id}1` }], talk2: [{ en: 'OK.' }],
} });
const seat = () => ({ en: 'have a seat', say: 'have a *seat*', ipa: '/ˌhæv ə ˈsiːt/', pos: 'cụm từ', vi: 'mời ngồi', ex: [['Come in and have a seat.', 'Mời vào ngồi chơi.']], with: ['please have a seat', 'have a seat here'], lessons: ['a'] });
const miss = () => ({ en: 'miss', say: 'miss', ipa: '/mɪs/', pos: 'động từ', vi: 'lỡ', ex: [["Don't miss the train.", 'Đừng để lỡ tàu.']], with: ['miss a call', 'miss a class'], note: 'Quá khứ là “missed” /mɪst/.', forms: ['missed'], lessons: ['a'] });
const forget = () => ({ en: 'forget', say: 'for*get*', ipa: '/fɚˈɡet/', pos: 'động từ', vi: 'quên', ex: [['I forgot my keys.', 'Tôi quên chìa khóa.']], with: ['forget it', 'never forget'], forms: ['forgot'], lessons: ['a'] });
const run = (list: any[], lessons = [lesson()]) => checkWords([{ file: 'thu.json', data: list }], lessons);

describe('kiểm tra từ điển', () => {
  it('từ điển đúng thì không báo gì, và chia đúng theo bài', () => {
    const { errors, byLesson, cover } = run([forget(), seat(), miss()]);
    expect(errors).toEqual([]);
    expect(byLesson.get('a')!.map((w: any) => w.en)).toEqual(['have a seat', 'miss', 'forget']); // theo thứ tự trong bài
    expect(byLesson.get('a')![0]).not.toHaveProperty('lessons');
    expect(cover.get('a')).toEqual({ words: 3, long: 3, has: 3 });
  });
  it('gặp lại ở bài khác: chỉ khi cùng một mục từ', () => {
    const at = (w: any) => ({ ...w, lessons: ['a', 'b'] });
    const { errors, byLesson } = run([at(seat()), at(miss()), at(forget())], [lesson(), lesson('b', 'Bài B', 2)]);
    expect(errors).toEqual([]);
    expect(byLesson.get('b')![0].more).toEqual([{ id: 'a', name: 'Bài A' }]);
  });
  it.each<[string, (l: any[]) => void]>([
    ['say khác en', (l) => { l[0].say = 'have the *seat*'; }],
    ['say thiếu chỗ nhấn', (l) => { l[0].say = 'have a seat'; }],
    ['say một âm tiết mà có dấu *', (l) => { l[1].say = '*miss*'; }],
    ['ipa thiếu dấu /', (l) => { l[1].ipa = 'mɪs'; }],
    ['ipa dùng chữ g thường', (l) => { l[2].ipa = '/fɚˈget/'; }],
    ['ipa thiếu dấu nhấn', (l) => { l[2].ipa = '/fɚɡet/'; }],
    ['ipa hai dấu nhấn chính', (l) => { l[0].ipa = '/ˈhæv ə ˈsiːt/'; }],
    ['ipa khác từ chính của bài', (l) => { l[1].ipa = '/miːs/'; }],
    ['từ loại lạ', (l) => { l[1].pos = 'verb'; }],
    ['ví dụ không có từ đó', (l) => { l[1].ex[0][0] = 'I was late.'; }],
    ['nghĩa còn tiếng Anh', (l) => { l[1].vi = 'miss mất'; }],
    ['bản dịch ví dụ còn tiếng Anh', (l) => { l[1].ex[0][1] = 'Đừng để lỡ train.'; }],
    ['có gạch ngang dài', (l) => { l[1].note = 'Lỡ — không phải nhớ.'; }],
    ['có chữ Hán', (l) => { l[1].vi = '错过'; }],
    ['cụm đi cùng quá ít', (l) => { l[1].with = ['miss a call']; }],
    ['dạng không có trong bài', (l) => { l[1].forms.push('misses'); }],
    ['từ không có trong bài', (l) => { l.push({ ...miss(), en: 'late', say: 'late', forms: undefined, ex: [['I am late.', 'Tôi đến muộn.']] }); }],
    ['bài không tồn tại', (l) => { l[1].lessons.push('khong-co'); }],
    ['hai mục giành cùng một chữ', (l) => { l.push({ ...miss(), vi: 'nhớ' }); }],
    ['mục nằm trọn trong cụm dài hơn', (l) => { l.push({ ...seat(), en: 'have', say: 'have', ipa: '/hæv/' }); }],
    ['thiếu từ chính của bài', (l) => { l.splice(1, 1); }],
    ['quá ít câu tra được', (l) => { l.splice(2, 1); }],
  ])('bắt lỗi: %s', (_n, breakIt) => {
    const list: any[] = [seat(), miss(), forget()];
    breakIt(list);
    expect(run(list).errors.length).toBeGreaterThan(0);
  });
  it('ví dụ được dùng dạng chia đều và chen chữ, không nhận từ khác nghĩa', () => {
    const w = (en: string, forms?: string[]) => ({ ...miss(), en, forms }) as any;
    expect(uses(w('try on'), 'She tried the hat on.')).toBe(true);
    expect(uses(w('stop'), 'We stopped here.')).toBe(true);
    expect(uses(w('make coffee'), 'He is making coffee.')).toBe(true);
    expect(uses(w('send'), 'I sent it.')).toBe(false);
    expect(uses(w('car'), 'I care about it.')).toBe(false);
  });
  it('bộ từ điển thật hợp lệ', () => {
    const read = (dir: string) => readdirSync(dir).map((file) => ({ file, data: JSON.parse(readFileSync(dir + file, 'utf8')) }));
    const { errors, cover } = checkWords(read('content/words/'), read('content/lessons/'));
    expect(errors).toEqual([]);
    for (const l of read('content/lessons/')) if (l.data.level === 1) expect([l.data.id, cover.has(l.data.id)]).toEqual([l.data.id, true]);
  });
});
