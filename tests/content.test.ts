import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { check } from '../scripts/check-content.mjs';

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
