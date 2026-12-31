// The walls of one photo.
//   solve(p, K) → { ok, R, f, h, H, roof, floor, walls, poly, err, dep, corr, cost, … } or { ok: false, why }
//     p: as photo() in scan-photo.js takes it. K: { up, uperr, eye, eyeerr }, what the phone knows (each may be missing)
//     R: room from camera (scan-geo.js); the lens stands at 0, 0, h; all lengths in cm as good as the witnesses say them
//     walls: round the room clockwise, { nx, ny, d, n: how many witnesses, made: not in the picture, open: [[bearing, bearing] …] }; poly[i]: where wall i begins
//     dep: the distances of the net with its bending taken out, cm straight ahead
// How: 1 which way is up and how the walls run (lines of the picture, the phone, the depth), 2 upright planes that could be walls, from everything that speaks for one,
// 3 the cheapest row of planes from left to right through the picture, 4 all numbers together so that floor, walls, edges and lines agree; and 3 and 4 once more.
import { edges, atlas, turn, solve as linear, inverse, corners, indoors, FLOOR, CEIL, TALL } from './scan-geo.js';

const RAD = Math.PI / 180, BIN = 0.8 * RAD;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return a < 0 ? a + Math.PI : a - Math.PI; };
const med = L => { const a = Float64Array.from(L).sort(); return a.length ? a[a.length >> 1] : NaN; }, part = (L, q) => { const a = Float64Array.from(L).sort(); return a.length ? a[Math.min(a.length - 1, q * a.length | 0)] : NaN; };

/* ---------- what the names mean for the walls ----------
   w: lies in the wall (wall, door, picture, board). g: lies in it or just before it (window, curtain, blind). t: tall things that stand before it.
   o: furniture, which can only stand before a wall. x: says nothing (sky, trees, mirrors, lamps, people) */
const KIND = new Array(256).fill('o');
for (const i of [0, 14, 22, 43, 100, 144]) KIND[i] = 'w';
for (const i of [8, 18, 63]) KIND[i] = 'g';
for (const i of [1, 2, 4, 9, 12, 16, 17, 21, 25, 26, 27, 32, 34, 36, 48, 60, 66, 68, 72, 82, 85, 86, 87, 134, 139, 147, 148, 58]) KIND[i] = 'x';
for (let i = 0; i < 256; i++) { if (FLOOR[i]) KIND[i] = 'f'; else if (CEIL[i]) KIND[i] = 'c'; else if (TALL[i]) KIND[i] = 't'; }

/** the names with every mirror made whole: the room that one sees in a mirror (walls, a bed, a screen, a ceiling) is not behind that wall. A mirror is a frame of the finder of things
    (p.boxes or p.box, class 80 of Objects365) that it is sure of, or half sure of when the names say mirror somewhere inside too; without the finder only the dots named mirror count */
const MIRROR = 27, FRAME = 80;
export function silver(p) {
  const M = []; for (const b of p.boxes || p.box || []) { let s = 0, top = 0; for (let i = 4; i < b.length; i += 2) { if (b[i] === FRAME) s = b[i + 1]; top = Math.max(top, b[i + 1]); } if (s < 0.3 || s < top) continue;
    const x0 = Math.max(0, Math.round(b[0] * p.W)), x1 = Math.min(p.W, Math.round(b[2] * p.W)), y0 = Math.max(0, Math.round(b[1] * p.H)), y1 = Math.min(p.H, Math.round(b[3] * p.H)); let n = 0, all = 0; for (let y = y0; y < y1; y += 2) for (let x = x0; x < x1; x += 2) { all++; if (p.lab[y * p.W + x] === MIRROR) n++; } if (all && (s > 0.55 || n > 0.08 * all)) M.push([x0, y0, x1, y1]); }
  if (!M.length) return p.lab; const lab = Uint8Array.from(p.lab); for (const [x0, y0, x1, y1] of M) for (let y = y0; y < y1; y++) lab.fill(MIRROR, y * p.W + x0, y * p.W + x1); return lab;
}

/* what the net is wrong about in every picture of a kind: ln(true / net) = c0 + c1 ln(z / 2.5 m) + c2 (u − ½) + c3 (v − ½). Middle and spread, measured on rooms with true depth (lab/walls-learn.mjs) */
export const USUAL = { c: [-0.03, 0.13, 0, 0], s: [0.14, 0.16, 0.08, 0.11] };
/* the same for the large net of the second look (big.js), and how far a single dot, a whole wall lie off with each of the two. Learnt on 92 rooms with true distances (lab/learn9.mjs), judged on others */
const QUICK = { c: USUAL.c, s: USUAL.s, dot: 0.04, wall: 0.055, cost: 0.055 }, EXACT = { c: [0.04, 0.06, 0.01, 0], s: [0.06, 0.09, 0.045, 0.05], dot: 0.03, wall: 0.035, cost: 0.045 };
const trustIn = q => { USUAL.c = q.c; USUAL.s = q.s; TRUST.dot = q.dot; TRUST.wall = q.wall; COST.dot = q.cost; };
const phi = q => [1, q.k, q.u - 0.5, q.v - 0.5];

/** the dots of the net: { a: ray (right, up, 1), z: cm, k: ln(z / 250), n: the way the surface looks (towards the lens), l: name, t: kind, u, v } */
export function dots(p, fx, fy) {
  const st = Math.max(2, Math.round(Math.max(p.dw, p.dh) / 84)), s = st + 1, L = [], { dw, dh, dep, lab, W, H } = p;
  const at = (x, y) => { const z = dep[y * dw + x] * 100; return [((x + 0.5) / dw - 0.5) / fx * z, (0.5 - (y + 0.5) / dh) / fy * z, z]; };
  for (let y = s; y < dh - s; y += st) for (let x = s; x < dw - s; x += st) {
    const a = at(x, y); if (!(a[2] > 20)) continue;
    const b = at(x + s, y), c = at(x - s, y), d = at(x, y - s), e = at(x, y + s);
    if (Math.max(Math.abs(b[2] - a[2]), Math.abs(c[2] - a[2]), Math.abs(d[2] - a[2]), Math.abs(e[2] - a[2])) > 0.12 * a[2]) continue; // the smeared rim of a thing
    const u = [b[0] - c[0], b[1] - c[1], b[2] - c[2]], v = [d[0] - e[0], d[1] - e[1], d[2] - e[2]]; let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const g = Math.hypot(n[0], n[1], n[2]); if (!(g > 0)) continue; const f = (n[0] * a[0] + n[1] * a[1] + n[2] * a[2] > 0 ? -1 : 1) / g; n = [n[0] * f, n[1] * f, n[2] * f];
    const U = (x + 0.5) / dw, V = (y + 0.5) / dh, l = lab[Math.min(H - 1, V * H | 0) * W + Math.min(W - 1, U * W | 0)];
    L.push({ a: [a[0] / a[2], a[1] / a[2], 1], z: a[2], k: Math.log(a[2] / 250), n, l, t: KIND[l], u: U, v: V });
  }
  return L;
}
const by = (R, a) => [R[0] * a[0] + R[1] * a[1] + R[2] * a[2], R[3] * a[0] + R[4] * a[1] + R[5] * a[2], R[6] * a[0] + R[7] * a[1] + R[8] * a[2]];
const mul = (A, B) => [0, 3, 6].flatMap(r => [0, 1, 2].map(c => A[r] * B[c] + A[r + 1] * B[3 + c] + A[r + 2] * B[6 + c]));
/** a small turn of the room's axes: a round x, b round y, c round z */
const nudge = (R, a, b, c) => { const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c); return mul([cc, -sc, 0, sc, cc, 0, 0, 0, 1], mul([cb, 0, sb, 0, 1, 0, -sb, 0, cb], mul([1, 0, 0, 0, ca, -sa, 0, sa, ca], R))); };

/* ---------- 1 up and along ---------- */
/** sine of the angle between a line of the photo and the way to where the lines along room axis i meet */
function slant(g, R, i, f) { const r = R[i * 3], u = R[i * 3 + 1], a = R[i * 3 + 2], x = f * r - a * g.mu, y = f * u - a * g.mv, l = Math.hypot(x, y) || 1e-9; return (g.dy * x - g.dx * y) / l; }
function strokes(L) { return (L || []).filter(g => g.len > 0.03).slice(0, 260).map(g => { const l = Math.hypot(g.r[0] - g.p[0], g.r[1] - g.p[1]) || 1e-9; return { p: g.p, r: g.r, mu: (g.p[0] + g.r[0]) / 2, mv: (g.p[1] + g.r[1]) / 2, dx: (g.r[0] - g.p[0]) / l, dy: (g.r[1] - g.p[1]) / l, len: l, s: Math.max(0.008, 0.0018 / l) }; }); }
/** how much of the lines runs along the axes, 0 … 1 */
function drawn(S, R, f) { let s = 0, w = 0; for (const g of S) { let e = 9; for (let i = 0; i < 3; i++) e = Math.min(e, Math.abs(slant(g, R, i, f)) / Math.max(0.02, g.s * 2)); const k = Math.min(0.25, g.len); w += k; if (e < 1) s += k * (1 - e * e); } return w ? s / w : 0; }
/** how well the surfaces of the depth stand along the axes, 0 … 1 */
function stands(A, R) { let s = 0, k = 0; for (const q of A) { const fl = q.t === 'f' || q.t === 'c'; if (!fl && q.t !== 'w') continue; const m = by(R, q.n), c = fl ? Math.abs(m[2]) : Math.max(Math.abs(m[0]), Math.abs(m[1])), a = Math.acos(clamp(c, 0, 1)) / RAD; s += Math.exp(-0.5 * (a / 8) ** 2); k++; } return k ? s / k : 0; }
const upOf = R => [R[6], R[7], R[8]], angle = (a, b) => Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
/** the axes with this up; ahead stays ahead */
function upright(up) { const pitch = Math.asin(clamp(-up[2], -1, 1)), roll = Math.atan2(up[0], up[1]); let best = null, b = -2; for (const p of [pitch, -pitch]) for (const r of [roll, -roll]) { const R = turn(0, p, r), c = by(R, up)[2]; if (c > b) { b = c; best = R; } } return best; }
const about = (R, y) => { const c = Math.cos(y), s = Math.sin(y); return mul([c, -s, 0, s, c, 0, 0, 0, 1], R); };
/** turn (and lens, when the photo does not tell it) onto the lines that fit; the phone's own up holds against them */
function tune(S, R, f, K, tell) {
  for (const tol of [0.06, 0.035, 0.02]) {
    const use = []; for (const g of S) { let b = -1, e = 9; for (let i = 0; i < 3; i++) { const s = Math.abs(slant(g, R, i, f)); if (s < e) { e = s; b = i; } } if (e < Math.max(tol, g.s * 2.5)) use.push([g, b]); }
    const R0 = R, f0 = f, L0 = Math.log(K.lens || f), res = x => { const Q = nudge(R0, x[0], x[1], x[2]), F = f0 * Math.exp(x[3]), o = []; for (const [g, i] of use) { const e = slant(g, Q, i, F) / g.s; o.push(e / Math.sqrt(1 + e * e / 6)); }
      if (K.up) { const a = by(Q, K.up), s = (K.uperr || 1) * RAD; o.push(a[0] / s, a[1] / s); } else o.push(Math.asin(clamp(Q[8], -1, 1)) / 0.35, Math.atan2(Q[6], Q[7]) / 0.05);
      o.push((Math.log(F) - L0) / (tell ? K.ferr || 0.02 : 0.2)); o.push(x[2] / 0.2); return o; };
    const x = least(res, [0, 0, 0, 0], 5); R = nudge(R0, x[0], x[1], x[2]); f = f0 * Math.exp(x[3]);
  }
  return { R, f };
}
/** smallest squares, small steps (Levenberg, Marquardt). want: give back the matrix too */
function least(res, x, steps, h = 1e-5, want) {
  let r = res(x), E = 0; for (const v of r) E += v * v; let mu = 1e-3, N = null; const n = x.length;
  for (let it = 0; it < steps; it++) {
    const J = x.map((_, j) => { const y = x.slice(), d = h; y[j] += d; const s = res(y); for (let i = 0; i < s.length; i++) s[i] = (s[i] - r[i]) / d; return s; });
    N = J.map((a, i) => J.map((b, j) => { if (j < i) return 0; let s = 0; for (let k = 0; k < r.length; k++) s += a[k] * b[k]; return s; })); for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) N[i][j] = N[j][i]; const g = J.map(a => { let s = 0; for (let k = 0; k < r.length; k++) s -= a[k] * r[k]; return s; });
    let done = true; for (let k = 0; k < 7; k++) { const d = linear(N.map((w, i) => w.map((v, j) => i === j ? v * (1 + mu) + 1e-12 : v)), g); if (!d) { mu *= 10; continue; } const y = x.map((v, i) => v + d[i]), s = res(y); let e = 0; for (const v of s) e += v * v; if (e < E) { done = E - e < 1e-4 * E; x = y; r = s; E = e; mu = Math.max(1e-7, mu / 6); break; } mu *= 6; }
    if (done) break;
  }
  if (want) { want.N = N; want.E = E; } return x;
}
/** the ways the phone may have been held: { R, f, v } the best first */
function aims(p, A, S, K) {
  const tell = !!p.f && !(p.ferr >= 0.05), C = [], f0 = p.f || 0.76, add = (R, f, own) => { // fold: the wall in front looks at the lens as squarely as it can
    let y = Math.atan2(R[2], R[5]); const k = Math.round(y / (Math.PI / 2)); if (k) R = about(R, k * Math.PI / 2); const t = tune(S, R, f, K, tell); C.push({ ...t, own }); };
  const near = (K.uperr || 1) * 3.5 * RAD + 2 * RAD;
  for (const d of (p.D || []).slice(0, 5)) { const R = K.fromBox(d.q); if (K.up && angle(upOf(R), K.up) > near) continue; add(R, tell ? p.f : Math.exp(d.q[0])); }
  // up from the phone, or from the floor of the depth; then the two or three likeliest ways round
  let up = K.up; if (!up) { const F = A.filter(q => q.t === 'f').map(q => q.n), T = A.filter(q => q.t === 'c').map(q => q.n.map(v => -v)), V = F.length > 20 ? F : T.length > 20 ? T : null; if (V) { const m = [0, 1, 2].map(i => med(V.map(n => n[i]))), k = Math.hypot(...m); up = m.map(v => v / k); } else up = C.length ? upOf(C[0].R) : [0, Math.cos(8 * RAD), -Math.sin(8 * RAD)]; }
  const R0 = upright(up), V = []; for (let d = -45; d < 45; d += 1.5) { const R = about(R0, d * RAD); V.push({ d, R, v: stands(A, R) + 0.8 * drawn(S, R, f0) }); }
  const top = V.filter((q, i) => { const at = k => V[(i + k + 60) % 60].v; return q.v >= at(1) && q.v > at(-1); }).sort((a, b) => b.v - a.v).slice(0, 2); for (const q of top) add(q.R, f0, true);
  for (const c of C) { c.g = stands(A, c.R); c.l = drawn(S, c.R, c.f); c.v = c.g + 0.8 * c.l - (K.up ? 0.5 * (angle(upOf(c.R), K.up) / ((K.uperr || 1) * RAD) / 3) ** 2 : 0) - (tell ? 0 : 0.07 * (Math.log(c.f / 0.76) / 0.17) ** 2); } C.sort((a, b) => b.v - a.v);
  const out = []; for (const c of C) if (!out.some(o => { const T = mul(c.R, [o.R[0], o.R[3], o.R[6], o.R[1], o.R[4], o.R[7], o.R[2], o.R[5], o.R[8]]); return Math.acos(clamp((T[0] + T[4] + T[8] - 1) / 2, -1, 1)) < 1.2 * RAD && Math.abs(Math.log(c.f / o.f)) < 0.04; })) out.push(c);
  return out.filter(c => c.v > out[0].v - 0.3).slice(0, tell ? 3 : 4);
}

/* ---------- the state of one try: turn, lens, heights, bending ---------- */
function start(p, A, a, K) {
  const M = { R: a.R, f: a.f, h: K.eye || 142, H: 0, c: USUAL.c.slice() }; place(A, M);
  // the floor under the lens says how long a centimetre of the net is, when the phone knows how high it is; without it both give way
  const F = A.filter(q => q.t === 'f' && Math.abs(q.m[2]) > 0.75 && q.d[2] < -0.05); M.floor = F.length > 24 ? F.length : 0; if (M.floor) { const e = med(F.map(q => Math.log(M.h / -q.d[2] / q.y))), sh = K.eye ? 0.02 : 0.13, sc = USUAL.s[0], t = e * sc * sc / (sc * sc + sh * sh); M.c[0] += t; M.h *= Math.exp(t - e); place(A, M); }
  return M;
}
/** how high the ceiling is: its own dots say it, and the plain wall right under its edge says it too; what most of both agree with is taken */
function ceiling(A, E, M) {
  const T = A.filter(q => q.t === 'c' && q.d[2] > 0.05).map(q => ({ z: q.d[2] * q.y, flat: Math.abs(q.m[2]) > 0.75 })), W = A.filter(q => q.t === 'w' && Math.abs(q.m[2]) < 0.5), L = [], flat = T.filter(q => q.flat).map(q => q.z);
  for (const e of E) { if (!e.up || e.sort !== 0 || e.w < 0.3) continue; const r = []; for (const q of W) if (Math.abs(q.b - e.az) < 1.2 * RAD) { const el = Math.atan2(q.d[2], q.hr); if (el < e.el - 0.6 * RAD && el > e.el - 9 * RAD) r.push(q.y * q.hr); } if (r.length > 2) L.push(med(r) * Math.tan(e.el)); }
  M.roof = 0; M.H = 0; if (flat.length < 20 && L.length < 6) return; const near = (S, z) => S.length ? S.filter(v => Math.abs(Math.log(v / z)) < 0.07).length / S.length : 0, all = T.map(q => q.z).filter(z => z > 5); let b = 0;
  for (const z of [med(flat), med(L), part(L, 0.25), part(L, 0.75), med(all)]) { if (!(z > 25 && z < 600)) continue; const s = near(L, z) * Math.min(1, L.length / 12) + near(all, z) * Math.min(1, T.length / 60) * 0.8 - 0.25 * Math.abs(Math.log((M.h + z) / 262)); if (s > b) { b = s; M.H = M.h + z; } } if (b > 0.12) M.roof = Math.max(flat.length, L.length); else M.H = 0;
}
/** every dot in the room: d: its direction (1 straight ahead), y: cm straight ahead after the bending is out, x: place, m: the way it looks */
function place(A, M) { const { R, c } = M; for (const q of A) { q.d = by(R, q.a); q.m = by(R, q.n); q.y = q.z * Math.exp(c[0] + c[1] * q.k + c[2] * (q.u - 0.5) + c[3] * (q.v - 0.5)); q.x = [q.d[0] * q.y, q.d[1] * q.y, q.d[2] * q.y + M.h]; q.b = Math.atan2(q.d[0], q.d[1]); q.hr = Math.hypot(q.d[0], q.d[1]); } }

/** What stands before the wall, whatever the names call it: a tree, a pile of boxes, a screen. A wall is as far away at the foot as at the top, so where plain wall is seen higher up, all that is clearly
    nearer below it is a thing. Such dots only say "the wall is behind me", and the edge of the floor at their foot is not the foot of the wall. → for every bearing how far the wall above things is */
export const BEFORE = { near: 0.87, cm: 10, bin: 1.5 * RAD, least: 3, on: 1 };
export function things(A, M) {
  const N = new Map(), far = new Map(); for (const q of A) { q.t = KIND[q.l]; if ((q.t === 'w' || q.t === 'g') && Math.abs(q.m[2]) < 0.6 && q.hr > 0.2) { const j = Math.round(q.b / BEFORE.bin); (N.get(j) || N.set(j, []).get(j)).push(q); } } if (!BEFORE.on) return far;
  const over = new Map(); for (const [j, L] of N) { L.sort((a, b) => b.x[2] - a.x[2]); const k = Math.max(BEFORE.least, Math.ceil(0.3 * L.length)); if (L.length < BEFORE.least) continue; const T = L.slice(0, k), r = med(T.map(q => q.y * q.hr)), z = T[T.length - 1].x[2]; over.set(j, { r, z }); }
  for (const [j, L] of N) { // the wall over the things: the bearing itself, or the bearings beside it when they agree
    const S = [-2, -1, 0, 1, 2].map(i => over.get(j + i)).filter(Boolean); if (S.length < 2) continue; const r = med(S.map(s => s.r)), lim = r * BEFORE.near - BEFORE.cm, own = over.get(j); let n = 0;
    for (const q of L) if (q.y * q.hr < lim && (!own || q.x[2] < own.z || own.r > lim)) { q.t = 'o'; n++; } if (n > 1) far.set(j, lim); }
  return far;
}
/** the edges at the foot of such things are edges of things */
function feet(E, far, M) { if (far.size) for (const e of E) { if (e.up || e.sort !== 0) continue; const j = Math.round(e.az / BEFORE.bin), lim = Math.max(far.get(j) || 0, far.get(j - 1) || 0, far.get(j + 1) || 0); if (lim && M.h / Math.tan(-e.el) < lim) { e.sort = 1; e.w *= 0.5; } } }

/* ---------- 2 planes that could be walls ---------- { nx, ny, d, q: 0 right 1 ahead 2 left 3 behind, −1 slanting, s: how much speaks for it } */
function planes(A, E, M) {
  const C = [], add = (nx, ny, q, d, s, why) => { if (!(d > 25 && d < 1400)) return; const o = C.find(c => c.nx * nx + c.ny * ny > 0.995 && Math.abs(Math.log(c.d / d)) < 0.022); if (o) { o.s += s; return; } C.push({ nx, ny, q, d, s, why }); };
  /** heaps in a row of [distance, weight] */
  const heaps = (L, wide, k, least) => { if (L.length < 3) return []; const N = 330, h = new Float64Array(N), at = d => Math.log(d / 25) / 0.0125; for (const [d, w] of L) { if (!(d > 26)) continue; const i0 = at(d), s = wide / 0.0125; for (let i = Math.max(0, Math.ceil(i0 - 2.5 * s)); i <= Math.min(N - 1, i0 + 2.5 * s); i++) h[i] += w * Math.exp(-0.5 * ((i - i0) / s) ** 2); } const o = []; for (let i = 1; i < N - 1; i++) if (h[i] >= h[i - 1] && h[i] > h[i + 1] && h[i] > least) { const a = h[i - 1], b = h[i], c = h[i + 1], x = (a - c) / (2 * (a - 2 * b + c) || 1); o.push({ d: 25 * Math.exp((i + clamp(x, -0.5, 0.5)) * 0.0125), s: h[i] }); } return o.sort((a, b) => b.s - a.s).slice(0, k); };
  const W = A.filter(q => q.t === 'w' && Math.abs(q.m[2]) < 0.55), G = A.filter(q => q.t === 'g' && Math.abs(q.m[2]) < 0.55), T = A.filter(q => q.t === 't' && Math.abs(q.m[2]) < 0.4), all = A.length, spots = [0, 1].map(up => E.filter(e => e.up === up && e.sort === 0 && e.w > 0.25 && (!up || M.roof)).map(e => { const r = (up ? M.H - M.h : M.h) / Math.tan(Math.abs(e.el)); return { x: r * Math.sin(e.az), y: r * Math.cos(e.az), az: e.az, w: e.w, r }; }).filter(e => e.r < 1300));
  const axis = (nx, ny, q, many) => {
    const on = (L, c) => L.filter(a => -(a.m[0] * nx + a.m[1] * ny) > c * Math.hypot(a.m[0], a.m[1])).map(a => [a.x[0] * nx + a.x[1] * ny, 1]);
    for (const h of heaps(on(W, 0.86), 0.028, many, 0.004 * all)) add(nx, ny, q, h.d, h.s / all * 100, 'dots');
    for (const h of heaps(on(G, 0.8), 0.04, 2, 0.01 * all)) { add(nx, ny, q, h.d, h.s / all * 40, 'glass'); add(nx, ny, q, h.d + 12, h.s / all * 40, 'cloth'); }
    for (const h of heaps(on(T, 0.86), 0.035, 3, 0.012 * all)) { add(nx, ny, q, h.d + 58, h.s / all * 15, 'behind'); add(nx, ny, q, h.d + 30, h.s / all * 10, 'behind'); }
    for (const L of spots) { const P = []; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[Math.min(L.length - 1, i + 3)], c = L[Math.max(0, i - 3)]; if (Math.abs(b.az - c.az) > 9 * RAD) continue; const dx = b.x - c.x, dy = b.y - c.y, l = Math.hypot(dx, dy); if (l > 3 && Math.abs(dx * nx + dy * ny) / l < 0.4) P.push([a.x * nx + a.y * ny, a.w]); } for (const h of heaps(P, 0.025, many, 2)) add(nx, ny, q, h.d, h.s * 0.5, 'edge'); }
  };
  for (let q = 0; q < 4; q++) axis([1, 0, -1, 0][q], [0, 1, 0, -1][q], q, 7);
  // a slanting wall: many dots that look the same way, clearly off the two directions
  const h = new Float64Array(72); for (const a of W) { const t = Math.atan2(-a.m[0], -a.m[1]); let off = Math.abs(wrap(t * 4)) / 4; if (off > 17 * RAD) h[((Math.round(t / (5 * RAD)) % 72) + 72) % 72]++; }
  const S = []; for (let i = 0; i < 72; i++) { const v = h[i] + h[(i + 1) % 72] + h[(i + 71) % 72]; if (v > SLANT.part * all && h[i] >= h[(i + 1) % 72] && h[i] > h[(i + 71) % 72]) S.push([v, i]); } S.sort((a, b) => b[0] - a[0]);
  for (const [, i] of S.slice(0, 2)) { const c = Math.sin(i * 5 * RAD), s = Math.cos(i * 5 * RAD), L = W.filter(a => -(a.m[0] * c + a.m[1] * s) > 0.97 * Math.hypot(a.m[0], a.m[1])), x = L.reduce((v, a) => v - a.m[0], 0), y = L.reduce((v, a) => v - a.m[1], 0), k = Math.hypot(x, y) || 1, z = L.map(a => a.x[2]); if (part(z, 0.9) - part(z, 0.1) < SLANT.tall || part(z, 0.95) < Math.min(SLANT.top, part(W.map(a => a.x[2]), 0.95) - 25)) continue; axis(x / k, y / k, -1, 2); }
  C.sort((a, b) => b.s - a.s); return C.slice(0, 44);
}

/* ---------- 3 the row of walls through the picture ----------
   Every bearing sees one wall, closed or through an opening in it. What it costs: dots of plain wall that are not on it, furniture and floor behind it, edges in another place. */
export const SLANT = { part: 0.07, tall: 90, top: 200, more: 2 };
const rho = e => { e *= e; return e / (1 + e / 5); };
export const COST = { dot: 0.055, edge: 0.8 * RAD, top: 1.1 * RAD, corner: 3.2, jump: 7.5, open: 2.2, gap: 0.35 };
function row(A, E, M, C) {
  let lo = 9, hi = -9; for (const q of A) { if (Math.abs(q.d[2]) > 2.2 * q.hr) continue; if (q.b < lo) lo = q.b; if (q.b > hi) hi = q.b; } const N = Math.max(4, Math.min(170, Math.ceil((hi - lo) / BIN))), n = C.length, B = Array.from({ length: N }, () => ({ w: [], g: [], o: [], t: [], f: [], c: [], e: [[], []] })), idx = b => (b - lo) / BIN | 0;
  for (const q of A) { const i = idx(q.b); if (i < 0 || i >= N || q.t === 'x') continue; B[i][q.t].push(q); if (q.t === 't') B[i].o.push(q); } for (const e of E) { const i = idx(e.az); if (i >= 0 && i < N && e.w > 0) B[i].e[e.up].push(e); }
  const shut = new Float64Array(N * n), open = new Float64Array(N * n), on = new Float32Array(N * n), hold = new Float32Array(N * n), hs = M.h, up = M.roof ? M.H - hs : 0;
  for (let i = 0; i < N; i++) {
    const b = B[i], a = lo + (i + 0.5) * BIN, sx = Math.sin(a), sy = Math.cos(a), wW = 2.2 * Math.min(1, b.w.length / 6), wG = 0.6 * Math.min(1, b.g.length / 8), wO = Math.min(1, b.o.length / 6);
    // how far the floor (and the ceiling) goes on at this bearing: by its place in the picture, no depth needed
    const F = b.f.filter(q => q.d[2] < -0.02).map(q => hs / -q.d[2] * q.hr), far = F.length > 2 ? part(F, 0.93) : 0, T = up ? b.c.filter(q => q.d[2] > 0.02).map(q => up / q.d[2] * q.hr) : [], farT = T.length > 2 ? part(T, 0.93) : 0;
    const tall = !b.w.length && b.t.length > 3 ? med(b.t.map(q => q.y * q.hr)) : 0;
    for (let j = 0; j < n; j++) {
      const P = C[j], co = P.nx * sx + P.ny * sy, k = i * n + j; if (co < 0.06) { shut[k] = open[k] = 50; continue; } const r = P.d / co; if (r > 1500) { shut[k] = open[k] = 30; continue; }
      let v = 0, high = 0, nh = 0, past = 0, fit = 0; const bias = P.b || 0;
      if (b.w.length) { let s = 0; for (const q of b.w) { const e = (Math.log(P.d / (P.nx * q.d[0] + P.ny * q.d[1]) / q.y) - bias) / COST.dot; let c = e === e ? rho(e) : 5; if (e > 1.5 && q.l === 14 && -(q.m[0] * P.nx + q.m[1] * P.ny) < 0.85) c = 0.25; /* a door that stands open */ s += c; if (Math.abs(e) < 2) fit++; const z = q.x[2]; if (z > 190) { high += c; nh++; } else if (e < -2.2) past++; } v += wW * s / b.w.length; }
      if (b.g.length) { let s = 0; for (const q of b.g) { const e = Math.log(P.d / (P.nx * q.d[0] + P.ny * q.d[1]) / q.y) / 0.08; s += e === e ? Math.min(2.5, rho(e)) : 2.5; } v += wG * s / b.g.length; }
      let back = 0; if (b.o.length) { for (const q of b.o) if (q.y * q.hr > r * 1.07 + 10) back++; back /= b.o.length; v += 4 * wO * Math.min(1, back * 2.2); }
      const run = far > r ? Math.min(4, ((far / r - 1) / 0.07) ** 2) : 0, runT = farT > r ? Math.min(3, ((farT / r - 1) / 0.09) ** 2) : 0; v += run + runT;
      for (const e of b.e[0]) { if (e.sort === 0) v += 1.5 * e.w * rho((Math.atan(hs / r) + e.el) / COST.edge); } if (up) for (const e of b.e[1]) if (e.sort === 0) v += 1.1 * e.w * rho((Math.atan(up / r) - e.el) / COST.top);
      if (tall) v += 0.25 * rho((r - tall - 50 / Math.max(0.4, co)) / 35);
      v += 0.03 * Math.min(8, r / 200) + (P.q < 0 ? 0.12 : 0); shut[k] = v;
      // through an opening: something is seen beyond it, nothing of the plain wall stands before it; above it the wall goes on. A ceiling that goes on too means: no opening, the room is longer
      const seen = b.w.length + b.o.length + b.f.length, beyond = past + back * b.o.length + F.filter(x => x > r * 1.1 + 8).length; let near = 0; for (const q of b.w) if (Math.log(P.d / (P.nx * q.d[0] + P.ny * q.d[1]) / q.y) > 0.12) near++;
      // what holds the wall in place although one sees through it: its foot, its edge under the ceiling, the piece over a door
      let held = nh > 1 ? Math.min(1, nh / 4) * Math.exp(-high / nh) : 0; for (const e of b.e[0]) if (e.sort === 0) held = Math.max(held, e.w * Math.exp(-rho((Math.atan(hs / r) + e.el) / COST.edge))); if (up) for (const e of b.e[1]) if (e.sort === 0) held = Math.max(held, e.w * Math.exp(-rho((Math.atan(up / r) - e.el) / COST.top)));
      hold[k] = held; on[k] = Math.max(b.w.length ? fit / b.w.length * Math.min(1, b.w.length / 4) : 0, held);
      open[k] = COST.gap + (seen > 3 && beyond > 0.3 * seen ? 0 : 2) + 3 * near / Math.max(1, seen) + (0.9 + 1.2 * runT) * (1 - held) + 0.03 * Math.min(8, r / 200);
    }
  }
  // which two planes meet at which bearing
  const meet = new Float64Array(n * n).fill(99); for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) { if (a === b) continue; const P = C[a], Q = C[b], det = P.nx * Q.ny - P.ny * Q.nx; if (Math.abs(det) < 0.25) continue; const x = (P.d * Q.ny - Q.d * P.ny) / det, y = (P.nx * Q.d - Q.nx * P.d) / det; meet[a * n + b] = (Math.atan2(x, y) - lo) / BIN; }
  // a step of a few centimetres is more likely one wall, measured twice
  const thin = new Float64Array(n * n); for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (a !== b && C[a].nx * C[b].nx + C[a].ny * C[b].ny > 0.8) thin[a * n + b] = 7 * Math.exp(-((Math.log(C[a].d / C[b].d) / 0.07) ** 2));
  const S = 2 * n, from = new Int16Array(N * S), pass = () => {
  let v = new Float64Array(S); for (let j = 0; j < n; j++) { v[j] = shut[j]; v[n + j] = open[j] + 4; } // the picture may begin inside an opening, but seldom does
  for (let i = 1; i < N; i++) {
    const w = new Float64Array(S); let m = 1e9, mi = 0; for (let a = 0; a < S; a++) { const c = v[a] + (a >= n ? 3 : 0); if (c < m) { m = c; mi = a; } }
    for (let s = 0; s < S; s++) {
      const j = s % n, o = s >= n; let x = v[s], f = s; const put = (y, k) => { if (y < x) { x = y; f = k; } }; put(v[o ? j : j + n] + COST.open, o ? j : j + n); if (o) { w[s] = x + open[i * n + j]; from[i * S + s] = f; continue; } put(m + COST.jump + thin[(mi % n) * n + j], mi);
      for (let a = 0; a < n; a++) { if (a === j) continue; const d = Math.abs(meet[a * n + j] - i); if (d > 3) continue; const t = COST.corner + (d > 1.3 ? (d - 1.3) * 1.2 : 0) + (C[a].q < 0 || C[j].q < 0 ? SLANT.more : 0); put(v[a] + t, a); put(v[a + n] + t + 1.5, a + n); }
      w[s] = x + shut[i * n + j]; from[i * S + s] = f;
    } v = w;
  }
  let s = 0; for (let k = 1; k < S; k++) if (v[k] < v[s]) s = k; const total = v[s], way = new Int16Array(N); for (let i = N - 1; i >= 0; i--) { way[i] = s; if (i) s = from[i * S + s]; }
  const chain = []; for (let i = 0; i < N; i++) { const j = way[i] % n, o = way[i] >= n; let c = chain.at(-1); if (!c || c.j !== j) chain.push(c = { j, from: i, to: i, open: [], paid: 0 }); c.to = i; c.paid += o ? open[i * n + j] : shut[i * n + j]; if (o) { const g = c.open.at(-1); if (g && g[1] === i - 1) g[1] = i; else c.open.push([i, i]); } }
  return { chain, total, way }; };
  let r = pass(); for (let go = 0; go < 6; go++) {
    let bad = false; for (const c of r.chain) {
      if (!c.open.length) continue; const P = C[c.j]; let real = 0; for (let i = c.from; i <= c.to; i++) if (r.way[i] < n) real += on[i * n + c.j];
      for (const [i0, i1] of c.open) {
        const at = i => { const a = lo + i * BIN, co = Math.max(0.05, P.nx * Math.sin(a) + P.ny * Math.cos(a)); return P.d / co * (P.nx * Math.cos(a) - P.ny * Math.sin(a)); }, wide = Math.abs(at(i1 + 1) - at(i0)); let h = 0; for (let i = i0; i <= i1; i++) h += hold[i * n + c.j]; h /= i1 - i0 + 1;
        const side = i => { let s = 0; for (let k = 0; k < 3; k++) { const x = i0 <= i && i <= i1 ? -1 : i + k * (i < i0 ? -1 : 1); if (x >= c.from && x <= c.to && r.way[x] < n) s += on[x * n + c.j]; } return s > 1.2; }, both = side(i0 - 1) && side(i1 + 1);
        // a wall of which more is hole than wall, a hole no door and no passage has, or one that nothing holds
        if (real < 3 || wide > 330 || wide < 40 || (h < 0.25 && !both) || (wide > 130 && real * BIN * P.d < 0.35 * wide && h < 0.5)) { for (let i = c.from; i <= c.to; i++) open[i * n + c.j] = 60; bad = true; break; }
      }
    } if (!bad) break; r = pass();
  }
  const { chain, total, way } = r;
  return { chain, total, N, lo, B, way, n, shut };
}

/* ---------- 4 all numbers together ---------- */
const few = (L, k) => L.length <= k ? L : L.filter((_, i) => Math.floor(i * k / L.length) !== Math.floor((i - 1) * k / L.length));
export const TRUST = { dot: 0.04, wall: 0.055, floor: 0.02, roof: 0.04, edge: 0.45 * RAD, top: 0.6 * RAD };
function settle(A, E, S, M, C, Q, K, tell) {
  const used = [...new Set(Q.chain.map(c => c.j))], m = used.length, at = new Map(used.map((j, i) => [j, i])), P = used.map(j => ({ ...C[j] })), D = used.map(() => []), G = [], U = []; const inRow = i => i >= 0 && i < Q.N ? Q.way[i] : -1;
  for (const q of A) { if (q.t !== 'w') continue; const w = inRow((q.b - Q.lo) / BIN | 0); if (w < 0) continue; const j = w % Q.n, p = C[j]; if (w >= Q.n && q.x[2] < 190) continue; const e = Math.log(p.d / (p.nx * q.d[0] + p.ny * q.d[1]) / q.y); if (Math.abs(e) < 0.16) D[at.get(j)].push(q); }
  for (const q of A) if (Math.abs(q.m[2]) > 0.7) { if (q.t === 'f' && q.d[2] < -0.04 && Math.abs(Math.log(M.h / -q.d[2] / q.y)) < 0.25) G.push(q); else if (q.t === 'c' && M.roof && q.d[2] > 0.04 && Math.abs(Math.log((M.H - M.h) / q.d[2] / q.y)) < 0.25) U.push(q); }
  const L = []; for (const e of E) { if (e.sort !== 0 || e.w < 0.2 || e.up && !M.roof) continue; const w = inRow((e.az - Q.lo) / BIN | 0); if (w < 0 || w >= Q.n) continue; const p = C[w], co = p.nx * Math.sin(e.az) + p.ny * Math.cos(e.az), r = p.d / co, z = e.up ? M.H - M.h : -M.h; if (Math.abs(Math.atan(z / r) - e.el) > 2.4 * RAD) continue; const R = M.R, ce = Math.cos(e.el), d = [Math.sin(e.az) * ce, Math.cos(e.az) * ce, Math.sin(e.el)]; L.push({ i: at.get(w), up: e.up, w: e.w, a: [R[0] * d[0] + R[3] * d[1] + R[6] * d[2], R[1] * d[0] + R[4] * d[1] + R[7] * d[2], R[2] * d[0] + R[5] * d[1] + R[8] * d[2]] }); }
  const nE = P.map((_, i) => [0, 1].map(u => L.filter(e => e.i === i && e.up === u).length)), lines = S.map(g => { let b = -1, e = 9; for (let i = 0; i < 3; i++) { const s = Math.abs(slant(g, M.R, i, M.f)); if (s < e) { e = s; b = i; } } return e < Math.max(0.03, g.s * 2.5) ? [g, b] : null; }).filter(Boolean).slice(0, 90);
  const dd = D.map(L => few(L, 70)), gg = few(G, 90), uu = few(U, 60), wt = (n, k) => Math.sqrt(Math.min(1, k / Math.max(1, n))), wd = dd.map(L => wt(L.length, 16)), wg = wt(gg.length, 20), wu = wt(uu.length, 14), R0 = M.R, f0 = M.f, cu = USUAL;
  // x: turn 3, lens, ln eye, ceiling over the eye, bending 4, then for every wall its place (ln) and the net's own fault there; the same fault for floor and ceiling
  const x0 = [0, 0, 0, 0, Math.log(M.h), M.roof ? Math.log(M.H - M.h) : 0, ...M.c, ...P.map(p => Math.log(p.d)), ...P.map(() => 0), 0, 0], iW = 10, iB = 10 + m, eye = K.eye ? [Math.log(K.eye), Math.max(0.004, (K.eyeerr || 2) / K.eye)] : [Math.log(142), 0.13], soft = (e, c) => e / Math.sqrt(1 + e * e / c), lens = Math.log(p0(K, M));
  const res = x => {
    const R = nudge(R0, x[0], x[1], x[2]), f = f0 * Math.exp(x[3]), kf = Math.exp(-x[3]), h = Math.exp(x[4]), t = Math.exp(x[5]), c0 = x[6], c1 = x[7], c2 = x[8], c3 = x[9], o = [], bend = q => c0 + c1 * q.k + c2 * (q.u - 0.5) + c3 * (q.v - 0.5) + Math.log(q.z), ray = a => { const X = a[0] * kf, Y = a[1] * kf; return [R[0] * X + R[1] * Y + R[2] * a[2], R[3] * X + R[4] * Y + R[5] * a[2], R[6] * X + R[7] * Y + R[8] * a[2]]; };
    for (let i = 0; i < m; i++) { const p = P[i], l = x[iW + i], b = x[iB + i]; for (const q of dd[i]) { const d = ray(q.a), co = p.nx * d[0] + p.ny * d[1]; o.push(wd[i] * soft(co > 0.01 ? (l - Math.log(co) - bend(q) - b) / TRUST.dot : 9, 9)); } o.push(b / TRUST.wall); }
    for (const q of gg) { const d = ray(q.a); o.push(wg * soft(d[2] < -0.01 ? (x[4] - Math.log(-d[2]) - bend(q) - x[iB + m]) / TRUST.dot : 9, 9)); } o.push(x[iB + m] / TRUST.floor);
    if (M.roof) for (const q of uu) { const d = ray(q.a); o.push(wu * soft(d[2] > 0.01 ? (x[5] - Math.log(d[2]) - bend(q) - x[iB + m + 1]) / TRUST.dot : 9, 9)); } o.push(x[iB + m + 1] / TRUST.roof);
    for (const e of L) { const d = ray(e.a), l = Math.hypot(d[0], d[1]), p = P[e.i], co = (p.nx * d[0] + p.ny * d[1]) / l, r = Math.exp(x[iW + e.i]) / Math.max(0.03, co), v = Math.atan((e.up ? t : -h) / r) - Math.atan2(d[2], l); o.push(soft(v / (e.up ? TRUST.top : TRUST.edge), 5) * Math.sqrt(e.w * Math.min(1, 9 / nE[e.i][e.up]))); }
    for (const [g, i] of lines) o.push(soft(slant(g, R, i, f) / g.s, 6) * 0.8);
    if (K.up) { const a = by(R, K.up), s = (K.uperr || 1) * RAD; o.push(a[0] / s, a[1] / s); } else o.push(Math.asin(clamp(R[8], -1, 1)) / 0.5, Math.atan2(R[6], R[7]) / 0.06);
    o.push((Math.log(f) - lens) / (tell ? K.ferr || 0.02 : 0.2), (x[4] - eye[0]) / eye[1]); if (M.roof) o.push((h + t - 262) / 60); for (let i = 0; i < 4; i++) o.push((x[6 + i] - cu.c[i]) / cu.s[i]); o.push(x[0] / 0.2, x[1] / 0.2, x[2] / 0.2); return o;
  };
  const w = {}, x = least(res, x0, 9, 1e-5, w), inv = w.N && inverse(w.N.map((r, i) => r.map((v, j) => i === j ? v + 1e-9 : v)));
  M.R = nudge(R0, x[0], x[1], x[2]); if (x[3]) { M.f = f0 * Math.exp(x[3]); const k = Math.exp(-x[3]); for (const q of A) { q.a = [q.a[0] * k, q.a[1] * k, 1]; } } M.h = Math.exp(x[4]); if (M.roof) M.H = M.h + Math.exp(x[5]); M.c = x.slice(6, 10); P.forEach((p, i) => { p.d = Math.exp(x[iW + i]); p.b = x[iB + i]; p.n = D[i].length + 3 * (nE[i][0] + nE[i][1]); p.foot = nE[i][0]; p.edge = nE[i][1]; p.sd = inv ? Math.sqrt(Math.max(0, inv[iW + i][iW + i])) : 0.1; }); M.bf = x[iB + m]; M.bc = x[iB + m + 1]; M.fit = w.E; M.herr = inv ? Math.sqrt(Math.max(0, inv[4][4])) : 0.1;
  place(A, M); return { P, at };
}
const p0 = (K, M) => K.lens || M.f;

/* ---------- from the row to a closed room ---------- */
function close(Q, P, A, M) {
  const L = [], line = (nx, ny, d, more) => ({ nx, ny, d, n: 0, ...more }), c = Q.chain.map(c => ({ ...c, p: P[c.at] })); // joined: the same plane twice in a row
  const pt = (p, a) => { const co = p.nx * Math.sin(a) + p.ny * Math.cos(a), r = co > 0.03 ? Math.min(1500, p.d / co) : 1500; return [r * Math.sin(a), r * Math.cos(a), r]; }, seen = [];
  c.forEach((w, i) => {
    const a0 = Q.lo + w.from * BIN, a1 = Q.lo + (w.to + 1) * BIN, mine = line(w.p.nx, w.p.ny, w.p.d, { n: w.p.n, foot: w.p.foot, edge: w.p.edge, wide: w.to - w.from + 1, sd: Math.min(0.3, w.p.n > 3 ? w.p.sd : 0.3), q: w.p.q, open: w.open.map(g => [Q.lo + g[0] * BIN, Q.lo + (g[1] + 1) * BIN]), from: a0, to: a1 }); seen.push(pt(w.p, a0 + 0.2 * BIN), pt(w.p, a1 - 0.2 * BIN)); L.push(mine);
    const b = c[i + 1]; if (!b) return; const det = w.p.nx * b.p.ny - w.p.ny * b.p.nx; if (Math.abs(det) > 0.25) { const x = (w.p.d * b.p.ny - b.p.d * w.p.ny) / det, y = (w.p.nx * b.p.d - b.p.nx * w.p.d) / det; if (Math.hypot(x, y) < 1500 && Math.abs(wrap(Math.atan2(x, y) - a1)) < 3.6 * BIN) return; }
    // one wall ends before the other: the piece between them is hidden
    const A = pt(w.p, a1), B = pt(b.p, a1), left = A[2] < B[2], N = left ? w.p : b.p, F = left ? b.p : w.p, E = left ? A : B, G = left ? B : A, s = left ? 1 : -1, dir = [Math.cos(a1) * s, -Math.sin(a1) * s]; let t = [-N.ny, N.nx]; if (t[0] * dir[0] + t[1] * dir[1] > 0) t = [N.ny, -N.nx]; const step = line(t[0], t[1], t[0] * E[0] + t[1] * E[1], { step: true, sd: N.sd }), go = [step];
    if (Math.abs(N.nx * F.ny - N.ny * F.nx) > 0.6) go.push(line(N.nx, N.ny, N.nx * G[0] + N.ny * G[1], { step: true, hid: true, sd: 0.25 })); L.push(...(left ? go : go.reverse()));
  });
  // walls that the photo does not show: beside where the picture ends, and behind the person
  const face = w => Math.atan2(w.nx, w.ny); let sum = 0; for (let i = 1; i < L.length; i++) sum += wrap(face(L[i]) - face(L[i - 1])); let left = 2 * Math.PI - sum; if (left < 0.6 || left > 2.6 * Math.PI) return null;
  for (const q of A) if ((q.t === 'f' || q.t === 'o') && q.y * q.hr < 1200) { const i = (q.b - Q.lo) / BIN | 0; if (i < 0 || i >= Q.N) continue; const w = Q.way[i]; if (w >= Q.n) continue; const p = P[Q.atOf.get(w)]; if (q.x[0] * p.nx + q.x[1] * p.ny < p.d) seen.push([q.x[0], q.x[1], 0]); }
  const far = (nx, ny) => part(seen.map(p => p[0] * nx + p[1] * ny), 0.985), last = face(L.at(-1)); let a = last; for (let g = 0; g < 4; g++) { let next = (Math.floor(a / (Math.PI / 2) + 1e-6) + 1) * Math.PI / 2; if (next - a < 0.45) next += Math.PI / 2; if (next > last + left - 0.45) break; const nx = Math.round(Math.sin(next)), ny = Math.round(Math.cos(next)), back = ny < -0.5; L.push(line(nx, ny, Math.max(back ? 45 : 60, far(nx, ny) + (back ? 0 : 6)), { made: true })); a = next; }
  if (L.length < 3) return null; const poly = corners(L); if (!poly || !whole(poly)) return null; return tidy(slits(L, poly) || { walls: L, poly });
}
/** no room has a slit as wide as a hand and as deep as an arm: there one looked past a door leaf or a thing. The walls left and right of it become one, or one step when they are not in line */
const SLIT = 45;
function slits(L, poly) {
  let W = L, P = poly, some = null; for (let go = 0; go < 4; go++) {
    let cut = null; const n = W.length; for (let i = 0; i < n && !cut; i++) for (let k = 3; k <= 5 && k < n - 2; k++) {
      const a = W[i], b = W[(i + k) % n]; if (a.made || b.made || a.nx * b.nx + a.ny * b.ny < 0.99) continue; const A = P[(i + 1) % n], B = P[(i + k) % n], wide = Math.abs((B[0] - A[0]) * a.ny - (B[1] - A[1]) * a.nx); if (wide > SLIT) continue;
      let deep = 1e9; for (let j = 2; j < k; j++) { const q = P[(i + j) % n]; deep = Math.min(deep, a.nx * q[0] + a.ny * q[1] - Math.max(a.d, b.d)); } if (deep < 0.6 * wide || deep < 15) continue; cut = { i, k, a, b, line: Math.abs(a.d - b.d) < 25 }; break; }
    if (!cut) break; const { i, k, a, b } = cut, big = a.n >= b.n ? a : b, one = { ...big, d: (a.d * (a.n + 1) + b.d * (b.n + 1)) / (a.n + b.n + 2), n: a.n + b.n, foot: (a.foot || 0) + (b.foot || 0), edge: (a.edge || 0) + (b.edge || 0), from: a.from, to: b.to, open: [...(a.open || []), ...(b.open || [])] };
    const keep = cut.line ? [one] : a.d < b.d ? [a, W[(i + 1) % n], b] : [a, W[(i + k - 1) % n], b], rest = []; for (let j = k + 1; j < n; j++) rest.push(W[(i + j) % n]); const N = [...keep, ...rest], Q = N.length > 2 && corners(N); if (!Q || !whole(Q)) break; W = N; P = Q; some = { walls: W, poly: P };
  } return some;
}
/** What one photo says about a room is rough: a tail narrower than a passage and longer than wide is a look past a thing or through a gap, and a step as deep as a hand is one wall measured twice.
    Both go, and the room stays whole; a niche, a chimney or an L stays. The way goes by the smallest first */
export const TIDY = { on: 1, wide: 85, deep: 1.2, step: 20, part: 0.05 };
function tidy(o) {
  if (!TIDY.on) return o; let W = o.walls, P = o.poly; const no = new Set();
  for (let go = 0; go < 12; go++) {
    const n = W.length; if (n <= 4) break; const len = i => { const a = P[i % n], b = P[(i + 1) % n]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }, dot = (a, b) => a.nx * b.nx + a.ny * b.ny; let best = null;
    for (let i = 0; i < n; i++) {
      const a = W[(i + n - 1) % n], c = W[(i + 1) % n], w = W[i], l = len(i); if (no.has(w)) continue;
      if (dot(a, c) > 0.99) { const lim = Math.max(TIDY.step, TIDY.part * Math.min(500, Math.abs(a.d), Math.abs(c.d))); if (l < lim && (!best || l < best.l)) best = { l, i, w, k: 'step' }; }
      else if (dot(a, c) < -0.99 && l < TIDY.wide) { const x = len(i + n - 1), y = len(i + 1), m = Math.min(x, y); if (m > TIDY.deep * l && (!best || l < best.l)) best = { l, i, w, k: 'tail', first: x <= y }; }
    }
    if (!best) break; const { i } = best; let N;
    if (best.k === 'step') { const a = W[(i + n - 1) % n], c = W[(i + 1) % n], wa = a.made || a.step ? 0.1 : a.n + 1, wc = c.made || c.step ? 0.1 : c.n + 1, big = wa >= wc ? a : c, one = { ...big, d: (a.d * wa + c.d * wc) / (wa + wc), n: (a.n || 0) + (c.n || 0), foot: (a.foot || 0) + (c.foot || 0), edge: (a.edge || 0) + (c.edge || 0), open: [...(a.open || []), ...(c.open || [])] }; if (a.from !== undefined && c.to !== undefined) { one.from = a.from; one.to = c.to; } N = [one]; for (let j = 2; j < n - 1; j++) N.push(W[(i + j) % n]); }
    else { const out = best.first ? [i, (i + n - 1) % n] : [i, (i + 1) % n]; N = W.filter((_, j) => !out.includes(j)); }
    const Q = N.length > 3 && corners(N); if (!Q || !whole(Q)) { no.add(best.w); continue; } W = N; P = Q;
  }
  return { walls: W, poly: P };
}
/** a room with an inside, no walls that cross, the lens in it */
export function whole(P) {
  let a = 0; const n = P.length; for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n]; if (Math.abs(p[0]) > 3000 || Math.abs(p[1]) > 3000) return false; a += p[0] * q[1] - q[0] * p[1]; } if (a > -8000) return false;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; const A = P[i], B = P[i + 1], C = P[j], D = P[(j + 1) % n], s = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); if (s(A, B, C) * s(A, B, D) < 0 && s(C, D, A) * s(C, D, B) < 0) return false; }
  let c = false; for (let i = 0, j = n - 1; i < n; j = i++) if (P[i][1] > 0 !== P[j][1] > 0 && 0 < (P[j][0] - P[i][0]) * (0 - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c;
}

/* ---------- the way in ---------- */
export function solve(p, K = {}) {
  trustIn(p.sharp ? EXACT : QUICK);
  p = { ...p, lab: indoors(silver(p), p.W, p.H) };
  const S = Math.max(p.w, p.h), tell = !!p.f && !(p.ferr >= 0.05), f0 = p.f0 || p.f || 0.77; K = { ...K, lens: p.f || 0.76, ferr: p.ferr }; const lines = strokes(p.L), tries = [];
  const base = dots(p, (p.f || 0.76) * S / p.w, (p.f || 0.76) * S / p.h); if (base.length < 200) return { ok: false, why: 'few' };
  for (const a of aims(p, base, lines, K)) {
    // the metres were made for the lens f0: another lens, other metres
    const k = a.f / f0, g = (p.f || 0.76) / a.f, A = base.map(q => ({ ...q, a: [q.a[0] * g, q.a[1] * g, 1], z: q.z * k, k: q.k + Math.log(k), n: unit([q.n[0], q.n[1], q.n[2] * g]) }));
    const M = start(p, A, a, K); const F = () => ({ R: M.R, fx: M.f * S / p.w, fy: M.f * S / p.h, lab: p.lab, W: p.W, H: p.H }); let Q = null, C = null, P = null, E = null;
    for (let round = 0; round < 3; round++) {
      const far = things(A, M); if (round < 2) E = edges(F(), 0, atlas()); feet(E, far, M); if (!round) ceiling(A, E, M); const old = P; C = planes(A, E, M); if (old) for (const q of old) { const i = C.findIndex(c => c.nx * q.nx + c.ny * q.ny > 0.995 && Math.abs(Math.log(c.d / q.d)) < 0.022); if (i >= 0) C[i] = { ...C[i], ...q, s: C[i].s }; else C.push({ ...q, s: 1 }); } if (!C.length) break;
      Q = row(A, E, M, C); const r = settle(A, E, lines, M, C, Q, K, tell); P = r.P; for (const c of Q.chain) c.at = r.at.get(c.j); Q.atOf = r.at;
    }
    if (!Q || !P) continue; for (const c of Q.chain) c.p = P[c.at]; const room = close(Q, P, A, M); if (!room) { tries.push({ no: 'open', cost: Q.total }); continue; }
    const seen = Q.N, held = K.up ? (angle(upOf(M.R), K.up) / ((K.uperr || 1) * RAD)) ** 2 / 2 : 0, bent = M.c.reduce((s, v, i) => s + ((v - USUAL.c[i]) / USUAL.s[i]) ** 2 / 2, 0), cost = Q.total / seen * 60 + 1.5 * held + 1.5 * bent - 40 * a.l - 25 * a.g + (tell ? 0 : 3 * (Math.log(M.f / 0.76) / 0.17) ** 2);
    tries.push({ M, Q, P, A, C, E, a, room, cost, each: Q.total / seen });
  }
  const L = tries.filter(t => t.room).sort((a, b) => a.cost - b.cost), b = L[0]; if (!b) return { ok: false, why: tries.length ? 'open' : 'none' }; const { M, room, Q } = b;
  const c = M.c, dep = new Float32Array(p.dw * p.dh), kz = M.f / f0; for (let y = 0, i = 0; y < p.dh; y++) for (let x = 0; x < p.dw; x++, i++) { const z = p.dep[i] * 100 * kz; dep[i] = z > 0 ? z * Math.exp(c[0] + c[1] * Math.log(z / 250) + c[2] * ((x + 0.5) / p.dw - 0.5) + c[3] * ((y + 0.5) / p.dh - 0.5)) : 0; }
  return { ok: true, lab: p.lab, R: M.R, f: M.f, h: M.h, H: M.H || 0, roof: M.roof, floor: M.floor, walls: room.walls, poly: room.poly, dep, corr: c, cost: b.cost, each: b.each, v: b.a.v, g: b.a.g, l: b.a.l, own: b.a.own, herr: M.herr, tries: tries.map(t => t.no || t.each.toFixed(2) + '/' + t.cost.toFixed(1) + (t.a.own ? 'd' : '')), dbg: b };
}
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
