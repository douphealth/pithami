/* local preview with the same headers as the real host: node serve.mjs [port] */
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..', 'site'), T = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json', ttf: 'font/ttf', woff2: 'font/woff2' }, H = {};
export function serve(port = 4823, extra) {
  for (const l of fs.existsSync(path.join(root, '_headers')) ? fs.readFileSync(path.join(root, '_headers'), 'utf8').split('\n') : []) { const m = /^\s+([\w-]+):\s*(.+?)\s*$/.exec(l); if (m) H[m[1]] = m[2]; }
  return new Promise(ok => { const s = http.createServer((q, r) => { let p = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (p === '/') p = '/index.html'; const x = extra && p.startsWith('/__/') ? path.join(extra, p.slice(4)) : null, f = x || path.join(root, p); if (!x && !f.startsWith(root + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end('404'); } r.writeHead(200, { ...H, 'Content-Type': T[f.split('.').pop()] || 'text/plain' }); fs.createReadStream(f).pipe(r); }).listen(port, '127.0.0.1', () => ok(s)); });
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) serve(+process.argv[2] || +process.env.PORT || 4823).then(() => console.log('ready'));
