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

/** Tăng mỗi lần người học đổi tiến độ, để biết còn gì chưa lưu lên mạng. */
export let changes = 0;
export function save() { changes++; return write(); }
function write() { try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; } }
export function replace(next: State) { state = next; save(); }
export function reset() { offset = 0; replace({ ...emptyState(), track: state.track, trackAt: state.trackAt, wiped: +now() }); }
/** Nhận bản đã gộp với trên mạng. Sửa tại chỗ vì buổi học đang mở giữ đúng đối tượng này. */
export function adopt(next: State) { for (const k of Object.keys(state)) delete (state as any)[k]; Object.assign(state, next); write(); }
/** Tab khác vừa đổi tiến độ thì đọc lại. */
export function onOtherTab(fn: () => void) {
  addEventListener('storage', (e) => { if (e.key === KEY) { state = readState(e.newValue); fn(); } });
}
