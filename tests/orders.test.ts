import { createHash, createHmac } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { beforeEach, describe, expect, it } from 'vitest';
import { shop } from '../src/lib/shop';
import { SOURCES } from '../src/lib/source';

/** Chạy gui-tai-lieu/Code.gs ngoài Apps Script: Firestore, kho file và email đều là đồ giả. */
const code = readFileSync('gui-tai-lieu/Code.gs', 'utf8'), signed = (b: Buffer) => [...new Int8Array(b)];
type Doc = Record<string, any>;
let db: Record<string, Doc>, mails: any[], missing: string[], me: string, writeFails: boolean, mailFails: boolean, g: any;
const props: Record<string, string> = { R2_ACCOUNT_ID: 'acc', R2_ACCESS_KEY_ID: 'AK', R2_SECRET_ACCESS_KEY: 'SK', R2_BUCKET: 'kho' };
const wrap = (d: Doc) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v instanceof Date ? { timestampValue: v.toISOString() } : typeof v === 'number' ? { integerValue: String(v) } : { stringValue: v }]));
const doc = (id: string) => ({ name: `projects/x/databases/(default)/documents/orders/${id}`, fields: wrap(db[id]) });
const reply = (status: number, body: unknown = '', headers = {}) => ({ getResponseCode: () => status, getContentText: () => (typeof body === 'string' ? body : JSON.stringify(body)), getHeaders: () => headers });
function fetch(url: string, o: any) {
  if (url.includes('r2.cloudflarestorage.com')) return missing.some((f) => url.includes(f)) ? reply(404) : reply(206, 'P', { 'Content-Range': 'bytes 0-0/125829120' });
  if (url.endsWith(':runQuery')) {
    const q = JSON.parse(o.payload).structuredQuery, s = q.where?.fieldFilter.value.stringValue;
    return reply(200, [...Object.keys(db).filter((id) => !s || db[id].status === s).map((id) => ({ document: doc(id) })), { readTime: 'x' }]);
  }
  const id = url.split('/orders/')[1].split('?')[0];
  if (!db[id]) return reply(404);
  if (o.method === 'patch') {
    if (writeFails) return reply(500, 'hỏng');
    for (const [k, v] of Object.entries<any>(JSON.parse(o.payload).fields)) { expect(url).toContain(`updateMask.fieldPaths=${k}`); db[id][k] = v.timestampValue ? new Date(v.timestampValue) : v.stringValue; }
  }
  return reply(200, doc(id));
}
const order = (pack = 'di-lam', more: Doc = {}): Doc => ({ uid: 'u1', pack, email: 'lan@example.com', name: 'Lan <b>', price: shop.find((p) => p.id === pack)!.price, code: 'ABC234', transfer: 'VLE DILAM ABC234', status: 'reported', createdAt: new Date(), reportedAt: new Date(), updatedAt: new Date(), ...more });
beforeEach(() => {
  db = {}; mails = []; missing = []; me = 'chu@example.com'; writeFails = false; mailFails = false;
  const page = (h: string) => ({ h, setTitle() { return this; }, addMetaTag() { return this; } });
  g = { console, Date,
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k: string) => props[k] ?? null }) }, Session: { getActiveUser: () => ({ getEmail: () => me }), getEffectiveUser: () => ({ getEmail: () => 'chu@example.com' }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, ScriptApp: { getOAuthToken: () => 't', getProjectTriggers: () => [], getService: () => ({ getUrl: () => 'https://script.google.com/exec' }) },
    MailApp: { sendEmail: (m: any) => { if (mailFails) throw new Error('hết lượt gửi thư'); mails.push(m); } }, UrlFetchApp: { fetch }, HtmlService: { createHtmlOutput: page },
    Utilities: { formatDate: (d: Date) => d.toISOString(), DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, newBlob: (s: string) => ({ getBytes: () => signed(Buffer.from(s)) }),
      computeDigest: (_: number, s: string) => signed(createHash('sha256').update(s).digest()), computeHmacSha256Signature: (m: number[], k: number[]) => signed(createHmac('sha256', Buffer.from(k)).update(Buffer.from(m)).digest()) } };
  runInNewContext(code, g);
});

describe('gửi tài liệu', () => {
  it('gói, tên, giá và chủ đề khớp với trang bán', () => {
    expect(Object.keys(g.PACKS)).toEqual(shop.map((p) => p.id));
    for (const p of shop) expect({ n: g.PACKS[p.id].name, p: g.PACKS[p.id].price, f: [...g.PACKS[p.id].files].map((f: string) => g.FILES[f]).sort() }).toEqual({ n: p.name, p: p.price, f: p.topics.map((t) => t.name).sort() });
  });
  it('quy tắc Firestore nhận đúng bốn gói', () => {
    const rules = readFileSync('firestore.rules', 'utf8'); expect(rules).not.toMatch(/@[a-z]/); for (const s of SOURCES) { expect(rules).toContain(`'s_${s}'`); expect(rules).toContain(`up('s_${s}')`); expect(rules).toContain(`'${s}'`); }
    expect(rules).toContain(`d.pack in [${shop.map((p) => `'${p.id}'`).join(', ')}]`);
  });
  it('báo mỗi đơn một lần, báo lại thì gửi thư tiếp', () => {
    db = { 'u1_di-lam': order(), 'u2_full': order('full', { status: 'pending' }) };
    g.baoDonMoi(); g.baoDonMoi();
    expect(mails).toHaveLength(1);
    expect(mails[0]).toMatchObject({ to: 'chu@example.com' });
    expect(mails[0].htmlBody).toContain('https://vinhpx95.github.io/voc-eng/quan-tri/#tim=ABC234'); expect(mails[0].htmlBody).toContain('79.000 đ'); expect(mails[0].htmlBody).not.toContain('119.000');
    db['u1_di-lam'].reportedAt = new Date(Date.now() + 1000); g.baoDonMoi(); expect(mails).toHaveLength(2);
  });
  it('đơn ghi sai giá thì nhắc chủ trang', () => {
    db = { 'u1_full': order('full', { price: 1000 }) }; g.baoDonMoi();
    expect(mails[0].htmlBody).toContain('gói này đang bán 119.000 đ');
  });
  it('gửi đủ link của gói và ghi là đã gửi', () => {
    db = { 'u1_di-lam': order() };
    expect(g.guiLink('u1_di-lam')).toContain('lan@example.com');
    expect(mails).toHaveLength(1); expect(mails[0].to).toBe('lan@example.com'); expect(mails[0].body.match(/X-Amz-Signature=[0-9a-f]{64}/g)).toHaveLength(5);
    expect(mails[0].htmlBody).toContain('120 MB'); expect(mails[0].htmlBody).toContain('Lan &lt;b&gt;'); expect(db['u1_di-lam'].status).toBe('sent');
  });
  it('thiếu file thì không gửi gì', () => {
    db = { 'u1_di-lam': order() }; missing = ['cong-so.zip'];
    expect(() => g.guiLink('u1_di-lam')).toThrow('Chưa có file cong-so.zip'); expect(mails).toHaveLength(0); expect(db['u1_di-lam'].status).toBe('reported');
  });
  it('không ghi được đơn thì không gửi thư, để khỏi gửi lặp', () => {
    db = { 'u1_di-lam': order('di-lam', { status: 'approved' }) }; writeFails = true; expect(() => g.guiLink('u1_di-lam')).toThrow('Firestore 500'); g.baoDonMoi(); expect(mails).toHaveLength(0);
  });
  it('đơn đã duyệt trên web: gửi đúng một lần, gửi lại giữ nguyên ngày nhận tiền', () => {
    db = { 'u1_di-lam': order('di-lam', { status: 'approved' }), 'u2_full': order('full', { status: 'pending' }) };
    g.baoDonMoi(); g.baoDonMoi(); expect(mails.map((m) => m.to)).toEqual(['lan@example.com']); expect(db['u1_di-lam'].status).toBe('sent'); expect(db['u2_full'].status).toBe('pending');
    const paid = new Date(1000); db['u1_di-lam'].createdAt = new Date(0); db['u1_di-lam'].paidAt = paid; db['u1_di-lam'].status = 'approved'; g.baoDonMoi(); expect(mails).toHaveLength(2); expect(db['u1_di-lam'].paidAt).toBe(paid); expect(+db['u1_di-lam'].sentAt).toBeGreaterThan(1000);
    Object.assign(db['u1_di-lam'], { createdAt: new Date(2000), status: 'approved' }); g.baoDonMoi(); expect(+db['u1_di-lam'].paidAt).toBeGreaterThan(2000); // hủy rồi mua lại là một lần trả tiền mới
  });
  it('đơn đã duyệt mà lỗi: giữ lại để thử tiếp, báo chủ trang một lần, đơn khác vẫn chạy', () => {
    db = { 'u1_di-lam': order('di-lam', { status: 'approved' }), 'u2_lam-quen': order('lam-quen', { status: 'approved', email: 'ha@example.com' }), 'u3_full': order('full') }; missing = ['cong-so.zip'];
    g.baoDonMoi(); g.baoDonMoi();
    expect(mails.map((m) => m.to)).toEqual(['chu@example.com', 'ha@example.com', 'chu@example.com']); expect(mails[0].body).toContain('cong-so.zip'); expect(db['u1_di-lam']).toMatchObject({ status: 'approved', note: 'Chưa có file cong-so.zip trong kho.' });
    missing = []; g.baoDonMoi(); expect(db['u1_di-lam']).toMatchObject({ status: 'sent', note: '' }); expect(mails).toHaveLength(4);
  });
  it('thư không đi được thì đơn quay về chờ gửi', () => {
    db = { 'u1_di-lam': order('di-lam', { status: 'approved' }) }; mailFails = true; g.baoDonMoi(); expect(db['u1_di-lam'].status).toBe('approved');
    mailFails = false; g.baoDonMoi(); expect(db['u1_di-lam'].status).toBe('sent'); expect(mails).toHaveLength(1);
  });
  it('người khác không dùng được, đơn hủy không gửi được, mã lạ bị chặn', () => {
    db = { 'u1_di-lam': order('di-lam', { status: 'cancelled' }) };
    expect(() => g.guiLink('u1_di-lam')).toThrow('Đơn đã hủy'); expect(() => g.guiLink('../users/u1')).toThrow('Mã đơn'); expect(() => g.guiLink('u9_full')).toThrow('Không tìm thấy');
    me = 'la@example.com'; for (const f of [() => g.guiLink('u1_di-lam'), () => g.ghiDon('u1_di-lam', 'unpaid')]) expect(f).toThrow('Chỉ chủ trang');
    expect(g.doGet({ parameter: {} }).h).toContain('Chỉ chủ trang'); expect(mails).toHaveLength(0);
  });
  it('ghi chưa thấy tiền, hủy, nhưng không đụng đơn đã gửi', () => {
    db = { 'u1_di-lam': order(), 'u1_full': order('full', { status: 'sent', sentAt: new Date() }) };
    g.ghiDon('u1_di-lam', 'unpaid'); expect(db['u1_di-lam'].status).toBe('unpaid'); expect(() => g.ghiDon('u1_full', 'cancelled')).toThrow('đã gửi link'); expect(() => g.ghiDon('u1_di-lam', 'sent')).toThrow();
  });
  it('trang quản lý mở được ở mọi trạng thái', () => {
    for (const status of ['pending', 'reported', 'approved', 'unpaid', 'sent', 'cancelled']) {
      db = { 'u1_di-lam': order('di-lam', { status, sentAt: new Date() }) };
      expect(g.doGet({ parameter: {} }).h).toContain('?id=u1_di-lam');
      const h = g.doGet({ parameter: { id: 'u1_di-lam' } }).h; expect(h).toContain('VLE DILAM ABC234'); expect(h).toContain('Lan &lt;b&gt;'); expect(h.includes("run('guiLink')")).toBe(status !== 'cancelled');
    }
    expect(g.doGet({ parameter: { kiem: '1' } }).h).toContain('Có file du-hoc.zip: 120 MB');
  });
});
