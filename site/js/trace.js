/* From a picture of a floor plan to rooms: the sums, what is kept on the phone, the way to the worker, the large drawing under the finger.
   Nothing here asks the internet for anything. Places on the picture are dots of the straight picture at half size, as in trace-worker.js. */
import { bounds, area, clamp, clockwise, simple, inside } from './geom.js';
import { OPEN } from './catalog.js';
import { M } from './sure.js';
import { tape, NUM } from './draw.js';

/* ================= finding things near a finger ================= */
/* I = { ink, H1, V1, w, h }: ink yes or no, and for every dot of ink how long it goes on sideways and up and down */
const big = I => Math.max(I.w, I.h), wallMin = I => Math.max(26, big(I) * 0.034);
/* the line under or next to a tap, from crossing to crossing: a wall between two walls, or a line of sizes between its ticks */
export function lineAt(I, x, y, reach) {
  x = clamp(Math.round(x), 1, I.w - 2); y = clamp(Math.round(y), 1, I.h - 2); let best = null; const least = big(I) * 0.05, R = Math.ceil(reach);
  for (const across of [true, false]) { const A = across ? I.H1 : I.V1, s1 = across ? 1 : I.w, s2 = across ? I.w : 1, n2 = across ? I.h : I.w, v = across ? y : x, u = across ? x : y; for (let e = 0; e <= R; e++) for (const q of e ? [v - e, v + e] : [v]) { if (q < 1 || q > n2 - 2) continue; let L = 0; for (let k = -2; k <= 2; k++) { const uu = u + k; if (uu > 0 && uu < (across ? I.w : I.h) - 1) L = Math.max(L, A[q * s2 + uu * s1]); } if (L < least) continue; const s = e - Math.min(L, 300) * 0.012; if (!best || s < best.s) best = { s, across, q }; } }
  if (!best) return null; const { across } = best, n1 = across ? I.w : I.h, n2 = across ? I.h : I.w, s1 = across ? 1 : I.w, s2 = across ? I.w : 1, B = across ? I.V1 : I.H1, u = across ? x : y, far = wallMin(I); let q = best.q; const ink = (k, j) => j > 0 && j < n2 - 1 && I.ink[j * s2 + k * s1];
  /* how thick is it? The width that comes back along the line; a tick or a wall that crosses is much rarer */
  const count = new Uint16Array(400); let all = 0; for (const d of [1, -1]) for (let k = u, gap = 0; k > 1 && k < n1 - 2 && gap < 5; k += d) { let v = 0; for (const e of [0, 1, -1]) if (ink(k, q + e)) { v = B[(q + e) * s2 + k * s1]; break; } if (!v) { gap++; continue; } gap = 0; all++; if (v < far) count[v]++; } let th = 2; for (let v = 3; v < far; v++) if (count[v - 1] + count[v] + count[v + 1] > Math.max(4, all * 0.06)) th = v;
  let lo = q, hi = q; if (th > 4) { const at = []; for (const d of [1, -1]) for (let k = u, m = 0; k > 1 && k < n1 - 2 && m < 160; k += d, m++) if (ink(k, q) && Math.abs(B[q * s2 + k * s1] - th) < 2) { let a = q, b = q; while (ink(k, a - 1)) a--; while (ink(k, b + 1)) b++; at.push((a + b) / 2); if (at.length > 24) break; } if (at.length) { at.sort((a, b) => a - b); const m = at[at.length >> 1]; lo = Math.round(m - th / 2 - 1); hi = Math.round(m + th / 2 + 1); q = Math.round(m); } } else { lo = q - 2; hi = q + 2; }
  /* from there both ways to the first wall that crosses. A window or a door in a wall does not end it */
  const cross = th + Math.max(5, th * 0.6), bridge = th > 3 ? big(I) * 0.11 : 5, go = d => { let gap = 0, end = u; for (let k = u; k > 0 && k < n1 - 1; k += d) { let v = 0; for (let j = lo; j <= hi; j++) if (ink(k, j)) v = Math.max(v, B[j * s2 + k * s1]); if (v >= cross && (th < 5 || v > far * 0.7) && Math.abs(k - u) > 3) return d > 0 ? k : k + 1; if (v >= Math.min(th, 4) * 0.7) { gap = 0; end = k; } else if (++gap > bridge) break; } return d > 0 ? end + 1 : end; }, a = go(-1), b = go(1), mid = (lo + hi + 1) / 2;
  if (b - a < least * 0.6) return null; const d = Math.abs(mid - (across ? y : x)); return across ? { a: [a, mid], b: [b, mid], d } : { a: [mid, a], b: [mid, b], d };
}
/* the wall of a found room next to a tap, from corner to corner: [{ a, b, d }], the nearest first */
export function wallsAt(rooms, x, y, reach) { const out = []; for (const r of rooms) r.poly.forEach((a, i) => { const b = r.poly[(i + 1) % r.poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 12) return; const u = clamp(((x - a[0]) * (b[0] - a[0]) + (y - a[1]) * (b[1] - a[1])) / L / L, 0, 1), d = Math.hypot(a[0] + (b[0] - a[0]) * u - x, a[1] + (b[1] - a[1]) * u - y); if (d <= reach) out.push({ a: a.slice(), b: b.slice(), d }); }); return out.sort((p, q) => p.d - q.d); }
/* from a tap in the open: how far to the next wall on both sides. stop = how long a line must be to count */
export function spanAt(I, x, y, across, stop = wallMin(I)) {
  x = clamp(Math.round(x), 1, I.w - 2); y = clamp(Math.round(y), 1, I.h - 2); const B = across ? I.V1 : I.H1, s1 = across ? 1 : I.w, n1 = across ? I.w : I.h, base = across ? y * I.w : x; let a = across ? x : y, b = a; while (a > 0 && !(I.ink[base + (a - 1) * s1] && B[base + (a - 1) * s1] >= stop)) a--; while (b < n1 && !(I.ink[base + b * s1] && B[base + b * s1] >= stop)) b++; if (a <= 0 || b >= n1 || b - a < 4) return null; return across ? { a: [a, y + 0.5], b: [b, y + 0.5] } : { a: [x + 0.5, a], b: [x + 0.5, b] };
}
export function doorAt(I, x, y) { const g = [true, false].map(k => spanAt(I, x, y, k, 5)).filter(Boolean).map(q => ({ ...q, L: Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) })).filter(q => q.L > big(I) * 0.025 && q.L < big(I) * 0.3).sort((p, q) => p.L - q.L)[0]; return g ? { a: g.a, b: g.b } : null; }
/* places between two pictures: M is a table of nine numbers, as in trace-worker.js */
export const at = (m, x, y) => { const w = m[6] * x + m[7] * y + m[8]; return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w]; };
export const invert = ([a, b, c, d, e, f, g, h, i]) => { const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C; return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(v => v / D); };
/* how far the drawn house reaches: from the first long line to the last, both ways */
export function extent(I) { const f = (n1, n2, s1, s2, A) => { const on = k => { let c = 0; for (let j = 0; j < n2; j++) { const p = j * s2 + k * s1; if (I.ink[p] && A[p] >= wallMin(I) * 1.6 && ++c > wallMin(I) * 1.6) return true; } return false; }; let a = 1, b = n1 - 2; while (a < b && !on(a)) a++; while (b > a && !on(b)) b--; return [a, b + 1]; }, x = f(I.w, I.h, 1, I.w, I.V1), y = f(I.h, I.w, I.w, 1, I.H1); return [x[0], y[0], x[1], y[1]]; }
/* the edge of a line of the picture closest to pos, seen along from … to. upright: pos is an x. face: on which side the line has to be, 1 = right of it or below, -1 = left or above, 0 = either */
export function edgeNear(I, upright, pos, from, to, reach, share = 0.3, face = 0) {
  const s1 = upright ? 1 : I.w, s2 = upright ? I.w : 1, n1 = upright ? I.w : I.h, n2 = upright ? I.h : I.w, a = clamp(Math.floor(Math.min(from, to)), 0, n2 - 1), b = clamp(Math.ceil(Math.max(from, to)), 1, n2), st = Math.max(1, Math.floor((b - a) / 160)), N = Math.ceil((b - a) / st), R = Math.ceil(reach), c = Math.round(pos); let best = null; if (b - a < 4) return null;
  for (let k = Math.max(1, c - R); k <= Math.min(n1 - 1, c + R); k++) { let n = 0; for (let j = a; j < b; j += st) { const p = j * s2 + k * s1, d = I.ink[p] - I.ink[p - s1]; if (face ? d === face : d) n++; } if (n < share * N) continue; const s = Math.min(n / N, 0.5) * (1 - Math.abs(k - pos) / (R * 1.3)); if (!best || s > best.s) best = { s, k }; } return best ? best.k : null;
}
/* a corner under the finger: each direction for itself */
export function snapPoint(I, x, y, reach, fx = 0, fy = 0) { const r = Math.max(9, reach * 1.6), X = edgeNear(I, true, x, y - r, y + r, reach, 0.3, fx), Y = edgeNear(I, false, y, x - r, x + r, reach, 0.3, fy); return { x: X === null ? x : X, y: Y === null ? y : Y, onX: X !== null, onY: Y !== null }; }
/* a tap inside a room that was not found: out to the walls in all four directions */
export function rectAt(I, x, y) {
  x = clamp(Math.round(x), 2, I.w - 3); y = clamp(Math.round(y), 2, I.h - 3); const stop = wallMin(I) * 0.6, ray = (px, py, k, d) => { const B = k ? I.H1 : I.V1, s = k ? I.w : 1, n1 = k ? I.h : I.w, at = k ? px : py * I.w; for (let u = k ? py : px; u > 0 && u < n1 - 1; u += d) if (I.ink[at + u * s] && B[at + u * s] >= stop) return d > 0 ? u : u + 1; return null; };
  /* many lines to each side; one that slips out through a door or a window does not count */
  const mid = a => { a = a.filter(v => v !== null).sort((p, q) => p - q); return a.length > 1 ? a[a.length >> 1] : null; }, some = (lo, hi) => Array.from({ length: 11 }, (_, i) => Math.round(lo + (hi - lo) * (i + 0.5) / 11)); let q = null, near = big(I) * 0.045;
  for (let pass = 0; pass < 6; pass++) { const X = q ? some(q[0], q[2]) : some(x - near, x + near), Y = q ? some(q[1], q[3]) : some(y - near, y + near), okX = X.filter(v => v > 2 && v < I.w - 3), okY = Y.filter(v => v > 2 && v < I.h - 3), z = [mid(okY.map(v => ray(x, v, 0, -1))), mid(okX.map(v => ray(v, y, 1, -1))), mid(okY.map(v => ray(x, v, 0, 1))), mid(okX.map(v => ray(v, y, 1, 1)))]; if (z.some(v => v === null)) { if (q || pass > 2) return null; near *= 2; continue; } q = z; }
  const m = big(I) * 0.03; if (q[2] - q[0] < m || q[3] - q[1] < m) return null; return [[q[0], q[1]], [q[2], q[1]], [q[2], q[3]], [q[0], q[3]]];
}

/* ================= pulling a shape ================= */
const flatTo = (a, b) => Math.abs(a[1] - b[1]) < 0.01, upTo = (a, b) => Math.abs(a[0] - b[0]) < 0.01;
export const fair = (p, least = 60) => p.length > 2 && p.length < 25 && simple(p) && area(p) >= least;
/* a corner goes to a new place; walls that stood straight stay straight */
export function moveCorner(poly, i, x, y) { const n = poly.length, p = poly.map(q => q.slice()), a = p[(i + n - 1) % n], c = p[i], b = p[(i + 1) % n], o = c.slice(); c[0] = x; c[1] = y; if (n > 3) for (const q of [a, b]) { if (flatTo(q, o)) q[1] = y; else if (upTo(q, o)) q[0] = x; } return fair(p) && Math.sign(turnOf(p)) === Math.sign(turnOf(poly)) ? p : poly; }
const turnOf = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
export function moveWall(poly, i, x, y) { const n = poly.length, p = poly.map(q => q.slice()), a = p[i], b = p[(i + 1) % n]; if (flatTo(a, b)) a[1] = b[1] = y; else if (upTo(a, b)) a[0] = b[0] = x; else { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L, d = (x - a[0]) * nx + (y - a[1]) * ny; for (const q of [a, b]) { q[0] += nx * d; q[1] += ny * d; } } return fair(p) && Math.sign(turnOf(p)) === Math.sign(turnOf(poly)) ? p : poly; }
/* the next corner of a shape drawn by hand lies straight above or beside the last one, if it nearly does */
export function inLine(pts, x, y, reach) { const l = pts[pts.length - 1], f = pts[0]; let X = x, Y = y, h = false, v = false; if (l) { const dx = Math.abs(x - l[0]), dy = Math.abs(y - l[1]); if (dx < Math.max(reach, dy * 0.12) && dy > dx) { X = l[0]; v = true; } else if (dy < Math.max(reach, dx * 0.12)) { Y = l[1]; h = true; } } if (f && pts.length > 1) { if (!v && Math.abs(X - f[0]) < reach) X = f[0]; if (!h && Math.abs(Y - f[1]) < reach) Y = f[1]; } return [X, Y]; }
/* on which side of a corner its two walls are: [left or right, above or below], for snapPoint. The shape runs clockwise */
export function facing(poly, i) { const n = poly.length, a = poly[(i + n - 1) % n], c = poly[i], b = poly[(i + 1) % n]; let x = 0, y = 0; for (const [p, q] of [[a, c], [c, b]]) { const dx = q[0] - p[0], dy = q[1] - p[1]; if (Math.abs(dy) < Math.abs(dx) * 0.05) y = dx > 0 ? -1 : 1; else if (Math.abs(dx) < Math.abs(dy) * 0.05) x = dy > 0 ? 1 : -1; } return [x, y]; }
/* a shape tapped by hand: walls that nearly are straight become straight, then each goes to the inner face of the wall in the picture */
export function neat(I, poly, reach) {
  let p = poly.map(q => q.slice()); const n = p.length, kind = p.map((a, i) => { const b = p[(i + 1) % n], dx = Math.abs(b[0] - a[0]), dy = Math.abs(b[1] - a[1]); return dy < dx * 0.07 ? 'h' : dx < dy * 0.07 ? 'v' : ''; }), pos = kind.map((k, i) => { const a = p[i], b = p[(i + 1) % n]; if (!k) return 0; const up = k === 'v', m = up ? (a[0] + b[0]) / 2 : (a[1] + b[1]) / 2, face = up ? (b[1] > a[1] ? 1 : -1) : b[0] > a[0] ? -1 : 1, lo = up ? Math.min(a[1], b[1]) : Math.min(a[0], b[0]), hi = up ? Math.max(a[1], b[1]) : Math.max(a[0], b[0]), t = (hi - lo) * 0.08, e = edgeNear(I, up, m, lo + t, hi - t, reach, 0.35, face); return e === null ? m : e; });
  kind.forEach((k, i) => { const j = (i + 1) % n; if (k === 'v') p[i][0] = p[j][0] = pos[i]; else if (k === 'h') p[i][1] = p[j][1] = pos[i]; }); p = p.filter((b, i) => { const a = p[(i + n - 1) % n], c = p[(i + 1) % n]; return Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) > 4; }); return fair(p) ? p : poly;
}
/* a step in a wall that was pulled flat (shorter than near) is gone, with its corners */
export function trim(poly, near) {
  let p = poly.map(q => q.slice()); for (let g = 0; g < 30 && p.length > 4; g++) { const n = p.length, i = p.findIndex((b, k) => { const c = p[(k + 1) % n]; return Math.hypot(b[0] - c[0], b[1] - c[1]) < near; }); if (i < 0) break; const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], d = p[(i + 2) % n], first = Math.hypot(a[0] - b[0], a[1] - b[1]) >= Math.hypot(c[0] - d[0], c[1] - d[1]); if (flatTo(a, b) && flatTo(c, d)) { a[1] = d[1] = first ? b[1] : c[1]; p = p.filter(q => q !== b && q !== c); } else if (upTo(a, b) && upTo(c, d)) { a[0] = d[0] = first ? b[0] : c[0]; p = p.filter(q => q !== b && q !== c); } else { if (flatTo(a, b) && upTo(c, d)) b[0] = c[0]; else if (upTo(a, b) && flatTo(c, d)) b[1] = c[1]; p = p.filter(q => q !== c); } }
  p = p.filter((b, i) => { const n = p.length, a = p[(i + n - 1) % n], c = p[(i + 1) % n]; return Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) > 1; }); return p.length < poly.length && fair(p) ? p : poly;
}
/* openings go with their wall when the shape changes: the same place in the picture, if that wall is still there */
export function carry(before, after, doors) { const out = []; for (const o of doors) { const n = before.length, a = before[o.wall], b = before[(o.wall + 1) % n]; if (!a || !b || after.length !== n) continue; const c = after[o.wall], d = after[(o.wall + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, N = Math.hypot(d[0] - c[0], d[1] - c[1]) || 1, tx = (d[0] - c[0]) / N, ty = (d[1] - c[1]) / N, px = a[0] + (b[0] - a[0]) * o.at / L, py = a[1] + (b[1] - a[1]) * o.at / L, w = Math.min(o.w, N); out.push({ ...o, w, at: clamp((px - c[0]) * tx + (py - c[1]) * ty, 0, N - w) }); } return out; }

/* the same after any other change of shape: an opening stays where it is in the picture, on the wall that now runs there. From → to: [poly, its openings] */
export function resettle(list, after, near = 4) {
  const out = []; for (const [poly, doors] of list) for (const o of doors) { const a = poly[o.wall], b = poly[(o.wall + 1) % poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], p = [a[0] + u[0] * (o.at + o.w / 2), a[1] + u[1] * (o.at + o.w / 2)]; for (let i = 0; i < after.length; i++) { const c = after[i], d = after[(i + 1) % after.length], N = Math.hypot(d[0] - c[0], d[1] - c[1]) || 1, v = [(d[0] - c[0]) / N, (d[1] - c[1]) / N], s = (p[0] - c[0]) * v[0] + (p[1] - c[1]) * v[1], e = Math.abs(-(p[0] - c[0]) * v[1] + (p[1] - c[1]) * v[0]); if (e > near || s < 0 || s > N || u[0] * v[0] + u[1] * v[1] < 0.98) continue; const w = Math.min(o.w, N), at = clamp(s - w / 2, 0, N - w); if (!out.some(q => q.wall === i && at < q.at + q.w && q.at < at + w)) out.push({ ...o, wall: i, w, at }); break; } } return out;
}
/* two rooms that are one: → the shape of both and the strip of wall between them, or null when they do not lie side by side. Straight walls only */
export function join(p, q, gap) {
  const n = r => r.map((a, i) => [a, r[(i + 1) % r.length]]), P = n(p), Q = n(q); if ([...P, ...Q].some(([a, b]) => !flatTo(a, b) && !upTo(a, b))) return null; const add = []; let best = gap;
  for (const pass of [0, 1]) for (const [a, b] of P) for (const [c, d] of Q) for (const k of [0, 1]) { const j = 1 - k; if (Math.abs(a[k] - b[k]) > 0.01 || Math.abs(c[k] - d[k]) > 0.01) continue; const g = Math.abs(a[k] - c[k]), lo = Math.max(Math.min(a[j], b[j]), Math.min(c[j], d[j])), hi = Math.min(Math.max(a[j], b[j]), Math.max(c[j], d[j])); if (hi - lo < 6 || g > gap) continue; const m = [(a[k] + c[k]) / 2, (lo + hi) / 2], M = k ? [m[1], m[0]] : m; if (g > 1 && (inside(p, ...M) || inside(q, ...M))) continue; if (!pass) best = Math.min(best, g); else if (g <= best * 1.6 + 2) add.push(k ? [lo, Math.min(a[1], c[1]), hi, Math.max(a[1], c[1])] : [Math.min(a[0], c[0]), lo, Math.max(a[0], c[0]), hi]); } if (!add.length) return null;
  const xs = [...new Set([...p, ...q].map(a => a[0]).concat(add.flatMap(r => [r[0], r[2]])))].sort((a, b) => a - b), ys = [...new Set([...p, ...q].map(a => a[1]).concat(add.flatMap(r => [r[1], r[3]])))].sort((a, b) => a - b), W = xs.length - 1, H = ys.length - 1, solid = (i, j) => { if (i < 0 || j < 0 || i >= W || j >= H) return false; const x = (xs[i] + xs[i + 1]) / 2, y = (ys[j] + ys[j + 1]) / 2; return inside(p, x, y) || inside(q, x, y) || add.some(r => x > r[0] && x < r[2] && y > r[1] && y < r[3]); };
  /* what is closed in between them, like the end of a wall, belongs to the room too */
  const free = new Set(), Z = [[-1, -1]]; while (Z.length) { const [i, j] = Z.pop(), k = i + ',' + j; if (i < -1 || j < -1 || i > W || j > H || free.has(k) || solid(i, j)) continue; free.add(k); Z.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); } const on = (i, j) => !free.has(i + ',' + j) && i >= 0 && j >= 0 && i < W && j < H;
  const go = new Map(); let edges = 0; const e = (a, b) => { const k = a.join(); if (go.has(k)) return go.get(k).push(b); go.set(k, [b]); }; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (on(i, j)) { if (!on(i, j - 1)) { e([i, j], [i + 1, j]); edges++; } if (!on(i + 1, j)) { e([i + 1, j], [i + 1, j + 1]); edges++; } if (!on(i, j + 1)) { e([i + 1, j + 1], [i, j + 1]); edges++; } if (!on(i - 1, j)) { e([i, j + 1], [i, j]); edges++; } }
  const start = go.keys().next().value.split(',').map(Number), out = [start]; let c = start; for (let k = 0; k < edges; k++) { const l = go.get(c.join()); if (!l || l.length !== 1) return null; c = l[0]; if (c.join() === start.join()) { if (k + 1 < edges) return null; break; } out.push(c); } const r = out.map(([i, j]) => [xs[i], ys[j]]), z = r.filter((b, i) => { const a = r[(i + r.length - 1) % r.length], d = r[(i + 1) % r.length]; return !(a[0] === b[0] && b[0] === d[0] || a[1] === b[1] && b[1] === d[1]); });
  /* jogs as small as a slip of the pencil go */ const whole = z.map(a => a.slice());
  for (let i = 0; i < z.length && z.length > 4; i++) { const a = z[i], b = z[(i + 1) % z.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > gap * 0.16) continue; const f = z[(i + z.length - 1) % z.length], g = z[(i + 2) % z.length], k = a[0] === b[0] ? 1 : 0, big1 = Math.abs(f[1 - k] - a[1 - k]), big2 = Math.abs(g[1 - k] - b[1 - k]), v = big1 > big2 ? a[k] : b[k]; f[k] = v; g[k] = v; const drop = [i, (i + 1) % z.length].sort((s, t) => t - s); for (const o of drop) z.splice(o, 1); i = -1; } return fair(z) ? z : fair(whole) ? whole : null;
}

/* ================= how many cm is a dot ================= */
const long = s => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
/* first length alone, or both: { sx, sy, cm (mean) } or null */
export function scaleOf(D) {
  const p = D.first, q = D.second; if (!p || !p.cm || long(p) < 3) return null; const k = p.cm / long(p); if (!q || !q.cm || !D.both || long(q) < 3) return { sx: k, sy: k, cm: k };
  const g = q.cm / long(q), f = s => Math.abs(s.b[0] - s.a[0]) / long(s), a = f(p) ** 2, b = f(q) ** 2; // each length says: (sx·dx)² + (sy·dy)² = cm²
  if (Math.abs(a - b) > 0.5) { const A = k * k, B = g * g, X = (A * (1 - b) - B * (1 - a)) / (a - b), Y = (B * a - A * b) / (a - b); if (X > 0 && Y > 0) { const sx = Math.sqrt(X), sy = Math.sqrt(Y); return { sx, sy, cm: Math.sqrt(sx * sy) }; } } const m = (p.cm + q.cm) / (long(p) + long(q)); return { sx: m, sy: m, cm: m };
}
/* what the second length would be by the first one, and how far that is from what the person typed */
export function compare(D) { const p = D.first, q = D.second; if (!p || !q || !p.cm || !q.cm) return null; const by = long(q) * p.cm / long(p), cm = Math.abs(by - q.cm), part = cm / q.cm; return { by, cm, part, level: part <= 0.015 || cm < 2.5 ? 0 : part <= 0.045 ? 1 : 2 }; }
/* two lengths that contradict each other: until one is measured again or set aside by the person, no room comes out of this picture */
export const clash = D => { const c = D && compare(D); return !!c && c.level === 2; };
export const spanCm = (s, k) => Math.hypot((s.b[0] - s.a[0]) * k.sx, (s.b[1] - s.a[1]) * k.sy);
export const polyCm = (p, k) => p.map(q => [q[0] * k.sx, q[1] * k.sy]);

/* what kind of room it probably is, from its shape and its doors. Only a proposal */
export function guessTypes(rooms, k) {
  const I = rooms.map((r, i) => { const p = polyCm(r.poly, k), b = bounds(p), a = area(p) / 1e4, s = Math.min(b[2] - b[0], b[3] - b[1]), l = Math.max(b[2] - b[0], b[3] - b[1]), d = (r.doors || []).filter(o => o.kind === 'door' || o.kind === 'opening').length, w = (r.doors || []).filter(o => o.kind === 'window' || o.kind === 'balcony').length; return { i, a, s, l, d, w, t: '' }; }), sorted = I.slice().sort((p, q) => q.a - p.a); if (!I.length) return [];
  for (const r of I) if (!r.w && r.a < 16 && (r.d >= 3 || r.d === 2 && r.s < 165 && r.l / r.s > 1.7)) r.t = 'hall'; const big = sorted.find(r => !r.t); if (big) big.t = big.a >= 11 || I.length > 1 ? 'living' : 'bedroom'; for (const r of I) if (!r.t && r.a < 6.2) r.t = 'bath'; const rest = sorted.filter(r => !r.t); if (rest.length > 1 && rest[rest.length - 1].a < 14) rest.pop().t = 'kitchen'; rest.forEach((r, i) => { r.t = i > 1 && r.a < 12 ? 'kids' : 'bedroom'; }); return I.map(r => r.t);
}

/* ================= normal rooms of the app ================= */
/* D.rooms with their names → rooms that know their place in the same home: home = which home, place = where their own 0, 0 lies in it, in cm */
export function toRooms(D, nameFor, id) {
  const k = scaleOf(D), R = D.rooms.filter(r => fair(r.poly)); if (!k || !R.length || clash(D)) return []; const C = R.map(r => clockwise(polyCm(r.poly, k)).map(p => p.map(Math.round))), all = C.map(bounds), ox = Math.min(...all.map(b => b[0])), oy = Math.min(...all.map(b => b[1])), count = {}, used = {}, now = Date.now(), calibrated = !!(D.first && !D.first.about), wallSrc = calibrated ? 'cal' : 'guess'; for (const r of R) if (!r.name) count[r.type] = (count[r.type] || 0) + 1;
  return R.map((r, i) => {
    const b = all[i], poly = C[i].map(p => [p[0] - b[0], p[1] - b[1]]), n = poly.length, flip = turnOf(r.poly) < 0, wall = j => { const a = poly[j], c = poly[(j + 1) % n]; return Math.hypot(c[0] - a[0], c[1] - a[1]); }, openings = [], usedIds = new Set();
    const traced = Array.isArray(r.doors) ? r.doors : [];
    for (const o of traced) {
      const K = OPEN[o.kind]; if (!K || !Number.isInteger(o.wall) || o.wall < 0 || o.wall >= n) continue;
      const a = r.poly[o.wall], c = r.poly[(o.wall + 1) % n], origLen = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const newWall = flip ? (n - 2 - o.wall + n) % n : o.wall, L = wall(newWall);
      if (L < 30 || origLen < 1e-6) continue;
      const f = L / origLen, w = clamp(Math.round(o.w * f), 40, Math.min(L, 600));
      const rawAt = flip ? (origLen - o.at - o.w) * f : o.at * f;
      const at = clamp(Math.round(rawAt), 0, Math.max(0, L - w));
      const hasH = typeof o.h === 'number' && Number.isFinite(o.h) && o.h >= 20 && o.h <= 600;
      const h = hasH ? Math.round(o.h * 10) / 10 : K.h;
      const sill = typeof o.sill === 'number' && Number.isFinite(o.sill) && o.sill >= 0 ? Math.round(o.sill * 10) / 10 : K.sill;
      const confirmed = o.confirmed === true && hasH;
      const hinge = flip ? (o.hinge === 'b' ? 'a' : 'b') : (o.hinge === 'b' ? 'b' : 'a');
      const swing = o.swing === 'out' ? 'out' : o.swing === 'slide' ? 'slide' : 'in';
      let oid = typeof o.id === 'string' && /^[\w-]{1,24}$/.test(o.id) && !usedIds.has(o.id) ? o.id : 'o' + (openings.length + 1);
      while (usedIds.has(oid)) oid = 'o' + (openings.length + 1 + usedIds.size);
      usedIds.add(oid);
      const wM = confirmed ? M(w, 'tape', { ok: true, t: now }) : o.sure?.w ? { ...o.sure.w, v: w } : M(w, wallSrc, { t: now });
      const hM = hasH ? (confirmed ? M(h, 'tape', { ok: true, t: now }) : o.sure?.h ? { ...o.sure.h, v: h } : M(h, 'typed', { t: now })) : M(h, 'guess', { gone: true, t: now });
      openings.push({ id: oid, kind: o.kind, wall: newWall, at, w, h, sill, hinge, swing, confirmed, sure: { w: wM, h: hM } });
    }
    if (!traced.length && !openings.some(o => o.kind === 'door' || o.kind === 'opening')) {
      let w = 0, m = 0; for (let j = 0; j < n; j++) { const L = wall(j) - (openings.some(o => o.wall === j) ? 1e4 : 0); if (L > m) { m = L; w = j; } }
      if (m > 110) openings.push({ id: 'o' + (openings.length + 1), kind: 'door', wall: w, at: 10, ...OPEN.door, hinge: 'a', swing: 'in', confirmed: false, sure: { w: M(OPEN.door.w, 'guess', { gone: true, t: now }), h: M(OPEN.door.h, 'guess', { gone: true, t: now }) } });
    }
    const confirmedDoor = openings.some(o => (o.kind === 'door' || o.kind === 'opening') && o.confirmed);
    let name = r.name || nameFor(r.type); if (!r.name && count[r.type] > 1) { used[r.type] = (used[r.type] || 0) + 1; name += ' ' + used[r.type]; }
    const sure = { walls: poly.map((_, j) => M(wall(j), wallSrc, { t: now })), h: M(270, 'guess', { gone: true, t: now }) };
    return { v: 2, id: 'm' + id + (r.k || i).toString(36), name: name.slice(0, 40), type: r.type, poly, h: 270, guess: { size: !calibrated, height: true, door: !confirmedDoor, window: !openings.some(o => o.kind === 'window' || o.kind === 'balcony') }, sure, openings, items: [], fixed: [], style: '', floor: '', home: 'h' + id, place: [b[0] - ox, b[1] - oy] };
  });
}

/* ================= kept on this phone ================= */
const KEY = 'pithami.trace', base = () => new Promise((yes, no) => { const q = indexedDB.open('pithami-trace', 1); q.onupgradeneeded = () => q.result.createObjectStore('pic'); q.onsuccess = () => yes(q.result); q.onerror = () => no(q.error); q.onblocked = () => no(new Error('blocked')); }), soon = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('late')), ms))]);
const deal = async (mode, f) => { const d = await soon(base(), 4000); try { return await soon(new Promise((yes, no) => { const x = d.transaction('pic', mode), q = f(x.objectStore('pic')); x.oncomplete = () => yes(q.result); x.onerror = x.onabort = () => no(x.error || new Error('no')); }), 8000); } finally { d.close(); } };
/* bytes, not a file object: older Safari cannot keep those */
export const keepPic = async blob => { const b = await blob.arrayBuffer(); await deal('readwrite', s => s.put({ b, type: blob.type }, 'now')); }, readPic = async () => { const q = await deal('readonly', s => s.get('now')); return q && q.b ? new Blob([q.b], { type: q.type }) : null; }, dropPic = () => deal('readwrite', s => s.delete('now')).catch(() => { });
export const readDraft = () => { try { const d = JSON.parse(localStorage.getItem(KEY)); return d && d.v === 1 ? d : null; } catch { return null; } }, keepDraft = d => { try { localStorage.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; } }, dropDraft = () => { try { localStorage.removeItem(KEY); } catch { } };

/* ================= the worker ================= */
let W = null, page = typeof Worker === 'undefined', serial = 0, tired = false; const open = new Map(); export const alone = () => page; // no worker: the page does the sums itself
const here = async (name, args) => { const m = await import('./trace-worker.js'); await new Promise(r => setTimeout(r, 30)); return m.answer(name, args); };
function refuse() { page = true; if (W) { clearTimeout(W.t); W.terminate(); W = null; } for (const q of open.values()) q.lost(); open.clear(); }
function boat() { if (W) return W; W = new Worker(new URL('./trace-worker.js', import.meta.url), { type: 'module' }); W.t = setTimeout(refuse, 9000); W.onmessage = e => { const m = e.data; if (m.up) { clearTimeout(W.t); return; } const q = open.get(m.id); if (!q) return; open.delete(m.id); if (m.error) q.no(new Error(m.error)); else q.yes(m.out); if (tired) rest(); }; W.onerror = e => { if (e.preventDefault) e.preventDefault(); refuse(); }; return W; }
/* asks trace-worker.js. If the worker dies, the promise fails with "again": the page then starts over with the picture it has */
export function ask(name, args) { tired = false; if (page) return here(name, args); return new Promise((yes, no) => { const id = ++serial; open.set(id, { yes, no, lost: () => no(new Error('again')) }); try { boat().postMessage({ id, name, args }); } catch (e) { open.delete(id); refuse(); no(new Error('again')); } }); }
export function rest() { tired = !!W && open.size > 0; if (W && !tired) { clearTimeout(W.t); W.terminate(); W = null; } } // gives the memory of the large picture back

/* ================= a picture from the phone ================= */
/* → { canvas (at most 2,000 dots), w, h, f35, sheet } */
export async function openPicture(blob) {
  const P = await import('./three/pixels.js'), x = P.exif(await blob.slice(0, 262144).arrayBuffer()); let r = null; if (!page && typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap === 'function') try { r = await ask('open', { blob, turn: x.turn }); } catch { r = null; }
  if (r && r.d) return { canvas: canvas(r.w, r.h, r.d), w: r.w, h: r.h, f35: x.f35, sheet: r.sheet };
  const q = await P.load(blob, 2000); return { ...(await take(q.canvas)), f35: x.f35 };
}
export const canvas = (w, h, d) => { const c = document.createElement('canvas'); c.width = w; c.height = h; if (d) c.getContext('2d').putImageData(new ImageData(d, w, h), 0, 0); return c; };
export async function take(c) { const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data, q = { d, w, h }; let sheet; try { sheet = await ask('take', q); } catch { sheet = await ask('take', q); } return { canvas: c, w, h, f35: 0, sheet }; }
/* the worker may have been put to rest or may have died since: then it gets the picture once more */
const lost = e => /^(again|empty)$/.test(e && e.message);
export async function straight(P, o) { let r; try { r = await ask('flat', o); } catch (e) { if (!lost(e)) throw e; await take(P.canvas); r = await ask('flat', o); } const { d, W, H, M, turn, ...I } = r; return { pic: canvas(W, H, d), I, W, H, M, turn }; }
export async function detect(P, flat, cm) { try { return await ask('rooms', { cm }); } catch (e) { if (!lost(e)) throw e; await straight(P, flat); return ask('rooms', { cm }); } }

/* ================= the example ================= */
/* a small flat, drawn like a real plan, on a sheet that lies a little askew on a table */
export function example(word, len = v => (v / 100).toFixed(2), room = v => (v / 1e4).toFixed(1) + ' m²') {
  const c = canvas(1500, 1180), g = c.getContext('2d'); let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647; g.fillStyle = '#7C5A3C'; g.fillRect(0, 0, 1500, 1180); for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(${rnd() > 0.5 ? '50,30,15' : '170,130,90'},${0.05 + rnd() * 0.12})`; g.lineWidth = 1 + rnd() * 5; const y = rnd() * 1180; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(400, y + rnd() * 30 - 15, 900, y + rnd() * 30 - 15, 1500, y + rnd() * 24 - 12); g.stroke(); }
  g.translate(750, 590); g.rotate(-0.045); g.transform(1, 0.012, 0.03, 1, 0, 0); g.save(); g.shadowColor = 'rgba(20,10,0,.5)'; g.shadowBlur = 26; g.shadowOffsetY = 12; g.fillStyle = '#FBF9F2'; g.fillRect(-660, -467, 1320, 934); g.restore(); g.scale(1.06, 1.06); g.translate(-445, -335); c.M = g.getTransform(); c.rooms = [[22, 22, 470, 400], [502, 22, 366, 290], [22, 432, 340, 216], [372, 432, 120, 216], [502, 322, 366, 326]];
  const wall = '#26302F', rect = (x, y, w, h) => g.fillRect(x, y, w, h); g.fillStyle = wall; rect(0, 0, 890, 670); g.fillStyle = '#FBF9F2'; rect(22, 22, 470, 400); rect(502, 22, 366, 290); rect(22, 432, 340, 216); rect(372, 432, 120, 216); rect(502, 322, 366, 326); g.lineWidth = 2; g.strokeStyle = '#5A6462';
  const gap = (x, y, w, h) => { g.fillStyle = '#FBF9F2'; rect(x, y, w, h); }, swing = (x, y, R, a, b, lx, ly) => { g.beginPath(); g.moveTo(lx, ly); g.lineTo(x, y); g.arc(x, y, R, a, b); g.stroke(); }, win = (x, y, w, h) => { gap(x, y, w, h); g.strokeRect(x, y, w, h); g.beginPath(); if (w > h) { g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); } else { g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); } g.stroke(); }, q = Math.PI / 2;
  gap(400, 422, 80, 10); swing(400, 422, 80, -q, 0, 400, 342); gap(492, 340, 10, 80); swing(502, 340, 80, 0, q, 582, 340); gap(362, 470, 10, 76); swing(362, 546, 76, Math.PI, Math.PI + q, 286, 546); gap(492, 222, 10, 80); swing(502, 302, 80, -q, 0, 582, 302); gap(385, 648, 90, 22); swing(385, 648, 90, -q, 0, 385, 558);
  win(150, 0, 200, 22); win(610, 0, 150, 22); win(0, 480, 22, 90); win(868, 420, 22, 150); g.lineWidth = 1.6; g.strokeStyle = '#8A9391'; g.strokeRect(40, 40, 95, 230); g.strokeRect(170, 120, 60, 110); g.strokeRect(600, 60, 160, 200); g.strokeRect(612, 68, 62, 34); g.strokeRect(686, 68, 62, 34); g.strokeRect(34, 604, 150, 44); g.strokeRect(760, 560, 90, 80);
  g.fillStyle = wall; g.textAlign = 'center'; const say = (x, y, a, b) => { g.font = `700 25px ${NUM}`; g.fillText(a, x, y); g.font = `400 20px ${NUM}`; g.fillText(b, x, y + 25); }; say(330, 210, word('living'), room(188000)); say(690, 200, word('bedroom'), room(106000)); say(180, 540, word('kitchen'), room(73000)); say(432, 500, word('hall'), ''); say(690, 480, word('kids'), room(119000));
  g.strokeStyle = '#26302F'; g.lineWidth = 1.5; const size = (x0, x1, y, s) => { g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); for (const x of [x0, x1]) { g.moveTo(x, y - 9); g.lineTo(x, y + 9); } g.stroke(); g.font = `600 22px ${NUM}`; g.fillText(s, (x0 + x1) / 2, y - 7); }; size(22, 492, -34, len(470)); size(502, 868, -34, len(366)); g.save(); g.rotate(-q); size(-422, -22, -30, len(400)); size(-648, -432, -30, len(216)); g.restore(); return c;
}

/* ================= the large drawing ================= */
/* on: { hit(x, y, reach) → handle, drag(handle, x, y, first), drop(handle, moved), tap(x, y), paint(ctx, B, big), zoom(yes) } in dots of the picture */
export class Board {
  constructor(cv, on) {
    this.cv = cv; this.on = on; this.pic = null; this.w = 1; this.h = 1; this.z = { k: 1, x: 0, y: 0 }; this.F = new Map(); this.held = null; this.fade = 1; this.W = 0; this.H = 0; this.dpr = 1; this.pad = [14, 14, 14, 14]; this.raf = 0;
    const p = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    cv.addEventListener('pointerdown', e => { if (e.button) return; const q = p(e); this.F.set(e.pointerId, q); try { cv.setPointerCapture(e.pointerId); } catch { } this.touch = e.pointerType === 'touch'; if (this.F.size === 2) { if (this.held) { this.on.drop(this.held, this.moved, true); this.held = null; } this.pinch = this.two(); this.start = null; this.ask(); return; } if (this.F.size > 2) return; const [x, y] = this.at(q), r = (this.touch ? 30 : 16) / this.s, h = this.on.hit(x, y, r); this.start = q; this.moved = false; this.t = performance.now(); this.off = [0, 0]; if (h) { this.held = h; this.off = [h.x - x, h.y - y]; this.finger = q; this.ask(); } });
    cv.addEventListener('pointermove', e => { if (!this.F.has(e.pointerId)) return; const q = p(e), was = this.F.get(e.pointerId); this.F.set(e.pointerId, q); if (this.pinch) { const n = this.two(), o = this.pinch, k = clamp(this.z.k * n.d / o.d, 1, 9), f = k / this.z.k; this.z.x = n.x - (o.x - this.z.x) * f; this.z.y = n.y - (o.y - this.z.y) * f; this.z.k = k; this.pinch = n; this.tidy(); this.ask(); return; } if (!this.start) return; if (!this.moved && Math.hypot(q[0] - this.start[0], q[1] - this.start[1]) < (this.touch ? 6 : 3)) return; const first = !this.moved; this.moved = true; if (this.held) { this.finger = q; const [x, y] = this.at(q); this.on.drag(this.held, x + this.off[0], y + this.off[1], first); } else if (this.z.k > 1.001) { this.z.x += q[0] - was[0]; this.z.y += q[1] - was[1]; this.tidy(); } this.ask(); });
    const up = (e, ok) => { if (!this.F.delete(e.pointerId)) return; if (this.pinch) { if (this.F.size < 2) this.pinch = null; this.start = null; return; } const h = this.held; this.held = null; if (h) this.on.drop(h, this.moved); if (ok && !this.moved && this.start) { const q = p(e), [x, y] = this.at(q); this.on.tap(x, y, h); } this.start = null; this.ask(); }; cv.addEventListener('pointerup', e => up(e, true)); cv.addEventListener('pointercancel', e => up(e, false));
    cv.addEventListener('wheel', e => { e.preventDefault(); const q = p(e), k = clamp(this.z.k * Math.exp(-e.deltaY * 0.0016), 1, 9), f = k / this.z.k; this.z.x = q[0] - (q[0] - this.z.x) * f; this.z.y = q[1] - (q[1] - this.z.y) * f; this.z.k = k; this.tidy(); this.ask(); }, { passive: false });
    if (typeof ResizeObserver !== 'undefined') { this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(cv.parentElement); } this.fit();
  }
  two() { const [a, b] = [...this.F.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.max(12, Math.hypot(a[0] - b[0], a[1] - b[1])) }; }
  /* the picture and its size in dots; keep = same place on the screen */
  show(pic, w, h, keep) { this.pic = pic; const same = keep && w === this.w && h === this.h; this.w = w; this.h = h; if (!same) this.z = { k: 1, x: 0, y: 0 }; this.lay(); this.ask(); }
  fit() { const b = this.cv.parentElement.getBoundingClientRect(), W = Math.max(40, Math.round(b.width)), H = Math.max(40, Math.round(b.height)), d = Math.min(3, window.devicePixelRatio || 1, Math.sqrt(3.4e6 / (W * H))); if (W === this.W && H === this.H && d === this.dpr) return; const c = this.W ? [(this.W / 2 - this.x) / this.s, (this.H / 2 - this.y) / this.s] : null; this.W = W; this.H = H; this.dpr = d; this.cv.width = Math.round(W * d); this.cv.height = Math.round(H * d); this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px'; this.lay(); if (c && this.z.k > 1.001) { this.z.x = W / 2 - c[0] * this.s; this.z.y = H / 2 - c[1] * this.s; this.tidy(); } this.frame(); }
  lay() { const [t, r, b, l] = this.pad, s = Math.max(0.02, Math.min((this.W - l - r) / this.w, (this.H - t - b) / this.h)); this.s0 = s; this.x0 = l + (this.W - l - r - this.w * s) / 2; this.y0 = t + (this.H - t - b - this.h * s) / 2; if (this.z.k <= 1.001) this.z = { k: 1, x: this.x0, y: this.y0 }; }
  tidy() { if (this.z.k <= 1.001) this.z = { k: 1, x: this.x0, y: this.y0 }; else { const m = 60, w = this.w * this.s, h = this.h * this.s; this.z.x = clamp(this.z.x, m - w, this.W - m); this.z.y = clamp(this.z.y, m - h, this.H - m); } if (this.on.zoom) this.on.zoom(this.z.k > 1.02); }
  whole() { this.z.k = 1; this.tidy(); this.ask(); }
  /* brings a part into the middle, larger */
  near(b, share = 0.62) { const w = b[2] - b[0], h = b[3] - b[1], k = clamp(Math.min(this.W * share / w, this.H * share / h) / this.s0, 1, 5); this.z.k = k; this.z.x = this.W / 2 - (b[0] + b[2]) / 2 * this.s; this.z.y = this.H / 2 - (b[1] + b[3]) / 2 * this.s; this.tidy(); this.ask(); }
  get s() { return this.s0 * this.z.k; } get x() { return this.z.x; } get y() { return this.z.y; }
  at(q) { return [(q[0] - this.x) / this.s, (q[1] - this.y) / this.s]; }
  px(p) { return [p[0] * this.s + this.x, p[1] * this.s + this.y]; }
  ask() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.frame(); }); }
  frame() {
    const c = this.cv.getContext('2d'), d = this.dpr; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); c.setTransform(d, 0, 0, d, 0, 0); this.scene(c, this, 1); if (this.held && this.moved && this.held.loupe !== false) this.loupe(c);
  }
  scene(c, V, big) { if (this.pic && !this.bare) { const [x, y] = [V.x, V.y], w = this.w * V.s, h = this.h * V.s; c.save(); if (big === 1) { c.shadowColor = 'rgba(12,30,27,.32)'; c.shadowBlur = 14 * this.dpr; c.shadowOffsetY = 4 * this.dpr; } c.fillStyle = '#FCFAF4'; c.fillRect(x, y, w, h); c.restore(); c.imageSmoothingQuality = 'medium'; if (this.fade > 0.01) { c.globalAlpha = this.fade; c.drawImage(this.pic, x, y, w, h); c.globalAlpha = 1; } } this.on.paint(c, V, big); }
  /* a magnifying glass, away from the finger */
  loupe(c) {
    const R = Math.min(62, this.W * 0.2, this.H * 0.3), f = this.finger, k = clamp(2.4 / Math.sqrt(this.z.k), 1.3, 3), h = this.held, left = f[0] > this.W / 2, cx = left ? R + 12 : this.W - R - 12, cy = R + 10, p = this.px([h.x, h.y]), over = Math.hypot(f[0] - cx, f[1] - cy) < R + 44, X = over ? (left ? this.W - R - 12 : R + 12) : cx, s = this.s * k, V = { s, x: X - (p[0] - this.x) * k, y: cy - (p[1] - this.y) * k, W: this.W, H: this.H, dpr: this.dpr, px: q => [q[0] * s + V.x, q[1] * s + V.y] };
    c.save(); c.beginPath(); c.arc(X, cy, R, 0, 7); c.shadowColor = 'rgba(10,25,22,.5)'; c.shadowBlur = 14 * this.dpr; c.fillStyle = '#FCFAF4'; c.fill(); c.shadowColor = 'transparent'; c.clip(); this.scene(c, V, k); c.strokeStyle = '#B3260F'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X - 13, cy); c.lineTo(X - 4, cy); c.moveTo(X + 4, cy); c.lineTo(X + 13, cy); c.moveTo(X, cy - 13); c.lineTo(X, cy - 4); c.moveTo(X, cy + 4); c.lineTo(X, cy + 13); c.stroke(); c.restore(); c.beginPath(); c.arc(X, cy, R, 0, 7); c.lineWidth = 3.5; c.strokeStyle = '#17332F'; c.stroke();
  }
  stop() { if (this.ro) this.ro.disconnect(); cancelAnimationFrame(this.raf); }
}
/* what you can hold: a dark dot with a yellow heart, as everywhere in the app */
export function knob(c, x, y, r, hot) { c.save(); c.shadowColor = 'rgba(12,30,27,.4)'; c.shadowBlur = hot ? 12 : 6; c.shadowOffsetY = 2; c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = '#17332F'; c.fill(); c.shadowColor = 'transparent'; c.lineWidth = 1.5; c.strokeStyle = '#FCFAF4'; c.stroke(); c.beginPath(); c.arc(x, y, r * 0.52, 0, 7); c.fillStyle = '#FFCE1F'; c.fill(); c.restore(); }
/* a number on a small piece of tape */
export function plate(c, x, y, text, size = 14, soft) { c.save(); c.font = `700 ${size}px ${NUM}`; const w = c.measureText(text).width + size * 0.9, h = size * 1.4; c.shadowColor = 'rgba(12,30,27,.35)'; c.shadowBlur = 4; c.shadowOffsetY = 1; c.fillStyle = soft ? '#FCFAF4' : '#FFCE1F'; c.fillRect(x - w / 2, y - h / 2, w, h); c.shadowColor = 'transparent'; c.fillStyle = '#1B1A12'; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(text, x, y + size * 0.355); c.restore(); return [w, h]; }
export { tape };
