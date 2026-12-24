/* Plan geometry. Centimetres, x to the right, y down the page, polygons clockwise on the page.
   Rotation r in degrees; an item with r = 0 has its back to the top and faces +y. */
export const RAD = Math.PI / 180;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function signedArea(p) { let s = 0; for (let i = 0, n = p.length; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
export const area = p => Math.abs(signedArea(p));
export const perimeter = p => p.reduce((s, a, i) => s + dist(a, p[(i + 1) % p.length]), 0);
export const clockwise = p => signedArea(p) < 0 ? p.slice().reverse() : p.slice();
export function centroid(p) { let x = 0, y = 0, s = 0; for (let i = 0, n = p.length; i < n; i++) { const a = p[i], b = p[(i + 1) % n], c = a[0] * b[1] - b[0] * a[1]; x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c; s += c; } return [x / (3 * s), y / (3 * s)]; }
export function bounds(p) { const b = [1e9, 1e9, -1e9, -1e9]; for (const [x, y] of p) { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; } return b; }
export function inside(p, x, y) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }

/* walls: t = direction, n = normal into the room */
export function walls(p) {
  return p.map((a, i) => { const b = p[(i + 1) % p.length], len = dist(a, b) || 1e-6, t = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]; return { i, a, b, len, t, n: [-t[1], t[0]] }; });
}
export const onWall = (w, at, off = 0) => [w.a[0] + w.t[0] * at + w.n[0] * off, w.a[1] + w.t[1] * at + w.n[1] * off];
export const facing = n => { const r = Math.atan2(-n[0], n[1]) / RAD; return (Math.round(r * 100) / 100 + 360) % 360; };
export const front = r => [-Math.sin(r * RAD), Math.cos(r * RAD)];
export function toWorld(it, lx, ly) { const c = Math.cos(it.r * RAD), s = Math.sin(it.r * RAD); return [it.x + lx * c - ly * s, it.y + lx * s + ly * c]; }
export function toLocal(it, x, y) { const c = Math.cos(it.r * RAD), s = Math.sin(it.r * RAD), dx = x - it.x, dy = y - it.y; return [dx * c + dy * s, -dx * s + dy * c]; }

/* rect: {x,y,w,d,r} centre based */
export function corners(q) { const c = Math.cos(q.r * RAD), s = Math.sin(q.r * RAD), a = q.w / 2, b = q.d / 2; return [[-a, -b], [a, -b], [a, b], [-a, b]].map(([x, y]) => [q.x + x * c - y * s, q.y + x * s + y * c]); }
const square = r => { const m = ((r % 90) + 90) % 90; return m < 0.01 || m > 89.99; };
const turned = r => Math.round(r / 90) % 2 !== 0;
/* how deep two rectangles run into each other, 0 when apart */
export function overlap(a, b) {
  if (square(a.r) && square(b.r)) {
    const aw = (turned(a.r) ? a.d : a.w) / 2, ad = (turned(a.r) ? a.w : a.d) / 2, bw = (turned(b.r) ? b.d : b.w) / 2, bd = (turned(b.r) ? b.w : b.d) / 2;
    const ox = aw + bw - Math.abs(a.x - b.x), oy = ad + bd - Math.abs(a.y - b.y); return ox > 0 && oy > 0 ? Math.min(ox, oy) : 0;
  }
  const A = corners(a), B = corners(b); let min = 1e9;
  for (const q of [a, b]) for (const k of [0, 90]) {
    const c = Math.cos((q.r + k) * RAD), s = Math.sin((q.r + k) * RAD); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const [x, y] of A) { const v = x * c + y * s; if (v < a0) a0 = v; if (v > a1) a1 = v; } for (const [x, y] of B) { const v = x * c + y * s; if (v < b0) b0 = v; if (v > b1) b1 = v; }
    const o = Math.min(a1, b1) - Math.max(a0, b0); if (o <= 0) return 0; if (o < min) min = o;
  }
  return min;
}
/* how far a rectangle sticks out of the room, 0 when fully inside */
export function outside(poly, ws, q) {
  let out = 0; const C = corners(q);
  for (const [x, y] of C) if (!inside(poly, x, y)) { let m = 1e9; for (const w of ws) { const dx = x - w.a[0], dy = y - w.a[1], t = clamp(dx * w.t[0] + dy * w.t[1], 0, w.len); m = Math.min(m, Math.hypot(dx - w.t[0] * t, dy - w.t[1] * t)); } if (m > out) out = m; }
  if (poly.length > 4) for (const [x, y] of poly) { const l = toLocal(q, x, y), k = Math.min(q.w / 2 - Math.abs(l[0]), q.d / 2 - Math.abs(l[1])); if (k > out) out = k; }
  return out;
}
export function segHitsRect(a, b, q) { // does the segment cross the rectangle
  const p = toLocal(q, a[0], a[1]), e = toLocal(q, b[0], b[1]); let t0 = 0, t1 = 1;
  for (const [k, h] of [[0, q.w / 2], [1, q.d / 2]]) { const d = e[k] - p[k]; if (Math.abs(d) < 1e-9) { if (Math.abs(p[k]) > h) return false; continue; } let u = (-h - p[k]) / d, v = (h - p[k]) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return false; }
  return true;
}
export const angleDiff = (a, b) => { const d = Math.abs(((a - b) % 360 + 540) % 360 - 180); return d; };

/* room shapes a person can pick */
export function shape(kind, W, D, a = 0, b = 0) {
  if (kind === 'L') return [[0, 0], [W - a, 0], [W - a, b], [W, b], [W, D], [0, D]];
  if (kind === 'notch') return [[0, 0], [W, 0], [W, D], [W / 2 + a / 2, D], [W / 2 + a / 2, D - b], [W / 2 - a / 2, D - b], [W / 2 - a / 2, D], [0, D]];
  return [[0, 0], [W, 0], [W, D], [0, D]];
}
/* change one wall's length. A square room keeps its right angles by moving everything beyond the wall. */
export function setWall(poly, i, len) {
  const w = walls(poly)[i], dl = len - w.len, n = poly.length, out = poly.map(p => p.slice()), b = w.b; if (Math.abs(dl) < 0.01) return out;
  for (let k = 0; k < n; k++) { const s = (poly[k][0] - b[0]) * w.t[0] + (poly[k][1] - b[1]) * w.t[1]; if (s > -1 || k === (i + 1) % n) { out[k][0] += w.t[0] * dl; out[k][1] += w.t[1] * dl; } }
  return out;
}
export function simple(p) { // no wall crosses another
  const n = p.length, o = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; const a = p[i], b = p[(i + 1) % n], c = p[j], d = p[(j + 1) % n]; if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) return false; }
  return true;
}

/* Walking grid: how wide is the free way to every spot, starting from a door. */
export class Grid {
  constructor(poly, g) {
    const b = bounds(poly), pad = 6; this.g = g; this.x0 = b[0] - pad * g; this.y0 = b[1] - pad * g; this.w = Math.ceil((b[2] - b[0]) / g) + 2 * pad; this.h = Math.ceil((b[3] - b[1]) / g) + 2 * pad;
    const n = this.n = this.w * this.h; this.base = new Uint8Array(n); this.full = new Uint8Array(n); this.d = new Float32Array(n); this.best = new Float32Array(n); this.floor = 0;
    for (let j = 0, k = 0; j < this.h; j++) for (let i = 0; i < this.w; i++, k++) { const v = inside(poly, this.cx(i), this.cy(j)); this.base[k] = v ? 0 : 1; if (v) this.floor++; }
    const m = Math.max(this.w, this.h) + 1; this.f = new Float64Array(m); this.v = new Int32Array(m); this.z = new Float64Array(m + 1); this.o = new Float64Array(m);
  }
  cx(i) { return this.x0 + (i + 0.5) * this.g; }
  cy(j) { return this.y0 + (j + 0.5) * this.g; }
  at(x, y) { const i = Math.floor((x - this.x0) / this.g), j = Math.floor((y - this.y0) / this.g); return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i; }
  each(q, fn) { const C = corners(q), b = bounds(C), i0 = Math.max(0, Math.floor((b[0] - this.x0) / this.g)), i1 = Math.min(this.w - 1, Math.floor((b[2] - this.x0) / this.g)), j0 = Math.max(0, Math.floor((b[1] - this.y0) / this.g)), j1 = Math.min(this.h - 1, Math.floor((b[3] - this.y0) / this.g)), sq = square(q.r); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = this.cx(i), y = this.cy(j); if (sq) { if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue; } else { const l = toLocal(q, x, y); if (Math.abs(l[0]) > q.w / 2 || Math.abs(l[1]) > q.d / 2) continue; } fn(j * this.w + i); } }
  carve(q) { this.each(q, k => { this.base[k] = 0; }); }
  fill(rects) { this.full.set(this.base); for (const q of rects) this.each(q, k => { this.full[k] = 1; }); this.edt(); }
  edt() { // exact distance to the nearest blocked cell
    const { w, h, d, full, f, v, z, o } = this, INF = 1e12;
    const pass = n => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF; for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = ((f[q] + q * q) - (f[r] + r * r)) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; o[q] = (q - r) * (q - r) + f[r]; } };
    for (let i = 0; i < w; i++) { let c = 1e4; for (let k = i, j = 0; j < h; j++, k += w) { c = full[k] ? 0 : c + 1; d[k] = c; } c = 1e4; for (let j = h - 1, k = j * w + i; j >= 0; j--, k -= w) { c = full[k] ? 0 : c + 1; if (c < d[k]) d[k] = c; } for (let j = 0, k = i; j < h; j++, k += w) d[k] *= d[k]; }
    for (let j = 0; j < h; j++) { const r = j * w; for (let i = 0; i < w; i++) f[i] = d[r + i]; pass(w); for (let i = 0; i < w; i++) d[r + i] = Math.max(0, 2 * Math.sqrt(o[i]) - 1) * this.g; }
  }
  /* best[k] = widest possible narrowest point on the way from x,y to cell k */
  flow(x, y, cap = 130) {
    const { best, d, w } = this, s = this.at(x, y); best.fill(0); if (s < 0) return; const nb = Math.ceil(cap / 5) + 1, B = this.B || (this.B = Array.from({ length: nb }, () => [])); best[s] = Math.min(cap, Math.max(d[s], 1)); B[best[s] / 5 | 0].push(s);
    for (let l = nb - 1; l >= 0; l--) { const L = B[l]; while (L.length) { const k = L.pop(), b = best[k]; if ((b / 5 | 0) !== l) continue; for (let z = 0; z < 4; z++) { const m = z === 0 ? k - 1 : z === 1 ? k + 1 : z === 2 ? k - w : k + w, dm = d[m]; if (!(dm > 0)) continue; const e = b < dm ? b : dm; if (e > best[m] + 0.01) { best[m] = e; B[e / 5 | 0].push(m); } } } }
  }
  widest(q) { let m = 0; this.each(q, k => { if (this.best[k] > m) m = this.best[k]; }); return m; }
  circle() { let m = 0, at = -1; for (let k = 0; k < this.n; k++) if (!this.base[k] && this.d[k] > m) { m = this.d[k]; at = k; } return { d: m, x: at < 0 ? 0 : this.cx(at % this.w), y: at < 0 ? 0 : this.cy(at / this.w | 0) }; }
  open(min) { let c = 0; for (let k = 0; k < this.n; k++) if (!this.base[k] && this.best[k] >= min) c++; return c * this.g * this.g; }
  path(x, y) { // narrowest spot on the best way to x,y, for drawing
    let k = this.at(x, y); if (k < 0) return null; const b = this.best[k], seen = new Set([k]), out = []; let q = [k], from = new Map(), end = -1; const goal = this.start; while (q.length && end < 0) { const nx = []; for (const c of q) { if (c === goal) { end = c; break; } for (const m of [c - 1, c + 1, c - this.w, c + this.w]) if (m >= 0 && m < this.n && !seen.has(m) && this.best[m] >= b - 0.01) { seen.add(m); from.set(m, c); nx.push(m); } } q = nx; } for (let c = end; c !== undefined && c >= 0; c = from.get(c)) out.push([this.cx(c % this.w), this.cy(c / this.w | 0)]); return out;
  }
}
