import type { LessonMeta } from './types';
/** Biểu tượng và sắc màu cho từng tình huống, suy từ tên bài và nơi chốn. Luật đứng trước được ưu tiên. */
type Tint = 'go' | 'eat' | 'work' | 'study' | 'talk';
const rules: [RegExp, Tint, string][] = [
  [/học trực tuyến|qua mạng|họp trực tuyến/, 'work', '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/><path d="M10.500 7.800v4.400l3.500-2.200z" fill="currentColor"/>'],
  [/sân bay|chuyến bay|hành lý/, 'go', '<path d="M21 4c-1-1-2.600-.7-3.600.3L14 7.700 5.500 5.500 4 7l7 3.700-3.300 3.300-2.700-.4L3.500 15l3.600 1.900L9 20.500l1.400-1.500-.4-2.700 3.300-3.300L17 20l1.500-1.500L16.300 10l3.400-3.400c1-1 2.300-1.600 1.300-2.600z"/>'],
  [/khách sạn/, 'go', '<path d="M3 19V6M3 15h18v4M21 15v-2a4 4 0 0 0-4-4h-6v6"/><circle cx="7" cy="11.500" r="1.800"/>'],
  [/tàu|xe buýt/, 'go', '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M8 21l2-4M16 21l-2-4"/><path d="M8.500 14h.01M15.500 14h.01"/>'],
  [/taxi/, 'go', '<path d="M4 17v-4l2-6h12l2 6v4zM4 13h16M10 7V4.500h4V7M6 17v2.500M18 17v2.500"/><path d="M7.500 15h.01M16.500 15h.01"/>'],
  [/đường(?! đến)|trên phố|chuyến đi|du lịch|trao đổi$/, 'go', '<path d="M12 21s-7-6-7-11.500a7 7 0 0 1 14 0C19 15 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>'],
  [/khám|thuốc|không khỏe|sống khỏe|bảo hiểm/, 'talk', '<rect x="3.500" y="7" width="17" height="13" rx="2.500"/><path d="M9 7V4h6v3M12 10.500v6M9 13.500h6"/>'],
  [/món(?! đồ)|nhà hàng(?! xóm)|quán ăn|ăn trưa|ăn tối|bữa tối|bữa trưa/, 'eat', '<path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-7M17 14c-2.500 0-3-2-3-5 0-3.500 1.500-6 3-6z"/>'],
  [/^(?!.*(thợ|cửa hàng điện thoại|cũng nhìn|giấc ngủ)).*(gọi (điện|cho|đến|lại|xuống|bộ phận|tổng đài)|điện thoại|cuộc gọi|khách gọi)/, 'work', '<path d="M6 3h3l1.500 5-2 1.500a12 12 0 0 0 6 6l1.500-2 5 1.500v3a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z"/>'],
  [/thợ/, 'talk', '<path d="M14.500 6.500a4 4 0 0 1 5-3l-2.500 2.500 1 2 2 1 2-2.500a4 4 0 0 1-5.500 4.500L9 18.500A2.100 2.100 0 1 1 6 15.500l7.500-7.500z" transform="translate(-1 1)"/>'],
  [/cà phê|cốc trà|máy pha/, 'eat', '<path d="M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10.500h1.500a2.500 2.500 0 0 1 0 5H17M8 3v2.500M12.500 3v2.500"/>'],
  [/tiệc|tết|sở thích|phim|tụ tập/, 'talk', '<path d="M12 3l2.600 5.700 6.200.6-4.700 4.100 1.400 6.100L12 16.300l-5.500 3.200 1.400-6.100L3.200 9.300l6.200-.6z"/>'],
  [/số liệu|con số|biểu đồ|nghiên cứu/, 'work', '<path d="M4 4v16h16M8.500 16v-4M12.500 16V8M16.500 16v-6"/>'],
  [/thanh toán|ngân hàng|tiền|lương|giá$|đầu tư|hợp đồng|giao dịch/, 'eat', '<rect x="3" y="6" width="18" height="13" rx="2.500"/><path d="M3 10.500h18M7 15h4"/>'],
  [/mua|cửa hàng|gian hàng|trả hàng|đơn hàng|hiệu sách|sản phẩm(?! lỗi)/, 'eat', '<path d="M5 8h14l1 12.500H4zM8.500 10.500V7a3.500 3.500 0 0 1 7 0v3.500"/>'],
  [/thuyết trình|bài nói|phát biểu ứng|trình bày|hội thảo|tọa đàm|luận văn|hội đồng|tranh biện|bài thuyết|người nghe|nhóm khách/, 'study', '<path d="M3 4h18M4.500 4v11h15V4M12 15v3M8.500 21l3.500-3 3.500 3M8.500 11.500l2.500-2.500 2 2 3-3"/>'],
  [/hẹn|giờ và ngày|lịch(?! sự)|trễ|muộn(?!\. họp)|hạn chót|đúng giờ|hết giờ|kế hoạch cuối|kỳ nghỉ|xin nghỉ phép/, 'work', '<rect x="3.500" y="5" width="17" height="15.500" rx="2.500"/><path d="M3.500 10h17M8 3v4M16 3v4M8 14h3"/>'],
  [/nhà(?! tuyển)|gia đình|ký túc|hàng xóm|căn hộ|người thân/, 'talk', '<path d="M4 11l8-7 8 7v8.500a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM9.500 20.500V14h5v6.500"/>'],
  [/phỏng vấn|tuyển dụng|nhận việc$|ứng viên/, 'work', '<rect x="4" y="3.500" width="16" height="17" rx="2.500"/><circle cx="12" cy="10" r="2.500"/><path d="M8 17a4 4 0 0 1 8 0"/>'],
  [/họp|nhóm|đồng nghiệp|bạn quốc tế/, 'work', '<circle cx="8.500" cy="8" r="3.200"/><path d="M2.500 19.500a6 6 0 0 1 12 0M15.500 5.200a3.200 3.200 0 0 1 0 5.800M17.500 14a6 6 0 0 1 4 5.500"/>'],
  [/xin lỗi|cảm ơn|động viên|an ủi|chia tay|tinh thần|hòa giải|cãi/, 'talk', '<path d="M12 20s-8-4.800-8-10.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8 2.500C20 15.200 12 20 12 20z"/>'],
];
const book: [Tint, string] = ['study', '<path d="M12 6.500C10 5 7 4.500 3.500 4.500v13.500c3.500 0 6.500.5 8.500 2 2-1.500 5-2 8.500-2V4.500C17 4.500 14 5 12 6.500zM12 6.500V20"/>'];
const bag: [Tint, string] = ['work', '<rect x="3" y="7.500" width="18" height="12.500" rx="2.500"/><path d="M8.500 7.500V5a1.500 1.500 0 0 1 1.500-1.500h4A1.500 1.500 0 0 1 15.500 5v2.500M3 13h18"/>'];
const chat: [Tint, string] = ['talk', '<path d="M4 5h12a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3H9l-5 4z"/><path d="M8.500 9h6M8.500 12h3.500"/>'];
export function topic(l: Pick<LessonMeta, 'name' | 'place' | 'group'>) {
  const s = `${l.name}. ${l.place}`.toLowerCase(), r = rules.find(([re]) => re.test(s)), n = l.name.toLowerCase();
  const [tint, d] = r ? [r[1], r[2]] : /giá$|nhận việc$/.test(n) ? bag : l.group === 'hoc' ? book : l.group === 'lam' ? bag : chat;
  return { tint, svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>` };
}
