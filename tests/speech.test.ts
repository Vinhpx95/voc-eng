import { beforeEach, expect, it, vi } from 'vitest';

// Giọng của máy: câu chưa thu vẫn phải đúng nam hay nữ theo bảng phân vai, nếu máy có giọng để chọn.
const list = (...names: string[]) => names.map((name, i) => ({ name, lang: 'en-US', default: !i }));
const windows = list('Microsoft David - English (United States)', 'Microsoft Mark - English (United States)', 'Microsoft Zira - English (United States)', 'Google US English');
const edge = list('Microsoft Zira - English (United States)', 'Microsoft Ava Online (Natural) - English (United States)', 'Microsoft Andrew Online (Natural) - English (United States)', 'Microsoft Emma Online (Natural) - English (United States)', 'Microsoft Brian Online (Natural) - English (United States)');
let used: string[] = [];
async function who(voices: object[], letters: (string | undefined)[]) {
  vi.stubGlobal('SpeechSynthesisUtterance', class { voice?: { name: string }; constructor(readonly text: string) {} });
  vi.stubGlobal('speechSynthesis', { getVoices: () => voices, cancel() {}, resume() {}, speak(u: any) { used.push(u.voice?.name.replace(/Microsoft | -.*| Online.*/g, '') ?? 'mặc định'); u.onend(); } });
  const { speak } = await import('../src/lib/speech');
  await speak(letters.map((by) => ({ en: 'Hi.', by })));
  return used.join(', ');
}
beforeEach(() => { used = []; vi.resetModules(); });

it('Chrome trên Windows: nữ đọc e và a, nam đọc s và r', async () => expect(await who(windows, ['e', 'a', 's', 'r', undefined])).toBe('Google US English, Zira, David, Mark, Google US English'));
it('Edge: chọn giọng tự nhiên trước', async () => expect(await who(edge, ['e', 'a', 's', 'r'])).toBe('Ava, Emma, Andrew, Brian'));
it('iPhone chỉ có một giọng thì dùng giọng đó', async () => expect(await who([...list('Samantha'), ...list('Zarvox')], ['e', 'a', 's', 'r'])).toBe('Samantha, Samantha, Samantha, Samantha'));
it('tên giọng không rõ nam nữ thì hai người vẫn hai giọng', async () => expect(await who(list('English United States', 'English 2'), ['e', 'r'])).toBe('English United States, English 2'));
it('chưa có danh sách giọng thì để máy tự chọn', async () => expect(await who([], ['s'])).toBe('mặc định'));
