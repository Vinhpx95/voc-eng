import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { html } from '../src/app/html';
import { allVi, chips, line, sentence as parts } from '../src/app/line';
import { find, parse, split, type LessonWord } from '../src/lib/words';

const word = (en: string, forms?: string[]): LessonWord => ({ en, say: en, ipa: '/x/', pos: 'danh từ', vi: `nghĩa của ${en}`, ex: [[en, 'x']], with: ['a', 'b'], ...(forms && { forms }) });
const sentence = (...a: Parameters<typeof parts>) => String(html`${parts(...a)}`);
const words = (...list: (string | [string, string[]])[]) => list.map((x) => (typeof x === 'string' ? word(x) : word(...x)));
/** Các đoạn tra được, viết dạng "chữ trong câu > mục từ". */
const hits = (text: string, list: LessonWord[]) => find(text, list).map((s) => `${text.slice(s.start, s.end)} > ${list[s.w].en}`);
/** Câu sau khi chia: từ tra được nằm trong [ ], chỗ nhấn nằm trong < >. */
const draw = (en: string, list: LessonWord[] = []) => split(en, list).map((p) => {
  const text = p.parts.map((x) => (x.hit ? `<${x.text}>` : x.text)).join('');
  return p.w === undefined ? text : `[${text}]`;
}).join('');

describe('tìm từ trong câu', () => {
  it('lấy cụm dài nhất, không lấy lại phần nằm trong cụm', () => {
    const list = words('seat', 'have a seat', 'have');
    expect(hits('Please have a seat. This seat is free.', list)).toEqual(['have a seat > have a seat', 'seat > seat']);
  });
  it('chỉ khớp nguyên từ', () => {
    const list = words('is', 'can', 'year', 'his', 'end');
    expect(hits('This is a first-year class. I can\'t. She can’t. Weekend.', list)).toEqual(['is > is']);
  });
  it('dấu câu và ngoặc kép sát từ không cản', () => {
    const list = words('check-out', 'mean', 'soup');
    expect(hits('What does “check-out” mean? (Soup!)', list)).toEqual(['check-out > check-out', 'mean > mean', 'Soup > soup']);
  });
  it('dấu nháy thẳng và nháy cong là một, chữ hoa và chữ thường là một', () => {
    const list = words("don't worry", "you're welcome");
    expect(hits('Don’t worry. YOU\'RE WELCOME.', list)).toEqual(["Don’t worry > don't worry", "YOU'RE WELCOME > you're welcome"]);
  });
  it('cụm bị tách và dạng đã chia tìm theo forms', () => {
    const list = words(['turn off', ['turn it off']], ['forget', ['forgot']]);
    expect(hits('Turn it off. You forgot to turn off the light.', list)).toEqual(['Turn it off > turn off', 'forgot > forget', 'turn off > turn off']);
  });
  it('một từ xuất hiện nhiều lần thì chỗ nào cũng tra được', () => {
    expect(hits('Coffee? I love coffee.', words('coffee'))).toHaveLength(2);
  });
});

describe('chia câu theo từ và chỗ nhấn', () => {
  it('đọc dấu * đúng vị trí, dấu lẻ không làm mất chữ', () => {
    expect(parse('I *think* I\'m *lost*.')).toEqual({ text: "I think I'm lost.", marks: [[2, 7], [12, 16]] });
    expect(parse('a *b').text).toBe('a b');
  });
  it('chỗ nhấn nằm trong từ', () => expect(draw('Is it *far* from the *hos*pital?', words('hospital', 'far'))).toBe('Is it [<far>] from the [<hos>pital]?'));
  it('chỗ nhấn bao trọn cả từ lẫn chữ ngoài từ', () => expect(draw('*Take care of* it.', words('care'))).toBe('<Take >[<care>]< of> it.'));
  it('chỗ nhấn và từ cắt chéo nhau ở cả hai đầu', () => {
    expect(draw('I\'ll *pick you* up *at six*.', words('you up at'))).toBe("I'll <pick >[<you> up <at>]< six>.");
  });
  it('chỗ nhấn dính liền nhau và sát mép từ', () => expect(draw('*A**B* C', words('b'))).toBe('<A><B> C'));
  it('không có từ thì câu vẫn nguyên', () => { expect(draw('*Hello* there.')).toBe('<Hello> there.'); expect(split('')).toEqual([]); });
  it('mọi câu của mọi bài ghép lại đúng nguyên văn và đúng chỗ nhấn', () => {
    const J = (f: string) => JSON.parse(readFileSync(f, 'utf8'));
    const dicts = new Set(readdirSync('src/generated/words'));
    let checked = 0;
    for (const f of readdirSync('content/lessons')) {
      const l = J(`content/lessons/${f}`), list: LessonWord[] = dicts.has(f) ? J(`src/generated/words/${f}`) : [];
      for (const t of [...l.phrases, ...l.talk, ...(l.talk2 ?? [])]) {
        if (!t.en) continue;
        const pieces = split(t.en, list), flat = pieces.flatMap((p) => p.parts), { text, marks } = parse(t.en);
        expect(flat.map((x) => x.text).join('')).toBe(text);
        expect(flat.filter((x) => x.hit).map((x) => x.text).join('')).toBe(marks.map(([a, b]) => text.slice(a, b)).join(''));
        for (const p of pieces) expect(text.startsWith(p.parts.map((x) => x.text).join(''), p.at)).toBe(true);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(2000);
  });
});

describe('dựng câu thoại', () => {
  const dict = { id: 'bai', words: words('seat', ['take care of', ['take care of it']]) };
  const row = { id: 3, me: false, en: 'Have a <b>seat</b>, "Tom".', vi: 'Mời <i>ngồi</i>.', open: false };
  it('nội dung bài được thoát ký tự', () => {
    const s = String(line(row, dict));
    expect(s).not.toMatch(/<b>|<i>/);
    expect(s).toContain('aria-label="Nghe: Have a &#60;b&#62;seat');
  });
  it('từ tra được là nút bấm giữa câu, có khóa và mã riêng', () => {
    const s = sentence('Take a *seat*.', dict, 'c1');
    expect(s).toBe('Take a <span class="w" id="c1-7" data-w="bai.0" role="button" tabindex="0" aria-haspopup="dialog">seat</span>.');
    expect(sentence('Take a *seat*.', dict, 'c1', { stress: true })).toContain('><u>seat</u></span>');
  });
  it('trang đọc chưa chạy JavaScript thì từ chỉ là chữ thường', () => expect(sentence('A seat.', dict, 'c1', { still: true })).not.toMatch(/role=|tabindex/));
  it('bản dịch của từng câu ẩn hiện riêng, nhãn nút đổi theo', () => {
    const shut = String(line(row, dict)), open = String(line({ ...row, open: true }, dict));
    expect(shut).toMatch(/aria-expanded="false" aria-label="Xem bản dịch: [^>]*><svg/); expect(shut).toMatch(/<p class="vi" hidden>/);
    expect(open).toMatch(/aria-expanded="true" aria-label="Ẩn bản dịch: [^>]*><svg/); expect(open).toMatch(/<p class="vi" >/);
    expect(String(allVi(false))).toContain('Hiện hết bản dịch'); expect(String(allVi(true))).toContain('Ẩn hết bản dịch');
  });
  it('câu đang đọc và người nói', () => {
    expect(String(line({ ...row, now: true, me: true, who: 'Bạn' }, dict))).toMatch(/^<div class="bub b now"[^>]*><span class="sr">Bạn: <\/span>/);
    expect(String(line(row, dict))).toMatch(/^<div class="bub a"/);
  });
  it('bài chưa có từ điển vẫn dựng được', () => expect(String(line(row))).not.toContain('data-w'));
  it('thẻ từ dưới câu: mỗi mục một lần, thêm từ chính của câu dù không nằm trong câu', () => {
    const keys = (en: string, own: string) => [...String(chips(en, own, dict, 'the')).matchAll(/data-w="bai\.(\d)"/g)].map((m) => +m[1]);
    expect(keys('This seat, that *seat*.', 'seat')).toEqual([0]);
    expect(keys('This seat.', 'Take care of')).toEqual([0, 1]);
    expect(String(chips('Hello.', 'hello', dict, 'the'))).toBe('false');
  });
});
