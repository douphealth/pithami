/* Shared by the browser tests of the floor plan reader: a small server (site + test files, the site's own strict headers) in this same process, and one Chrome.
   Ports 8943 to 8945, Chrome 9657 to 9660. */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), SITE = path.resolve(HERE, '../site'), TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webmanifest: 'application/manifest+json' };
const HEAD = {}; for (const l of fs.readFileSync(path.join(SITE, '_headers'), 'utf8').split(/\r?\n/)) if (/^\s/.test(l) && l.includes(':')) { const i = l.indexOf(':'); HEAD[l.slice(0, i).trim()] = l.slice(i + 1).trim(); }
export const wait = ms => new Promise(r => setTimeout(r, ms));
export function serve(port = 8943, take = () => { }) {
  const s = http.createServer((q, r) => {
    const u = decodeURIComponent(new URL(q.url, 'http://x').pathname); if (q.method === 'POST') { const b = []; q.on('data', d => b.push(d)); q.on('end', () => { take(u, Buffer.concat(b)); r.writeHead(204, HEAD).end(); }); return; }
    if (u === '/t/') { r.writeHead(200, { ...HEAD, 'Content-Type': TYPE.html }).end('<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>test</title><body></body></html>'); return; }
    const f = u.startsWith('/t/') ? path.join(HERE, u.slice(3)) : path.join(SITE, u.endsWith('/') ? u + 'index.html' : u); if (!f.startsWith(HERE) && !f.startsWith(SITE)) { r.writeHead(404).end(); return; }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404, HEAD).end('no'); return; } r.writeHead(200, { ...HEAD, 'Content-Type': TYPE[f.split('.').pop()] || 'application/octet-stream' }).end(b); });
  });
  return new Promise(ok => s.listen(port, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${port}/`, end: () => { s.close(); s.closeAllConnections(); } })));
}
export async function chrome(o = {}) { const D = await import(pathToFileURL(process.env.CDP || 'C:/Users/Papal/AppData/Local/Temp/claude/s/185934820796/scratchpad/sm-tools/cdp.mjs').href); return D.open({ width: 390, height: 844, port: 9657, ...o }); }
