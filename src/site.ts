// Tên thương hiệu. PDF và audio cũng đọc tên từ đây; public/manifest.webmanifest phải sửa riêng.
export const site = {
  name: 'Voc Lang Eng',
  description: 'Học nói tiếng Anh theo tình huống cho người đi học và đi làm. Câu ngắn, dùng được ngay, vào là học, không cần đăng nhập.',
  /** Chưa ra mắt thì chặn máy tìm kiếm. Đổi thành true sau khi có người soát nội dung. */
  launched: false,
};
/** '/' ở tên miền riêng, '/voc-eng/' trên GitHub Pages. */
export const base = import.meta.env.BASE_URL;
export const preview = import.meta.env.PUBLIC_PREVIEW === '1';
