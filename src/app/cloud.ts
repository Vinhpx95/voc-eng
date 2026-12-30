import { emptyState, mergeStates, readState, same, unlock } from '../lib/progress';
import { lessons, levels } from '../lib/catalog';
import { firebase } from '../firebase';
import { adopt, changes, replace, state } from './store';

/** Đăng nhập Google và lưu tiến độ ở Firestore, mỗi người một tài liệu users/{uid}. */
const SDK = 'https://www.gstatic.com/firebasejs/12.8.0/';
const USER = 'noi.user', OWNER = 'noi.owner';
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k: string, v: string | null) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* trình duyệt chặn lưu */ } };

export const enabled = !!firebase;
/** Người đang đăng nhập. Nhớ ở máy để mất mạng vẫn học được. */
export const user = (): { uid: string; email: string } | null => { try { return enabled ? JSON.parse(get(USER) ?? 'null') : null; } catch { return null; } };
export type Sync = 'idle' | 'busy' | 'ok' | 'fail';
export let status: Sync = 'idle';
let notify = () => {};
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

const url = (uid: string) => `https://firestore.googleapis.com/v1/projects/${firebase!.projectId}/databases/(default)/documents/users/${uid}`;
async function call(path: string, init: RequestInit = {}) {
  const { auth } = await prepare();
  return fetch(path, { ...init, headers: { Authorization: `Bearer ${await auth.currentUser.getIdToken()}`, 'Content-Type': 'application/json' } });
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
      await exchange(u.uid); status = 'ok'; return true;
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
  put(OWNER, u.uid); put(USER, JSON.stringify({ uid: u.uid, email: u.email ?? '' }));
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
export async function deleteAccount() {
  await running;
  const { A, auth } = await prepare(), me = auth.currentUser;
  // Firebase đòi vừa đăng nhập mới cho xóa. Hỏi lại trước, để không xóa dở dang.
  await A.reauthenticateWithPopup(me, new A.GoogleAuthProvider());
  const r = await call(url(me.uid), { method: 'DELETE' });
  if (!r.ok && r.status !== 404) throw new Error(`xóa ${r.status}`);
  await A.deleteUser(me); forget();
}

export function start(onChange: () => void) {
  notify = onChange;
  if (!enabled) return;
  void sync();
  addEventListener('online', () => void sync());
  document.addEventListener('visibilitychange', () => { if (document.hidden) syncIfChanged(); });
}
/** Trình duyệt nằm trong Zalo, Facebook...: Google không cho đăng nhập ở đó. */
export const inAppBrowser = /FBAN|FBAV|FB_IAB|Instagram|Zalo|Line\/|TikTok|musical_ly|BytedanceWebview/i.test(navigator.userAgent);
