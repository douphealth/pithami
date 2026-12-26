/* The room as a box in one photo: pure maths, the same in the page, in the worker and in the tests.
   A box is q = [ln f, yaw, pitch, roll, ln a, ln b, ln c, ln d]: the lens in parts of the longer side of the picture, how the phone was held,
   and how far the left wall, the right wall, the ceiling and the wall in front are from the lens. The floor is 1 below it: the height of the eye is the unit,
   until something known gives centimetres. Picture dots here are [u, v]: from the middle, y up, in parts of the longer side.
   Room axes: X to the right along the wall in front, Y up, Z out of that wall towards the person. */
import { mul, solve, clamp } from './three/base.js';
export const F0 = 0.74; // a usual phone when the photo does not say
export const WALLS = ['L', 'B', 'R'], EDGES = ['FB', 'FL', 'FR', 'CB', 'CL', 'CR', 'VL', 'VR'];
export const toUV = (x, y, W, H) => { const S = Math.max(W, H); return [(x - W / 2) / S, (H / 2 - y) / S]; }, toXY = (u, v, W, H) => { const S = Math.max(W, H); return [u * S + W / 2, H / 2 - v * S]; };

/* rows of the turn from the room to the camera (right, up, back) */
export function turn(q) {
  const a = Math.cos(q[1]), b = Math.sin(q[1]), c = Math.cos(q[2]), d = Math.sin(q[2]), e = Math.cos(q[3]), f = Math.sin(q[3]), R = [a, 0, b], U = [-b * d, c, a * d], B = [-b * c, -d, a * c];
  return [R[0] * e + U[0] * f, R[1] * e + U[1] * f, R[2] * e + U[2] * f, U[0] * e - R[0] * f, U[1] * e - R[1] * f, U[2] * e - R[2] * f, B[0], B[1], B[2]];
}
/* and the angles back out of it */
export const angles = T => [Math.atan2(-T[6], T[8]), Math.asin(clamp(-T[7], -1, 1)), Math.atan2(T[1], T[4])];
/* a line from the eye through a dot, in room axes */
export const ray = (q, u, v, T = turn(q)) => { const f = Math.exp(q[0]); return [T[0] * u + T[3] * v - T[6] * f, T[1] * u + T[4] * v - T[7] * f, T[2] * u + T[5] * v - T[8] * f]; };
export const see = (q, X, Y, Z, T = turn(q)) => { const f = Math.exp(q[0]), z = -(T[6] * X + T[7] * Y + T[8] * Z); return z < 1e-6 ? null : [f * (T[0] * X + T[1] * Y + T[2] * Z) / z, f * (T[3] * X + T[4] * Y + T[5] * Z) / z]; };
export const box = q => ({ a: Math.exp(q[4]), b: Math.exp(q[5]), c: Math.exp(q[6]), d: Math.exp(q[7]) });
/* a corner of the room: side -1 left / 1 right, up 0 floor / 1 ceiling */
export const corner = (q, side, up, T) => { const { a, b, c, d } = box(q); return see(q, side < 0 ? -a : b, up ? c : -1, -d, T); };
/* two points of every edge, in the room */
const ends = (id, { a, b, c, d }, g = 0) => { const y = id[0] === 'F' ? -1 : c, x = id[1] === 'L' ? -a : b; return id[0] === 'V' ? [[x, -1, -d], [x, c, -d]] : id[1] === 'B' ? [[-a, y, -d], [b, y, -d]] : [[x, y, -d], [x, y, g]]; };
/* the endless line of an edge in the picture: [A, B, C], A u + B v + C = distance */
export function line(q, id, T = turn(q)) {
  const [p, r] = ends(id, box(q)), x = p[1] * r[2] - p[2] * r[1], y = p[2] * r[0] - p[0] * r[2], z = p[0] * r[1] - p[1] * r[0], f = Math.exp(q[0]), A = T[0] * x + T[1] * y + T[2] * z, B = T[3] * x + T[4] * y + T[5] * z, C = -f * (T[6] * x + T[7] * y + T[8] * z), l = Math.hypot(A, B) || 1e-9; return [A / l, B / l, C / l];
}
/* cut a line [p, r] to the picture, half sizes hx, hy. null = outside */
export function clip(p, r, hx, hy) {
  let t0 = 0, t1 = 1; const dx = r[0] - p[0], dy = r[1] - p[1]; for (const [k, s] of [[-dx, p[0] + hx], [dx, hx - p[0]], [-dy, p[1] + hy], [dy, hy - p[1]]]) { if (Math.abs(k) < 1e-12) { if (s < 0) return null; continue; } const t = s / k; if (k < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t); } return t0 < t1 ? [[p[0] + dx * t0, p[1] + dy * t0], [p[0] + dx * t1, p[1] + dy * t1]] : null;
}
/* any stretch in the room as a stretch in the picture */
export function stretch(q, P, R, hx, hy, T = turn(q)) {
  const z = p => -(T[6] * p[0] + T[7] * p[1] + T[8] * p[2]), n = 0.02; let a = P, b = R; const x = z(a), y = z(b); if (x < n && y < n) return null; const m = (p, r, s) => p.map((v, i) => v + (r[i] - v) * s); if (x < n) a = m(P, R, (n - x) / (y - x)); if (y < n) b = m(R, P, (n - y) / (x - y)); return clip(see(q, ...a, T), see(q, ...b, T), hx, hy);
}
/* the edges of the box that are in the picture: [{ id, p, r }]; g = how far the room goes on behind the lens */
export function edges(q, hx, hy, g = 0.25) { const B = box(q), T = turn(q), out = []; for (const id of EDGES) { const [P, R] = ends(id, B, g), s = stretch(q, P, R, hx, hy, T); if (s && Math.hypot(s[0][0] - s[1][0], s[0][1] - s[1][1]) > 0.004) out.push({ id, p: s[0], r: s[1] }); } return out; }
/* what of the room is in the picture. sides: is a corner of that wall there, or a good part of its foot or its top */
export function inView(q, hx, hy) {
  const E = edges(q, hx, hy), len = id => { const e = E.find(e => e.id === id); return e ? Math.hypot(e.p[0] - e.r[0], e.p[1] - e.r[1]) : 0; }, C = []; for (const s of [-1, 1]) for (const up of [0, 1]) { const p = corner(q, s, up); if (p && Math.abs(p[0]) <= hx && Math.abs(p[1]) <= hy) C.push({ side: s, up, p }); }
  return { edges: E, corners: C, L: len('VL') > 0.03 || len('FL') > 0.05 || len('CL') > 0.05, R: len('VR') > 0.03 || len('FR') > 0.05 || len('CR') > 0.05, B: len('FB') > 0.02 || len('CB') > 0.02 || len('VL') > 0.03 || len('VR') > 0.03, C: len('CB') > 0.02 || len('CL') > 0.05 || len('CR') > 0.05, F: len('FB') > 0.02 || len('FL') > 0.05 || len('FR') > 0.05 };
}
/* where a line of the picture meets the walls, the floor or the ceiling: [wall 'L' 'R' 'B' 'F' 'C', X, Y, Z] */
export function hit(q, u, v, T) { const r = ray(q, u, v, T), { a, b, c, d } = box(q), t = [r[0] < 0 ? -a / r[0] : 1e9, r[0] > 0 ? b / r[0] : 1e9, r[2] < 0 ? -d / r[2] : 1e9, r[1] < 0 ? -1 / r[1] : 1e9, r[1] > 0 ? c / r[1] : 1e9]; let i = 0; t.forEach((x, k) => { if (x < t[i]) i = k; }); return ['LRBFC'[i], r[0] * t[i], r[1] * t[i], r[2] * t[i]]; }
/* the same on one wall that is asked for, even beyond its ends */
export function onSide(q, w, u, v, T) { const r = ray(q, u, v, T), { a, b, c, d } = box(q), t = w === 'L' ? -a / r[0] : w === 'R' ? b / r[0] : w === 'B' ? -d / r[2] : w === 'F' ? -1 / r[1] : c / r[1]; return t > 0 && t < 1e6 ? [r[0] * t, r[1] * t, r[2] * t] : null; }

/* ---------- making a box fit ----------
   pins: what the person has put in place, { e: edge id, p } = the line goes through this dot, or { k: [side, up], p } = this corner is here.
   rows: straight lines of the photo that run along an axis, { i: 0 1 2, p, r, w }. like: [[value or null, sigma] × 8] = what is believed without them.
   Small steps after Levenberg and Marquardt. → { q, cost, N } with N = the matrix of the last step (its inverse is the uncertainty). */
export const PIN = 0.0016;
function misses(q, pins, rows, like) {
  const T = turn(q), f = Math.exp(q[0]), o = [];
  for (const k of pins) { const s = k.s || PIN; if (k.e) { const l = line(q, k.e, T); o.push((l[0] * k.p[0] + l[1] * k.p[1] + l[2]) / s); } else { const c = corner(q, k.k[0], k.k[1], T); o.push(c ? (c[0] - k.p[0]) / s : 300, c ? (c[1] - k.p[1]) / s : 300); } }
  for (const g of rows) { const mu = (g.p[0] + g.r[0]) / 2, mv = (g.p[1] + g.r[1]) / 2, x = f * T[g.i] + T[6 + g.i] * mu, y = f * T[3 + g.i] + T[6 + g.i] * mv, l = Math.hypot(x, y) || 1e-9, m = ((g.r[1] - g.p[1]) * x - (g.r[0] - g.p[0]) * y) / l / 2, s = 0.0012, e = m / s; o.push((g.w || 1) * e / Math.sqrt(1 + e * e / 9)); }
  like.forEach((k, i) => { if (k) o.push((q[i] - k[0]) / k[1]); }); return o;
}
export function fit(q0, { pins = [], rows = [], like = [], more = null, free = [0, 1, 2, 3, 4, 5, 6, 7], steps = 40 } = {}) {
  const all = q => { const r = misses(q, pins, rows, like); if (more) for (const v of more(q)) r.push(v); return r; }, sum = r => { let s = 0; for (const v of r) s += v * v; return s; }, n = free.length; let q = q0.slice(), r = all(q), E = sum(r), mu = 1e-3, N = null;
  for (let it = 0; it < steps; it++) {
    const J = free.map(j => { const y = q.slice(); y[j] += 1e-6; const s = all(y); for (let i = 0; i < s.length; i++) s[i] = (s[i] - r[i]) / 1e-6; return s; }); N = J.map(a => J.map(b => { let s = 0; for (let i = 0; i < r.length; i++) s += a[i] * b[i]; return s; })); const g = J.map(a => { let s = 0; for (let i = 0; i < r.length; i++) s -= a[i] * r[i]; return s; }); let done = true;
    for (let k = 0; k < 9; k++) { const d = solve(N.map((w, i) => w.map((v, j) => (i === j ? v * (1 + mu) + 1e-9 : v))), g); if (!d) { mu *= 10; continue; } const y = q.slice(); let big = 0; d.forEach((v, i) => { v = clamp(v, -0.5, 0.5); y[free[i]] += v; big = Math.max(big, Math.abs(v)); }); const s = all(y), e = sum(s); if (e < E) { done = E - e < 1e-7 * E || big < 1e-7; q = y; r = s; E = e; mu = Math.max(1e-9, mu / 6); break; } mu *= 5; }
    if (done) break;
  }
  return { q, cost: E, N, r };
}
/* the camera as the painter wants it. unit = centimetres for 1 eye height; at = where the lens stands on the plan [x, y] */
export function camera(q, unit, at, W, H, near = 12, far = 3000) {
  const S = Math.max(W, H), f = Math.exp(q[0]) * S, T = turn(q), e = [at[0], unit, at[1]], t = [0, 3, 6].map(i => -(T[i] * e[0] + T[i + 1] * e[1] + T[i + 2] * e[2]));
  return { M: mul(new Float32Array([2 * f / W, 0, 0, 0, 0, 2 * f / H, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]), new Float32Array([T[0], T[3], T[6], 0, T[1], T[4], T[7], 0, T[2], T[5], T[8], 0, t[0], t[1], t[2], 1])), eye: e, img: [W, H], f };
}

/* ---------- what the person can hold ----------
   A corner that is in the picture, or else the far part of an edge. [{ id, k: [side, up] } or { id, e: edge }, with p = [u, v]] */
export function handles(q, hx, hy) {
  const V = inView(q, hx * 0.985, hy * 0.985), T = turn(q), out = V.corners.map(c => ({ id: 'k' + (c.side < 0 ? 'L' : 'R') + c.up, k: [c.side, c.up], p: c.p })), has = (s, up) => V.corners.some(c => c.side === s && c.up === up), m = 0.09 * Math.min(hx, hy) * 2;
  for (const e of V.edges) {
    const len = Math.hypot(e.p[0] - e.r[0], e.p[1] - e.r[1]), side = e.id[1] === 'L' ? -1 : 1, up = e.id[0] === 'C' ? 1 : 0; if (len < 0.09) continue; let t = 0.5; if (e.id[1] === 'B') { if (has(-1, up) && has(1, up)) continue; if (has(-1, up)) t = 0.72; else if (has(1, up)) t = 0.28; } else if (e.id[0] === 'V') { if (has(side, 0) || has(side, 1)) continue; } else t = has(side, up) ? 0.7 : 0.55;
    let p = [e.p[0] + (e.r[0] - e.p[0]) * t, e.p[1] + (e.r[1] - e.p[1]) * t]; const l = line(q, e.id, T), x = clamp(p[0], -hx + m, hx - m), y = clamp(p[1], -hy + m, hy - m), d = l[0] * x + l[1] * y + l[2]; p = [x - l[0] * d, y - l[1] * d]; if (Math.abs(p[0]) > hx || Math.abs(p[1]) > hy || out.some(o => Math.hypot(o.p[0] - p[0], o.p[1] - p[1]) < 0.055)) continue; out.push({ id: 'e' + e.id, e: e.id, p });
  } return out;
}
/* the box that follows the finger: what was put in place counts most, then the straight lines of the photo, then what was there before.
   lens = [ln f, sigma]. When the lines and the finger do not agree, the finger wins. */
export const LENS = f => f ? [Math.log(f), 0.035] : [Math.log(F0), 0.24];
export function adjust(q0, pins, rows, lens, loose = 0.35) {
  const P = pins.map((p, i) => ({ e: p.e, k: p.k, p: p.p, s: PIN * (i === pins.length - 1 ? 0.7 : 1.4) })), worst = q => { const T = turn(q); let m = 0; for (const k of P) { if (k.e) { const l = line(q, k.e, T); m = Math.max(m, Math.abs(l[0] * k.p[0] + l[1] * k.p[1] + l[2])); } else { const c = corner(q, k.k[0], k.k[1], T); m = Math.max(m, c ? Math.hypot(c[0] - k.p[0], c[1] - k.p[1]) : 1); } } return m; }, like = (s, w) => [lens, [q0[1], s], [q0[2], s], [q0[3], s * 0.5], [q0[4], w], [q0[5], w], [q0[6], w * 0.7], [q0[7], w]];
  let r = fit(q0, { pins: P, rows, like: like(0.1, loose), steps: 14 }); if (worst(r.q) > 0.006 && P.length) { const a = fit(q0, { pins: P, rows: rows.map(g => ({ ...g, w: 0.12 })), like: like(0.35, 1), steps: 30 }); if (worst(a.q) < worst(r.q) * 0.7) r = a; } return { q: r.q, off: worst(r.q) };
}

/* ---------- centimetres ----------
   S = { q, hx, hy, lens, rows, sure: { edge id: false when it was only guessed }, refs, back: { g, gerr, a, aerr }, h, holes }
   refs, each with cm, err and own (typed by the person, not a usual value):
     { kind: 'height' } the ceiling, { kind: 'phone' } the lens above the floor, { kind: 'door', side, p } a door whose top is seen at p, { kind: 'a4', p, r } two dots cm apart on a wall or the floor,
     { kind: 'wall', id: 'W' } the wall in front, { kind: 'wall', id: 'D' } a side wall with the part behind the person.
   back: how far the room goes on behind the lens (g), and to a side wall that is not in the picture (a), in cm. */
const inverse = N => { const n = N.length, A = N.map((r, i) => [...r, ...N.map((_, j) => +(i === j))]); for (let c = 0; c < n; c++) { let p = c; for (let i = c + 1; i < n; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i; [A[c], A[p]] = [A[p], A[c]]; const k = A[c][c] || 1e-12; for (let j = 0; j < 2 * n; j++) A[c][j] /= k; for (let i = 0; i < n; i++) if (i !== c && A[i][c]) { const q = A[i][c]; for (let j = 0; j < 2 * n; j++) A[i][j] -= q * A[c][j]; } } return A.map(r => r.slice(n)); };
const chol = C => { const n = C.length, L = C.map(r => r.map(() => 0)); for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = C[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k]; L[i][j] = i === j ? Math.sqrt(Math.max(1e-14, s)) : s / L[j][j]; } return L; };
/* how sure the box is: every edge that is in the picture was seen at both its ends to within sigma, the lens and the turn as they are known */
export const SIG = 0.0028;
export function doubt(S) {
  const { q, hx, hy, lens, rows = [], sure = {} } = S, E = edges(q, hx, hy), pins = []; for (const e of E) { const s = (sure[e.id] === false ? 5 : 1) * SIG; pins.push({ e: e.id, p: e.p, s }, { e: e.id, p: e.r, s }); }
  return inverse(fit(q, { pins, rows: rows.slice(0, 40).map(r => ({ ...r, w: 0.33 })), like: [lens, [q[1], 0.25], [q[2], 0.25], [q[3], 0.08], [q[4], 0.5], [q[5], 0.5], [q[6], 0.25], [q[7], 0.5]], steps: 1 }).N);
}
/* centimetres for one eye height by one known thing, null when it cannot be seen that way. j = small errors of the finger, g = what is behind */
export function validSegment(q, p, r) {
  if (!p || !r || ![...p,...r].every(Number.isFinite) || Math.hypot(p[0]-r[0],p[1]-r[1]) < .045) return false;
  const w = hit(q,...p)[0];
  return 'FLBR'.includes(w) && hit(q,...r)[0] === w;
}
const unitBy = (q, r, cm, j, g) => {
  const B = box(q), T = turn(q); let m = null; if (r.kind === 'height') m = 1 + B.c; else if (r.kind === 'phone') m = 1; else if (r.kind === 'wall') { if (r.id === 'W') m = B.a + B.b; else { m = B.d; cm -= g; } } else if (r.kind === 'door') { if (!r.p || !r.p.every(Number.isFinite)) return null; const p = onSide(q, r.side, r.p[0] + j[0], r.p[1] + j[1], T); m = p && 1 + p[1]; }
  else { if (!validSegment(q,r.p,r.r)) return null; const w = hit(q, (r.p[0] + r.r[0]) / 2, (r.p[1] + r.r[1]) / 2, T)[0], a = onSide(q, w, r.p[0] + j[0], r.p[1] + j[1], T), b = onSide(q, w, r.r[0] + j[2], r.r[1] + j[3], T); m = a && b && Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); } return m > 0.02 && cm > 1 ? cm / m : null;
};
/* → { unit, a, b, d, W, D, H, Werr, Derr, Herr (the ± in cm), Wown, Down, Hown (what stays of it when the scale is exactly right), by: [{ kind, own, cm, unit, err, part }], far, see }.
   These are model-based error estimates, not measured confidence intervals. far = something the person knows does not agree with the rest */
export const TIMES = 2;
export function sizes(S, n = 240) {
  const { q, back } = S, L = chol(doubt(S)), X = [], see = inView(q, S.hx, S.hy); let s = 9; const rnd = () => { s = Math.imul(s, 1664525) + 1013904223 | 0; return (s >>> 8) / 16777216; }, g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.2831853 * rnd()), zero = [0, 0, 0, 0], sd = f => { let a = 0, b = 0; for (const x of X) { const v = f(x); a += v; b += v * v; } a /= n; return Math.sqrt(Math.max(0, b / n - a * a)); };
  let R = S.refs.filter(r => (r.kind !== 'height' || see.C) && (r.kind !== 'wall' || r.id !== 'W' || see.L && see.R)).map(r => ({ ...r, u: unitBy(q, r, r.cm, zero, back.g) })).filter(r => r.u); if (!R.length) R = [{ kind: 'phone', cm: 145, err: 14, u: 145 }];
  // Generic camera, ceiling and door heights are fallback assumptions, never competing measurements.
  const rejected = S.refs.filter(r => r.own && !R.some(x => x.own && x.kind === r.kind));
  if (R.some(r => r.own)) R = R.filter(r => r.own);
  for (let k = 0; k < n; k++) { const z = q.map(() => g()), p = q.map((v, i) => { let t = v; for (let j = 0; j <= i; j++) t += L[i][j] * z[j]; return t; }), G = Math.max(8, back.g + back.gerr * g()); X.push({ q: p, g: G, a: Math.max(12, back.a + back.aerr * g()), t: g(), u: R.map(r => { const v = unitBy(p, r, r.cm + r.err * g(), r.kind === 'a4' ? [g() * 0.0016, g() * 0.0016, g() * 0.0016, g() * 0.0016] : [g() * SIG, g() * SIG, 0, 0], G); return Math.log(v || r.u); }) }); }
  R.forEach((r, i) => { r.v = sd(x => x.u[i]) ** 2 + 1e-6; r.on = true; r.l = Math.log(r.u); }); const mean = L => { let a = 0, b = 0; for (const r of L) { a += r.l / r.v; b += 1 / r.v; } return [a / b, 1 / b]; }; let far = R.some(r => r.own && !(r.u >= 40 && r.u <= 300));
  /* a usual value that does not agree with the others is left out; one that the person knows never is */
  for (;;) { const on = R.filter(r => r.on); let bad = null; if (on.length > 1) for (const r of on) { const [m, v] = mean(on.filter(o => o !== r)), z = Math.abs(r.l - m) / Math.sqrt(v + r.v); if (z > 2.6 && (!bad || z > bad.z) && !(r.own && !on.some(o => o.own && o !== r))) { if (r.own) far = true; else bad = { r, z }; } } if (!bad) break; bad.r.on = false; }
  const anchor = R.find(r => r.own && r.kind === 'wall') || R.find(r => r.own && r.kind === 'phone');
  // An explicit wall/phone reading defines the metric gauge. Other measurements cross-check it.
  if (anchor) for (const r of R) r.on = r === anchor;
  const on = R.map(r => r.on ? 1 / r.v : 0), sum = on.reduce((a, b) => a + b, 0), mix = u => { let a = 0; for (let i = 0; i < on.length; i++) a += u[i] * on[i]; return a / sum; }, tall = S.refs.find(r => r.kind === 'height'), dims = (q, k, bg, ba, t) => { const B = box(q), a = see.L ? B.a * k : ba, b = see.R ? B.b * k : ba; return { a, b, d: B.d * k, W: a + b, D: B.d * k + bg, H: see.C ? (1 + B.c) * k : (tall ? tall.cm + tall.err * t : 270 + 22 * t) }; };
  const unit = Math.exp(mix(R.map(r => r.l))), N = dims(q, unit, back.g, back.a, 0); for (const x of X) { x.k = mix(x.u); x.d = dims(x.q, Math.exp(x.k), x.g, x.a, x.t); } const up = v => Math.max(1, Math.ceil(v * TIMES)), err = k => up(sd(x => x.d[k])), apart = (a, b) => sd(x => Math.log(x.d[a] / x.d[b]));
  return { rejected, unit, uerr: TIMES * sd(x => x.k), ...N, Werr: err('W'), Derr: err('D'), Herr: err('H'), Wown: up(N.W * apart('W', 'D')), Down: up(N.D * apart('D', 'W')), Hown: see.C ? up(N.H * Math.hypot(apart('H', 'W'), apart('H', 'D')) / 1.414) : err('H'), by: R.map((r, i) => ({ kind: r.kind, own: !!r.own, cm: r.cm, unit: r.u, err: TIMES * Math.sqrt(r.v), part: on[i] / sum })), far, see };
}
/* what goes on to the plan. holes: [{ kind, side 'L' 'B' 'R', u0, u1, y0, y1 }] in eye heights along the wall (X in front, Z at the sides) and above the eye */
export function draft(S, Z, photo, id = i => 's' + (i + 1)) {
  const W = Math.round(Z.W), D = Math.round(Z.D), H = Math.round(Z.H), k = Z.unit, len = { B: W, R: D, L: D }, openings = []; for (const o of S.holes || []) { if (o.off) continue; const w = Math.round((o.u1 - o.u0) * k), at = o.side === 'B' ? o.u0 * k + Z.a : o.side === 'R' ? o.u0 * k + Z.d : D - (o.u1 * k + Z.d), wall = { B: 0, R: 1, L: 3 }[o.side], sill = o.kind === 'window' ? Math.max(0, Math.round((o.y0 + 1) * k)) : 0, w1 = clamp(w, 30, len[o.side]), h = Math.round((o.y1 + 1) * k) - sill; openings.push({ id: id(openings.length), kind: o.kind, wall, at: clamp(Math.round(at), 0, len[o.side] - w1), w: w1, h: clamp(h, 30, H - sill), sill, hinge: 'a', swing: o.kind === 'door' ? 'in' : 'out' }); }
  const widthSeen = Z.see.L && Z.see.R;
  // Seeing a side edge does not reveal the wall behind the lens.
  const see = { 0:widthSeen, 1:false, 2:widthSeen, 3:false }, side = (i, w) => ({ cm: w ? W : D, err: (w ? Z.Werr : Z.Derr), own: (w ? Z.Wown : Z.Down), seen: see[i] });
  const measured = S.refs.find(r => r.own && r.kind==='wall' && !Z.rejected?.includes(r));
  const known = { walls: measured ? measured.id==='W' ? [0,2] : [1,3] : [], h:S.refs.some(r => r.kind==='height' && r.own) };
  const sides = [side(0,1),side(1),side(2,1),side(3)];
  for (const i of known.walls) sides[i].err = sides[i].own = 0;
  return { how: 'photo', known, referenced:Z.by.some(r=>r.own), poly: [[0, 0], [W, 0], [W, D], [0, D]], h: known.h ? S.refs.find(r=>r.kind==='height' && r.own).cm : H, openings, items: [], sides, herr: known.h ? 0 : Z.Herr, hown: known.h ? 0 : Z.Hown, scale: S.scale || 'none', cam: photo ? camera(S.q, k, [Z.a, Z.d], photo.width, photo.height) : null, photo: photo || null };
}