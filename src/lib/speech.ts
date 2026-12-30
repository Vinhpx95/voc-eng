// Giọng đọc của trình duyệt. Khi có audio tạo sẵn thì chỉ cần thay hàm utter().
const synth: SpeechSynthesis | undefined = globalThis.speechSynthesis;
let token = 0;
let clip: HTMLAudioElement | null = null;
synth?.getVoices();

const novelty = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|eloquence|grandma|grandpa|rocko|shelley|sandy|flo|eddy|reed/i;
function voices() {
  const all = (synth?.getVoices() ?? []).filter((v) => /^en[-_]US/i.test(v.lang) && !novelty.test(v.name));
  const score = (v: SpeechSynthesisVoice) => (/natural|premium|enhanced/i.test(v.name) ? 4 : 0) + (/google|samantha|ava|jenny|aria/i.test(v.name) ? 2 : 0) + (v.default ? 1 : 0);
  return all.sort((a, b) => score(b) - score(a));
}
export const plain = (s: string) => s.replaceAll('*', '');
export const canSpeak = () => !!synth && 'SpeechSynthesisUtterance' in globalThis;

export function hush() {
  token++;
  // Safari nuốt câu đọc gọi ngay sau lệnh hủy, nên chỉ hủy khi đang đọc dở.
  if (synth && (synth.speaking || synth.pending)) synth.cancel();
  clip?.pause(); clip = null;
}
function utter(text: string, slow: boolean, other: boolean) {
  return new Promise<void>((ok, no) => {
    if (!canSpeak()) return no(new Error('no-voice'));
    const u = new SpeechSynthesisUtterance(plain(text)), v = voices();
    u.lang = 'en-US'; u.rate = slow ? 0.65 : 0.95;
    if (v.length) u.voice = v[other ? Math.min(1, v.length - 1) : 0];
    const limit = setTimeout(ok, 2500 + text.length * (slow ? 170 : 110));
    u.onend = () => { clearTimeout(limit); ok(); };
    u.onerror = (e) => { clearTimeout(limit); e.error === 'canceled' || e.error === 'interrupted' ? ok() : no(new Error(e.error)); };
    synth!.speak(u); synth!.resume();
  });
}
export interface Say { text: string; other?: boolean; slow?: boolean }
/** Đọc lần lượt. Trả về false nếu bị lượt khác cắt ngang. */
export async function speak(lines: Say[], onLine?: (i: number) => void): Promise<boolean> {
  hush();
  const mine = token;
  for (let i = 0; i < lines.length; i++) {
    onLine?.(i);
    await utter(lines[i].text, !!lines[i].slow, !!lines[i].other);
    if (mine !== token) return false;
  }
  return true;
}
export function playClip(url: string) {
  return new Promise<void>((ok) => {
    clip = new Audio(url);
    clip.onended = clip.onerror = clip.onpause = () => ok(); // bị tắt giữa chừng cũng là xong
    clip.play().catch(() => ok());
  });
}
