// Kiểm tra content/lessons/*.json rồi sinh src/generated/index.json.
// Có lỗi thì dừng, không ghi gì.
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const GROUPS = ['chung', 'hoc', 'lam'];
const PACKS = ['phong-van', 'hop-hanh', 'trinh-bay'];
const plain = (s) => s.replaceAll('*', '');

/** Trả về danh sách lỗi của toàn bộ bài. */
export function check(lessons) {
  const errors = [];
  const lessonIds = new Set();
  const phraseIds = new Map();
  const orders = new Set();
  const sentences = new Map();
  for (const { file, data: l } of lessons) {
    const err = (m) => errors.push(`${file}: ${m}`);
    const text = (v, name) => {
      if (typeof v !== 'string' || !v.trim()) err(`thiếu ${name}`);
      else if (v !== v.trim()) err(`${name} thừa khoảng trắng ở đầu hoặc cuối`);
    };
    if (file !== `${l.id}.json`) err('tên file phải trùng với id');
    if (!/^[a-z0-9-]+$/.test(l.id ?? '')) err('id chỉ gồm chữ thường, số và gạch nối');
    if (lessonIds.has(l.id)) err('trùng id bài');
    lessonIds.add(l.id);
    if (!Number.isInteger(l.order) || orders.has(l.order)) err('order thiếu hoặc trùng bài khác');
    orders.add(l.order);
    if (l.pack ? !PACKS.includes(l.pack) || l.level : ![1, 2, 3, 4, 5].includes(l.level)) err('cần đúng một trong hai: level 1–5 hoặc pack hợp lệ');
    if (!GROUPS.includes(l.group)) err('group phải là chung, hoc hoặc lam');
    for (const k of ['name', 'place', 'who']) text(l[k], k);

    const here = new Set();
    if (!Array.isArray(l.phrases) || l.phrases.length < 4 || l.phrases.length > 8) err('mỗi bài cần 4–8 câu');
    for (const p of l.phrases ?? []) {
      const at = `câu ${p.id}`;
      if (!/^[a-z0-9-]+$/.test(p.id ?? '')) err(`${at}: mã không hợp lệ`);
      if (phraseIds.has(p.id)) err(`${at}: trùng mã với ${phraseIds.get(p.id)}`);
      phraseIds.set(p.id, file);
      here.add(p.id);
      for (const k of ['cue', 'en', 'vi', 'tip']) text(p[k], `${at}: ${k}`);
      for (const k of ['en', 'ipa', 'vi']) text(p.word?.[k], `${at}: word.${k}`);
      if (p.word?.ipa && !/^\/.+\/$/.test(p.word.ipa)) err(`${at}: ipa phải nằm trong /…/`);
      const stars = (p.en?.match(/\*/g) ?? []).length;
      if (!stars || stars % 2) err(`${at}: dấu * đánh dấu chỗ nhấn phải có và đi theo cặp`);
      const same = plain(p.en ?? '').toLowerCase();
      if (sentences.has(same)) err(`${at}: trùng nội dung với câu ${sentences.get(same)}`);
      sentences.set(same, p.id);
      if (p.bad !== undefined) {
        text(p.bad, `${at}: bad`);
        if (p.bad === plain(p.en ?? '')) err(`${at}: câu sai trùng câu đúng`);
      }
    }
    if (!l.talk2) err('cần talk2 (phiên bản hội thoại thứ hai)');
    if (l.level >= 4 || l.free !== undefined) text(l.free, 'free (bài nói tự do)');
    const all = new Set();
    for (const [name, talk] of Object.entries({ talk: l.talk ?? [], ...(l.talk2 ? { talk2: l.talk2 } : {}) })) {
      const used = new Set();
      for (const t of talk) {
        if (t.phrase) {
          if (!here.has(t.phrase)) err(`${name} dùng câu lạ: ${t.phrase}`);
          if (used.has(t.phrase)) err(`${name} lặp câu ${t.phrase}`);
          used.add(t.phrase); all.add(t.phrase);
        } else { text(t.en, `${name}.en`); text(t.vi, `${name}.vi`); }
      }
      if (used.size < 3) err(`${name} cần ít nhất 3 lượt của người học`);
    }
    if (l.talk2) for (const id of here) if (!all.has(id)) err(`câu ${id} không xuất hiện trong hội thoại nào`);
  }
  return errors;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = new URL('content/lessons/', root);
  const lessons = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    try { lessons.push({ file, data: JSON.parse(readFileSync(new URL(file, dir), 'utf8')) }); }
    catch (e) { console.error(`${file}: JSON hỏng (${e.message})`); process.exit(1); }
  }
  const errors = check(lessons);
  if (errors.length) { console.error(errors.join('\n')); console.error(`\n${errors.length} lỗi, chưa ghi gì.`); process.exit(1); }
  const index = lessons.map((l) => l.data).sort((a, b) => a.order - b.order)
    .map(({ id, level, pack, group, name, place, phrases }) => ({ id, level, pack, group, name, place, phrases: phrases.map((p) => p.id) }));
  mkdirSync(new URL('src/generated/', root), { recursive: true });
  writeFileSync(new URL('src/generated/index.json', root), JSON.stringify(index));
  console.log(`${index.length} bài, ${index.flatMap((l) => l.phrases).length} câu: hợp lệ`);
}
