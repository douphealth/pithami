/* Plan geometry. Centimetres, x to the right, y down the page, room corners clockwise on the page.
   Turn r in degrees; a piece with r = 0 has its back to the top and faces down (+y).
   Everything here is exact up to rounding of the computer; EPS (2 mm) is what we call "touching", not "overlapping". */
export const RAD = Math.PI / 180, EPS = 0.2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
export const turn = r => r >= 0 && r < 360 ? r : ((r % 360) + 360) % 360;

export function signedArea(p) { let s = 0; for (let i = 0, n = p.length; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
export const area = p => Math.abs(signedArea(p));
export const perimeter = p => p.reduce((s, a, i) => s + dist(a, p[(i + 1) % p.length]), 0);
export const clockwise = p => signedArea(p) < 0 ? p.slice().reverse() : p.slice();
export function centroid(p) { let x = 0, y = 0, s = 0; for (let i = 0, n = p.length; i < n; i++) { const a = p[i], b = p[(i + 1) % n], c = a[0] * b[1] - b[0] * a[1]; x += (a[0] + b[0]) * c; y += (a[1] + b[1]) * c; s += c; } return [x / (3 * s), y / (3 * s)]; }
export function bounds(p) { const b = [1e9, 1e9, -1e9, -1e9]; for (const [x, y] of p) { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; } return b; }
export function inside(p, x, y) { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
export function simple(p) { // no wall crosses or touches another
  const n = p.length, o = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), on = (a, b, c) => { const q = nearest(a, b, c[0], c[1]); return dist(q, c) < 1e-6; };
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; const a = p[i], b = p[(i + 1) % n], c = p[j], d = p[(j + 1) % n]; if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0 || on(a, b, c) || on(a, b, d) || on(c, d, a) || on(c, d, b)) return false; }
  return true;
}

/* walls: a, b = corners, t = direction along the wall, n = direction into the room */
export const walls = p => p.map((a, i) => { const b = p[(i + 1) % p.length], len = dist(a, b) || 1e-6, t = [(b[0] - a[0]) / len, (b[1] - a[1]) / len]; return { i, a, b, len, t, n: [-t[1], t[0]] }; });
export const onWall = (w, at, off = 0) => [w.a[0] + w.t[0] * at + w.n[0] * off, w.a[1] + w.t[1] * at + w.n[1] * off];
export const facing = n => { const r = Math.atan2(-n[0], n[1]) / RAD; return turn(Math.abs(r - Math.round(r)) < 1e-6 ? Math.round(r) : r); };
/* cosine and sine that are exact at quarter turns */
export function cs(r) { r = turn(r); return r === 0 ? [1, 0] : r === 90 ? [0, 1] : r === 180 ? [-1, 0] : r === 270 ? [0, -1] : [Math.cos(r * RAD), Math.sin(r * RAD)]; }
export const front = r => { const [c, s] = cs(r); return [-s, c]; };
export function toWorld(it, lx, ly) { const [c, s] = cs(it.r); return [it.x + lx * c - ly * s, it.y + lx * s + ly * c]; }
export function toLocal(it, x, y) { const [c, s] = cs(it.r), dx = x - it.x, dy = y - it.y; return [dx * c + dy * s, -dx * s + dy * c]; }
export const angleDiff = (a, b) => a === b ? 0 : Math.abs(((a - b) % 360 + 540) % 360 - 180);

/* rectangle: {x, y, w, d, r}, x and y are its centre */
export function corners(q) { const [c, s] = cs(q.r), a = q.w / 2, b = q.d / 2; return [[-a, -b], [a, -b], [a, b], [-a, b]].map(([x, y]) => [q.x + x * c - y * s, q.y + x * s + y * c]); }
export const square = r => { if (r === 0 || r === 90 || r === 180 || r === 270) return true; const m = turn(r) % 90; return m < 1e-9 || m > 90 - 1e-9; };
/* half the length of a rectangle seen along direction v */
export function reach(q, v) { const [c, s] = cs(q.r); return Math.abs(v[0] * c + v[1] * s) * q.w / 2 + Math.abs(-v[0] * s + v[1] * c) * q.d / 2; }
/* how deep two rectangles run into each other (shortest way out), 0 when apart or just touching */
export function overlap(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (square(a.r) && square(b.r)) {
    const A = Math.round(a.r / 90) % 2, B = Math.round(b.r / 90) % 2, ox = ((A ? a.d : a.w) + (B ? b.d : b.w)) / 2 - Math.abs(dx); if (ox <= 0) return 0;
    const oy = ((A ? a.w : a.d) + (B ? b.w : b.d)) / 2 - Math.abs(dy); return oy > 0 ? Math.min(ox, oy) : 0;
  }
  let m = 1e9; for (const q of [a, b]) { const [c, s] = cs(q.r); for (const v of [[c, s], [-s, c]]) { const o = reach(a, v) + reach(b, v) - Math.abs(dx * v[0] + dy * v[1]); if (o <= 0) return 0; if (o < m) m = o; } }
  return m;
}
/* the part of segment a-b that runs through the inside of a rectangle, as [t0, t1], or null */
export function through(a, b, q, e = 0) {
  const p = toLocal(q, a[0], a[1]), k = toLocal(q, b[0], b[1]); let t0 = 0, t1 = 1;
  for (let i = 0; i < 2; i++) { const h = (i ? q.d : q.w) / 2 - e, d = k[i] - p[i]; if (Math.abs(d) < 1e-9) { if (Math.abs(p[i]) >= h) return null; continue; } let u = (-h - p[i]) / d, v = (h - p[i]) / d; if (u > v) [u, v] = [v, u]; if (u > t0) t0 = u; if (v < t1) t1 = v; if (t0 >= t1 - 1e-12) return null; }
  return [t0, t1];
}
/* how far a rectangle sticks out of the room, 0 when it is inside. A rectangle is inside when no wall runs through it and its centre is in the room. */
export function outside(poly, ws, q, e = 0) {
  let m = 0; for (const w of ws) {
    const T = through(w.a, w.b, q, e); if (!T) continue;
    const ext = reach(q, w.n) - ((q.x - w.a[0]) * w.n[0] + (q.y - w.a[1]) * w.n[1]), A = toLocal(q, w.a[0] + (w.b[0] - w.a[0]) * T[0], w.a[1] + (w.b[1] - w.a[1]) * T[0]), B = toLocal(q, w.a[0] + (w.b[0] - w.a[0]) * T[1], w.a[1] + (w.b[1] - w.a[1]) * T[1]), way = Math.min(ext, q.w / 2 - Math.min(A[0], B[0]), q.w / 2 + Math.max(A[0], B[0]), q.d / 2 - Math.min(A[1], B[1]), q.d / 2 + Math.max(A[1], B[1]));
    if (way > m) m = way;
  }
  if (!inside(poly, q.x, q.y)) { let d = 1e9; for (const w of ws) d = Math.min(d, dist([q.x, q.y], nearest(w.a, w.b, q.x, q.y))); if (d > 1e-6) m = Math.max(m, d + Math.min(q.w, q.d) / 2); }
  return m;
}
export function nearest(a, b, x, y) { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? clamp(((x - a[0]) * dx + (y - a[1]) * dy) / l, 0, 1) : 0; return [a[0] + dx * t, a[1] + dy * t]; }
/* A door leaf: hinge p, u along the wall towards the lock, n into the room, R its width. How deep a rectangle stands in the quarter circle. */
export function swingHit(s, q) {
  if (Math.hypot(q.x - s.p[0], q.y - s.p[1]) >= s.R + Math.hypot(q.w, q.d) / 2) return 0;
  let P = corners(q).map(([x, y]) => { const dx = x - s.p[0], dy = y - s.p[1]; return [dx * s.u[0] + dy * s.u[1], dx * s.n[0] + dy * s.n[1]]; });
  for (let k = 0; k < 2; k++) { const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; if (a[k] > 1e-7) o.push(a); if ((a[k] > 1e-7) !== (b[k] > 1e-7)) { const t = (1e-7 - a[k]) / (b[k] - a[k]); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } P = o; if (P.length < 3) return 0; }
  if (area(P) < 1e-6) return 0; let m = inside(P, 0, 0) ? 0 : 1e9; for (let i = 0; i < P.length; i++) { const c = nearest(P[i], P[(i + 1) % P.length], 0, 0); m = Math.min(m, Math.hypot(c[0], c[1])); } return Math.max(0, s.R - m);
}
/* shortest way between two convex shapes given by their corners: { cm, a, b }. For parallel sides a and b are the middle of what faces. */
export function between(A, B) {
  let m = 1e9, a, b; const add = (z, x, y) => { if (x < z[0]) z[0] = x; if (x > z[1]) z[1] = x; if (y < z[2]) z[2] = y; if (y > z[3]) z[3] = y; };
  const run = (P, Q, swap) => { const k = Q.length === 2 ? 1 : Q.length; for (const p of P) for (let i = 0; i < k; i++) { const c = nearest(Q[i], Q[(i + 1) % Q.length], p[0], p[1]), d = Math.hypot(c[0] - p[0], c[1] - p[1]); if (d > m + 1e-6) continue; if (d < m - 1e-6) { m = d; a = [1e9, -1e9, 1e9, -1e9]; b = a.slice(); } add(swap ? b : a, p[0], p[1]); add(swap ? a : b, c[0], c[1]); } };
  run(A, B, false); run(B, A, true); return { cm: m, a: [(a[0] + a[1]) / 2, (a[2] + a[3]) / 2], b: [(b[0] + b[1]) / 2, (b[2] + b[3]) / 2] };
}
/* room shapes a person can pick: 'rect', 'L' (a x b missing at the top right), 'notch' (a x b sticking in at the bottom), 'cut' (slanted corner) */
export function shape(kind, W, D, a = 0, b = 0) {
  if (kind === 'L') return [[0, 0], [W - a, 0], [W - a, b], [W, b], [W, D], [0, D]];
  if (kind === 'notch') return [[0, 0], [W, 0], [W, D], [W / 2 + a / 2, D], [W / 2 + a / 2, D - b], [W / 2 - a / 2, D - b], [W / 2 - a / 2, D], [0, D]];
  if (kind === 'cut') return [[0, 0], [W - a, 0], [W, b], [W, D], [0, D]];
  return [[0, 0], [W, 0], [W, D], [0, D]];
}
/* change one wall's length: everything beyond the wall moves along, right angles stay */
export function setWall(poly, i, len) {
  const w = walls(poly)[i], dl = len - w.len, n = poly.length, out = poly.map(p => p.slice()); if (Math.abs(dl) < 0.01) return out;
  for (let k = 0; k < n; k++) { const s = (poly[k][0] - w.b[0]) * w.t[0] + (poly[k][1] - w.b[1]) * w.t[1]; if (s > -1 || k === (i + 1) % n) { out[k][0] += w.t[0] * dl; out[k][1] += w.t[1] * dl; } }
  return out;
}
