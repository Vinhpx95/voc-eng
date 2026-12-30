// Tiếng trên web. Câu đã thu thì phát bản thu do scripts/audio-web.py tạo. Câu chưa thu, hoặc mạng không tải được, thì nhờ
// giọng của máy, chọn nam hay nữ theo bảng phân vai ở content/voices.json.
import { base, preview } from '../site';
import { clipName, plain, type Say } from './clip';
export { plain, type Say };

let token = 0;

/* ---------- Bản thu ---------- */
const clipUrl = (l: Say) => l.clip && !preview && `${base}audio/${clipName(l)}.mp3`;
const missing = new Set<string>(), loaded = new Set<string>();

// Chỉ một thẻ audio, dùng mãi: iPhone chỉ cho tự phát câu kế tiếp khi chính thẻ đó đã được người học bấm phát.
const player = typeof Audio === 'undefined' ? undefined : new Audio();
let active = false;            // thẻ audio đang phát, chưa ai dừng
let finish = () => {};
// Rút tai nghe, có cuộc gọi: máy tự dừng thì thôi đọc luôn, không nhảy sang câu sau.
player?.addEventListener('pause', () => { if (active && player.paused && !player.ended) hush(); });

function play(url: string) {
  return new Promise<void>((ok, no) => {
    if (!player) return no(new Error('no-audio'));
    const end = (error?: unknown) => { clearTimeout(timer); active = false; finish = () => {}; player.onended = null; if (error) no(error); else ok(); };
    let timer = setTimeout(() => { player.pause(); end(new Error('slow')); }, 6000); // mạng quá chậm
    finish = end; active = true;
    player.onended = () => { if (player.ended) end(); };
    player.src = url;
    player.play().then(() => {
      if (finish !== end) return;
      clearTimeout(timer);
      timer = setTimeout(() => { player.pause(); end(); }, (Number.isFinite(player.duration) ? player.duration : 20) * 1000 + 4000);
    }, (e) => { if (finish === end) end(e); });
  });
}
async function load(l?: Say) {
  const url = l && clipUrl(l);
  if (!url || loaded.has(url) || missing.has(url)) return;
  loaded.add(url);
  try { const r = await fetch(url); await r.blob(); if (r.status === 404) missing.add(url); } catch { loaded.delete(url); }
}
let batch = 0;
/** Tải trước các câu sắp đọc, để bấm là có tiếng ngay và mất mạng vẫn nghe được. Gọi lần nữa thì bỏ danh sách cũ. */
export async function ready(lines: Say[]) {
  const mine = ++batch, todo = [...lines];
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  const some = async () => { while (mine === batch && todo.length) await load(todo.shift()); };
  await Promise.all([some(), some(), some()]);
}

/* ---------- Giọng của máy ---------- */
const synth: SpeechSynthesis | undefined = globalThis.speechSynthesis;
synth?.getVoices();
const novelty = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|eloquence|grandma|grandpa|rocko|shelley|sandy|flo|eddy|reed/i;
const women = /\b(google|samantha|ava|emma|jenny|aria|michelle|zira|nicky|allison|susan|zoe|joelle|noelle)\b/i, men = /\b(steffan|ryan|andrew|brian|guy|eric|christopher|roger|david|mark|alex|aaron|tom|evan|nathan)\b/i;
/** Giọng của máy gần nhất với by: đúng nam hay nữ nếu nhận ra được, và hai người cùng giới thì hai giọng khác nhau. */
function voice(by = 'e') {
  const score = (v: SpeechSynthesisVoice) => (/natural|premium|enhanced/i.test(v.name) ? 4 : 0) + (/google|samantha|ava|jenny|aria/i.test(v.name) ? 2 : 0) + (v.default ? 1 : 0);
  const all = (synth?.getVoices() ?? []).filter((v) => /^en[-_]US/i.test(v.lang) && !novelty.test(v.name)).sort((a, b) => score(b) - score(a));
  const same = all.filter((v) => ('sr'.includes(by) ? men : women).test(v.name)), from = same.length ? same : all;
  return from['ar'.includes(by) ? Math.min(1, from.length - 1) : 0];
}
function utter({ en, slow, by }: Say) {
  return new Promise<void>((ok, no) => {
    if (!synth || !('SpeechSynthesisUtterance' in globalThis)) return no(new Error('no-voice'));
    const u = new SpeechSynthesisUtterance(plain(en)), v = voice(by);
    u.lang = 'en-US'; u.rate = slow ? 0.65 : 0.95;
    if (v) u.voice = v;
    const limit = setTimeout(ok, 2500 + en.length * (slow ? 170 : 110));
    u.onend = () => { clearTimeout(limit); ok(); };
    u.onerror = (e) => { clearTimeout(limit); e.error === 'canceled' || e.error === 'interrupted' ? ok() : no(new Error(e.error)); };
    synth.speak(u); synth.resume();
  });
}

/* ---------- Đọc ---------- */
export function hush() {
  token++;
  // Safari nuốt câu đọc gọi ngay sau lệnh hủy, nên chỉ hủy khi đang đọc dở.
  if (synth && (synth.speaking || synth.pending)) synth.cancel();
  if (active) { active = false; player!.pause(); finish(); }
}
/** Đọc lần lượt. Trả về false nếu bị lượt khác cắt ngang. */
export async function speak(lines: Say[], onLine?: (i: number) => void): Promise<boolean> {
  hush();
  const mine = token;
  for (let i = 0; i < lines.length; i++) {
    onLine?.(i);
    const url = clipUrl(lines[i]);
    let device = !url || missing.has(url);
    if (!device) {
      void load(lines[i + 1]);
      try { await play(url as string); } catch { device = true; }
      if (mine !== token) return false;
    }
    if (device) await utter(lines[i]);
    else if (i < lines.length - 1) await new Promise((r) => setTimeout(r, 350)); // bản thu đã cắt sát hai đầu
    if (mine !== token) return false;
  }
  return true;
}
/** Phát lại bản thu của người học. Hỏng hay bị tắt giữa chừng cũng là xong. */
export async function playClip(url: string) { hush(); await play(url).catch(() => {}); }
