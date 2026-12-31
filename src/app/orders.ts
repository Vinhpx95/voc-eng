import { firebase } from '../firebase';
import type { Pack } from '../lib/shop';
import { account, call } from './cloud';

/** Đơn mua tài liệu ở Firestore, orders/{uid}_{gói}: mỗi người một đơn cho mỗi gói. Quy tắc ở firestore.rules, phần gửi thư ở gui-tai-lieu/.
 *  pending: đã hiện mã QR. reported: người mua báo đã chuyển. sent: đã gửi link. unpaid: chưa thấy tiền. cancelled: đã hủy. */
export type Status = 'pending' | 'reported' | 'sent' | 'unpaid' | 'cancelled';
export type Order = { id: string; status: Status; email: string; price: number; transfer: string };
export class SignedOut extends Error {}

const root = `projects/${firebase?.projectId}/databases/(default)/documents`, api = `https://firestore.googleapis.com/v1/${root}`;
/** Mã đơn sáu ký tự, cố định theo tài khoản và gói. Không có 0, O, 1, I cho dễ đọc. */
export async function codeOf(uid: string, pack: string) {
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${uid}:${pack}`)));
  return Array.from(b.slice(0, 6), (x) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x % 32]).join('');
}
async function read(id: string): Promise<Order | null> {
  const r = await call(`${api}/orders/${id}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`đọc đơn ${r.status}`);
  const f = (await r.json()).fields;
  return { id, status: f.status.stringValue, email: f.email.stringValue, price: Number(f.price.integerValue), transfer: f.transfer.stringValue };
}
/** Ghi vài trường. times: các trường lấy giờ của máy chủ, vì giờ trên máy người mua có thể sai. */
async function write(id: string, data: Record<string, string | number>, times: string[], exists: boolean) {
  const fields = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v }]));
  const r = await call(`${api}:commit`, { method: 'POST', body: JSON.stringify({ writes: [{
    update: { name: `${root}/orders/${id}`, fields }, updateMask: { fieldPaths: Object.keys(fields) },
    updateTransforms: times.map((fieldPath) => ({ fieldPath, setToServerValue: 'REQUEST_TIME' })), currentDocument: { exists },
  }] }) });
  if (!r.ok) throw new Error(`ghi đơn ${r.status}`);
}
/** Có mã QR là có đơn, để người mua quên báo thì chủ trang vẫn tra được theo nội dung chuyển khoản. */
export async function order(p: Pack): Promise<Order> {
  const me = await account();
  if (!me) throw new SignedOut();
  const id = `${me.uid}_${p.id}`, old = await read(id);
  if (old && old.status !== 'cancelled' && !(old.status === 'pending' && old.price !== p.price)) return old;
  const code = await codeOf(me.uid, p.id), body = { email: me.email, name: me.name.slice(0, 100), price: p.price, code, transfer: `VLE ${p.code} ${code}`, status: 'pending' };
  await write(id, old ? body : { uid: me.uid, pack: p.id, ...body }, ['createdAt', 'updatedAt'], !!old);
  return { id, status: 'pending', email: me.email, price: p.price, transfer: body.transfer };
}
export async function report(o: Order): Promise<Order> {
  await write(o.id, { status: 'reported' }, ['reportedAt', 'updatedAt'], true);
  return { ...o, status: 'reported' };
}
