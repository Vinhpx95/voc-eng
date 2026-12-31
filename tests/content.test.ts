import { expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { check } from '../scripts/check-content.mjs';
import { lessons } from '../src/lib/catalog';
import { clipName } from '../src/lib/clip';

const good = () => ({ file: 'hoi-lai.json', data: JSON.parse(readFileSync('content/lessons/hoi-lai.json', 'utf8')) });
it('bài thật hợp lệ', () => expect(check([good()])).toEqual([]));
it.each([
  ['trùng mã câu', (d: any) => { d.phrases[1].id = d.phrases[0].id; }],
  ['lẻ dấu *', (d: any) => { d.phrases[0].en += '*'; }],
  ['hội thoại gọi câu lạ', (d: any) => { d.talk[1].phrase = 'khong-co'; }],
  ['thiếu bản dịch', (d: any) => { d.phrases[2].vi = ''; }],
  ['câu sai trùng câu đúng', (d: any) => { d.phrases[0].bad = d.phrases[0].en.replaceAll('*', ''); }],
  ['thiếu phiên bản thứ hai', (d: any) => { delete d.talk2; }],
  ['câu không dùng ở hội thoại nào', (d: any) => { d.talk2 = d.talk; }],
  ['vừa có cấp vừa có chuyên đề', (d: any) => { d.pack = 'phong-van'; }],
  ['cấp 4 thiếu bài nói tự do', (d: any) => { d.level = 4; }],
])('bắt lỗi: %s', (_n, breakIt) => { const l = good(); breakIt(l.data); expect(check([l]).length).toBeGreaterThan(0); });

it('trang chính: mỗi bài có một câu chào lấy trong bài, có bản thu, và câu đáp lại đứng ngay sau nó', () => {
  for (const { id, hi, phrases } of lessons) {
    const l = JSON.parse(readFileSync(`content/lessons/${id}.json`, 'utf8'));
    expect([l.talk, l.talk2].some((t) => t.some((x: any, i: number) => x.en === hi.en && x.vi === hi.vi && t[i + 1]?.phrase === phrases[hi.to])), id).toBe(true);
    expect(existsSync(`public/audio/${clipName(hi)}.mp3`), id).toBe(true);
  }
  expect(lessons[0].hi.en).toBe('Hi! How are you?'); // người mới gặp câu này đầu tiên
});
