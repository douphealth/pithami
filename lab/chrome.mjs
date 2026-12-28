// a small stage: serves the lab, the models, ORT and the app with the right headers, opens clean Chrome
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const K = 'C:/Users/Papal/claude-tools/';
const HERE = path.dirname(new URL(import.meta.url).pathname.slice(1));
const MOUNT = { '/pi9/': 'C:/Users/Papal/AppData/Local/Temp/claude/s/185934820796/scratchpad/pi9/app/site/', '/models/': K + 'models/', '/ort/': K + 'pkg/ort/node_modules/onnxruntime-web/dist/', '/photos/': HERE + '/../photos/', '/app/': HERE + '/../app/site/', '/lab/': HERE + '/', '/out/': HERE + '/../out/' };
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
export function serve(port = 0) {
  const s = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (q.method === 'POST' && u.startsWith('/save/')) { const L = []; q.on('data', d => L.push(d)); q.on('end', () => { const f = HERE + '/../out/' + u.slice(6); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.concat(L)); r.end('ok'); }); return; }
    const m = Object.keys(MOUNT).find(k => u.startsWith(k)); let f = m ? MOUNT[m] + u.slice(m.length) : ''; if (f.endsWith('/')) f += 'index.html';
    if (!f || !fs.existsSync(f)) { r.writeHead(404); r.end('no'); return; }
    r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream', 'content-length': fs.statSync(f).size, 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp', 'cross-origin-resource-policy': 'same-origin', 'cache-control': 'no-store' });
    fs.createReadStream(f).pipe(r);
  });
  return new Promise(ok => s.listen(port, '127.0.0.1', () => ok({ s, at: 'http://127.0.0.1:' + s.address().port })));
}
export async function open(o = {}) {
  const pp = (await import(pathToFileURL(K + 'pkg/speed/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js').href)).default;
  const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe'].find(f => fs.existsSync(f));
  return pp.launch({ executablePath: exe, headless: o.head ? false : 'new', args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan,WebGPU', '--no-first-run', '--mute-audio', ...(o.args || [])], protocolTimeout: 600000 });
}
