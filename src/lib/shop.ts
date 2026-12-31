// Trang bán tài liệu: gói, giá, mức mời cà phê và chỗ điền tài khoản nhận tiền. Repo này công khai, không để file bán ở đây.
import { preview } from '../site';

/** Tài khoản nhận tiền do chủ trang tự điền. Còn trống thì trang chưa nhận tiền: gói ghi "Sắp mở bán", phần mời cà phê ẩn đi. */
export const pay = { bankId: '', bankName: '', accountNo: '', accountName: '' };
/** Bản xem mẫu: mở mọi bước bằng thông tin giả, mã QR có chữ MẪU. */
export const demo = preview;
export const canPay = demo || !!(pay.bankId && pay.accountNo && pay.accountName);

export type Topic = { name: string; lessons: string[]; extra?: string };
export type Pack = { id: string; name: string; sub: string; price: number; code: string; tint: string; icon: string; topics: Topic[]; ready: boolean };
const T: Record<string, Topic> = {
  hangNgay: { name: 'Giao tiếp hằng ngày', lessons: ['Người lạ trước cửa nhà mình', 'Ba mươi giây trong thang máy', 'Cúp nước lúc đang gội đầu', 'Hát to quá, nhà bên sang gõ cửa', 'Hai hôm không thấy hàng xóm đâu', 'Mẹ hỏi gì, mình dịch nấy', 'Năm giờ sáng, rủ nhau ra biển', 'Mượn xe, trả về một vết xước', 'Hôm nay mình không ổn lắm', 'Ngày nhà bên dọn đi'] },
  duHoc: { name: 'Du học', lessons: ['Hai nơi ghi hai hạn nộp khác nhau', 'Giành học bổng bằng chuyện thật', 'Phỏng vấn visa', 'Chủ nhà đòi cọc ngay hôm nay', 'Mở tài khoản, tờ séc đầu tiên', 'Bạn mới trong lớp', 'Giơ tay khi mình bị lạc bài', 'Xin được thuyết trình một đoạn', 'Gặp giáo sư hướng dẫn', 'Ngày hội việc làm'] },
  duLich: { name: 'Du lịch nước ngoài', lessons: ['Cổng tự động không nhận hộ chiếu', 'Hành lý không ra', 'Hỏi đường, đi tàu điện', 'Nhận phòng, báo phòng có lỗi', 'Gọi món, nói mình dị ứng', 'Ở hiệu thuốc', 'Mua nhầm cỡ, xin đổi lại', 'Chuyến trễ, vali lạc ở Sydney', 'Cửa máy bay vừa đóng', 'Gói chuyến đi trong một phút'] },
  phongVan: { name: 'Phỏng vấn xin việc', extra: 'Thêm 3 buổi phỏng vấn thử', lessons: ['Khi họ bảo: Kể về bạn đi', 'Bị hỏi điểm yếu, hỏi lương', 'Điều bạn tự hào nhất', 'Kể lỗi của mình mà vẫn ghi điểm', 'Khi đồng nghiệp không cùng ý', 'Bạn biết gì về chúng tôi?', 'Hồ sơ mỏng thì nói gì?', 'Vòng hai qua video', 'Đến lượt bạn hỏi', 'Tin vui đến, hỏi khéo về lương'] },
  hopHanh: { name: 'Họp hành', extra: 'Thêm 2 cuộc họp thử', lessons: ['Đang họp thì mất tiếng', 'Sếp hỏi: Có kịp không?', 'Chưa hiểu thì đừng gật', 'Để người ít nói được nói hết', 'Sếp đã quyết, mình thấy chưa ổn', 'Bị gọi tên lúc chưa có ý gì', 'Lần đầu điều hành cuộc họp', 'Kéo cuộc họp về đúng hướng', 'Mười phút cuối: ai làm gì?', 'Xin sếp cho dẫn một dự án'] },
  trinhBay: { name: 'Thuyết trình', extra: 'Thêm 2 bài nói thử', lessons: ['Mở lời khi cả phòng nhìn mình', 'Khi người nghe khoanh tay', 'Kể một chuyện thật cho dễ tin', 'Dẫn cả phòng sang ý tiếp theo', 'Màn hình trắng giữa bài nói', 'Theo một đơn hàng từ đầu đến cuối', 'Khi biểu đồ có đoạn đi xuống', 'Năm phút cuối, ba con số', 'Hỏi đáp khi cả phòng im lặng', 'Cho xem thử rồi hẹn bước tiếp'] },
  khachHang: { name: 'Khách hàng và bán hàng', lessons: ['Khách bảo chỉ xem thôi', 'Khách chùn lại vì tổng tiền', 'Gọi cho khách, hẹn gặp', 'Xin lỗi và sửa sai', 'Trừ nhầm tiền, khách nổi giận', 'Cầm micro nói về công ty', 'Chỗ khác chào giá rẻ hơn', 'Nhắc khéo khi khách im lặng', 'Khi khách đòi thêm', 'Mời đối tác đi ăn'] },
  congSo: { name: 'Công sở hằng ngày', lessons: ['Ngày đầu, chào cả nhóm', 'Chỉ việc cho người mới', 'Chuyện phiếm bên máy pha cà phê', 'Sắp đến giờ mà máy không cho vào', 'Báo trước khi trễ hẹn', 'Báo sự cố, nhận lỗi', 'Nghe máy hộ và báo lại', 'Sếp giao thêm, lịch đã kín', 'Xin nghỉ và bàn giao', 'Đánh giá sau một năm, xin tăng lương'] },
};
/** ready: đã có đủ file để gửi. Xếp theo giá tăng dần, gói cuối gồm cả ba gói trên. */
const three: Pack[] = [
  { id: 'lam-quen', name: 'Làm quen', sub: 'Cho người mới tập nói: chuyện hàng xóm, bạn bè, mỗi ngày.', price: 39000, code: 'LAMQUEN', tint: 'talk', ready: false, topics: [T.hangNgay],
    icon: '<path d="M4 5h12a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3H9l-5 4z"/><path d="M8.500 9h6M8.500 12h3.500"/>' },
  { id: 'di-du-hoc', name: 'Đi du học', sub: 'Từ hồ sơ, visa đến lớp học và những chuyến đi.', price: 59000, code: 'DUHOC', tint: 'eat', ready: false, topics: [T.duHoc, T.duLich],
    icon: '<path d="M21 4c-1-1-2.600-.7-3.600.3L14 7.700 5.500 5.500 4 7l7 3.700-3.300 3.300-2.700-.4L3.500 15l3.600 1.900L9 20.500l1.400-1.500-.4-2.700 3.300-3.300L17 20l1.500-1.500L16.300 10l3.400-3.400c1-1 2.300-1.600 1.300-2.600z"/>' },
  { id: 'di-lam', name: 'Đi làm', sub: 'Từ buổi phỏng vấn đến ngày xin tăng lương.', price: 79000, code: 'DILAM', tint: 'work', ready: false, topics: [T.phongVan, T.hopHanh, T.trinhBay, T.khachHang, T.congSo],
    icon: '<rect x="3" y="7.500" width="18" height="12.500" rx="2.500"/><path d="M8.500 7.500V5a1.500 1.500 0 0 1 1.500-1.500h4A1.500 1.500 0 0 1 15.500 5v2.500M3 13h18"/>' },
];
export const full: Pack = { id: 'full', name: 'Full', sub: 'Trọn cả ba gói trên.', price: 119000, code: 'FULL', tint: 'study', ready: false, topics: three.flatMap((p) => p.topics),
  icon: '<path d="M12 6.500C10 5 7 4.500 3.500 4.500v13.500c3.500 0 6.500.5 8.500 2 2-1.500 5-2 8.500-2V4.500C17 4.500 14 5 12 6.500zM12 6.500V20"/>' };
/** Đơn hàng thật (lưu Firestore, báo mail cho chủ trang) chưa nối, nên web thật chưa mở nút mua dù gói đã đủ file. */
const orders = false;
export const sellable = (p: Pack) => demo || (orders && canPay && p.ready);
export const shop = [...three, full];
export const count = (p: Pack) => p.topics.reduce((n, t) => n + t.lessons.length, 0);
/** Mua lẻ ba gói rồi trừ giá gói Full. */
export const saved = three.reduce((n, p) => n + p.price, 0) - full.price;
export const vnd = (n: number) => `${String(n).replace(/\B(?=(\d{3})+$)/g, '.')} đ`;

export const coffee = { min: 10000, message: 'Moi ca phe Voc Lang Eng', tiers: [{ price: 20000, name: 'Cà phê đen' }, { price: 30000, name: 'Cà phê sữa' }, { price: 50000, name: 'Thêm bánh mì' }] };
