# Cài phần bán tài liệu qua email

Làm một lần, khoảng 30 phút. Xong thì mỗi đơn chạy như sau:

1. Khách chọn gói trên web, đăng nhập Google, quét mã chuyển khoản, bấm "Tôi đã chuyển khoản".
2. Trong khoảng 5 phút bạn nhận email báo đơn, có số tiền, nội dung chuyển khoản và email người mua.
3. Bạn mở app ngân hàng xem tiền đã vào chưa, rồi bấm **Xem đơn và gửi link** trong email. Trang quản trị mở ra đúng đơn đó.
4. Bấm **Đã thấy tiền, gửi link**. Trong khoảng 5 phút khách nhận link, dùng được 24 giờ.

Trang quản trị ở <https://vinhpx95.github.io/voc-eng/quan-tri/>, nên lưu vào dấu trang. Ở đó còn có lượt truy cập và danh sách người học.

**Đừng gửi khóa hay mật khẩu cho ai, kể cả Claude.** Kho mã này công khai, nên cũng đừng ghi khóa vào file nào ở đây.

## 1. Chọn tài khoản Gmail

Người mua sẽ thấy địa chỉ Gmail này, nên dùng một Gmail riêng cho Voc Lang Eng thì hơn.

Vào [Firebase](https://console.firebase.google.com/project/voc-lang-eng/settings/iam), mục **Users and permissions**. Nếu Gmail đó chưa có trong danh sách thì bấm **Add member**, chọn vai trò **Editor**. Mọi bước sau đều làm bằng Gmail này.

## 2. Quy tắc Firestore

1. Mở [quy tắc Firestore](https://console.firebase.google.com/project/voc-lang-eng/firestore/rules).
2. Xóa hết nội dung cũ, dán toàn bộ file `soat/quy-tac-firestore.txt` trên máy bạn, bấm **Publish**.

File đó là [firestore.rules](../firestore.rules) đã điền sẵn email quản trị. Kho mã công khai nên bản có email chỉ nằm trên máy bạn. Muốn đổi người quản trị thì sửa dòng `admin()` ngay trong Firebase, rồi **Publish**.

## 3. Tạo kho chứa file

1. Vào Cloudflare, mục **R2 Object Storage**, bấm **Create bucket**, đặt tên `voc-lang-eng-tai-lieu`. Không bật truy cập công khai.
2. Tải các file zip lên. Mỗi chủ đề một file, tên phải đúng từng chữ:

| Gói | File |
|---|---|
| Làm quen | `hang-ngay.zip` |
| Đi du học | `du-hoc.zip`, `du-lich.zip` |
| Đi làm | `phong-van.zip`, `hop-hanh.zip`, `trinh-bay.zip`, `khach-hang.zip`, `cong-so.zip` |
| Full | đủ tám file trên, không cần file riêng |

File nào xong trước thì tải lên trước. Thiếu file thì script không gửi thư, nên khách không bao giờ nhận thiếu.

## 4. Tạo khóa chỉ được đọc

1. Ở trang R2, khung **Account Details**, bấm **Manage** cạnh **API Tokens**, rồi **Create Account API token**.
2. **Permissions** chọn **Object Read only**. **Specify bucket** chọn đúng `voc-lang-eng-tai-lieu`.
3. **TTL** chọn **Forever**. Phần lọc địa chỉ IP để trống. Bấm tạo.
4. Giữ trang kết quả đang mở, để chép **Access Key ID** và **Secret Access Key** ở bước 5. Secret chỉ hiện một lần.

## 5. Tạo script

1. Mở [Apps Script](https://script.google.com), bấm **New project**, đặt tên `Voc Lang Eng gui tai lieu`.
2. Vào **Project Settings** (bánh răng), bật **Show "appsscript.json" manifest file in editor**.
3. Về **Editor**. Mở `appsscript.json`, xóa hết, dán nội dung file [appsscript.json](appsscript.json).
4. Mở `Code.gs`, xóa hết, dán nội dung file [Code.gs](Code.gs). Bấm lưu.
5. Vào lại **Project Settings**, kéo xuống **Script Properties**, thêm bốn dòng:

| Property | Giá trị |
|---|---|
| `R2_ACCOUNT_ID` | Account ID, xem ở trang tổng quan R2 |
| `R2_ACCESS_KEY_ID` | Access Key ID ở bước 4 |
| `R2_SECRET_ACCESS_KEY` | Secret Access Key ở bước 4 |
| `R2_BUCKET` | `voc-lang-eng-tai-lieu` |

Muốn nhận báo đơn ở email khác thì thêm `OWNER_EMAIL`. Muốn người mua trả lời về email khác thì thêm `REPLY_TO`.

## 6. Triển khai và bật báo đơn

1. Bấm **Deploy**, **New deployment**, chọn loại **Web app**. **Execute as** chọn **Me**, **Who has access** chọn **Only myself**. Bấm **Deploy**.
2. Google hỏi quyền thì chọn đúng Gmail ở bước 1. Màn hình báo "Google hasn't verified this app" là bình thường, vì đây là script của chính bạn. Bấm **Advanced**, rồi **Go to…**, rồi **Allow**.
3. Chép **Web app URL**, lưu vào dấu trang. Đây là trang dự phòng để xem đơn và gửi link ngay lập tức, hằng ngày bạn dùng trang quản trị trên web.
4. Trong Editor, chọn hàm **setup** ở thanh trên, bấm **Run**. Xem phần **Execution log**: dòng nào cũng `OK` là xong. File zip nào chưa tải lên thì dòng đó báo `LỖI`, đúng như vậy.

Muốn kiểm tra lại lúc nào cũng được: mở trang xem đơn, bấm **Kiểm tra cài đặt** ở cuối trang.

## 7. Điền tài khoản ngân hàng

Mở [src/lib/shop.ts](../src/lib/shop.ts), thay **cả bốn ô** trong đoạn `const own`. Đừng sửa đoạn `const blank` ngay phía trên.

| Ô | Ví dụ |
|---|---|
| `bankId` | mã ngân hàng: `VCB`, `TCB`, `MB`, `ACB`, `BIDV`… |
| `bankName` | tên ngân hàng để khách đọc |
| `accountNo` | số tài khoản, viết liền |
| `accountName` | tên chủ tài khoản, không dấu |

Còn sót ô nào thì trang vẫn hiện mã mẫu và nhắc đừng chuyển tiền. Điền xong, nhắn Claude thử mã QR rồi đưa lên web.

## 8. Mở bán từng gói

Khi file của một gói đã nằm trong kho, nhắn Claude mở bán gói đó. Trước khi mở, nên tự mua thử một lần với số tiền thật để thấy đủ các email: mở trang Tài liệu với địa chỉ có thêm `?mua-thu` ở cuối, các nút mua sẽ bấm được.

## Về sau

- **Đổi giá:** đổi ở cả `src/lib/shop.ts` và `Code.gs`.
- **Sửa Code.gs:** dán bản mới rồi lưu là phần chạy 5 phút một lần dùng bản mới ngay. Muốn trang dự phòng cũng đổi theo thì vào **Deploy**, **Manage deployments**, bấm bút chì, chọn **New version**, bấm **Deploy**.
- **Khách báo link hết hạn:** mở trang quản trị, tìm email của khách ở mục Đơn hàng, bấm **Gửi lại link mới**.
