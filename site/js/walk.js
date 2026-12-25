/* The little person: how wide is the way from the door to everything in the room.
   Width of a way = the widest round body that can roll along it. Such a body cannot pass between two solid things that are closer than its width,
   so every pair of things puts one line across the floor, the shortest between them. A way is as wide as the shortest line it has to cross.
   The grid only tells which lines a way must cross; the number itself is measured between the two edges. */
import { walls, onWall, bounds, corners, overlap, through, between, toWorld, front, dist, mid, clamp, square, inside } from './geom.js';
import { parts, role, flat, useOf, sides, arms } from './catalog.js';
import { isDoor, leaves } from './fit.js';
export const CAP = 200; // from here on we only say "plenty"

/* static facts of an empty room */
export function scene(room) {
  const ws = walls(room.poly), S = { room, poly: room.poly, ws, B: bounds(room.poly), doors: [], glass: [] };
  for (const o of room.openings) { const w = ws[o.wall]; if (!w) continue; const m = onWall(w, o.at + o.w / 2); if (isDoor(o)) S.doors.push({ o, w, m, a: onWall(w, o.at), b: onWall(w, o.at + o.w), leaves: leaves(room, o, ws), gate: null }); if (o.kind === 'window' || o.kind === 'balcony') S.glass.push({ o, w, m }); }
  const rank = { door: 0, opening: 1, balcony: 2 }; S.main = S.doors.slice().sort((a, b) => rank[a.o.kind] - rank[b.o.kind])[0] || null; return S;
}
/* the edges a person must be able to reach: { a, b, n } with n pointing away from the piece */
export function faces(it) {
  const R = role(it), w = it.w / 2, d = it.d / 2, [fx, fy] = front(it.r), N = { f: [fx, fy], b: [-fx, -fy], r: [fy, -fx], l: [-fy, fx] }, F = (x0, y0, x1, y1, s) => ({ a: toWorld(it, x0, y0), b: toWorld(it, x1, y1), n: N[s] });
  if (R === 'bed') { const y = Math.min(d - 20, 50 - d); return [F(w, y, w, d, 'r'), F(-w, y, -w, d, 'l')]; }
  if (it.kind === 'corner') { const { m, c, s } = arms(it), x = s * (w - c), y = m - d; return [F(-s * w, y, x, y, 'f'), F(x, y, x, d, s > 0 ? 'l' : 'r'), F(s * w, d, x, d, 'f')]; }
  if (R === 'sofa' || R === 'chair') { const y = Math.max(-d, d - 25); return [F(-w, d, w, d, 'f'), F(w, y, w, d, 'r'), F(-w, y, -w, d, 'l')]; }
  if (R === 'table') return sides(it).map(s => s === 'f' ? F(-w, d, w, d, s) : s === 'b' ? F(-w, -d, w, -d, s) : s === 'r' ? F(w, -d, w, d, s) : F(-w, -d, -w, d, s));
  if (it.kind === 'crib') return [F(w, -d, w, d, 'r')]; if (!useOf(it) || R === 'tv') return []; const h = it.kind === 'desk' ? Math.min(w, 50) : w; return [F(-h, d, h, d, 'f')];
}
/* the widest round body that touches a line at S and lies on the side of n, before it meets one of the edges; edges of "own" do not count */
function tangent(Sx, Sy, nx, ny, E, own) {
  let D = CAP; for (let i = 0; i < E.length; i += 5) {
    if (E[i + 4] === own) continue; const ax = E[i] - Sx, ay = E[i + 1] - Sy, bx = E[i + 2] - Sx, by = E[i + 3] - Sy, ha = ax * nx + ay * ny, hb = bx * nx + by * ny; if (ha < 1e-6 && hb < 1e-6 || ha >= D && hb >= D) continue; const h2 = D / 2, sa = ay * nx - ax * ny, sb = by * nx - bx * ny; if (sa >= h2 && sb >= h2 || sa <= -h2 && sb <= -h2) continue;
    if (ha > 1e-6) { const q = ax * ax + ay * ay; if (q < D * ha) D = q / ha; } if (hb > 1e-6) { const q = bx * bx + by * by; if (q < D * hb) D = q / hb; }
    const ex = bx - ax, ey = by - ay, l = Math.sqrt(ex * ex + ey * ey); if (l < 1e-9) continue; let mx = -ey / l, my = ex / l, e = mx * ax + my * ay; if (e < 0) { mx = -mx; my = -my; e = -e; } const k = 1 + mx * nx + my * ny; if (2 * e >= D * k) continue;
    const h = e / k, t = (((nx + mx) * h - ax) * ex + ((ny + my) * h - ay) * ey) / (l * l); if (t >= 0 && t <= 1) D = 2 * h;
  } return D;
}
const cuts = (ax, ay, bx, by, cx, cy, dx, dy) => { const x = bx - ax, y = by - ay, u = dx - cx, v = dy - cy; return (x * (cy - ay) - y * (cx - ax)) * (x * (dy - ay) - y * (dx - ax)) < 0 && (u * (ay - cy) - v * (ax - cx)) * (u * (by - cy) - v * (bx - cx)) < 0; };

export class Walk {
  constructor(sc, g = 5) {
    this.sc = sc; this.g = g; this.x0 = sc.B[0] - g * 0.6180339887; this.y0 = sc.B[1] - g * 0.4142135624; /* two unlike shifts: no line, not even one at 45 degrees, may run through the points of the net, or it gets a hole there */ this.c = Math.ceil((sc.B[2] - sc.B[0]) / g) + 2; this.r = Math.ceil((sc.B[3] - sc.B[1]) / g) + 2; const n = this.n = this.c * this.r;
    this.H = new Float64Array(n).fill(1e9); this.V = new Float64Array(n).fill(1e9); this.HI = new Int16Array(n); this.VI = new Int16Array(n); this.L = new Int32Array(n); this.up = new Int32Array(n + 1); this.T = new Int32Array(2 * n); this.t = 0;
    this.W = sc.ws.map(w => ({ id: 'wall', q: null, C: [w.a, w.b], box: Math.abs(w.t[0] * w.t[1]) < 1e-12 ? bounds([w.a, w.b]) : null }));
    this.base = []; for (let i = 0; i < this.W.length; i++) { this.mark(this.W[i].C[0], this.W[i].C[1], 0, -1); for (let j = i + 2; j < this.W.length; j++) this.pair(this.W[i], this.W[j], this.base); }
    this.t0 = this.t; this.H0 = this.H.slice(); this.V0 = this.V.slice();
  }
  /* note a line across the floor: every grid step that crosses it is at most val wide */
  mark(a, b, val, id) {
    const { g, x0, y0, c, H, V, T, HI, VI } = this, n = this.r; let ax = a[0], ay = a[1], bx = b[0], by = b[1], z;
    if (ax > bx) { z = ax; ax = bx; bx = z; z = ay; ay = by; by = z; } let k0 = Math.max(0, Math.ceil((ax - x0) / g)), k1 = Math.min(c - 1, Math.floor((bx - x0) / g)), s = bx - ax > 1e-9 ? (by - ay) / (bx - ax) : 0;
    for (let i = k0; i <= k1; i++) { const j = Math.floor((ay + s * (x0 + i * g - ax) - y0) / g); if (j < 0 || j >= n) continue; const k = j * c + i; if (val < V[k]) { if (V[k] === 1e9) T[this.t++] = k; V[k] = val; VI[k] = id; } }
    if (ay > by) { z = ax; ax = bx; bx = z; z = ay; ay = by; by = z; } k0 = Math.max(0, Math.ceil((ay - y0) / g)); k1 = Math.min(n - 1, Math.floor((by - y0) / g)); s = by - ay > 1e-9 ? (bx - ax) / (by - ay) : 0;
    for (let j = k0; j <= k1; j++) { const i = Math.floor((ax + s * (y0 + j * g - ay) - x0) / g); if (i < 0 || i >= c) continue; const k = j * c + i; if (val < H[k]) { if (H[k] === 1e9) T[this.t++] = -1 - k; H[k] = val; HI[k] = id; } }
  }
  pair(A, B, out) {
    let q; if (A.box && B.box) { // both square to the page: simple
      const a = A.box, b = B.box, dx = Math.max(b[0] - a[2], a[0] - b[2], 0), dy = Math.max(b[1] - a[3], a[1] - b[3], 0); if (dx >= CAP || dy >= CAP) return; const cm = Math.sqrt(dx * dx + dy * dy); if (cm < 0.01 || cm >= CAP) return;
      const x = (Math.max(a[0], b[0]) + Math.min(a[2], b[2])) / 2, y = (Math.max(a[1], b[1]) + Math.min(a[3], b[3])) / 2, r = b[0] > a[2], d = b[1] > a[3]; q = { cm, a: [dx > 0 ? (r ? a[2] : a[0]) : x, dy > 0 ? (d ? a[3] : a[1]) : y], b: [dx > 0 ? (r ? b[0] : b[2]) : x, dy > 0 ? (d ? b[1] : b[3]) : y], A: A.id, B: B.id };
    } else { if (A.q && B.q ? overlap(A.q, B.q) > 0 : A.q ? through(B.C[0], B.C[1], A.q) : B.q ? through(A.C[0], A.C[1], B.q) : false) return; q = between(A.C, B.C); if (q.cm < 0.01 || q.cm >= CAP) return; q.A = A.id; q.B = B.id; }
    out.push(q);
  }
  /* measure a layout: { cm, stops: [{ to, cm, at, seg, by }] }. at = the narrowest spot on the way, seg = its two edges, by = what stands on its two sides */
  run(items) {
    const { sc, H, V, HI, VI, L, up, T, c, n } = this; H.set(this.H0); V.set(this.V0); this.t = this.t0; const S = []; for (const it of items) if (!flat(it) && role(it) !== 'seat') for (const q of parts(it)) { const C = corners(q); S.push({ id: it.id, q, C, box: square(q.r) ? bounds(C) : null }); }
    const G = this.G = this.base.slice(); for (let i = 0; i < S.length; i++) { for (const w of this.W) this.pair(S[i], w, G); for (let j = i + 1; j < S.length; j++) if (S[i].id !== S[j].id) this.pair(S[i], S[j], G); }
    for (const s of S) for (let i = 0; i < 4; i++) this.mark(s.C[i], s.C[(i + 1) & 3], 0, -1); const A = this.A = new Float64Array(G.length * 5); G.forEach((q, i) => { this.mark(q.a, q.b, q.cm, i); A[i * 5] = q.a[0]; A[i * 5 + 1] = q.a[1]; A[i * 5 + 2] = q.b[0]; A[i * 5 + 3] = q.b[1]; A[i * 5 + 4] = q.cm; });
    /* floor areas with no line across them */
    const root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; let m = 0; for (let k = 0, i = 0; k < n; k++, i++) { if (i === c) i = 0; const l = i && H[k - 1] === 1e9 ? L[k - 1] : -1, u = k >= c && V[k - c] === 1e9 ? L[k - c] : -1; if (l === u) { if (l < 0) { up[m] = m; L[k] = m++; } else L[k] = l; } else if (l < 0) L[k] = u; else { L[k] = l; if (u >= 0) { const a = root(l), b = root(u); if (a < b) up[b] = a; else up[a] = b; } } }
    this.root = root; const N = this.N = new Map(), join = (a, b, w, id) => { let q = N.get(a); if (!q) N.set(a, q = new Map()); const o = q.get(b); if (!o) q.set(b, [w, id]); else if (o[0] < w) { o[0] = w; o[1] = id; } };
    for (let i = 0; i < this.t; i++) { const t = T[i], h = t < 0, k = h ? -1 - t : t, w = h ? H[k] : V[k], z = h ? k + 1 : k + c; if (w <= 0 || z >= n || h && z % c === 0) continue; const a = root(L[k]), b = root(L[z]); if (a !== b) { const id = h ? HI[k] : VI[k]; join(a, b, w, id); join(b, a, w, id); } }
    const E = this.E = new Float64Array((sc.ws.length + 4 * S.length) * 5), W = sc.ws.length * 5; sc.ws.forEach((w, i) => { E[i * 5] = w.a[0]; E[i * 5 + 1] = w.a[1]; E[i * 5 + 2] = w.b[0]; E[i * 5 + 3] = w.b[1]; E[i * 5 + 4] = i; }); S.forEach((s, k) => { for (let i = 0; i < 4; i++) { const a = s.C[i], b = s.C[(i + 1) & 3], z = W + (k * 4 + i) * 5; E[z] = a[0]; E[z + 1] = a[1]; E[z + 2] = b[0]; E[z + 3] = b[1]; E[z + 4] = 1000 + k; } }); this.EI = E.subarray(W);
    /* spread from the door, widest way first: a round body that touches the doorway */
    const best = this.best = new Map(); this.first = null; const from = this.from = new Map(), D0 = sc.main;
    if (D0) { const open = this.doorway(D0); for (const s of this.finer(D0, D0.w.n, D0.w.i, this.touch(D0, D0.w.n, D0.w.i))) { const f = Math.min(open, s.D); for (const [r, w, id] of this.near(s)) { const v = Math.min(f, w); if (v > (best.get(r) || 0)) { best.set(r, v); from.set(r, w < f ? id : -1); if (!this.first || v > this.first.D) this.first = { ...s, D: v }; } } } }
    else { const cnt = new Map(); let r = -1, x = 0; for (let k = 0; k < n; k++) if (inside(sc.poly, this.x0 + k % c * this.g, this.y0 + Math.floor(k / c) * this.g)) { const a = root(L[k]), v = (cnt.get(a) || 0) + 1; cnt.set(a, v); if (v > x) { x = v; r = a; } } if (r >= 0) { best.set(r, CAP); from.set(r, -1); } }
    const done = new Set(); for (; ;) { let r = -1, v = 0; for (const [k, b] of best) if (b > v && !done.has(k)) { v = b; r = k; } if (r < 0) break; done.add(r); const q = N.get(r); if (q) for (const [k, e] of q) { const w = Math.min(v, e[0]); if (w > (best.get(k) || 0)) { best.set(k, w); from.set(k, e[0] <= v ? e[1] : from.get(r)); } } }
    const stops = []; for (const it of items) { const F = flat(it) ? [] : faces(it); if (!F.length) continue; const k = S.findIndex(s => s.id === it.id); let b = null; F.forEach((f, i) => { const q = this.arrive(f, 1000 + (it.kind === 'corner' && i ? k + 1 : k), b ? b.cm : 0); if (!b || q.cm > b.cm) b = q; }); stops.push({ to: it.id, ...b }); }
    for (const d of sc.doors) if (d !== D0) { const b = this.arrive({ a: d.a, b: d.b, n: d.w.n }, d.w.i, 0), o = this.doorway(d); if (o < b.cm) { b.cm = o; b.at = onWall(d.w, d.o.at + d.o.w / 2, o / 2); b.seg = b.by = null; } stops.push({ to: d.o.id, door: true, ...b }); }
    let worst = null; for (const s of stops) if (!worst || s.cm < worst.cm) worst = s; let cm = worst ? worst.cm : 0; if (!worst) for (const b of best.values()) cm = Math.max(cm, b); return { cm, at: worst ? worst.at : D0 ? onWall(D0.w, D0.o.at + D0.o.w / 2, 40) : mid(sc.B.slice(0, 2), sc.B.slice(2)), seg: worst ? worst.seg : null, worst, stops };
  }
  /* can a person of the door's width stand right inside it? CAP = yes, else how wide */
  doorway(d) { const w = Math.min(d.o.w, 80), L = d.o.w - w, k = Math.ceil(L / 10); let b = 0; for (let i = 0; i <= k; i++) { const s = onWall(d.w, d.o.at + w / 2 + (k ? L * i / k : 0)); b = Math.max(b, tangent(s[0], s[1], d.w.n[0], d.w.n[1], this.EI, -9)); } return b >= w - 0.01 ? CAP : b; }
  touch(f, n, own, step = this.g * 2) { const k = Math.max(1, Math.ceil(dist(f.a, f.b) / step)), o = []; for (let i = 0; i <= k; i++) o.push(this.spot(f, n, own, i / k)); return o; }
  spot(f, n, own, t) { const x = f.a[0] + (f.b[0] - f.a[0]) * t, y = f.a[1] + (f.b[1] - f.a[1]) * t, D = tangent(x, y, n[0], n[1], this.E, own); return { t, D, S: [x, y], x: x + n[0] * D / 2, y: y + n[1] * D / 2, n }; }
  /* the same touching points, and the top of every hill between them */
  finer(f, n, own, L, min = 0) {
    const k = L.length - 1, o = L.slice(); L.forEach((s, i) => { if (s.D >= CAP || s.D + 4 * this.g < min || s.v <= s.D || i && s.D < L[i - 1].D || i < k && s.D < L[i + 1].D) return; for (let h = 0.5 / k; h * k * this.g > 0.02; h /= 2) for (const e of [-h, h]) { const t = s.t + e; if (t >= 0 && t <= 1) { const q = this.spot(f, n, own, t); if (q.D > s.D) s = q; } } o.push(s); }); return o;
  }
  /* floor areas around the middle of a round body: [area, width, line] */
  near(s) {
    const { g, c, A, E } = this, i = Math.floor((s.x - this.x0) / g), j = Math.floor((s.y - this.y0) / g), o = []; if (s.D < 0.5 || i < 0 || j < 0 || i >= c - 1 || j >= this.r - 1) return o; const X = this.x0 + i * g, Y = this.y0 + j * g, M = [];
    for (let z = 0; z < A.length; z += 5) { if (A[z + 4] >= s.D || A[z] < X && A[z + 2] < X || A[z] > X + g && A[z + 2] > X + g || A[z + 1] < Y && A[z + 3] < Y || A[z + 1] > Y + g && A[z + 3] > Y + g) continue; M.push(z); }
    for (let q = 0; q < 4; q++) { const x = X + (q & 1) * g, y = Y + (q >> 1) * g; let w = 1e9, id = -1; for (const z of M) if (A[z + 4] < w && cuts(s.x, s.y, x, y, A[z], A[z + 1], A[z + 2], A[z + 3])) { w = A[z + 4]; id = z / 5; } if (s.D < 3 * g) for (let z = 0; z < E.length && w > 0; z += 5) if (cuts(s.x, s.y, x, y, E[z], E[z + 1], E[z + 2], E[z + 3])) w = 0; if (w > 0) o.push([this.root(this.L[(j + (q >> 1)) * c + i + (q & 1)]), w, id]); } return o;
  }
  arrive(f, own, floor) {
    const L = this.touch(f, f.n, own); let b = null; const go = s => { let v = 0, z = -1; for (const [r, w, id] of this.near(s)) { const B = this.best.get(r) || 0, e = Math.min(B, w); if (e > v) { v = e; z = w < B ? id : this.from.get(r); } } s.v = v; const cm = Math.min(s.D, v); if (!b || cm > b.cm) b = { cm, s, gate: v < s.D ? z : -2 }; };
    for (const s of L.slice().sort((a, b) => b.D - a.D)) { if (b && s.D <= b.cm) break; go(s); } if (b.cm < CAP) for (const s of this.finer(f, f.n, own, L, Math.max(b.cm, floor))) if (s.D > b.cm) go(s);
    const q = b.gate >= 0 ? this.G[b.gate] : null, e = b.s, s = b.gate === -1 && this.first || e; return { cm: b.cm, at: q ? mid(q.a, q.b) : [s.x, s.y], seg: q ? [q.a, q.b] : [s.S, [s.S[0] + s.n[0] * b.cm, s.S[1] + s.n[1] * b.cm]], by: q ? [q.A, q.B] : null, end: [e.x, e.y], near: b.gate === -2 };
  }
  /* a walk from the door to a stop, keeping to the middle of the free floor; for drawing */
  way(stop) {
    const { g, c, n, x0, y0, E, H, V } = this, D0 = this.sc.main; if (!D0 || stop.cm < 8) return []; if (this.seen !== this.G) { this.seen = this.G; this.clear = new Float32Array(n).fill(-1); } const clear = this.clear;
    const wide = k => { let v = clear[k]; if (v >= 0) return v; const x = x0 + k % c * g, y = y0 + Math.floor(k / c) * g; v = 1e9; for (let i = 0; i < E.length; i += 5) { const px = E[i], py = E[i + 1], dx = E[i + 2] - px, dy = E[i + 3] - py, t = clamp(((x - px) * dx + (y - py) * dy) / (dx * dx + dy * dy || 1), 0, 1), hx = px + dx * t - x, hy = py + dy * t - y, h = hx * hx + hy * hy; if (h < v) v = h; } return clear[k] = 2 * Math.sqrt(v); };
    const at = p => clamp(Math.round((p[1] - y0) / g), 0, this.r - 1) * c + clamp(Math.round((p[0] - x0) / g), 0, c - 1), s = at(onWall(D0.w, D0.o.at + D0.o.w / 2, 25)), e = at(stop.end), cost = new Float32Array(n).fill(1e9), pre = new Int32Array(n).fill(-1), Q = [[s]], lim = stop.cm - 0.01; cost[s] = 0; let end = false;
    for (let b = 0; b < Q.length && !end; b++) { const l = Q[b]; if (l) for (let z = 0; z < l.length; z++) { const k = l[z]; if (Math.floor(cost[k]) !== b) continue; if (k === e) { end = true; break; } for (let d = 0; d < 4; d++) { const m = d === 0 ? k - 1 : d === 1 ? k + 1 : d === 2 ? k - c : k + c; if (m < 0 || m >= n || (d === 0 ? H[m] : d === 1 ? H[k] : d === 2 ? V[m] : V[k]) < lim) continue; const v = wide(m), t = cost[k] + 1 + (v < 100 ? (100 - v) * 0.04 : 0) + (v < 40 ? (40 - v) * 0.2 : 0); if (t < cost[m] - 1e-3) { cost[m] = t; pre[m] = k; const i = Math.floor(t); (Q[i] || (Q[i] = [])).push(m); } } } }
    if (pre[e] < 0) return []; const P = [stop.end]; for (let k = e; k >= 0; k = pre[k]) P.push([x0 + k % c * g, y0 + Math.floor(k / c) * g]); P.push(D0.m); P.reverse(); /* pull the string tight where the floor allows it */
    const min = Math.min(stop.cm, 90) - 2 * g, free = (a, b) => { const m = Math.ceil(dist(a, b) / g); for (let i = 1; i < m; i++) if (wide(at([a[0] + (b[0] - a[0]) * i / m, a[1] + (b[1] - a[1]) * i / m])) < min) return false; return true; }, o = [P[0]]; for (let i = 1; i < P.length - 1;) { let j = i; for (let k = i + 1; k < P.length - 1 && k < j + 4; k++) if (free(o[o.length - 1], P[k])) j = k; o.push(P[j]); i = j + 1; } o.push(P[P.length - 1]); return o.map(p => p.map(v => Math.round(v)));
  }
}
