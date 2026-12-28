/* A QR code made here, without any outside service.
     qr(text) → { size, get(x, y), version, mask }     get is true for a dark square; the text is taken as UTF-8 bytes, error correction M, versions 1 to 25 (up to 997 bytes)
     drawQr(canvas, text, o?) → the same             o: { px: least width in dots (320), quiet: white squares around it (4), dark, light }
   A text that is too long throws an Error('qr-long'). */

/* error correction M: check bytes in every block, number of blocks */
const CHECK = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28], BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21];
const marks = v => { if (v < 2) return []; const n = Math.floor(v / 7) + 2, step = Math.ceil((4 * v + 4) / (2 * n - 2)) * 2, P = [6]; for (let p = 4 * v + 10; P.length < n; p -= step) P.splice(1, 0, p); return P; }; // where the small squares stand
const room = v => { const n = v < 2 ? 0 : Math.floor(v / 7) + 2; return ((16 * v + 128) * v + 64 - (n ? (25 * n - 10) * n - 55 : 0) - (v > 6 ? 36 : 0)) >> 3; }, fits = v => room(v) - CHECK[v - 1] * BLOCKS[v - 1]; // bytes in all, bytes for the text

/* sums in the field of 256 that the check bytes need */
const times = (a, b) => { let r = 0; for (let i = 7; i >= 0; i--) { r = (r << 1) ^ ((r >> 7) * 0x11d); if ((b >> i) & 1) r ^= a; } return r & 255; };
const divisor = n => { const d = Array(n).fill(0); d[n - 1] = 1; let r = 1; for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) d[j] = times(d[j], r) ^ (d[j + 1] || 0); r = times(r, 2); } return d; };
const checks = (data, d) => { const r = Array(d.length).fill(0); for (const b of data) { const f = b ^ r.shift(); r.push(0); d.forEach((c, i) => { r[i] ^= times(c, f); }); } return r; };

function bytes(text) { // → [version, all bytes in the order in which they are drawn]
  const T = [...new TextEncoder().encode(text)]; let v = 1; while (v <= 25 && (4 + (v < 10 ? 8 : 16) + 8 * T.length + 7 >> 3) > fits(v)) v++; if (v > 25) throw new Error('qr-long');
  const bits = [], put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >>> i) & 1); }, all = fits(v) * 8; put(4, 4); put(T.length, v < 10 ? 8 : 16); for (const b of T) put(b, 8); put(0, Math.min(4, all - bits.length)); put(0, (8 - bits.length % 8) % 8); for (let p = 0xec; bits.length < all; p ^= 0xec ^ 0x11) put(p, 8);
  const D = Array.from({ length: all / 8 }, (_, i) => bits.slice(8 * i, 8 * i + 8).reduce((s, b) => 2 * s + b, 0)), n = BLOCKS[v - 1], c = CHECK[v - 1], short = Math.floor(D.length / n), few = n - D.length % n, d = divisor(c), B = []; let at = 0; for (let i = 0; i < n; i++) { const part = D.slice(at, at += short + (i < few ? 0 : 1)); B.push([part, checks(part, d)]); }
  const out = []; for (let i = 0; i <= short; i++) for (const b of B) if (i < b[0].length) out.push(b[0][i]); for (let i = 0; i < c; i++) for (const b of B) out.push(b[1][i]); return [v, out];
}
const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];

export function qr(text) {
  const [v, data] = bytes(String(text)), n = 4 * v + 17, M = Array.from({ length: n }, () => new Uint8Array(n)), F = Array.from({ length: n }, () => new Uint8Array(n)), set = (x, y, on) => { if (x < 0 || y < 0 || x >= n || y >= n) return; M[y][x] = on ? 1 : 0; F[y][x] = 1; };
  /* what is the same in every code: dotted lines, three large squares, the small ones, the version */
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }
  const P = marks(v), last = P.length - 1; P.forEach((cx, i) => P.forEach((cy, j) => { if (i === 0 && j === 0 || i === 0 && j === last || i === last && j === 0) return; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }));
  if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >> 11) * 0x1f25); const b = v << 12 | r; for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, c = Math.floor(i / 3), on = (b >> i) & 1; set(a, c, on); set(c, a, on); } }
  const label = m => { let r = m; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537); const b = (m << 10 | r) ^ 0x5412, on = i => (b >> i) & 1; for (let i = 0; i < 6; i++) set(8, i, on(i)); set(8, 7, on(6)); set(8, 8, on(7)); set(7, 8, on(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, on(i)); for (let i = 0; i < 8; i++) set(n - 1 - i, 8, on(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, on(i)); set(8, n - 8, 1); }; label(0);
  /* the text, two columns at a time, up and down */
  let k = 0; for (let right = n - 1; right > 0; right -= 2) { if (right === 6) right = 5; for (let q = 0; q < n; q++) for (let j = 0; j < 2; j++) { const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - q : q; if (F[y][x]) continue; if (k < data.length * 8) M[y][x] = (data[k >> 3] >> (7 - (k & 7))) & 1; k++; } }
  /* of the eight patterns that can be laid over it the one that is easiest to read */
  const lay = m => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!F[y][x] && MASK[m](x, y) === 0) M[y][x] ^= 1; }, hard = () => {
    let s = 0, dark = 0; for (let way = 0; way < 2; way++) for (let y = 0; y < n; y++) { let run = 0, was = -1, line = ''; for (let x = 0; x < n; x++) { const c = way ? M[x][y] : M[y][x]; line += c; if (c === was) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else { was = c; run = 1; } } for (const pat of ['10111010000', '00001011101']) for (let i = line.indexOf(pat); i >= 0; i = line.indexOf(pat, i + 1)) s += 40; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { dark += M[y][x]; if (x && y && M[y][x] === M[y - 1][x] && M[y][x] === M[y][x - 1] && M[y][x] === M[y - 1][x - 1]) s += 3; } return s + 10 * Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)); };
  let best = 0, low = Infinity; for (let m = 0; m < 8; m++) { lay(m); label(m); const s = hard(); if (s < low) { low = s; best = m; } lay(m); } lay(best); label(best);
  return { size: n, version: v, mask: best, get: (x, y) => x >= 0 && y >= 0 && x < n && y < n && M[y][x] === 1 };
}
export function drawQr(canvas, text, o = {}) {
  const q = qr(text), quiet = o.quiet === undefined ? 4 : o.quiet, all = q.size + 2 * quiet, k = Math.max(1, Math.ceil((o.px || 320) / all)); canvas.width = canvas.height = all * k; const c = canvas.getContext('2d'); c.fillStyle = o.light || '#FFFFFF'; c.fillRect(0, 0, all * k, all * k); c.fillStyle = o.dark || '#16130A';
  for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) if (q.get(x, y)) { let w = 1; while (q.get(x + w, y)) w++; c.fillRect((x + quiet) * k, (y + quiet) * k, w * k, k); x += w - 1; } return q;
}
