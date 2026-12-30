import { groupName, lessonById, lessonOf, lessons, levels, loadLesson, loadWords, packs } from '../lib/catalog';
import * as P from '../lib/progress';
import { record, type Recording } from '../lib/recorder';
import { Session } from '../lib/session';
import { hush, plain, playClip, ready, speak, type Say } from '../lib/speech';
import { topic } from '../lib/topics';
import type { LessonMeta, Line, Track } from '../lib/types';
import { base, preview, site } from '../site';
import * as cloud from './cloud';
import * as dict from './dict';
import { html, icons, Safe } from './html';
import { allVi, chips, line, sentence, type Dict } from './line';
import khen from '../../linh-vat/svg/khen.svg?raw';
import { scene } from './scene';
import { now, onOtherTab, replace, reset, save, skipDay, state } from './store';

const mascot = new Safe(khen.replace('<svg ', '<svg class="mascot" aria-hidden="true" '));
const app = document.getElementById('app')!;
const live = document.getElementById('live')!;
type View = 'hom-nay' | 'bai-hoc' | 'tien-do' | 'hoc' | 'dang-nhap';

let view: View = 'hom-nay';
let session: Session | null = null;
let undo: (() => void) | null = null;
let note = '';
let sure = '';           // nút xóa vừa bấm lần đầu
let want: LessonMeta | undefined; // bài đang chờ đăng nhập
let signing = false;
let tab = '';           // cấp hoặc chuyên đề đang xem ở trang Bài học
let opened = '';        // bài đang mở danh sách câu
let levelUp = 0;
let playing = -1;       // dòng đang được đọc
let running = false;    // đang phát cả hội thoại
let heard = false;      // đã nghe hội thoại
let viAll = false;      // hiện sẵn bản dịch của mọi dòng
const viOdd = new Set<number>(); // các dòng làm khác viAll
let dicts = new Map<string, Dict>(); // từ điển của các bài trong buổi này
let rec: Recording | null = null;
let recBusy = false;
let mine = '';          // bản thu bài nói tự do, giữ đến khi rời bài
const FREE_MS = 60_000;

const inDays = (d: number) => (d <= 0 ? 'hôm nay' : d === 1 ? 'ngày mai' : `${d} ngày nữa`);
const bar = (got: number, all: number) => html`<span class="bar"><i style="width:${all ? (got / all) * 100 : 0}%"></i></span>`;
const say = (m: string) => { note = m; live.textContent = m; };
const noteBox = () => note && html`<p class="note">${note}</p>`;
const NO_VOICE = 'Máy này chưa phát được giọng đọc. Hãy mở trang bằng Chrome hoặc Safari.';

/** Bài cần đăng nhập mới học được. */
const gated = (l: LessonMeta) => cloud.enabled && !cloud.user() && !P.isTrial(l, lessons, state.track);

/* ---------- Ba trang chính ---------- */
function welcome() {
  const pick = (t: Track, name: string, sub: string) => html`<button class="pick" data-a="track" data-v="${t}"><strong>${name}</strong><span>${sub}</span></button>`;
  return html`<section class="hero"><div class="lead"><p class="brand">${site.name}</p><h1>Bạn cần nói tiếng Anh ở đâu?</h1><p>Chọn một, vào học thử luôn.</p>
  <div class="picks">${pick('lam', 'Ở chỗ làm', 'Họp, báo việc, gặp khách')}${pick('hoc', 'Ở trường', 'Hỏi bài, làm nhóm, thuyết trình')}${pick('ca', 'Cả hai', 'Học hết mọi tình huống')}</div></div>${scene}</section>`;
}
function today() {
  if (!state.track) return welcome();
  const up = P.nextUp(state, lessons, now()), day = state.days[P.dayKey(now())] ?? { n: 0, r: 0 }, run = P.streak(state, now());
  const lv = levels[state.open - 1], lp = P.levelProgress(state, lessons, state.open);
  const [h, sub, cta, href] =
    up.kind === 'review' ? [`Ôn ${up.count} câu trước nhé`, `Khoảng ${up.minutes} phút, xong thì học tiếp bài mới.`, 'Ôn ngay', '#on']
    : up.kind === 'lesson' ? [up.lesson.name, `${up.lesson.place}. Khoảng ${up.minutes} phút.`, up.fresh ? 'Bắt đầu' : 'Học tiếp', `#hoc-${up.lesson.id}`]
    : ['Hôm nay bạn học xong rồi', 'Chưa có câu nào đến hạn. Muốn luyện thêm thì chọn một bài hoặc chuyên đề.', 'Xem các bài', '#bai-hoc'];
  return html`<section class="hero"><div class="lead"><p class="brand">${site.name}</p><p class="over">${up.kind === 'review' ? 'Đến hạn ôn' : up.kind === 'lesson' ? (up.fresh ? 'Bài tiếp theo' : 'Bài đang dở') : 'Nghỉ ngơi'}</p><h1>${h}</h1><p>${sub}</p>
  <a class="btn me big" href="${href}">${cta}</a></div>${scene}</section>
  <section class="pad stack home">${noteBox()}
  <div class="stat"><div><strong>${day.n}/${P.GOAL}</strong><span>câu mới hôm nay</span></div><div><strong>${run}</strong><span>ngày liên tiếp</span></div></div>
  <a class="tile" href="#bai-hoc"><span class="split"><strong>Cấp ${lv.n}: ${lv.name}</strong><span>${lp.got}/${lp.total}</span></span>${bar(lp.got, lp.total)}
  <small>${state.open < levels.length ? (lp.left ? `Qua thêm ${lp.left} câu để mở cấp ${lv.n + 1}` : `Đã đủ để mở cấp ${lv.n + 1}`) : 'Cấp cao nhất hiện có'}</small></a></section>`;
}

function row(l: LessonMeta, locked = false) {
  const n = P.countPassed(state, l.phrases), all = l.phrases.length, isOpen = opened === l.id, ok = P.finished(state, l), gate = gated(l), trial = cloud.enabled && !cloud.user() && !gate && !locked, icon = topic(l);
  return html`<li class="lesson"><div class="line">
  <${new Safe(locked ? 'div' : 'a')} class="main" ${new Safe(locked ? 'aria-disabled="true"' : `href="#hoc-${l.id}"`)}><span class="ico ${icon.tint}">${new Safe(icon.svg)}</span><span class="what"><strong>${l.name}</strong>${(l.pack || l.group !== 'chung') && html`<small>${l.pack ? l.place : groupName[l.group]}</small>`}${trial && html`<small class="trial">Học thử</small>`}${n > 0 && n < all && bar(n, all)}</span></${new Safe(locked ? 'div' : 'a')}>
  ${locked || gate ? html`<span class="more">${icons.lock}${gate && !locked && html`<span class="sr">Cần đăng nhập</span>`}</span>` : html`<button class="more" data-a="peek" data-v="${l.id}" aria-expanded="${String(isOpen)}" aria-label="Xem các câu của bài ${l.name}">${ok ? icons.check : html`${n}/${all}`}</button>`}</div>
  ${isOpen && !locked && !gate && html`<ul class="marks" id="cau-${l.id}">${peek ? peek.map((p) => {
    const ok = P.passed(state, p.id), it = state.items[p.id];
    return html`<li><button class="tick" data-a="mark" data-v="${p.id}" aria-pressed="${String(ok)}" aria-label="${ok ? 'Bỏ dấu đã qua' : 'Đánh dấu đã qua'}: ${plain(p.en)}">${ok ? icons.check : ''}</button>
    <div><span lang="en">${plain(p.en)}</span><small>${p.vi}</small>${it && html`<small class="due">${it.s === 1 ? 'Đang học' : it.s === 3 ? 'Nhớ chắc' : 'Đã qua'}, ôn ${inDays(P.daysUntil(it.c.due, now()))}</small>`}</div></li>`;
  }) : html`<li><small>Đang mở…</small></li>`}</ul>`}</li>`;
}
let peek: { id: string; en: string; vi: string }[] | null = null;

function lessonsPage() {
  const cur = tab || String(state.open), n = Number(cur), pack = packs.find((p) => p.id === cur);
  const chip = (id: string, name: string, locked = false) => html`<button data-a="tab" data-v="${id}" aria-pressed="${String(id === cur)}">${locked && icons.lock}${name}</button>`;
  const list = pack ? lessons.filter((l) => l.pack === pack.id) : P.levelLessons(lessons, n, state.track);
  const locked = !pack && n > state.open, before = locked ? P.levelProgress(state, lessons, n - 1) : null;
  const head = pack ? [pack.name, 'Trình độ khoảng B1, mở sẵn cho người cần gấp.'] : [levels[n - 1].name, `Trình độ ${levels[n - 1].cefr}.`];
  return html`<section class="pad stack learn"><h1>Bài học</h1>
  <div class="chips" role="group" aria-label="Cấp và chuyên đề">${levels.map((l) => chip(String(l.n), `Cấp ${l.n}`, l.n > state.open))}${packs.map((p) => chip(p.id, p.name))}</div>
  <div class="stack"><div><h2>${head[0]}</h2><p class="mute">${head[1]}${before && ` Qua thêm ${before.left} câu ở cấp ${n - 1} để mở.`}</p></div>${noteBox()}
  ${locked && html`<button class="btn" data-a="jump" data-v="${n}">Tôi đã có nền, mở cấp ${n}</button>`}
  <ul class="lessons">${list.map((l) => row(l, locked))}</ul></div></section>`;
}

function progressPage() {
  const t = P.totals(state, lessons), pc = (n: number) => (n / t.all) * 100, d0 = now();
  const week = Array.from({ length: 7 }, (_, i) => { const d = new Date(d0); d.setDate(d.getDate() - 6 + i); const x = state.days[P.dayKey(d)]; return { d, n: x ? x.n + x.r : 0 }; });
  const top = Math.max(P.GOAL, ...week.map((w) => w.n)), names = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const num = (k: string, name: string, n: number) => html`<div><dt><i class="${k}"></i>${name}</dt><dd>${n}</dd></div>`;
  const tr = (v: Track, name: string) => html`<button data-a="track" data-v="${v}" aria-pressed="${String(state.track === v)}">${name}</button>`;
  return html`<section class="pad stack stats"><h1>Tiến độ</h1>${noteBox()}
  <div class="stack panel"><div class="mix" aria-hidden="true"><i class="m3" style="width:${pc(t.firm)}%"></i><i class="m2" style="width:${pc(t.passed)}%"></i><i class="m1" style="width:${pc(t.learning)}%"></i></div>
  <dl class="nums">${num('m3', 'Nhớ chắc', t.firm)}${num('m2', 'Đã qua', t.passed)}${num('m1', 'Đang học', t.learning)}${num('', 'Chưa học', t.fresh)}</dl>
  <h2>7 ngày qua</h2><ol class="week">${week.map((w) => html`<li><span>${w.n || ''}</span><i style="height:${(w.n / top) * 72}px"></i><small>${names[w.d.getDay()]}</small></li>`)}</ol></div>
  <div class="stack"><h2>Bạn đang học để dùng ở</h2><div class="seg">${tr('lam', 'Chỗ làm')}${tr('hoc', 'Trường')}${tr('ca', 'Cả hai')}</div>
  ${account()}
  <div class="split wrap"><button class="btn quiet" data-a="reset">${sure === 'reset' ? 'Bấm lần nữa để xóa hết' : 'Xóa tiến độ'}</button>${preview && html`<button class="btn quiet" data-a="skip">Tua sang ngày mai</button>`}</div>
  ${preview ? html`<p class="mute">Bản xem thử. Nội dung chưa có người giỏi tiếng Anh soát.</p>` : html`<p><a href="${base}bai/">Xem mọi bài dạng trang đọc</a></p>`}</div></section>`;
}

const google = () => html`<button class="google" data-a="login" ${new Safe(signing ? 'disabled' : '')}>${icons.google}<span>${signing ? 'Đang đăng nhập…' : 'Tiếp tục với Google'}</span></button>`;
const OPEN_OUTSIDE = 'Google không cho đăng nhập trong ứng dụng này. Hãy mở trang bằng Chrome hoặc Safari.';
function account() {
  const u = cloud.user();
  if (!cloud.enabled) return html`<p class="mute">Tiến độ chỉ lưu trên máy này. Xóa dữ liệu trình duyệt là mất.</p>`;
  if (!u) return html`<div class="account"><h2>Lưu tiến độ của bạn</h2><p>Đăng nhập để học mọi bài và học tiếp trên máy khác. Hiện tiến độ chỉ có ở máy này.</p>${cloud.inAppBrowser ? html`<p>${OPEN_OUTSIDE}</p>` : google()}</div>`;
  const st = { idle: 'Tiến độ được lưu vào tài khoản này.', busy: 'Đang lưu…', ok: 'Đã lưu tiến độ.', fail: 'Chưa lưu được lên mạng. Tiến độ vẫn còn trên máy này.' }[cloud.status];
  return html`<div class="account"><h2>Tài khoản</h2><p>${u.email}<br><span class="mute">${st}</span></p>${cloud.status === 'fail' && html`<button class="btn go" data-a="sync">Thử lưu lại</button>`}
  <div class="split wrap"><button class="btn quiet" data-a="logout">Đăng xuất</button><button class="btn quiet" data-a="erase">${sure === 'erase' ? 'Bấm lần nữa để xóa tài khoản' : 'Xóa tài khoản'}</button></div></div>`;
}
function loginPage() {
  return html`<section class="hero login">${mascot}<div class="lead"><p class="brand">${site.name}</p><h1>Đăng nhập để học tiếp</h1>
  <p>${want ? `Bài “${want.name}” cần đăng nhập. ` : ''}Tiến độ của bạn được giữ lại và học tiếp được trên máy khác.</p>${noteBox()}
  ${cloud.inAppBrowser ? html`<p class="note">${OPEN_OUTSIDE}</p>` : google()}
  <p><small>Web chỉ nhận tên, email và ảnh đại diện từ Google. Bản thu âm không rời khỏi máy bạn.</small></p>
  <a href="#bai-hoc">Xem các bài học thử</a></div></section>`;
}

/* ---------- Màn học ---------- */
function player() {
  const s = session!;
  const total = s.review ? s.ids.length : 3, at = s.review ? s.ids.length - new Set(s.queue).size : { listen: 0, cards: 1, role: 2, done: 3 }[s.step];
  const part = s.review ? `Còn ${s.queue.length} câu` : s.step === 'cards' ? `Học câu, đã qua ${P.countPassed(state, s.ids)}/${s.ids.length}` : s.step === 'role' ? `Đóng vai, lượt ${s.turn + 1}/${s.turns.length}` : 'Nghe trước';
  const [body, foot] = s.step === 'listen' ? listen(s) : s.step === 'cards' ? card(s) : s.step === 'role' ? role(s) : done(s);
  const inner = s.review || s.step !== 'cards' ? 0 : P.countPassed(state, s.ids) / s.ids.length;
  return html`<div class="player"><header><a class="icon" href="#hom-nay" aria-label="Thoát">${icons.close}</a>
  ${s.step !== 'done' && html`<div class="track"><span class="segs">${Array.from({ length: s.review ? 1 : total }, (_, i) => html`<b><i style="width:${s.review ? (at / total) * 100 : i < at ? 100 : i === at ? inner * 100 : 0}%"></i></b>`)}</span><small>${part}</small></div>
  <button class="icon" data-a="undo" aria-label="Quay lại câu trước" ${new Safe(undo ? '' : 'disabled')}>${icons.undo}</button>`}</header>
  <div class="body">${body}${noteBox()}</div><footer>${foot}</footer></div>`;
}
const sayRow = (id: string) => html`<div class="tools"><button data-a="say" data-v="${id}">${icons.sound}<span>Nghe</span></button><button data-a="slow" data-v="${id}">${icons.slow}<span>Chậm</span></button>
  <button data-a="rec" data-v="${id}" class="${rec ? 'rec' : ''}">${rec ? icons.stop : icons.mic}<span>${rec ? 'Dừng' : 'Thu âm'}</span></button></div>`;

const wordsOf = (id: string): Dict => dicts.get(id) ?? { id, words: [] };
const viOpen = (i: number) => viAll !== viOdd.has(i);
const viReset = () => { viAll = false; viOdd.clear(); };
/** Các dòng thoại đang có trên màn hình. Lượt chưa lật của người học không nằm trong đây. */
const onScreen = (s: Session) => (s.step === 'listen' ? s.heard : s.step === 'role' ? s.acted.slice(0, s.turns[s.turn] + +s.flipped) : s.acted);
const viEvery = (s: Session) => onScreen(s).every((_, i) => viOpen(i));
function talkLine(s: Session, t: Line, i: number, stress = false) {
  const me = 'phrase' in t, p = me ? s.phrases.get(t.phrase)! : t;
  return line({ id: i, me, en: p.en, vi: p.vi, open: viOpen(i), now: playing === i, stress }, wordsOf(s.lesson!.id));
}
function listen(s: Session): [Safe, Safe] {
  const l = s.lesson!;
  return [html`<div><h1>${l.name}</h1><p class="mute">${l.place}. Bạn là bong bóng hồng.</p></div>
  <div class="guide"><p>Chạm câu để nghe, chạm Dịch để xem nghĩa${wordsOf(l.id).words.length > 0 && ', chạm từ gạch chấm để tra từ'}.</p>${allVi(viEvery(s))}</div>
  <div class="talk">${s.heard.map((t, i) => talkLine(s, t, i))}</div>`,
  running || heard
    ? html`<div class="two"><button class="btn quiet" data-a="play">${running ? 'Dừng' : 'Nghe lại'}</button><button class="btn go" data-a="cards">Học từng câu</button></div>`
    : html`<div class="two"><button class="btn quiet" data-a="cards">Bỏ qua</button><button class="btn go" data-a="play">Nghe hội thoại</button></div>`];
}
function card(s: Session): [Safe, Safe] {
  const p = s.card, fresh = !s.review && !s.again && !state.items[p.id];
  if (!s.flipped) return [html`<button class="face" data-a="flip"><span class="over">${s.again ? 'Gặp lại câu này' : 'Nói câu này bằng tiếng Anh'}</span><strong>${p.cue}</strong>
  ${fresh && html`<span class="mute">Bắt đầu bằng <b lang="en">${plain(p.en).split(' ').slice(0, 2).join(' ')}…</b></span>`}</button>`,
  html`<button class="btn go big" data-a="flip">Nói xong, xem câu mẫu<kbd>phím cách</kbd></button>`];
  const d = wordsOf(lessonOf(p.id)!.id), keys = chips(p.en, p.word.en, d, 'the');
  return [html`<div class="back"><p class="mute">${p.cue}</p><p class="en hits" lang="en">${sentence(p.en, d, 'the', { stress: true })}</p><p>${p.vi}</p>${keys}${sayRow(p.id)}
  <div class="tip">${p.bad && html`<p>Đừng nói: <s lang="en">${p.bad}</s></p>`}<p>${p.tip}</p></div>
  ${!keys && html`<p class="word"><strong lang="en">${p.word.en}</strong> <span class="mute">${p.word.ipa}</span> ${p.word.vi}</p>`}</div>`,
  html`<div class="two"><button class="btn no big" data-a="rate" data-v="0">Chưa nhớ<kbd>1</kbd></button><button class="btn ok big" data-a="rate" data-v="1">Nhớ<kbd>2</kbd></button></div>`];
}
function role(s: Session): [Safe, Safe] {
  const end = s.turns[s.turn], rows = onScreen(s);
  return [html`${s.turn === 0 && s.acted !== s.heard && html`<p class="mute">Lần này người kia nói hơi khác. Bạn vẫn dùng các câu vừa học.</p>`}${rows.length > 0 && html`<div class="guide">${allVi(viEvery(s))}</div>`}
  <div class="talk">${rows.map((t, i) => talkLine(s, t, i, i === end))}${!s.flipped && html`<p class="bub b ask"><small>Đến lượt bạn</small>${s.reply.cue}</p>`}</div>`,
  s.flipped ? html`<p class="hint">Bạn nói được chưa? Đủ ý là được, không cần giống từng chữ.</p><div class="two"><button class="btn no big" data-a="answer" data-v="0">Chưa trôi<kbd>1</kbd></button><button class="btn ok big" data-a="answer" data-v="1">Nói được<kbd>2</kbd></button></div>`
    : html`<button class="btn go big" data-a="flip">Nói xong, xem câu mẫu<kbd>phím cách</kbd></button>`];
}
function done(s: Session): [Safe, Safe] {
  const l = s.lesson && lessonById(s.lesson.id), up = P.nextUp(state, lessons, now());
  const next = up.kind === 'review' ? { href: '#on', name: `Ôn ${up.count} câu đến hạn` } : (() => { const n = P.nextLesson(state, lessons, l); return n && { href: `#hoc-${n.id}`, name: `Học tiếp: ${n.name}` }; })();
  const last = s.acted.at(-1), end = last && !('phrase' in last) && last;
  const soon = Math.min(...s.ids.filter((i) => state.items[i]).map((i) => P.daysUntil(state.items[i].c.due, now())));
  return [html`<div class="finish">${end && html`<div class="talk">${talkLine(s, end, s.acted.length - 1)}</div>`}
  ${mascot}<h1>${s.review ? 'Ôn xong rồi' : s.hard.length ? `Bạn nói được ${s.said.length}/${s.turns.length} lượt` : 'Bạn nói được cả đoạn'}</h1>
  <p>${s.review ? `${s.forgot.length ? `Nhớ ngay ${s.ids.length - s.forgot.length}/${s.ids.length} câu. ` : 'Bạn nhớ hết các câu. '}` : s.hard.length ? 'Câu chưa trôi sẽ ôn lại vào ngày mai. ' : ''}${soon > 0 && !s.hard.length ? `Lần ôn gần nhất: ${inDays(soon)}.` : ''}</p>
  ${levelUp > 0 && html`<p class="note"><strong>Đã mở cấp ${levelUp}: ${levels[levelUp - 1].name}</strong></p>`}</div>${s.lesson?.free && freeTalk(s.lesson.free)}`,
  html`${next && html`<a class="btn go big" href="${next.href}">${next.name}</a>`}${!(next && s.lesson?.free) && html`<a class="btn quiet big" href="#hom-nay">Về trang chính</a>`}`];
}

/** Phần thêm ở cuối bài: nói một phút theo ý mình rồi tự nghe lại. Bỏ qua cũng được. */
function freeTalk(task: string) {
  return html`<section class="free"><h2>Nói tự do một phút</h2><p>${task}</p>${rec && html`<span class="bar"><i class="run"></i></span>`}
  <div class="tools"><button data-a="free" class="${rec ? 'rec' : ''}">${rec ? icons.stop : icons.mic}<span>${rec ? 'Dừng và nghe lại' : mine ? 'Nói lại' : 'Bắt đầu nói'}</span></button>${mine && !rec && html`<button data-a="mine">${icons.sound}<span>Nghe bản thu</span></button>`}</div></section>`;
}

/* ---------- Vẽ và điều hướng ---------- */
let seen = '';
function draw() {
  const inPlayer = view === 'hoc' && session;
  document.body.classList.toggle('playing', !!inPlayer);
  document.querySelectorAll('nav a').forEach((a) => a.toggleAttribute('aria-current', a.getAttribute('href') === `#${view}`));
  document.querySelectorAll('nav a[aria-current]').forEach((a) => a.setAttribute('aria-current', 'page'));
  // Giữ chỗ đang cuộn và nút đang chọn, vì mọi phần tử bên trong sẽ được thay mới.
  const was = document.activeElement, focus = app.contains(was) && was !== app ? (was as HTMLElement) : null, old = app.querySelector<HTMLElement>('.body');
  const at = { top: old?.scrollTop ?? 0, pad: old?.style.paddingBottom ?? '' };
  app.innerHTML = String(inPlayer ? player() : view === 'bai-hoc' ? lessonsPage() : view === 'tien-do' ? progressPage() : view === 'dang-nhap' ? loginPage() : today());
  const chip = app.querySelector<HTMLElement>('.chips [aria-pressed=true]');
  if (chip) chip.parentElement!.scrollLeft = chip.offsetLeft - (chip.parentElement!.clientWidth - chip.offsetWidth) / 2;
  const s = session, key = inPlayer ? [s!.step, s!.queue.length, s!.queue[0], s!.turn, s!.flipped].join() : view;
  if (key !== seen) {
    const changed = seen; seen = key;
    if (changed) app.focus({ preventScroll: true });
    const body = app.querySelector('.body');
    if (body) body.scrollTop = s!.step === 'role' ? body.scrollHeight : 0; else scrollTo(0, 0);
  } else {
    const body = app.querySelector<HTMLElement>('.body');
    if (body) { body.style.paddingBottom = at.pad; body.scrollTop = at.top; }
    const { a, v } = focus?.dataset ?? {};
    (focus?.id ? document.getElementById(focus.id) : a && app.querySelector<HTMLElement>(`:is(a,button)[data-a="${a}"]${v ? `[data-v="${v}"]` : ''}`) || null)?.focus({ preventScroll: true });
  }
  dict.redrawn();
}

let ticket = 0;
async function route() {
  const h = location.hash.slice(1), turn = ++ticket;
  stopAll(); note = ''; sure = ''; undo = null; viReset(); heard = false; levelUp = 0; dropMine();
  if (h === 'on' || h.startsWith('hoc-')) {
    try {
      const meta = h === 'on' ? undefined : lessonById(h.slice(4));
      const ids = P.due(state, lessons, now()).slice(0, P.REVIEW_MAX);
      if (h === 'on' ? !ids.length : !meta) { location.replace('#hom-nay'); return; }
      if (meta && gated(meta)) {
        session = null; want = meta; view = 'dang-nhap'; draw(); cloud.syncIfChanged();
        if (!cloud.inAppBrowser) cloud.prepare().catch(() => {});
        return;
      }
      const need = meta ? [meta.id] : [...new Set(ids.map((i) => lessonOf(i)!.id))];
      const [full, words] = await Promise.all([Promise.all(need.map(loadLesson)), Promise.all(need.map(loadWords))]);
      if (turn !== ticket) return;
      dicts = new Map(need.map((id, i) => [id, { id, words: words[i] }]));
      const map = new Map(full.flatMap((l) => l.phrases).map((p) => [p.id, p]));
      // Mở thẳng từ link chia sẻ thì chưa chọn nhánh: học được luôn, coi như học cả hai.
      if (!state.track) { state.track = 'ca'; save(); }
      session = new Session(state, map, meta && full[0], ids);
      view = 'hoc'; draw(); void ready(ahead(session));
      if (session.step === 'role') partner();
    } catch {
      if (turn !== ticket) return;
      session = null; view = 'hom-nay'; say('Chưa tải được bài. Kiểm tra mạng rồi thử lại.'); draw();
    }
    return;
  }
  session = null;
  view = h === 'bai-hoc' || h === 'tien-do' ? h : 'hom-nay';
  draw(); cloud.syncIfChanged();
  if (view === 'tien-do' && cloud.enabled && !cloud.inAppBrowser) cloud.prepare().catch(() => {});
}
function dropMine() { if (mine) URL.revokeObjectURL(mine); mine = ''; }
function stopAll() { dict.close(); quiet(); rec?.stop(); }

/* ---------- Âm thanh ---------- */
/** Tô dòng đang đọc. Chỉ đổi lớp chứ không vẽ lại, để không mất lần chạm rơi đúng lúc sang dòng. */
function mark(i: number, follow = false) {
  playing = i;
  app.querySelectorAll<HTMLElement>('.bub').forEach((b) => b.classList.toggle('now', b.dataset.v === String(i)));
  if (follow) app.querySelector('.bub.now')?.scrollIntoView({ block: 'nearest' });
}
/** Dừng đọc. Trả về true nếu vừa cắt ngang cả hội thoại, khi đó nút dưới đáy phải vẽ lại. */
function quiet() {
  const cut = running;
  hush(); mark(-1); running = false; heard ||= cut;
  return cut;
}
async function voice(lines: Say[], onLine?: (i: number) => void) {
  mark(-1);
  try { const all = await speak(lines, onLine); if (all) mark(-1); return all; }
  catch { running = false; playing = -1; say(NO_VOICE); draw(); return false; }
}
/** Lời người kia ngay trước lượt của người học. */
function partner() {
  if (navigator.userActivation?.hasBeenActive === false) return; // vừa mở trang, chưa chạm gì: trình duyệt chưa cho phát tiếng
  const s = session!, to = s.step === 'done' ? s.acted.length : s.turns[s.turn], from = s.step === 'done' ? s.turns[s.turns.length - 1] + 1 : s.turn ? s.turns[s.turn - 1] + 1 : 0;
  const lines = s.acted.slice(from, to).flatMap((t, k) => ('phrase' in t ? [] : [{ ...t, i: from + k }]));
  if (lines.length) void voice(lines, (k) => mark(lines[k].i));
}
async function toggleRecord(id: string) {
  if (rec) { rec.stop(); return; }
  if (recBusy) return;
  hush(); note = ''; recBusy = true;
  const s = session;
  try {
    const r = await record();
    if (s !== session || !s?.flipped || s.card?.id !== id) { r.stop(); return; }
    rec = r; live.textContent = 'Đang thu âm'; draw();
    const url = await r.result; rec = null;
    const still = s === session && s.flipped && s.card?.id === id;
    if (still) draw();
    // Phát ngay giọng mẫu rồi tới giọng người học, không cần bấm thêm.
    if (url && still && (await voice([s.card]))) await playClip(url);
    if (url) URL.revokeObjectURL(url);
  } catch {
    rec = null; say('Chưa dùng được micro ở đây. Bạn cứ nghe rồi nói theo thành tiếng.'); draw();
  } finally { recBusy = false; }
}

async function toggleFree() {
  if (rec) { rec.stop(); return; }
  if (recBusy) return;
  hush(); note = ''; recBusy = true;
  const s = session, here = () => s === session && s?.step === 'done';
  try {
    const r = await record(FREE_MS);
    if (!here()) { r.stop(); return; }
    dropMine(); rec = r; live.textContent = 'Đang thu âm, tối đa một phút'; draw();
    const url = await r.result; rec = null;
    if (!here()) { if (url) URL.revokeObjectURL(url); return; }
    mine = url ?? ''; live.textContent = 'Đã dừng thu'; draw();
    if (mine) void playClip(mine);
  } catch {
    rec = null; say('Chưa dùng được micro ở đây. Bạn cứ nói thành tiếng, không cần thu.'); if (here()) draw();
  } finally { recBusy = false; }
}

/* ---------- Thao tác ---------- */
/** Trước mỗi lần chấm, giữ lại một bản để bấm nhầm thì quay lại được. */
function remember() {
  const s = session!, back = s.snapshot(), old = structuredClone(state);
  undo = () => { for (const k of Object.keys(state)) delete (state as any)[k]; replace(Object.assign(state, old)); back(); levelUp = 0; };
}
function advanced() {
  levelUp = P.unlock(state, lessons, levels.length) || levelUp;
  if (!save()) say('Trình duyệt đang chặn lưu dữ liệu nên tiến độ sẽ mất khi đóng trang.');
}
const lineSay = (s: Session, t: Line): Say => ('phrase' in t ? s.phrases.get(t.phrase)! : t);
/** Các câu sẽ đọc trong buổi này, câu gặp trước tải trước. */
function ahead(s: Session): Say[] {
  const own = s.ids.map((id) => s.phrases.get(id)!), words = s.lesson ? wordsOf(s.lesson.id).words : []; // lượt ôn gồm nhiều bài, tải hết từ thì nặng
  return [...[...s.heard, ...s.acted].map((t) => lineSay(s, t)), ...own, ...own.map((p) => ({ ...p, slow: true })), ...words];
}
const act: Record<string, (v: string) => void> = {
  track(v) {
    const first = !state.track;
    state.track = v as Track; state.trackAt = +now(); tab = ''; P.unlock(state, lessons, levels.length); save();
    const n = first && P.nextLesson(state, lessons);
    if (n) location.hash = `#hoc-${n.id}`; else draw();
  },
  tab(v) { tab = v; opened = ''; draw(); },
  jump(v) { state.open = Math.max(state.open, +v); save(); draw(); },
  async peek(v) {
    if (opened === v) { opened = ''; draw(); return; }
    opened = v; peek = null; draw();
    try { const l = await loadLesson(v); if (opened === v) peek = l.phrases; } catch { opened = ''; say('Chưa tải được bài. Kiểm tra mạng rồi thử lại.'); }
    draw();
  },
  mark(v) {
    if (P.passed(state, v)) P.unmark(state, v, now()); else P.grade(state, v, true, now(), { first: true, review: false });
    const up = P.unlock(state, lessons, levels.length); save();
    if (up) { tab ||= String(up - 1); say(`Đã mở cấp ${up}: ${levels[up - 1].name}.`); }
    draw();
  },
  reset() { if (sure === 'reset') { reset(); sure = ''; say('Đã xóa tiến độ.'); cloud.syncIfChanged(); } else sure = 'reset'; draw(); },
  async login() {
    if (signing) return;
    signing = true; note = ''; draw();
    try { await cloud.signIn(); if (view === 'dang-nhap') { signing = false; await route(); return; } say('Đã đăng nhập.'); }
    catch (e) {
      const c = (e as { code?: string }).code ?? '';
      if (!/popup-closed|cancelled-popup|user-cancelled/.test(c)) say(c === 'auth/popup-blocked' ? 'Trình duyệt chặn cửa sổ đăng nhập. Hãy cho phép rồi bấm lại.' : 'Chưa đăng nhập được. Kiểm tra mạng rồi thử lại.');
    }
    signing = false; draw();
  },
  sync() { void cloud.sync(); },
  async logout() { say((await cloud.signOut().catch(() => false)) ? 'Đã đăng xuất. Tiến độ nằm trong tài khoản của bạn.' : 'Chưa lưu được tiến độ lên mạng nên chưa đăng xuất. Hãy thử lại khi có mạng.'); draw(); },
  async erase() {
    if (sure !== 'erase') { sure = 'erase'; draw(); return; }
    sure = '';
    try { await cloud.deleteAccount(); say('Đã xóa tài khoản và tiến độ.'); } catch { say('Chưa xóa được tài khoản. Hãy thử lại.'); }
    draw();
  },
  skip() { skipDay(); const n = P.due(state, lessons, now()).length; say(n ? `Đã sang ngày mới, có ${n} câu đến hạn.` : 'Đã sang ngày mới, chưa có câu nào đến hạn.'); draw(); },

  async play() {
    if (quiet()) { draw(); return; }
    const s = session!;
    note = ''; running = true; draw();
    const all = await voice(s.heard.map((t) => lineSay(s, t)), (i) => mark(i, true));
    if (all && session === s && s.step === 'listen') { running = false; heard = true; draw(); }
  },
  line(v) {
    const s = session!, i = +v;
    if (quiet()) draw();
    void voice([lineSay(s, onScreen(s)[i])], () => mark(i));
  },
  vi(v) { const i = +v; if (!viOdd.delete(i)) viOdd.add(i); draw(); },
  allVi() { viAll = !viEvery(session!); viOdd.clear(); draw(); },
  cards() { quiet(); session!.startCards(); draw(); },
  flip() { const s = session!; s.flipped = true; draw(); void voice([s.step === 'role' ? s.reply : s.card], () => s.step === 'role' && mark(s.turns[s.turn])); },
  say(v) { void voice([session!.phrases.get(v)!]); },
  slow(v) { void voice([{ ...session!.phrases.get(v)!, slow: true }]); },
  rec(v) { void toggleRecord(v); },
  free() { void toggleFree(); },
  mine() { hush(); void playClip(mine); },
  rate(v) {
    const s = session!; stopAll(); note = ''; remember();
    s.rate(v === '1', now()); advanced();
    if (s.step === 'role') viReset();
    draw();
    if (s.step === 'role') partner();
  },
  answer(v) { const s = session!; stopAll(); note = ''; remember(); s.answer(v === '1', now()); advanced(); draw(); partner(); if (s.step === 'done') cloud.syncIfChanged(); },
  undo() { stopAll(); note = ''; undo?.(); undo = null; draw(); },
};
app.addEventListener('click', (e) => {
  const b = (e.target as Element).closest<HTMLElement>('[data-a]');
  if (!b) return;
  const a = b.dataset.a!;
  if (a !== sure) sure = '';
  act[a]?.(b.dataset.v ?? '');
});
// Bàn phím trên máy tính: cách để lật, 1 chưa nhớ, 2 nhớ, R nghe lại.
addEventListener('keydown', (e) => {
  const s = session;
  if (view !== 'hoc' || !s || dict.isOpen() || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const onControl = !dict.byHand() && (e.target as Element).closest?.('button,a,[role=button]');
  if (s.step !== 'cards' && s.step !== 'role') return;
  if (e.key === ' ' && !onControl && !s.flipped) { e.preventDefault(); act.flip(''); }
  else if (s.flipped && (e.key === '1' || e.key === '2')) act[s.step === 'cards' ? 'rate' : 'answer'](e.key === '2' ? '1' : '0');
  else if (s.flipped && e.key.toLowerCase() === 'r') act.say((s.step === 'cards' ? s.card : s.reply).id);
});
dict.setup({
  word: (key) => { const [id, n] = key.split('.'); return dicts.get(id)?.words[+n]; },
  href: (id) => `#hoc-${id}`,
  before: () => { if (quiet()) draw(); return !rec; }, // đang thu âm thì đừng đọc chen vào
});
addEventListener('hashchange', () => void route());
addEventListener('pagehide', stopAll);
cloud.start(() => { if (view !== 'hoc') draw(); });
onOtherTab(() => { if (view !== 'hoc') draw(); else void route(); });
P.unlock(state, lessons, levels.length);
void route();

if (import.meta.env.PROD && !preview && 'serviceWorker' in navigator) navigator.serviceWorker.register(`${base}sw.js`).catch(() => {}); // không có cũng học được, chỉ mất phần dùng khi mất mạng
