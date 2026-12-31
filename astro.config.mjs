import { defineConfig } from 'astro/config';
// Bản xem thử gộp mọi bài vào một file cho dễ cập nhật; web thật tải từng bài.
const preview = process.env.PUBLIC_PREVIEW === '1';
export default defineConfig({
  site: process.env.SITE_URL || undefined,
  base: process.env.BASE_PATH || '/', // GitHub Pages chạy ở đường dẫn con
  publicDir: process.env.STATIC_DIR || './public',
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  vite: { build: {
    // iPhone 7, 8, X dừng ở iOS 15 và 16. Có mốc này thì màu light-dark() được viết lại thành cách cũ, không thì các máy đó mất hết màu.
    cssTarget: ['ios15.4', 'safari15.4', 'chrome100', 'firefox100'],
    ...(preview && { rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'lessons', test: /content[\\/]lessons/ }] } } } }),
  } },
});
