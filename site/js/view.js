// What a measured photo hands on: the camera in the room and how far every dot of the picture is. Everything on the page that points at the photo,
// measures on it or builds the room out of it asks here, so that a length is the same everywhere.
//   v = { R, p, fx, fy, dep, dw, dh, lab, W, H, w, h, rel }
//     R: room from camera, 9 numbers by rows, camera axes right, up, ahead (as in scan-geo.js); p: the lens in the room [x, y, z]
//     room: the axes of the draft (draft.poly, draft.items): x to the right of the plan, y down the plan, z up from the floor, all in cm
//     fx, fy: lens in parts of the width and of the height of the photo; places in the photo are [u, v], 0 to 1, from the top left corner
//     dep: cm straight ahead (not along the ray), dw × dh, null when only the walls are known; lab: names (ADE20K from 0), W × H, or null
//     w, h: dots of the photo; rel: doubt of the scale, in parts: it goes into every length
import { FLOOR, CEIL } from './scan-geo.js';
import { worldR } from './scan-photo.js';
const med = L => { const a = L.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : NaN; }, clamp = (v, a, b) => v < a ? a : v > b ? b : v, FLAT = { 0: 1, 14: 1, 18: 1, 22: 1 };

/** the direction of one dot of the photo in the room; its length is 1 straight ahead */
export const ray = (v, u, w) => { const a = (u - 0.5) / v.fx, b = (0.5 - w) / v.fy, R = v.R; return [R[0] * a + R[1] * b + R[2], R[3] * a + R[4] * b + R[5], R[6] * a + R[7] * b + R[8]]; };
/** how far straight ahead a point of the room is */
export const ahead = (v, x, y, z) => v.R[2] * (x - v.p[0]) + v.R[5] * (y - v.p[1]) + v.R[8] * (z - v.p[2]);
/** a point of the room in the photo: [u, v], null behind the lens */
export function to(v, x, y, z) { const R = v.R, a = x - v.p[0], b = y - v.p[1], c = z - v.p[2], k = R[2] * a + R[5] * b + R[8] * c; return k > 1 ? [0.5 + (R[0] * a + R[3] * b + R[6] * c) / k * v.fx, 0.5 - (R[1] * a + R[4] * b + R[7] * c) / k * v.fy] : null; }
/** floor, ceiling or wall of the finished room behind one dot: { s: cm straight ahead, what: 'f' | 'c' | wall number } */
export function shell(v, poly, H, u, w) {
  const D = ray(v, u, w), n = poly.length; let s = D[2] < 0 ? -v.p[2] / D[2] : D[2] > 0 ? (H - v.p[2]) / D[2] : 1e9, what = D[2] < 0 ? 'f' : 'c';
  for (let i = 0; i < n; i++) { const A = poly[i], B = poly[(i + 1) % n], ex = B[0] - A[0], ey = B[1] - A[1], det = D[0] * ey - D[1] * ex; if (Math.abs(det) < 1e-9) continue; const q = ((A[0] - v.p[0]) * ey - (A[1] - v.p[1]) * ex) / det, t = ((A[0] - v.p[0]) * D[1] - (A[1] - v.p[1]) * D[0]) / det; if (q > 1 && q < s && t >= 0 && t <= 1) { s = q; what = i; } }
  return { s, what };
}
/** cm straight ahead at one dot, and whether it is a step in depth: [cm, step]. Smooth between the four dots of the net around it; at a step the nearer thing, taken
    a little inside its rim: who points at the rim of a table means the table, and the net smears right there */
export function deep(v, u, w) {
  const x = clamp(u * v.dw - 0.5, 0, v.dw - 1.001), y = clamp(w * v.dh - 0.5, 0, v.dh - 1.001), i = x | 0, j = y | 0, a = x - i, b = y - j, q = [v.dep[j * v.dw + i], v.dep[j * v.dw + i + 1], v.dep[(j + 1) * v.dw + i], v.dep[(j + 1) * v.dw + i + 1]], L = [];
  for (let k = Math.max(0, j - 1); k <= Math.min(v.dh - 1, j + 2); k++) for (let m = Math.max(0, i - 1); m <= Math.min(v.dw - 1, i + 2); m++) L.push(v.dep[k * v.dw + m]);
  L.sort((p, r) => p - r); const lo = L[1], hi = L[L.length - 2]; if (hi > lo * 1.12) { let s = 0, n = 0; for (const d of L) if (d < lo * 1.05) { s += d; n++; } return [s / n, true]; }
  return [(q[0] * (1 - a) + q[1] * a) * (1 - b) + (q[2] * (1 - a) + q[3] * a) * b, false];
}
export const name = (v, u, w) => v.lab ? v.lab[clamp(w * v.H | 0, 0, v.H - 1) * v.W + clamp(u * v.W | 0, 0, v.W - 1)] : -1;
/** The place in the room that one dot of the photo shows. On floor, ceiling and walls the plan and the net are asked together: the plan knows better where the wall is,
    the net knows better how it bends away (measured in lab/gap-check.mjs: each alone is worse). A dot that was set exactly on a corner of the room brings its place along: [u, v, [x, y, z]].
    on: 'f', 'c' or the number of the wall it lies on, null for things; sd: how far off the distance may be, in parts, when the scale is right */
export function spot(v, u, w, room, own) {
  const D = ray(v, u, w); if (own) { const P = own.slice(); P.on = 'k'; P.sd = 0.02; P.D = D; P.s = Math.max(20, ahead(v, ...own)); return P; }
  const e = room && shell(v, room.poly, room.h, u, w); let s, what = null, sd = 0.1;
  if (!v.dep) { if (!e || !(e.s < 3000)) return null; s = e.s; what = e.what; sd = 0.04; }
  else { const [d, step] = deep(v, u, w), l = name(v, u, w); s = d; if (!(s > 5)) return null; if (step) sd = 0.24; else if (e && (FLOOR[l] && e.what === 'f' || CEIL[l] && e.what === 'c' || FLAT[l] && typeof e.what === 'number') && Math.abs(Math.log(e.s / s)) < 0.25) { s = e.s * Math.pow(s / e.s, 0.3); what = e.what; sd = 0.06; } }
  const P = [v.p[0] + D[0] * s, v.p[1] + D[1] * s, v.p[2] + D[2] * s]; P.on = what; P.sd = sd; P.s = s; P.D = D; return P;
}
/** How far apart two dots of the photo are in the room: { cm, err, a, b, way }.
    way: 'up' for an upright line, 'x' or 'y' for one along the walls, 'flat' for any other level one, null for the rest. Such lines are common on real things, and they say
    how the two distances belong together; so each end corrects the other one. err is meant to hold in nine of ten cases */
export function gap(v, a, b, room) {
  const A = spot(v, a[0], a[1], room, a[2]), B = spot(v, b[0], b[1], room, b[2]); if (!A || !B) return null; const d = [0, 1, 2].map(i => B[i] - A[i]), raw = Math.hypot(...d), far = Math.max(A.s, B.s), off = [0, 1, 2].map(i => Math.hypot(d[(i + 1) % 3], d[(i + 2) % 3])); let way = null, hold = [];
  // straight along an axis as far as the net can tell: 9 degrees, and never more than its own doubt. Not between two walls: there the plan has said it already
  const i = off.indexOf(Math.min(...off)); if (A.on !== null && B.on !== null) { if (off[i] < 0.04 * raw) way = i === 2 ? 'up' : 'xy'[i]; } else if (off[i] < 0.15 * raw && off[i] < 0.12 * far + 4) { way = i === 2 ? 'up' : 'xy'[i]; hold = [0, 1, 2].filter(j => j !== i); } else if (Math.abs(d[2]) < 0.14 * raw && Math.abs(d[2]) < 0.06 * far + 2) { way = 'flat'; hold = [2]; }
  // both ends move a little along their rays (s and t, in parts) until the line is straight: a small sum of squares
  let N = [1 / A.sd ** 2, 0, 1 / B.sd ** 2], g = [0, 0]; const dA = A.D.map(q => q * A.s), dB = B.D.map(q => q * B.s); for (const j of hold) { const w = 1 / (0.012 * raw + 1) ** 2; N[0] += w * dA[j] ** 2; N[1] -= w * dA[j] * dB[j]; N[2] += w * dB[j] ** 2; g[0] += w * dA[j] * d[j]; g[1] -= w * dB[j] * d[j]; }
  const det = N[0] * N[2] - N[1] ** 2, C = [N[2] / det, -N[1] / det, N[0] / det]; let s = C[0] * g[0] + C[1] * g[1], t = C[1] * g[0] + C[2] * g[1]; if (Math.max(Math.abs(s), Math.abs(t)) > 0.2) { s = t = 0; way = null; }
  const P = A.map((q, j) => q + dA[j] * s), Q = B.map((q, j) => q + dB[j] * t), e = [0, 1, 2].map(j => Q[j] - P[j]), cm = Math.hypot(...e), k = cm || 1, ga = -(e[0] * dA[0] + e[1] * dA[1] + e[2] * dA[2]) / k, gb = (e[0] * dB[0] + e[1] * dB[1] + e[2] * dB[2]) / k; P.on = A.on; Q.on = B.on;
  const own = Math.sqrt(Math.max(0, ga * ga * C[0] + 2 * ga * gb * C[1] + gb * gb * C[2])), tip = far * 0.0022; // tip: a dot is never hit better than this
  /* what the sums cannot know, 9 of 10 (rooms with true depth): both ends on a wall or the floor 12 parts in 100, on a thing 30 */ const mine = Math.hypot(1.65 * Math.hypot(own, tip), cm * (A.on !== null && B.on !== null ? 0.12 : 0.3)); return { cm, own: mine, err: Math.max(0.5, Math.hypot(mine, cm * (v.rel ?? 0.08))), a: P, b: Q, way };
}
/** the distances of the net laid on the finished walls and floor */
function settle(v, dep, k0, poly, top) {
  const L = []; for (let y = 4; y < v.dh - 4; y += 4) for (let x = 4; x < v.dw - 4; x += 4) { const u = (x + 0.5) / v.dw, z = (y + 0.5) / v.dh, l = name(v, u, z), e = shell(v, poly, top, u, z), d = dep[y * v.dw + x] * 100; if (d > 20 && (FLOOR[l] && e.what === 'f' || CEIL[l] && e.what === 'c' || FLAT[l] && typeof e.what === 'number')) L.push(Math.log(e.s / d)); }
  const k = L.length > 40 ? Math.exp(med(L)) : k0; v.dep = Float32Array.from(dep, q => q * 100 * k); v.fit = k; return v;
}
/** the view of a finished photo(): r of scan-photo.js, w and h of the photo */
export function viewOf(r, w, h) {
  const C = r.plan.cams[0], m = r.size.k, F = r.F, v = { R: Array.from(C.R), p: C.p.map(q => q * m), fx: C.fx || F.fx, fy: C.fy || F.fy, dep: null, dw: F.dw, dh: F.dh, lab: F.lab, W: F.W, H: F.H, w, h, rel: r.scale ? r.scale.err : 0.08 };
  return settle(v, F.dep, m, r.plan.P.map(q => q.map(e => e * m)), r.plan.H * m);
}
/** the same from what the page has: q, unit and at as the draft was made with (snap-geo.js), top: how high the room is, w and h: the photo; and what the nets saw, or null for a room that was drawn by hand */
export function viewFrom({ q, unit, at, poly, top, w, h, rel = 0.08 }, net) {
  const R = worldR(q), S = Math.max(w, h), f = Math.exp(q[0]), v = { R: [R[0], R[1], R[2], -R[3], -R[4], -R[5], R[6], R[7], R[8]], p: [at[0], at[1], unit], fx: f * S / w, fy: f * S / h, dep: null, dw: 0, dh: 0, lab: null, W: 0, H: 0, w, h, rel };
  if (!net || !net.dep) return v; Object.assign(v, { dw: net.dw, dh: net.dh, lab: net.lab, W: net.W, H: net.H }); return settle(v, net.dep, 1, poly, top);
}
/** everything k times as large */
export const grow = (v, k) => v && ({ ...v, p: v.p.map(q => q * k), dep: v.dep && v.dep.map(q => q * k) });
