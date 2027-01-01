import { shop } from '../lib/shop';
import type { Data } from './admin-view';
import type { Status } from './orders';

/** Số liệu giả cho bản mẫu. Không có người hay đơn nào ở đây là thật. */
export function demoData(): Data {
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, at = Date.now(), DAY = 864e5, HOUR = 36e5;
  const mid = new Date(at); mid.setHours(0, 0, 0, 0);
  const share: [string, number][] = [['tiktok', .41], ['facebook', .21], ['direct', .15], ['youtube', .1], ['google', .07], ['zalo', .04], ['other', .02]];
  const days = Array.from({ length: 60 }, (_, i) => {
    const d = new Date(mid); d.setDate(d.getDate() - 59 + i);
    const visits = Math.round((20 + i * 2.100) * (.82 + r() * .4) * ([0, 6].includes(d.getDay()) ? 1.200 : 1) * (i === 59 ? .6 : 1)), from: Record<string, number> = {}; let left = visits;
    share.forEach(([k, p], j) => { const n = j === share.length - 1 ? left : Math.min(left, Math.round(visits * p * (.8 + r() * .4))); if (n) from[k] = n; left -= n; });
    return { day: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, visits, fresh: Math.round(visits * (.48 + r() * .12)), learn: Math.round(visits * (.24 + r() * .08)), from };
  });
  const ho = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi'], ten = ['Minh Anh', 'Thu Hà', 'Quốc Bảo', 'Ngọc Linh', 'Đức Huy', 'Khánh Vy', 'Hải Nam', 'Phương Thảo', 'Tuấn Kiệt', 'Mai Chi', 'Gia Hân'];
  const plain = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/ /g, '');
  const people = Array.from({ length: 64 }, (_, i) => {
    const t = ten[i % 11], name = `${ho[(i * 3) % 8]} ${t}`, joined = at - (i * i * .0125 + r()) * DAY - HOUR;
    return { name, email: `${plain(t)}.${plain(ho[(i * 3) % 8])}${i + 1}@example.com`, from: share[Math.floor(r() * r() * 7)][0], joined, last: joined + (at - joined) * (.35 + r() * .64), lessons: Math.round(r() * r() * 45) };
  });
  const list: [number, string, Status, number][] = [[2, 'di-lam', 'reported', .4], [9, 'lam-quen', 'reported', 2.200], [5, 'full', 'pending', 5], [14, 'di-du-hoc', 'unpaid', 20], [3, 'full', 'sent', 8], [21, 'lam-quen', 'sent', 27], [11, 'di-lam', 'sent', 31], [17, 'full', 'sent', 52], [26, 'lam-quen', 'sent', 75], [8, 'di-du-hoc', 'sent', 99], [30, 'lam-quen', 'cancelled', 110], [33, 'full', 'sent', 130], [37, 'di-lam', 'sent', 190], [41, 'lam-quen', 'sent', 215], [44, 'full', 'sent', 290], [47, 'di-lam', 'sent', 340], [52, 'di-du-hoc', 'sent', 420], [55, 'lam-quen', 'sent', 610]];
  const orders = list.map(([who, pack, status, h]) => {
    const p = shop.find((x) => x.id === pack)!, code = Array.from({ length: 6 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(r() * 32)]).join(''), made = at - h * HOUR - 9e5, paid = status !== 'pending' && status !== 'cancelled';
    return { id: `m${who}_${pack}`, pack, price: p.price, email: people[who].email, name: people[who].name, transfer: `VLE ${p.code} ${code}`, status, made, reported: paid ? at - h * HOUR : undefined, sent: status === 'sent' ? at - h * HOUR + 12e5 : undefined };
  });
  return { days, orders, people, at };
}
