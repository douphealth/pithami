/* Test server for the extras: node extras-server.mjs [port]. Serves the new site with the same strict headers as the live one,
   and the test page of the extras at /. Only for this computer. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, normalize, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url)), site = join(here, '..', 'site'), port = +process.argv[2] || 8887;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.usdz': 'model/vnd.usdz+zip' };
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'";
createServer(async (q, r) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), own = p === '/' ? 'extras.html' : /^\/extras[\w-]*\.(html|js|mjs|css|jpg)$/.test(p) && p !== '/extras.css' ? p.slice(1) : null, f = own ? join(here, own) : normalize(join(site, p));
  if (!own && !f.startsWith(site)) { r.writeHead(403).end(); return; }
  try { const b = await readFile(f); r.writeHead(200, { 'Content-Type': TYPE[extname(f)] || 'application/octet-stream', 'Content-Security-Policy': CSP, 'Permissions-Policy': 'camera=(self), xr-spatial-tracking=(self), microphone=(), geolocation=()', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cache-Control': 'no-cache' }); r.end(b); } catch { r.writeHead(404).end('no ' + p); }
}).listen(port, '127.0.0.1', () => console.log('http://127.0.0.1:' + port));
