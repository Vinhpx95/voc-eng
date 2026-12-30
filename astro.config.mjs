import { defineConfig } from 'astro/config';
// Bản xem thử gộp mọi bài vào một file cho dễ cập nhật; web thật tải từng bài.
const preview = process.env.PUBLIC_PREVIEW === '1';
export default defineConfig({
  site: process.env.SITE_URL || undefined,
  trailingSlash: 'always',
  devToolbar: { enabled: false },
  vite: preview ? { build: { rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'lessons', test: /content[\\/]lessons/ }] } } } } } : {},
});
