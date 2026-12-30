// Bản xem thử: chỉ gồm app, đường dẫn tương đối, để mở được ngoài tên miền chính. Kết quả ở dist-preview/.
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
const out = 'dist-preview';
execSync(`npx astro build --outDir ${out}`, { stdio: 'inherit', env: { ...process.env, PUBLIC_PREVIEW: '1' } });
for (const f of readdirSync(out)) if (f !== 'index.html' && f !== '_astro') rmSync(`${out}/${f}`, { recursive: true });
const edit = (p, fn) => writeFileSync(p, fn(readFileSync(p, 'utf8')));
edit(`${out}/index.html`, (s) => s.replaceAll('/_astro/', './_astro/').replace(/<link rel="(icon|manifest)"[^>]*>/g, '')
  .replace('</title>', '</title><meta name="claude:search" content="Bản xem thử web học nói tiếng Anh theo tình huống cho người Việt đi học và đi làm. Người học nghe hội thoại, tự nói rồi lật xem câu mẫu, thu âm, đóng vai và ôn lại theo lịch. Giao diện điện thoại, xanh dương và hồng, ba trang Hôm nay, Bài học, Tiến độ. Giống ứng dụng flashcard và luyện nói.">'));
for (const f of readdirSync(`${out}/_astro`)) if (f.endsWith('.css')) edit(`${out}/_astro/${f}`, (s) => s.replaceAll('/_astro/', './'));
const left = readdirSync(`${out}/_astro`).filter((f) => /\.(js|css)$/.test(f) && readFileSync(`${out}/_astro/${f}`, 'utf8').includes('"/_astro'));
if (left.length) throw new Error(`Còn đường dẫn tuyệt đối trong ${left}`);
// Nơi xem thử không nhận tên bắt đầu bằng "_".
renameSync(`${out}/_astro`, `${out}/assets`);
for (const f of readdirSync(`${out}/assets`)) if (f.startsWith('_')) renameSync(`${out}/assets/${f}`, `${out}/assets/${f.slice(1)}`);
edit(`${out}/index.html`, (s) => s.replaceAll('./_astro/_', './assets/').replaceAll('./_astro/', './assets/'));
