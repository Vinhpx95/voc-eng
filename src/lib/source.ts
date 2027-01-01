/** Khách đến từ đâu. Thứ tự tin cậy: link có ?src= (hoặc utm_source), đang mở trong app nào, trang trước đó. */
export const SOURCES = ['tiktok', 'facebook', 'youtube', 'instagram', 'threads', 'zalo', 'google', 'direct', 'other'] as const;
export type Source = (typeof SOURCES)[number];
const HOSTS: [RegExp, Source][] = [[/(^|\.)tiktok\.com$/, 'tiktok'], [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, 'facebook'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'youtube'], [/(^|\.)instagram\.com$/, 'instagram'],
  [/(^|\.)threads\.(net|com)$/, 'threads'], [/(^|\.)(zalo\.me|zaloapp\.com)$/, 'zalo'], [/(^|\.)google\.[a-z.]+$/, 'google']];
const APPS: [RegExp, Source][] = [[/Barcelona/, 'threads'], [/Instagram/, 'instagram'], [/FBAN|FBAV|FB_IAB/, 'facebook'], [/TikTok|musical_ly|BytedanceWebview/i, 'tiktok'], [/Zalo/i, 'zalo']];
const TAGS: Record<string, Source> = { fb: 'facebook', ig: 'instagram', yt: 'youtube', tt: 'tiktok' };

export function sourceOf(search: string, agent: string, referrer: string, home: string): Source {
  const q = new URLSearchParams(search), tag = (q.get('src') || q.get('utm_source') || '').trim().toLowerCase();
  if (tag) return TAGS[tag] ?? SOURCES.find((s) => s === tag) ?? 'other';
  const app = APPS.find(([re]) => re.test(agent)); if (app) return app[1];
  let host = ''; try { host = new URL(referrer).hostname; } catch { /* không có trang trước */ }
  return !host || host === home ? 'direct' : HOSTS.find(([re]) => re.test(host))?.[1] ?? 'other';
}
/** Ngày theo giờ Việt Nam, dạng 2027-01-01. Quy tắc Firestore cũng tính như vậy. */
export const vnDay = (t: number) => new Date(t + 7 * 36e5).toISOString().slice(0, 10);
