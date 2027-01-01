import { sourceOf, vnDay } from '../lib/source';
import { firebase } from '../firebase';

/** Đếm lượt truy cập ở Firestore, visits/{ngày}: mỗi máy một lượt mỗi ngày. Không lưu gì về người xem, chỉ cộng thêm một vào vài con số.
 *  Chủ trang mở trang quản trị rồi thì máy đó có dấu noi.chu và không được đếm nữa. */
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* trình duyệt chặn lưu */ } };
const count = () => { try { localStorage.setItem('noi.thu', '1'); localStorage.removeItem('noi.thu'); } catch { return false; } // không nhớ được thì mỗi trang lại đếm một lần, nên thôi
  return !!firebase && !navigator.webdriver && !get('noi.chu') && !document.querySelector('.adm'); };
async function add(day: string, keys: string[]) {
  const root = `projects/${firebase!.projectId}/databases/(default)/documents`;
  const r = await fetch(`https://firestore.googleapis.com/v1/${root}:commit?key=${firebase!.apiKey}`, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ writes: [{
    update: { name: `${root}/visits/${day}`, fields: {} }, updateMask: { fieldPaths: [] }, updateTransforms: keys.map((fieldPath) => ({ fieldPath, increment: { integerValue: '1' } })),
  }] }) });
  return r.ok;
}
const busy = new Set<string>();
/** Mỗi ngày một lần cho mỗi loại. Ghi được rồi mới nhớ, lỗi thì lần sau thử lại. */
async function daily(mark: string, keys: string[]) {
  const day = vnDay(Date.now());
  if (!count() || get(mark) === day || busy.has(mark)) return;
  busy.add(mark);
  try { if (await add(day, keys)) put(mark, day); } catch { /* không đếm được cũng không ảnh hưởng việc học */ } finally { busy.delete(mark); }
}
function visit() {
  if (document.hidden) return;
  const from = sourceOf(location.search, navigator.userAgent, document.referrer, location.hostname), seen = !!(get('noi.luot') || get('noi.progress') || get('noi.user'));
  // Nguồn đầu tiên, để biết người đăng nhập đến từ đâu. Người đã học từ trước khi có phần đếm thì không rõ, để trống.
  if (count() && get('noi.from') === null) put('noi.from', seen ? '' : from);
  void daily('noi.luot', ['visits', `s_${from}`, ...(seen ? [] : ['fresh'])]);
}
/** Gọi khi học xong một bài. */
export const learned = () => void daily('noi.hoc', ['learn']);
visit();
document.addEventListener('visibilitychange', visit); // tab để mở qua đêm
