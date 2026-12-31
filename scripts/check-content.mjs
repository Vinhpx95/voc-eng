// Kiểm tra content/lessons/*.json, content/words/*.json và content/voices.json, rồi sinh src/generated/index.json
// và từ điển riêng của từng bài src/generated/words/<bài>.json. Có lỗi thì dừng, không ghi gì.
import { existsSync, readFileSync, readdirSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cast, clipName, lessonSays, plain, wordSays } from '../src/lib/clip.ts';
import { find, norm, surfaces } from '../src/lib/words.ts';

const root = new URL('../', import.meta.url);
const GROUPS = ['chung', 'hoc', 'lam'];
const PACKS = ['phong-van', 'hop-hanh', 'trinh-bay'];

/** Câu linh vật nói ở trang chính trước khi vào bài: câu mở đầu của người kia, ở hội thoại đầu tiên mà người kia nói trước.
    Vài bài phải chọn tay, vì câu mở đầu tách riêng ra thì dài hoặc cụt: [hội thoại, dòng thứ mấy tính từ 0]. */
const PICK = { 'hoi-lai': ['talk', 2], 'vao-muon': ['talk', 1], 'bao-tre': ['talk2', 1], 'hop-xin-y-kien': ['talk', 2] };
export function greeting(l) {
  const [key, i] = PICK[l.id] ?? [['talk', 'talk2'].find((k) => l[k]?.[0]?.en), 0], line = l[key]?.[i], reply = l[key]?.[i + 1]?.phrase;
  // to: câu người học dùng để đáp lại là câu thứ mấy trong bài
  return line?.en && reply ? { en: line.en, vi: line.vi, by: line.by, to: l.phrases.findIndex((p) => p.id === reply) } : undefined;
}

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
    if (!greeting(l)) err('chưa có câu chào ở trang chính: chọn một câu của người kia đứng ngay trước lời người học, rồi ghi vào PICK');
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

/* ---------- Từ điển ---------- */
const POS = ['danh từ', 'động từ', 'tính từ', 'trạng từ', 'đại từ', 'giới từ', 'liên từ', 'từ để hỏi', 'số từ', 'thán từ', 'cụm từ', 'câu nói'];
/** Ít nhất ngần này phần các câu từ 4 chữ phải có một từ tra được. */
const COVER = 0.75;
// Âm dùng trong phiên âm Mỹ của cả bộ bài. Ngoài bảng này là gõ nhầm (ví dụ chữ g thường thay cho ɡ).
const IPA = /^\/[ˈˌ abdefhijklmnoprstuvwzæðŋɑɔəɚɝɡɪʃʊʌʒθː]+\/$/;
const VOWEL = /aɪ|aʊ|eɪ|oʊ|ɔɪ|[iuɑɔɝ]ː|[iueæɑɔəɚɝɪʊʌ]/g;
const CJK = /[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/, DASH = /[–—]/;
// Một tiếng Việt: phụ âm đầu, rồi nguyên âm kèm phụ âm cuối, hoặc vần mở. Tiếng nào không khớp là chữ nước ngoài còn sót.
const SYLLABLE = new RegExp('^(?:ngh|ng|nh|gh|gi|kh|ph|th|tr|ch|qu|[bcdđghklmnprstvx])?(?:(?:uyê|yê|iê|uô|ươ|oa|oă|oe|uâ|uê|uy|[aăâeêioôơuưy])(ch|ng|nh|[cmnpt])'
  + '|uya|uyu|iêu|yêu|oai|oay|oao|oeo|uây|uôi|ươi|ươu|ai|ao|au|ay|âu|ây|eo|êu|ia|iu|oa|oe|oi|ôi|ơi|ua|uê|ui|uơ|uy|ưa|ưi|ưu|[aeêioôơuưy])$');
const ENGLISH = new Set(['the', 'then', 'them', 'on', 'he', 'am', 'pen', 'men', 'ten', 'run', 'sun', 'phone']);
const LOAN = new Set(['email', 'marketing', 'online', 'facebook', 'taxi', 'wi-fi', 'web', 'video', 's', 'm', 'l', 'mic', 'micro', 'sofa', 'pizza', 'app', 'jazz', 'tennis', 'internet', 'tivi', 'vali', 'vest', 'anna', 'tom', 'nam', 'mai', 'lan', 'linh']);
function foreign(vi) {
  // Trong lời giải thích, tiếng Anh nằm trong “…” và phiên âm nằm trong /…/ là đúng chỗ.
  const words = vi.replace(/“[^”]*”/g, ' ').replace(/\/[^/]+\//g, ' ').toLowerCase().match(/[\p{L}-]+/gu) ?? [];
  return words.filter((w) => !LOAN.has(w)).flatMap((w) => w.split('-')).filter((w) => {
    if (!w || LOAN.has(w)) return false;
    const d = w.normalize('NFD'), m = d.replace(/[\u0300\u0301\u0303\u0309\u0323]/g, '').normalize('NFC').match(SYLLABLE);
    return !m || ENGLISH.has(w) || (/^(ch|[cpt])$/.test(m[1] ?? '') && !/[\u0301\u0323]/.test(d)); // vần tận cùng c, ch, p, t luôn mang dấu sắc hoặc nặng
  });
}
/** Bỏ dấu nhấn, và coi /ər/ với /ɚ/ là một, để so phiên âm. */
const flat = (ipa) => ipa.replace(/[/ˈˌ]/g, '').replace(/ər/g, 'ɚ');
/** Câu ví dụ có dùng từ này không: đúng nguyên văn, hoặc từng chữ ở dạng chia đều (-s, -ed, -ing), có thể xen vài chữ ở giữa. */
export function uses(w, sentence) {
  if (find(sentence, [w]).length) return true;
  const said = norm(sentence).match(/[\p{L}\p{N}'-]+/gu) ?? [];
  const same = (a, b) => a === b || ['s', 'es', 'd', 'ed', 'ing'].some((x) => b === a + x || b === a.replace(/e$/, '') + x || b === a.replace(/y$/, 'i') + x || b === a + a.at(-1) + x);
  return surfaces(w).some((form) => {
    let from = 0;
    for (const [k, x] of norm(form).split(' ').entries()) {
      const at = said.findIndex((y, i) => i >= from && (!k || i <= from + 3) && same(x, y));
      if (at < 0) return false;
      from = at + 1;
    }
    return true;
  });
}

/** Kiểm tra từ điển theo nội dung bài. Trả về lỗi, từ điển của từng bài và tỉ lệ câu có từ tra được. */
export function checkWords(files, lessons) {
  const errors = [], byId = new Map(lessons.map((l) => [l.data.id, l.data])), per = new Map(), hits = new Map();
  for (const { file, data } of files) {
    if (!Array.isArray(data)) { errors.push(`${file}: phải là một danh sách`); continue; }
    for (const w of data) {
      const err = (m) => errors.push(`${file}, ${w.en ?? '?'}: ${m}`);
      const text = (v, name, vi) => {
        if (typeof v !== 'string' || !v.trim()) return void err(`thiếu ${name}`);
        if (v !== v.trim() || /\s\s/.test(v)) err(`${name} thừa khoảng trắng`);
        if (DASH.test(v)) err(`${name} có gạch ngang dài`);
        if (CJK.test(v)) err(`${name} có chữ Hán`);
        const bad = vi ? foreign(v) : v.match(/[^\x20-\x7eé“”’]/g) ?? [];
        if (bad.length) err(`${name} còn ${vi ? 'tiếng Anh' : 'ký tự lạ'}: ${bad.join(' ')}`);
        return true;
      };
      const list = (v, name, min, max) => (Array.isArray(v) && v.length >= min && v.length <= max && new Set(v.map(String)).size === v.length) || void err(`${name} cần ${min}–${max} mục, không trùng nhau`);
      if (![text(w.en, 'en'), text(w.say, 'say'), text(w.ipa?.replace(/[^\x20-\x7e]/g, 'x'), 'ipa'), text(w.vi, 'vi', true)].every(Boolean)) continue;
      const many = (w.ipa.match(VOWEL) ?? []).length > 1;
      if (!IPA.test(w.ipa)) err('ipa phải nằm trong /…/ và chỉ dùng ký hiệu phiên âm Mỹ');
      if ((w.ipa.match(/ˈ/g) ?? []).length !== +many) err(many ? 'ipa cần đúng một dấu nhấn chính ˈ' : 'ipa một âm tiết thì không ghi dấu nhấn');
      if (plain(w.say) !== w.en) err('say phải giống en, chỉ thêm dấu *');
      if (!(many ? /^[^*]*\*[^*]+\*[^*]*$/ : /^[^*]+$/).test(w.say)) err(many ? 'say cần đúng một chỗ nhấn *…*' : 'say một âm tiết thì không cần dấu *');
      if (!POS.includes(w.pos)) err(`pos phải là một trong: ${POS.join(', ')}`);
      if (w.note !== undefined) text(w.note, 'note', true);
      if (list(w.ex, 'ex', 1, 2)) for (const [en, vi] of w.ex) {
        if (text(en, 'ví dụ') && !uses(w, en)) err(`ví dụ chưa dùng từ này: ${en}`);
        text(vi, 'bản dịch ví dụ', true);
      }
      if (list(w.with, 'with', 2, 3)) w.with.forEach((x) => text(x, 'with'));
      if (w.forms !== undefined && list(w.forms, 'forms', 1, 9)) for (const f of w.forms) { text(f, 'forms'); if (norm(f) === norm(w.en)) err('forms không cần ghi lại en'); }
      if (!list(w.lessons, 'lessons', 1, 999)) continue;
      for (const id of w.lessons) if (byId.has(id)) per.set(id, [...(per.get(id) ?? []), w]); else err(`không có bài ${id}`);
    }
  }
  const cover = new Map();
  for (const [id, words] of per) {
    const l = byId.get(id), err = (m) => errors.push(`từ điển bài ${id}: ${m}`), own = l.phrases.map((p) => p.word), first = new Map();
    const mine = new Map();
    for (const w of words) for (const s of surfaces(w).map(norm)) {
      if (mine.has(s)) err(`“${s}” thuộc hai mục từ`);
      mine.set(s, w);
    }
    const lines = [...l.phrases, ...l.talk, ...(l.talk2 ?? [])].filter((t) => t.en).map((t) => plain(t.en));
    let long = 0, has = 0;
    for (const [n, text] of lines.entries()) {
      const spans = find(text, words);
      for (const s of spans) {
        const w = words[s.w];
        if (!first.has(w)) first.set(w, n * 1000 + s.start);
        hits.set(w, (hits.get(w) ?? new Set()).add(norm(text.slice(s.start, s.end))));
      }
      if (text.split(/\s+/).length >= 4) { long++; if (spans.length) has++; }
    }
    for (const w of words) if (!first.has(w) && !own.some((o) => norm(o.en) === norm(w.en))) err(`không câu nào dùng “${w.en}”, hoặc đã nằm trọn trong cụm dài hơn`);
    for (const o of own) {
      const same = words.find((w) => norm(w.en) === norm(o.en));
      if (same ? flat(same.ipa) !== flat(o.ipa) : !words.some((w) => first.has(w) && flat(w.ipa).includes(flat(o.ipa)) && surfaces(w).some((s) => norm(s).includes(norm(o.en))))) err(same ? `phiên âm của “${o.en}” khác trong bài: ${same.ipa} và ${o.ipa}` : `thiếu từ chính “${o.en}”`);
    }
    if (has < long * COVER) err(`mới có ${has}/${long} câu dài có từ tra được`);
    cover.set(id, { words: words.length, long, has });
    words.sort((a, b) => (first.get(a) ?? 1e9) - (first.get(b) ?? 1e9));
  }
  for (const [w, seen] of hits) for (const f of w.forms ?? []) if (!seen.has(norm(f))) errors.push(`${w.en}: không bài nào có dạng “${f}”`);
  // Từ điển từng bài, kèm tối đa hai bài gần nhất cũng dùng đúng nghĩa này.
  const byLesson = new Map([...per].map(([id, words]) => [id, words.map(({ lessons: at, ...w }) => {
    const near = at.filter((x) => x !== id && byId.has(x)).map((x) => byId.get(x)).sort((a, b) => Math.abs(a.order - byId.get(id).order) - Math.abs(b.order - byId.get(id).order)).slice(0, 2);
    return near.length ? { ...w, more: near.map((l) => ({ id: l.id, name: l.name })) } : w;
  })]));
  return { errors, byLesson, cover };
}

/* ---------- Giọng đọc ---------- */
/** Bảng phân vai: đủ bài, đủ câu, và người kia không trùng giọng với người học. */
export function checkVoices(v, lessons) {
  const errors = lessons.flatMap(({ data: l }) => {
    const [me = '', ...others] = (v.cast[l.id] ?? '').split(' '), say = others.join('');
    if (me.length !== 1 || others.length !== 2) return `${l.id}: cần ghi "<giọng người học> <người kia ở talk> <ở talk2>"`;
    return [
      [...me + say].some((c) => !v.voices[c]) && 'có chữ không phải là giọng nào',
      say.includes(me) && 'người kia trùng giọng với người học',
      ...[l.talk, l.talk2 ?? []].map((talk, i) => { const n = talk.filter((t) => t.en).length; return ![1, n].includes(others[i].length) && `talk${i ? 2 : ''} có ${n} câu của người kia nhưng ghi ${others[i].length} giọng`; }),
    ].filter(Boolean).map((m) => `${l.id}: ${m}`);
  });
  if (!v.voices[v.word]) errors.push('word phải là một giọng');
  const ids = new Set(lessons.map((l) => l.data.id));
  return [...errors, ...Object.keys(v.cast).filter((id) => !ids.has(id)).map((id) => `không có bài ${id}`)].map((m) => `voices.json, ${m}`);
}

/** Bảng say trong voices.json: {đoạn chữ: [từ giọng máy đọc sai, phiên âm, hệ số đọc chậm]}. Sửa câu trong bài mà quên bảng này thì máy lại đọc sai, nên đoạn nào không còn trong bài thì báo. text: chữ của mọi bài và mục từ. */
export const checkSay = (say, text) => Object.entries(say).flatMap(([part, [word, ipa, ease = 1]]) => [
  !part.includes(word) && `không có chữ "${word}"`,
  !text.includes(part) && 'không còn trong bài nào',
  (!ipa || /[a-z]{2}\d|[<>"&]/.test(ipa)) && 'phiên âm phải viết bằng IPA',
  !(ease >= .8 && ease <= 1) && 'hệ số đọc chậm phải từ 0.8 đến 1',
].filter(Boolean).map((m) => `voices.json, say, "${part}": ${m}`));

const read = (dir) => (existsSync(dir) ? readdirSync(dir) : []).filter((f) => f.endsWith('.json')).map((file) => {
  try { return { file, data: JSON.parse(readFileSync(new URL(file, dir), 'utf8')) }; }
  catch (e) { console.error(`${file}: JSON hỏng (${e.message})`); process.exit(1); }
});
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const lessons = read(new URL('content/lessons/', root));
  const words = read(new URL('content/words/', root)), dict = checkWords(words, lessons);
  const voices = JSON.parse(readFileSync(new URL('content/voices.json', root), 'utf8'));
  const text = [...lessons, ...words].map((f) => plain(JSON.stringify(f.data))).join('\n');
  const errors = [...check(lessons), ...dict.errors, ...checkVoices(voices, lessons), ...checkSay(voices.say, text)];
  if (errors.length) { console.error(errors.join('\n')); console.error(`\n${errors.length} lỗi, chưa ghi gì.`); process.exit(1); }
  const sound = new URL('public/audio/', root), clips = new Set(existsSync(sound) ? readdirSync(sound) : []);
  const lack = (says) => says.filter((x) => !clips.has(`${clipName(x)}.mp3`)).length;
  const index = lessons.map((l) => l.data).sort((a, b) => a.order - b.order)
    .map((l) => {
      // Chỉ dùng bản thu khi cả bài đã đủ: lẫn hai loại giọng trong một hội thoại nghe rất chói, và iPhone có thể chặn giọng của máy sau một lần tải hỏng.
      const { id, level, pack, group, name, place, phrases } = l, voice = voices.cast[id], short = lack(lessonSays(cast(l, voice)));
      if (short && short <= l.phrases.length) console.log(`Bài ${id} thiếu ${short} bản thu nên sẽ đọc bằng giọng của máy. Thu thêm: npm run web:audio -- ${id}`);
      return { id, level, pack, group, name, place, phrases: phrases.map((p) => p.id), voice, clip: !short || undefined, hi: greeting(cast(l, voice)) };
    });
  mkdirSync(new URL('src/generated/', root), { recursive: true });
  writeFileSync(new URL('src/generated/index.json', root), JSON.stringify(index));
  // Chỉ ghi file thật sự đổi, để máy đang mở web thử không phải tải lại, và hai lệnh chạy cùng lúc không giẫm nhau.
  const out = new URL('src/generated/words/', root), keep = new Set();
  mkdirSync(out, { recursive: true });
  let heard = 0;
  for (const [id, list] of dict.byLesson) {
    const at = new URL(`${id}.json`, out), text = JSON.stringify(list.map((w) => { const by = voices.word, ok = !lack(wordSays({ ...w, by })); heard += ok; return ok ? { ...w, by, clip: true } : w; }));
    keep.add(`${id}.json`);
    if (!existsSync(at) || readFileSync(at, 'utf8') !== text) writeFileSync(at, text);
  }
  for (const f of readdirSync(out)) if (!keep.has(f)) rmSync(new URL(f, out));
  const all = [...dict.cover.values()], sum = (k) => all.reduce((n, c) => n + c[k], 0);
  console.log(`${index.length} bài, ${index.flatMap((l) => l.phrases).length} câu: hợp lệ`);
  if (all.length) console.log(`Từ điển: ${words.flatMap((f) => f.data).length} mục từ cho ${all.length}/${index.length} bài, ${sum('has')}/${sum('long')} câu từ 4 chữ có từ tra được`);
  console.log(`Giọng thu sẵn: ${index.filter((l) => l.clip).length}/${index.length} bài, ${heard}/${sum('words')} lượt tra từ`);
  if (process.argv.includes('--chi-tiet')) for (const [id, c] of dict.cover) console.log(`  ${id}: ${c.words} mục từ, ${c.has}/${c.long} câu dài`);
}
