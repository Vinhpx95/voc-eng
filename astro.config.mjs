import { defineConfig } from 'astro/config';
// Bản xem thử gộp mọi bài vào một file cho dễ cập nhật; web thật tải từng bài.
const preview = process.env.PUBLIC_PREVIEW === '1';
export default defineConfig({
  site: process.env.SITE_URL || undefined,
  base: process.env.BASE_PATH || '/', // GitHub Pages chạy ở đường dẫn con
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  vite: preview ? { build: { rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'lessons', test: /content[\\/]lessons/ }] } } } } } : {},
});
