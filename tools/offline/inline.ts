/*
  把 vite 打出来的 JS / CSS 和 public 里的字体、图片全部内联进一个 HTML:dist-offline/kyc-demo.html。
  由 `pnpm build:offline` 调用,不单独跑。
*/
/* eslint-disable no-console -- 命令行工具,输出就是用途 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const build = path.join(root, 'dist-offline/.build');
const out = path.join(root, 'dist-offline/kyc-demo.html');

const MIME: Record<string, string> = { '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.png': 'image/png' };

// public 下的文件在代码里按绝对路径引用(/fonts/…、/images/…、/favicon.svg),换成 data URI;
// 压缩后的 JS 把字符串写成反引号,所以引号要认 ' " ` 三种
function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}
const pub = path.join(root, 'public');
const assets = walk(pub).map((f) => {
  const rel = `/${path.relative(pub, f).split(path.sep).join('/')}`;
  const data = `data:${MIME[path.extname(f)] ?? 'application/octet-stream'};base64,${fs.readFileSync(f).toString('base64')}`;

  return { rel, data };
});
const inlinePublic = (code: string) => assets.reduce((s, a) => s.replace(new RegExp(`(['"\`(])${a.rel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(['"\`)])`, 'g'), `$1${a.data}$2`), code);

const htmlFile = path.join(build, 'tools/offline/index.html');
const html = fs.readFileSync(htmlFile, 'utf8');
const read = (ref: string) => inlinePublic(fs.readFileSync(path.resolve(path.dirname(htmlFile), ref), 'utf8'));
// 注意用函数做替换值:打包产物里有 `$&` 之类的字样,字符串替换值会被当成特殊模式
const result = html
  .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/, (_, ref) => `<script type="module">${read(ref).replace(/<\/script/g, '<\\/script')}</script>`)
  .replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/, (_, ref) => `<style>${read(ref)}</style>`);

if (/<script[^>]+src=|<link[^>]+stylesheet/.test(result))
  throw new Error('还有没内联的外部文件,检查 vite 产物');
fs.writeFileSync(out, result);
fs.rmSync(build, { recursive: true, force: true });
console.log(`✓ ${path.relative(root, out)}  ${(fs.statSync(out).size / 1024 / 1024).toFixed(1)} MB`);
