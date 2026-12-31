// Xuất linh vật: node linh-vat/xuat.mjs. Kết quả: linh-vat/svg, linh-vat/png, biểu tượng web trong public/.
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { BH_AVB, BH_EXPR, draw, wave } from './ve.mjs';
const here = fileURLToPath(new URL('.', import.meta.url)), pub = join(here, '../public'), run = promisify(execFile);
for (const d of ['svg', 'png']) mkdirSync(join(here, d), { recursive: true });
const jobs = [];
const png = (svg, file, w, h) => jobs.push([svg.replace('<svg ', `<svg width="${w}" height="${h}" `), file, w, h]);
const save = (name, svg, w, h) => { writeFileSync(join(here, 'svg', `${name}.svg`), svg); png(svg, join(here, 'png', `${name}.png`), w, h); };
for (const [e] of BH_EXPR) save(e, draw(e, 'hi'), 1100, 900);
save('vay', wave(), 1100, 900);
save('avatar', draw('khen', 'hi', { viewBox: BH_AVB }).replace(/(<svg[^>]*>)/, '$1<rect x="22" y="30" width="256" height="256" fill="#fff1e0"/>'), 1024, 1024);
// Biểu tượng: chừa lề vì điện thoại cắt tròn hoặc bo góc. Bỏ tay giơ để hình gọn.
const bare = draw('khen', 'hi', { viewBox: '-34 -28 368 368' }).replace(/<ellipse cx="150" cy="270"[^>]*>[\s\S]*?(?=<path d="M60 258)/, '');
const icon = bare.replace(/(<svg[^>]*>)/, '$1<rect x="-34" y="-28" width="368" height="368" fill="#ffe3c2"/>');
writeFileSync(join(pub, 'icon.svg'), icon); png(icon, join(pub, 'apple-touch-icon.png'), 180, 180); png(icon, join(pub, 'icon-512.png'), 512, 512);
// Trên tab trình duyệt hình rất nhỏ: dùng bản giản lược của bộ gốc, vốn không có chữ.
const fav = readFileSync(join(here, 'nguon/favicon.svg'), 'utf8'); if (/\p{Script=Han}/u.test(fav + icon)) throw new Error('Còn chữ Hán');
writeFileSync(join(pub, 'favicon.svg'), fav);
const tmp = mkdtempSync(join(tmpdir(), 'lv-'));
await Promise.all([0, 1, 2].map(async (k) => { for (let i = k; i < jobs.length; i += 3) { const [svg, file, w, h] = jobs[i], f = join(tmp, `${i}.html`);
  writeFileSync(f, `<style>body{margin:0}svg{display:block}</style>${svg}`);
  await run('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${join(tmp, 'p' + k)}`, '--default-background-color=00000000', `--window-size=${w},${h}`, `--screenshot=${file}`, pathToFileURL(f).href]); } }));
try { rmSync(tmp, { recursive: true, force: true }); } catch {}
console.log(`${jobs.length} ảnh`);
