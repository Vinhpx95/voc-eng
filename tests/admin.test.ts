import { describe, expect, it } from 'vitest';
import { body, first, type Data } from '../src/app/admin-view';
import { dayIds, toDays, toPeople, toSales } from '../src/lib/admin-data';
import { sourceOf, vnDay } from '../src/lib/source';

describe('nguồn khách', () => {
  const at = (search = '', agent = 'Chrome', ref = '') => sourceOf(search, agent, ref, 'vinhpx95.github.io');
  it('link có src thắng, rồi tới app, rồi trang trước', () => {
    expect(at('?src=TikTok', 'Zalo', 'https://www.google.com/')).toBe('tiktok'); expect(at('?utm_source=fb')).toBe('facebook'); expect(at('?src=bao-chi')).toBe('other');
    expect(at('', 'Mozilla Instagram 300 FBAN', '')).toBe('instagram'); expect(at('', '[FBAN/FBIOS]', '')).toBe('facebook'); expect(at('', 'musical_ly', '')).toBe('tiktok');
    for (const [u, s] of [['https://www.google.com.vn/', 'google'], ['https://l.facebook.com/l.php', 'facebook'], ['https://m.youtube.com/', 'youtube'], ['https://chat.zalo.me/', 'zalo'], ['https://l.threads.com/', 'threads'], ['https://notgoogle.example/', 'other'], ['https://vinhpx95.github.io/voc-eng/', 'direct'], ['', 'direct']]) expect(at('', 'Chrome', u)).toBe(s);
  });
  it('ngày theo giờ Việt Nam', () => { expect(vnDay(Date.UTC(2026, 11, 31, 16, 59))).toBe('2026-12-31'); expect(vnDay(Date.UTC(2026, 11, 31, 17))).toBe('2027-01-01'); });
});
describe('số liệu trang quản trị', () => {
  const at = Date.UTC(2027, 0, 1, 5), day = (n: number) => new Date(at - n * 864e5).toISOString(), name = (x: string) => `projects/p/databases/(default)/documents/${x}`;
  const sale = (id: string, status: string, more: Record<string, string>) => ({ document: { name: name(`orders/${id}`), fields: { pack: { stringValue: 'full' }, price: { integerValue: '119000' }, email: { stringValue: 'a@example.com' }, name: { stringValue: '<b>A' }, transfer: { stringValue: 'VLE FULL ABC234' }, status: { stringValue: status }, createdAt: { timestampValue: day(9) }, ...Object.fromEntries(Object.entries(more).map(([k, v]) => [k, { timestampValue: v }])) } } });
  const data = (orders: unknown[]): Data => ({ at, days: toDays(dayIds(at), [{ found: { name: name('visits/2027-01-01'), fields: { visits: { integerValue: '7' }, fresh: { integerValue: '4' }, s_tiktok: { integerValue: '7' } } } }, {}]), orders: toSales(orders as never), people: toPeople([{ document: { name: name('people/u'), fields: { email: { stringValue: 'a@example.com' }, joined: { timestampValue: day(0) }, last: { timestampValue: day(0) }, lessons: { integerValue: '3' } } } }]) });
  it('đủ 60 ngày, ngày chưa có số là 0', () => { const d = data([]).days; expect(d).toHaveLength(60); expect(d[59]).toEqual({ day: '2027-01-01', visits: 7, fresh: 4, learn: 0, from: { tiktok: 7 } }); expect(d[0].visits).toBe(0); });
  it('doanh thu theo ngày nhận tiền, gửi lại không đổi, đơn hủy không tính', () => {
    const text = (o: unknown[]) => String(body(data(o), { ...first(), span: 7 })); // gói Full, 119.000 đ
    expect(text([sale('u_full', 'sent', { sentAt: day(0), paidAt: day(1) })])).toContain('1 đơn, 119.000 đ');
    expect(text([sale('u_full', 'sent', { sentAt: day(0), paidAt: day(8) })])).not.toContain('1 đơn');
    expect(text([sale('u_full', 'approved', { sentAt: day(1), paidAt: day(1) })])).toContain('1 đơn, 119.000 đ');
    for (const s of ['cancelled', 'pending', 'reported']) expect(text([sale('u_full', s, { paidAt: day(1) })])).not.toContain('1 đơn, 119');
  });
  it('tên người mua được thoát ký tự', () => { const h = String(body(data([sale('u_full', 'reported', { reportedAt: day(0) })]), { ...first(), tab: 'don-hang' })); expect(h).toContain('&#60;b&#62;A'); expect(h).not.toContain('<b>A'); });
});
