import { emptyState, mergeStates, readState, same, unlock } from '../lib/progress';
import { lessons, levels } from '../lib/catalog';
import { vnDay } from '../lib/source';
import { firebase } from '../firebase';
import { adopt, changes, replace, state } from './store';

/** Đăng nhập Google và lưu tiến độ ở Firestore, mỗi người một tài liệu users/{uid}. */
const SDK = 'https://www.gstatic.com/firebasejs/12.8.0/';
const USER = 'noi.user', OWNER = 'noi.owner', PERSON = 'noi.nguoi';
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k: string, v: string | null) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* trình duyệt chặn lưu */ } };

export const enabled = !!firebase;
/** Người đang đăng nhập. Nhớ ở máy để mất mạng vẫn học được. Tên và ảnh lấy từ tài khoản Google, có thể trống. */
export type User = { uid: string; email: string; name?: string; photo?: string };
export const user = (): User | null => { try { return enabled ? JSON.parse(get(USER) ?? 'null') : null; } catch { return null; } };
function keep(u: any) {
  const g = u.providerData?.[0] ?? u; // tên và ảnh ở đây mới hơn, vì được cập nhật mỗi lần đăng nhập
  // Google đưa ảnh 96px, xin bản to gấp đôi cho màn hình điện thoại nét cao.
  put(USER, JSON.stringify({ uid: u.uid, email: u.email ?? '', name: g.displayName ?? '', photo: (g.photoURL ?? '').replace(/=s\d+-c$/, '=s192-c') } satisfies User));
}
export type Sync = 'idle' | 'busy' | 'ok' | 'fail';
export let status: Sync = 'idle';
let onChange = () => {};
const notify = () => { onChange(); dispatchEvent(new Event('noi:sync')); };
let synced = 0;

let sdk: Promise<any> | null = null;
/** Tải trước khi người học bấm nút: Safari chặn cửa sổ đăng nhập nếu phải chờ tải. */
export function prepare(): Promise<any> {
  return (sdk ??= (async () => {
    const [{ initializeApp }, A] = await Promise.all([import(/* @vite-ignore */ `${SDK}firebase-app.js`), import(/* @vite-ignore */ `${SDK}firebase-auth.js`)]);
    const auth = A.getAuth(initializeApp(firebase));
    auth.languageCode = 'vi';
    await auth.authStateReady();
    return { A, auth };
  })().catch((e) => { sdk = null; throw e; }));
}

/** Tài khoản Google đang thật sự đăng nhập, hỏi thẳng Firebase chứ không tin bản nhớ ở máy. */
export async function account() {
  const { auth } = await prepare(), u = auth.currentUser, me = user();
  return u && me && me.uid === u.uid ? { uid: u.uid as string, email: (u.email ?? '') as string, name: me.name ?? '' } : null;
}
const url = (uid: string) => `https://firestore.googleapis.com/v1/projects/${firebase!.projectId}/databases/(default)/documents/users/${uid}`;
export async function call(path: string, init: RequestInit = {}) {
  const { auth } = await prepare();
  return fetch(path, { ...init, headers: { Authorization: `Bearer ${await auth.currentUser.getIdToken()}`, 'Content-Type': 'application/json' } });
}

const root = `projects/${firebase?.projectId}/databases/(default)/documents`;
/** Ghi vài trường của một tài liệu. times: các trường lấy giờ của máy chủ, vì giờ trên máy người dùng có thể sai. */
export function commit(doc: string, data: Record<string, string | number | Date>, times: string[], exists: boolean) {
  const fields = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v instanceof Date ? { timestampValue: v.toISOString() } : typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v }]));
  return call(`https://firestore.googleapis.com/v1/${root}:commit`, { method: 'POST', body: JSON.stringify({ writes: [{
    update: { name: `${root}/${doc}`, fields }, updateMask: { fieldPaths: Object.keys(fields) },
    updateTransforms: times.map((fieldPath) => ({ fieldPath, setToServerValue: 'REQUEST_TIME' })), currentDocument: { exists },
  }] }) });
}
/** Một dòng cho danh sách Người học ở trang quản trị, people/{uid}. Ghi khi sang ngày mới hoặc xong thêm bài. Nguồn chỉ ghi lần đầu.
 *  Lỗi thì thôi, lần lưu sau ghi lại: tiến độ học không phụ thuộc vào đây. */
async function enroll(u: any) {
  const lessons = Object.keys(state.done).length, old = get(PERSON), mark = `${u.uid} ${vnDay(Date.now())} ${lessons}`;
  if (old === mark) return;
  const made = Date.parse(u.metadata?.creationTime), data = { email: u.email ?? '', name: (user()?.name ?? '').slice(0, 100), joined: new Date(made || Date.now() - 6e4), lessons };
  const add = () => commit(`people/${u.uid}`, { ...data, from: get('noi.from') ?? '' }, ['last'], false), renew = () => commit(`people/${u.uid}`, data, ['last'], true);
  for (const f of old?.startsWith(`${u.uid} `) ? [renew, add] : [add, renew]) if ((await f()).ok) { put(PERSON, mark); return; }
}

/** Đọc bản trên mạng, gộp với máy này, ghi lại nếu khác. Máy khác vừa ghi xen vào thì làm lại. */
async function exchange(uid: string) {
  for (let i = 0; i < 4; i++) {
    const r = await call(url(uid));
    if (!r.ok && r.status !== 404) throw new Error(`đọc ${r.status}`);
    const doc = r.ok ? await r.json() : null, remote = readState(doc?.fields?.state?.stringValue ?? null), at = changes;
    if (user()?.uid !== uid) return;
    const next = mergeStates(state, remote);
    unlock(next, lessons, levels.length);
    adopt(next);
    if (doc && same(next, remote)) { synced = at; return; }
    const w = await call(`${url(uid)}?currentDocument.${doc ? `updateTime=${encodeURIComponent(doc.updateTime)}` : 'exists=false'}`,
      { method: 'PATCH', body: JSON.stringify({ fields: { state: { stringValue: JSON.stringify(next) } } }) });
    if (w.ok) { synced = at; return; }
    if (w.status !== 409 && w.status !== 412 && !(await w.text()).includes('FAILED_PRECONDITION')) throw new Error(`ghi ${w.status}`);
  }
  throw new Error('nhiều máy ghi cùng lúc');
}

let running: Promise<boolean> | null = null;
export function sync(): Promise<boolean> {
  const u = user();
  if (!u) return Promise.resolve(false);
  return (running ??= (async () => {
    status = 'busy'; notify();
    try {
      const { auth } = await prepare();
      // Phiên đăng nhập đã hết: giữ tiến độ trên máy, chờ đăng nhập lại.
      if (auth.currentUser?.uid !== u.uid) { put(USER, null); status = 'idle'; return false; }
      if (user()?.uid === u.uid) keep(auth.currentUser); // người đăng nhập từ trước khi có ảnh đại diện
      await exchange(u.uid); status = 'ok'; enroll(auth.currentUser).catch(() => {}); return true;
    } catch { status = 'fail'; return false; }
    finally { running = null; notify(); }
  })());
}
export const syncIfChanged = () => { if (user() && (changes !== synced || status === 'fail')) void sync(); };

export async function signIn() {
  const { A, auth } = await prepare();
  const { user: u } = await A.signInWithPopup(auth, new A.GoogleAuthProvider());
  // Máy dùng chung: tiến độ của người trước không được trộn vào tài khoản này.
  const owner = get(OWNER);
  if (owner && owner !== u.uid) replace(emptyState());
  put(OWNER, u.uid); keep(u);
  await sync();
}
function forget() { put(USER, null); put(OWNER, null); replace(emptyState()); status = 'idle'; }
/** Chỉ đăng xuất khi tiến độ đã nằm trên mạng, vì sau đó máy này được xóa sạch. */
export async function signOut() {
  await running;
  if (user() && !(await sync())) return false;
  const { A, auth } = await prepare();
  await A.signOut(auth); forget(); return true;
}

export function start(f: () => void) {
  onChange = f;
  if (!enabled) return;
  void sync();
  addEventListener('online', () => void sync());
  document.addEventListener('visibilitychange', () => { if (document.hidden) syncIfChanged(); });
}
/** Trình duyệt nằm trong Zalo, Facebook...: Google không cho đăng nhập ở đó. */
export const inAppBrowser = /FBAN|FBAV|FB_IAB|Instagram|Zalo|Line\/|TikTok|musical_ly|BytedanceWebview/i.test(navigator.userAgent);
