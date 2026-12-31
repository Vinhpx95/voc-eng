// Dựng web cho GitHub Pages (chạy ở đường dẫn con) và đẩy lên nhánh gh-pages.
//   npm run web:github            dựng rồi đẩy
//   npm run web:github -- --thu   chỉ dựng, kết quả ở dist-github/voc-eng/, không kèm audio
import { execFileSync, execSync } from 'node:child_process';
import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
const [, owner, repo] = execSync('git remote get-url origin', { encoding: 'utf8' }).match(/github\.com[/:]([^/]+)\/(.+?)(?:\.git)?\s*$/);
const base = `/${repo}/`, url = `https://${owner.toLowerCase()}.github.io`, out = `dist-github/${repo}`;
rmSync('dist-github', { recursive: true, force: true });
// Hơn 6.000 bản thu đã nằm trong git, chép đi chép lại mất cả chục phút. Dựng không kèm audio, lúc đẩy thì ghép thẳng thư mục ấy vào.
const files = 'dist-github/public';
cpSync('public', files, { recursive: true, filter: (f) => basename(f) !== 'audio' });
execSync(`npx astro build --outDir ${out}`, { stdio: 'inherit', env: { ...process.env, BASE_PATH: base, SITE_URL: url, STATIC_DIR: files } });
writeFileSync(`${out}/.nojekyll`, ''); // không có file này GitHub bỏ qua thư mục _astro
// Chặn đường dẫn trỏ ra ngoài thư mục con.
const bad = readdirSync(out, { recursive: true }).filter((f) => /\.(html|css|js|webmanifest)$/.test(f))
  .filter((f) => [...readFileSync(join(out, f), 'utf8').matchAll(/(?:(?:href|src)=|url\()["']?(\/[^"')\s>]*)/g)].some((m) => !m[1].startsWith(base)));
if (bad.length) throw new Error(`Đường dẫn thiếu ${base}: ${bad.slice(0, 5)}`);
if (!process.argv.includes('--thu')) {
  if (execSync('git status --porcelain -- public/audio', { encoding: 'utf8' })) throw new Error('Có bản thu chưa lưu vào git. Commit public/audio rồi chạy lại.');
  const env = { ...process.env, GIT_INDEX_FILE: join(tmpdir(), `gh-pages-${process.pid}`), GIT_DIR: resolve('.git'), GIT_WORK_TREE: resolve(out) };
  const git = (...a) => execFileSync('git', ['-c', 'core.autocrlf=false', '-c', 'core.safecrlf=false', ...a], { env, encoding: 'utf8', cwd: out }).trim();
  git('add', '-A', '-f', '.');
  git('read-tree', '--prefix=audio/', 'HEAD:public/audio');
  const tree = git('write-tree'), old = git('ls-remote', 'origin', 'refs/heads/gh-pages').split('\t')[0];
  if (old) git('fetch', '-q', 'origin', 'gh-pages');
  const commit = git('commit-tree', tree, ...(old ? ['-p', old] : []), '-m', `Bản web từ ${git('rev-parse', '--short', 'main')}`);
  git('push', 'origin', `${commit}:refs/heads/gh-pages`);
  rmSync(env.GIT_INDEX_FILE, { force: true });
  console.log(`Đã đẩy lên gh-pages. Địa chỉ: ${url}${base}`);
}
