/* js/qr.js read back by a decoder that somebody else wrote (jsqr, only here in the test).   node aim-qr.mjs
   First, once: npm install jsqr --ignore-scripts --prefix test/tools */
import { createRequire } from 'node:module';
import { qr } from '../site/js/qr.js';

const jsQR = createRequire(new URL('./tools/', import.meta.url))('jsqr');
let bad = 0, n = 0; const ok = (v, s) => { n++; if (!v) { bad++; console.log('  WRONG ' + s); } }, seen = new Set(), masks = new Set();
function read(text) {
  const q = qr(text), k = 4, W = (q.size + 8) * k, a = new Uint8ClampedArray(W * W * 4).fill(255);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (q.get(Math.floor(x / k) - 4, Math.floor(y / k) - 4)) { const i = (y * W + x) * 4; a[i] = a[i + 1] = a[i + 2] = 0; }
  const r = jsQR(a, W, W); seen.add(q.version); masks.add(q.mask); ok(q.size === 4 * q.version + 17, 'size of version ' + q.version);
  return [r && new TextDecoder().decode(Uint8Array.from(r.binaryData)), q];
}
{ const [t, q] = read('https://pithami.pages.dev/#aim'); ok(t === 'https://pithami.pages.dev/#aim', 'the address reads ' + t); console.log('address: version', q.version, 'size', q.size, 'pattern', q.mask); }
const AB = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_=#/&?.:'; let s = 7; const next = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648;
for (let L = 1; L <= 997; L += L < 60 ? 1 : 13) { let t = ''; for (let i = 0; i < L; i++) t += AB[Math.floor(next() * AB.length)]; const [r] = read(t); ok(r === t, L + ' letters'); }
{ const t = 'a'.repeat(997), [r, q] = read(t); ok(r === t && q.version === 25, 'the longest one, 997'); let threw = ''; try { qr(t + 'a'); } catch (e) { threw = e.message; } ok(threw === 'qr-long', 'one more is refused: ' + threw); }
for (const t of ['Πιθαμή: το δωμάτιό μου', 'é ü 漢字 ½ ″', ' ']) ok(read(t)[0] === t, 'letters of other languages: ' + t);
ok(seen.size === 25, 'versions seen: ' + [...seen].sort((a, b) => a - b).join()); ok(masks.size >= 7, 'patterns used: ' + [...masks].sort().join());
console.log(bad ? bad + ' of ' + n + ' WRONG' : 'PASS ' + n + ' checks, versions 1 to 25, patterns ' + [...masks].sort().join(' ')); process.exitCode = bad ? 1 : 0;
