import type { Data, Day, Person, Sale } from '../app/admin-view';
import { vnDay } from './source';

/** Đổi câu trả lời của Firestore thành số liệu cho trang quản trị. */
type Field = { stringValue?: string; integerValue?: string; timestampValue?: string };
type Doc = { name: string; fields?: Record<string, Field> };
const val = (d: Doc, k: string) => d.fields?.[k], text = (d: Doc, k: string) => val(d, k)?.stringValue ?? '', whole = (d: Doc, k: string) => Number(val(d, k)?.integerValue ?? 0);
const time = (d: Doc, k: string) => { const t = Date.parse(val(d, k)?.timestampValue ?? ''); return Number.isNaN(t) ? undefined : t; };
const idOf = (d: Doc) => d.name.split('/').pop()!;

export const dayIds = (at: number, n = 60) => Array.from({ length: n }, (_, i) => vnDay(at - (n - 1 - i) * 864e5));
export function toDays(ids: string[], rows: { found?: Doc }[]): Day[] {
  const by = new Map(rows.flatMap((r) => (r.found ? [[idOf(r.found), r.found] as const] : [])));
  return ids.map((day) => {
    const d = by.get(day), from: Record<string, number> = {};
    for (const k in d?.fields) if (k.startsWith('s_')) from[k.slice(2)] = whole(d!, k);
    return { day, visits: d ? whole(d, 'visits') : 0, fresh: d ? whole(d, 'fresh') : 0, learn: d ? whole(d, 'learn') : 0, from };
  });
}
export const toSales = (rows: { document?: Doc }[]): Sale[] => rows.flatMap(({ document: d }) => (d ? [{
  id: idOf(d), pack: text(d, 'pack'), price: whole(d, 'price'), email: text(d, 'email'), name: text(d, 'name') || 'Chưa có tên', transfer: text(d, 'transfer'), status: text(d, 'status') as Sale['status'],
  made: time(d, 'createdAt') ?? 0, reported: time(d, 'reportedAt'), sent: time(d, 'sentAt'), paid: time(d, 'paidAt'), note: text(d, 'note') }] : []));
export const toPeople = (rows: { document?: Doc }[]): Person[] => rows.flatMap(({ document: d }) => (d ? [{
  email: text(d, 'email'), name: text(d, 'name') || 'Chưa có tên', from: text(d, 'from'), joined: time(d, 'joined') ?? 0, last: time(d, 'last') ?? 0, lessons: whole(d, 'lessons') }] : []));
export type Loaded = Omit<Data, 'at'>;
