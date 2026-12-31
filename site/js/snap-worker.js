/* Reads a room out of one photo. Runs beside the page as a worker; where a browser refuses that, the page calls answer() itself.
     read({ data, w, h, f }) → { q, sure, rows, all, … }   f = the lens in parts of the longer side, 0 when the photo does not say
   How: 1 straight lines, 2 the three directions of the room and the lens, 3 where lines of each direction gather, 4 all boxes that these allow, judged by what
   lies on their edges and between them, 5 the best one is pulled onto the edges. */
import { F0, turn, angles, line, box, edges, fit, ray, hit, onSide } from './snap-geo.js';
import { photo } from './scan-photo.js';
import { COST } from './scan-walls.js';
import { things } from './things.js';
import { unsure, rescale } from './scale.js';
const now = () => performance.now(), clampi = (v, a, b) => (v < a ? a : v > b ? b : v);

/* ---------- 1 straight lines ---------- */
export function gradient(data, w, h) {
  const n = w * h, C = [0, 1, 2].map(() => new Float32Array(n)), t = new Float32Array(n), gx = new Float32Array(n), gy = new Float32Array(n), m = new Float32Array(n);
  for (let i = 0, k = 0; i < n; i++, k += 4) { const r = data[k], g = data[k + 1], b = data[k + 2]; C[0][i] = 0.3 * r + 0.59 * g + 0.11 * b; C[1][i] = (r - g) * 0.6; C[2][i] = ((r + g) / 2 - b) * 0.45; }
  for (const a of C) {
    for (let y = 0; y < h; y++) { const o = y * w; for (let x = 0; x < w; x++) { const l = o + (x > 0 ? x - 1 : 0), k = o + (x > 1 ? x - 2 : 0), r = o + (x < w - 1 ? x + 1 : w - 1), s = o + (x < w - 2 ? x + 2 : w - 1); t[o + x] = (a[k] + a[s] + 4 * (a[l] + a[r]) + 6 * a[o + x]) / 16; } }
    for (let y = 0; y < h; y++) { const o = y * w, l = (y > 0 ? y - 1 : 0) * w, k = (y > 1 ? y - 2 : 0) * w, r = (y < h - 1 ? y + 1 : h - 1) * w, s = (y < h - 2 ? y + 2 : h - 1) * w; for (let x = 0; x < w; x++) a[o + x] = (t[k + x] + t[s + x] + 4 * (t[l + x] + t[r + x]) + 6 * t[o + x]) / 16; }
    for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) { const p = a[i + 1 - w] - a[i - 1 + w], q = a[i + 1 + w] - a[i - 1 - w], X = (3 * (p + q) + 10 * (a[i + 1] - a[i - 1])) / 32, Y = (3 * (q - p) + 10 * (a[i + w] - a[i - w])) / 32, M = X * X + Y * Y; if (M > m[i]) { m[i] = M; gx[i] = X; gy[i] = Y; } }
  }
  const H = new Uint32Array(200); for (let i = 0; i < n; i++) { m[i] = Math.sqrt(m[i]); H[Math.min(199, m[i] * 20 | 0)]++; } let s = 0, k = 0; while (s < n * 0.4 && k < 199) s += H[k++]; return { w, h, C, gx, gy, m, low: clampi(k / 20 * 2.4, 0.8, 3) };
}
export function segments(G) {
  const { w, h, gx, gy, m, low } = G, n = w * h, S = Math.max(w, h), used = new Uint8Array(n), Q = new Int32Array(n), B = new Uint32Array(514), out = [], least = 0.018 * S; let N = 0;
  for (let i = 0; i < n; i++) if (m[i] > low) { B[512 - Math.min(511, m[i] * 6 | 0)]++; N++; } for (let i = 1; i < 514; i++) B[i] += B[i - 1]; const O = new Int32Array(N); for (let i = 0; i < n; i++) if (m[i] > low) O[B[511 - Math.min(511, m[i] * 6 | 0)]++] = i;
  const grow = (s, cos) => { let c = 1, X = gx[s] / m[s], Y = gy[s] / m[s], l = 1; Q[0] = s; used[s] = 1; for (let k = 0; k < c; k++) { const p = Q[k], x = p % w; if (x < 1 || x > w - 2 || p < w || p >= n - w) continue; for (let a = -w; a <= w; a += w) for (let b = -1; b < 2; b++) { const j = p + a + b; if (used[j] || m[j] <= low || gx[j] * X + gy[j] * Y < cos * m[j] * l) continue; used[j] = 1; Q[c++] = j; X += gx[j] / m[j]; Y += gy[j] / m[j]; l = Math.hypot(X, Y); } } return c; };
  const shape = c => { let s = 0, X = 0, Y = 0; for (let k = 0; k < c; k++) { const p = Q[k], v = m[p]; s += v; X += v * (p % w); Y += v * (p / w | 0); } X /= s; Y /= s; let a = 0, b = 0, d = 0; for (let k = 0; k < c; k++) { const p = Q[k], v = m[p], x = p % w - X, y = (p / w | 0) - Y; a += v * x * x; b += v * x * y; d += v * y * y; } const t = 0.5 * Math.atan2(2 * b, a - d), dx = Math.cos(t), dy = Math.sin(t); let l0 = 0, l1 = 0, k0 = 0, k1 = 0; for (let k = 0; k < c; k++) { const p = Q[k], x = p % w - X, y = (p / w | 0) - Y, l = x * dx + y * dy, q = y * dx - x * dy; if (l < l0) l0 = l; if (l > l1) l1 = l; if (q < k0) k0 = q; if (q > k1) k1 = q; } return { X, Y, dx, dy, l0, l1, wide: k1 - k0 + 1, len: l1 - l0, s }; };
  for (let o = 0; o < N; o++) {
    const i = O[o]; if (used[i]) continue; let c = grow(i, 0.924); if (c < 10) continue; let r = shape(c); if (r.len < least) continue;
    if (c < 0.55 * r.len * r.wide || r.wide > 9) { for (let k = 0; k < c; k++) used[Q[k]] = 0; c = grow(i, 0.978); if (c < 10) continue; r = shape(c); if (r.len < least || c < 0.35 * r.len * r.wide) continue; }
    if (r.len < 4 * r.wide) continue; const x = r.X + 0.5, y = r.Y + 0.5; out.push({ p: [(x + r.dx * r.l0 - w / 2) / S, (h / 2 - y - r.dy * r.l0) / S], r: [(x + r.dx * r.l1 - w / 2) / S, (h / 2 - y - r.dy * r.l1) / S], len: r.len / S, m: r.s / c });
  }
  return out.sort((a, b) => b.len - a.len).slice(0, 700);
}

/* ---------- 2 the three directions and the lens ---------- */
const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], un = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/* sine of the angle between a line of the picture and the way to a vanishing direction V, seen from its middle */
const off = (g, V, f) => { const x = f * V[0] + V[2] * g.mu, y = f * V[1] + V[2] * g.mv, l = Math.hypot(x, y) || 1e-9; return (g.dy * x - g.dx * y) / l; };
/* smallest direction of a sum of planes: the vector that is most at right angles to all */
function least3(A) { let v = [0.1, 1, 0.1]; const k = (A[0] + A[4] + A[8]) * 1.0001 + 1e-12; const M = [k - A[0], -A[1], -A[2], -A[3], k - A[4], -A[5], -A[6], -A[7], k - A[8]]; let P = M; for (let i = 0; i < 6; i++) { const s = Math.max(...P.map(Math.abs)); P = P.map(x => x / s); P = [0, 1, 2].flatMap(r => [0, 1, 2].map(c => P[r * 3] * P[c] + P[r * 3 + 1] * P[3 + c] + P[r * 3 + 2] * P[6 + c])); } v = [P[0] * v[0] + P[1] * v[1] + P[2] * v[2], P[3] * v[0] + P[4] * v[1] + P[5] * v[2], P[6] * v[0] + P[7] * v[1] + P[8] * v[2]]; return un(v); }
export function directions(L, f, tell) {
  for (const g of L) { g.mu = (g.p[0] + g.r[0]) / 2; g.mv = (g.p[1] + g.r[1]) / 2; const l = Math.hypot(g.r[0] - g.p[0], g.r[1] - g.p[1]) || 1e-9; g.dx = (g.r[0] - g.p[0]) / l; g.dy = (g.r[1] - g.p[1]) / l; g.s = Math.max(0.012, 0.0012 / l * 2); /* how sure its angle is */ g.k = Math.min(0.25, g.len); }
  const lens = tell ? [f, f * 0.96, f * 1.04] : [0.36, 0.42, 0.5, 0.58, 0.66, 0.74, 0.83, 0.95, 1.1].map(x => x * f / F0), out = [];
  const up = L.filter(g => Math.abs(g.dy) > 0.82).slice(0, 90); let seed = 7; const rnd = () => ((seed = Math.imul(seed, 1103515245) + 12345 & 0x7fffffff) >> 8) / 8388608;
  for (const F of lens) {
    const N = g => un(cr([g.p[0], g.p[1], -F], [g.r[0], g.r[1], -F])), nu = up.map(N), mark = V => { let s = 0; for (const g of up) { const e = off(g, V, F) / Math.max(0.03, g.s * 2); if (e * e < 1) s += g.k * (1 - e * e); } const p = Math.asin(clampi(-V[2], -1, 1)), r = Math.atan2(V[0], V[1]); return s * Math.exp(-(p * p) / 2 / 0.12 - (r * r) / 2 / 0.006) + 0.02 * Math.exp(-(p * p) / 2 / 0.12 - (r * r) / 2 / 0.006); };
    let V = [0, 1, 0], b = mark(V); for (let p = -40; p <= 30; p += 2.5) for (let r = -8; r <= 8; r += 2) { const c = Math.cos(p / 57.3), v = un([Math.sin(r / 57.3) * c, Math.cos(r / 57.3) * c, -Math.sin(p / 57.3)]), s = mark(v); if (s > b) { b = s; V = v; } }
    for (let k = 0; k < 160 && up.length > 2; k++) { const i = Math.floor(rnd() ** 1.6 * up.length), j = Math.floor(rnd() ** 1.6 * up.length); if (i === j) continue; let v = un(cr(nu[i], nu[j])); if (v[1] < 0) v = v.map(x => -x); if (v[1] < 0.75) continue; const s = mark(v); if (s > b) { b = s; V = v; } }
    for (let it = 0; it < 5; it++) { const A = new Float64Array(9); let s = 0; up.forEach((g, i) => { const e = off(g, V, F) / Math.max(0.025, g.s * 2); if (e * e > 1) return; const n = nu[i], k = g.k * g.len * (1 - e * e); s += k; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) A[r * 3 + c] += k * n[r] * n[c]; }); /* a little pull to a phone held upright */ A[0] += 1e-5; A[8] += 2e-7; if (s < 1e-6) break; let v = least3(A); if (v[1] < 0) v = v.map(x => -x); if (v[1] > 0.7) V = v; }
    /* the walls: every other line says at which angles it could run */
    const X = un(cr(V, [0, 0, 1])), Z = cr(X, V), H = new Float32Array(180); /* half degrees within a quarter turn */ let all = 0;
    for (const g of L) { const e = Math.abs(off(g, V, F)); if (e < 0.05) continue; const n = N(g), a = dt(n, X), c = dt(n, Z), hh = Math.hypot(a, c); if (hh < 0.05) continue; let t = Math.atan2(-a, c) * 57.29578; t = ((t % 90) + 90) % 90; const s = clampi(g.s / hh * 40, 0.8, 7), k = g.k / Math.sqrt(s); all += g.k; for (let i = Math.ceil((t - 2 * s) * 2); i <= (t + 2 * s) * 2; i++) { const z = (i / 2 - t) / s; H[((i % 180) + 180) % 180] += k * Math.exp(-z * z); } }
    const P = []; for (let i = 0; i < 180; i++) { let o = true; for (let j = -10; j <= 10; j++) if (H[(i + j + 180) % 180] > H[i] || H[(i + j + 180) % 180] === H[i] && j < 0) { o = false; break; } if (o && H[i] > 0) P.push(i); } P.sort((i, j) => H[j] - H[i]);
    for (const i of P.slice(0, 4)) { const t = i / 2 / 57.29578, x = X.map((v, k) => v * Math.cos(t) + Z[k] * Math.sin(t)), y = V; let z = cr(x, y), T = [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; let [yaw, p, r] = angles(T); while (yaw > Math.PI / 4) yaw -= Math.PI / 2; while (yaw < -Math.PI / 4) yaw += Math.PI / 2; const q = [Math.log(F), yaw, p, r, 0, 0, 0, 0]; out.push(settle(L, q, f, tell)); }
  }
  out.sort((a, b) => b.v - a.v); const keep = []; for (const o of out) if (!keep.some(k => Math.abs(k.q[0] - o.q[0]) < 0.07 && Math.abs(k.q[1] - o.q[1]) < 0.04 && Math.abs(k.q[2] - o.q[2]) < 0.04) && keep.filter(k => { const y = Math.abs(k.q[1] - o.q[1]); return Math.min(y, Math.PI / 2 - y) < 0.12; }).length < 2) keep.push(o); return keep.slice(0, 5);
}
/* lens and turn together, on the lines that fit; v = how much of the photo they explain */
export function rowsOf(L, q, tol) { const T = turn(q), f = Math.exp(q[0]), R = []; for (const g of L) { let b = 0, e = 9; for (let i = 0; i < 3; i++) { const s = Math.abs(off(g, [T[i], T[3 + i], T[6 + i]], f)); if (s < e) { e = s; b = i; } } const s = Math.max(tol, g.s * 2.2); if (e < s) R.push({ i: b, p: g.p, r: g.r, w: 1, e: e / s, k: g.k, g }); } return R; }
function settle(L, q, f, tell) {
  const like = [[Math.log(f), tell ? 0.035 : 0.24], null, [-0.07, 0.3], [0, 0.05]]; for (const tol of [0.05, 0.03, 0.02]) { const R = rowsOf(L, q, tol).sort((a, b) => b.k - a.k).slice(0, 110); q = fit(q, { rows: R, like, free: [0, 1, 2, 3], steps: 8 }).q; }
  const R = rowsOf(L, q, 0.02); let v = 0; const by = [0, 0, 0]; for (const r of R) by[r.i] += r.k * (1 - r.e * r.e); v = by[1] + by[0] + by[2]; const z = (q[0] - like[0][0]) / like[0][1], p = (q[3]) / 0.05; return { q, v: v * Math.exp(-(z * z + p * p) / 9), by };
}

/* ---------- 3 where lines of each direction gather ----------
   X lines are told by their angle up or down from straight ahead (al), Z lines by their angle up or down at the right (bR) or the left (bL), Y lines by their angle to the side (ga). */
const STEP = 0.2, BINS = 900, DEG = 57.29577951;
export function gather(G, q) {
  const { w, h, gx, gy, m, low } = G, S = Math.max(w, h), T = turn(q), f = Math.exp(q[0]), W2 = w >> 1, H2 = h >> 1, map = [0, 1, 2].map(() => new Uint8Array(W2 * H2)), P = { al: new Float32Array(BINS), bR: new Float32Array(BINS), bL: new Float32Array(BINS), ga: new Float32Array(BINS) }, V = [0, 1, 2].map(i => [f * T[i], f * T[3 + i], T[6 + i]]);
  for (let y = 1; y < h - 1; y++) { const v = (h / 2 - y - 0.5) / S; for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) {
    const M = m[i]; if (M <= low * 0.7) continue; const u = (x + 0.5 - w / 2) / S; let best = 0, ax = -1; for (let k = 0; k < 3; k++) { const a = V[k][0] + V[k][2] * u, b = V[k][1] + V[k][2] * v, l = Math.sqrt(a * a + b * b); if (l < 0.02) continue; let s = (gx[i] * a - gy[i] * b) / (M * l) / 0.2; s = 1 - s * s; if (s > best) { best = s; ax = k; } } if (ax < 0) continue;
    const r = best * M / (M + 7), j = (y >> 1) * W2 + (x >> 1), z = r * 15.9 | 0; if ((x >> 1) < W2 && (y >> 1) < H2 && z > map[ax][j]) map[ax][j] = z;
    const rx = T[0] * u + T[3] * v - T[6] * f, ry = T[1] * u + T[4] * v - T[7] * f, rz = T[2] * u + T[5] * v - T[8] * f; if (ax === 0) { if (rz < -0.02) P.al[(Math.atan2(ry, -rz) * DEG + 90) / STEP | 0] += r; } else if (ax === 2) P[rx > 0 ? 'bR' : 'bL'][(Math.atan2(ry, Math.abs(rx)) * DEG + 90) / STEP | 0] += r; else if (rz < 0) P.ga[(Math.atan2(rx, -rz) * DEG + 90) / STEP | 0] += r;
  } }
  /* a finger's width of tolerance */
  const wide = map.map(a => { const b = new Uint8Array(a.length); for (let y = 1; y < H2 - 1; y++) for (let x = 1, i = y * W2 + 1; x < W2 - 1; x++, i++) { let z = a[i]; for (const o of [-1, 1, -W2, W2]) if (a[i + o] > z) z = a[i + o]; for (const o of [-1 - W2, 1 - W2, W2 - 1, W2 + 1]) if (a[i + o] - 1 > z) z = a[i + o] - 1; b[i] = z; } return b; });
  return { map: wide, w: W2, h: H2, S: S / 2, P };
}
/* the strongest places of a row of numbers: [{ at in degrees, s }] */
export function peaks(p, k, lo = -89, hi = 89, gap = 3) { const a = new Float32Array(BINS); for (let i = 2; i < BINS - 2; i++) a[i] = p[i - 2] * 0.3 + p[i - 1] * 0.8 + p[i] + p[i + 1] * 0.8 + p[i + 2] * 0.3; const o = []; for (let i = Math.max(gap, (lo + 90) / STEP | 0); i < Math.min(BINS - gap, (hi + 90) / STEP); i++) { if (a[i] < 4) continue; let top = true; for (let j = 1; j <= gap; j++) if (a[i - j] > a[i] || a[i + j] >= a[i]) { top = false; break; } if (top) { const d = a[i - 1] + a[i + 1] - 2 * a[i], x = d < 0 ? (a[i - 1] - a[i + 1]) / d / 2 : 0; o.push({ at: (i + 0.5 + x) * STEP - 90, s: a[i] }); } } return o.sort((x, y) => y.s - x.s).slice(0, k); }

/* ---------- 4 all boxes that the lines allow ----------
   Every box gets points: for what lies on its edges, for lines that run as they should on the wall, floor or ceiling where they are, for colours that change where the
   planes meet, and for usual sizes. W holds the worth of each, learned from made-up photos whose truth is known (test/snap-learn.mjs). */
export const LEVEL = new Uint8Array([0, 1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4]);
export const W = [/*W*/-5.21, -6.349, 2.563, 5.569, 6.679, -12.574, 11.255, 6.042, 9.225, 7.54, -3.437, 8.385, 8.89, 9.397, 3.1, -0.036, 0.401, -0.586, -1.113, 0.004, 0.18, 0.104, -4.492, 0.444, -1.653, -9.757, -4.839, -8.436, -1.932, -0.106, 5.809, -3.066, 1.187, 2.868, 10.168, 2.834, 3.544, -1.481, 51.269, -22.537, -21.213, 7.938, -13.417, -5.085, -24.338, -81.504, -5.073, -2.138, 10.873, 2.29, 2.209, 0.239, 9.124/*W*/], W1 = [/*W1*/-3.099, -3.353, 3.15, 7.677, 7.416, -14.8, 6.526, 9.07, 16.466, 15.267, -5.929, 6.333, 9.123, 10.252, 4.255, -0.039, 0.379, -1.96, -1.777, 0.017, 0.405, 0.138, -3.209, 0.456, -1.37, -19.018, -5.447, -8.305, -1.048, -0.071/*W1*/];
export const NF = 52; const EF = 0, EC = 5, EV = 10, SG = 15, PC = 27, PD = 28, PS = 29, NX = 30, CO = 34, DE = 38, AR = 42, JU = 44, MF = 47, PU = 50;
/* everything one photo needs for judging boxes that share a lens and a turn */
export function table(G, L, q) {
  const M = gather(G, q), T = turn(q), f = Math.exp(q[0]), S = Math.max(G.w, G.h), hx = G.w / S / 2, hy = G.h / S / 2, segs = []; for (const g of L) { let b = 0, e = 9; for (let i = 0; i < 3; i++) { const s = Math.abs(off(g, [T[i], T[3 + i], T[6 + i]], f)); if (s < e) { e = s; b = i; } } if (e > Math.max(0.05, g.s * 2.5)) continue; for (const k of [0.12, 0.5, 0.88]) { const r = ray(q, g.p[0] + (g.r[0] - g.p[0]) * k, g.p[1] + (g.r[1] - g.p[1]) * k, T); segs.push([r[0], r[1], r[2], b, Math.min(0.3, g.len) / 3]); } if (segs.length > 330) break; }
  let gl = 90, gr = -90, up = -90; for (let i = -8; i <= 8; i++) for (const j of [-1, 1]) for (const [u, v] of [[hx * i / 8, hy * j], [hx * j, hy * i / 8]]) { const r = ray(q, u, v, T), g = Math.atan2(r[0], -r[2]) * DEG; gl = Math.min(gl, g); gr = Math.max(gr, g); if (r[2] < 0) up = Math.max(up, Math.atan2(r[1], -r[2]) * DEG); }
  return { G, M, q, T, f, hx, hy, segs, gl, gr, up };
}
const seen = (t, P, R, out, k, w) => { // counts what lies on a stretch; out = features, or null for points only
  const { T, f, hx, hy, M } = t, zp = -(T[6] * P[0] + T[7] * P[1] + T[8] * P[2]), zr = -(T[6] * R[0] + T[7] * R[1] + T[8] * R[2]); if (zp < 0.03 && zr < 0.03) return 0; let p = P, r = R, a = zp, b = zr; if (zp < 0.03) { const s = (0.03 - zp) / (zr - zp); p = [P[0] + (R[0] - P[0]) * s, P[1] + (R[1] - P[1]) * s, P[2] + (R[2] - P[2]) * s]; a = 0.03; } if (zr < 0.03) { const s = (0.03 - zr) / (zp - zr); r = [R[0] + (P[0] - R[0]) * s, R[1] + (P[1] - R[1]) * s, R[2] + (P[2] - R[2]) * s]; b = 0.03; }
  const x0 = f * (T[0] * p[0] + T[1] * p[1] + T[2] * p[2]) / a, y0 = f * (T[3] * p[0] + T[4] * p[1] + T[5] * p[2]) / a, x1 = f * (T[0] * r[0] + T[1] * r[1] + T[2] * r[2]) / b, y1 = f * (T[3] * r[0] + T[4] * r[1] + T[5] * r[2]) / b, dx = x1 - x0, dy = y1 - y0; let t0 = 0, t1 = 1;
  for (let i = 0; i < 4; i++) { const d = i === 0 ? -dx : i === 1 ? dx : i === 2 ? -dy : dy, s = i === 0 ? x0 + hx : i === 1 ? hx - x0 : i === 2 ? y0 + hy : hy - y0; if (d > -1e-12 && d < 1e-12) { if (s < 0) return 0; continue; } const u = s / d; if (d < 0) { if (u > t0) t0 = u; } else if (u < t1) t1 = u; } if (t0 >= t1) return 0;
  const len = Math.hypot(dx, dy) * (t1 - t0), n = Math.max(2, Math.ceil(len * M.S / 2.5)), A = M.map[k], w2 = M.w, h2 = M.h, S = M.S, X = (x0 + dx * t0 + hx) * S, Y = (hy - y0 - dy * t0) * S, sx = dx * (t1 - t0) * S / n, sy = -dy * (t1 - t0) * S / n, one = len / n; let v = 0; const base = k === 1 ? EV : w;
  for (let i = 0; i < n; i++) { const x = X + sx * (i + 0.5) | 0, y = Y + sy * (i + 0.5) | 0; if (x < 0 || y < 0 || x >= w2 || y >= h2) continue; const l = base + LEVEL[A[y * w2 + x]]; if (out) out[l] += one; else v += WW[l]; } return v * one;
};
const WW = W1;
/* one half of the room, left (s = -1) or right: the wall at x, with the parts of the front edges on this side */
function half(t, s, x, c, d, out) {
  const w = WW; let v = 0; if (x > 0) { v += seen(t, [0, -1, -d], [s * x, -1, -d], out, 0, EF) + seen(t, [0, c, -d], [s * x, c, -d], out, 0, EC) + seen(t, [s * x, -1, -d], [s * x, c, -d], out, 1, EV) + seen(t, [s * x, -1, -d], [s * x, -1, 0.3], out, 2, EF) + seen(t, [s * x, c, -d], [s * x, c, 0.3], out, 2, EC); const l = Math.log(x / 1.2); if (out) out[PS] += l * l; else v += w[PS] * l * l; }
  for (const g of t.segs) { const X = g[0] * s; if (X < 0) continue; const Y = g[1], Z = g[2]; let b = Z < 0 ? d / -Z : 1e9, r = 0, k = X > 0 ? x / X : 1e9; if (k < b) { b = k; r = 1; } k = Y < 0 ? -1 / Y : c / Y; if (k < b) r = Y < 0 ? 2 : 3; k = SG + r * 3 + g[3]; if (out) out[k] += g[4]; else v += w[k] * g[4]; } return v;
}
const size = (c, d, out) => { const a = Math.log(c / 0.86), b = Math.log(d / 2.3); if (out) { out[PC] += a * a; out[PD] += b * b; } return WW[PC] * a * a + WW[PD] * b * b; };
/* small pieces of the photo with their colour and how busy they are */
export function blocks(G) { const { w, h, C, m } = G, b = Math.max(10, Math.round(Math.max(w, h) / 64)), W2 = Math.floor(w / b), H2 = Math.floor(h / b), n = W2 * H2, c = new Float32Array(n * 4), S = Math.max(w, h); for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) { const o = (y * W2 + x) * 4; let a0 = 0, a1 = 0, a2 = 0, e = 0, k = 0; for (let j = 1; j < b; j += 2) for (let i = 1; i < b; i += 2) { const p = (y * b + j) * w + x * b + i; a0 += C[0][p]; a1 += C[1][p]; a2 += C[2][p]; e += m[p] > 6 ? 1 : m[p] / 6; k++; } c[o] = a0 / k; c[o + 1] = a1 / k; c[o + 2] = a2 / k; c[o + 3] = e / k; } const uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = ((i % W2 + 0.5) * b - w / 2) / S; uv[i * 2 + 1] = (h / 2 - ((i / W2 | 0) + 0.5) * b) / S; }
  /* 24 usual colours of this photo */ const K = 24, cen = []; for (let i = 0; i < K; i++) { const o = Math.floor((i + 0.5) * n / K) * 4; cen.push([c[o], c[o + 1], c[o + 2]]); } const id = new Uint8Array(n); for (let it = 0; it < 6; it++) { const s = cen.map(() => [0, 0, 0, 0]); for (let i = 0; i < n; i++) { let best = 1e9, k = 0; for (let j = 0; j < K; j++) { const a = c[i * 4] - cen[j][0], g = (c[i * 4 + 1] - cen[j][1]) * 2, e = (c[i * 4 + 2] - cen[j][2]) * 2, d = a * a + g * g + e * e; if (d < best) { best = d; k = j; } } id[i] = k; const z = s[k]; z[0] += c[i * 4]; z[1] += c[i * 4 + 1]; z[2] += c[i * 4 + 2]; z[3]++; } s.forEach((z, j) => { if (z[3]) cen[j] = [z[0] / z[3], z[1] / z[3], z[2] / z[3]]; }); } return { n, c, uv, id, K }; }
/* the second look, for the best boxes only: colours, busy places, lines right beside the edges */
const HB = new Float32Array(24 * 5); function second(t, B, a, b, c, d, out) {
  const { n, id, K } = B, R = t.rays, N = [0, 0, 0, 0, 0], E = [0, 0, 0, 0, 0]; HB.fill(0); for (let i = 0; i < n; i++) { const X = R[i * 3], Y = R[i * 3 + 1], Z = R[i * 3 + 2]; let q = Z < 0 ? d / -Z : 1e9, r = 0, k = X < 0 ? -a / X : b / X; if (k < q) { q = k; r = X < 0 ? 1 : 2; } k = Y < 0 ? -1 / Y : c / Y; if (k < q) r = Y < 0 ? 3 : 4; N[r]++; E[r] += B.c[i * 4 + 3]; HB[r * K + id[i]]++; }
  /* how differently two parts of the picture are coloured, 0 to 1, times the share of the smaller one */ const wall = N[0] + N[1] + N[2], js = (x, nx, y, ny) => { if (nx < 3 || ny < 3) return 0; let s = 0; for (let k = 0; k < K; k++) { const p = x(k) / nx, q = y(k) / ny, m = (p + q) / 2; if (p) s += p * Math.log(p / m); if (q) s += q * Math.log(q / m); } return s / 1.386 * Math.sqrt(Math.min(nx, ny) / n); }, h = r => k => HB[r * K + k], w = k => HB[k] + HB[K + k] + HB[2 * K + k];
  out[CO] += js(h(3), N[3], w, wall); out[CO + 1] += js(h(4), N[4], w, wall); out[CO + 2] += js(h(0), N[0], h(1), N[1]) + js(h(0), N[0], h(2), N[2]); let q = 0; for (let k = 0; k < K; k++) { let s = 0, m = 0; for (let r = 0; r < 5; r++) { s += HB[r * K + k]; m = Math.max(m, HB[r * K + k]); } q += m; } out[CO + 3] += q / n; out[DE] += E[3] / n; out[DE + 1] += E[4] / n; out[DE + 2] += (E[0] + E[1] + E[2]) / n; out[DE + 3] += N[4] ? E[4] / N[4] : 0; out[AR] += N[3] / n; out[AR + 1] += N[4] / n;
  let u = 0, z = 0; for (let k = 0; k < K; k++) { u = Math.max(u, HB[4 * K + k]); z = Math.max(z, HB[3 * K + k]); } out[PU] += N[4] ? u / N[4] : 0; out[PU + 1] += N[3] ? z / N[3] : 0;
  /* lines that run on where they should end: past the corners, into the ceiling, into the floor */ const T2 = new Float32Array(NF), past = (P, R, k) => { T2.fill(0); seen(t, P, R, T2, k, EF); const o = k === 1 ? EV : EF; return T2[o + 2] * 0.35 + T2[o + 3] * 0.7 + T2[o + 4]; }, g1 = 0.12 * d; for (const x of [-a, b]) { const e = Math.sign(x) * g1; for (const [y, i] of [[-1, 0], [c, 1]]) out[JU + i] += past([x, y, -d], [x + e, y, -d], 0) + past([x, y, -d], [x, y, -d - g1 * 1.6], 2); out[JU + 2] += past([x, c, -d], [x, c + 0.16 * (1 + c), -d], 1) + past([x, -1, -d], [x, -1 - 0.16 * (1 + c), -d], 1); }
  for (let i = 0; i < 3; i++) { const o = i * 5, L = out[o] + out[o + 1] + out[o + 2] + out[o + 3] + out[o + 4]; out[MF + i] += L > 0.02 ? (out[o + 2] * 0.35 + out[o + 3] * 0.7 + out[o + 4]) / L : 0.3; }
  /* the strongest line within a skirting's height above and below the foot, and the same at the ceiling */ const x0 = -a, x1 = b, tmp = new Float32Array(NF), row = (y, g) => { tmp.fill(0); seen(t, [x0, y, -d], [x1, y, -d], tmp, 0, g); seen(t, [x0, y, -d], [x0, y, 0.3], tmp, 2, g); seen(t, [x1, y, -d], [x1, y, 0.3], tmp, 2, g); return (tmp[g + 2] * 0.35 + tmp[g + 3] * 0.7 + tmp[g + 4]); }; let p = [0, 0, 0, 0]; for (const e of [0.035, 0.05, 0.065, 0.085]) { p[0] = Math.max(p[0], row(-1 + e, EF)); p[1] = Math.max(p[1], row(-1 - e, EF)); p[2] = Math.max(p[2], row(c - e, EC)); p[3] = Math.max(p[3], row(c + e, EC)); } for (let i = 0; i < 4; i++) out[NX + i] += p[i];
}
/* all points of one box, one by one */
export function explain(t, B, a, b, c, d) { const o = new Float32Array(NF); size(c, d, o); half(t, -1, a, c, d, o); half(t, 1, b, c, d, o); if (!t.rays) { t.rays = new Float32Array(B.n * 3); for (let i = 0; i < B.n; i++) t.rays.set(ray(t.q, B.uv[i * 2], B.uv[i * 2 + 1], t.T), i * 3); } second(t, B, a, b, c, d, o); return o; }
const tan = x => Math.tan(x / DEG), some = (L, k, eps = 0.012) => { const o = []; for (const x of L) if (x > 0.15 && x < 14 && !o.some(y => Math.abs(y / x - 1) < eps)) { o.push(x); if (o.length >= k) break; } return o; };
export function search(t, keep = 160, spy = null, held = null) {
  const { P } = t.M, FB = peaks(P.al, 14, -80, -4), CB = peaks(P.al, 9, 2, 80), F = { [-1]: peaks(P.bL, 11, -80, -4), 1: peaks(P.bR, 11, -80, -4) }, C = { [-1]: peaks(P.bL, 7, 2, 80), 1: peaks(P.bR, 7, 2, 80) }, V = { [-1]: peaks(P.ga, 14, -88, -2).map(p => ({ at: -p.at, s: p.s })), 1: peaks(P.ga, 14, 2, 88) };
  /* the wall in front: from its foot; or from its top, when foot and top of a side wall tell the height; or with a usual height */
  const D = FB.map(p => ({ d: 1 / tan(-p.at), s: p.s })); for (const s of [-1, 1]) for (const f of F[s].slice(0, 6)) { for (const c of C[s].slice(0, 3)) for (const b of CB.slice(0, 3)) D.push({ d: tan(c.at) / tan(-f.at) / tan(b.at), s: Math.min(f.s, c.s, b.s) * 0.8 }); for (const v of V[s].slice(0, 4)) D.push({ d: 1 / tan(-f.at) / tan(v.at), s: Math.min(f.s, v.s) * 0.55 }); } for (const b of CB.slice(0, 4)) D.push({ d: 0.86 / tan(b.at), s: b.s * 0.3 }); D.push({ d: 2.3, s: 0 }); const dd = held && held.d ? [held.d] : some(D.sort((a, b) => b.s - a.s).map(x => x.d), 26);
  const best = [], add = (v, a, b, c, d) => { if (best.length >= keep && v <= best[best.length - 1].v) return; let i = best.length; while (i && best[i - 1].v < v) i--; best.splice(i, 0, { v, a, b, c, d }); if (best.length > keep) best.pop(); };
  for (const d of dd) {
    const cs = CB.map(p => d * tan(p.at)); for (const s of [-1, 1]) for (const v of V[s].slice(0, 3)) for (const p of C[s].slice(0, 3)) cs.push(d * tan(v.at) * tan(p.at)); const out = d * tan(Math.min(80, Math.max(1, t.up))) * 1.03; if (out < 1.6) cs.push(Math.max(0.86, out)); const cc = held && held.c ? [held.c(d)] : some(cs.filter(c => c > 0.3 && c < 2.6), 14); if (!cc.length) cc.push(0.86);
    for (const c of cc) {
      const side = s => { if (held && held.x[s]) { const x = held.x[s](c, d); return [[x, half(t, s, x, c, d, null)]]; } const lim = s < 0 ? -t.gl : t.gr; if (lim <= 1) return [[0.25, half(t, s, 0, c, d, null)]]; const L = V[s].map(p => d * tan(p.at)).concat(F[s].map(p => 1 / tan(-p.at)), C[s].map(p => c / tan(p.at))); const o = some(L, 34, 0.008); if (lim < 84) { const x = d * tan(lim) * 1.02; if (x < 12) o.push(x); } if (!o.length) o.push(1.2); return o.map(x => [x, half(t, s, x, c, d, null)]).sort((p, q) => q[1] - p[1]).slice(0, spy ? 99 : 4); };
      const A = side(-1), B = side(1), v = size(c, d, null); if (spy) spy(d, c, A, B); for (const [a, p] of A) for (const [b, q] of B) if (a + b > 0.8) add(v + p + q, a, b, c, d);
    }
  } return best;
}

/* ---------- 5 onto the edges ----------
   Along every edge of the box that is in the picture the photo's own edge is looked for, a few dots to both sides; the whole box follows them together. */
export function pull(G, q, { rows = [], like = [], pins = [], reach = [7, 4, 3] } = {}) {
  const { w, h, gx, gy, m, low } = G, S = Math.max(w, h), hx = w / S / 2, hy = h / S / 2, held = {}; let sup = {};
  for (const r of reach) {
    const T = turn(q), pts = []; sup = {}; for (const e of edges(q, hx, hy)) {
      const l = line(q, e.id, T), len = Math.hypot(e.p[0] - e.r[0], e.p[1] - e.r[1]) * S, n = Math.min(70, Math.max(4, Math.round(len / 7))), L = []; let on = 0;
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, u = e.p[0] + (e.r[0] - e.p[0]) * t, v = e.p[1] + (e.r[1] - e.p[1]) * t, X = u * S + w / 2 - 0.5, Y = h / 2 - v * S - 0.5; let best = 0, at = 0; const A = []; for (let k = -r - 1; k <= r + 1; k++) { const x = Math.round(X + l[0] * k), y = Math.round(Y - l[1] * k); let a = 0; if (x > 0 && y > 0 && x < w - 1 && y < h - 1) { const j = y * w + x; a = Math.abs(gx[j] * l[0] - gy[j] * l[1]); if (a < 0.86 * m[j] || m[j] < low) a = 0; } A.push(a); } for (let k = -r; k <= r; k++) { const a = A[k + r + 1] * (1 - 0.5 * (k / (r + 1)) ** 2); if (a > best) { best = a; at = k; } } if (!best) continue; const a0 = A[at + r], a1 = A[at + r + 1], a2 = A[at + r + 2], d = a0 + a2 - 2 * a1; at += d < 0 ? clampi((a0 - a2) / d / 2, -0.5, 0.5) : 0; if (Math.abs(at) < 2.5) on++; L.push([u + l[0] * at / S, v + l[1] * at / S]); }
      if (L.length > 2) pts.push({ id: e.id, L, w: Math.sqrt(Math.min(1, 24 / L.length)) }); sup[e.id] = on / n; held[e.id] = 1;
    }
    const more = q => { const T = turn(q), o = []; for (const g of pts) { const l = line(q, g.id, T); for (const p of g.L) { const e = (l[0] * p[0] + l[1] * p[1] + l[2]) * S / 1.2; o.push(g.w * e / Math.sqrt(1 + e * e / 6)); } } return o; } ; const keep = like.slice(); for (let i = 4; i < 8; i++) keep[i] = [q[i], 0.4]; q = fit(q, { pins, rows, like: keep, more, steps: 8 }).q;
  } return { q, sup };
}

/* the places that the person has put right, as sizes: null when they cannot be true with this turn of the phone */
function holds(q, pins) {
  const T = turn(q), o = { x: {} }; for (const k of pins) { const r = ray(q, k.p[0], k.p[1], T), s = k.k ? k.k[0] : k.e[1] === 'L' ? -1 : 1, up = k.k ? k.k[1] : k.e[0] === 'C' ? 1 : 0, X = Math.abs(r[0]), foot = !up && !(k.e && k.e[0] === 'V'), side = k.k || k.e[1] !== 'B'; if (foot && r[1] > -0.02 || up && r[1] < 0.02 || side && r[0] * s < 0.01) return null; if ((k.k || k.e[1] === 'B' || k.e[0] === 'V') && r[2] > -0.02) return null;
    if (foot && (k.k || k.e === 'FB')) o.d = r[2] / r[1]; if (up && (k.k || k.e === 'CB')) o.c = d => clampi(-r[1] * d / r[2], 0.12, 4); if (side) o.x[s] = foot ? () => -X / r[1] : k.k || k.e[0] === 'V' ? (c, d) => -X * d / r[2] : c => X * c / r[1]; } return o;
}
/* everything after the directions: the best boxes of the best few ways to see the room */
export function boxes(G, L, D, keep = 120, more = {}) {
  const B = more.B || blocks(G), out = []; for (const h of D.slice(0, 3)) { if (h.v < D[0].v * 0.35) break; const held = more.pins && holds(h.q, more.pins); if (more.pins && !held) continue; const t = h.t || (h.t = table(G, L, h.q)), S = search(t, keep, null, held); for (const x of S) { const e = explain(t, B, x.a, x.b, x.c, x.d); let v = W[NF] * (h.v / D[0].v); for (let i = 0; i < NF; i++) v += W[i] * e[i]; out.push({ v, e, h, t, q: [h.q[0], h.q[1], h.q[2], h.q[3], Math.log(x.a), Math.log(x.b), Math.log(x.c), Math.log(x.d)] }); } } return out.sort((a, b) => b.v - a.v);
}
/* how far apart two boxes are, as the worst of their sizes */
const apart = (p, q) => Math.max(...[4, 5, 6, 7].map(i => Math.abs(p[i] - q[i]) * (i === 6 ? 0.5 : 1)), Math.abs(p[1] - q[1]) * 3);

/* ---------- the photo in hand ---------- */
let K = null; const LENS = f => [Math.log(f || F0), f ? 0.035 : 0.24];
export function look(data, w, h, f) {
  const T = [now()], tick = () => T.push(now()), G = gradient(data, w, h); tick(); const L = segments(G); tick(); const D = directions(L, f || F0, !!f); tick(); K = { G, L, D, f, B: null, w, h }; let X = []; if (D.length) { K.B = blocks(G); X = boxes(G, L, D, 120, { B: K.B }); } tick(); return { X, D, L, G, time: T.slice(1).map((x, i) => x - T[i]) };
}
const strong = (q, n = 60) => rowsOf(K.L, q, 0.02).sort((a, b) => b.k - a.k).slice(0, n).map(({ i, p, r, k }) => ({ i, p, r, w: 1, k })), snug = (q, pins = [], reach) => { const rows = strong(q), o = pull(K.G, q, { rows, like: [LENS(K.f), null, [-0.07, 0.3], [0, 0.05]], pins, reach }); return { q: o.q, sup: o.sup, rows: rows.slice(0, 40) }; };

/* ---------- doors and windows ----------
   On every wall that is in the picture: upright and level lines, and every rectangle that they make. A rectangle that stands on the floor may be a door, any other a window.
   HD and HW hold the worth of their signs (test/snap-holes.mjs). Places are in eye heights: u along the wall (X in front, Z at the sides), y from the eye. */
export const HD = [/*HD*/0.845, 1.322, 0.596, 1.358, 0.744, -0.256, -5.576, -0.727, 0.007, -0.207, -0.018, 0.268, 0.625, -4.071, 1.522, -1.416/*HD*/], HW = [/*HW*/-3.49, 1.339, -1.067, 0.202, 0.995, -1.298, -3.267, -1.069, -0.005, -0.596, 0.932, -0.357, -0.041, 0.431, 0.423, 3.285/*HW*/];
export function frames(G, L, q) {
  const M = gather(G, q), T = turn(q), f = Math.exp(q[0]), { a, b, c, d } = box(q), S = Math.max(G.w, G.h), out = [], place = { B: (u, y) => [u, y, -d], L: (u, y) => [-a, y, u], R: (u, y) => [b, y, u] };
  const dot = P => { const z = -(T[6] * P[0] + T[7] * P[1] + T[8] * P[2]); if (z < 0.05) return null; return [(f * (T[0] * P[0] + T[1] * P[1] + T[2] * P[2]) / z + G.w / S / 2) * S, (G.h / S / 2 - f * (T[3] * P[0] + T[4] * P[1] + T[5] * P[2]) / z) * S]; }, resp = (k, p) => { const x = p[0] >> 1, y = p[1] >> 1; return x < 1 || y < 1 || x >= M.w - 1 || y >= M.h - 1 ? -1 : M.map[k][y * M.w + x] / 15; };
  const lines = { B: { V: [], H: [] }, L: { V: [], H: [] }, R: { V: [], H: [] } }; for (const g of L) {
    let ax = 0, e = 9; for (let i = 0; i < 3; i++) { const s = Math.abs(off(g, [T[i], T[3 + i], T[6 + i]], f)); if (s < e) { e = s; ax = i; } } if (e > Math.max(0.05, g.s * 2.2)) continue; const w = hit(q, g.mu, g.mv, T)[0]; if (!lines[w] || ax === 0 && w !== 'B' || ax === 2 && w === 'B') continue; const p = onSide(q, w, ...g.p, T), r = onSide(q, w, ...g.r, T); if (!p || !r) continue; const k = w === 'B' ? 0 : 2; if (ax === 1) lines[w].V.push({ at: (p[k] + r[k]) / 2, len: Math.abs(p[1] - r[1]) }); else lines[w].H.push({ at: (p[1] + r[1]) / 2, len: Math.abs(p[k] - r[k]) });
  }
  const join = (A, near, n) => { const o = []; for (const x of A.sort((p, q) => q.len - p.len)) { const y = o.find(y => Math.abs(y.at - x.at) < near); if (y) y.len += x.len; else o.push({ ...x }); } return o.sort((p, q) => q.len - p.len).slice(0, n); }, ST = 0.03;
  const at = {}; for (const w of ['B', 'L', 'R']) {
    const lo = w === 'B' ? -a : -d, hi = w === 'B' ? b : 0.3, V = join(lines[w].V.filter(v => v.at > lo + 0.02 && v.at < hi - 0.02 && v.len > 0.12), 0.022, 15).sort((p, q) => p.at - q.at), H = join(lines[w].H.filter(v => v.at > -0.85 && v.at < c - 0.03 && v.len > 0.1), 0.018, 13).sort((p, q) => p.at - q.at); at[w] = [V.map(v => v.at), H.map(v => v.at)]; if (V.length < 2 || !H.length) continue;
    /* running sums along every line, so that a rectangle is weighed at once */ const run = (k, n, at) => { const s = new Float32Array(n + 1), m = new Float32Array(n + 1); for (let i = 0; i < n; i++) { const p = dot(at(i)), r = p ? resp(k, p) : -1; s[i + 1] = s[i] + Math.max(0, r); m[i + 1] = m[i] + (r >= 0 ? 1 : 0); } return { s, m, n }; }, sum = (r, i, j) => { i = clampi(Math.round(i), 0, r.n); j = clampi(Math.round(j), 0, r.n); const m = r.m[j] - r.m[i]; return [m ? (r.s[j] - r.s[i]) / m : 0, j > i ? m / (j - i) : 0]; }, ny = Math.ceil((c + 1.1) / ST), nu = Math.ceil((hi - lo) / ST), P = place[w], hx = w === 'B' ? 0 : 2;
    const RV = V.map(v => run(1, ny, i => P(v.at, -1.05 + (i + 0.5) * ST))), RH = H.map(v => run(hx, nu, i => P(lo + (i + 0.5) * ST, v.at))), RF = run(hx, nu, i => P(lo + (i + 0.5) * ST, -1)), Y = y => (y + 1.05) / ST, U = u => (u - lo) / ST;
    const tone = new Map(), look = (u, y) => { const i = Math.round(u / 0.08), j = Math.round(y / 0.08), k = i * 1000 + j; let v = tone.get(k); if (v === undefined) { const p = dot(P(i * 0.08, j * 0.08)), x = p ? Math.round(p[0]) : -1, z = p ? Math.round(p[1]) : -1; v = x < 1 || z < 1 || x >= G.w - 1 || z >= G.h - 1 ? null : [G.C[0][z * G.w + x], G.C[1][z * G.w + x], G.C[2][z * G.w + x], Math.min(1, G.m[z * G.w + x] / 6)]; tone.set(k, v); } return v; };
    const mean = (L) => { const o = [0, 0, 0, 0]; let n = 0; for (const [u, y] of L) { const v = look(u, y); if (v) { for (let i = 0; i < 4; i++) o[i] += v[i]; n++; } } return n ? o.map(v => v / n) : null; };
    for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) {
      const u0 = V[i].at, u1 = V[j].at, wd = u1 - u0; if (wd < 0.32 || wd > 2.3) continue; for (let h = 0; h < H.length; h++) { const y1 = H[h].at; if (y1 < 0.08) continue;
        for (let g = -1; g < h; g++) {
          const door = g < 0, y0 = door ? -1 : H[g].at, ht = y1 - y0; if (door ? wd < 0.4 || y1 < 0.2 || y1 > 0.75 : ht < 0.35 || y0 > 0.25 || wd < 0.3) continue; const A = sum(RV[i], Y(y0 + 0.02), Y(y1 - 0.02)), B = sum(RV[j], Y(y0 + 0.02), Y(y1 - 0.02)), t = sum(RH[h], U(u0 + 0.02), U(u1 - 0.02)), z = door ? sum(RF, U(u0 + 0.05), U(u1 - 0.05)) : sum(RH[g], U(u0 + 0.02), U(u1 - 0.02)), see = (A[1] + B[1] + t[1] + z[1]) / 4; if (see < 0.5 || Math.max(A[1], B[1]) < 0.4) continue; if (A[0] + B[0] + t[0] + (door ? 0.3 : z[0]) < 0.7) continue;
          const over = (sum(RV[i], Y(y1 + 0.05), Y(y1 + 0.2))[0] + sum(RV[j], Y(y1 + 0.05), Y(y1 + 0.2))[0]) / 2 + (door ? 0 : (sum(RV[i], Y(y0 - 0.2), Y(y0 - 0.05))[0] + sum(RV[j], Y(y0 - 0.2), Y(y0 - 0.05))[0]) / 2), out2 = (sum(RH[h], U(u0 - 0.2), U(u0 - 0.05))[0] + sum(RH[h], U(u1 + 0.05), U(u1 + 0.2))[0]) / 2, s = [1, Math.min(A[0], B[0]), Math.max(A[0], B[0]), t[0], z[0], over, out2, door ? Math.min(4, ((wd - 0.58) / 0.12) ** 2) : Math.min(4, (Math.log(wd / 0.85) / 0.4) ** 2), Math.min(4, ((y1 - (door ? 0.44 : 0.5)) / 0.1) ** 2), door ? Math.min(4, ((wd - 1.1) / 0.2) ** 2) : Math.min(4, ((y0 + 0.36) / 0.14) ** 2)]; out.push({ side: w, door, u0, u1, y0, y1, s, see, V: [i, j], pre: 2 * s[1] + s[2] + 1.5 * s[3] + s[4] * (door ? 0.2 : 1) - 0.8 * over - 0.5 * out2 - 0.15 * (s[7] + s[8]) });
        } }
    }
    /* the best of them are looked at inside */ const mine = out.filter(o => o.side === w && !o.k).sort((p, q) => q.pre - p.pre); mine.slice(110).forEach(o => { o.k = -1; }); for (const o of mine.slice(0, 110)) { o.k = 1; const I = [], R = []; for (let x = 1; x < 6; x++) for (let y = 1; y < 7; y++) I.push([o.u0 + (o.u1 - o.u0) * x / 6, o.y0 + (o.y1 - o.y0) * y / 7]); for (let x = 0; x < 6; x++) { R.push([o.u0 + (o.u1 - o.u0) * (x + 0.5) / 6, o.y1 + 0.1]); R.push([o.u0 - 0.12, o.y0 + (o.y1 - o.y0) * (x + 0.5) / 6]); R.push([o.u1 + 0.12, o.y0 + (o.y1 - o.y0) * (x + 0.5) / 6]); } const x = mean(I), y = mean(R); if (x && y) o.s.push((x[0] - y[0]) / 60, Math.abs(x[0] - y[0]) / 60, Math.min(2, Math.hypot(x[1] - y[1], x[2] - y[2]) / 15), x[3], Math.min(o.s[1], o.s[3]) * o.s[2], x[0] / 255); else o.s.push(0, 0, 0, 0.3, Math.min(o.s[1], o.s[3]) * o.s[2], 0.5); }
  }
  const F = out.filter(o => o.k > 0); F.lines = at; return F;
}
const overlap = (p, q) => { if (p.side !== q.side) return 0; const w = Math.min(p.u1, q.u1) - Math.max(p.u0, q.u0), h = Math.min(p.y1, q.y1) - Math.max(p.y0, q.y0); if (w <= 0 || h <= 0) return 0; return w * h / Math.min((p.u1 - p.u0) * (p.y1 - p.y0), (q.u1 - q.u0) * (q.y1 - q.y0)); };
export function choose(F, hd = HD, hw = HW, least = 0.3) { for (const o of F) { const w = o.door ? hd : hw; let v = 0; o.s.forEach((x, i) => { v += x * w[i]; }); o.sure = 1 / (1 + Math.exp(-v)); } const out = []; for (const o of F.sort((p, q) => q.sure - p.sure)) { if (o.sure < least || out.length > 5) break; if (out.some(p => overlap(p, o) > 0.12)) continue; out.push(o); } return out; }
/* ---------- the way in ---------- */
export const jobs = {
  /* → { q, sure 0 to 1, sup: how much of each edge the photo shows, rows, more: other rooms that it could be } or { q: null } */
  read({ data, w, h, f }) {
    const o = look(data, w, h, f), X = o.X; if (!X.length) return { q: null, time: o.time }; const t0 = now(); let all = 0, near = 0; for (const x of X) { const p = Math.exp(x.v - X[0].v); all += p; if (apart(x.q, X[0].q) < 0.07) near += p; } const more = [], seen = [X[0].q]; for (const x of X) { if (more.length > 3 || x.v < X[0].v - 9) break; if (seen.some(q => apart(q, x.q) < 0.14)) continue; seen.push(x.q); more.push(x.q); }
    K.X = X.slice(0, 2).map(x => x.q); const z = snug(X[0].q); return { ...z, sure: near / all, more, time: [...o.time, now() - t0] };
  },
  /* the photo again, after the worker was put to rest */
  take({ data, w, h, f }) { const G = gradient(data, w, h), L = segments(G), D = directions(L, f || F0, !!f); K = { G, L, D, f, B: null, w, h }; return 1; },
  /* onto the edges next to it, nothing else */
  near({ q }) { if (!K) throw new Error('empty'); return snug(q); },
  /* how much of each edge of q the photo shows, 0 to 1. q itself is not moved: this is for telling the person which corners to look at (corner-sure.js) */
  support({ q }) { if (!K) throw new Error('empty'); return pull(K.G, q, { reach: [4] }).sup; },
  /* rectangles that could be doors and windows on the walls of q */
  holes({ q }) { if (!K) throw new Error('empty'); const F = frames(K.G, K.L, q); return { list: choose(F).map(({ side, door, u0, u1, y0, y1, sure }) => ({ side, door, u0, u1, y0, y1, sure })), lines: F.lines }; },
  /* the whole room: walls, doors, windows, furniture and centimetres, out of what the nets saw (brain.js) and the lines found here. box: the walls stay as the person has put them */
  room({ box, unit, behind, known, sheet, scale, ...w }) { // scale: what the first room() said, when the walls come back as a box: moving a wall does not make the size surer
    if (!K) throw new Error('empty'); if (box && Array.isArray(box[0])) { w.boxes = w.boxes || box; box = null; } /* frames of the finder of things, not walls */ const P = { ...w, D: K.D, X: K.X, L: K.L }, O = { ...(known && { known }), ...(sheet && { sheet }), ...(box && { box, unit, behind, fixed: true }) }; let r = photo(P, O); if (!r.ok) return { ok: false, why: r.why };
    /* one photo hardly ever shows a room of more than eight corners: then furniture was taken for walls, and every corner is made dearer until the plan is one that can be read */ for (const k of [2, 4]) { if (box || r.draft.poly.length <= 8) break; const { corner, jump } = COST; COST.corner = corner * k; COST.jump = jump * k; try { const q = photo(P, O); if (q.ok && q.draft.poly.length < r.draft.poly.length) r = q; } catch (e) { console.warn('corners', e); } finally { COST.corner = corner; COST.jump = jump; } }
    /* a guess about a room that was read badly is worth less */ if (r.scale && r.scale.by === 'guess') { const err = unsure(r.scale.err, r.bad); if (err > 1.02 * r.scale.err) { r.draft = { ...rescale(r.draft, 1, err, 'guess'), scale: r.draft.scale }; r.scale = { ...r.scale, err }; if (r.view) r.view.rel = err; } }
    /* the furniture: one box for every thing the finder framed, in the room as it is now */ if (w.boxes) try { const L = things(w, r, w.boxes); r.draft.items = L; r.draft.more = L.more; r.draft.out = L.out; } catch (e) { console.warn('things', e); }
    return { ok: true, draft: r.draft, view: r.view, scale: box && scale || r.scale, q: r.q, unit: r.unit, at: r.at, bad: r.bad, close: r.close, floor: !!r.eye, shape: r.shape, part: r.part, rows: strong(r.q), tried: r.tried, corr: r.s ? r.s.corr : (w.corr || null) };
  },
  /* the same photo once more, with some places put right by hand: everything else is looked for anew */
  again({ q, pins }) {
    if (!K) throw new Error('empty'); const rows = strong(q), like = [LENS(K.f), null, [-0.07, 0.3], [0, 0.05], [q[4], 0.5], [q[5], 0.5], [q[6], 0.35], [q[7], 0.5]], first = fit(q, { pins, rows, like, steps: 20 }).q, H = [{ q: first, v: K.D[0] ? K.D[0].v : 1 }, ...K.D.filter(h => Math.abs(h.q[1] - first[1]) < 0.3 && Math.abs(h.q[1] - first[1]) + Math.abs(h.q[2] - first[2]) > 0.01)], X = boxes(K.G, K.L, H, 60, { B: K.B || (K.B = blocks(K.G)), pins }); if (!X.length) return { q: first, sup: {}, rows: strong(first, 40), sure: 0 };
    let all = 0, near = 0; for (const x of X) { const p = Math.exp(x.v - X[0].v); all += p; if (apart(x.q, X[0].q) < 0.07) near += p; } const b = X[0].q, z = fit(b, { pins, rows: strong(b), like: [LENS(K.f), null, [-0.07, 0.3], [0, 0.05], [b[4], 0.3], [b[5], 0.3], [b[6], 0.2], [b[7], 0.3]], steps: 20 }).q; return { ...snug(z, pins, [4, 3]), sure: near / all };
  }
};
export const answer = (name, args) => jobs[name](args);
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { self.onmessage = e => { const { id, name, args } = e.data; try { self.postMessage({ id, out: answer(name, args) }); } catch (x) { self.postMessage({ id, error: String(x && x.message || x) }); } }; self.postMessage({ up: true }); }
