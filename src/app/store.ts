import { DAY, emptyState, readState } from '../lib/progress';
import type { State } from '../lib/types';
import { preview } from '../site';

const KEY = 'noi.progress';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
export let state: State = readState(read());
/** Chỉ dùng ở bản xem thử, để tua ngày mà kiểm tra phần ôn. */
let offset = 0;
export const now = () => new Date(Date.now() + offset);
export const skipDay = () => { if (preview) offset += DAY; };

export function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; } }
export function replace(next: State) { state = next; save(); }
export function reset() { offset = 0; replace({ ...emptyState(), track: state.track }); }
/** Tab khác vừa đổi tiến độ thì đọc lại. */
export function onOtherTab(fn: () => void) {
  addEventListener('storage', (e) => { if (e.key === KEY) { state = readState(e.newValue); fn(); } });
}
